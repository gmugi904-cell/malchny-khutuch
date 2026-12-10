import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runPrivacyMigration } from "../src/privacy-migration.js";

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map)
  };
}

test("privacy migration runs once and never deletes user records", () => {
  const herd = JSON.stringify({ herds: [{ id: "h_1", name: "Миний сүрэг", trackerId: "70001" }], counts: { horse: 3 } });
  const s = memStorage({ "malchin.herd.v1": herd });
  assert.deepEqual(runPrivacyMigration(s), { ran: true, removed: 0 });
  assert.equal(s.getItem("malchin.herd.v1"), herd);
  assert.deepEqual(runPrivacyMigration(s), { ran: false, removed: 0 });
  assert.equal(s.getItem("malchin.herd.v1"), herd);
});

test("shipped UI has no personal tracker numbers in hints", () => {
  const ui = readFileSync(new URL("../src/herd-ui.js", import.meta.url), "utf8");
  const banned = ["690" + "82", "690" + "83", "Манл" + "ай"];
  for (const word of banned) assert.ok(!ui.includes(word), "personal hint found in UI");
});
