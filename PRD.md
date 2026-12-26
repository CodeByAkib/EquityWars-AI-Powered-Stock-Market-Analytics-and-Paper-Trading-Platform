# Product Requirements Document (PRD) — EquityWars

**Product Name:** EquityWars — AI-Powered Stock Market Analytics & Paper Trading Platform  
**Live URL:** https://equitywars.vercel.app  
**Repository:** https://github.com/CodeByAkib/EquityWars-AI-Powered-Stock-Market-Analytics-and-Paper-Trading-Platform  
**Version:** 1.0  
**Last Updated:** December 2026  

---

## 1. Executive Summary
**EquityWars** is a full-stack stock market analytics, AI research, and simulated paper-trading web application focused on Indian (NSE/BSE) equities. It solves the fragmentation retail learners and investors face when switching between charting apps, news portals, price-alert tools, and virtual trading simulators by unifying all of them into a single responsive Light/Dark mode workspace.

---

## 2. Problem Statement & Goals

### Problem
- Retail investors and beginners lack a unified, risk-free environment to analyze NSE/BSE stocks, understand news sentiment with AI, set instant price alerts, and practice order execution with realistic brokerage/tax calculations.

### Goals & Success Criteria
- **Unified Market Workspace:** Provide live index tracking, stock screening, interactive candlestick charts, watchlists, alerts, AI insights, and paper trading in one app.
- **Risk-Free Learning:** Enable virtual trading with **₹50,000 simulated INR capital** using realistic NSE/BSE fee structures and order types (`Market`, `Limit`, `Stop-Loss`).
- **Actionable AI Insights:** Synthesize live quotes and financial news into structured Bullish/Bearish signals, Risk Analysis, and Key Takeaways using Google Gemini.
- **Production Reliability:** Enforce strong authentication, `userId`-scoped authorization, input validation, API rate limiting, and automated financial-engine testing (`10/10` unit & integration tests passing).

---

## 3. Target Users & Personas
1. **Beginner / Student Investors:** Want to explore NSE/BSE stocks, learn chart patterns, and practice buying/selling with virtual money without financial risk.
2. **Active Retail Traders:** Want fast stock search, custom watchlists, multi-timeframe candlestick terminals, and automated price alerts (`Once` / `Every time`).
3. **AI-Assisted Market Researchers:** Want concise, structured Gemini AI summaries and email news digests instead of manually reading dozens of articles.

---

## 4. Functional Requirements

### 4.1 Landing Page & Onboarding
- Responsive public landing page (`/`) with Light & Dark mode previews for Dashboard, AI Insights, and Paper Trading.
- Direct navigation to Sign-Up (`/sign-up`), Sign-In (`/sign-in`), Contact (`/contact`), and authenticated Dashboard (`/dashboard`).

### 4.2 Authentication & Account Management
- **Multi-Provider Auth (BetterAuth):** Email & Password sign-up/sign-in, **Google OAuth**, and **GitHub OAuth** with automatic redirect to `/dashboard` on login and `/` on sign-out.
- **Password Recovery:** Forgot-password & token-based reset flow via Nodemailer (`/forgot-password`, `/reset-password`).
- **Profile & Settings:** Profile management (`/profile`, `/profile/details`), MongoDB GridFS avatar upload (5 MB max, JPEG/PNG/WebP with binary signature validation), and Light/Dark theme + notification preferences (`/settings`).

### 4.3 Market Overview & Explore
- **Market Dashboard (`/dashboard`, `/markets/india`):** Benchmark indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT), sectoral strip, market open/closed status, portfolio summary, watchlist summary, market breadth, and top gainers/losers/active stocks.
- **Explore Screener (`/explore`):** Search and filter live NSE/BSE equities in INR.

### 4.4 Stock Detail & Interactive Chart Terminal (`/stocks/[symbol]`)
- Live price polling, 1D change, market cap, and quick actions (`Watchlist`, `Trade`, `Alert`, `AI Insights`).
- Interactive `lightweight-charts` candlestick terminal with timeframes, drawing tools, indicators, and chart-level price alerts (`/api/chart/ohlcv`, `/api/chart/state`, `/api/chart/alerts`).

