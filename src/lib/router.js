const PAGES = new Set(["menu", "paste", "weather", "search", "subscribe", "theft", "complaint", "budget", "loan", "tips", "waste", "place", "prices"]);

export function parseRoute(hash) {
  const clean = String(hash || "#/").replace(/^#/, "").split("?")[0];
  const parts = clean.split("/").filter(Boolean);
  if (parts.length === 0) return { name: "home" };
  const [head, id] = parts;
  if (head === "herd") return { name: "herd", id: id || "menu" };
  if (head === "g" && id) return { name: "group", id: decodeURIComponent(id) };
  if (head === "s" && id) return { name: "section", id: decodeURIComponent(id) };
  if (head === "a" && id) return { name: "article", id: decodeURIComponent(id) };
  if (PAGES.has(head)) return { name: head };
  return { name: "home" };
}

export function articleHref(article) {
  if (article.route) return `#${article.route}`;
  return `#/a/${encodeURIComponent(article.id)}`;
}
