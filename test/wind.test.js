import assert from "node:assert/strict";
import test from "node:test";
import { WIND_LEVELS, alertWhen, windAlerts, windFromWord, windLevel, windLevelName } from "../src/lib/wind.js";
import { cyrillicToLatin, fromPhoton, mergeResults } from "../src/lib/geocode.js";

test("wind levels: amber 10 / gust 15", () => {
  assert.equal(windLevel({ wind: 9, gust: 14, temp: 0 }), 0);
  assert.equal(windLevel({ wind: 10, gust: 0, temp: 0 }), 1);
  assert.equal(windLevel({ wind: 5, gust: 15, temp: 0 }), 1);
});

test("wind levels: red 20 / gust 25 when not cold", () => {
  assert.equal(windLevel({ wind: 19, gust: 24, temp: -10 }), 1);
  assert.equal(windLevel({ wind: 20, gust: 0, temp: -10 }), 2);
  assert.equal(windLevel({ wind: 5, gust: 25, temp: -10 }), 2);
});

test("wind levels: cold (<= -20) lowers red to 15 / gust 20", () => {
  assert.equal(WIND_LEVELS.coldC, -20);
  assert.equal(windLevel({ wind: 15, gust: 0, temp: -20 }), 2);
  assert.equal(windLevel({ wind: 16, gust: 0, temp: -25 }), 2);
  assert.equal(windLevel({ wind: 5, gust: 20, temp: -22 }), 2);
  assert.equal(windLevel({ wind: 14, gust: 19, temp: -22 }), 1);
  assert.equal(windLevel({ wind: 16, gust: 0, temp: -19 }), 1);
});

test("red wording uses «мал уруудах аюул», snow gives «Цасан шуурга»", () => {
  assert.equal(windLevelName(2, false), "Шуурга · мал уруудах аюул");
  assert.equal(windLevelName(2, true), "Цасан шуурга · мал уруудах аюул");
  assert.equal(windLevelName(1, false), "Хүчтэй салхи");
  assert.equal(windLevelName(1, true), "Цасан шуурга");
});

test("direction word is where the wind comes from", () => {
  assert.equal(windFromWord(270), "Баруунаас");
  assert.equal(windFromWord(0), "Хойноос");
  assert.equal(windFromWord(45), "Зүүн хойноос");
  assert.equal(windFromWord(null), "");
});

const p = (time, wind, gust = 0, temp = -5, snow = 0) => ({ time, wind, gust, temp, snow });

test("wind alerts group consecutive 3-hour points and time them", () => {
  const pts = [
    p("2026-12-10T09:00", 3),
    p("2026-12-10T12:00", 11),
    p("2026-12-10T15:00", 18, 22),
    p("2026-12-10T18:00", 12),
    p("2026-12-11T03:00", 21)
  ];
  const runs = windAlerts(pts, "2026-12-10T10:30");
  assert.equal(runs.length, 2);
  assert.equal(runs[0].level, 1);
  assert.equal(alertWhen(runs[0], "2026-12-10"), "Өнөөдөр 12:00–21:00");
  assert.equal(runs[0].wind, 18);
  assert.equal(runs[1].level, 2);
  assert.equal(alertWhen(runs[1], "2026-12-10"), "Маргааш 03:00–06:00");
});

test("geocode helpers", () => {
  assert.equal(cyrillicToLatin("Шилүүстэй"), "Shiluustei");
  const list = fromPhoton({
    features: [
      { properties: { countrycode: "MN", type: "village", name: "Шилүүстэй", state: "Завхан" }, geometry: { coordinates: [97.3, 48.5] } },
      { properties: { countrycode: "RU", type: "city", name: "Москва" }, geometry: { coordinates: [37, 55] } }
    ]
  });
  assert.equal(list.length, 1);
  const merged = mergeResults(list, [{ ...list[0], aimag: "Завхан", source: "open-meteo" }]);
  assert.equal(merged.length, 1);
});
