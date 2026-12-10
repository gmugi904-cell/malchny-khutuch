import { ymdInUlaanbaatar, escapeHtml } from "./lib/format.js";
import { EVENT_TYPES, HERD_TYPES, SPECIES, bogTotal, compareHerds, eventById, headTotal, herdTypeById, speciesById } from "./lib/herd.js";
import { icon } from "./icons.js";
import { state } from "./state.js";
import { gpsSectionHtml } from "./home-ui.js";

const PRIVACY = "Зөвхөн энэ утсанд хадгална. Серверт илгээхгүй.";

function back(href) {
  return `<a class="back" href="${href}">Буцах</a>`;
}

function totalsHtml(counts) {
  const bog = bogTotal(counts);
  const heads = headTotal(counts);
  return `<p class="big" data-testid="bog-total">${bog}</p>
    <p>Бог толгой · нийт ${heads}</p>
    <details class="help"><summary>?</summary><p>Хонь, ямаа 1 · үхэр 6 · адуу 7 · тэмээ 5. Албан дүн биш.</p></details>`;
}

export function pageHerdMenu() {
  return `${back("#/menu")}
    <h1>Миний мал</h1>
    <a class="sub" href="#/herd/count">${icon("herd")}<span>Малын тоо</span></a>
    <a class="sub" data-testid="herd-map-link" href="#/herd/map">${icon("pin")}<span>Сүрэг, GPS</span></a>`;
}

export function pageHerdCount() {
  const counts = state.herd.counts;
  const form = state.herdForm;
  const rows = SPECIES.map((item) => `<div class="count-row">
      <strong>${item.label}</strong>
      <button type="button" data-act="herd-bump" data-species="${item.id}" data-delta="-1" aria-label="${item.label} хасах">−</button>
      <input data-herd="count" data-species="${item.id}" inputmode="numeric" value="${counts[item.id] || 0}" aria-label="${item.label} тоо" />
      <button type="button" data-act="herd-bump" data-species="${item.id}" data-delta="1" aria-label="${item.label} нэмэх">+</button>
    </div>`).join("");
  const speciesOptions = SPECIES.map((item) => `<option value="${item.id}" ${form.eventSpecies === item.id ? "selected" : ""}>${item.label}</option>`).join("");
  const typeOptions = EVENT_TYPES.map((item) => `<option value="${item.id}" ${form.eventType === item.id ? "selected" : ""}>${item.label}</option>`).join("");
  const history = state.herd.events
    .slice(0, 20)
    .map((event) => {
      const loss = event.type === "lost" ? `<button type="button" class="btn btn-secondary" data-act="loss-complaint" data-id="${escapeHtml(event.id)}">Хулгайн заавар</button>` : "";
      return `<article class="saved">
        <h3>${escapeHtml(event.label || eventById(event.type).label)} · ${escapeHtml(speciesById(event.species).label)} ${event.quantity}</h3>
        <p class="note">${escapeHtml(event.date || "")} ${escapeHtml(event.note || "")}</p>
        ${loss}
      </article>`;
    })
    .join("");
  const gaps = compareHerds(counts, state.herd.herds || [])
    .filter((row) => row.herdCount > 0)
    .map((row) => {
      const detail = row.mismatch
        ? `Анхаар: ${row.label} сүрэг ${row.sum}, бүртгэл ${row.registry}`
        : `${row.label}: ${row.sum} ✓`;
      return `<p class="${row.mismatch ? "bad" : "note"}" data-testid="herd-gap">${detail}</p>`;
    })
    .join("");
  const offer = state.herdOfferLoss
    ? `<button type="button" class="btn btn-primary" data-testid="loss-offer" data-act="loss-complaint" data-id="${escapeHtml(state.herdOfferLoss)}">Хулгайн заавар</button>`
    : "";
  return `${back("#/menu")}
    <h1>Малын тоо</h1>
    <div id="herd-totals">${totalsHtml(counts)}</div>
    ${rows}
    ${gaps}
    <h2>Өөрчлөлт</h2>
    <label>Мал
      <select data-herd="eventSpecies">${speciesOptions}</select>
    </label>
    <label>Юу болсон
      <select data-herd="eventType">${typeOptions}</select>
    </label>
    <label>Тоо
      <input data-herd="eventQty" inputmode="numeric" value="${escapeHtml(form.eventQty)}" />
    </label>
    <label>Огноо
      <input data-herd="eventDate" value="${escapeHtml(form.eventDate)}" placeholder="${ymdInUlaanbaatar(new Date()).replace(/-/g, ".")}" />
    </label>
    <label>Тэмдэглэл
      <input data-herd="eventNote" value="${escapeHtml(form.eventNote)}" />
    </label>
    <button type="button" class="btn btn-primary" data-act="save-event" data-testid="save-event">Бүртгэх</button>
    ${offer}
    <h2>Түүх</h2>
    ${history || `<p class="note">Хоосон</p>`}`;
}

