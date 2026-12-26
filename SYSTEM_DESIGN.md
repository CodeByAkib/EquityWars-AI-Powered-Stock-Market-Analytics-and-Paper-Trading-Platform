# System Design Document (HLD & LLD) — EquityWars

**Live Deployment:** https://equitywars.vercel.app  
**Scope:** End-to-end High-Level Design (HLD), Low-Level Design (LLD), Concurrency, Caching, Security, and Scalability for EquityWars.

---

## 1. High-Level Design (HLD)

EquityWars follows a **serverless modular monolith** architecture built on Next.js 15.5 App Router deployed on Vercel, backed by MongoDB Atlas + GridFS and external real-time/AI integrations.

### Core Subsystems
1. **Edge & App Router Layer (Vercel):**
   - Serves static landing/auth shells and dynamic server-rendered authenticated routes (`app/(root)/*`).
   - Enforces server-side session checks in `app/(root)/layout.tsx` before rendering any protected workspace.
2. **Authentication & Identity (`BetterAuth`):**
   - Handles Email/Password, Google OAuth, and GitHub OAuth under `/api/auth/[...all]`.
   - Manages HTTP-only session cookies, password-reset tokens, and user preferences (`themePreference`, `notificationPreferences`).
3. **Market Data & Charting Engine:**
   - Fetches NSE/BSE stock quotes, benchmark indices, and OHLCV candles via Finnhub + unified market-data adapters (`lib/market-data/`).
   - Uses micro-caching (`/api/stocks/quote`) and in-memory initial stock caching (`app/(root)/layout.tsx`) to minimize upstream latency.
4. **Paper Trading Engine (`lib/paper-trading/service.ts`):**
   - Simulates ₹50,000 virtual INR trading with integer minor-unit (paise) arithmetic, NSE/BSE fee calculation, pending order sweeping, and immutable transaction logging.
5. **AI Insights & Notification Pipeline:**
   - Google Gemini generates structured JSON insights (`generateMarketInsightsAction`), paired with Nodemailer HTML digests and an in-app Notification Center (`Topbar.tsx`).

---

## 2. Low-Level Design (LLD) — Key Sequence Flows

### 2.1 Paper Trading Order Execution & Concurrency Safety
```mermaid
sequenceDiagram
    actor User
    participant UI as PaperTradeForm.tsx
    participant Action as placePaperOrderAction
    participant Service as placePaperOrderForUser
    participant Market as Market Data API
    participant DB as MongoDB Atlas

    User->>UI: Submit BUY/SELL (Market / Limit / Stop-Loss)
    UI->>Action: Send order + client idempotencyKey
    Action->>Action: Verify BetterAuth session (userId)
    Action->>Service: placePaperOrderForUser(userId, input)
    Service->>Service: assertOrderRateLimit(userId) [20 req / 30s]
    Service->>Service: validateOrderInputs(raw) & NSE/BSE check
    Service->>DB: Check duplicate idempotencyKey
    alt Duplicate Key Found
        DB-->>Service: Return existing order
        Service-->>UI: { success: true, duplicate: true }
    else New Order
        Service->>Market: Fetch fresh LTP quote
        alt Market Order & Valid LTP
            Service->>Service: Compute brokerage, STT, stamp duty, SEBI, GST (paise)
            Service->>DB: Atomic balance / position update + SELL race guard
            Service->>DB: Insert PaperTradingOrder + immutable PaperTradingTransaction
            Service-->>UI: { success: true, order: EXECUTED }
        else Limit / Stop-Loss Order
            Service->>DB: Reserve cash / shares + queue PENDING order
            Service-->>UI: { success: true, order: PENDING }
        end
    end
```

