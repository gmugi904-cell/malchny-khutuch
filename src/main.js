import { registerSW } from "virtual:pwa-register";
import "./styles.css";
import { bind } from "./actions.js";
import { markOfflineReady, render, setOnlineFlag } from "./render.js";
import { readTrackerFix } from "./lib/tracker.js";
import { startAuto } from "./auto.js";
import { applyPastedText, reportPaste } from "./herd-actions.js";
import { hydrate, refreshAccess, state } from "./state.js";

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.installPrompt = event;
  const slot = document.getElementById("install-slot");
  if (slot) slot.hidden = false;
});

window.addEventListener("hashchange", () => {
  if (!state.flashSticky) state.flash = null;
  state.flashSticky = false;
  state.confirmClear = false;
  state.confirmDelete = null;
  if (location.hash.startsWith("#/place")) {
    state.placeAimag = "";
    state.placeSoum = "";
    state.placeQuery = "";
    state.placeResults = [];
  }
  refreshAccess();
  render();
});

window.addEventListener("online", () => setOnlineFlag(true));
window.addEventListener("offline", () => setOnlineFlag(false));

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  const before = state.full;
  refreshAccess();
  if (before !== state.full) render();
});

registerSW({
  immediate: true,
  onOfflineReady() {
    markOfflineReady();
  }
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.ready.then(() => markOfflineReady());
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const shared = [params.get("text"), params.get("url"), params.get("title")].filter(Boolean).join("\n").trim();
  if (shared) state.pendingShare = shared;
  await hydrate();
  if (shared && readTrackerFix(shared)) {
    reportPaste(applyPastedText(shared, ""));
    history.replaceState(null, "", location.pathname + location.hash);
  }
  bind();
  render();
  startAuto();
}

boot();
