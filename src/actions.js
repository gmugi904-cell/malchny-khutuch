import { places } from "./content.js";
import { applyPastedText, bindHerdHeading, handleHerd, onHerdInput, onHerdPhoto, reportPaste } from "./herd-actions.js";
import { THEFT_STEPS } from "./lib/checklist.js";
import { buildComplaint } from "./lib/complaint.js";
import { activatePlan, daysLeft, hasFullAccess, signPayload, verifyToken } from "./lib/plans.js";
import { budgetSummaryInner, loanResultInner, render, searchResultsHtml } from "./render.js";
import { state } from "./state.js";
import { searchPlaces } from "./lib/geocode.js";
import { AIMAGS, bagsOf, soumsOf } from "./lib/admin.js";
import { placeResultsHtml } from "./place-ui.js";
import {
  clearLicense,
  deleteComplaint,
  listComplaints,
  saveBudget,
  saveChecks,
  saveComplaint,
  saveContacts,
  saveDraft,
  saveLicense,
  saveLoan,
  savePlaces
} from "./storage.js";
import { loadForecast, viewedPlace } from "./weather.js";

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

async function shareOrCopy(text) {
  if (navigator.share) {
    try {
      await navigator.share({ title: "Өргөдөл", text });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "abort";
    }
  }
  return (await copyText(text)) ? "copied" : "fail";
}

function flashForShare(result) {
  if (result === "shared") return { type: "ok", text: "Хуваалцах цонх нээгдлээ." };
  if (result === "copied") return { type: "ok", text: "Хуулсан. Мессеж рүү буулгаж болно." };
  if (result === "fail") return { type: "bad", text: "Хуулж чадсангүй. Дээрх текстийг гараар сонгоно уу." };
  return null;
}

function complaintById(id) {
  return state.complaints.find((item) => item.id === id) || null;
}

async function saveComplaintAction() {
  const record = {
    id: `c_${Date.now()}`,
    createdAt: new Date().toISOString(),
    fields: { ...state.draft },
    text: buildComplaint(state.draft)
  };
  try {
    await saveComplaint(record);
    state.complaints = await listComplaints();
    state.flash = { type: "ok", text: "Өргөдлийг утсанд хадгаллаа." };
  } catch {
    state.flash = { type: "bad", text: "Хадгалахад алдаа гарлаа." };
  }
  render();
}

function doActivate(form) {
  const code = new FormData(form).get("code");
  const result = activatePlan(String(code || ""), state.license, new Date());
  if (!result.ok) {
    state.flash = { type: "bad", text: result.error };
    render();
    return;
  }
  const token = signPayload(result.payload);
  saveLicense(token);
  state.license = verifyToken(token);
  state.full = hasFullAccess(state.license);
  const days = daysLeft(state.license);
  let text =
    state.license.plan === "trial"
      ? `Туршилтын эрх нээгдлээ. ${days} хоног. Бодит төлбөр хийгдээгүй.`
      : `Жилийн эрх нээгдлээ. ${days} хоног. Бодит төлбөр хийгдээгүй.`;
  if (state.license.plan === "year" && state.license.trialUsed) {
    text += " Туршилтын 5 000₮-ийг хассан үнэ: 34 000₮.";
  }
  state.flash = { type: "ok", text };
  state.scrollTop = true;
  render();
}

function useGps() {
  if (!navigator.geolocation) {
    state.wxLoading = false;
    state.wxError = "Энэ утас байршил өгөхгүй байна. Жагсаалтаас аймагаа сонгоно уу.";
    state.flash = { type: "bad", text: state.wxError };
    render();
    return;
  }
  state.wxLoading = true;
  state.wxError = "";
  render();
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      if (location.hash.startsWith("#/place")) location.hash = "#/";
      await loadForecast({
        slot: "here",
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        label: "Миний байршил"
      });
      render();
    },
    () => {
      state.wxLoading = false;
      state.wxError = "Байршил авахад алдаа гарлаа. Жагсаалтаас аймагаа сонгоно уу.";
      state.flash = { type: "bad", text: state.wxError };
      render();
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
  );
}

