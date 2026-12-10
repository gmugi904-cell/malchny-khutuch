import { DISCLAIMER, appConfig, articleById, articles, articlesIn, places, prices, sectionById, sections } from "./content.js";
import tips from "../content/tips.json";
import wasteTips from "../content/waste.json";
import { icon } from "./icons.js";
import { THEFT_STEPS } from "./lib/checklist.js";
import { COMPLAINT_FIELDS, buildComplaint } from "./lib/complaint.js";
import { escapeHtml, formatContentDate, formatMeasure, formatStamp, parseAmount, tugrik, dayLabel } from "./lib/format.js";
import { renderMarkdown } from "./lib/markdown.js";
import { budgetTotals, loanPayment } from "./lib/money.js";
import { daysLeft, expiryNotice, hasFullAccess, planLabel, yearPrice } from "./lib/plans.js";
import { roundCoord, buildWarnings, groupByDay } from "./lib/forecast.js";
import { articleHref, parseRoute } from "./lib/router.js";
import { searchArticles } from "./lib/search.js";
import { afterHerdRender, pageHerdCount, pageHerdMap, pageHerdMenu, pagePaste, PRIVACY } from "./herd-ui.js";
import { pageHome, pageMenu } from "./home-ui.js";
import { pagePlace } from "./place-ui.js";
import { pagePrices } from "./prices-ui.js";
import { state } from "./state.js";
import { currentEntry, latestEntry } from "./weather.js";

let lastRouteKey = "";

function telHref(raw) {
  const cleaned = String(raw || "").replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}

function flashHtml() {
  if (!state.flash?.text) return "";
  const kind = state.flash.type === "bad" ? "bad" : "ok";
  return `<p class="flash ${kind}" role="status">${escapeHtml(state.flash.text)}</p>`;
}

function expiryHtml(route) {
  const notice = expiryNotice(state.license);
  if (!notice?.text) return "";
  if (route.name !== "menu" && route.name !== "subscribe") return "";
  const kind = notice.level === "urgent" || notice.level === "expired" ? "urgent" : "soon";
  return `<p class="banner ${kind}" data-testid="expiry-banner" role="status">${escapeHtml(notice.text)}</p>`;
}

function licenseChip() {
  const payload = state.license;
  if (!payload) return "";
  if (!hasFullAccess(payload)) {
    return `<a class="chip" data-testid="license-chip" href="#/subscribe">Эрх дууссан</a>`;
  }
  const name = payload.plan === "trial" ? "Туршилт" : "Жилийн эрх";
  return `<a class="chip chip-on" data-testid="license-chip" href="#/subscribe">${name} · ${daysLeft(payload)} хоног</a>`;
}

function warningBanner(points) {
  const warnings = buildWarnings(points || []);
  if (!warnings.length) return "";
  const items = warnings.map((item) => `<li>${escapeHtml(item.text)}</li>`).join("");
  return `<div class="banner warn" role="status" data-testid="warning-banner">
    <strong>Анхааруулга</strong>
    <p class="note">Албан ёсны анхааруулга биш.</p>
    <ul>${items}</ul>
  </div>`;
}

function accessBadge(article) {
  if (state.full || article.access === "free") return `<span class="badge">Нээлттэй</span>`;
  return `<span class="badge lock">Эрхтэй</span>`;
}

function priceTable() {
  const rows = prices.rows
    .map(
      (row) => `<tr>
        <td class="when">${escapeHtml(row.period)}</td>
        <td>${escapeHtml(row.scope)}</td>
        <td class="num">${escapeHtml(row.price)}</td>
        <td class="src">${escapeHtml(prices.source)}</td>
      </tr>`
    )
    .join("");
  return `<div class="table-wrap">
    <table data-testid="price-table">
      <caption>${escapeHtml(prices.title)}. Эх сурвалж: ${escapeHtml(prices.source)}.</caption>
      <thead><tr><th>Хугацаа</th><th>Хамрах хүрээ</th><th>Үнэ</th><th>Эх сурвалж</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <p class="note">${escapeHtml(prices.note)}</p>`;
}

function contactLinks() {
  const vet = telHref(state.contacts.vet);
  const chief = telHref(state.contacts.chief);
  if (!vet && !chief) {
    return `<p class="note"><a href="#/theft">Малын эмч, багийн даргын дугаараа малын хулгайн хуудсанд хадгална уу.</a></p>`;
  }
  return `<div class="stack">
    ${vet ? `<a class="btn btn-secondary" href="${vet}">Малын эмч рүү залгах</a>` : ""}
    ${chief ? `<a class="btn btn-secondary" href="${chief}">Баг, сум руу залгах</a>` : ""}
  </div>`;
}

