import { getAwait, lastPasted } from "./await.js";
import { applyPastedText, readPhone } from "./herd-actions.js";
import { ageMinutes } from "./lib/home.js";
import { parseRoute } from "./lib/router.js";
import { refreshPrices } from "./prices.js";
import { render } from "./render.js";
import { state } from "./state.js";
import { currentEntry, loadForecast, viewedPlace } from "./weather.js";

/** Forecast is refreshed when older than this and the phone is online. */
export const WEATHER_MAX_AGE_MIN = 30;
const TICK_MS = 60 * 1000;
let busy = false;

function onLiveRoute() {
  const name = parseRoute(location.hash).name;
  return name === "home" || name === "weather" || name === "prices";
}

/** Do not redraw while a field or dropdown is in use. */
function idle() {
  const tag = document.activeElement?.tagName;
  return tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT";
}

function redraw() {
  if (onLiveRoute() && idle()) render();
}

export async function refreshWeather() {
  if (busy || !navigator.onLine) return;
  const place = viewedPlace();
  if (!place) return;
  const entry = currentEntry().entry;
  if (entry && ageMinutes(entry.fetchedAt) < WEATHER_MAX_AGE_MIN) return;
  busy = true;
  try {
    await loadForecast(
      { slot: state.selected || "here", lat: place.lat, lon: place.lon, label: place.label },
      { force: true }
    );
  } finally {
    busy = false;
  }
  redraw();
}

async function refreshPricesAndDraw() {
  if (await refreshPrices()) redraw();
}

async function geoGranted() {
  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/** Update "my position" quietly, only when the permission was already given. */
async function refreshPhone() {
  if (!(state.herd.herds || []).length || !(await geoGranted())) return;
  await readPhone();
  redraw();
}

/** First run: pick the weather place from GPS if permission is already granted. */
async function locateForWeather() {
  if (viewedPlace() || !navigator.geolocation || !(await geoGranted())) return;
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      await loadForecast({ slot: "here", lat: pos.coords.latitude, lon: pos.coords.longitude, label: "Миний байршил" });
      redraw();
    },
    () => {},
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
  );
}

/** Back from the Spotter page: use the copied link if the browser lets us read the clipboard. */
async function autoPaste() {
  const waiting = getAwait();
  if (!waiting || !navigator.clipboard?.readText) return;
  let text = "";
  try {
    text = await navigator.clipboard.readText();
  } catch {
    return;
  }
  text = String(text || "").trim();
  if (!text || text === lastPasted()) return;
  const result = applyPastedText(text, waiting.id);
  if (result.ok || result.reason === "choose") redraw();
}

/** Herd/GPS background work only while the GPS page (#/herd/map) or paste page is open. */
export function onGpsRoute(hash = location.hash) {
  const route = parseRoute(hash);
  return (route.name === "herd" && route.id === "map") || route.name === "paste";
}

async function wake() {
  const jobs = [refreshWeather(), locateForWeather(), refreshPricesAndDraw()];
  if (onGpsRoute()) jobs.push(refreshPhone());
  await Promise.all(jobs);
  if (onGpsRoute()) await autoPaste();
}

export function startAuto() {
  wake();
  window.addEventListener("online", () => {
    refreshWeather();
    refreshPricesAndDraw();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") wake();
  });
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    refreshPricesAndDraw();
    refreshWeather().finally(redraw);
  }, TICK_MS);
}
