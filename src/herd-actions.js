import { ymdInUlaanbaatar } from "./lib/format.js";
import { bogTotal, clampCount, eventById, headTotal, speciesById, withCount } from "./lib/herd.js";
import { matchHerd, readTrackerFix } from "./lib/tracker.js";
import { render } from "./render.js";
import { saveDraft, savePlaces } from "./storage.js";
import { saveHerd } from "./herd-store.js";
import { state } from "./state.js";

function today() {
  return ymdInUlaanbaatar(new Date()).replace(/-/g, ".");
}

function flash(type, text) {
  state.flash = { type, text };
}

function remember() {
  saveHerd(state.herd);
}

function addPosition(herdId, fix) {
  const herd = (state.herd.herds || []).find((item) => item.id === herdId);
  if (!herd) return false;
  if (fix.deviceId && !herd.trackerId) herd.trackerId = String(fix.deviceId).replace(/^#/, "");
  state.herd.positions.unshift({
    id: `p_${Date.now()}`,
    herdId,
    lat: fix.lat,
    lon: fix.lon,
    time: new Date().toISOString(),
    note: fix.note || "",
    deviceId: fix.deviceId || null,
    sourceId: fix.sourceId || "manual",
    speed: fix.speed ?? null
  });
  const kept = [];
  const seen = {};
  for (const item of state.herd.positions) {
    const key = item.herdId;
    seen[key] = seen[key] || 0;
    if (seen[key] >= 20) continue;
    seen[key] += 1;
    kept.push(item);
  }
  state.herd.positions = kept;
  remember();
  return true;
}

function readPhone() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const phone = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          time: new Date().toISOString()
        };
        state.herd.phone = phone;
        remember();
        resolve(phone);
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
  });
}

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 800 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("photo"));
    };
    image.src = url;
  });
}

export function onHerdInput(target) {
  const key = target.dataset.herd;
  if (target.dataset.herd === "count") {
    state.herd.counts = withCount(state.herd.counts, target.dataset.species, target.value);
    remember();
    const big = document.querySelector("[data-testid=bog-total]");
    if (big) big.textContent = String(bogTotal(state.herd.counts));
    const line = big?.nextElementSibling;
    if (line) line.textContent = `Бог толгой. Нийт толгой: ${headTotal(state.herd.counts)}.`;
    return true;
  }
  if (!key || !(key in state.herdForm)) return false;
  state.herdForm[key] = target.value;
  return true;
}

