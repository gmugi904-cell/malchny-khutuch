#!/usr/bin/env python3
"""herder-prices collector (prototype).
Pulls official price statistics from the National Statistics Office (NSO, 1212.mn) open PxWeb API.
Stdlib only. Polite: 1 request per table, 1.5s sleep, identifying User-Agent, caches nothing.
Output: prices.json  (per commodity x aimag: latest value, unit, period, previous value, source)
"""
import json, sys, time, statistics, urllib.request, urllib.parse, datetime, os

BASE = "https://data.1212.mn/api/v1/mn/NSO/"
UA = "malchny-khutuch-price-collector/0.1 (+https://github.com/malchny-khutuch/malchny-khutuch.github.io; research prototype)"
SLEEP = 1.5

def http(url, body=None):
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(),
                                 headers={"User-Agent": UA, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8-sig"))

def table_url(path):
    return BASE + urllib.parse.quote(path, safe="/,")

def fetch_table(path, pick):
    """pick(var) -> list of value codes to request for each variable (by variable code)."""
    url = table_url(path)
    meta = http(url); time.sleep(SLEEP)
    q = []
    for v in meta["variables"]:
        codes = pick(v)
        q.append({"code": v["code"], "selection": {"filter": "item", "values": codes}})
    res = http(url, {"query": q, "response": {"format": "json"}}); time.sleep(SLEEP)
    # decode keys -> texts
    texts = {v["code"]: dict(zip(v["values"], v["valueTexts"])) for v in meta["variables"]}
    order = [c["code"] for c in res["columns"] if c["type"] == "d"]
    rows = []
    for d in res["data"]:
        key = {order[i]: texts[order[i]][k] for i, k in enumerate(d["key"])}
        val = d["values"][0]
        key["value"] = None if val in ("..", "", "-") else float(val)
        rows.append(key)
    return rows

def clean(s): return " ".join(s.split())

# --- commodity catalogue: NSO indicator text -> (group, slug, label_mn, unit) -------------
# (group, slug, label_mn, unit, multiplier_to_MNT)
# NOTE units are NOT in the PxWeb metadata; inferred from magnitudes and cross-checked with press (cashmere ~100-170k MNT/kg).
# Live-animal values are in thousand MNT per head (e.g. ewe 375 -> 375,000 MNT).
LIVESTOCK = {
 "Ямааны цагаан ноолуур": ("ноолуур", "cashmere_white", "Цагаан ноолуур", "₮/кг", 1),
 "Ямааны бор ноолуур": ("ноолуур", "cashmere_brown", "Бор ноолуур", "₮/кг", 1),
 "Хонины ноостой нэхий": ("арьс шир", "hide_sheep", "Хонины нэхий", "₮/ширхэг", 1),
 "2м-ээс дээш урттай үхрийн шир": ("арьс шир", "hide_cattle_long", "Үхрийн шир (2м+)", "₮/ширхэг", 1),
 "2м-ээс доош урттай үхрийн шир": ("арьс шир", "hide_cattle_short", "Үхрийн шир (<2м)", "₮/ширхэг", 1),
 "Адууны шир": ("арьс шир", "hide_horse", "Адууны шир", "₮/ширхэг", 1),
 "Тэмээний шир": ("арьс шир", "hide_camel", "Тэмээний шир", "₮/ширхэг", 1),
 "Ямааны ноолууртай арьс": ("арьс шир", "hide_goat", "Ямааны арьс", "₮/ширхэг", 1),
 "Нас гүйцсэн хонь /эм хонь/": ("амьд мал", "live_sheep_ewe", "Хонь (эм)", "₮/толгой", 1000),
 "Нас гүйцсэн хонь /эр хонь/": ("амьд мал", "live_sheep_ram", "Хонь (эр)", "₮/толгой", 1000),
 "Нас гүйцсэн ямаа /эм ямаа/": ("амьд мал", "live_goat_f", "Ямаа (эм)", "₮/толгой", 1000),
 "Нас гүйцсэн ямаа /эр ямаа/": ("амьд мал", "live_goat_m", "Ямаа (эр)", "₮/толгой", 1000),
 "Нас гүйцсэн үхэр /хязаалан шар/": ("амьд мал", "live_cattle_bull", "Үхэр (шар)", "₮/толгой", 1000),
 "Нас гүйцсэн үхэр /хязаалан дөнж /": ("амьд мал", "live_cattle_cow", "Үхэр (дөнж)", "₮/толгой", 1000),
 "Нас гүйцсэн адуу /соёолон гүү/": ("амьд мал", "live_horse_mare", "Адуу (гүү)", "₮/толгой", 1000),
 "Нас гүйцсэн адуу /соёолон үрээ/": ("амьд мал", "live_horse_stallion", "Адуу (үрээ)", "₮/толгой", 1000),
 "Нас гүйцсэн тэмээ /ингэ/": ("амьд мал", "live_camel_f", "Тэмээ (ингэ)", "₮/толгой", 1000),
 "Нас гүйцсэн тэмээ /ат/": ("амьд мал", "live_camel_m", "Тэмээ (ат)", "₮/толгой", 1000),
}
# wool ("Хонины ноос", "Тэмээний ноос") exists in the NSO table but has NO values for any aimag/month -> reported as a gap.
WEEKLY = {
 "Хонины мах, ястай, кг": ("мах", "meat_sheep", "Хонины мах", "₮/кг", 1),
 "Үхрийн мах, ястай, кг": ("мах", "meat_beef", "Үхрийн мах", "₮/кг", 1),
 "Ямааны мах, ястай, кг": ("мах", "meat_goat", "Ямааны мах", "₮/кг", 1),
 "Боодолтой өвс": ("тэжээл", "hay_bale", "Боодолтой өвс", "₮/боодол", 1),
}

def main(out="prices.json"):
    out_data = {"commodities": {}, "aimags": {}, "national": {}, "sources": {}}
    # 1) monthly livestock-product market prices by aimag (NSO table DT_NSO_1001_040V2)
    path = "Industry, service/Livestock/DT_NSO_1001_040V2.px"
    rows = fetch_table(path, lambda v: v["values"][:12] if v["code"] == "Сар" else v["values"])
    by = {}
    for r in rows:
        ind = clean(r["Үзүүлэлт"]); reg = clean(r["Бүс"])
        if ind not in LIVESTOCK or reg.endswith("бүс"): continue
        by.setdefault((ind, reg), []).append((r["Сар"], r["value"]))
    for (ind, reg), series in by.items():
        grp, slug, label, unit, mult = LIVESTOCK[ind]
        series.sort(key=lambda t: t[0], reverse=True)
        have = [(m, v) for m, v in series if v is not None]
        if not have: continue
        latest, prev = have[0], (have[1] if len(have) > 1 else None)
        out_data["commodities"][slug] = {"group": grp, "label": label, "unit": unit}
        out_data["aimags"].setdefault(reg, {})[slug] = {
            "price": round(latest[1]*mult), "period": latest[0], "prev": round(prev[1]*mult) if prev else None}
    out_data["sources"]["nso_monthly"] = {"name": "НСХ · мал аж ахуйн бүтээгдэхүүний зах зээлийн дундаж үнэ (сар)", "table": path}
    # 2) weekly meat/hay prices by aimag (DT_NSO_0300_010V5) -- UB is in a separate table
    path = "Economy, environment/Consumer Price Index/DT_NSO_0300_010V5.px"
    rows = fetch_table(path, lambda v: v["values"][:2] if v["code"] == "Хугацаа" else v["values"])
    by = {}
    for r in rows:
        ind = clean(r["Бүтээгдэхүүн"]); reg = clean(r["Бүс"])
        if ind not in WEEKLY or reg.endswith("бүс"): continue
        by.setdefault((ind, reg), []).append((r["Хугацаа"], r["value"]))
    for (ind, reg), series in by.items():
        grp, slug, label, unit, mult = WEEKLY[ind]
        series.sort(key=lambda t: t[0], reverse=True)
        have = [(m, v) for m, v in series if v is not None]
        if not have: continue
        latest, prev = have[0], (have[1] if len(have) > 1 else None)
        out_data["commodities"][slug] = {"group": grp, "label": label, "unit": unit}
        out_data["aimags"].setdefault(reg, {})[slug] = {
            "price": round(latest[1]*mult), "period": latest[0], "prev": round(prev[1]*mult) if prev else None}
    out_data["sources"]["nso_weekly"] = {"name": "НСХ · хүнсний гол нэрийн 7 хоногийн үнэ", "table": path}
    # 2b) Ulaanbaatar weekly (separate NSO table without region dimension)
    path = "Economy, environment/Consumer Price Index/DT_NSO_0600_001V4.px"
    rows = fetch_table(path, lambda v: v["values"][:2] if v["code"] == "Хугацаа" else v["values"])
    by = {}
    for r in rows:
        ind = clean(r["Бүтээгдэхүүн"])
        if ind in WEEKLY: by.setdefault(ind, []).append((r["Хугацаа"], r["value"]))
    for ind, series in by.items():
        grp, slug, label, unit, mult = WEEKLY[ind]
        series.sort(key=lambda t: t[0], reverse=True)
        have = [(m, v) for m, v in series if v is not None]
        if not have: continue
        out_data["commodities"][slug] = {"group": grp, "label": label, "unit": unit}
        out_data["aimags"].setdefault("Улаанбаатар", {})[slug] = {"price": round(have[0][1]*mult), "period": have[0][0],
            "prev": round(have[1][1]*mult) if len(have) > 1 else None}
    # 3) national figure = median across aimags that have a value in the newest period (fallback for missing aimags)
    for slug in out_data["commodities"]:
        vals = [(a[slug]["price"], a[slug]["period"]) for a in out_data["aimags"].values() if slug in a]
        if not vals: continue
        newest = max(p for _, p in vals)
        v = [x for x, p in vals if p == newest]
        out_data["national"][slug] = {"median": statistics.median(v), "min": min(v), "max": max(v),
                                       "n_aimags": len(v), "period": newest}
    out_data["version"] = 1
    out_data["generated_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    out_data["attribution"] = "Эх сурвалж: Үндэсний статистикийн хороо (1212.mn)"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(out_data, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print("wrote", out, "aimags:", len(out_data["aimags"]), "commodities:", len(out_data["commodities"]))

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "prices.json")
