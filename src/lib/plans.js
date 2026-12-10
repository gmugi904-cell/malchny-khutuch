import { hmacSha256 } from "./sha256.js";

/** Demo secret baked into the app. Anyone can forge a token. Not real payment security. */
export const DEMO_SECRET = "malchin-hutuch-demo-v1";

export const TRIAL_PRICE = 5000;
export const YEAR_PRICE = 39000;
export const YEAR_UPGRADE_PRICE = 34000;
export const TRIAL_DAYS = 30;
export const YEAR_DAYS = 365;
export const EXPIRY_WARNING_DAYS = 7;

export const CODES = {
  "TRIAL-2026": { plan: "trial", days: TRIAL_DAYS },
  "DEMO-2026": { plan: "year", days: YEAR_DAYS }
};

const DAY_MS = 86400000;

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

export function canonical(payload) {
  return JSON.stringify({
    v: payload.v,
    plan: payload.plan,
    code: payload.code,
    activatedAt: payload.activatedAt,
    expiresAt: payload.expiresAt,
    trialUsed: Boolean(payload.trialUsed)
  });
}

export function signPayload(payload) {
  return {
    payload: {
      v: payload.v,
      plan: payload.plan,
      code: payload.code,
      activatedAt: payload.activatedAt,
      expiresAt: payload.expiresAt,
      trialUsed: Boolean(payload.trialUsed)
    },
    signature: hmacSha256(DEMO_SECRET, canonical(payload))
  };
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function verifyToken(token) {
  if (!token || typeof token !== "object" || !token.payload || !token.signature) return null;
  const expected = hmacSha256(DEMO_SECRET, canonical(token.payload));
  if (!safeEqual(expected, token.signature)) return null;
  const p = token.payload;
  if (p.v !== 1) return null;
  if (p.plan !== "trial" && p.plan !== "year") return null;
  if (!p.expiresAt || Number.isNaN(new Date(p.expiresAt).getTime())) return null;
  return {
    v: 1,
    plan: p.plan,
    code: p.code,
    activatedAt: p.activatedAt,
    expiresAt: p.expiresAt,
    trialUsed: Boolean(p.trialUsed)
  };
}

export function hasFullAccess(payload, now = new Date()) {
  if (!payload) return false;
  return new Date(payload.expiresAt).getTime() > now.getTime();
}

export function daysLeft(payload, now = new Date()) {
  if (!payload) return 0;
  const ms = new Date(payload.expiresAt).getTime() - now.getTime();
  if (ms <= 0) return 0;
  return Math.ceil(ms / DAY_MS);
}

export function yearPrice(payload) {
  const credited = Boolean(payload?.trialUsed);
  return {
    amount: credited ? YEAR_UPGRADE_PRICE : YEAR_PRICE,
    list: YEAR_PRICE,
    credited,
    trialPrice: TRIAL_PRICE
  };
}

export function planLabel(plan) {
  if (plan === "trial") return "Эхний сарын туршилт";
  if (plan === "year") return "1 жилийн эрх";
  return "Үнэгүй";
}

/**
 * Activate a demo code against the previously verified payload (active or expired).
 * Re-entering an active code does not extend it.
 */
export function activatePlan(rawCode, existing, now = new Date()) {
  const code = String(rawCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const spec = CODES[code];
  if (!spec) {
    return {
      ok: false,
      error: "Код таарахгүй байна. Туршилт: TRIAL-2026, жил: DEMO-2026."
    };
  }

  const prev = existing && existing.plan ? existing : null;
  const prevActive = prev && hasFullAccess(prev, now);

  if (spec.plan === "trial") {
    if (prevActive && prev.plan === "year") {
      return { ok: false, error: "Жилийн эрх идэвхтэй тул туршилт руу буцаахгүй." };
    }
    if (prevActive && prev.plan === "trial") {
      return { ok: false, error: "Туршилтын эрх аль хэдийн идэвхтэй." };
    }
    return {
      ok: true,
      payload: {
        v: 1,
        plan: "trial",
        code,
        activatedAt: now.toISOString(),
        expiresAt: addDays(now, TRIAL_DAYS).toISOString(),
        trialUsed: true
      }
    };
  }

  if (prevActive && prev.plan === "year") {
    return { ok: false, error: "Жилийн эрх аль хэдийн идэвхтэй." };
  }
  const trialUsed = Boolean(prev?.trialUsed) || prev?.plan === "trial";
  return {
    ok: true,
    payload: {
      v: 1,
      plan: "year",
      code,
      activatedAt: now.toISOString(),
      expiresAt: addDays(now, YEAR_DAYS).toISOString(),
      trialUsed
    }
  };
}

export function expiryNotice(payload, now = new Date()) {
  if (!payload) return null;
  const active = hasFullAccess(payload, now);
  const days = daysLeft(payload, now);
  if (!active) {
    return {
      level: "expired",
      days: 0,
      text: "Таны эрх дууссан. Үнэгүй горимд шилжсэн."
    };
  }
  if (days > EXPIRY_WARNING_DAYS) return { level: "ok", days, text: null };
  const name = payload.plan === "trial" ? "Туршилтын эрх" : "Жилийн эрх";
  const when = days <= 1 ? "маргааш дуусна" : `дуусахад ${days} хоног үлдлээ`;
  let text = `${name} ${when}.`;
  if (payload.plan === "trial") {
    text += " Жилийн эрх 34 000₮ (туршилтын 5 000₮-ийг хассан).";
  } else {
    text += " Үргэлжлүүлэхийн тулд эрхээ шинэчилнэ үү.";
  }
  return { level: days <= 3 ? "urgent" : "soon", days, text };
}
