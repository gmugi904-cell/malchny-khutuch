import assert from "node:assert/strict";
import test from "node:test";
import { THEFT_STEPS } from "../src/lib/checklist.js";
import { buildComplaint } from "../src/lib/complaint.js";

test("theft checklist has seven practical steps starting with 102", () => {
  assert.equal(THEFT_STEPS.length, 7);
  assert.match(THEFT_STEPS[0].title, /102/);
  assert.match(THEFT_STEPS.map((step) => step.detail).join(" "), /тамга/);
  assert.match(THEFT_STEPS.map((step) => step.detail).join(" "), /ээмэг/);
  assert.match(THEFT_STEPS.map((step) => step.detail).join(" "), /гарал үүслийн гэрчилгээ/);
});

test("complaint template keeps the herder's words", () => {
  const text = buildComplaint(
    {
      name: "Дорж",
      animals: "хонь 10, цагаан",
      marks: "баруун гуянд дугуй тамга"
    },
    new Date("2026-12-10T00:00:00Z")
  );
  assert.match(text, /Дорж/);
  assert.match(text, /хонь 10/);
  assert.match(text, /дугуй тамга/);
  assert.match(text, /legalinfo\.mn/);
  assert.match(text, /ӨРГӨДӨЛ/);
});
