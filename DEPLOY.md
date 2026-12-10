# Байнгын нийтлэл

Энэ апп статик PWA. Сервер талын код байхгүй. `npm run build` нь `dist/` хавтас гаргана. Түүнийг HTTPS хаяг дээр тавина.

Үйлчилгээний ажилтан (service worker) болон «Нүүрэнд нэмэх» зөвхөн HTTPS дээр бүртгэгдэнэ. `http://` дээр (localhost-оос бусад) офлайн ажиллахгүй. Замууд нь `#/herd` маягийн hash тул тусдаа SPA чиглүүлэлт хэрэггүй. Сайтын үндэс `/` дээр тавина. Хаяг `/repo/` гэсэн дэд замтай бол service worker, manifest хоёр таарахгүй.

## Cloudflare Pages

1. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
2. Build command: `npm run build`
3. Build output directory: `dist`
4. Node version: `20` (эсвэл түүнээс дээш). Environment variable: `NODE_VERSION` = `20`
5. Deploy. Өгсөн `*.pages.dev` хаяг аль хэдийн HTTPS.

Гараар: `npx wrangler pages deploy dist --project-name malchny-hutuch`

## Netlify

1. New site → Import from Git.
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Node 20. Deploy. `*.netlify.app` нь HTTPS.

`netlify.toml` хэрэггүй. Hash зам тул redirect бичихгүй.

## GitHub Pages

1. Repository → Settings → Pages → Source: GitHub Actions.
2. Workflow: `npm ci`, дараа нь `npm run build`, дараа нь `dist`-ийг upload.
3. User эсвэл organization site (`https://<user>.github.io/`) дээр үндсээс нь нийтэлнэ. Project site (`https://<user>.github.io/<repo>/`) дээр `vite.config.js` дотор `base`-ийг `"/<repo>/"` болгож дахин build хийнэ. Үгүй бол service worker бүртгэгдэхгүй.
4. `github.io` нь HTTPS.

## Шалгах

Нээсний дараа:

- `/` → 200, `index.html` дотор `Малчны хөтөч`
- `/manifest.webmanifest` → 200, `start_url` нь `/`
- `/sw.js` → 200

Утсан дээр нэг удаа нээж, онлайнаар ачаалсны дараа нислэгийн горимд нийтлэл нээгдэхийг шалгана.

## Ханш (prices.json)
- Source: NSO open data (data.1212.mn PxWeb API). No classified-ad scraping (unegui.mn / zar.mn forbid it).
- scripts/collect_nso.py fetches; scripts/update_prices.py validates (>=15 aimags, no price <= 0, no >60% jump vs the committed file) and only then replaces public/prices.json.
- .github/workflows/pages.yml runs it daily at 22:17 UTC (and on manual dispatch; tick "allow_jumps" to accept big jumps), commits the file if it changed and deploys in the same run. A push to main only builds/deploys.
- The app fetches prices.json (network-first, cached in localStorage), shows the weather aimag, falls back to the national median.
