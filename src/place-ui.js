import { places } from "./content.js";
import { icon } from "./icons.js";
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
        (r.aimag ? "<small>" + escapeHtml(r.aimag) + "</small>" : "") + "</button>"
    )
    .join("");
}

export function pagePlace() {
  const aimags = places
    .map(
      (p, i) =>
        '<button type="button" class="place-item" data-act="pick-aimag" data-i="' + i + '" data-testid="aimag-item">' +
        "<span>" + escapeHtml(p.name) + "</span></button>"
    )
    .join("");
  return (
    '<section class="stack place-page">' +
    '<button type="button" class="btn btn-primary" data-act="gps" data-testid="gps">' + icon("pin") + "Миний байршил</button>" +
    '<input id="place-q" class="place-search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Сум, газар хайх" aria-label="Сум, газар хайх" value="' + escapeHtml(state.placeQuery) + '" data-testid="place-search" />' +
    '<div id="place-results" class="place-list">' + placeResultsHtml() + "</div>" +
    '<h2 class="place-h">Аймаг</h2>' +
    '<div class="place-list aimag-list">' + aimags + "</div>" +
    "</section>"
  );
}
