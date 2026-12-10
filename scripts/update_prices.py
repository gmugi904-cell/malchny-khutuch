#!/usr/bin/env python3
"""Refresh public/prices.json safely.

1. run the NSO collector into a temp file,
2. validate (>=15 aimags, every price > 0, no value jumping >60% vs the committed file),
3. if the new data differs from the committed file (ignoring generated_at) replace it.
On any problem the committed file is kept and a ::warning:: is printed (exit code 0, so the site still deploys).
Set ALLOW_JUMPS=1 to accept big jumps after a manual check.
"""
import json, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(HERE, "..", "public", "prices.json")
MIN_AIMAGS = 15
MAX_JUMP = 0.60      # relative change
JUMP_FLOOR = 5000    # ignore jumps smaller than this many MNT (tiny hide prices)


def problems(new, old=None, allow_jumps=False):
    out = []
    aimags = (new or {}).get("aimags") or {}
    if len(aimags) < MIN_AIMAGS:
        out.append(f"only {len(aimags)} aimags (need >= {MIN_AIMAGS})")
    for a, items in aimags.items():
        for slug, row in items.items():
            p = row.get("price")
            if not isinstance(p, (int, float)) or p <= 0:
                out.append(f"{a}/{slug}: bad price {p!r}")
            prev = row.get("prev")
            if prev is not None and (not isinstance(prev, (int, float)) or prev <= 0):
                out.append(f"{a}/{slug}: bad prev {prev!r}")
    for slug, row in ((new or {}).get("national") or {}).items():
        if not row.get("median") or row["median"] <= 0:
            out.append(f"national/{slug}: bad median")
    if old and not allow_jumps:
        for a, items in aimags.items():
            for slug, row in items.items():
                before = (((old.get("aimags") or {}).get(a) or {}).get(slug) or {}).get("price")
                now = row.get("price")
                if before and now and abs(now - before) >= JUMP_FLOOR and abs(now - before) / before > MAX_JUMP:
                    out.append(f"{a}/{slug}: {before} -> {now} (>{int(MAX_JUMP*100)}% jump)")
    return out


def same(a, b):
    strip = lambda d: {k: v for k, v in (d or {}).items() if k != "generated_at"}
    return strip(a) == strip(b)


def main(target=TARGET):
    old = None
    if os.path.exists(target):
        try:
            old = json.load(open(target, encoding="utf-8"))
        except Exception:
            old = None
    tmp = tempfile.NamedTemporaryFile(suffix=".json", delete=False).name
    try:
        subprocess.run([sys.executable, os.path.join(HERE, "collect_nso.py"), tmp], check=True, timeout=300)
        new = json.load(open(tmp, encoding="utf-8"))
    except Exception as exc:
        print(f"::warning::price collector failed, keeping previous prices.json: {exc}")
        return 0
    bad = problems(new, old, allow_jumps=os.environ.get("ALLOW_JUMPS") == "1")
    if bad:
        print("::warning::new prices rejected, keeping previous prices.json:\n  " + "\n  ".join(bad[:20]))
        return 0
    if old and same(new, old):
        print("prices unchanged")
        return 0
    os.makedirs(os.path.dirname(os.path.abspath(target)), exist_ok=True)
    shutil.move(tmp, target)
    print("prices.json updated:", len(new["aimags"]), "aimags")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:2]))
