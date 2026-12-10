import assert from "node:assert/strict";
import test from "node:test";
import { matchHerd, parseTrackerText } from "../src/lib/tracker.js";
import { migrateToHerds } from "../src/lib/herd.js";
import { bogTotal } from "../src/lib/herd.js";
import { bearingDeg, distanceKm } from "../src/lib/geo.js";

test("parses a Spotter collar SMS used in Mongolia", () => {
  const fix = parseTrackerText("#50001; өвөлжөө-с Баруун урд 1,5 км … (51.167726, 71.457866)");
  assert.equal(fix.deviceId, "50001");
  assert.equal(fix.lat, 51.167726);
  assert.equal(fix.lon, 71.457866);
  assert.match(fix.note, /өвөлжөө-с Баруун урд 1,5 км/);
  assert.doesNotMatch(fix.note, /51\.167726/);
});

test("parses GT06 and Google Maps URL replies", () => {
  const gt = parseTrackerText("Lat:N22.576543,Lon:E113.912345");
  assert.equal(gt.lat, 22.576543);
  assert.equal(gt.lon, 113.912345);
  const south = parseTrackerText("Lat:S22.5,Lon:W113.9");
  assert.equal(south.lat, -22.5);
  assert.equal(south.lon, -113.9);
  const hem = parseTrackerText("URL# http://maps.google.com/maps?q=N47.9,E106.9");
  assert.equal(hem.lat, 47.9);
  assert.equal(hem.lon, 106.9);
  const plainQ = parseTrackerText("https://maps.google.com/maps?q=47.92,106.91");
  assert.equal(plainQ.lat, 47.92);
  assert.equal(plainQ.lon, 106.91);
});

test("parses plain lat,lon and named lat/long without treating 1,5 as a coordinate", () => {
  const plain = parseTrackerText("47.918,106.917");
  assert.equal(plain.lat, 47.918);
  assert.equal(plain.lon, 106.917);
  const named = parseTrackerText("lat:47.9 long:106.9 speed:3.2");
  assert.equal(named.lat, 47.9);
  assert.equal(named.speed, 3.2);
  assert.equal(parseTrackerText("ердөө 1,5 км"), null);
});

test("matches a Spotter id to the herd, including a portal link with no coordinates", () => {
  const herds = [
    { id: "h1", name: "Их сүрэг", trackerId: "70001" },
    { id: "h2", name: "Бага сүрэг", trackerId: "70002" }
  ];
  const link = parseTrackerText("https://smartspotter.net/platform/mapm.php?id=70001");
  assert.equal(link.deviceId, "70001");
  assert.equal(link.lat, null);
  assert.equal(matchHerd(herds, link).name, "Их сүрэг");
  const sms = parseTrackerText("#70002; өвөлжөө (47.5, 104.2)");
  assert.equal(matchHerd(herds, sms).name, "Бага сүрэг");
});

test("moves an old per-animal collar onto one herd", () => {
  const next = migrateToHerds({
    counts: { horse: 80, cattle: 0, camel: 0, sheep: 0, goat: 0 },
    animals: [
      { id: "a1", name: "Хүрэн", species: "horse", trackerId: "70001", color: "хүрэн", brand: "", tag: "" },
      { id: "a2", name: "Шарга", species: "horse", trackerId: "70001", color: "", brand: "дугуй", tag: "12" }
    ],
    positions: [{ id: "p1", animalId: "a1", lat: 47.1, lon: 106.1, time: "2026-12-10T00:00:00.000Z" }]
  });
  assert.equal(next.herds.length, 1);
  assert.equal(next.herds[0].trackerId, "70001");
  assert.equal(next.herds[0].animals.length, 2);
  assert.equal(next.herds[0].animals[0].trackerId, undefined);
  assert.equal(next.positions[0].herdId, "h_70001");
  assert.equal(next.herds[0].count, 0);
});

test("bog total uses the labeled sheep-unit weights", () => {
  assert.equal(bogTotal({ horse: 1, cattle: 1, camel: 1, sheep: 2, goat: 3 }), 7 + 6 + 5 + 2 + 3);
});

test("distance and bearing are finite for two Mongolian points", () => {
  const a = { lat: 47.9, lon: 106.9 };
  const b = { lat: 47.92, lon: 106.95 };
  const km = distanceKm(a, b);
  assert.ok(km > 2 && km < 8);
  assert.ok(bearingDeg(a, b) > 0 && bearingDeg(a, b) < 90);
});
