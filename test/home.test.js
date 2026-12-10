import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  ageMinutes,
  clockLabel,
  currentPeriodId,
  nearPoints,
  nextDaySummary,
  relativeAgo,
  summarizePeriods
} from "../src/lib/home.js";
import { parseTrackerText, resolveHerd, spotterUrl } from "../src/lib/tracker.js";

function day(ymd, base = -10, extra = {}) {
  return [0, 3, 6, 9, 12, 15, 18, 21].map((h) => ({
    time: ymd + "T" + String(h).padStart(2, "0") + ":00",
    temp: base + h / 3,
    precip: 0,
    snow: 0,
    wind: 3 + h / 6,
    gust: 6,
    ...(extra[h] || {})
  }));
}

test("splits a day into morning, day, evening and the coming night", () => {
  const points = [...day("2026-12-10"), ...day("2026-12-11", -20)];
  const [morning, midday, evening, night] = summarizePeriods(points, "2026-12-10");
  assert.equal(morning.label, "Өглөө");
  assert.equal(midday.label, "Өдөр");
  assert.equal(evening.label, "Орой");
  assert.equal(night.label, "Шөнө");
  assert.equal(morning.temp, (-10 + 2 + -10 + 3) / 2);
  assert.equal(night.temp, (-20 + 0 + -20 + 1) / 2);
  assert.ok(evening.wind > midday.wind);
});

test("sums snow and rain and marks a missing night as empty", () => {
  const points = day("2026-12-10", -5, { 12: { snow: 1.5 }, 15: { snow: 0.5, precip: 2 } });
  const periods = summarizePeriods(points, "2026-12-10");
  assert.equal(periods[1].snow, 2);
  assert.equal(periods[1].precip, 2);
  assert.equal(periods[3].empty, true);
});

test("next day line and highlight hour", () => {
  const points = [...day("2026-12-10"), ...day("2026-12-11", -20, { 9: { snow: 3 } })];
  const next = nextDaySummary(points, "2026-12-10");
  assert.equal(next.snow, 3);
  assert.ok(next.tMin < next.tMax);
  assert.equal(nextDaySummary(day("2026-12-10"), "2026-12-10"), null);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(currentPeriodId(7), "morning");
  assert.equal(currentPeriodId(13), "day");
  assert.equal(currentPeriodId(22), "evening");
});

test("only the next 48 hours count for the home warning", () => {
  const now = new Date("2026-12-10T04:00:00Z");
  const points = [...day("2026-12-10"), ...day("2026-12-11"), ...day("2026-12-12"), ...day("2026-12-13")];
  const near = nearPoints(points, now);
  assert.ok(near.length > 8 && near.length < 24);
  assert.ok(near.every((p) => p.time >= "2026-12-10T09:00" && p.time <= "2026-12-12T12:00"));
});

test("shows the age in Mongolian minutes, hours and days", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const ago = (ms) => relativeAgo(new Date(now.getTime() - ms).toISOString(), now);
  assert.equal(ago(20 * 1000), "дөнгөж сая");
  assert.equal(ago(25 * 60000), "25 минутын өмнө");
  assert.equal(ago(2 * 3600000 + 600000), "2 цагийн өмнө");
  assert.equal(ago(50 * 3600000), "2 өдрийн өмнө");
  assert.equal(relativeAgo("nope", now), "");
  assert.equal(Math.round(ageMinutes(new Date(now.getTime() - 90 * 60000).toISOString(), now)), 90);
});

test("clock label shows time today and the date for older data", () => {
  const now = new Date(2026, 11, 10, 18, 30);
  assert.equal(clockLabel(new Date(2026, 11, 10, 9, 5).toISOString(), now), "09:05");
  assert.equal(clockLabel(new Date(2026, 11, 9, 23, 59).toISOString(), now), "12.09 23:59");
});

test("Spotter page link is built only for a plain numeric collar id", () => {
  assert.equal(spotterUrl("70001"), "https://smartspotter.net/platform/mapm.php?id=70001");
  assert.equal(spotterUrl("#70001"), "https://smartspotter.net/platform/mapm.php?id=70001");
  assert.equal(spotterUrl(""), null);
  assert.equal(spotterUrl("70001&x=1"), null);
  assert.equal(spotterUrl("12"), null);
});

test("a pasted fix goes to the herd named by its id, then the tapped herd, then the only herd", () => {
  const herds = [
    { id: "h1", name: "A", trackerId: "70001" },
    { id: "h2", name: "B", trackerId: "70002" }
  ];
  const withId = parseTrackerText("#70002; (47.5, 104.2)");
  assert.equal(resolveHerd(herds, withId, "h1").id, "h2");
  const noId = parseTrackerText("https://maps.google.com/maps?q=47.5,104.2");
  assert.equal(resolveHerd(herds, noId, "h1").id, "h1");
  assert.equal(resolveHerd(herds, noId, ""), null);
  assert.equal(resolveHerd([herds[0]], noId, "").id, "h1");
  const unknown = parseTrackerText("#70009; (47.5, 104.2)");
  assert.equal(resolveHerd(herds, unknown, "h1"), null);
});
