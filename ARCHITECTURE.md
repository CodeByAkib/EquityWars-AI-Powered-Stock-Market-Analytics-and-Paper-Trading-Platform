# System Architecture & Data Design — EquityWars

**Live Platform:** https://equitywars.vercel.app  
**Stack:** Next.js 15.5 (App Router) · React 19 · TypeScript · MongoDB / Mongoose 8 · BetterAuth · Google Gemini · Finnhub · Nodemailer · Inngest  

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    User["User Browser / Mobile PWA"] --> NextApp["Next.js 15.5 App Router (Vercel)"]

    subgraph Frontend["Presentation & Client State"]
        Landing["Public Landing (/) & Auth (/sign-in, /sign-up)"]
        Shell["AppShell (Sidebar, Topbar, Notification Center)"]
        Modules["Dashboard · Explore · Charts · Watchlist · Alerts · Insights · Paper Trading · Support"]
    end

    subgraph Backend["Server Layer (Next.js Server Actions & Route Handlers)"]
        Auth["BetterAuth (/api/auth/[...all])"]
        RateLimit["Sliding-Window Rate Limiter (lib/rate-limit.ts)"]
        Actions["Server Actions (alert, watchlist, portfolio, paper-trading, ai, email, account)"]
        APIs["API Routes (/api/alerts/live, /api/stocks/quote, /api/chart/*, /api/contact, /api/support/*, /api/account/avatar)"]
    end

    subgraph DataAndExternal["Persistence & External Services"]
        Mongo[("MongoDB Atlas + GridFS")]
        Finnhub["Finnhub & Market Data Layer"]
        Gemini["Google Gemini API"]
        SMTP["Nodemailer (SMTP)"]
        Inngest["Inngest Event Workflows (/api/inngest)"]
    end

    User --> Frontend
    Frontend --> Backend
    Auth --> Mongo
    RateLimit --> APIs
    Actions --> Mongo
    APIs --> Mongo
    Actions --> Finnhub
    APIs --> Finnhub
    Actions --> Gemini
    Actions --> SMTP
    Actions --> Inngest
