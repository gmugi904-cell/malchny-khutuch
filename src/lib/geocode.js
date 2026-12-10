import bags from "../../content/bags.json" with { type: "json" };
import soums from "../../content/soums.json" with { type: "json" };
/**
 * Place search for Mongolia. Two free sources are asked together:
 *  - Open-Meteo geocoding (weak for Mongolian soums: no «Шилүүстэй»),
 *  - Photon (OpenStreetMap data), which knows soums in Latin and Cyrillic.
 * Cyrillic queries are also transliterated to Latin, because Photon matches Latin better.
 * Both allow browser requests (CORS *).
 */

const CYR_TO_LAT = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "ye", ё: "yo", ж: "j", з: "z", и: "i", й: "i",
  к: "k", л: "l", м: "m", н: "n", о: "o", ө: "u", п: "p", р: "r", с: "s", т: "t", у: "u",
  ү: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "",
  э: "e", ю: "yu", я: "ya"
};

export function cyrillicToLatin(text) {
  return [...String(text)].map((ch) => {
    const lower = ch.toLowerCase();
    const lat = CYR_TO_LAT[lower];
    if (lat == null) return ch;
    return ch === lower ? lat : lat.charAt(0).toUpperCase() + lat.slice(1);
  }).join("");
}

const hasCyrillic = (text) => /[\u0400-\u04FF]/.test(text);

function cleanName(text) {
  return String(text || "")
    .replace(/[\u1800-\u18AF\u202F]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const PLACE_TYPES = new Set(["city", "town", "village", "county", "state", "district", "locality", "hamlet"]);
const TYPE_RANK = { city: 0, town: 1, county: 2, state: 3, district: 3, village: 4, locality: 5, hamlet: 6 };

export function fromOpenMeteo(json) {
  return (json?.results || [])
    .filter((r) => !r.country_code || r.country_code === "MN")
    .map((r) => ({
      name: cleanName(r.name),
      aimag: r.admin1 && r.admin1 !== r.name ? cleanName(r.admin1) : "",
      lat: Number(r.latitude),
      lon: Number(r.longitude),
      rank: 4,
      source: "open-meteo"
    }));
}

export function fromPhoton(json) {
  return (json?.features || [])
    .filter((f) => f.properties?.countrycode === "MN" && PLACE_TYPES.has(f.properties?.type))
    .map((f) => {
      const p = f.properties;
      const [lon, lat] = f.geometry.coordinates;
      const aimag = cleanName(p.state || "");
      const name = cleanName(p.name);
      return {
        name,
        aimag: aimag && aimag !== name ? aimag : "",
        lat: Number(lat),
        lon: Number(lon),
        rank: TYPE_RANK[p.type] ?? 7,
        source: "osm"
      };
    });
}

export function mergeResults(...lists) {
  const all = lists.flat().filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon) && item.name);
  all.sort((a, b) => a.rank - b.rank);
  const out = [];
  for (const item of all) {
    const base = item.name.replace(/ сум$/, "");
    const dup = out.some(
      (o) =>
        (Math.abs(o.lat - item.lat) < 0.05 && Math.abs(o.lon - item.lon) < 0.05) ||
        (o.name.replace(/ сум$/, "") === base && o.aimag === item.aimag)
    );
    if (!dup) out.push(item);
  }
  return out.slice(0, 8);
}

export function fromNominatim(json) {
  return (Array.isArray(json) ? json : [])
    .filter((r) => (r.address?.country_code || "mn") === "mn")
    .filter((r) => PLACE_TYPES.has(r.addresstype) || PLACE_TYPES.has(r.type))
    .map((r) => {
      const name = cleanName(r.name);
      const aimag = cleanName(r.address?.state || "");
      return {
        name,
        aimag: aimag && aimag !== name ? aimag : "",
        lat: Number(r.lat),
        lon: Number(r.lon),
        rank: TYPE_RANK[r.addresstype] ?? TYPE_RANK[r.type] ?? 7,
        source: "osm"
      };
    });
}


/** Fold for matching: Cyrillic -> Latin, drop accents, lowercase, drop spaces/hyphens. */
export function foldName(text) {
  return cyrillicToLatin(String(text || ""))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Built-in list of Mongolian soums (Wikidata, CC0). Works offline. */
export function searchLocal(query) {
  const q = foldName(query);
  if (q.length < 2) return [];
  const hits = [];
  for (const [name, aimag, lat, lon, aliases] of soums) {
    const keys = [name, ...(aliases || [])].map(foldName);
    let score = -1;
    for (const k of keys) {
      if (k === q) score = Math.max(score, 0);
      else if (k.startsWith(q)) score = Math.max(score, 1);
      else if (k.includes(q)) score = Math.max(score, 2);
    }
    if (score >= 0) hits.push({ name, aimag, lat, lon, rank: score, source: "local" });
  }
  for (const [name, soum, aimag, lat, lon] of bags) {
    const k = foldName(name);
    const bare = foldName(name.replace(/\s*баг$/i, ""));
    let score = -1;
    if (k === q || bare === q) score = 0;
    else if (k.startsWith(q) || bare.startsWith(q)) score = 1;
    else if (k.includes(q)) score = 2;
    if (score >= 0) hits.push({ name, soum, aimag, lat, lon, rank: score + 0.5, source: "local-bag" });
  }
  hits.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "mn"));
  return hits;
}

async function getJson(url, signal) {
  // Never hang the picker on a slow source: give each request 6 s.
  const timeout = AbortSignal.timeout(4000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await fetch(url, { signal: combined });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export async function searchPlaces(query, { signal } = {}) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const local = searchLocal(q);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return local.slice(0, 8);
  if (local.length) return local.slice(0, 8);
  const latin = hasCyrillic(q) ? cyrillicToLatin(q) : q;
  const om = new URL("https://geocoding-api.open-meteo.com/v1/search");
  om.searchParams.set("name", latin);
  om.searchParams.set("count", "8");
  om.searchParams.set("countryCode", "MN");
  om.searchParams.set("language", "en");
  const photon = new URL("https://photon.komoot.io/api/");
  photon.searchParams.set("q", latin);
  photon.searchParams.set("limit", "15");
  const nominatim = new URL("https://nominatim.openstreetmap.org/search");
  nominatim.searchParams.set("q", q);
  nominatim.searchParams.set("format", "json");
  nominatim.searchParams.set("countrycodes", "mn");
  nominatim.searchParams.set("addressdetails", "1");
  nominatim.searchParams.set("limit", "10");
  const calls = [getJson(om, signal), getJson(photon, signal), getJson(nominatim, signal)];
  if (latin !== q) {
    const photonCyr = new URL("https://photon.komoot.io/api/");
    photonCyr.searchParams.set("q", q);
    photonCyr.searchParams.set("limit", "15");
    calls.push(getJson(photonCyr, signal));
  }
  const settled = await Promise.allSettled(calls);
  const value = (i) => (settled[i]?.status === "fulfilled" ? settled[i].value : null);
  const remote = [...fromNominatim(value(2)), ...fromPhoton(value(1)), ...fromPhoton(value(3)), ...fromOpenMeteo(value(0))];
  // The built-in soum list is in Mongolian; skip Latin-script duplicates from online sources.
  const extra = local.length ? remote.filter((r) => hasCyrillic(r.name)) : remote;
  return mergeResults(local, extra);
}
