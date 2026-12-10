import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const base = process.env.APP_URL || "http://127.0.0.1:4173";
const out = path.resolve("docs/screenshots");

function forecastFixture() {
  const time = [];
  const temperature_2m = [];
  const precipitation = [];
  const snowfall = [];
  const wind_speed_10m = [];
  const wind_gusts_10m = [];
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const date = String(10 + day).padStart(2, "0");
      time.push(`2026-12-${date}T${String(hour).padStart(2, "0")}:00`);
      temperature_2m.push(hour === 6 && day === 0 ? -35 : -16);
      precipitation.push(0);
      snowfall.push(hour === 9 && day === 1 ? 3 : 0);
      wind_speed_10m.push(hour === 15 && day === 0 ? 18 : 4);
      wind_gusts_10m.push(hour === 15 && day === 0 ? 24 : 7);
    }
  }
  return { hourly: { time, temperature_2m, precipitation, snowfall, wind_speed_10m, wind_gusts_10m } };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: "mn-MN",
  serviceWorkers: "allow"
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

await mkdir(out, { recursive: true });
const shot = async (name, target) => {
  if (target) await page.locator(target).scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(out, name) });
};

await context.route("**/api.open-meteo.com/**", (route) => {
  route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(forecastFixture())
  });
});

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-testid=updated]");
assert((await page.locator("[data-testid=updated]").innerText()).includes("Сүүлд шинэчилсэн:"), "missing updated label");
assert((await page.locator("[data-testid=status]").innerText()) === "Онлайн", "expected online");
await shot("01-home.png");
assert((await page.locator(".tile").count()) === 6, "home should have 6 groups");
assert((await page.locator(".tabbar a").count()) === 3, "bottom nav should have 3 items");

await page.locator("[data-testid=section-health]").click();
await page.waitForSelector("[data-testid=group-care]");
await page.waitForSelector("[data-testid=article-health-signs]");
await page.waitForSelector("[data-testid=sub-waste]");
await shot("after-section.png");
await page.locator("[data-testid=article-health-signs]").click();
await page.waitForSelector("[data-testid=article-body]");
assert((await page.locator("[data-testid=article-body]").innerText()).includes("сүргээс"), "free article missing");
assert((await page.locator("main").innerText()).includes("малын эмч"), "disclaimer missing");
await shot("03-article.png");

await page.goto(`${base}/#/a/health-first-aid`);
await page.waitForSelector("[data-testid=paywall]");
assert(!(await page.locator("main").innerText()).includes("Гэдэс дүүрэх"), "premium body leaked");
await shot("04-paywall.png");

await page.goto(`${base}/#/s/market`);
await page.waitForSelector("[data-testid=price-table]");
const prices = await page.locator("[data-testid=price-table]").innerText();
for (const bit of ["120 000", "109 000", "80 000", "160 000", "90 000", "115 000", "ҮСХ-ны мэдээнд үндэслэв", "2025.04", "2025.07", "2025.10"]) {
  assert(prices.includes(bit), `price table missing ${bit}`);
}
await shot("05-prices.png", "[data-testid=price-table]");

await page.goto(`${base}/#/theft`);
await page.waitForSelector("[data-testid=check-count]");
assert((await page.locator(".check").count()) === 7, "expected 7 steps");
const theft = await page.locator("main").innerText();
for (const bit of ["17.12", "6 сараас 5 жил", "2 жилээс 8 жил", "5 жилээс 12 жил", "8 ба түүнээс дээш бог", "2 ба түүнээс дээш бод", "legalinfo.mn"]) {
  assert(theft.includes(bit), `theft guide missing ${bit}`);
}
await shot("06-theft.png");
await page.locator("[data-field=name]").fill("Дорж");
await page.locator("[data-field=animals]").fill("хонь 10, цагаан");
await page.waitForFunction(() => document.querySelector("[data-testid=complaint-preview]")?.textContent?.includes("Дорж"));
await page.locator("[data-testid=save-complaint]").click();
await page.waitForSelector("text=хадгаллаа");
await shot("07-complaint.png", "[data-testid=complaint-preview]");

await page.goto(`${base}/#/budget`);
await page.locator("[data-budget=incomes][data-key=amount]").first().fill("1500000");
await page.locator("[data-budget=expenses][data-key=amount]").first().fill("400000");
await page.waitForFunction(() => document.querySelector("[data-testid=budget-summary]")?.textContent?.includes("1 100 000"));
await shot("08-budget.png", "[data-testid=budget-summary]");

await page.goto(`${base}/#/loan`);
await page.getByRole("button", { name: /Жишээ/ }).click();
await page.waitForSelector("[data-testid=loan-result]");
const loan = await page.locator("[data-testid=loan-result]").innerText();
assert(loan.includes("93"), `unexpected loan text: ${loan}`);
assert(loan.includes("хүү"), "loan interest missing");
await shot("09-loan.png", "[data-testid=loan-result]");

