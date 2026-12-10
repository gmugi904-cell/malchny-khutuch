import { places } from "./content.js";
import { getAwait } from "./await.js";
import { icon } from "./icons.js";
import { buildWarnings } from "./lib/forecast.js";
import { alertWhen, windAlerts, windFromWord, windLevel, windLevelName } from "./lib/wind.js";
import { escapeHtml, formatMeasure } from "./lib/format.js";
import { bearingDeg, cardinal, distanceKm, formatDistance, mapTiles, markerOffset, normalizeDeg } from "./lib/geo.js";
import { ageMinutes, clockLabel, currentPeriodId, nearPoints, nextDaySummary, relativeAgo, summarizePeriods, ubNow } from "./lib/home.js";
import { spotterUrl } from "./lib/tracker.js";
import { state } from "./state.js";
import { currentEntry } from "./weather.js";
import { pricesCardHtml } from "./prices-ui.js";

const t0 = (n) => `${Math.round(n)}°`;

function warnLabels(points) {
  const warnings = buildWarnings(points);
  const labels = [];
  if (warnings.some((w) => w.type === "cold")) labels.push("Хүйтэн");
  if (warnings.some((w) => w.type === "wind")) labels.push("Шуурга");
  if (warnings.some((w) => w.type === "snow")) labels.push("Их цас");
  if (warnings.some((w) => w.type === "rain")) labels.push("Их бороо");
  return labels;
}

function rainOrSnow(p) {
  if (p.snow >= 0.1) return `<span class="wx-row">${icon("snow")}${formatMeasure(p.snow)}</span>`;
  if (p.precip >= 0.1) return `<span class="wx-row">${icon("drop")}${formatMeasure(p.precip)}</span>`;
  return "";
}

function cell(p, curId) {
  if (p.empty) return `<div class="wx-cell"><span class="wx-name">${p.label}</span><strong class="wx-temp">—</strong></div>`;
  const cold = p.tMin <= -30 ? " cold" : "";
  const cur = p.id === curId ? " cur" : "";
  return `<div class="wx-cell${cold}${cur}">
    <span class="wx-name">${p.label}</span>
    <strong class="wx-temp">${t0(p.temp)}</strong>
    <span class="wx-rows">${rainOrSnow(p)}</span>
  </div>`;
}

