import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import test from "node:test";
import { SOUM_CENTERS } from "../src/lib/admin.js";
import { HOME_ROWS, footerPeriod, formatMnt, isStale, nearestAimag, pickRow, trend, unitSuffix, validData } from "../src/lib/prices.js";

const data = JSON.parse(fs.readFileSync(new URL("../public/prices.json", import.meta.url), "utf8"));
const NOW = new Date("2026-12-10T12:00:00Z");

test("money reads short in Mongolian style", () => {
  assert.equal(formatMnt(370000), "370 мян₮");
  assert.equal(formatMnt(25661), "25.7 мян₮");
  assert.equal(formatMnt(18000), "18 мян₮");
  assert.equal(formatMnt(2500), "2,500₮");
  assert.equal(formatMnt(950), "950₮");
  assert.equal(formatMnt(2700000), "2.7 сая₮");
  assert.equal(formatMnt(4050000), "4.05 сая₮");
  assert.equal(formatMnt(NaN), "—");
  assert.equal(unitSuffix("₮/кг"), "/кг");
});

test("values older than three months are stale", () => {
  assert.equal(isStale("2026-11", NOW), false);
  assert.equal(isStale("2026-12-07", NOW), false);
  assert.equal(isStale("2026-09", NOW), false);
  assert.equal(isStale("2026-08", NOW), true);
  assert.equal(isStale("2026-05", NOW), true);
  assert.equal(isStale("", NOW), true);
});

test("arrow compares with the previous period", () => {
  assert.equal(trend({ price: 120, prev: 100 }), "up");
  assert.equal(trend({ price: 90, prev: 100 }), "down");
  assert.equal(trend({ price: 100, prev: 100 }), "");
  assert.equal(trend({ price: 100, prev: null }), "");
});

test("aimag comes from the nearest soum centre", () => {
  assert.equal(nearestAimag(47.918, 106.917, SOUM_CENTERS), "Улаанбаатар");
  assert.equal(nearestAimag(49.63, 100.17, SOUM_CENTERS), "Хөвсгөл");
  assert.equal(nearestAimag(47.477, 101.454, SOUM_CENTERS), "Архангай");
  assert.equal(nearestAimag(55.75, 37.6, SOUM_CENTERS), null);
  assert.equal(nearestAimag(NaN, 100, SOUM_CENTERS), null);
});

test("a missing aimag value falls back to the national median", () => {
  const sample = {
    aimags: { Төв: { a: { price: 100, period: "2026-11", prev: 90 } } },
    national: { a: { median: 150, period: "2026-11" }, b: { median: 20, period: "2026-12-07" } }
  };
  assert.deepEqual(pickRow(sample, "Төв", "a"), { price: 100, period: "2026-11", prev: 90, national: false });
  assert.deepEqual(pickRow(sample, "Төв", "b"), { price: 20, period: "2026-12-07", prev: null, national: true });
  assert.equal(pickRow(sample, "", "a").national, true);
  assert.equal(pickRow(sample, "Төв", "zzz"), null);
  assert.equal(footerPeriod([{ period: "2026-11" }, { period: "2026-12-07" }, null]), "2026-11");
});

test("shipped prices.json is complete and positive", () => {
  assert.ok(validData(data));
  assert.ok(Object.keys(data.aimags).length >= 15);
  for (const [aimag, items] of Object.entries(data.aimags)) {
    for (const [slug, row] of Object.entries(items)) {
      assert.ok(row.price > 0, aimag + "/" + slug);
      assert.ok(data.commodities[slug], slug);
    }
  }
  for (const row of HOME_ROWS) assert.ok(data.national[row.slug].median > 0, row.slug);
  assert.ok(!("wool_sheep" in data.commodities), "wool has no source data");
  assert.match(data.attribution, /1212\.mn/);
});

test("collector validation keeps the previous file on bad data", () => {
  const py = [
    "import sys; sys.path.insert(0, 'scripts')",
    "import update_prices as u",
    "good = {'aimags': {('a%d' % i): {'x': {'price': 100000, 'prev': 90000, 'period': '2026-11'}} for i in range(20)}, 'national': {'x': {'median': 100000}}}",
    "assert u.problems(good) == []",
    "few = {'aimags': {'a': {'x': {'price': 1}}}, 'national': {}}",
    "assert any('aimags' in p for p in u.problems(few))",
    "zero = {'aimags': dict(good['aimags']), 'national': good['national']}; zero['aimags']['a1'] = {'x': {'price': 0}}",
    "assert any('bad price' in p for p in u.problems(zero))",
    "jump = {'aimags': {k: {'x': dict(v['x'], price=200000)} for k, v in good['aimags'].items()}, 'national': good['national']}",
    "assert any('jump' in p for p in u.problems(jump, good))",
    "assert u.problems(jump, good, allow_jumps=True) == []",
    "tiny = {'aimags': {k: {'x': dict(v['x'], price=3000)} for k, v in good['aimags'].items()}, 'national': good['national']}",
    "old = {'aimags': {k: {'x': {'price': 1000}} for k in good['aimags']}}",
    "assert u.problems(tiny, old) == []",
    "print('ok')"
  ].join("\n");
  const result = spawnSync("python3", ["-c", py], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ok/);
});
