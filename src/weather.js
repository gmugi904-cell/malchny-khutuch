import { forecastUrl, placeKey, toThreeHour } from "./lib/forecast.js";
import { state } from "./state.js";
import { saveHere, saveWeather } from "./storage.js";

const FRESH_MS = 3 * 60 * 60 * 1000;
let requestSeq = 0;

export function viewedPlace() {
  if (state.selected === "winter") return state.places.winter;
  if (state.selected === "summer") return state.places.summer;
  return state.here;
}

export function currentEntry() {
  const place = viewedPlace();
  if (!place?.lat && place?.lat !== 0) return { place: null, entry: null, key: "" };
  const key = placeKey(place.lat, place.lon);
  return { place, key, entry: state.wxCache[key] || null };
}

export function latestEntry() {
  const entries = Object.values(state.wxCache || {});
  entries.sort((a, b) => String(b.fetchedAt).localeCompare(String(a.fetchedAt)));
  return entries[0] || null;
}

export async function loadForecast(place, { force = false } = {}) {
  const token = ++requestSeq;
  state.selected = place.slot || "here";
  if (state.selected === "here") {
    state.here = { lat: Number(place.lat), lon: Number(place.lon), label: place.label || "Миний байршил" };
    saveHere(state.here);
  }
  const key = placeKey(place.lat, place.lon);
  const cached = state.wxCache[key];
  const age = cached ? Date.now() - new Date(cached.fetchedAt).getTime() : Infinity;
  state.wxError = "";

  if (!navigator.onLine) {
    state.wxLoading = false;
    if (!cached) state.wxError = "Интернет алга. Энэ цэгийн хадгалсан мэдээ байхгүй.";
    return;
  }
  const legacy = cached && (cached.points || []).some((p) => !("dir" in p) || !("feels" in p));
  if (cached && age < FRESH_MS && !force && !legacy) {
    state.wxLoading = false;
    return;
  }

  state.wxLoading = true;
  try {
    const response = await fetch(forecastUrl(place.lat, place.lon));
    if (!response.ok) throw new Error(String(response.status));
    const json = await response.json();
    const points = toThreeHour(json.hourly);
    if (!points.length) throw new Error("empty");
    if (token !== requestSeq) return;
    state.wxCache[key] = {
      key,
      lat: Number(place.lat),
      lon: Number(place.lon),
      label: place.label || cached?.label || "Сонгосон цэг",
      fetchedAt: new Date().toISOString(),
      points
    };
    saveWeather(state.wxCache);
    state.wxError = "";
  } catch {
    if (token !== requestSeq) return;
    state.wxError = cached
      ? "Шинэчилж чадсангүй. Хадгалсан мэдээг харуулж байна."
      : "Цаг агаар татаж чадсангүй. Дахин оролдоно уу.";
  } finally {
    if (token === requestSeq) state.wxLoading = false;
  }
}
