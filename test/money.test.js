import assert from "node:assert/strict";
import test from "node:test";
import { budgetTotals, defaultBudget, loanPayment } from "../src/lib/money.js";

test("zero interest splits principal evenly", () => {
  const result = loanPayment(120000, 0, 12);
  assert.equal(Math.round(result.monthly), 10000);
  assert.equal(Math.round(result.interest), 0);
});

test("22 percent example charges interest", () => {
  const result = loanPayment(1000000, 22, 12);
  assert.ok(result.monthly > 90000 && result.monthly < 98000);
  assert.ok(result.interest > 100000);
  assert.equal(Math.round(result.total), Math.round(result.monthly * 12));
});

test("invalid loan input returns null", () => {
  assert.equal(loanPayment(0, 22, 12), null);
  assert.equal(loanPayment(1000, -1, 12), null);
  assert.equal(loanPayment("аб", 22, 12), null);
});

test("budget subtracts expenses from income", () => {
  const budget = defaultBudget();
  budget.incomes[0].amount = "1 500 000";
  budget.expenses[0].amount = "400000";
  budget.expenses[4].amount = "200 000";
  const totals = budgetTotals(budget);
  assert.equal(totals.income, 1500000);
  assert.equal(totals.expense, 600000);
  assert.equal(totals.left, 900000);
});
