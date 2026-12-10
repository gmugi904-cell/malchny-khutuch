export function normalize(value) {
  return String(value ?? "").toLocaleLowerCase("mn");
}

export function searchArticles(articles, query) {
  const q = normalize(query).trim();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  return articles
    .map((article) => {
      const hay = normalize(`${article.title} ${article.summary} ${article.searchText || ""} ${article.body || ""}`);
      const matched = terms.every((term) => hay.includes(term));
      return matched ? article : null;
    })
    .filter(Boolean);
}
