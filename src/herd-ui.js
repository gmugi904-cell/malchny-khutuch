import { ymdInUlaanbaatar, escapeHtml, formatStamp } from "./lib/format.js";
import { bearingDeg, cardinal, distanceKm, formatDistance, mapTiles, markerOffset, normalizeDeg } from "./lib/geo.js";
import { EVENT_TYPES, HERD_TYPES, SPECIES, bogTotal, compareHerds, eventById, headTotal, herdTypeById, speciesById } from "./lib/herd.js";
import { icon } from "./icons.js";
import { state } from "./state.js";

const PRIVACY =
  "Байршил, малын бүртгэл, зураг зөвхөн энэ утсанд үлдэнэ. Серверт илгээхгүй. Байршил нь Хүний хувийн мэдээлэл хамгаалах тухай хууль (2021)-д хувийн мэдээлэлд тооцогдоно.";

function back(href) {
  return `<a class="back" href="${href}">Буцах</a>`;
}

function totalsHtml(counts) {
  const bog = bogTotal(counts);
  const heads = headTotal(counts);
  return `<p class="big" data-testid="bog-total">${bog}</p>
    <p>Бог толгой. Нийт толгой: ${heads}.</p>
    <p class="note">Шилжүүлэг: хонь·ямаа 1, үхэр 6, адуу 7, тэмээ 5. Бэлчээрийн түгээмэл тооцоо, албан дүн биш.</p>`;
}

export function pageHerdMenu() {
  return `${back("#/")}
    <h1>Миний мал</h1>
    <a class="sub" href="#/herd/count">${icon("herd")}<span>Малын тоо</span></a>
    <a class="sub" data-testid="herd-map-link" href="#/herd/map">${icon("climate")}<span>GPS, олох</span></a>
    <p class="note">${PRIVACY}</p>`;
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
      const tone = row.mismatch ? "Анхаар: " : "";
      const detail = row.mismatch
        ? `${tone}${row.label} сүргийн нийлбэр ${row.sum}, бүртгэл ${row.registry}. Зөрүү ${Math.abs(row.sum - row.registry)}. Давхар тоолоогүй.`
        : `${row.label}: сүрэг ${row.sum}, бүртгэл ${row.registry}. Таарч байна.`;
      return `<p class="${row.mismatch ? "bad" : "note"}" data-testid="herd-gap">${detail}</p>`;
    })
    .join("");
  const offer = state.herdOfferLoss
    ? `<button type="button" class="btn btn-primary" data-testid="loss-offer" data-act="loss-complaint" data-id="${escapeHtml(state.herdOfferLoss)}">Хулгайн 7 алхам, өргөдөл бөглөх</button>`
    : "";
  return `${back("#/herd")}
    <h1>Малын тоо</h1>
    <div id="herd-totals">${totalsHtml(counts)}</div>
    ${rows}
    <h2>Юу болсон бэ</h2>
    <label>Мал
      <select data-herd="eventSpecies">${speciesOptions}</select>
    </label>
    <label>Үйл явдал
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
    ${history || `<p class="note">Одоогоор хоосон.</p>`}
    <h2>Сүрэгтэй харьцуулахад</h2>
    <p class="note">Бүртгэл бол нийт тоо. Сүрэг бол түүний задаргаа. Хоёуланг нь нэмж тоолохгүй.</p>
    ${gaps || `<p class="note">Сүргийн тоо оруулаагүй.</p>`}
    <a class="btn btn-secondary" href="#/herd/map">Сүрэг, GPS</a>`;
}

function herdFixes(herdId) {
  return (state.herd.positions || []).filter((item) => item.herdId === herdId);
}

function lastFix(herdId) {
  return herdFixes(herdId)[0] || null;
}

