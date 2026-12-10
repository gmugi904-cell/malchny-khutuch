import { icon } from "./icons.js";
import { AIMAGS, bagsOf, soumsOf } from "./lib/admin.js";
import { escapeHtml } from "./lib/format.js";
import { state } from "./state.js";

export function placeResultsHtml() {
  if (state.placeSearching) return '<p class="note">…</p>';
  const q = state.placeQuery.trim();
  if (q.length < 2) return "";
  if (!state.placeResults.length) {
    return '<p class="note" data-testid="place-empty">' + (state.online ? "Олдсонгүй" : "Офлайн · хайх боломжгүй") + "</p>";
  }
  return state.placeResults
    .map(
      (r, i) =>
        '<button type="button" class="place-item" data-act="pick-result" data-i="' + i + '" data-testid="place-result">' +
        icon("pin") + "<span>" + escapeHtml(r.name) + "</span>" +
        (r.aimag ? "<small>" + escapeHtml([r.soum, r.aimag].filter((x, i, all) => x && all.indexOf(x) === i).join(", ")) + "</small>" : "") + "</button>"
    )
    .join("");
}

function item(act, i, name, small, testid, arrow) {
  return (
    '<button type="button" class="place-item" data-act="' + act + '" data-i="' + i + '" data-testid="' + testid + '">' +
    "<span>" + escapeHtml(name) + "</span>" +
    (small ? "<small>" + escapeHtml(small) + "</small>" : "") +
    (arrow ? '<span class="place-arrow" aria-hidden="true">›</span>' : "") +
    "</button>"
  );
}

function crumbHtml() {
  const a = state.placeAimag;
  const s = state.placeSoum;
  if (!a) return "";
  let html = '<nav class="crumb" data-testid="crumb"><button type="button" class="crumb-back" data-act="place-back" aria-label="Буцах">‹</button>';
  if (s) {
    html += '<button type="button" class="crumb-link" data-act="place-up-aimag">' + escapeHtml(a) + "</button><span>›</span><strong>" + escapeHtml(s) + "</strong>";
  } else {
    html += "<strong>" + escapeHtml(a) + "</strong>";
  }
  return html + "</nav>";
}

function listHtml() {
  const a = state.placeAimag;
  const s = state.placeSoum;
  if (!a) {
    return AIMAGS.map((name, i) => item("drill-aimag", i, name, "", "aimag-item", true)).join("");
  }
  if (!s) {
    return soumsOf(a)
      .map((x, i) => {
        const hasBags = bagsOf(a, x.name).length > 0;
        return item("drill-soum", i, x.name, "", "soum-item", hasBags);
      })
      .join("");
  }
  const bags = bagsOf(a, s);
  const soum = soumsOf(a).find((x) => x.name === s);
  const center = soum
    ? '<button type="button" class="place-item center-item" data-act="pick-soum-center" data-testid="soum-center">' + icon("pin") + "<span>" + escapeHtml(s) + " сум</span></button>"
    : "";
  return center + bags.map((b, i) => item("pick-bag", i, b.name, "", "bag-item", false)).join("");
}

export function pagePlace() {
  const searching = state.placeQuery.trim().length >= 2;
  const cascade = searching
    ? ""
    : crumbHtml() + '<div class="place-list cascade-list" data-testid="cascade">' + listHtml() + "</div>";
  return (
    '<section class="stack place-page">' +
    '<button type="button" class="btn btn-primary" data-act="gps" data-testid="gps">' + icon("pin") + "Миний байршил</button>" +
    '<input id="place-q" class="place-search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Хайх" aria-label="Сум, баг хайх" value="' + escapeHtml(state.placeQuery) + '" data-testid="place-search" />' +
    '<div id="place-results" class="place-list">' + placeResultsHtml() + "</div>" +
    cascade +
    "</section>"
  );
}
