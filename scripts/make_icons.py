#!/usr/bin/env python3
"""Draw simple home-screen icons with the stdlib only."""

import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parents[1] / "public" / "icons"
GREEN = (62, 92, 69, 255)
CREAM = (243, 239, 228, 255)
CLAY = (196, 120, 58, 255)
DARK = (44, 67, 50, 255)


def write_png(path, width, height, rgba):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgba[y * width * 4 : (y + 1) * width * 4] for y in range(height))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)


def draw(size):
    px = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            i = (y * size + x) * 4
            px[i : i + 4] = bytes(GREEN)

    def setp(x, y, color):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 4
            px[i : i + 4] = bytes(color)

    cx = size // 2
    cy = int(size * 0.54)
    radius = int(size * 0.30)
    for y in range(size):
        for x in range(size):
            if (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius:
                setp(x, y, CREAM)

    top = int(size * 0.34)
    mid = int(size * 0.50)
    bot = int(size * 0.68)
    left = int(size * 0.36)
    right = int(size * 0.64)
    for y in range(top, mid):
        span = mid - top or 1
        half = int((right - left) * 0.5 * (y - top) / span)
        for x in range(cx - half, cx + half):
            setp(x, y, DARK)
    for y in range(mid, bot):
        for x in range(left, right):
            setp(x, y, DARK)
    door_w = max(2, int(size * 0.07))
    door_h = max(2, int(size * 0.12))
    dx = cx - door_w // 2
    for y in range(bot - door_h, bot):
        for x in range(dx, dx + door_w):
            setp(x, y, CLAY)
    return bytes(px)


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    write_png(ROOT / "icon-192.png", 192, 192, draw(192))
    big = draw(512)
    write_png(ROOT / "icon-512.png", 512, 512, big)
    write_png(ROOT / "icon-512-maskable.png", 512, 512, big)


if __name__ == "__main__":
    main()
