import { groupByDay } from "./forecast.js";

/** Day parts shown on the home screen. The night is the coming night (00–06 tomorrow). */
export const PERIODS = [
  { id: "morning", label: "Өглөө", hours: [6, 9], dayOffset: 0 },
  { id: "day", label: "Өдөр", hours: [12, 15], dayOffset: 0 },
  { id: "evening", label: "Орой", hours: [18, 21], dayOffset: 0 },
  { id: "night", label: "Шөнө", hours: [0, 3], dayOffset: 1 }
];

export function addDays(ymd, n) {
  const [y, m, d] = String(ymd).split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return date.toISOString().slice(0, 10);
}

const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

export function summarizePeriods(points, todayYmd) {
  return PERIODS.map((period) => {
    const day = addDays(todayYmd, period.dayOffset);
    const items = (points || []).filter(
      (p) => p.time.startsWith(day) && period.hours.includes(Number(p.time.slice(11, 13)))
    );
    if (!items.length) return { id: period.id, label: period.label, empty: true };
    return {
      id: period.id,
      label: period.label,
      empty: false,
      temp: mean(items.map((p) => p.temp)),
      tMin: Math.min(...items.map((p) => p.temp)),
      wind: Math.max(...items.map((p) => p.wind)),
      gust: Math.max(...items.map((p) => p.gust)),
      precip: items.reduce((s, p) => s + p.precip, 0),
      snow: items.reduce((s, p) => s + p.snow, 0)
    };
  });
}

/** Which day part to highlight for a local hour. */
export function currentPeriodId(hour) {
  if (hour < 12) return "morning";
  if (hour < 18) return "day";
  return "evening";
}

export function nextDaySummary(points, todayYmd) {
  const day = groupByDay(points || []).find((item) => item.day === addDays(todayYmd, 1));
  if (!day) return null;
  return { tMin: day.tMin, tMax: day.tMax, wind: day.maxWind, snow: day.snow, precip: day.precip };
}

function ubParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
  const ymd = `${get("year")}-${get("month")}-${get("day")}`;
  return { ymd, hour: Number(get("hour")), stamp: `${ymd}T${get("hour")}:${get("minute")}` };
}

export function ubNow(now = new Date()) {
  return ubParts(now);
}

/** Forecast points from 3 hours ago to 48 hours ahead (forecast times are Ulaanbaatar local). */
export function nearPoints(points, now = new Date()) {
  const lo = ubParts(new Date(now.getTime() - 3 * 3600000)).stamp;
  const hi = ubParts(new Date(now.getTime() + 48 * 3600000)).stamp;
  return (points || []).filter((p) => p.time >= lo && p.time <= hi);
}

/** «2 цагийн өмнө» style age. */
export function relativeAgo(iso, now = new Date()) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.max(0, Math.round((now.getTime() - t) / 60000));
  if (min < 1) return "дөнгөж сая";
  if (min < 60) return `${min} минутын өмнө`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} цагийн өмнө`;
  return `${Math.floor(hours / 24)} өдрийн өмнө`;
}

export function ageMinutes(iso, now = new Date()) {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? Math.max(0, (now.getTime() - t) / 60000) : Infinity;
}

/** Phone-local HH:MM, with the date when it is not today. */
export function clockLabel(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  const hm = `${p(date.getHours())}:${p(date.getMinutes())}`;
  const same = date.toDateString() === now.toDateString();
  return same ? hm : `${p(date.getMonth() + 1)}.${p(date.getDate())} ${hm}`;
}