function aimagSelect() {
  const options = places.map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`).join("");
  return `<select class="big-select" data-act="pick-place" data-testid="aimag" aria-label="Аймаг">
    <option value="">Аймаг сонгох</option>
    ${options}
  </select>`;
}

const r0 = (n) => String(Math.round(n));

function windyUrl(place) {
  const lat = Number(place.lat).toFixed(3);
  const lon = Number(place.lon).toFixed(3);
  return "https://www.windy.com/" + lat + "/" + lon + "?" + lat + "," + lon + ",10";
}

/** The 3-hour point covering now (points are Ulaanbaatar local time). */
function currentPoint(points, stamp) {
  let found = null;
  for (const p of points || []) {
    if (p.time <= stamp) found = p;
    else break;
  }
  return found || (points || [])[0] || null;
}

function windDirArrow(deg, cls) {
  if (deg == null) return "";
  const blowTo = (Number(deg) + 180) % 360;
  return '<span class="' + cls + '" style="transform:rotate(' + blowTo + 'deg)" aria-hidden="true">' + icon("arrow") + "</span>";
}

/** Wind now: big m/s, gusts, direction word + arrow. */
function windNowHtml(points, stamp) {
  const p = currentPoint(points, stamp);
  if (!p) return "";
  const level = windLevel(p);
  const dirWord = windFromWord(p.dir);
  const gust = p.gust > p.wind ? '<span class="wind-gust">ширүүсэлт ' + r0(p.gust) + "</span>" : "";
  const dir = dirWord
    ? '<span class="wind-dir">' + windDirArrow(p.dir, "wind-arrow") + "<span>" + escapeHtml(dirWord) + "</span></span>"
    : "";
  return '<div class="wind-now lvl' + level + '" data-testid="wind-now">' +
    '<span class="wind-ico">' + icon("wind") + "</span>" +
    '<span class="wind-main"><span class="wind-big">' + r0(p.wind) + '</span><span class="wind-unit">м/с</span></span>' +
    ((gust || dir) ? '<span class="wind-sub">' + gust + dir + "</span>" : "") +
    "</div>";
}

/** One line per upcoming strong-wind run (max 2), worst first-ish: chronological. */
function windAlertHtml(points, ub) {
  const runs = windAlerts(points, ub.stamp);
  if (!runs.length) return "";
  const sorted = [...runs].sort((a, b) => b.level - a.level || a.start.localeCompare(b.start)).slice(0, 1);
  return sorted
    .map((run) => {
      const name = windLevelName(run.level, run.snow);
      return '<a class="wind-alert lvl' + run.level + '" href="#/weather" data-testid="wind-alert">' + icon("wind") +
        "<span>" + escapeHtml(alertWhen(run, ub.ymd)) + " · " + escapeHtml(name) + " · " + r0(run.wind) + " м/с</span></a>";
    })
    .join("");
}

/** Horizontally scrollable 3-hour row: hour, temp, feels, wind + gust + arrow. */
function hourRowHtml(points, stamp) {
  const list = (points || []).filter((p) => p.time >= addH(stamp, -3));
  let start = list.findIndex((p) => p.time <= stamp);
  if (start < 0) start = 0;
  const cells = list.slice(start, start + 9);
  if (!cells.length) return "";
  const todayYmd = stamp.slice(0, 10);
  const html = cells
    .map((p, i) => {
      const level = windLevel(p);
      const day = p.time.slice(0, 10);
      const tag = i > 0 && day !== cells[i - 1].time.slice(0, 10)
        ? '<span class="hr-day">' + (day === addH(todayYmd + "T00:00", 24).slice(0, 10) ? "маргааш" : day.slice(5).replace("-", ".")) + "</span>"
        : "";
      const feels = p.feels == null ? "" : '<span class="hr-feels">' + t0(p.feels) + "</span>";
      const gust = p.gust >= p.wind + 3 ? '<span class="hr-gust">' + r0(p.gust) + "</span>" : "";
      return '<div class="hr-cell" data-testid="hour-cell">' +
        '<span class="hr-time">' + tag + p.time.slice(11, 16) + "</span>" +
        '<strong class="hr-temp">' + t0(p.temp) + "</strong>" + feels +
        '<span class="hr-wind lvl' + level + '">' + windDirArrow(p.dir, "hr-arrow") + "<span>" + r0(p.wind) + "</span>" + gust + "</span>" +
        "</div>";
    })
    .join("");
  return '<div class="hr-row" data-testid="hour-row">' + html + "</div>";
}

function addH(stamp, hours) {
  const [date, time] = stamp.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const h = Number(time.slice(0, 2));
  return new Date(Date.UTC(y, m - 1, d, h + hours)).toISOString().slice(0, 16);
}

function weatherHtml() {
  const { place, entry } = currentEntry();
  if (!place) {
    return `<section class="panel wx" data-testid="home-weather">
      <h2 class="card-title">${icon("climate")}Цаг агаар</h2>
      <button type="button" class="btn btn-primary" data-act="gps" data-testid="gps">${icon("pin")}Миний байршил</button>
      <a class="btn btn-secondary" href="#/place" data-testid="change-place">Газар сонгох</a>
      ${state.wxLoading ? `<p class="note">…</p>` : ""}
    </section>`;
  }
  const label = escapeHtml(entry?.label || place.label || "Цаг агаар");
  const head = `<div class="wx-head">
      <a class="wx-place" href="#/weather">${icon("pin")}<span>${label}</span></a>
      <a class="change-btn" href="#/place" data-testid="change-place">Солих</a>
      <button type="button" class="icon-btn" data-act="refresh-weather" aria-label="Шинэчлэх">${icon("refresh")}</button>
    </div>`;
  if (!entry?.points?.length) {
    const text = state.wxLoading ? "…" : state.online ? "Мэдээ алга" : "Офлайн · мэдээ алга";
    return `<section class="panel wx" data-testid="home-weather">${head}<p class="note">${text}</p></section>`;
  }
  const now = new Date();
  const ub = ubNow(now);
  const days = [...new Set(entry.points.map((p) => p.time.slice(0, 10)))];
  const today = days.includes(ub.ymd) ? ub.ymd : days[0];
  const periods = summarizePeriods(entry.points, today);
  const curId = today === ub.ymd ? currentPeriodId(ub.hour) : "";
  const next = nextDaySummary(entry.points, today);
  const nextHtml = next
    ? `<p class="wx-next"><strong>Маргааш</strong> ${t0(next.tMin)} … ${t0(next.tMax)}
        <span class="wx-row">${icon("wind")}${Math.round(next.wind)}</span>
        ${next.snow >= 0.1 ? `<span class="wx-row">${icon("snow")}${formatMeasure(next.snow)}</span>` : next.precip >= 0.1 ? `<span class="wx-row">${icon("drop")}${formatMeasure(next.precip)}</span>` : ""}
      </p>`
    : "";
  const labels = warnLabels(nearPoints(entry.points, now)).filter((l) => l !== "Шуурга");
  const alert = labels.length
    ? `<a class="home-alert" href="#/weather" data-testid="home-warning">${icon("alert")}<span>${escapeHtml(labels.join(" · "))}</span></a>`
    : "";
  const windAlertsHtml = windAlertHtml(entry.points, ub);
  const stamp = clockLabel(entry.fetchedAt, now);
  const off = !state.online;
  const failed = !off && state.wxError;
  const note = off
    ? `Офлайн · хадгалсан · ${stamp}`
    : failed
      ? `Шинэчилж чадсангүй · ${stamp}`
      : state.wxLoading
        ? `Шинэчилж байна…`
        : `Шинэчилсэн: ${stamp}`;
  const foot = `<div class="wx-foot">
      <p class="wx-stamp${off || failed ? " off" : ""}" data-testid="home-updated">${note}</p>
      <a class="windy-link" href="${windyUrl(place)}" target="_blank" rel="noopener" data-testid="windy-link">Windy ↗</a>
    </div>`;
  return `${alert}<section class="panel wx" data-testid="home-weather">
    ${head}
    ${windNowHtml(entry.points, ub.stamp)}
    ${windAlertsHtml}
    <div class="wx-grid">${periods.map((p) => cell(p, curId)).join("")}</div>
    ${hourRowHtml(entry.points, ub.stamp)}
    <div class="wx-bottom">${nextHtml}${foot}</div>
  </section>`;
}

function lastFix(herdId) {
  return (state.herd.positions || []).find((item) => item.herdId === herdId) || null;
}

function mapHtml(herd, fix) {
  const zoom = state.herdZoom || 13;
  const phone = state.herd.phone;
  const tiles = mapTiles(fix.lat, fix.lon, zoom)
    .map((tile) => `<img class="map-tile" data-tile="1" alt="" src="${tile.url}" style="left:${tile.left}px;top:${tile.top}px" />`)
    .join("");
  const pins = [];
  (state.herd.positions || [])
    .filter((item) => item.herdId === herd.id)
    .slice(1, 20)
    .forEach((item) => {
      const s = markerOffset(item.lat, item.lon, fix.lat, fix.lon, zoom);
      pins.push(`<span class="map-dot" style="left:${s.left}px;top:${s.top}px"></span>`);
    });
  if (phone) {
    const s = markerOffset(phone.lat, phone.lon, fix.lat, fix.lon, zoom);
    pins.push(`<span class="map-pin pin-phone" style="left:${s.left}px;top:${s.top}px" title="Би"></span>`);
  }
  pins.push(`<span class="map-pin pin-animal pin-big" style="left:160px;top:160px"></span>`);
  return `<div class="map-wrap">
    <div class="map-box" data-testid="herd-map">${tiles}${pins.join("")}</div>
    <div class="map-zoom">
      <button type="button" data-act="map-zoom" data-delta="1" aria-label="Ойртуулах">+</button>
      <button type="button" data-act="map-zoom" data-delta="-1" aria-label="Холдуулах">−</button>
    </div>
    <p id="map-fallback" class="note" hidden>Газрын зураг алга</p>
  </div>`;
}

function herdCard(herd) {
  const fix = lastFix(herd.id);
  const phone = state.herd.phone;
  const now = new Date();
  const km = phone && fix ? distanceKm(phone, fix) : null;
  const bearing = phone && fix ? normalizeDeg(bearingDeg(phone, fix)) : null;
  const heading = state.heading;
  const turn = bearing == null ? 0 : heading == null ? bearing : normalizeDeg(bearing - heading);
  const ago = fix ? relativeAgo(fix.time, now) : "";
  const stale = fix && ageMinutes(fix.time, now) > 180 ? " stale" : "";
  const open = state.homeMap === herd.id && fix;
  const count = herd.count ? `<span class="herd-count">${herd.count}</span>` : "";
  let middle;
  if (!fix) {
    middle = `<span class="herd-empty">Байршил алга</span>`;
  } else if (!phone) {
    middle = `<span class="herd-empty">${icon("pin")}Миний байршил?</span>`;
  } else {
    middle = `<span class="herd-arrow" data-arrow="1" data-bearing="${bearing}" style="transform:rotate(${turn}deg)">${icon("arrow")}</span>
      <span class="herd-dist"><strong>${formatDistance(km)}</strong><small>${cardinal(bearing)}</small></span>`;
  }
  const awaiting = getAwait()?.id === herd.id;
  const hasLink = Boolean(spotterUrl(herd.trackerId));
  const pasteMode = awaiting || !hasLink;
  const button = pasteMode
    ? `<button type="button" class="btn btn-primary herd-btn paste" data-act="herd-paste" data-id="${escapeHtml(herd.id)}" data-testid="herd-paste">${icon("clip")}Буулгах</button>`
    : `<button type="button" class="btn btn-primary herd-btn" data-act="herd-refresh" data-id="${escapeHtml(herd.id)}" data-testid="herd-refresh">${icon("refresh")}Шинэчлэх</button>`;
  const again = awaiting && hasLink
    ? `<button type="button" class="link-btn" data-act="herd-refresh" data-id="${escapeHtml(herd.id)}">Дахин нээх</button>`
    : "";
  const main = fix
    ? `data-act="card-toggle" data-id="${escapeHtml(herd.id)}" aria-expanded="${open ? "true" : "false"}"`
    : "disabled";
  return `<article class="herd-card" data-testid="herd-card">
    <button type="button" class="herd-main" ${main}>
      <span class="herd-name">${escapeHtml(herd.name || "Сүрэг")}${count}</span>
      <span class="herd-body">${middle}</span>
      <span class="herd-ago${stale}">${ago || "—"}</span>
    </button>
    ${open ? mapHtml(herd, fix) : ""}
    ${button}
    ${again}
  </article>`;
}

function chooser() {
  if (!state.pendingFix) return "";
  const buttons = (state.herd.herds || [])
    .map((herd) => `<button type="button" class="btn btn-secondary" data-act="assign-fix" data-id="${escapeHtml(herd.id)}">${escapeHtml(herd.name || "Сүрэг")}</button>`)
    .join("");
  return `<div class="panel choose"><h2 class="card-title">Аль сүрэг?</h2><div class="stack">${buttons}</div>
    <button type="button" class="link-btn" data-act="cancel-fix">Болих</button></div>`;
}

export function gpsSectionHtml() {
  const herds = state.herd.herds || [];
  if (!herds.length) return "";
  return `<section class="gps">
    <div class="gps-head"><h2>Сүрэг</h2>
      <details class="help"><summary>?</summary><p>«Шинэчлэх» дарна → Spotter нээгдэнэ → Google Map холбоосыг хуулна → буцаж «Буулгах» дарна.</p></details>
    </div>
    ${chooser()}
    ${herds.map(herdCard).join("")}
  </section>`;
}

export function pageHome() {
  return weatherHtml() + pricesCardHtml();
}

export function pageMenu() {
  const tile = (href, iconName, label, extra = "") =>
    `<a class="tile" href="${href}">${icon(iconName)}<span>${label}${extra}</span></a>`;
  return `<div class="home-grid menu-grid" data-testid="menu">
    ${tile("#/weather", "climate", "Цаг агаар")}
    ${tile("#/s/climate", "climate", "Зуд, ган")}
    ${tile("#/s/health", "health", "Мал эмнэлэг")}
    ${tile("#/s/pasture", "pasture", "Бэлчээр")}
    ${tile("#/s/breeding", "breeding", "Төл, үржил")}
    ${tile("#/herd/count", "herd", "Малын тоо")}
    ${tile("#/herd/map", "pin", "Сүрэг, GPS")}
    ${tile("#/prices", "market", "Үнэ")}
    ${tile("#/g/law", "law", "Хууль")}
    ${tile("#/g/money", "finance", "Санхүү")}
    ${tile("#/search", "search", "Хайх")}
    ${tile("#/subscribe", "key", "Эрх")}
  </div>
  <p class="note">Эмч, хуульчийн оронд биш.</p>
  <div id="install-slot" ${state.installPrompt ? "" : "hidden"}>
    <button type="button" class="btn btn-secondary" data-act="install">Нүүр дэлгэцэд нэмэх</button>
  </div>`;
}
