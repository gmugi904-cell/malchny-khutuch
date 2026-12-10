import appConfig from "../app.config.json";
import articlesMeta from "../content/articles.json";
import places from "../content/places.json";
import prices from "../content/prices.json";
import sections from "../content/sections.json";
import { THEFT_STEPS } from "./lib/checklist.js";

const bodies = import.meta.glob("../content/articles/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true
});

function bodyFor(file) {
  const suffix = `articles/${file}`;
  const key = Object.keys(bodies).find((item) => item.endsWith(suffix));
  if (!key) throw new Error(`Missing article file: ${file}`);
  return bodies[key];
}

const theftSearch = THEFT_STEPS.map((step) => `${step.title} ${step.detail}`).join("\n");

export const articles = articlesMeta.map((article) => ({
  ...article,
  body: bodyFor(article.file),
  searchText: article.id === "law-theft" ? theftSearch : ""
}));

export { appConfig, places, prices, sections };

export const DISCLAIMER =
  "Энэ мэдээлэл ерөнхий лавлагаа бөгөөд малын эмч, өмгөөлөгчийн зөвлөгөөг орлохгүй. Өвчин оношлох, эм тариа хэрэглэх, хууль зүйн шийдвэрийг мэргэжилтэнтэйгээ хамт гаргана уу. Хуулийн эхийг legalinfo.mn-ээс шалгана уу.";

export function sectionById(id) {
  return sections.find((section) => section.id === id) || null;
}

export function articlesIn(sectionId) {
  return articles.filter((article) => article.section === sectionId);
}

export function articleById(id) {
  return articles.find((article) => article.id === id) || null;
}
