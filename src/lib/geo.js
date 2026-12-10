const EARTH_KM = 6371;
const CARDINALS = ["Хойд", "Зүүн хойд", "Зүүн", "Зүүн урд", "Өмнө", "Баруун урд", "Баруун", "Баруун хойд"];

function rad(deg) {
  return (deg * Math.PI) / 180;
}

export function distanceKm(from, to) {
  if (!from || !to) return null;
  const dLat = rad(to.lat - from.lat);
  const dLon = rad(to.lon - from.lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Degrees clockwise from north, from `from` toward `to`. */
export function bearingDeg(from, to) {
  if (!from || !to) return null;
  const y = Math.sin(rad(to.lon - from.lon)) * Math.cos(rad(to.lat));
  const x =
    Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) -
    Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(rad(to.lon - from.lon));
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

export function cardinal(deg) {
  if (deg == null || Number.isNaN(deg)) return "";
  return CARDINALS[Math.round(normalizeDeg(deg) / 45) % 8];
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return "—";
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))} м`;
  if (km < 10) return `${km.toFixed(1)} км`;
  return `${Math.round(km)} км`;
}

const TILE = 256;

export function worldPx(lat, lon, zoom) {
  const size = TILE * 2 ** zoom;
  const x = ((lon + 180) / 360) * size;
  const sin = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size;
  return { x, y };
}

export function tileUrl(zoom, x, y) {
  return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

/** Visible OSM tiles around a point. Only this small grid is requested. */
export function mapTiles(lat, lon, zoom, box = 320) {
  const center = worldPx(lat, lon, zoom);
  const tx = Math.floor(center.x / TILE);
  const ty = Math.floor(center.y / TILE);
  const tiles = [];
  for (let y = ty - 1; y <= ty + 1; y += 1) {
    for (let x = tx - 1; x <= tx + 1; x += 1) {
      if (x < 0 || y < 0) continue;
      tiles.push({
        url: tileUrl(zoom, x, y),
        left: Math.round(x * TILE - center.x + box / 2),
        top: Math.round(y * TILE - center.y + box / 2)
      });
    }
  }
  return tiles;
}

export function markerOffset(lat, lon, centerLat, centerLon, zoom, box = 320) {
  const center = worldPx(centerLat, centerLon, zoom);
  const point = worldPx(lat, lon, zoom);
  return {
    left: Math.round(point.x - center.x + box / 2),
    top: Math.round(point.y - center.y + box / 2)
  };
}
