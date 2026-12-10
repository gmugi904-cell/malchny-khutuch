import assert from "node:assert/strict";
import test from "node:test";
import { hmacSha256, sha256 } from "../src/lib/sha256.js";

test("sha256 empty string", () => {
  assert.equal(sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("sha256 abc", () => {
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("hmac sha256 known vector", () => {
  assert.equal(
    hmacSha256("key", "The quick brown fox jumps over the lazy dog"),
    "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"
  );
});
