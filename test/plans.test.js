import assert from "node:assert/strict";
import test from "node:test";
import {
  activatePlan,
  daysLeft,
  expiryNotice,
  hasFullAccess,
  signPayload,
  verifyToken,
  yearPrice
} from "../src/lib/plans.js";

const NOW = new Date("2026-12-10T00:00:00.000Z");

test("trial code unlocks 30 days and marks trial used", () => {
  const result = activatePlan(" trial-2026 ", null, NOW);
  assert.equal(result.ok, true);
  assert.equal(result.payload.plan, "trial");
  assert.equal(result.payload.trialUsed, true);
  assert.equal(daysLeft(result.payload, NOW), 30);
  assert.equal(hasFullAccess(result.payload, NOW), true);
  assert.equal(yearPrice(result.payload).amount, 34000);
  assert.equal(yearPrice(result.payload).credited, true);
});

test("year code without trial stays at 39000", () => {
  const result = activatePlan("DEMO-2026", null, NOW);
  assert.equal(result.payload.plan, "year");
  assert.equal(result.payload.trialUsed, false);
  assert.equal(daysLeft(result.payload, NOW), 365);
  assert.equal(yearPrice(result.payload).amount, 39000);
});

test("upgrade from trial credits 5000 and lasts 365 days", () => {
  const trial = activatePlan("TRIAL-2026", null, NOW).payload;
  const later = new Date(NOW.getTime() + 10 * 86400000);
  const year = activatePlan("DEMO-2026", trial, later);
  assert.equal(year.ok, true);
  assert.equal(year.payload.trialUsed, true);
  assert.equal(yearPrice(year.payload).amount, 34000);
  assert.equal(daysLeft(year.payload, later), 365);
});

test("expired trial still credits the annual price", () => {
  const trial = activatePlan("TRIAL-2026", null, NOW).payload;
  const after = new Date(NOW.getTime() + 40 * 86400000);
  assert.equal(hasFullAccess(trial, after), false);
  const year = activatePlan("DEMO-2026", trial, after);
  assert.equal(year.payload.trialUsed, true);
  assert.equal(yearPrice(year.payload).amount, 34000);
});

test("active codes do not extend when re-entered", () => {
  const trial = activatePlan("TRIAL-2026", null, NOW).payload;
  const again = activatePlan("TRIAL-2026", trial, new Date(NOW.getTime() + 86400000));
  assert.equal(again.ok, false);
  const year = activatePlan("DEMO-2026", null, NOW).payload;
  assert.equal(activatePlan("DEMO-2026", year, NOW).ok, false);
  assert.equal(activatePlan("TRIAL-2026", year, NOW).ok, false);
});

test("signed token verifies offline and rejects tampering", () => {
  const payload = activatePlan("TRIAL-2026", null, NOW).payload;
  const token = signPayload(payload);
  assert.deepEqual(verifyToken(token).plan, "trial");
  token.payload.plan = "year";
  assert.equal(verifyToken(token), null);
  assert.equal(verifyToken({ payload, signature: "00" }), null);
});

test("near-expiry reminder names the credited annual price", () => {
  const payload = activatePlan("TRIAL-2026", null, NOW).payload;
  const soon = new Date(NOW.getTime() + 25 * 86400000);
  const notice = expiryNotice(payload, soon);
  assert.equal(notice.days, 5);
  assert.match(notice.text, /5 хоног/);
  assert.match(notice.text, /34 000₮/);
  assert.equal(expiryNotice(payload, NOW).text, null);
});

test("unknown code is rejected", () => {
  const result = activatePlan("FREE", null, NOW);
  assert.equal(result.ok, false);
});
