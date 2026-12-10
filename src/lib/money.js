import { parseAmount } from "./format.js";

export function defaultBudget() {
  return {
    month: "",
    incomes: [
      { name: "Мал, ашиг шимийн орлого", amount: "" },
      { name: "Бусад орлого", amount: "" }
    ],
    expenses: [
      { name: "Өвс, тэжээл", amount: "" },
      { name: "Малын эм, үйлчилгээ", amount: "" },
      { name: "Түлш, унаа", amount: "" },
      { name: "Хүнс, өрхийн зардал", amount: "" },
      { name: "Зээлийн төлөлт", amount: "" },
      { name: "Бусад зардал", amount: "" }
    ]
  };
}

function sumRows(rows) {
  return rows.reduce((total, row) => total + parseAmount(row.amount), 0);
}

export function budgetTotals(budget) {
  const income = sumRows(budget.incomes);
  const expense = sumRows(budget.expenses);
  return { income, expense, left: income - expense };
}

/**
 * Annuity payment. annualPercent is the nominal annual rate.
 * Fees and insurance are not included.
 */
export function loanPayment(principal, annualPercent, months) {
  const P = Number(principal);
  const annual = Number(annualPercent);
  const n = Number(months);
  if (!Number.isFinite(P) || !Number.isFinite(annual) || !Number.isFinite(n)) return null;
  if (P <= 0 || n <= 0 || annual < 0 || n > 600) return null;
  if (annual === 0) {
    const monthly = P / n;
    return { monthly, total: monthly * n, interest: 0 };
  }
  const r = annual / 100 / 12;
  const pow = (1 + r) ** n;
  const monthly = (P * r * pow) / (pow - 1);
  const total = monthly * n;
  return { monthly, total, interest: total - P };
}