/** Per-herd GPS cards first, then herd list, add form and rarely used tools. */
export function pageHerdMap() {
  const form = state.herdForm;
  const herds = state.herd.herds || [];
  if (!form.selectedHerd && herds[0]) form.selectedHerd = herds[0].id;
  const selected = herds.find((item) => item.id === form.selectedHerd) || null;
  const herdOptions = herds
    .map((herd) => `<option value="${herd.id}" ${selected && selected.id === herd.id ? "selected" : ""}>${escapeHtml(herd.name || "Сүрэг")}</option>`)
    .join("");
  const typeOptions = HERD_TYPES.map(
    (item) => `<option value="${item.id}" ${form.herdSpecies === item.id ? "selected" : ""}>${item.label}</option>`
  ).join("");
  const list = herds
    .map(
      (herd) => `<article class="saved">
        <h3>${escapeHtml(herd.name || "Сүрэг")}${herd.count ? ` · ${herd.count}` : ""}</h3>
        <p class="note">${escapeHtml(herdTypeById(herd.species).label)}${herd.trackerId ? ` · GPS ${escapeHtml(herd.trackerId)}` : ""}</p>
        <button type="button" data-act="delete-herd" data-id="${escapeHtml(herd.id)}">${state.confirmDelete === herd.id ? "Дахин дар" : "Устгах"}</button>
      </article>`
    )
    .join("");
  const members = selected
    ? (selected.animals || [])
        .map(
          (animal) => `<article class="saved">
            <h3>${escapeHtml(animal.name || "Нэргүй")}</h3>
            <p class="note">${escapeHtml([animal.color, animal.brand, animal.tag].filter(Boolean).join(" · "))}</p>
            ${animal.photoData ? `<img class="animal-photo" alt="" src="${animal.photoData}" />` : ""}
          </article>`
        )
        .join("")
    : "";
  return `${back("#/menu")}
    ${gpsSectionHtml() || "<h1>Сүрэг</h1>"}
    ${list || `<p class="note">Сүрэг алга</p>`}
    <h2>Нэмэх</h2>
    <label>Нэр<input data-herd="herdName" value="${escapeHtml(form.herdName)}" placeholder="Сүргийн нэр" /></label>
    <label>Мал
      <select data-herd="herdSpecies">${typeOptions}</select>
    </label>
    <label>Толгой<input data-herd="herdCount" inputmode="numeric" value="${escapeHtml(form.herdCount)}" /></label>
    <label>GPS дугаар<input data-herd="herdTracker" inputmode="numeric" value="${escapeHtml(form.herdTracker)}" placeholder="GPS дугаар" /></label>
    <label>Тэмдэглэл<input data-herd="herdNote" value="${escapeHtml(form.herdNote)}" placeholder="Заавал биш" /></label>
    <label>Зураг<input type="file" accept="image/*" data-herd-photo="herd" /></label>
    ${form.herdPhoto ? `<img class="animal-photo" alt="" src="${form.herdPhoto}" />` : ""}
    <button type="button" class="btn btn-primary" data-act="save-herd" data-testid="save-herd">Хадгалах</button>
    ${herds.length ? `<details class="help block">
      <summary>Доторх мал</summary>
      <label>Сүрэг<select data-herd="selectedHerd" data-testid="herd-select">${herdOptions}</select></label>
      <label>Нэр<input data-herd="animalName" value="${escapeHtml(form.animalName)}" /></label>
      <label>Зүс<input data-herd="animalColor" value="${escapeHtml(form.animalColor)}" /></label>
      <label>Тамга<input data-herd="animalBrand" value="${escapeHtml(form.animalBrand)}" /></label>
      <label>Ээмэг<input data-herd="animalTag" value="${escapeHtml(form.animalTag)}" /></label>
      <label>Зураг<input type="file" accept="image/*" data-herd-photo="member" /></label>
      ${form.photoData ? `<img class="animal-photo" alt="" src="${form.photoData}" />` : ""}
      <button type="button" class="btn btn-secondary" data-act="save-member">Нэмэх</button>
      ${members}
    </details>
    <details class="help block">
      <summary>Байршил гараар</summary>
      <label>Өргөрөг<input data-herd="manualLat" inputmode="decimal" value="${escapeHtml(form.manualLat)}" placeholder="47.92" /></label>
      <label>Уртраг<input data-herd="manualLon" inputmode="decimal" value="${escapeHtml(form.manualLon)}" placeholder="106.91" /></label>
      <button type="button" class="btn btn-secondary" data-act="save-manual">Хадгалах</button>
    </details>` : ""}
    <details class="help block">
      <summary>Миний цэг</summary>
      <div class="stack">
        <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="winter">Өвөлжөө</button>
        <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="summer">Зуслан</button>
        <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="water">Ус</button>
        <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="well">Худаг</button>
      </div>
    </details>
    <p class="note">${PRIVACY}</p>`;
}

export function pagePaste() {
  return `${back("#/herd/map")}
    <h1>Буулгах</h1>
    <label class="sr">Мессеж, холбоос
      <textarea id="paste-box" data-paste="1" rows="5" placeholder="Энд буулгана"></textarea>
    </label>
    <button type="button" class="btn btn-primary" data-act="paste-read">Унших</button>`;
}

export function afterHerdRender() {
  const images = document.querySelectorAll("[data-tile]");
  if (!images.length) return;
  let pending = images.length;
  const finish = () => {
    pending -= 1;
    if (pending > 0) return;
    const ok = [...images].some((img) => img.naturalWidth > 0);
    const note = document.getElementById("map-fallback");
    if (note) note.hidden = ok;
  };
  images.forEach((img) => {
    if (img.complete) finish();
    else {
      img.addEventListener("load", finish, { once: true });
      img.addEventListener("error", finish, { once: true });
    }
  });
}

export { PRIVACY };
