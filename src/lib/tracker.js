/**
 * Pluggable tracker input. A later server source can sit beside manualTrackerSource
 * and return the same fix shape. Nothing here sends coordinates off the phone.
 *
 * @typedef {Object} TrackerFix
 * @property {number} lat
 * @property {number} lon
 * @property {string|null} deviceId
 * @property {string} note
 * @property {number|null} speed
 * @property {string} sourceId
 */

function safeDecode(text) {
  try {
    return decodeURIComponent(String(text).replace(/\+/g, " "));
  } catch {
    return String(text);
  }
}

function validPair(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (Math.abs(lat) > 0.01 || Math.abs(lon) > 0.01);
}

function applyHem(letter, value) {
  const n = Math.abs(Number(value));
  if (!letter) return Number(value);
  return /[sw]/i.test(letter) ? -n : n;
}

function readSpeed(text) {
  const match = /speed\s*[:=]\s*(-?\d+(?:\.\d+)?)/i.exec(text);
  return match ? Number(match[1]) : null;
}

function readDeviceId(text) {
  const hashed = /#(\d{3,8})/.exec(text);
  if (hashed) return hashed[1];
  const spotter = /smartspotter\.net[^\s]*[?&#]id=(\d{3,8})/i.exec(text);
  if (spotter) return spotter[1];
  return null;
}

function lastParen(text) {
  const re = /\(\s*([+-]?\d+\.\d+)\s*,\s*([+-]?\d+\.\d+)\s*\)/g;
  let found = null;
  let match = re.exec(text);
  while (match) {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (validPair(lat, lon)) found = { lat, lon, index: match.index, length: match[0].length };
    match = re.exec(text);
  }
  return found;
}

function fromGt06(text) {
  const match = /lat\s*:\s*([ns])?\s*([+-]?\d+\.\d+)\s*,\s*lon\s*:\s*([ew])?\s*([+-]?\d+\.\d+)/i.exec(text);
  if (!match) return null;
  const lat = applyHem(match[1], match[2]);
  const lon = applyHem(match[3], match[4]);
  return validPair(lat, lon) ? { lat, lon } : null;
}

function fromGoogle(text) {
  const hem = /[?&](?:q|query)=\s*([ns])\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([ew])\s*([+-]?\d+(?:\.\d+)?)/i.exec(text);
  if (hem) {
    const lat = applyHem(hem[1], hem[2]);
    const lon = applyHem(hem[3], hem[4]);
    if (validPair(lat, lon)) return { lat, lon };
  }
  const plain = /[?&](?:q|query)=\s*([+-]?\d+\.\d+)\s*,\s*([+-]?\d+\.\d+)/i.exec(text);
  if (plain) {
    const lat = Number(plain[1]);
    const lon = Number(plain[2]);
    if (validPair(lat, lon)) return { lat, lon };
  }
  const at = /@([+-]?\d+\.\d+),([+-]?\d+\.\d+)/.exec(text);
  if (at) {
    const lat = Number(at[1]);
    const lon = Number(at[2]);
    if (validPair(lat, lon)) return { lat, lon };
  }
  return null;
}

function fromNamed(text) {
  const match = /lat(?:itude)?\s*[:=]\s*([+-]?\d+\.\d+)[\s,;]+(?:lon(?:g(?:itude)?)?|lng)\s*[:=]\s*([+-]?\d+\.\d+)/i.exec(text);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  return validPair(lat, lon) ? { lat, lon } : null;
}

function fromPlain(text) {
  const re = /([+-]?\d{1,3}\.\d+)\s*[, ]\s*([+-]?\d{1,3}\.\d+)/g;
  let found = null;
  let match = re.exec(text);
  while (match) {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (validPair(lat, lon)) found = { lat, lon };
    match = re.exec(text);
  }
  return found;
}

/** Parse a tracker SMS, Google Maps link, or plain coordinates. Returns null if none. */
export function parseTrackerText(input) {
  const raw = String(input || "").replace(/\u00a0/g, " ").trim();
  if (!raw) return null;
  const text = safeDecode(raw);
  const deviceId = readDeviceId(text);
  const speed = readSpeed(text);

  const paren = lastParen(text);
  if (paren) {
    const note = text
      .replace(/#\d{3,8}\s*;?/, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return { lat: paren.lat, lon: paren.lon, deviceId, note, speed, sourceId: "manual" };
  }

  const point = fromGt06(text) || fromGoogle(text) || fromNamed(text) || fromPlain(text);
  if (!point && !deviceId) return null;
  return {
    lat: point ? point.lat : null,
    lon: point ? point.lon : null,
    deviceId,
    note: "",
    speed,
    sourceId: "manual"
  };
}

export const manualTrackerSource = {
  id: "manual",
  label: "Мессеж, холбоос, гараар",
  parse: parseTrackerText
};

/** Try each source. A future API source can be appended without changing the screen. */
export function readTrackerFix(text, sources = [manualTrackerSource]) {
  for (const source of sources) {
    const fix = source.parse?.(text);
    if (fix && (validPair(fix.lat, fix.lon) || fix.deviceId)) {
      return { ...fix, sourceId: source.id || fix.sourceId || "manual" };
    }
  }
  return null;
}

export function matchHerd(herds, fix) {
  if (!fix?.deviceId) return null;
  const id = String(fix.deviceId).replace(/^#/, "");
  return (herds || []).find((herd) => String(herd.trackerId || "").replace(/^#/, "") === id) || null;
}

/** @deprecated GPS is per herd. Kept so older calls still resolve. */
export function matchAnimal(animals, fix) {
  return matchHerd(animals, fix);
}

/** Spotter web portal page for one collar, or null when the number does not look right. */
export function spotterUrl(trackerId) {
  const id = String(trackerId || "").replace(/^#/, "").trim();
  return /^\d{3,8}$/.test(id) ? `https://smartspotter.net/platform/mapm.php?id=${id}` : null;
}

/**
 * Which herd a pasted fix belongs to: the id inside the text first; with no id, the herd
 * the user tapped, then the only herd. An id that matches no herd needs a choice.
 */
export function resolveHerd(herds, fix, hintId) {
  const list = herds || [];
  const byId = matchHerd(list, fix);
  if (byId) return byId;
  if (fix?.deviceId) return null;
  return list.find((item) => item.id === hintId) || (list.length === 1 ? list[0] : null);
}
