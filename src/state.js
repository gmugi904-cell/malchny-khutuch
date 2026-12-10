import { defaultBudget } from "./lib/money.js";
import { hasFullAccess, verifyToken } from "./lib/plans.js";
import { defaultHerd, emptyHerdForm, loadHerd } from "./herd-store.js";
import { runPrivacyMigration } from "./privacy-migration.js";
import {
  listComplaints,
  loadBudget,
  loadChecks,
  loadContacts,
  loadDraft,
  loadHere,
  loadLicense,
  loadLoan,
  loadPlaces,
  loadPrices,
  loadWeather
} from "./storage.js";

export const state = {
  online: typeof navigator !== "undefined" ? navigator.onLine : true,
  offlineReady: false,
  license: null,
  full: false,
  query: "",
  flash: null,
  confirmClear: false,
  scrollTop: false,
  draft: {},
  complaints: [],
  budget: defaultBudget(),
  loan: { principal: "", rate: "22", months: "12" },
  contacts: { vet: "", chief: "" },
  checks: {},
  places: { winter: null, summer: null },
  here: null,
  selected: "here",
  wxCache: {},
  wxLoading: false,
  wxError: "",
  prices: null,
  pricesFetchedAt: "",
  pricesAimag: null,
  installPrompt: null,
  herd: defaultHerd(),
  herdForm: emptyHerdForm(),
  parsedFix: null,
  herdOfferLoss: null,
  herdZoom: 13,
  heading: null,
  pendingFix: null,
  pasteHint: "",
  homeMap: null,
  flashSticky: false,
  pendingShare: "",
  placeQuery: "",
  placeResults: [],
  placeSearching: false,
  placeAimag: "",
  placeSoum: ""
};

function cleanRows(rows, fallback) {
  if (!Array.isArray(rows) || rows.length === 0) return fallback;
  return rows
    .filter((row) => row && typeof row.name === "string")
    .slice(0, 12)
    .map((row) => ({ name: row.name, amount: String(row.amount ?? "") }));
}

export async function hydrate() {
  runPrivacyMigration();
  state.license = verifyToken(loadLicense());
  state.full = hasFullAccess(state.license);
  state.draft = loadDraft() || {};
  const savedBudget = loadBudget();
  const fresh = defaultBudget();
  state.budget = {
    month: String(savedBudget?.month || ""),
    incomes: cleanRows(savedBudget?.incomes, fresh.incomes),
    expenses: cleanRows(savedBudget?.expenses, fresh.expenses)
  };
  const loan = loadLoan();
  if (loan && typeof loan === "object") {
    state.loan = {
      principal: String(loan.principal ?? ""),
      rate: String(loan.rate ?? "22"),
      months: String(loan.months ?? "12")
    };
  }
  const contacts = loadContacts();
  state.contacts = {
    vet: String(contacts?.vet || ""),
    chief: String(contacts?.chief || "")
  };
  state.checks = loadChecks() || {};
  const places = loadPlaces() || {};
  state.places = {
    winter: places.winter || null,
    summer: places.summer || null
  };
  state.here = loadHere();
  state.wxCache = loadWeather() || {};
  const cachedPrices = loadPrices();
  if (cachedPrices?.data?.aimags) {
    state.prices = cachedPrices.data;
    state.pricesFetchedAt = cachedPrices.fetchedAt || "";
  }
  state.complaints = await listComplaints();
  state.herd = loadHerd();
  state.herdForm = emptyHerdForm();
  state.herdForm.eventDate = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
  if (state.pendingShare) state.herdForm.paste = state.pendingShare;
}

export function refreshAccess(now = new Date()) {
  state.full = hasFullAccess(state.license, now);
}