### 4.5 Watchlist Management (`/watchlist`)
- Tabbed watchlist (`All Stocks`, `Fav`, `Gainers`, `Losers`) with `+ Watchlist` linking to `/explore`.
- Desktop 6-column table and mobile card view with live prices, 1D change, sparklines, 52-week range indicator, sort pills, and one-tap stock removal.

### 4.6 Price Alerts & Notification Center (`/alerts`)
- Create `Once` or `Every time` price alerts (`upper` / `lower` threshold) with live stock quote preview; form resets automatically on creation.
- Filter tabs (`All`, `Active`, `Triggered`, `History / Paused`), inline `Edit` & `Delete`, live polling (`/api/alerts/live`), and Nodemailer email dispatch on trigger.
- Unified **Topbar Notification Center** displaying alert creations, alert triggers, paper trade executions, watchlist updates, and emailed digests—automatically clearing viewed items.

### 4.7 Gemini AI Market Insights & Email Digest (`/insights`, `/news`)
- On-demand Gemini AI analysis (`generateMarketInsightsAction`) for any searched stock or Broad Market:
  - Executive Summary & Sentiment (`Bullish` / `Bearish` / `Neutral`)
  - Bullish Signals & Bearish Headwinds
  - Risk Analysis, Important Market Movements, and Key Takeaways
- **Email AI News Digest (`SendDigestButton`):** Emails the formatted HTML market insight and top live headlines to the signed-in user via Nodemailer.

### 4.8 Virtual Paper Trading (`/paper-trading/*`)
- **Initial Capital:** ₹50,000 virtual INR (`PaperTradingAccount`).
- **Order Execution:** `BUY` / `SELL` with `MARKET`, `LIMIT`, and `STOP_LOSS` orders, cash reservation, pending order sweep, and realistic NSE/BSE simulated brokerage, STT, stamp duty, SEBI, and GST charges.
- **Safety Guarantees:** Minor-unit integer math, `idempotencyKey` deduplication, concurrent `SELL` race-condition protection, and immutable `PaperTradingTransaction` ledger.
- **Sub-Views:** Overview, Portfolio, Positions, Orders (`ALL`, `PENDING`, `EXECUTED`, `CANCELLED`, `REJECTED`), History, Analytics, and Account Reset with audit log.

### 4.9 Support & Contact (`/contact`, `/support`)
- Public Contact Us form (`/api/contact`) generating unique support ticket IDs (`EW-YYYY-XXXXX`) and sending confirmation/inbox emails.
- Authenticated Support Center (`/support`, `/api/support`, `/api/support/[ticketId]`) with ticket replies, reopen flow, and admin role-based access (`403 Forbidden` for unauthorized access).

---

## 5. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Security & Authorization** | Server-side session checks (`auth.api.getSession`), `userId`-scoped DB queries/mutations, `.env` secret isolation, and binary image signature validation. |
| **Rate Limiting** | Sliding-window `429 Too Many Requests` with `Retry-After` on `/api/contact` (5/10m), `/api/support` (10/10m), `/api/stocks/quote` (120/1m), and paper orders (20/30s). |
| **Performance** | Server-side parallel data fetching (`Promise.all`), micro-cached quote APIs, and optimized Next.js production bundles (`152 kB` shared First Load JS). |
| **Responsiveness & Theming** | Full mobile (`< md`) and desktop (`>= md`) layouts with persistent Light & Dark mode across all pages. |
| **Testing & Quality** | TypeScript strict type-check (`npx tsc --noEmit`), production build (`npm run build`), and `npm run test:paper` (`10/10` unit & MongoDB integration tests). |

---

## 6. System Architecture & Tech Stack
- **Frontend:** Next.js 15.5 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Radix UI, Lucide Icons, Lightweight Charts 5.4
- **Backend & Database:** Next.js Route Handlers & Server Actions, MongoDB Atlas + Mongoose 8 + GridFS
- **Auth & Workflows:** BetterAuth 1.7 (Email/Password, Google, GitHub OAuth), Inngest 3.54+
- **External APIs:** Finnhub Market Data API, Google Gemini API, Nodemailer (SMTP)
- **Hosting:** Vercel Production (`https://equitywars.vercel.app`)

---

## 7. Future Roadmap (Phase 2)
- Custom React `error.tsx` / `global-error.tsx` error boundaries
- Application monitoring & error tracking (e.g., Sentry)
- Automated CI/CD test pipeline via GitHub Actions & Playwright E2E coverage
- Structured HTTP request logging
