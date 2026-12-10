import { windLevel, windLevelName } from "./wind.js";

export const THRESHOLDS = {
  coldC: -30,
  windMs: 15,
  gustMs: 20,
  snow3hCm: 2,
  snowDayCm: 8,
  rain3hMm: 10
};

const STEP_HOURS = new Set([0, 3, 6, 9, 12, 15, 18, 21]);

export function forecastUrl(lat, lon) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", roundCoord(lat));
  url.searchParams.set("longitude", roundCoord(lon));
  url.searchParams.set(
    "hourly",
    "temperature_2m,apparent_temperature,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,wind_direction_10m"
  );
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("timezone", "Asia/Ulaanbaatar");
  url.searchParams.set("wind_speed_unit", "ms");
  url.searchParams.set("precipitation_unit", "mm");
  return url.toString();
}

export function roundCoord(value) {
  return (Math.round(Number(value) * 1000) / 1000).toFixed(3);
}

export function placeKey(lat, lon) {
  return `${roundCoord(lat)},${roundCoord(lon)}`;
}

export function toThreeHour(hourly) {
  if (!hourly?.time?.length) return [];
  const points = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const time = hourly.time[i];
    const hour = Number(String(time).slice(11, 13));
    if (!STEP_HOURS.has(hour)) continue;
    points.push({
      time,
      temp: num(hourly.temperature_2m?.[i]),
      precip: num(hourly.precipitation?.[i]),
      snow: num(hourly.snowfall?.[i]),
      wind: num(hourly.wind_speed_10m?.[i]),
      gust: num(hourly.wind_gusts_10m?.[i]),
      feels: optNum(hourly.apparent_temperature?.[i]),
      dir: optNum(hourly.wind_direction_10m?.[i])
    });
  }
  return points;
}

function optNum(value) {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function groupByDay(points) {
  const map = new Map();
  for (const point of points) {
    const day = point.time.slice(0, 10);
    if (!map.has(day)) map.set(day, []);
    map.get(day).push(point);
  }
  return [...map.entries()].map(([day, items]) => ({
    day,
    items,
    tMin: Math.min(...items.map((item) => item.temp)),
    tMax: Math.max(...items.map((item) => item.temp)),
    snow: items.reduce((sum, item) => sum + item.snow, 0),
    precip: items.reduce((sum, item) => sum + item.precip, 0),
    maxWind: Math.max(...items.map((item) => item.wind)),
    maxGust: Math.max(...items.map((item) => item.gust))
  }));
}

export function buildWarnings(points) {
  const warnings = [];
  for (const point of points) {
    const when = `${point.time.slice(0, 10)} ${point.time.slice(11, 16)}`;
    if (point.temp <= THRESHOLDS.coldC) {
      warnings.push({
        type: "cold",
        text: `Хүйтэн: ${formatTemp(point.temp)}°C хүртэл буурна (${when}).`
      });
    }
    const wl = windLevel(point);
    if (wl > 0) {
      warnings.push({
        type: "wind",
        level: wl,
        text: `${windLevelName(wl, point.snow >= 0.1)}: салхи ${Math.round(point.wind)} м/с, ширүүсэлт ${Math.round(point.gust)} м/с (${when}).`
      });
    }
    if (point.snow >= THRESHOLDS.snow3hCm) {
      warnings.push({
        type: "snow",
        text: `Их цас: 3 цагт ${round1(point.snow)} см (${when}).`
      });
    }
    if (point.precip >= THRESHOLDS.rain3hMm) {
      warnings.push({
        type: "rain",
        text: `Их бороо: 3 цагт ${round1(point.precip)} мм (${when}).`
      });
    }
  }

  for (const day of groupByDay(points)) {
    if (day.snow >= THRESHOLDS.snowDayCm) {
      const already = warnings.some((item) => item.type === "snow" && item.text.includes(day.day));
      if (!already) {
        warnings.push({
          type: "snow",
          text: `Их цас: ${day.day} өдөрт нийт ${round1(day.snow)} см.`
        });
      }
    }
  }

  return dedupe(warnings).slice(0, 4);
}

function dedupe(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (seen.has(item.text)) continue;
    seen.add(item.text);
    out.push(item);
  }
  return out;
}

function formatTemp(n) {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function round1(n) {
  return (Math.round(n * 10) / 10).toString();
}
