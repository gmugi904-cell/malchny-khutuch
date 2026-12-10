import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

test("saving tips are practical cards with tool links", () => {
  const tips = JSON.parse(read("content/tips.json"));
  assert.equal(tips.length, 9);
  const blob = JSON.stringify(tips);
  for (const word of ["сараар хуваа", "Зуд", "барьцаа", "гэрээ", "өвс", "түлш", "сургалт", "тэмдэглэ", "яарах хэрэггүй"]) {
    assert.match(blob, new RegExp(word), word);
  }
  assert.doesNotMatch(blob, /даатгал/);
  assert.ok(tips.some((tip) => tip.links.includes("budget")));
  assert.ok(tips.some((tip) => tip.links.includes("loan")));
  assert.match(blob, /Ерөнхий|норм биш|айл өөрөө|элдэв/);
});

test("pasture waste tips stay practical and name the sum collection point", () => {
  const tips = JSON.parse(read("content/waste.json"));
  assert.equal(tips.length, 7);
  const blob = JSON.stringify(tips);
  for (const word of ["цуглуулах цэг", "бордоо", "буурь", "шохой", "булаг", "лонх", "шатаахгүй"]) {
    assert.match(blob, new RegExp(word), word);
  }
  assert.match(blob, /эмч/);
});

const root = new URL("..", import.meta.url);

function read(path) {
  return fs.readFileSync(new URL(path, root), "utf8");
}

test("seven sections each have a free article and editable markdown", () => {
  const sections = JSON.parse(read("content/sections.json"));
  const articles = JSON.parse(read("content/articles.json"));
  assert.deepEqual(
    sections.map((section) => section.id),
    ["health", "climate", "pasture", "market", "law", "breeding", "finance"]
  );
  const ids = new Set();
  for (const article of articles) {
    assert.ok(!ids.has(article.id), article.id);
    ids.add(article.id);
    assert.ok(article.access === "free" || article.access === "premium");
    const body = read(`content/articles/${article.file}`);
    assert.ok(body.trim().length > 80, article.file);
  }
  for (const section of sections) {
    assert.ok(articles.some((article) => article.section === section.id && article.access === "free"));
  }
});

test("cashmere table keeps the 2025 figures and the NSO source line", () => {
  const prices = JSON.parse(read("content/prices.json"));
  const blob = JSON.stringify(prices);
  assert.match(prices.source, /ҮСХ-ны мэдээнд үндэслэв/);
  assert.match(blob, /120 000/);
  assert.match(blob, /80 000/);
  assert.match(blob, /160 000/);
  assert.match(blob, /109 000/);
  assert.match(blob, /90 000/);
  assert.match(blob, /115 000/);
  assert.match(blob, /2025\.04/);
  assert.match(blob, /2025\.07/);
  assert.match(blob, /2025\.10/);
});

test("legal guide and weather thresholds stay in the editable copy", () => {
  const theft = read("content/articles/law/theft.md");
  assert.match(theft, /17\.12/);
  assert.match(theft, /6 сараас 5 жил/);
  assert.match(theft, /2 жилээс 8 жил/);
  assert.match(theft, /5 жилээс 12 жил/);
  assert.match(theft, /8 ба түүнээс дээш бог/);
  assert.match(theft, /2 ба түүнээс дээш бод/);
  assert.match(theft, /legalinfo\.mn-ээс шалгах/);
  const alerts = read("content/articles/climate/alerts.md");
  assert.match(alerts, /-30°C/);
  assert.match(alerts, /15 м\/с/);
  assert.match(alerts, /20 м\/с/);
  assert.match(alerts, /Weather data by Open-Meteo.com \(CC BY 4\.0\)/);
});
