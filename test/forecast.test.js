import assert from "node:assert/strict";
import test from "node:test";
import { buildWarnings, forecastUrl, groupByDay, toThreeHour } from "../src/lib/forecast.js";

function hourlyFixture() {
  const time = [];
  const temperature_2m = [];
  const precipitation = [];
  const snowfall = [];
  const wind_speed_10m = [];
  const wind_gusts_10m = [];
  const start = Date.parse("2026-12-10T00:00:00Z");
  for (let i = 0; i < 48; i++) {
    const stamp = new Date(start + i * 3600000).toISOString().slice(0, 16);
    time.push(stamp);
    temperature_2m.push(i === 6 ? -35 : -12);
    precipitation.push(i === 9 ? 12 : 0);
    snowfall.push(i === 3 ? 2.5 : 0.2);
    wind_speed_10m.push(i === 15 ? 16 : 4);
    wind_gusts_10m.push(i === 15 ? 22 : 6);
  }
  return { time, temperature_2m, precipitation, snowfall, wind_speed_10m, wind_gusts_10m };
}

test("forecast url asks Open-Meteo for 7 days and 3-hour fields", () => {
  const url = new URL(forecastUrl(47.9184, 106.9177));
  assert.equal(url.origin + url.pathname, "https://api.open-meteo.com/v1/forecast");
  assert.equal(url.searchParams.get("forecast_days"), "7");
  assert.equal(url.searchParams.get("timezone"), "Asia/Ulaanbaatar");
  assert.equal(url.searchParams.get("wind_speed_unit"), "ms");
  const hourly = url.searchParams.get("hourly");
  for (const name of ["temperature_2m", "precipitation", "snowfall", "wind_speed_10m", "wind_gusts_10m"]) {
    assert.ok(hourly.includes(name), name);
  }
});

test("keeps only 3-hour steps and warns on cold, wind, snow, rain", () => {
  const points = toThreeHour(hourlyFixture());
  assert.ok(points.every((point) => [0, 3, 6, 9, 12, 15, 18, 21].includes(Number(point.time.slice(11, 13)))));
  assert.equal(points.length, 16);
  const warnings = buildWarnings(points);
  assert.ok(warnings.some((item) => item.type === "cold" && item.text.includes("-35")));
  assert.ok(warnings.some((item) => item.type === "wind"));
  assert.ok(warnings.some((item) => item.type === "snow"));
  assert.ok(warnings.some((item) => item.type === "rain"));
  assert.equal(groupByDay(points).length, 2);
});
