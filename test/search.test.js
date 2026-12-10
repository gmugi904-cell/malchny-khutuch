import assert from "node:assert/strict";
import test from "node:test";
import { searchArticles } from "../src/lib/search.js";

const articles = [
  { id: "a", title: "Зудын бэлтгэл", summary: "өвс", body: "цас их", access: "free" },
  { id: "b", title: "Ноолуур", summary: "үнэ", body: "цагаан ноолуур", access: "premium" }
];

test("search matches mongolian text and ignores unmatched terms", () => {
  assert.equal(searchArticles(articles, "зуд")[0].id, "a");
  assert.equal(searchArticles(articles, "ЦАГААН").length, 1);
  assert.equal(searchArticles(articles, "зуд ноолуур").length, 0);
  assert.equal(searchArticles(articles, "  ").length, 0);
});