function sectionExtra(id) {
  if (id === "health") return contactLinks();
  if (id === "climate") return `<div class="stack"><a class="btn btn-primary" href="#/weather">7 хоногийн цаг агаар</a></div>`;
  if (id === "market") return priceTable();
  if (id === "law") return `<div class="stack"><a class="btn btn-primary" href="#/theft">Малын хулгай — 7 алхам, өргөдөл</a></div>`;
  if (id === "finance") {
    return `<div class="stack">
      <a class="btn btn-primary" href="#/budget">Өрхийн төсөв</a>
      <a class="btn btn-secondary" href="#/loan">Зээлийн тооцоолуур</a>
    </div>`;
  }
  return "";
}

const SHORT_TITLE = {
  "health-signs": "Өвчний шинж",
  "health-call-vet": "Эмч дуудах",
  "health-first-aid": "Анхны тусламж",
  "health-skin": "Хамуу, хачиг",
  "health-vaccines": "Вакцин",
  "climate-dzud": "Зуд",
  "climate-alerts": "Анхааруулга",
  "climate-drought": "Ган",
  "climate-storm": "Шуурга",
  "pasture-rotate": "Бэлчээр сэлгэх",
  "pasture-shelter": "Хашаа, өвөлжөө",
  "pasture-move": "Нүүх",
  "pasture-feed": "Өвс, тэжээл",
  "market-read": "Үнээ унших",
  "market-cashmere": "Ноолуур тушаах",
  "law-theft": "Малын хулгай",
  "law-overview": "Бичиг баримт",
  "law-support": "Төрийн дэмжлэг",
  "law-marks": "Тамга, ээмэг",
  "breed-newborn": "Төл гаргах",
  "breed-mating": "Хээлтүүлэг",
  "breed-barren": "Сувайрал",
  "finance-budget": "Орлого, зарлага",
  "finance-loan": "Зээл авахаасаа өмнө",
  "finance-reserve": "Нөөц мөнгө"
};

const GROUPS = {
  weather: {
    title: "Цаг агаар",
    blocks: [
      {
        links: [{ id: "forecast", title: "Өнөөдрийн цаг агаар", icon: "climate", href: "#/weather" }]
      },
      { heading: "Зуд, ган", icon: "climate", section: "climate" }
    ]
  },
  care: {
    title: "Мал аж ахуй",
    blocks: [
      { heading: "Эрүүл мэнд", icon: "health", section: "health" },
      {
        heading: "Бэлчээр, өвс",
        icon: "pasture",
        section: "pasture",
        links: [
          {
            id: "waste",
            title: "Хог хаягдлыг байгальд ээлтэй шийдэх",
            icon: "leaf",
            href: "#/waste"
          }
        ]
      },
      { heading: "Төл, үржил", icon: "breeding", section: "breeding" }
    ]
  },
  prices: {
    title: "Үнэ ханш",
    subs: [
      { id: "market", title: "Ноолуурын үнэ", icon: "market", href: "#/s/market" },
      { id: "read", title: "Үнээ унших", icon: "market", href: "#/a/market-read" },
      { id: "cashmere", title: "Ноолуур тушаах", icon: "market", href: "#/a/market-cashmere" }
    ]
  },
  law: {
    title: "Хууль ба дэмжлэг",
    subs: [
      { id: "theft", title: "Малын хулгай", icon: "law", href: "#/theft" },
      { id: "form", title: "Өргөдлийн загвар", icon: "doc", href: "#/complaint" },
      { id: "support", title: "Төрийн дэмжлэг", icon: "law", href: "#/a/law-support" },
      { id: "docs", title: "Бичиг баримт", icon: "doc", href: "#/a/law-overview" },
      { id: "marks", title: "Тамга, ээмэг", icon: "law", href: "#/a/law-marks" }
    ]
  },
  money: {
    title: "Санхүү",
    subs: [
      { id: "budget", title: "Өрхийн төсөв", icon: "finance", href: "#/budget" },
      { id: "loan", title: "Зээлийн тооцоо", icon: "finance", href: "#/loan" },
      { id: "tips", title: "Арвич хямгач байх зөвлөгөө", icon: "bulb", href: "#/tips" },
      { id: "why", title: "Орлого, зарлага", icon: "finance", href: "#/a/finance-budget" },
      { id: "before", title: "Зээл авахаасаа өмнө", icon: "finance", href: "#/a/finance-loan" },
      { id: "reserve", title: "Нөөц мөнгө", icon: "finance", href: "#/a/finance-reserve" }
    ]
  }
};

const SECTION_PAGE = {
  health: { title: "Мал эмнэлэг", back: "#/menu" },
  pasture: { title: "Бэлчээр", back: "#/menu" },
  breeding: { title: "Төл, үржил", back: "#/menu" },
  climate: { title: "Зуд, ган", back: "#/menu" }
};

function backLink(href) {
  return `<a class="back" href="${href}">Буцах</a>`;
}

