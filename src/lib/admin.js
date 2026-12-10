import bags from "../../content/bags.json" with { type: "json" };
import soums from "../../content/soums.json" with { type: "json" };

/** Soum centres: [name, aimag, lat, lon]. */
export const SOUM_CENTERS = soums;

/** 22 aimags (incl. Ulaanbaatar), Mongolian alphabetical order. */
export const AIMAGS = [...new Set(soums.map((s) => s[1]))].sort((a, b) => a.localeCompare(b, "mn"));

export function soumsOf(aimag) {
  return soums
    .filter((s) => s[1] === aimag)
    .map((s) => ({ name: s[0], aimag: s[1], lat: s[2], lon: s[3] }))
    .sort((a, b) => a.name.localeCompare(b.name, "mn"));
}

export function bagsOf(aimag, soum) {
  return bags
    .filter((b) => b[2] === aimag && b[1] === soum)
    .map((b) => ({ name: b[0], soum: b[1], aimag: b[2], lat: b[3], lon: b[4] }))
    .sort((a, b) => a.name.localeCompare(b.name, "mn"));
}

export const BAG_COUNT = bags.length;
