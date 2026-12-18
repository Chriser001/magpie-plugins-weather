// Checks the plugin's tool shape and runs its execute against Open-Meteo:
//   node test.mjs
import assert from "node:assert/strict"
import { WeatherTools } from "./index.mjs"

const hooks = await WeatherTools()
const tool = hooks.tool.forecast
assert.equal(typeof tool.description, "string")
assert.equal(tool.args.type, "object")
assert.deepEqual(tool.args.required, ["location"])
assert.deepEqual(tool.args.properties.time_range.enum, ["now", "today", "week"])

await assert.rejects(() => tool.execute({}), /location is a string/)
await assert.rejects(() => tool.execute({ location: "上海", time_range: "month" }), /time_range is now, today or week/)

const { weather } = await tool.execute({ location: "溪河", time_range: "today" })
assert.ok(weather.place?.name, "place resolved")
assert.ok(weather.current?.temperature_2m !== undefined, "current temperature")
assert.ok(weather.daily?.temperature_2m_max?.length === 1, "today's daily rows")
assert.ok(weather.hourly?.temperature_2m?.length >= 24, "today's hourly rows")
console.log("today ok:", weather.place.name, weather.place.admin1, weather.place.country, `${weather.current.temperature_2m}${weather.current_units?.temperature_2m ?? ""}`)

const week = await tool.execute({ location: "溪河", time_range: "week" })
assert.equal(week.weather.daily.time.length, 7)
console.log("week ok:", week.weather.daily.time[0], "..", week.weather.daily.time[6])

const now = await tool.execute({ location: "溪河", time_range: "now" })
assert.ok(now.weather.current && !now.weather.hourly && !now.weather.daily)
console.log("now ok:", now.weather.current.weather_code)

await assert.rejects(() => tool.execute({ location: "zzzqqqxxyy" }), /未找到地理位置/)
console.log("all good")
