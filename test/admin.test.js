import assert from "node:assert/strict";
import test from "node:test";
import { AIMAGS, BAG_COUNT, bagsOf, soumsOf } from "../src/lib/admin.js";
import { searchLocal } from "../src/lib/geocode.js";

test("22 aimags including Ulaanbaatar, every soum has aimag and coords", async () => {
  assert.equal(AIMAGS.length, 22);
  assert.ok(AIMAGS.includes("Улаанбаатар"));
  const soums = (await import("../content/soums.json", { with: { type: "json" } })).default;
  assert.ok(soums.length >= 339);
  for (const [name, aimag, lat, lon] of soums) {
    assert.ok(name && aimag, "name/aimag");
    assert.ok(lat > 41 && lat < 53 && lon > 87 && lon < 120, name);
    assert.ok(!/сум\s*\(/.test(name), "no disambiguation suffix: " + name);
  }
  assert.equal(soumsOf("Завхан").length, 24);
  assert.equal(soumsOf("Улаанбаатар").length, 9);
});

test("bags belong to an existing soum and have coords", async () => {
  const bags = (await import("../content/bags.json", { with: { type: "json" } })).default;
  assert.equal(BAG_COUNT, bags.length);
  assert.ok(bags.length > 50);
  for (const [name, soum, aimag, lat, lon] of bags) {
    assert.ok(soumsOf(aimag).some((s) => s.name === soum), name + " -> " + aimag + "/" + soum);
    assert.ok(lat > 41 && lat < 53 && lon > 87 && lon < 120, name);
  }
  assert.deepEqual(bagsOf("Хэнтий", "Баян-Адрага").map((b) => b.name), ["Адрага баг", "Жаргалант баг"]);
  assert.equal(bagsOf("Завхан", "Шилүүстэй").length, 0);
});

test("search finds bags with their soum", () => {
  const hits = searchLocal("Адрага");
  assert.ok(hits.some((h) => h.name === "Адрага баг" && h.soum === "Баян-Адрага" && h.aimag === "Хэнтий"));
});