function subLink(item) {
  const testid = item.testid || `sub-${item.id}`;
  return `<a class="sub" data-testid="${testid}" href="${item.href}">
    <span class="bubble">${icon(item.icon)}</span>
    <span>${escapeHtml(item.title)}${item.badge || ""}</span>
  </a>`;
}

function warningLabels(points) {
  const warnings = buildWarnings(points || []);
  const labels = [];
  if (warnings.some((item) => item.type === "cold")) labels.push("Хүйтэн");
  if (warnings.some((item) => item.type === "wind")) labels.push("Шуурга");
  if (warnings.some((item) => item.type === "snow")) labels.push("Их цас");
  if (warnings.some((item) => item.type === "rain")) labels.push("Их бороо");
  return labels;
}

function articleLabel(article) {
  return SHORT_TITLE[article.id] || article.title;
}

function articleBack(article) {
  if (article.section === "market") return "#/g/prices";
  if (article.section === "law") return "#/g/law";
  if (article.section === "finance") return "#/g/money";
  return `#/s/${article.section}`;
}

function articleSubs(sectionId, iconName) {
  return articlesIn(sectionId)
    .map((article) =>
      subLink({
        id: article.id,
        testid: `article-${article.id}`,
        title: articleLabel(article),
        icon: iconName,
        href: articleHref(article),
        badge: ` ${accessBadge(article)}`
      })
    )
    .join("");
}

function articleList(sectionId) {
  return articlesIn(sectionId)
    .map(
      (article) => `<a class="item" data-testid="article-${article.id}" href="${articleHref(article)}">
        <strong>${escapeHtml(articleLabel(article))} ${accessBadge(article)}</strong>
      </a>`
    )
    .join("");
}

function pageGroup(id) {
  const group = GROUPS[id];
  if (!group) return `${backLink("#/menu")}<h1>Хэсэг олдсонгүй</h1>`;
  const body = group.blocks
    ? group.blocks
        .map((block) => {
          const head = block.heading
            ? `<h2 class="block-title">${icon(block.icon)}<span>${escapeHtml(block.heading)}</span></h2>`
            : "";
          const links = (block.links || []).map(subLink).join("");
          const rows = block.section ? articleSubs(block.section, block.icon) : "";
          return `${head}${links}${rows}`;
        })
        .join("")
    : group.subs.map(subLink).join("");
  return `${backLink("#/menu")}
    <h1 data-testid="group-${id}">${escapeHtml(group.title)}</h1>
    ${body}`;
}

function pageSection(id) {
  if (id === "law") return pageGroup("law");
  if (id === "finance" || id === "money") return pageGroup("money");
  if (id === "care") return pageGroup("care");
  if (id === "prices") return pageGroup("prices");
  if (id === "weather") return pageGroup("weather");
  if (id === "market") {
    return `${backLink("#/g/prices")}
      <h1>Ноолуурын үнэ</h1>
      ${priceTable()}`;
  }
  const meta = SECTION_PAGE[id];
  if (!meta) return `${backLink("#/menu")}<h1>Хэсэг олдсонгүй</h1>`;
  const extra = id === "health" ? contactLinks() : "";
  const wasteLink =
    id === "pasture"
      ? subLink({
          id: "waste",
          title: "Хог хаягдлыг байгальд ээлтэй шийдэх",
          icon: "leaf",
          href: "#/waste"
        })
      : "";
  return `${backLink(meta.back)}
    <h1>${escapeHtml(meta.title)}</h1>
    ${extra}
    ${wasteLink}
    ${articleList(id)}`;
}

function pageArticle(id) {
  const article = articleById(id);
  if (!article) return `${backLink("#/menu")}<h1>Нийтлэл олдсонгүй</h1>`;
  if (article.route === "/theft") return pageTheft();
  const locked = article.access === "premium" && !state.full;
  const offer = yearPrice(state.license);
  const body = locked
    ? `<div class="paywall" data-testid="paywall">
        <h2>Энэ нийтлэл бүрэн эрхэд байна</h2>
        <p>${escapeHtml(article.summary)}</p>
        <p>Үнэгүй горимд хэсэг нийтлэл нээлттэй. Туршилт 30 хоног, жилийн эрх 365 хоног.</p>
        <div class="stack">
          <a class="btn btn-primary" href="#/subscribe">Эхний сарын туршилт — ${tugrik(5000)}</a>
          <a class="btn btn-secondary" href="#/subscribe">1 жилийн эрх — ${tugrik(offer.amount)}</a>
        </div>
      </div>`
    : `<div class="prose" data-testid="article-body">${renderMarkdown(article.body)}</div>
       <p class="note">Сүүлд шинэчилсэн: ${escapeHtml(formatContentDate(article.updated))}</p>
       <p class="note">${escapeHtml(DISCLAIMER)}</p>`;
  return `${backLink(articleBack(article))}
    <h1>${escapeHtml(article.title)}</h1>
    ${body}`;
}

