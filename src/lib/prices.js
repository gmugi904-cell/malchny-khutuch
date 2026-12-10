/**
 * Raw-material prices (NSO / 1212.mn) per aimag. Pure helpers, no DOM.
 * Data file: prices.json written daily by scripts/update_prices.py.
 *   { aimags: { <aimag>: { <slug>: { price, period, prev } } }, national: { <slug>: { median, period, n_aimags } },
 *     commodities: { <slug>: { group, label, unit } } }
 * period is "YYYY-MM" (monthly) or "YYYY-MM-DD" (weekly).
 */

/** Rows of the compact home card (wool has no data, so it is not listed). */
export const HOME_ROWS = [
  { slug: "cashmere_white", name: "Цагаан ноолуур", icon: "fiber" },
  { slug: "live_sheep_ewe", name: "Хонь (эм)", icon: "sheep" },
  { slug: "live_goat_f", name: "Ямаа", icon: "goat" },
  { slug: "live_cattle_bull", name: "Үхэр", icon: "cow" },
  { slug: "meat_sheep", name: "Хонины мах", icon: "meat" }
];

/** Full page: groups and the order of items inside them. */
export const GROUPS = [
  { title: "Ноолуур", slugs: ["cashmere_white", "cashmere_brown"] },
  { title: "Арьс шир", slugs: ["hide_sheep", "hide_goat", "hide_cattle_long", "hide_cattle_short", "hide_horse", "hide_camel"] },
  { title: "Амьд мал", slugs: ["live_sheep_ewe", "live_sheep_ram", "live_goat_f", "live_goat_m", "live_cattle_bull", "live_cattle_cow", "live_horse_mare", "live_horse_stallion", "live_camel_f", "live_camel_m"] },
  { title: "Мах", slugs: ["meat_sheep", "meat_goat", "meat_beef"] },
  { title: "Тэжээл", slugs: ["hay_bale"] }
];

export const NATIONAL = "Улсын дундаж";
const STALE_DAYS = 92;
const MAX_KM = 250;

/** Mongolian short money: 370 мян₮, 2.7 сая₮, 2,500₮. */
export function formatMnt(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return "—";
  const trim = (x, d) => String(Number(x.toFixed(d)));
  if (n >= 1000000) return trim(n / 1000000, 2) + " сая₮";
  if (n >= 10000) return trim(n / 1000, 1) + " мян₮";
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "₮";
}

/** "₮/кг" -> "/кг" (the ₮ is already in the price). */
export function unitSuffix(unit) {
  return String(unit || "").replace(/^₮/, "");
}

export function periodEnd(period) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(period || ""));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = m[3] ? Number(m[3]) : new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo - 1, d, 23, 59));
}

/** Older than ~3 months (or unreadable) -> grey. */
export function isStale(period, now = new Date()) {
  const end = periodEnd(period);
  if (!end) return true;
  return (now.getTime() - end.getTime()) / 86400000 > STALE_DAYS;
}

export function trend(row) {
  if (!row || row.prev == null || !row.price) return "";
  if (row.price > row.prev) return "up";
  if (row.price < row.prev) return "down";
  return "";
}

/** The aimag's own row, else the national median (flagged). null when neither exists. */
export function pickRow(data, aimag, slug) {
  const own = data?.aimags?.[aimag]?.[slug];
  if (own && own.price > 0) return { price: own.price, period: own.period, prev: own.prev ?? null, national: false };
  const nat = data?.national?.[slug];
  if (nat && nat.median > 0) return { price: Math.round(nat.median), period: nat.period, prev: null, national: true };
  return null;
}

/** Nearest soum centre -> aimag name; null outside Mongolia. soums rows: [name, aimag, lat, lon]. */
export function nearestAimag(lat, lon, soums) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return null;
  const cos = Math.cos((Number(lat) * Math.PI) / 180);
  let best = null;
  let bestD = Infinity;
  for (const s of soums || []) {
    const dy = (s[2] - lat) * 111.2;
    const dx = (s[3] - lon) * 111.2 * cos;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = s[1];
    }
  }
  return bestD <= MAX_KM ? best : null;
}

/** Newest period in a list of rows, as YYYY-MM. */
export function footerPeriod(rows) {
  const monthly = rows.filter((r) => r && String(r.period).length === 7).map((r) => r.period).sort();
  const any = rows.filter(Boolean).map((r) => String(r.period).slice(0, 7)).sort();
  return (monthly.length ? monthly : any).slice(-1)[0] || "";
}

export function validData(json) {
  return Boolean(json && typeof json === "object" && json.aimags && Object.keys(json.aimags).length >= 5 && json.commodities);
}
