export function tugrik(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const body = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${body}₮`;
}

export function formatContentDate(iso) {
  const [y, m, d] = String(iso).split("-");
  if (!y || !m || !d) return String(iso);
  return `${y}.${m}.${d}`;
}

export function ymdInUlaanbaatar(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function formatStamp(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")} ${get("hour")}:${get("minute")}`;
}

const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

export function weekdayName(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAYS[utc.getUTCDay()];
}

export function dayLabel(isoDate, now = new Date()) {
  const today = ymdInUlaanbaatar(now);
  const tomorrow = ymdInUlaanbaatar(new Date(now.getTime() + 86400000));
  const [, m, d] = isoDate.split("-");
  const base = `${weekdayName(isoDate)} · ${m}.${d}`;
  if (isoDate === today) return `Өнөөдөр · ${base}`;
  if (isoDate === tomorrow) return `Маргааш · ${base}`;
  return base;
}

export function formatMeasure(n, digits = 1) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  const rounded = Math.round(Number(n) * 10 ** digits) / 10 ** digits;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(digits);
}

export function parseAmount(raw) {
  if (raw == null) return 0;
  const cleaned = String(raw).replace(/\s/g, "").replace(",", ".");
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}