function pageTheft() {
  const article = articleById("law-theft");
  const done = THEFT_STEPS.filter((step) => state.checks[step.id]).length;
  const steps = THEFT_STEPS.map((step) => {
    const on = Boolean(state.checks[step.id]);
    return `<button type="button" class="check${on ? " checked" : ""}" data-act="toggle-check" data-id="${step.id}" aria-pressed="${on ? "true" : "false"}">
      <span class="box"></span>
      <span><strong>${escapeHtml(step.title)}</strong><p>${escapeHtml(step.detail)}</p></span>
    </button>`;
  }).join("");
  const fields = COMPLAINT_FIELDS.map((field) => {
    const value = escapeHtml(state.draft[field.key] || "");
    const control = field.multiline
      ? `<textarea data-field="${field.key}" rows="3">${value}</textarea>`
      : `<input data-field="${field.key}" value="${value}" ${attr("placeholder", field.placeholder)} ${attr("inputmode", field.inputmode)} ${attr("autocomplete", field.autocomplete)} />`;
    return `<label>${escapeHtml(field.label)}${control}</label>`;
  }).join("");
  const saved = state.complaints.length
    ? state.complaints
        .map((item) => {
          const title = item.fields?.animals || item.fields?.name || "Өргөдөл";
          return `<article class="saved">
            <h3>${escapeHtml(String(title).slice(0, 80))}</h3>
            <p class="note">${escapeHtml(formatStamp(item.createdAt))}</p>
            <button type="button" data-act="open-complaint" data-id="${escapeHtml(item.id)}">Нээх</button>
            <button type="button" data-act="copy-complaint" data-id="${escapeHtml(item.id)}">Хуулах</button>
            <button type="button" data-act="share-complaint" data-id="${escapeHtml(item.id)}">Хуваалцах</button>
            <button type="button" data-act="delete-complaint" data-id="${escapeHtml(item.id)}">Устгах</button>
          </article>`;
        })
        .join("")
    : `<p class="note">Хадгалсан өргөдөл алга. Бөглөөд «Хадгалах» дарна уу.</p>`;
  const vet = escapeHtml(state.contacts.vet || "");
  const chief = escapeHtml(state.contacts.chief || "");
  return `${backLink("#/g/law")}
    <h1>Малын хулгай</h1>
    <div class="stack"><a class="btn btn-primary" href="tel:102">102 дугаар руу залгах</a></div>
    <div class="prose">${renderMarkdown(article?.body || "")}</div>
    <h2>Хулгайд алдсан үед</h2>
    <p id="check-count" data-testid="check-count">${done}/${THEFT_STEPS.length} хийсэн</p>
    ${steps}
    <button type="button" class="btn btn-ghost" data-act="clear-checks">Жагсаалтыг цэвэрлэх</button>
    <h2>Чухал дугаар</h2>
    <label>Малын эмчийн утас<input data-contact="vet" inputmode="tel" autocomplete="tel" value="${vet}" /></label>
    <label>Баг, сумын даргын утас<input data-contact="chief" inputmode="tel" autocomplete="tel" value="${chief}" /></label>
    <h2 id="complaint-form">Өргөдлийн загвар</h2>
    <p>Утсан дээрээ бөглөж, хадгалаад, хуулж эсвэл хуваалцаж болно. Интернет хэрэггүй.</p>
    <form data-act="complaint">
      ${fields}
      <div class="stack">
        <button type="button" class="btn btn-primary" data-act="save-complaint" data-testid="save-complaint">Хадгалах</button>
        <button type="button" class="btn btn-secondary" data-act="copy-draft">Хуулах</button>
        <button type="button" class="btn btn-secondary" data-act="share-draft">Хуваалцах</button>
        <button type="button" class="btn btn-ghost" data-act="clear-draft">Цэвэрлэх</button>
      </div>
    </form>
    <h3>Ингэж харагдана</h3>
    <pre class="doc" id="complaint-preview" data-testid="complaint-preview">${escapeHtml(buildComplaint(state.draft))}</pre>
    <h2>Хадгалсан өргөдөл</h2>
    ${saved}
    <p class="note">${escapeHtml(DISCLAIMER)}</p>`;
}

function attr(name, value) {
  if (!value) return "";
  return `${name}="${escapeHtml(value)}"`;
}

export function budgetSummaryInner(budget) {
  const totals = budgetTotals(budget);
  const kind = totals.left < 0 ? "bad" : "good";
  const label = totals.left < 0 ? "Дутагдал" : "Үлдэгдэл";
  return `<div class="result" data-testid="budget-summary">
    <p>Нийт орлого: <strong>${tugrik(totals.income)}</strong></p>
    <p>Нийт зарлага: <strong>${tugrik(totals.expense)}</strong></p>
    <p class="${kind}">${label}: <strong>${tugrik(totals.left)}</strong></p>
  </div>`;
}

