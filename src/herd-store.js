import { emptyCounts, migrateToHerds } from "./lib/herd.js";

const KEY = "malchin.herd.v1";

export function defaultHerd() {
  return {
    counts: emptyCounts(),
    events: [],
    herds: [],
    positions: [],
    spots: [],
    phone: null
  };
}

export function loadHerd() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw || typeof raw !== "object") return defaultHerd();
    const migrated = migrateToHerds(raw);
    return {
      ...defaultHerd(),
      ...migrated,
      counts: { ...emptyCounts(), ...(migrated.counts || {}) },
      events: (migrated.events || []).slice(0, 200)
    };
  } catch {
    return defaultHerd();
  }
}

export function saveHerd(herd) {
  const { counts, events, herds, positions, spots, phone } = herd;
  localStorage.setItem(KEY, JSON.stringify({ counts, events, herds, positions, spots, phone }));
}

export function emptyHerdForm() {
  return {
    eventSpecies: "sheep",
    eventType: "birth",
    eventQty: "1",
    eventDate: "",
    eventNote: "",
    herdName: "",
    herdSpecies: "horse",
    herdCount: "",
    herdTracker: "",
    herdNote: "",
    herdPhoto: "",
    animalName: "",
    animalColor: "",
    animalBrand: "",
    animalTag: "",
    photoData: "",
    paste: "",
    manualLat: "",
    manualLon: "",
    selectedHerd: ""
  };
}
