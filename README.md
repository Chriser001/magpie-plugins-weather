# @magpie-community/tools-weather

Weather for a place as a tool for every agent, through magpie's MCP server:

- **`weather_forecast`** — Open-Meteo geocoding + forecast (no API key, no other dependency). `location` (city or place name) and `time_range`: `now` (current conditions only), `today` (default: current + today's daily and hourly), `week` (current + 7-day daily). Results are cached in memory for 5 minutes per place and range.

Ported from the skillflow JS skill `weather.js` (input/output schema and cache ttl kept; `meta` / `workflow` / `permissions` are skillflow-engine fields and have no equivalent here).

## Install

From this folder:

```sh
magpie plugin add .
magpie plugin    # lists each plugin's tools
```

Or as a package: `magpie plugin add @magpie-community/tools-weather`.

## Test

```sh
node test.mjs
```

## License

MIT