async function pickAimag(name) {
  const place = places.find((item) => item.name === name);
  if (!place) return;
  state.wxLoading = true;
  render();
  await loadForecast({ slot: "here", lat: place.lat, lon: place.lon, label: place.name });
  goHome();
  render();
}

function goHome() {
  state.placeQuery = "";
  state.placeResults = [];
  state.placeAimag = "";
  state.placeSoum = "";
  if (location.hash.startsWith("#/place")) location.hash = "#/";
}

async function choosePlace(place) {
  if (!place) return;
  const label = [place.name, place.soum, place.aimag].filter((x, i, all) => x && all.indexOf(x) === i).join(", ");
  state.wxLoading = true;
  goHome();
  render();
  await loadForecast({ slot: "here", lat: place.lat, lon: place.lon, label });
  render();
}

let placeTimer = 0;
let placeSeq = 0;
function onPlaceSearch(value) {
  state.placeQuery = value;
  clearTimeout(placeTimer);
  const seq = ++placeSeq;
  if (value.trim().length < 2) {
    state.placeResults = [];
    state.placeSearching = false;
    paintPlaceResults();
    return;
  }
  state.placeSearching = true;
  paintPlaceResults();
  placeTimer = setTimeout(async () => {
    let results = [];
    try {
      results = await searchPlaces(value);
    } catch {
      results = [];
    }
    if (seq !== placeSeq) return;
    state.placeResults = results;
    state.placeSearching = false;
    paintPlaceResults();
  }, 350);
}

function paintPlaceResults() {
  const box = document.getElementById("place-results");
  if (box) box.innerHTML = placeResultsHtml();
}

async function refreshWeather() {
  const place = viewedPlace();
  if (!place) {
    state.flash = { type: "bad", text: "Эхлээд байршил сонгоно уу." };
    render();
    return;
  }
  state.wxLoading = true;
  render();
  await loadForecast(
    { slot: state.selected || "here", lat: place.lat, lon: place.lon, label: place.label },
    { force: true }
  );
  render();
}

function onField(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (onHerdInput(target)) return;
  if (target.dataset.paste) {
    const result = applyPastedText(target.value, state.pasteHint);
    if (result.ok || result.reason === "choose") {
      reportPaste(result);
      location.hash = "#/herd/map";
    }
    return;
  }
  if (target.id === "place-q") {
    onPlaceSearch(target.value);
    return;
  }
  if (target.id === "q") {
    state.query = target.value;
    const box = document.getElementById("search-results");
    if (box) box.innerHTML = searchResultsHtml(state.query);
    return;
  }
  if (target.dataset.field) {
    state.draft[target.dataset.field] = target.value;
    saveDraft(state.draft);
    const preview = document.getElementById("complaint-preview");
    if (preview) preview.textContent = buildComplaint(state.draft);
    return;
  }
  if (target.dataset.contact) {
    state.contacts[target.dataset.contact] = target.value;
    saveContacts(state.contacts);
    return;
  }
  if (target.dataset.budget === "meta") {
    state.budget.month = target.value;
    saveBudget(state.budget);
    return;
  }
  if (target.dataset.budget === "incomes" || target.dataset.budget === "expenses") {
    const list = state.budget[target.dataset.budget];
    const row = list[Number(target.dataset.index)];
    if (!row) return;
    row[target.dataset.key] = target.value;
    saveBudget(state.budget);
    const box = document.getElementById("budget-summary");
    if (box) box.innerHTML = budgetSummaryInner(state.budget);
    return;
  }
  if (target.dataset.loan) {
    state.loan[target.dataset.loan] = target.value;
    saveLoan(state.loan);
    const box = document.getElementById("loan-out");
    if (box) box.innerHTML = loanResultInner(state.loan);
  }
}

