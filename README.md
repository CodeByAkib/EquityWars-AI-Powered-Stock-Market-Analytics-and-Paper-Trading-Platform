<div align="center">
  <br />
  <img src="public/images/hero-dashboard-dark.png" alt="EquityWars Dashboard Preview" width="100%" />
  <br />
  <br />

  <div>
    <img src="https://img.shields.io/badge/Next.js-15.5-black?style=for-the-badge&logo=next.js&logoColor=white"/>
    <img src="https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white"/>
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white"/>
    <img src="https://img.shields.io/badge/TailwindCSS-v4-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white"/>
    <img src="https://img.shields.io/badge/MongoDB-Mongoose-00A35C?style=for-the-badge&logo=mongodb&logoColor=white"/>
    <img src="https://img.shields.io/badge/Better%20Auth-OAuth%202.0-111827?style=for-the-badge"/>
    <img src="https://img.shields.io/badge/Google%20Gemini-AI%20Insights-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white"/>
  </div>

  <h1 align="center">EquityWars — AI-Powered Stock Market Analytics & Paper Trading Platform</h1>

  <p align="center">
    A full-stack NSE/BSE stock market analytics, real-time price alerts, Gemini AI research insights, and risk-free paper trading platform built with Next.js 15, MongoDB, BetterAuth, and Lightweight Charts.
  </p>
</div>

---

## 📋 Table of Contents

1. ✨ [Introduction](#introduction)
2. ⚙️ [Tech Stack](#tech-stack)
3. 🔋 [Features](#features)
4. 🔐 [Authentication & Security](#authentication--security)
5. 🤸 [Quick Start](#quick-start)
6. 🧪 [Testing](#testing)
7. 🚀 [Deployment (Vercel)](#deployment)

---

## <a name="introduction">✨ Introduction</a>

**EquityWars** unifies stock discovery, interactive multi-timeframe candlestick charting, real-time price alerts, Gemini AI-powered market insights, and simulated paper trading inside a responsive Light/Dark mode workspace.

- **Live Market Overview**: Track NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT, sectoral indices, top gainers/losers, and market breadth.
- **Risk-Free Paper Trading**: Practice trading NSE/BSE equities with ₹50,000 virtual INR capital, Market/Limit/Stop-Loss orders, realistic simulated brokerage & tax charges, positions, ledger history, and performance analytics.
- **AI Market Insights & Digest**: Generate structured sentiment, bullish/bearish signals, risk analysis, and key takeaways for any stock or the broad market, plus email daily AI insights directly to your inbox.

---

## <a name="tech-stack">⚙️ Tech Stack</a>

- **Framework**: [Next.js 15.5](https://nextjs.org/) (App Router, Server Components, Server Actions, Turbopack), [React 19](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/)
- **Styling & UI**: [Tailwind CSS v4](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Lucide Icons](https://lucide.dev/), `cmdk`, `sonner`, `next-themes` (Light & Dark mode)
- **Charts**: [TradingView Lightweight Charts](https://www.tradingview.github.io/lightweight-charts/) + custom SVG sparklines
- **Database & Storage**: [MongoDB](https://www.mongodb.com/) with [Mongoose 8](https://mongoosejs.com/) + MongoDB GridFS (profile avatar storage)
- **Authentication**: [BetterAuth](https://www.better-auth.com/) (Email/Password, Google OAuth, GitHub OAuth, Password Reset)
- **AI & Workflows**: [Google Gemini API](https://ai.google.dev/), [Inngest](https://www.inngest.com/)
- **Market Data & Email**: [Finnhub API](https://finnhub.io/), unified NSE/BSE market data layer, [Nodemailer](https://nodemailer.com/)

---

## <a name="features">🔋 Features</a>

- **📊 Market Dashboard**: Real-time index tracking, sectoral performance strip, watchlist summary, market breadth, and top movers.
- **📈 Interactive Stock Charts**: Multi-timeframe candlestick terminal with technical indicators, drawing tools, and chart-level alerts.
- **⭐ Custom Watchlists**: Organize stocks into watchlists with live prices, 1D change, sparklines, market cap, and 52-week performance bars.
- **🔔 Smart Price Alerts & Notifications**: Set `Once` or `Every time` target price alerts with live polling, email notifications, and an in-app notification center.
- **✨ Gemini AI Market Insights**: On-demand structured research (Summary & Sentiment, Bullish Signals, Bearish Headwinds, Risk Analysis, Market Movements, Key Takeaways) + **Email AI News Digest**.
- **💼 Virtual Paper Trading**: Place Market, Limit, and Stop-Loss orders with ₹50,000 virtual capital, concurrent SELL race protection, cash reservation, P&L tracking, and account reset.
- **📱 Fully Responsive + Light/Dark Mode**: Tailored mobile & desktop layouts across the landing page, auth screens, dashboard, watchlist, alerts, and paper trading.

---

## <a name="authentication--security">🔐 Authentication & Security</a>

- **Email & Password**, **Google OAuth**, and **GitHub OAuth** via BetterAuth (`app/api/auth/[...all]`)
- Server-side session guards (`app/(root)/layout.tsx`) and strict `userId` scoping across API routes & Server Actions
- Sliding-window `429 Too Many Requests` rate limiting on order placement, contact, support, and quote endpoints
- Binary file signature validation + 5 MB limit for profile avatar uploads

---

## <a name="quick-start">🤸 Quick Start</a>

### Prerequisites

- [Git](https://git-scm.com/)
- [Node.js 20+](https://nodejs.org/) & `npm`
- [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### 1. Clone the Repository

```bash
git clone https://github.com/CodeByAkib/EquityWars-AI-Powered-Stock-Market-Analytics-and-Paper-Trading-Platform.git
cd EquityWars-AI-Powered-Stock-Market-Analytics-and-Paper-Trading-Platform
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
# DATABASE
MONGODB_URI=

# BETTER AUTH
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000

# OAUTH (GOOGLE & GITHUB)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

# MARKET DATA (FINNHUB)
FINNHUB_API_KEY=
NEXT_PUBLIC_FINNHUB_API_KEY=

# GOOGLE GEMINI AI
GEMINI_API_KEY=

# EMAIL (NODEMAILER)
NODEMAILER_EMAIL=
NODEMAILER_PASSWORD=

# INNGEST (OPTIONAL FOR BACKGROUND JOBS)
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## <a name="testing">🧪 Testing & Verification</a>

```bash
# TypeScript check
npx tsc --noEmit

# Paper trading unit & MongoDB integration tests (10 tests)
npm run test:paper

# Production build
npm run build
```

---

## <a name="deployment">🚀 Deployment (Vercel)</a>

1. Push the repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/).
3. Add all `.env` variables in **Project Settings → Environment Variables**, setting `BETTER_AUTH_URL` to your live `https://...vercel.app` URL.
4. Update your **Google** (`/api/auth/callback/google`) and **GitHub** (`/api/auth/callback/github`) OAuth redirect URIs to use your live Vercel URL, and allow `0.0.0.0/0` in MongoDB Atlas Network Access.