export async function handleHerd(act, el) {
  if (act === "herd-bump") {
    const delta = Number(el.dataset.delta);
    const species = el.dataset.species;
    const next = clampCount((state.herd.counts[species] || 0) + delta);
    if (next === (state.herd.counts[species] || 0)) return true;
    state.herd.counts = withCount(state.herd.counts, species, next);
    state.herd.events.unshift({
      id: `e_${Date.now()}`,
      type: "adjust",
      label: delta > 0 ? "Гараар нэмэв" : "Гараар хасав",
      species,
      quantity: 1,
      date: today(),
      note: "",
      createdAt: new Date().toISOString()
    });
    remember();
    render();
    return true;
  }
  if (act === "save-event") {
    const form = state.herdForm;
    const type = eventById(form.eventType);
    const qty = Math.max(1, Math.round(Number(form.eventQty) || 1));
    const current = state.herd.counts[form.eventSpecies] || 0;
    state.herd.counts = withCount(state.herd.counts, form.eventSpecies, current + type.sign * qty);
    const event = {
      id: `e_${Date.now()}`,
      type: type.id,
      label: type.label,
      species: form.eventSpecies,
      quantity: qty,
      date: form.eventDate || today(),
      note: form.eventNote || "",
      createdAt: new Date().toISOString()
    };
    state.herd.events.unshift(event);
    state.herd.events = state.herd.events.slice(0, 200);
    state.herdOfferLoss = type.id === "lost" ? event.id : null;
    state.herdForm.eventNote = "";
    remember();
    flash("ok", "Бүртгэлээ.");
    render();
    return true;
  }
  if (act === "loss-complaint") {
    const event = state.herd.events.find((item) => item.id === el.dataset.id);
    if (!event) return true;
    const herd = (state.herd.herds || []).find((item) => item.id === event.herdId);
    const label = speciesById(event.species).label;
    state.draft = {
      ...state.draft,
      when: event.date || today(),
      animals: herd ? `${herd.name}, ${label} ${event.quantity}` : `${label} ${event.quantity}`,
      marks: state.draft.marks || "",
      extra: event.note || ""
    };
    saveDraft(state.draft);
    state.herdOfferLoss = null;
    location.hash = "#/complaint";
    return true;
  }
  if (act === "save-herd") {
    const form = state.herdForm;
    if (!form.herdName.trim() && !form.herdTracker.trim()) {
      flash("bad", "Сүргийн нэр эсвэл GPS дугаар оруулна уу.");
      render();
      return true;
    }
    const trackerId = form.herdTracker.replace(/^#/, "").trim();
    state.herd.herds.unshift({
      id: `h_${Date.now()}`,
      name: form.herdName.trim() || `Сүрэг ${trackerId}`,
      species: form.herdSpecies || "horse",
      count: Math.max(0, Math.round(Number(form.herdCount) || 0)),
      trackerId,
      note: form.herdNote.trim(),
      photoData: form.herdPhoto || "",
      animals: []
    });
    state.herdForm.selectedHerd = state.herd.herds[0].id;
    state.herdForm.herdName = "";
    state.herdForm.herdCount = "";
    state.herdForm.herdTracker = "";
    state.herdForm.herdNote = "";
    state.herdForm.herdPhoto = "";
    remember();
    flash("ok", "Сүрэг хадгалагдлаа.");
    render();
    return true;
  }
  if (act === "save-member") {
    const herd = (state.herd.herds || []).find((item) => item.id === state.herdForm.selectedHerd);
    if (!herd) {
      flash("bad", "Эхлээд сүрэг сонгоно уу.");
      render();
      return true;
    }
    if (!state.herdForm.animalName.trim()) {
      flash("bad", "Малын нэрийг бичнэ үү.");
      render();
      return true;
    }
    herd.animals = herd.animals || [];
    herd.animals.unshift({
      id: `a_${Date.now()}`,
      name: state.herdForm.animalName.trim(),
      color: state.herdForm.animalColor.trim(),
      brand: state.herdForm.animalBrand.trim(),
      tag: state.herdForm.animalTag.trim(),
      photoData: state.herdForm.photoData || ""
    });
    state.herdForm.animalName = "";
    state.herdForm.animalColor = "";
    state.herdForm.animalBrand = "";
    state.herdForm.animalTag = "";
    state.herdForm.photoData = "";
    remember();
    flash("ok", "Мал сүрэгт нэмэгдлээ. GPS нь сүргийнх.");
    render();
    return true;
  }
  if (act === "pick-animal") {
    state.herdForm.selectedHerd = el.dataset.id;
    location.hash = "#/herd/map";
    return true;
  }
  if (act === "herd-gps") {
    const phone = await readPhone();
    flash(phone ? "ok" : "bad", phone ? "Байршил авлаа." : "Байршил авч чадсангүй. Гараар оруулж болно.");
    render();
    return true;
  }
  if (act === "parse-tracker") {
    const fix = readTrackerFix(state.herdForm.paste);
    state.parsedFix = fix && fix.lat != null ? fix : fix;
    if (!fix) {
      flash("bad", "Солбицол, хүзүүвчний дугаар олдсонгүй. Мессежээ бүтнээр нь буулгана уу.");
      render();
      return true;
    }
    const match = matchHerd(state.herd.herds, fix);
    if (match) state.herdForm.selectedHerd = match.id;
    if (fix.lat == null) {
      flash(match ? "ok" : "bad", match ? `${match.name} сонгогдлоо. Солбицолгүй тул Google Map холбоос буулгана уу.` : "Ийм дугаартай сүрэг алга. Эхлээд сүрэг нэмнэ үү.");
    } else if (match) {
      flash("ok", `#${fix.deviceId} дугаар ${match.name} дээр таарлаа.`);
    } else {
      flash("ok", "Солбицол уншлаа. Сүргээ сонгоод хадгална уу.");
    }
    render();
    return true;
  }
  if (act === "save-fix" || act === "save-manual") {
    const herdId = state.herdForm.selectedHerd;
    const fix =
      act === "save-manual"
        ? {
            lat: Number(state.herdForm.manualLat),
            lon: Number(state.herdForm.manualLon),
            deviceId: null,
            note: "",
            speed: null,
            sourceId: "manual"
          }
        : state.parsedFix;
    if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) {
      flash("bad", "Эхлээд мессеж уншуулж, эсвэл өргөрөг уртраг бичнэ үү.");
      render();
      return true;
    }
    if (!addPosition(herdId, fix)) {
      flash("bad", "Сүрэг сонгоно уу.");
      render();
      return true;
    }
    flash("ok", "Байршил хадгалагдлаа. Зөвхөн энэ утсанд үлдэнэ.");
    render();
    return true;
  }
  if (act === "save-spot") {
    const phone = state.herd.phone || (await readPhone());
    if (!phone) {
      flash("bad", "Эхлээд өөрийн байршлаа авна уу.");
      render();
      return true;
    }
    const kind = el.dataset.kind;
    const names = { winter: "Өвөлжөө", summer: "Зуслан", water: "Ус", well: "Худаг" };
    if (kind === "winter" || kind === "summer") {
      state.places[kind] = { lat: phone.lat, lon: phone.lon, label: names[kind], savedAt: new Date().toISOString() };
      savePlaces(state.places);
    } else {
      state.herd.spots = (state.herd.spots || []).filter((item) => item.kind !== kind);
      state.herd.spots.push({ kind, name: names[kind], lat: phone.lat, lon: phone.lon });
      remember();
    }
    flash("ok", `${names[kind]} хадгалагдлаа.`);
    render();
    return true;
  }
  if (act === "map-zoom") {
    const next = (state.herdZoom || 13) + Number(el.dataset.delta || 0);
    state.herdZoom = Math.min(16, Math.max(11, next));
    render();
    return true;
  }
  if (act === "compass-on") {
    const Orientation = window.DeviceOrientationEvent;
    if (Orientation && typeof Orientation.requestPermission === "function") {
      const result = await Orientation.requestPermission();
      if (result !== "granted") {
        flash("bad", "Чиглэл зөвшөөрөгдсөнгүй. Хойшоо харуулж явбал сум хангалттай.");
        render();
        return true;
      }
    }
    flash("ok", "Чиглэл ассан. Утсаа хавтгай барина уу.");
    render();
    return true;
  }
  return false;
}

export async function onHerdPhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const data = await resizePhoto(file);
    if (data.length > 500000) {
      flash("bad", "Зураг хэт том байна. Өөр зураг сонгоно уу.");
    } else {
      const field = input.dataset.herdPhoto === "herd" ? "herdPhoto" : "photoData";
      state.herdForm[field] = data;
    }
  } catch {
    flash("bad", "Зураг уншигдсангүй.");
  }
  render();
}

export function bindHerdHeading() {
  const onHeading = (event) => {
    const heading =
      typeof event.webkitCompassHeading === "number"
        ? event.webkitCompassHeading
        : event.absolute && event.alpha != null
          ? (360 - event.alpha + 360) % 360
          : null;
    if (heading == null) return;
    state.heading = heading;
    const arrow = document.querySelector("[data-arrow]");
    if (!arrow || arrow.dataset.bearing === "") return;
    const bearing = Number(arrow.dataset.bearing);
    if (Number.isNaN(bearing)) return;
    const turn = (((bearing - heading) % 360) + 360) % 360;
    arrow.style.transform = `rotate(${turn}deg)`;
  };
  window.addEventListener("deviceorientationabsolute", onHeading, true);
  window.addEventListener("deviceorientation", onHeading, true);
}
