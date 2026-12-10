const KEYS = {
  license: "malchin.license.v1",
  draft: "malchin.draft.v1",
  budget: "malchin.budget.v1",
  loan: "malchin.loan.v1",
  contacts: "malchin.contacts.v1",
  checks: "malchin.checks.v1",
  places: "malchin.places.v1",
  here: "malchin.here.v1",
  weather: "malchin.weather.v1",
  prices: "malchin.prices.v1"
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const loadLicense = () => readJson(KEYS.license, null);
export const saveLicense = (token) => writeJson(KEYS.license, token);
export const clearLicense = () => localStorage.removeItem(KEYS.license);

export const loadDraft = () => readJson(KEYS.draft, {});
export const saveDraft = (draft) => writeJson(KEYS.draft, draft);

export const loadBudget = () => readJson(KEYS.budget, null);
export const saveBudget = (budget) => writeJson(KEYS.budget, budget);

export const loadLoan = () => readJson(KEYS.loan, null);
export const saveLoan = (loan) => writeJson(KEYS.loan, loan);

export const loadContacts = () => readJson(KEYS.contacts, { vet: "", chief: "" });
export const saveContacts = (contacts) => writeJson(KEYS.contacts, contacts);

export const loadChecks = () => readJson(KEYS.checks, {});
export const saveChecks = (checks) => writeJson(KEYS.checks, checks);

export const loadPlaces = () => readJson(KEYS.places, { winter: null, summer: null });
export const savePlaces = (places) => writeJson(KEYS.places, places);

export const loadHere = () => readJson(KEYS.here, null);
export const saveHere = (here) => writeJson(KEYS.here, here);

export const loadWeather = () => readJson(KEYS.weather, {});
export const saveWeather = (cache) => writeJson(KEYS.weather, cache);

export const loadPrices = () => readJson(KEYS.prices, null);
export const savePrices = (value) => {
  try {
    writeJson(KEYS.prices, value);
  } catch {
    /* storage full: keep working from memory */
  }
};

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("malchin", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("complaints")) {
        db.createObjectStore("complaints", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function listComplaints() {
  try {
    const db = await openDb();
    const tx = db.transaction("complaints", "readonly");
    const req = tx.objectStore("complaints").getAll();
    const rows = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    await txDone(tx);
    db.close();
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return [];
  }
}

export async function saveComplaint(record) {
  const db = await openDb();
  const tx = db.transaction("complaints", "readwrite");
  tx.objectStore("complaints").put(record);
  await txDone(tx);
  db.close();
}

export async function deleteComplaint(id) {
  const db = await openDb();
  const tx = db.transaction("complaints", "readwrite");
  tx.objectStore("complaints").delete(id);
  await txDone(tx);
  db.close();
}
