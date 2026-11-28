# NeoChoice 官網

NeoChoice 台日跨境商務單頁形象網站。前端採 Astro 7、TypeScript、Tailwind CSS 4，輸出靜態檔部署 Cloudflare Pages。表單由獨立 Cloudflare Worker 接收，透過 Resend 寄送通知。

## 本機開發

需求：Node.js 22.23.4+、npm。

```sh
npm install
npm run dev
```

表單預設使用同網域 `/api/contact` Pages Function。若本機只啟動 Astro dev server，請使用 Pages 本機預覽來測試 Function。

## 建置與預覽

```sh
npm run build
npm run preview
```

Astro 產生靜態頁面，`functions/api/contact.ts` 提供 `/api/contact` Pages Function。Pages 專案的建置命令為 `npm run build`，輸出目錄為 `dist/client`。

Pages Function 和 standalone Worker 共用 `worker/src/index.ts`。Pages 專案部署請連接 GitHub，由 Cloudflare Pages 執行建置；CLI 部署命令為 `npm run deploy`。若使用獨立 Worker，部署命令為 `npm run worker:deploy`，並需另外配置 API 網域與前端 endpoint。

## 表單 Worker 設定

郵件服務使用 Resend 的官方 REST API，Worker 以原生 `fetch` 呼叫，不需額外套件。Resend API 可由 Cloudflare Workers 使用。正式寄信前需要：

1. 建立 Resend 帳號並驗證寄件網域 `neochoice.tw`，依 Resend 顯示的 DNS 值新增寄件驗證記錄。此操作尚未執行；新增前請先盤點現有郵件 DNS，絕不可覆蓋 MX、SPF、DKIM、DMARC 或既有 TXT／CNAME。
2. 建立 Resend API Key，使用 Cloudflare Pages 專案的環境變數／secret 設定 `RESEND_API_KEY`。不要放在 `.env`、前端變數或 repository。
3. 檢查 Pages 專案的 `ALLOWED_ORIGIN=https://neochoice.tw`、通知地址與 Rate Limiting binding；`wrangler.toml` 中的設定可供獨立 Worker 部署使用。
4. Cloudflare Pages 專案連接 GitHub，建置命令設為 `npm run build`、輸出目錄 `dist/client`，並加入 Rate Limiting binding `CONTACT_LIMITER`（每分鐘每 IP 5 次）。Pages Function 的 secret 與 binding 必須在 Pages 專案中設定。
5. Pages Function 與首頁同源，預設使用 `/api/contact`，不需建立 `api.neochoice.tw` 或修改該子網域 DNS。若選擇獨立 Worker 架構，才需要檢查並新增 API 網域記錄，並設定 `PUBLIC_FORM_ENDPOINT`。

Worker 對表單必填欄位、Email、需求選項、同意欄位及字數做伺服器端驗證；檢查 Origin、限制 JSON 大小、honeypot，並用 Cloudflare Workers Rate Limiting 每個 IP 每分鐘最多 5 次。瀏覽器端不可見郵件 API Key。郵件寄送以使用者提交的 Email 作為 Reply-To，不將使用者內容作為寄件標頭。

若要本機測試獨立 Worker：

```sh
npm run worker:dev
```

本機 Pages 預覽可透過 `.dev.vars` 設定 `RESEND_API_KEY` 與其他 bindings；該檔已加入 `.gitignore`。部署到 Pages 後，請在 Pages 專案設定 secret 與 Rate Limiting binding。寄件 DNS 驗證成功前，勿對外宣稱郵件通知已可用。

## 部署與網域

- 建立 Cloudflare Pages 專案並連接 GitHub repository，設定 `npm run build` 建置。
- 確認 Pages 預覽網址後，再在 Cloudflare 加入 `neochoice.tw` 自訂網域。只新增 Cloudflare 指示的網站記錄；不修改郵件記錄。
- API 預設使用 Cloudflare Pages 的同源 `/api/contact` Function，無須新增 API 主機 DNS。
- DNS 查詢、帳號授權、Resend 網域驗證及正式寄信目前尚未完成。

## SEO 與素材

首頁包含繁體中文 Title、Meta Description、Canonical、Open Graph、Organization Schema、SVG favicon、robots.txt 與 sitemap。Logo 位於 `public/logo-dark.svg`、`public/logo-light.svg`；`public/favicon.svg` 為網站圖示。主視覺為本地 SVG，無第三方影像請求。

## 安全

不要提交 API Key、`.env`、`.dev.vars` 或其他秘密。部署前在 Cloudflare 設定所需 Worker secrets。Rate limit binding 必須在帳戶部署中可用；請以實際 Worker 部署結果確認。
