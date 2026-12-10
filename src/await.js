/** Remembers which herd the user went to refresh on the Spotter page, so a paste on return can find it. */
const KEY = "malchin.await.v1";
const MAX_MS = 30 * 60 * 1000;

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null") || {};
  } catch {
    return {};
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage may be blocked */
  }
}

export function setAwait(id) {
  write({ id, at: Date.now(), last: read().last || "" });
}

export function getAwait() {
  const data = read();
  if (!data.id || Date.now() - data.at > MAX_MS) return null;
  return data;
}

export function lastPasted() {
  return read().last || "";
}

export function clearAwait(lastText) {
  write({ last: lastText ?? read().last ?? "" });
}