function moneyRows(kind, rows) {
  return rows
    .map(
      (row, index) => `<div class="money-row">
        <input data-budget="${kind}" data-index="${index}" data-key="name" value="${escapeHtml(row.name)}" aria-label="Нэр" />
        <input data-budget="${kind}" data-index="${index}" data-key="amount" inputmode="decimal" value="${escapeHtml(row.amount)}" placeholder="₮" aria-label="Дүн" />
        ${
          rows.length > 1
            ? `<button type="button" class="icon-btn" data-act="remove-row" data-kind="${kind}" data-index="${index}" aria-label="Хасах">×</button>`
            : `<span></span>`
        }
      </div>`
    )
    .join("");
}

function pageBudget() {
  return `${backLink("#/g/money")}
    <h1>Өрхийн төсөв</h1>
    <p class="note">Зөвхөн энэ утсанд.</p>
    <label>Сар<input data-budget="meta" data-key="month" value="${escapeHtml(state.budget.month)}" placeholder="2026.12" /></label>
    <h2>Орлого</h2>
    ${moneyRows("incomes", state.budget.incomes)}
    <button type="button" class="btn btn-secondary" data-act="add-row" data-kind="incomes">Орлого нэмэх</button>
    <h2>Зарлага</h2>
    ${moneyRows("expenses", state.budget.expenses)}
    <button type="button" class="btn btn-secondary" data-act="add-row" data-kind="expenses">Зарлага нэмэх</button>
    <div id="budget-summary">${budgetSummaryInner(state.budget)}</div>`;
}

export function loanResultInner(loan) {
  const result = loanPayment(parseAmount(loan.principal), Number(loan.rate), Number(loan.months));
  if (!result) return `<p class="note">Зээлийн дүн, жилийн хүү, сарын тоогоо оруулна уу.</p>`;
  return `<div class="result" data-testid="loan-result">
    <p class="kicker">Сар бүрийн төлбөр</p>
    <p class="big">${tugrik(result.monthly)}</p>
    <p>Нийт төлөх: <strong>${tugrik(result.total)}</strong></p>
    <p>Үүнээс хүү: <strong>${tugrik(result.interest)}</strong></p>
    <p class="note">Жигд төлөлтийн ойролцоо тоо. Банкны шимтгэл, даатгал ороогүй. Санал биш.</p>
  </div>`;
}

function pageLoan() {
  const loan = state.loan;
  return `${backLink("#/g/money")}
    <h1>Зээлийн тооцоо</h1>
    <p class="note">Жишээ хүү. Банкны санал биш.</p>
    <label>Зээлийн дүн (₮)<input data-loan="principal" inputmode="decimal" value="${escapeHtml(loan.principal)}" data-testid="loan-principal" /></label>
    <label>Жилийн хүү (%)<input data-loan="rate" inputmode="decimal" value="${escapeHtml(loan.rate)}" data-testid="loan-rate" /></label>
    <label>Хугацаа (сар)<input data-loan="months" inputmode="numeric" value="${escapeHtml(loan.months)}" data-testid="loan-months" /></label>
    <button type="button" class="btn btn-secondary" data-act="loan-example">Жишээ</button>
    <div id="loan-out">${loanResultInner(loan)}</div>`;
}

function weatherDays(points) {
  return groupByDay(points)
    .map((day) => {
      const snow = day.snow >= 0.1 ? ` · цас ${formatMeasure(day.snow)} см` : "";
      const rows = day.items
        .map(
          (item) => `<li class="${item.temp <= -30 ? "cold" : ""}">
            <span>${item.time.slice(11, 16)}</span>
            <span>${formatMeasure(item.temp)}°</span>
            <span>салхи ${Math.round(item.wind)} м/с, ширүүсэлт ${Math.round(item.gust)}</span>
            <span>хур ${formatMeasure(item.precip)} мм · цас ${formatMeasure(item.snow)} см</span>
          </li>`
        )
        .join("");
      return `<section class="day">
        <h2>${escapeHtml(dayLabel(day.day))}</h2>
        <p class="day-meta">${formatMeasure(day.tMin)}° … ${formatMeasure(day.tMax)}°${snow}</p>
        <ul class="hours">${rows}</ul>
      </section>`;
    })
    .join("");
}

function slotCard(slot, title) {
  const saved = state.places[slot];
  if (!saved) return `<div class="slot"><h3>${title}</h3><p class="note">Хадгалаагүй</p></div>`;
  return `<div class="slot">
    <h3>${title}</h3>
    <p>${escapeHtml(saved.label || "")}<br>${roundCoord(saved.lat)}, ${roundCoord(saved.lon)}</p>
    <button type="button" data-act="open-slot" data-slot="${slot}">Харах</button>
    <button type="button" data-act="clear-slot" data-slot="${slot}">Устгах</button>
  </div>`;
}