await page.goto(`${base}/#/g/money`);
await page.waitForSelector("[data-testid=sub-tips]");
await shot("finance-group.png");
await page.locator("[data-testid=sub-tips]").click();
await page.waitForSelector("[data-testid=tip-card]");
assert((await page.locator("[data-testid=tip-card]").count()) === 9, "expected 9 tip cards");
assert(!(await page.locator("main").innerText()).includes("даатгал"), "finance tips must not mention insurance");
const tipsText = await page.locator("main").innerText();
assert(tipsText.includes("Ерөнхий зөвлөгөө"), "tips disclaimer missing");
assert(tipsText.includes("барьцаа"), "pawnshop tip missing");
assert((await page.locator("a[href='#/budget']").count()) > 0, "budget link missing");
assert((await page.locator("a[href='#/loan']").count()) > 0, "loan link missing");
await shot("16-tips.png");

await page.goto(`${base}/#/s/pasture`);
await page.locator("[data-testid=sub-waste]").click();
await page.waitForSelector("[data-testid=waste-card]");
assert((await page.locator("[data-testid=waste-card]").count()) === 7, "expected 7 waste cards");
const wasteText = await page.locator("main").innerText();
assert(wasteText.includes("Ерөнхий зөвлөгөө"), "waste disclaimer missing");
assert(wasteText.includes("цуглуулах цэг"), "collection point missing");
assert(wasteText.includes("шохой"), "burial guidance missing");
await shot("17-waste.png");

await page.goto(`${base}/#/subscribe`);
const plans = await page.locator("main").innerText();
assert(plans.includes("5 000₮"), "trial price missing");
assert(plans.includes("39 000₮"), "annual price missing");
assert(plans.includes("34 000₮"), "upgrade price explanation missing");
assert(plans.includes("тун удахгүй"), "payment placeholder missing");
assert((await page.locator("button:disabled").count()) >= 4, "payment buttons should be disabled");
await shot("10-subscribe.png", "[data-testid=year-price]");
await page.locator("[data-testid=code]").fill("NOPE");
await page.locator("[data-testid=activate]").click();
await page.waitForSelector("text=Код таарахгүй");
await page.locator("[data-testid=code]").fill("trial-2026");
await page.locator("[data-testid=activate]").click();
await page.waitForSelector("[data-testid=days-left]");
assert((await page.locator("[data-testid=days-left]").innerText()).includes("30"), "trial should last 30 days");
assert((await page.locator("[data-testid=year-price]").innerText()).includes("34 000"), "upgrade price should drop");
await shot("11-trial.png", "[data-testid=days-left]");

await page.goto(`${base}/#/search`);
await page.locator("[data-testid=search]").fill("зуд");
await page.waitForSelector("text=Зуд");
await shot("12-search.png");

await page.goto(`${base}/#/weather`);
await page.locator("[data-testid=aimag]").selectOption("Улаанбаатар");
await page.waitForSelector("[data-testid=weather-updated]");
assert((await page.locator("[data-testid=warning-banner]").innerText()).includes("Хүйтэн"), "cold warning missing");
assert((await page.locator("main").innerText()).includes("Weather data by Open-Meteo.com (CC BY 4.0)"), "attribution missing");
await page.getByRole("button", { name: "Өвөлжөө болгон хадгалах" }).click();
await page.waitForSelector("text=Өвөлжөөг хадгаллаа");
await shot("13-weather.png", "[data-testid=warning-banner]");
await page.goto(`${base}/#/`);
await page.waitForSelector("[data-testid=home-temp]");
await page.waitForSelector("[data-testid=home-warning]");
await shot("after-home.png");
await shot("home-mobile.png");

await page.waitForFunction(async () => {
  const reg = await navigator.serviceWorker?.getRegistration();
  return Boolean(reg?.active);
});
if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
}

await context.setOffline(true);
await page.reload({ waitUntil: "domcontentloaded" });
await page.evaluate(() => {
  location.hash = "#/";
});
await page.waitForSelector("[data-testid=section-health]");
assert((await page.locator("[data-testid=status]").innerText()) === "Офлайн", "offline pill missing");
assert((await page.locator("[data-testid=updated]").innerText()).includes("Сүүлд шинэчилсэн:"), "offline content date missing");
await shot("14-offline-home.png");

await page.goto(`${base}/#/tips`);
await page.waitForSelector("[data-testid=tip-card]");
await page.goto(`${base}/#/waste`);
await page.waitForSelector("[data-testid=waste-card]");
await page.goto(`${base}/#/s/breeding`);
await page.waitForSelector("[data-testid=article-breed-newborn]");
await page.goto(`${base}/#/weather`);
await page.waitForSelector("[data-testid=weather-updated]");
assert((await page.locator("[data-testid=weather-updated]").innerText()).includes("хадгалсан"), "cached weather note missing");

await page.goto(`${base}/#/a/health-skin`);
await page.waitForSelector("[data-testid=article-body]");
assert((await page.locator("[data-testid=article-body]").innerText()).includes("Хамуу"), "trial did not unlock offline");
await page.goto(`${base}/#/subscribe`);
await page.locator("[data-testid=code]").fill("DEMO-2026");
await page.locator("[data-testid=activate]").click();
await page.waitForSelector("[data-testid=days-left]");
assert((await page.locator("[data-testid=days-left]").innerText()).includes("365"), "year unlock offline failed");
const unlocked = await page.locator("main").innerText();
assert(unlocked.includes("34 000"), "credited price missing after offline upgrade");
await shot("15-offline-unlocked.png", "[data-testid=days-left]");

assert(pageErrors.length === 0, `page errors: ${pageErrors.join(" | ")}`);
console.log("e2e ok");
await browser.close();