async function handle(act, el) {
  if (await handleHerd(act, el)) return;
  if (act === "install" && state.installPrompt) {
    await state.installPrompt.prompt();
    state.installPrompt = null;
    render();
    return;
  }
  if (act === "gps") return useGps();
  if (act === "refresh-weather") return refreshWeather();
  if (act === "pick-result") return choosePlace(state.placeResults[Number(el.dataset.i)]);
  if (act === "drill-aimag") {
    state.placeAimag = AIMAGS[Number(el.dataset.i)] || "";
    state.placeSoum = "";
    render();
    return;
  }
  if (act === "drill-soum") {
    const list = soumsOf(state.placeAimag);
    const soum = list[Number(el.dataset.i)];
    if (!soum) return;
    if (bagsOf(state.placeAimag, soum.name).length) {
      state.placeSoum = soum.name;
      render();
      return;
    }
    return choosePlace({ name: soum.name, aimag: soum.aimag, lat: soum.lat, lon: soum.lon });
  }
  if (act === "pick-soum-center") {
    const soum = soumsOf(state.placeAimag).find((x) => x.name === state.placeSoum);
    if (!soum) return;
    return choosePlace({ name: soum.name, aimag: soum.aimag, lat: soum.lat, lon: soum.lon });
  }
  if (act === "pick-bag") {
    const bag = bagsOf(state.placeAimag, state.placeSoum)[Number(el.dataset.i)];
    if (!bag) return;
    return choosePlace({ name: bag.name, soum: bag.soum, aimag: bag.aimag, lat: bag.lat, lon: bag.lon });
  }
  if (act === "place-back") {
    if (state.placeSoum) state.placeSoum = "";
    else state.placeAimag = "";
    render();
    return;
  }
  if (act === "place-up-aimag") {
    state.placeSoum = "";
    render();
    return;
  }
  if (act === "pick-aimag") {
    const p = places[Number(el.dataset.i)];
    return choosePlace(p ? { name: p.name, lat: p.lat, lon: p.lon } : null);
  }
  if (act === "save-slot") {
    const slot = el.dataset.slot;
    if (!state.here || (slot !== "winter" && slot !== "summer")) {
      state.flash = { type: "bad", text: "Эхлээд байршил эсвэл аймаг сонгоно уу." };
      render();
      return;
    }
    state.places[slot] = {
      lat: state.here.lat,
      lon: state.here.lon,
      label: state.here.label,
      savedAt: new Date().toISOString()
    };
    savePlaces(state.places);
    state.flash = { type: "ok", text: slot === "winter" ? "Өвөлжөөг хадгаллаа." : "Зусланг хадгаллаа." };
    render();
    return;
  }
  if (act === "open-slot") {
    const slot = el.dataset.slot;
    const place = state.places[slot];
    if (!place) return;
    state.wxLoading = true;
    render();
    await loadForecast({ slot, lat: place.lat, lon: place.lon, label: place.label });
    render();
    return;
  }
  if (act === "clear-slot") {
    const slot = el.dataset.slot;
    state.places[slot] = null;
    if (state.selected === slot) state.selected = "here";
    savePlaces(state.places);
    render();
    return;
  }
  if (act === "toggle-check") {
    const id = el.dataset.id;
    state.checks[id] = !state.checks[id];
    saveChecks(state.checks);
    el.classList.toggle("checked", Boolean(state.checks[id]));
    el.setAttribute("aria-pressed", state.checks[id] ? "true" : "false");
    const count = document.getElementById("check-count");
    if (count) {
      const done = THEFT_STEPS.filter((step) => state.checks[step.id]).length;
      count.textContent = `${done}/${THEFT_STEPS.length} хийсэн`;
    }
    return;
  }
  if (act === "clear-checks") {
    state.checks = {};
    saveChecks(state.checks);
    render();
    return;
  }
  if (act === "save-complaint" || act === "complaint") return saveComplaintAction();
  if (act === "clear-draft") {
    state.draft = {};
    saveDraft(state.draft);
    state.scrollTop = true;
    render();
    return;
  }
  if (act === "copy-draft" || act === "share-draft") {
    const text = buildComplaint(state.draft);
    const result = act === "copy-draft" ? ((await copyText(text)) ? "copied" : "fail") : await shareOrCopy(text);
    state.flash = flashForShare(result);
    if (state.flash) render();
    return;
  }
  if (act === "open-complaint") {
    const item = complaintById(el.dataset.id);
    if (!item) return;
    state.draft = { ...(item.fields || {}) };
    saveDraft(state.draft);
    state.scrollTop = true;
    state.flash = { type: "ok", text: "Хадгалсан өргөдлийг нээлээ." };
    render();
    return;
  }
  if (act === "copy-complaint" || act === "share-complaint") {
    const item = complaintById(el.dataset.id);
    if (!item) return;
    const result = act === "copy-complaint" ? ((await copyText(item.text)) ? "copied" : "fail") : await shareOrCopy(item.text);
    state.flash = flashForShare(result);
    if (state.flash) render();
    return;
  }
  if (act === "delete-complaint") {
    const id = el.dataset.id;
    if (state.confirmDelete !== id) {
      state.confirmDelete = id;
      state.flash = { type: "bad", text: "Устгахын тулд дахин дарна уу." };
      render();
      return;
    }
    await deleteComplaint(id);
    state.confirmDelete = null;
    state.complaints = await listComplaints();
    state.flash = { type: "ok", text: "Өргөдлийг устгалаа." };
    render();
    return;
  }
  if (act === "add-row") {
    const kind = el.dataset.kind;
    if (kind !== "incomes" && kind !== "expenses") return;
    if (state.budget[kind].length >= 12) return;
    state.budget[kind].push({ name: "", amount: "" });
    saveBudget(state.budget);
    render();
    return;
  }
  if (act === "remove-row") {
    const kind = el.dataset.kind;
    const index = Number(el.dataset.index);
    if (!state.budget[kind] || state.budget[kind].length < 2) return;
    state.budget[kind].splice(index, 1);
    saveBudget(state.budget);
    render();
    return;
  }
  if (act === "loan-example") {
    state.loan = { principal: "1000000", rate: "22", months: "12" };
    saveLoan(state.loan);
    render();
    return;
  }
  if (act === "clear-license") {
    if (!state.confirmClear) {
      state.confirmClear = true;
      render();
      return;
    }
    clearLicense();
    state.license = null;
    state.full = false;
    state.confirmClear = false;
    state.flash = { type: "ok", text: "Эрхийг энэ утаснаас арилгалаа." };
    render();
  }
}

