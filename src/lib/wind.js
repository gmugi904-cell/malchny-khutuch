import { normalizeDeg } from "./geo.js";

/**
 * Wind alert levels. Tweak here only.
 * amber  «Хүчтэй салхи»        sustained >= 10 m/s, or gusts >= 15 m/s
 * red    «Шуурга · мал уруудах аюул»  sustained >= 20 m/s, or gusts >= 25 m/s
 *        in cold weather (temp <= -20°C) the red level starts earlier:
 *        sustained >= 15 m/s, or gusts >= 20 m/s
 * With snow the wording becomes «Цасан шуурга».
 */
export const WIND_LEVELS = {
  amberWindMs: 10,
  amberGustMs: 15,
  redWindMs: 20,
  redGustMs: 25,
  coldRedWindMs: 15,
  coldRedGustMs: 20,
  coldC: -20,
  snowCm: 0.1
};

/** 0 none, 1 amber, 2 red */
export function windLevel(point) {
  const wind = Number(point?.wind) || 0;
  const gust = Number(point?.gust) || 0;
  const cold = Number(point?.temp) <= WIND_LEVELS.coldC;
  const redWind = cold ? WIND_LEVELS.coldRedWindMs : WIND_LEVELS.redWindMs;
  const redGust = cold ? WIND_LEVELS.coldRedGustMs : WIND_LEVELS.redGustMs;
  if (wind >= redWind || gust >= redGust) return 2;
  if (wind >= WIND_LEVELS.amberWindMs || gust >= WIND_LEVELS.amberGustMs) return 1;
  return 0;
}

export function windLevelName(level, snow) {
  if (level >= 2) return snow ? "Цасан шуурга · мал уруудах аюул" : "Шуурга · мал уруудах аюул";
  if (level === 1) return snow ? "Цасан шуурга" : "Хүчтэй салхи";
  return "";
}

const FROM = ["хойноос", "зүүн хойноос", "зүүнээс", "зүүн урдаас", "өмнөөс", "баруун урдаас", "баруунаас", "баруун хойноос"];

/** Meteorological wind direction = where the wind comes FROM. «Баруунаас» */
export function windFromWord(deg) {
  if (deg == null || !Number.isFinite(Number(deg))) return "";
  const word = FROM[Math.round(normalizeDeg(Number(deg)) / 45) % 8];
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function addHours(stamp, hours) {
  const [date, time] = stamp.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const h = Number(time.slice(0, 2));
  const dt = new Date(Date.UTC(y, m - 1, d, h + hours));
  return dt.toISOString().slice(0, 16);
}

/**
 * Runs of consecutive 3-hour points with a wind level, between now-3h and now+48h.
 * Each point stands for the 3 hours starting at its time.
 */
export function windAlerts(points, nowStamp) {
  const lo = addHours(nowStamp, -3);
  const hi = addHours(nowStamp, 48);
  const list = (points || []).filter((p) => p.time >= lo && p.time <= hi).sort((a, b) => a.time.localeCompare(b.time));
  const runs = [];
  let run = null;
  for (const p of list) {
    const level = windLevel(p);
    if (level === 0) {
      run = null;
      continue;
    }
    if (run && addHours(run.end, 0) === p.time && run.level === level) {
      run.end = addHours(p.time, 3);
      run.wind = Math.max(run.wind, p.wind);
      run.gust = Math.max(run.gust, p.gust);
      run.snow = run.snow || p.snow >= WIND_LEVELS.snowCm;
      continue;
    }
    run = {
      level,
      start: p.time,
      end: addHours(p.time, 3),
      wind: p.wind,
      gust: p.gust,
      snow: p.snow >= WIND_LEVELS.snowCm
    };
    runs.push(run);
  }
  return runs;
}

/** «Өнөөдөр 15:00–21:00» / «Маргааш …» / «12.12 15:00–21:00» */
export function alertWhen(run, todayYmd) {
  const day = run.start.slice(0, 10);
  const startH = run.start.slice(11, 16);
  const endDay = run.end.slice(0, 10);
  const endH = run.end.slice(11, 16);
  const tomorrow = addHours(todayYmd + "T00:00", 24).slice(0, 10);
  let prefix = `${day.slice(5).replace("-", ".")}`;
  if (day === todayYmd) prefix = "Өнөөдөр";
  else if (day === tomorrow) prefix = "Маргааш";
  let end = endH;
  if (endDay !== day) end = (endDay === tomorrow ? "маргааш" : endDay.slice(5).replace("-", ".")) + " " + endH;
  return `${prefix} ${startH}–${end}`;
}