```

---

## 2. Application Layering

1. **Routing & Rendering (`app/`):**
   - **Public Routes:** `/` (Landing Page), `/contact`, `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`.
   - **Protected Routes (`app/(root)/layout.tsx`):** Server-side `auth.api.getSession()` guard redirects unauthenticated users to `/sign-in`. Includes `/dashboard`, `/markets/india`, `/explore`, `/stocks/[symbol]`, `/watchlist`, `/alerts`, `/insights`, `/news`, `/portfolio`, `/paper-trading/*`, `/profile/*`, `/settings`, `/refer`, `/support`.
   - **Auth Redirect (`app/(auth)/layout.tsx`):** Redirects already-authenticated users from `/sign-in` and `/sign-up` to `/dashboard`.

2. **Security, Validation & Rate Limiting:**
   - **Authentication:** BetterAuth (`lib/better-auth/auth.ts`) supporting Email/Password, Google OAuth, and GitHub OAuth.
   - **Authorization:** Every protected Server Action and API route resolves `session.user.id` and scopes all MongoDB queries/mutations by `userId`. Support admin actions verify `isSupportAdminEmail` (`403 Forbidden` otherwise).
   - **Rate Limiting:**
     - `/api/contact`: 5 requests / 10 min per IP (`429`)
     - `/api/support`: 10 tickets / 10 min per `userId` (`429`)
     - `/api/stocks/quote`: 120 requests / 1 min per IP (`429`)
     - Paper Trading orders (`assertOrderRateLimit`): 20 requests / 30 sec per `userId`
   - **Upload Validation:** `/api/account/avatar` enforces a `5 MB` cap, MIME allowlist (`jpeg`, `png`, `webp`), and binary magic-byte header verification before storing in GridFS.

---

## 3. Data Architecture & MongoDB Models (`database/models/`)

| Domain | Model File / Collection | Key Fields & Purpose |
| :--- | :--- | :--- |
| **Auth & Preferences** | BetterAuth (`user`, `session`, `account`, `verification`) | User identity, OAuth links, `themePreference`, `notificationPreferences` |
| **Profile Avatars** | GridFS (`profileImages.files`, `profileImages.chunks`) | Binary profile images scoped by `metadata.userId` |
| **Watchlist** | `watchlist.model.ts` | Saved symbols per `userId` with company metadata |
| **Price Alerts** | `alert.model.ts` (`Alert`) | `userId`, `symbol`, `alertType` (`upper`/`lower`/`percent_*`), `threshold`, `notifyFrequency` (`once`/`everytime`), `isActive`, `triggeredAt`, `lastTriggeredPrice`, `notificationReadAt` |
| **Chart State & Alerts** | `chart.model.ts` | Saved chart layouts, drawings, indicators, and chart-level price alerts per `userId` + `symbol` |
| **Portfolio Tracker** | `portfolio.model.ts` | Manual user holdings & cost basis tracking |
| **Paper Trading** | `paper-trading.model.ts` | `PaperTradingAccount` (₹50,000 virtual INR, cash & reserved cash), `PaperTradingOrder` (Market/Limit/Stop-Loss + `idempotencyKey`), `PaperTradingPosition`, `PaperTradingTransaction` (immutable ledger), `PaperTradingAuditLog` |
| **Support & Contact** | `support.model.ts` | `SupportTicket` (`EW-YYYY-XXXXX`), `SupportMessage`, `SupportAttachment`, `SupportAgentAssignment`, `SupportAuditLog`, `SupportFAQ` |
| **Referrals** | `referral.model.ts` | User referral codes and invite tracking |

---

## 4. Core Data Flows

### 4.1 Live Market Quotes & Alert Evaluation
1. `Topbar.tsx` and `AlertsClient.tsx` poll `/api/alerts/live` (10s when market is open, 30s when closed).
2. `getUserAlerts()` fetches fresh unified quotes, evaluates `upper`/`lower` thresholds, updates `triggeredAt` & `lastTriggeredPrice`, dispatches email via `sendStockAlertEmail`, and returns updated `AlertItemDTO[]`.
3. `Topbar.tsx` surfaces newly created alerts (within 24h & unread) and newly triggered alerts (`notificationReadAt < triggeredAt`) in the Notification Center alongside trade/watchlist/email events (`lib/notifications.ts`), marking them read once viewed.

### 4.2 Paper Trading Order Execution (`lib/paper-trading/service.ts`)
1. `placePaperOrderAction` authenticates user and invokes `placePaperOrderForUser`.
2. Validates rate limit, symbol (NSE/BSE INR only), quantity/price inputs, `idempotencyKey` deduplication, and live quote availability.
3. **Minor-Unit Math:** All cash, prices, brokerage, STT, stamp duty, SEBI, and GST charges are computed in integer minor units (paise) to avoid floating-point drift.
4. **Concurrency Safety:** Uses atomic guards to prevent concurrent `SELL` overselling, reserves cash for pending `LIMIT`/`STOP_LOSS` orders, and writes immutable ledger entries.

### 4.3 AI Market Insights & Email Digest
1. `generateMarketInsightsAction(symbol?)` fetches live stock details + 6 India market news articles and prompts Google Gemini (`lib/ai/gemini.ts`) to return strict structured JSON (`sentiment`, `summary`, `bullishSignals`, `bearishSignals`, `riskAnalysis`, `marketMovements`, `keyInsights`).
2. `sendDailyNewsDigestForCurrentUser(symbol?)` formats the structured AI insight + top market headlines into an HTML email matching EquityWars' dark-navy theme and sends it via Nodemailer.

---

## 5. API Route Inventory (`app/api/`)

| Endpoint | Methods | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/auth/[...all]` | `GET`, `POST` | Public / BetterAuth | Email, Google, GitHub OAuth & session endpoints |
| `/api/stocks/quote` | `GET` | Public (Rate-limited) | Micro-cached live quote & market session status |
| `/api/alerts/live` | `GET` | Session-scoped | Live alert evaluation & quote refresh |
| `/api/chart/ohlcv` | `GET` | Public | Historical OHLCV candlestick series |
| `/api/chart/state` | `GET`, `POST` | Required (`userId`) | Persist & load chart indicators/drawings |
| `/api/chart/alerts` | `GET`, `POST`, `DELETE` | Required (`userId`) | Chart-terminal price alerts |
| `/api/account/avatar` | `GET`, `POST`, `DELETE` | Required (`userId`) | GridFS profile photo upload/fetch/delete |
| `/api/contact` | `POST` | Public (Rate-limited) | Contact form submission -> `SupportTicket` + email |
| `/api/support` | `GET`, `POST` | Required (`userId` / Admin) | List & create support tickets |
| `/api/support/[ticketId]` | `GET`, `POST`, `PATCH` | Owner or Admin (`403`) | Ticket thread, replies, reopen, status updates |
| `/api/referrals` | `GET`, `POST` | Required (`userId`) | Referral tracking |
| `/api/inngest` | `GET`, `POST`, `PUT` | Inngest Signed | Event-driven background workflows |