function run(fn) {
  Promise.resolve()
    .then(fn)
    .catch((error) => {
      console.error(error);
      state.flash = { type: "bad", text: "Алдаа гарлаа. Дахин оролдоно уу." };
      render();
    });
}

export function bind() {
  bindHerdHeading();
  document.body.addEventListener("click", (event) => {
    const el = event.target instanceof Element ? event.target.closest("[data-act]") : null;
    if (!el) return;
    if (["INPUT", "TEXTAREA", "SELECT", "FORM"].includes(el.tagName)) return;
    if (el.tagName === "BUTTON" && el.getAttribute("type") === "submit") return;
    event.preventDefault();
    run(() => handle(el.dataset.act, el));
  });
  document.body.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    if (form.dataset.act === "activate") {
      doActivate(form);
      return;
    }
    if (form.dataset.act) run(() => handle(form.dataset.act, form));
  });
  document.body.addEventListener("input", onField);
  document.body.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.dataset.act === "pick-place") {
      run(() => pickAimag(target.value));
      return;
    }
    if (target instanceof HTMLSelectElement && target.dataset.act === "pick-prices-aimag") {
      state.pricesAimag = target.value;
      render();
      return;
    }
    if (target instanceof HTMLInputElement && target.dataset.herdPhoto) {
      run(() => onHerdPhoto(target));
      return;
    }
    onField(event);
  });
}
