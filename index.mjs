溪河// Weather as a tool magpie offers every agent (its MCP server
// /mcp/magpie/tools), ported from the skillflow JS skill weather.js.
// Open-Meteo geocoding + forecast: no API key, no other dependency.

const CURRENT =
  "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,visibility";
const DAILY =
  "sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code,precipitation_sum,precipitation_probability_max";
const HOURLY =
  "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m";

const TTL_MS = 300_000; // 5 minutes, as the skillflow skill's cache ttl
const cache = new Map(); // "<location>\0<range>" -> { expires, value }

function buildForecastURL(latitude, longitude, range) {
  const query = {
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
  };

  if (range === "now") {
    query.forecast_days = "1";
    query.current = CURRENT;
  } else if (range === "today") {
    query.forecast_days = "1";
    query.current = CURRENT;
    query.daily = DAILY;
    query.hourly = HOURLY;
  } else {
    query.forecast_days = "7";
    query.current = CURRENT;
    query.daily = DAILY + ",wind_speed_10m_max";
  }

  const qs = Object.entries(query)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `https://api.open-meteo.com/v1/forecast?${qs}`;
}

async function getJSON(url, signal) {
  const res = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`open-meteo answered HTTP ${res.status}: ${body}`);
  }
  return res.json();
}

export const WeatherTools = async () => ({
  tool: {
    forecast: {
      description:
        "Weather for a place: current conditions, today's hourly forecast, or the 7-day outlook, from Open-Meteo (no API key). " +
        "time_range: now (current only), today (default: current + today's daily and hourly), week (current + 7-day daily).",
      args: {
        type: "object",
        properties: {
          location: {
            type: "string",
            description: "city or place name, in any language Open-Meteo geocodes, e.g. 溪河, 上海, Tokyo",
          },
          time_range: {
            type: "string",
            enum: ["now", "today", "week"],
            description: "now (current only), today (default), week (7-day)",
            default: "today",
          },
        },
        required: ["location"],
      },
      async execute(args, ctx) {
        if (typeof args.location !== "string" || !args.location.trim()) {
          throw new Error("location is a string");
        }
        const location = args.location.trim();
        const range = args.time_range === undefined ? "today" : args.time_range;
        if (range !== "now" && range !== "today" && range !== "week") {
          throw new Error("time_range is now, today or week");
        }

        const key = `${location.toLowerCase()}\u0000${range}`;
        const hit = cache.get(key);
        if (hit && hit.expires > Date.now()) return hit.value;

        const timeout = AbortSignal.timeout(30_000);
        const signal = ctx?.abort ? AbortSignal.any([ctx.abort, timeout]) : timeout;

        const geo = await getJSON(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=zh&format=json`,
          signal,
        );
        const place = geo?.results?.[0];
        if (!place) throw new Error(`未找到地理位置: ${location}`);

        const data = await getJSON(buildForecastURL(place.latitude, place.longitude, range), signal);

        const weather = {
          place: {
            name: place.name,
            admin1: place.admin1 ?? null,
            country: place.country ?? null,
            latitude: place.latitude,
            longitude: place.longitude,
            timezone: place.timezone ?? null,
          },
        };
        for (const k of ["current", "current_units", "daily", "daily_units", "hourly", "hourly_units", "timezone", "elevation"]) {
          if (k in data) weather[k] = data[k];
        }

        const value = { weather };
        cache.set(key, { expires: Date.now() + TTL_MS, value });
        if (cache.size > 200) {
          for (const [k, v] of cache) if (v.expires <= Date.now()) cache.delete(k);
        }
        return value;
      },
    },
  },
});
