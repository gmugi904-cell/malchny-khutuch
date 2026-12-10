import { SOUM_CENTERS } from "./lib/admin.js";
import { escapeHtml } from "./lib/format.js";
import { GROUPS, HOME_ROWS, NATIONAL, footerPeriod, formatMnt, isStale, nearestAimag, pickRow, trend, unitSuffix } from "./lib/prices.js";
import { icon } from "./icons.js";
import { state } from "./state.js";
import { viewedPlace } from "./weather.js";

/** Aimag of the place chosen for the weather ("" when unknown -> national median). */
export function weatherAimag() {
  const place = viewedPlace();
  if (!place || (!place.lat && place.lat !== 0)) return "";
  return nearestAimag(Number(place.lat), Number(place.lon), SOUM_CENTERS) || "";
}

function arrow(row) {
  const t = trend(row);
  if (!t) return "";
  return '<span class="pr-trend ' + t + '" aria-label="' + (t === "up" ? "өссөн" : "буурсан") + '">' + (t === "up" ? "↑" : "↓") + "</span>";
}

function priceRow(name, iconName, row, unit, now) {
  const stale = row && isStale(row.period, now) ? " stale" : "";
  const ico = iconName ? '<span class="pr-ico">' + icon(iconName) + "</span>" : "";
  if (!row) {
    return '<li class="pr-row">' + ico + '<span class="pr-name">' + escapeHtml(name) + '</span><span class="pr-val none">—</span></li>';
  }
  return '<li class="pr-row' + stale + '" data-testid="price-row">' + ico +
    '<span class="pr-name">' + escapeHtml(name) + "</span>" +
    '<span class="pr-val"><strong>' + formatMnt(row.price) + "</strong><small>" + escapeHtml(unit === "₮/толгой" ? "" : unitSuffix(unit)) + "</small></span>" +
    '<span class="pr-end">' + arrow(row) + "</span></li>";
}

/** Compact card under the weather card. Hidden until a price file has been loaded at least once. */
export function pricesCardHtml(now = new Date()) {
  const data = state.prices;
  if (!data) return "";
  const aimag = weatherAimag();
  const picked = HOME_ROWS.map((r) => ({ r, row: pickRow(data, aimag, r.slug) }));
  const anyNational = picked.some((p) => p.row?.national);
  const rows = picked
    .map(({ r, row }) => priceRow(r.name, r.icon, row, data.commodities?.[r.slug]?.unit, now))
    .join("");
  const where = aimag || NATIONAL;
  const tag = aimag && anyNational ? '<small class="pr-note">· зарим нь улсын</small>' : "";
  const period = footerPeriod(picked.map((p) => p.row));
  return '<a class="panel prices-card" href="#/prices" data-testid="home-prices" aria-label="Ханш">' +
    '<div class="pr-head"><span class="pr-title">' + icon("market") + "<strong>Ханш</strong></span>" +
    '<span class="pr-where">' + escapeHtml(where) + "</span></div>" +
    '<ul class="pr-list">' + rows + "</ul>" +
    '<p class="pr-foot">НСХ (1212.mn) · ' + escapeHtml(period) + (tag ? " " + tag : "") + '<span class="pr-more">›</span></p>' +
    "</a>";
}

/** Full prices page: aimag selector + every item. */
export function pagePrices(now = new Date()) {
  const data = state.prices;
  const back = '<a class="back" href="#/menu">Буцах</a>';
  if (!data) {
    return back + "<h1>Ханш</h1><p class=\"note\" data-testid=\"prices-empty\">" +
      (state.online ? "Мэдээ татаж байна…" : "Офлайн · мэдээ хадгалагдаагүй") + "</p>";
  }
  const names = Object.keys(data.aimags).sort((a, b) => a.localeCompare(b, "mn"));
  const own = weatherAimag();
  const key = (state.pricesAimag == null ? own : state.pricesAimag) || "";
  const options =
    '<option value=""' + (key ? "" : " selected") + ">" + NATIONAL + "</option>" +
    names.map((n) => '<option value="' + escapeHtml(n) + '"' + (n === key ? " selected" : "") + ">" + escapeHtml(n) + "</option>").join("");
  const groups = GROUPS.map((g) => {
    const rows = g.slugs
      .map((slug) => {
        const meta = data.commodities?.[slug];
        if (!meta) return "";
        const row = key ? pickRow(data, key, slug) : pickRow({ national: data.national }, "", slug);
        if (!row) return "";
        const stale = isStale(row.period, now) ? " stale" : "";
        const tag = row.national && key ? '<small class="pr-tag">улсын дундаж</small>' : "";
        return '<li class="pr-row' + stale + '" data-testid="price-row"><span class="pr-name">' + escapeHtml(meta.label) + "</span>" +
          '<span class="pr-val"><strong>' + formatMnt(row.price) + "</strong><small>" + escapeHtml(unitSuffix(meta.unit)) + "</small></span>" +
          '<span class="pr-end">' + arrow(row) + "</span>" +
          '<span class="pr-per">' + escapeHtml(row.period) + tag + "</span></li>";
      })
      .join("");
    return rows ? '<h2 class="pr-group">' + escapeHtml(g.title) + '</h2><ul class="pr-list full">' + rows + "</ul>" : "";
  }).join("");
  const off = state.online ? "" : '<p class="wx-stamp off">Офлайн · хадгалсан мэдээ</p>';
  return back + '<h1 data-testid="prices-title">Ханш</h1>' +
    '<select class="big-select" data-act="pick-prices-aimag" data-testid="prices-aimag" aria-label="Аймаг">' + options + "</select>" +
    off + groups +
    '<p class="note pr-src">Эх сурвалж: Үндэсний статистикийн хороо (1212.mn). Зах зээлийн дундаж үнэ. Саарал — 3 сараас хуучин.</p>' +
    '<a class="item" href="#/g/prices"><strong>Ноолуур, үнэ унших заавар</strong></a>';
}