export function pageHerdMap() {
  const form = state.herdForm;
  const herds = state.herd.herds || [];
  if (!form.selectedHerd && herds[0]) form.selectedHerd = herds[0].id;
  const selected = herds.find((item) => item.id === form.selectedHerd) || null;
  const fix = selected ? lastFix(selected.id) : null;
  const phone = state.herd.phone;
  const km = phone && fix ? distanceKm(phone, fix) : null;
  const bearing = phone && fix ? normalizeDeg(bearingDeg(phone, fix)) : null;
  const heading = state.heading;
  const arrow = bearing == null ? 0 : heading == null ? bearing : normalizeDeg(bearing - heading);
  const aim = heading == null ? "Хойшоо харуулж яв" : "Утсаа хавтгай барь. Сум сүргийг заана";
  const parsed = state.parsedFix;
  const herdOptions = [`<option value="">Сүрэг сонгох</option>`]
    .concat(
      herds.map(
        (herd) =>
          `<option value="${herd.id}" ${selected && selected.id === herd.id ? "selected" : ""}>${escapeHtml(herd.name || "Сүрэг")} · ${escapeHtml(herdTypeById(herd.species).label)}${herd.trackerId ? ` #${escapeHtml(herd.trackerId)}` : ""} · ${herd.count || 0}</option>`
      )
    )
    .join("");
  const typeOptions = HERD_TYPES.map(
    (item) => `<option value="${item.id}" ${form.herdSpecies === item.id ? "selected" : ""}>${item.label}</option>`
  ).join("");
  const center = fix || phone || { lat: 47.9, lon: 106.9 };
  const zoom = state.herdZoom || 13;
  const tiles = mapTiles(center.lat, center.lon, zoom)
    .map(
      (tile) =>
        `<img class="map-tile" data-tile="1" alt="" src="${tile.url}" style="left:${tile.left}px;top:${tile.top}px" />`
    )
    .join("");
  const pins = [];
  if (phone) {
    const spot = markerOffset(phone.lat, phone.lon, center.lat, center.lon, zoom);
    pins.push(`<span class="map-pin pin-phone" style="left:${spot.left}px;top:${spot.top}px" title="Би"></span>`);
  }
  for (const herd of herds) {
    const pos = lastFix(herd.id);
    if (!pos) continue;
    const spot = markerOffset(pos.lat, pos.lon, center.lat, center.lon, zoom);
    pins.push(`<span class="map-pin pin-animal" style="left:${spot.left}px;top:${spot.top}px"></span>`);
  }
  for (const place of mapPlaces()) {
    const spot = markerOffset(place.lat, place.lon, center.lat, center.lon, zoom);
    pins.push(`<span class="map-pin pin-place" style="left:${spot.left}px;top:${spot.top}px"></span>`);
  }
  const trailPoints = selected ? herdFixes(selected.id).slice(0, 20) : [];
  trailPoints.forEach((item, index) => {
    const spot = markerOffset(item.lat, item.lon, center.lat, center.lon, zoom);
    pins.push(`<span class="map-num" style="left:${spot.left}px;top:${spot.top}px">${index + 1}</span>`);
  });
  const trail = trailPoints
    .map(
      (item, index) =>
        `<li><strong>${index + 1}.</strong> ${escapeHtml(formatStamp(item.time))} · ${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}${item.note ? ` · ${escapeHtml(item.note)}` : ""}</li>`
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
  const parsedHtml = parsed
    ? `<div class="result" data-testid="parsed-fix">
        ${parsed.lat != null ? `<p>${parsed.lat.toFixed(5)}, ${parsed.lon.toFixed(5)}</p>` : `<p>Солбицолгүй. Сүргийн дугаар л байна.</p>`}
        ${parsed.deviceId ? `<p>Хүзүүвч #${escapeHtml(parsed.deviceId)}</p>` : ""}
        ${parsed.note ? `<p>${escapeHtml(parsed.note)}</p>` : ""}
      </div>`
    : "";
  return `${back("#/herd")}
    <h1>GPS, олох</h1>
    <p class="note">${PRIVACY}</p>
    <button type="button" class="btn btn-primary" data-act="herd-gps" data-testid="herd-gps">Миний байршил</button>
    <div class="compass-wrap">
      <div class="compass" data-arrow="1" data-bearing="${bearing ?? ""}" style="transform:rotate(${arrow}deg)">↑</div>
      <p class="big" data-testid="herd-distance">${formatDistance(km)}</p>
      <p>${bearing == null ? "Сүрэг, байршлаа сонгоно уу" : `${cardinal(bearing)} · ${Math.round(bearing)}°`}</p>
      <p class="note">${aim}. Зургийн сум хойд зүг дээр.</p>
    </div>
    <button type="button" class="btn btn-secondary" data-act="compass-on">Чиглэл асаах</button>
    <div class="map-box" data-testid="herd-map">
      ${tiles}
      ${pins.join("")}
    </div>
    <p id="map-fallback" class="note" hidden>Энэ газрын зураг хадгалаагүй. Зай, сум хангалттай. Онлайн үед нэг удаа нээвэл зураг үлдэнэ.</p>
    <p class="note">© OpenStreetMap contributors. Зөвхөн дэлгэцэн дээрх зургийг хадгална.</p>
    <div class="stack">
      <button type="button" class="btn btn-secondary" data-act="map-zoom" data-delta="1">Ойртуулах</button>
      <button type="button" class="btn btn-secondary" data-act="map-zoom" data-delta="-1">Холдуулах</button>
    </div>
    <h2>Мессеж буулгах</h2>
    <p class="note">Мессеж, Google Map холбоос, эсвэл smartspotter.net хаягаа энд буулгана. iPhone дээр хуулж буулгана. Сайтаас татахгүй.</p>
    <label>Мессеж эсвэл холбоос
      <textarea id="tracker-paste" data-testid="tracker-paste" data-herd="paste" rows="4">${escapeHtml(form.paste)}</textarea>
    </label>
    <button type="button" class="btn btn-primary" data-act="parse-tracker" data-testid="parse-tracker">Унших</button>
    ${parsedHtml}
    <label>Аль сүрэг вэ
      <select data-herd="selectedHerd" data-testid="herd-select">${herdOptions}</select>
    </label>
    <button type="button" class="btn btn-primary" data-act="save-fix">Энэ сүрэгт хадгалах</button>
    <h2>Гараар</h2>
    <label>Өргөрөг<input data-herd="manualLat" inputmode="decimal" value="${escapeHtml(form.manualLat)}" placeholder="47.92" /></label>
    <label>Уртраг<input data-herd="manualLon" inputmode="decimal" value="${escapeHtml(form.manualLon)}" placeholder="106.91" /></label>
    <button type="button" class="btn btn-secondary" data-act="save-manual">Гараар хадгалах</button>
    <h2>Миний цэг</h2>
    <div class="stack">
      <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="winter">Өвөлжөө</button>
      <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="summer">Зуслан</button>
      <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="water">Ус</button>
      <button type="button" class="btn btn-secondary" data-act="save-spot" data-kind="well">Худаг</button>
    </div>
    <h2>Сүүлийн 20 цэг</h2>
    ${trail ? `<ol class="trail">${trail}</ol>` : `<p class="note">Одоогоор хоосон.</p>`}
    <h2>Сүрэг нэмэх</h2>
    <p class="note">Нэг сүрэгт нэг хүзүүвч. Жишээ нь адуун сүрэг 69082.</p>
    <label>Нэр<input data-herd="herdName" value="${escapeHtml(form.herdName)}" placeholder="Их сүрэг" /></label>
    <label>Ямар мал
      <select data-herd="herdSpecies">${typeOptions}</select>
    </label>
    <label>Толгой<input data-herd="herdCount" inputmode="numeric" value="${escapeHtml(form.herdCount)}" /></label>
    <label>GPS дугаар<input data-herd="herdTracker" inputmode="numeric" value="${escapeHtml(form.herdTracker)}" placeholder="69082" /></label>
    <label>Тэмдэглэл<input data-herd="herdNote" value="${escapeHtml(form.herdNote)}" placeholder="Манлай гүүнд зүүсэн" /></label>
    <label>Зураг (заавал биш)<input type="file" accept="image/*" data-herd-photo="herd" /></label>
    ${form.herdPhoto ? `<img class="animal-photo" alt="" src="${form.herdPhoto}" />` : ""}
    <button type="button" class="btn btn-primary" data-act="save-herd" data-testid="save-herd">Сүрэг хадгалах</button>
    ${
      selected
        ? `<h2>${escapeHtml(selected.name)} доторх мал</h2>
           <p class="note">Нэр, зүс, тамга, ээмэг. Эдгээрт тусдаа GPS байхгүй.</p>
           <label>Нэр<input data-herd="animalName" value="${escapeHtml(form.animalName)}" /></label>
           <label>Зүс<input data-herd="animalColor" value="${escapeHtml(form.animalColor)}" /></label>
           <label>Тамга, им<input data-herd="animalBrand" value="${escapeHtml(form.animalBrand)}" /></label>
           <label>Ээмэг<input data-herd="animalTag" value="${escapeHtml(form.animalTag)}" /></label>
           <label>Зураг (заавал биш)<input type="file" accept="image/*" data-herd-photo="member" /></label>
           ${form.photoData ? `<img class="animal-photo" alt="" src="${form.photoData}" />` : ""}
           <button type="button" class="btn btn-secondary" data-act="save-member">Мал нэмэх</button>
           ${members}`
        : ""
    }`;
}

function mapPlaces() {
  const spots = [];
  if (state.places.winter) spots.push({ ...state.places.winter, name: "Өвөлжөө" });
  if (state.places.summer) spots.push({ ...state.places.summer, name: "Зуслан" });
  for (const spot of state.herd.spots || []) spots.push(spot);
  return spots.filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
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
