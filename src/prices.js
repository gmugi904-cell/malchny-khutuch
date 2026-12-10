import { validData } from "./lib/prices.js";
import { state } from "./state.js";
import { loadPrices, savePrices } from "./storage.js";

const MAX_AGE_MS = 3 * 60 * 60 * 1000;
let busy = false;
let lastTry = 0;

export function hydratePrices() {
  const cached = loadPrices();
  if (validData(cached?.data)) {
    state.prices = cached.data;
    state.pricesFetchedAt = cached.fetchedAt || "";
  }
}

/** Fetch prices.json (same origin). Keeps the cached copy on any failure. Returns true when new data arrived. */
export async function refreshPrices({ force = false } = {}) {
  if (busy || !navigator.onLine) return false;
  const age = state.pricesFetchedAt ? Date.now() - new Date(state.pricesFetchedAt).getTime() : Infinity;
  if (!force && state.prices && age < MAX_AGE_MS) return false;
  if (Date.now() - lastTry < 60 * 1000) return false;
  lastTry = Date.now();
  busy = true;
  try {
    const response = await fetch(import.meta.env.BASE_URL + "prices.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    const json = await response.json();
    if (!validData(json)) throw new Error("bad data");
    state.prices = json;
    state.pricesFetchedAt = new Date().toISOString();
    savePrices({ data: json, fetchedAt: state.pricesFetchedAt });
    return true;
  } catch {
    return false;
  } finally {
    busy = false;
  }
}