### 2.2 Price Alert Creation, Triggering & Notification Lifecycle
```mermaid
sequenceDiagram
    actor User
    participant AlertsUI as AlertsClient.tsx
    participant Topbar as Topbar.tsx
    participant LiveAPI as /api/alerts/live
    participant AlertSvc as getUserAlerts()
    participant Mailer as Nodemailer SMTP
    participant DB as MongoDB (Alert)

    User->>AlertsUI: Create Price Alert (Symbol, Target, Once/Everytime)
    AlertsUI->>DB: createAlertAction() -> notificationReadAt = null
    AlertsUI->>Topbar: Dispatch 'equitywar:alerts-updated'
    Topbar->>LiveAPI: Poll live alerts (10s open / 30s closed)
    LiveAPI->>AlertSvc: Evaluate currentPrice vs threshold
    alt Threshold Hit
        AlertSvc->>DB: Update triggeredAt & lastTriggeredPrice
        AlertSvc->>Mailer: sendStockAlertEmail()
    end
    LiveAPI-->>Topbar: Return updated AlertItemDTO[]
    Topbar-->>User: Show Bell Badge & Dropdown ("Created" / "Triggered")
    User->>Topbar: Open & Close Notifications Dropdown
    Topbar->>DB: markAlertNotificationsReadAction(ids) -> set notificationReadAt
```

### 2.3 Multi-Provider OAuth Flow (`Google` / `GitHub`)
```mermaid
sequenceDiagram
    actor User
    participant AuthUI as SlidingAuthCard.tsx
    participant BetterAuth as /api/auth/[...all]
    participant Provider as Google / GitHub OAuth
    participant DB as MongoDB (user, account, session)

    User->>AuthUI: Click Google or GitHub
    AuthUI->>BetterAuth: authClient.signIn.social({ provider, callbackURL: '/dashboard' })
    BetterAuth-->>User: Redirect to Provider Consent Screen
    User->>Provider: Approve OAuth Scopes
    Provider-->>BetterAuth: Redirect /api/auth/callback/{provider}?code=...
    BetterAuth->>DB: Upsert user & account, create session cookie
    BetterAuth-->>User: Redirect to /dashboard
```

---

## 3. Reliability, Consistency & Performance Design

1. **Financial Precision (No Floating-Point Drift):**
   - All paper-trading balances, execution prices, charges, and P&L values are converted to **integer minor units (paise)** via `toMinorUnits` before arithmetic and serialized back only for display.
2. **Idempotency & Race-Condition Protection:**
   - Every order submission carries an `idempotencyKey` checked against `PaperTradingOrder` to prevent double-execution on network retries or double-clicks.
   - Concurrent `SELL` requests are guarded so users cannot oversell shares they do not hold.
3. **Caching Strategy:**
   - **Initial Stock Directory:** 5-minute in-memory TTL cache in `app/(root)/layout.tsx` with a 2-second timeout fallback so navigation never blocks.
   - **Live Quote Micro-Cache:** Short-lived in-memory map in `/api/stocks/quote` (`force-dynamic` with `no-store` HTTP headers) absorbs burst requests without hammering Finnhub.
4. **Rate Limiting & Abuse Prevention (`lib/rate-limit.ts`):**
   - Sliding-window limiter returns HTTP `429` + `Retry-After` on `/api/contact`, `/api/support`, `/api/stocks/quote`, and paper-trading order placement.
5. **Graceful Degradation:**
   - If Google Gemini is slow/unavailable or rate-limited, `generateMarketInsightsAction` returns a deterministic fallback summary built from live quotes & headlines instead of failing the page.

---

## 4. Scalability & Future Enhancements

- **Distributed Rate Limiting & Cache:** Replace single-instance in-memory `Map` caches/limiters with **Upstash Redis** when scaling horizontally across multiple serverless regions.
- **Observability:** Add **Sentry** error tracking, React `error.tsx` / `global-error.tsx` boundaries, and structured JSON request logging.
- **CI/CD Automation:** Add GitHub Actions running `npx tsc --noEmit`, `npm run test:paper`, and Playwright E2E tests on every pull request.