function pageWeather() {
  const { place, entry } = currentEntry();
  const options = places
    .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`)
    .join("");
  const hereLabel = state.here ? `${escapeHtml(state.here.label)} · ${roundCoord(state.here.lat)}, ${roundCoord(state.here.lon)}` : "Байршил сонгоогүй";
  let body = "";
  if (state.wxLoading) body = `<p data-testid="weather-loading">Цаг агаар татаж байна…</p>`;
  if (entry?.points?.length) {
    const cachedNote = !state.online || state.wxError ? " · хадгалсан мэдээ" : "";
    const refreshing = state.wxLoading ? `<p data-testid="weather-loading">Шинэчилж байна…</p>` : "";
    body = `${refreshing}${state.wxError ? `<p class="flash bad" role="status">${escapeHtml(state.wxError)}</p>` : ""}
      <p data-testid="weather-updated">Цаг агаар шинэчлэгдсэн: ${escapeHtml(formatStamp(entry.fetchedAt))}${cachedNote}</p>
      ${warningBanner(entry.points)}
      <div data-testid="weather-list">${weatherDays(entry.points)}</div>`;
  } else if (state.wxError && !state.wxLoading) {
    body = `<p class="flash bad" role="status">${escapeHtml(state.wxError)}</p>`;
  }
  const winterLabel = state.places.winter ? "Өвөлжөөг солих" : "Өвөлжөө болгон хадгалах";
  const summerLabel = state.places.summer ? "Зусланг солих" : "Зуслан болгон хадгалах";
  return `${backLink("#/menu")}
    <h1>Цаг агаар</h1>
    <div class="stack">
      <button type="button" class="btn btn-primary" data-act="gps" data-testid="gps">Миний байршил</button>
      <button type="button" class="btn btn-secondary" data-act="refresh-weather" data-testid="refresh-weather">Шинэчлэх</button>
    </div>
    <p data-testid="here-label">${hereLabel}</p>
    <label>Аймаг, сумын төв
      <select data-act="pick-place" data-testid="aimag">
        <option value="">Аймаг сонгох</option>
        ${options}
      </select>
    </label>
    <div class="stack">
      <button type="button" class="btn btn-secondary" data-act="save-slot" data-slot="winter">${winterLabel}</button>
      <button type="button" class="btn btn-secondary" data-act="save-slot" data-slot="summer">${summerLabel}</button>
    </div>
    <div class="slots">${slotCard("winter", "Өвөлжөө")}${slotCard("summer", "Зуслан")}</div>
    ${place ? "" : ""}
    ${body}
    <p class="note">Weather data by Open-Meteo.com (CC BY 4.0)</p>`;
}

export function searchResultsHtml(query) {
  const q = String(query || "").trim();
  if (!q) return "";
  const hits = searchArticles([...articles, tipsArticle(), wasteArticle()], q);
  if (!hits.length) return `<p data-testid="search-empty">Олдсонгүй. Өөр үгээр хайна уу.</p>`;
  return hits
    .map((article) => {
      const section = sectionById(article.section);
      const locked = article.access === "premium" && !state.full;
      const text = locked || article.route ? article.summary : excerpt(article);
      return `<article class="hit">
        <a href="${articleHref(article)}">${escapeHtml(articleLabel(article))}</a>
        ${accessBadge(article)}
        <p class="note">${escapeHtml(section?.title || "")}. ${escapeHtml(text)}</p>
      </article>`;
    })
    .join("");
}

function excerpt(article) {
  return article.body
    .replace(/^#{2,3}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

const TIP_LINKS = {
  budget: { href: "#/budget", label: "Өрхийн төсөв нээх" },
  loan: { href: "#/loan", label: "Зээлийн тооцоо нээх" }
};

function guideArticle(id, title, summary, section, route, items) {
  return {
    id,
    title,
    summary,
    section,
    access: "free",
    route,
    body: items.map((tip) => `${tip.title} ${tip.text}`).join("\n")
  };
}

function tipsArticle() {
  return guideArticle(
    "finance-tips",
    "Арвич хямгач байх зөвлөгөө",
    "Ноолуур, нөөц, зээл, өвс, сургалт",
    "finance",
    "/tips",
    tips
  );
}

function wasteArticle() {
  return guideArticle(
    "pasture-waste",
    "Хог хаягдлыг байгальд ээлтэй шийдэх",
    "Хуванцар, буурь, булаг, тарианы шил",
    "pasture",
    "/waste",
    wasteTips
  );
}

function tipCards(items, testid) {
  return items
    .map((tip, index) => {
      const buttons = (tip.links || [])
        .map((key) => {
          const link = TIP_LINKS[key];
          if (!link) return "";
          return `<a class="btn btn-secondary" href="${link.href}">${link.label}</a>`;
        })
        .join("");
      return `<article class="tip" data-testid="${testid}">
        <p class="kicker">${index + 1}</p>
        <h2>${escapeHtml(tip.title)}</h2>
        <p>${escapeHtml(tip.text)}</p>
        ${buttons ? `<div class="stack">${buttons}</div>` : ""}
      </article>`;
    })
    .join("");
}

function pageTips() {
  return `${backLink("#/g/money")}
    <h1>Арвич хямгач байх зөвлөгөө</h1>
    <p class="note">Ерөнхий зөвлөгөө.</p>
    ${tipCards(tips, "tip-card")}
    <p class="note">${escapeHtml(DISCLAIMER)}</p>`;
}

function pageWaste() {
  return `${backLink("#/s/pasture")}
    <h1>Хог хаягдлыг байгальд ээлтэй шийдэх</h1>
    <p class="note">Ерөнхий зөвлөгөө. Үхсэн мал, эмийн хаягдлыг сумын эмчээс асуу.</p>
    ${tipCards(wasteTips, "waste-card")}
    <p class="note">${escapeHtml(DISCLAIMER)}</p>`;
}

function pageSearch() {
  return `${backLink("#/menu")}<h1>Хайлт</h1>
    <label>Хайх үг
      <input id="q" data-testid="search" type="search" enterkeyhint="search" value="${escapeHtml(state.query)}" placeholder="Жишээ: зуд, 17.12, ноолуур" />
    </label>
    <div id="search-results">${searchResultsHtml(state.query)}</div>`;
}

function pageSubscribe() {
  const payload = state.license;
  const active = hasFullAccess(payload);
  const offer = yearPrice(payload);
  const days = daysLeft(payload);
  let status = `<div class="plan"><h2>Үнэгүй</h2></div>`;
  if (payload && active) {
    const until = formatContentDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(payload.expiresAt)));
    status = `<div class="plan" data-testid="plan-status">
      <p class="days" data-testid="days-left"><strong>${days}</strong> хоног үлдлээ</p>
      <p>${escapeHtml(planLabel(payload.plan))} · дуусах өдөр ${escapeHtml(until)}</p>
      <p class="note">Бодит төлбөр хийгдээгүй. Демо кодоор нээгдсэн.</p>
    </div>`;
  } else if (payload) {
    status = `<div class="plan"><h2>Эрх дууссан</h2></div>`;
  }
  const yearNote = offer.credited
    ? `Туршилтын 5 000₮-ийг хассан. Үндсэн үнэ ${tugrik(offer.list)}.`
    : `Туршилтаас шилжвэл ${tugrik(34000)} (туршилтын 5 000₮-ийг хасна).`;
  return `${backLink("#/menu")}<h1>Эрх</h1>
    ${status}
    <article class="plan">
      <h2>Эхний сарын туршилт — ${tugrik(5000)}</h2>
      <p>30 хоног бүх нийтлэл.</p>
      <div class="stack">
        <button type="button" class="btn btn-secondary" disabled data-testid="qpay-trial">QPay — тун удахгүй</button>
        <button type="button" class="btn btn-secondary" disabled data-testid="socialpay-trial">SocialPay — тун удахгүй</button>
      </div>
    </article>
    <article class="plan">
      <h2>1 жилийн эрх</h2>
      <p class="price-lg" data-testid="year-price">${tugrik(offer.amount)}</p>
      <p>${yearNote}</p>
      <p>365 хоног бүх нийтлэл.</p>
      <div class="stack">
        <button type="button" class="btn btn-secondary" disabled data-testid="qpay-year">QPay — тун удахгүй</button>
        <button type="button" class="btn btn-secondary" disabled data-testid="socialpay-year">SocialPay — тун удахгүй</button>
      </div>
    </article>
    <form data-act="activate">
      <label>Идэвхжүүлэх код
        <input name="code" data-testid="code" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="TRIAL-2026 эсвэл DEMO-2026" />
      </label>
      <button type="submit" class="btn btn-primary" data-testid="activate">Идэвхжүүлэх</button>
      <p class="hint note">Прототип: TRIAL-2026 нь 30 хоног, DEMO-2026 нь 365 хоног. Хоёул утсан дээрээ шалгагдана. Бодит төлбөр биш.</p>
    </form>
    <blockquote data-testid="privacy-note">${PRIVACY}</blockquote>
    <details class="help">
      <summary>Утасны нүүрэнд нэмэх</summary>
      <p>Android: хөтчийн цэснээс «Нүүр хуудас руу нэмэх».</p>
      <p>iPhone: Хуваалцах, дараа нь «Нүүр дэлгэц рүү».</p>
    </details>
    ${
      payload
        ? `<button type="button" class="btn btn-ghost" data-act="clear-license">${state.confirmClear ? "Дахин дарж эрхийг арилга" : "Энэ утаснаас эрхийг арилгах"}</button>
           <p class="note">Туршилтын хөнгөлөлтийн тэмдэглэл хамт устана.</p>`
        : ""
    }`;
}

function pageBody(route) {
  if (route.name === "home") return pageHome();
  if (route.name === "menu") return `${licenseChip()}${pageMenu()}`;
  if (route.name === "paste") return pagePaste();
  if (route.name === "place") return pagePlace();
  if (route.name === "prices") return pagePrices();
  if (route.name === "group") return pageGroup(route.id);
  if (route.name === "section") return pageSection(route.id);
  if (route.name === "article") return pageArticle(route.id);
  if (route.name === "weather") return pageWeather();
  if (route.name === "search") return pageSearch();
  if (route.name === "subscribe") return pageSubscribe();
  if (route.name === "theft" || route.name === "complaint") return pageTheft();
  if (route.name === "budget") return pageBudget();
  if (route.name === "loan") return pageLoan();
  if (route.name === "tips") return pageTips();
  if (route.name === "waste") return pageWaste();
  if (route.name === "herd" && route.id === "map") return pageHerdMap();
  if (route.name === "herd" && route.id === "count") return pageHerdCount();
  if (route.name === "herd") return pageHerdMenu();
  return pageHome();
}

function pageTitle(route) {
  if (route.name === "group") return GROUPS[route.id]?.title || appConfig.name;
  if (route.name === "section") return SECTION_PAGE[route.id]?.title || sectionById(route.id)?.title || appConfig.name;
  if (route.name === "article") return articleById(route.id)?.title || appConfig.name;
  const titles = {
    home: appConfig.name,
    menu: "Цэс",
    paste: "Буулгах",
    place: "Газар",
    prices: "Ханш",
    weather: "Цаг агаар",
    search: "Хайлт",
    subscribe: "Эрх идэвхжүүлэх",
    complaint: "Өргөдлийн загвар",
    theft: "Малын хулгай",
    budget: "Өрхийн төсөв",
    loan: "Зээлийн тооцоолуур",
    tips: "Арвич хямгач байх зөвлөгөө",
    waste: "Хог хаягдлыг байгальд ээлтэй шийдэх",
    herd: "Миний мал"
  };
  return titles[route.name] || appConfig.name;
}

function shell(route, body) {
  const menuOpen = route.name === "menu";
  const menuBtn = menuOpen
    ? `<a class="menu-btn" href="#/" data-testid="menu-btn">${icon("close")}<span>Хаах</span></a>`
    : `<a class="menu-btn" href="#/menu" data-testid="menu-btn">${icon("menu")}<span>Цэс</span></a>`;
  return `<div class="app">
    <header class="top">
      <div class="top-row">
        <a class="brand" href="#/">${escapeHtml(appConfig.name)}</a>
        ${menuBtn}
      </div>
    </header>
    <main id="main">
      ${expiryHtml(route)}
      ${flashHtml()}
      ${body}
    </main>
  </div>`;
}

function paint() {
  const route = parseRoute(location.hash);
  state.full = hasFullAccess(state.license);
  const key = `${route.name}:${route.id || ""}`;
  const keep = key === lastRouteKey && !state.scrollTop;
  const y = keep ? window.scrollY : 0;
  state.scrollTop = false;
  const root = document.getElementById("app");
  root.innerHTML = shell(route, pageBody(route));
  document.title = `${pageTitle(route)} · ${appConfig.name}`;
  if (location.hash.startsWith("#/complaint")) {
    document.getElementById("complaint-form")?.scrollIntoView();
  } else {
    window.scrollTo(0, y);
  }
  lastRouteKey = key;
  afterHerdRender();
  document.getElementById("paste-box")?.focus();
}

export function render() {
  try {
    paint();
  } catch (error) {
    console.error(error);
    const root = document.getElementById("app");
    if (root) {
      root.innerHTML = `<main class="pad"><h1>Алдаа гарлаа</h1><p>Аппыг дахин ачаална уу.</p></main>`;
    }
  }
}

export function setOnlineFlag(online) {
  state.online = online;
  const el = document.querySelector("[data-testid='status']");
  if (!el) {
    render();
    return;
  }
  el.textContent = online ? "Онлайн" : "Офлайн";
  el.className = `pill ${online ? "on" : "off"}`;
}

export function markOfflineReady() {
  state.offlineReady = true;
  const el = document.querySelector("[data-testid='offline-ready']");
  if (el) el.textContent = "Офлайн бэлэн";
}
