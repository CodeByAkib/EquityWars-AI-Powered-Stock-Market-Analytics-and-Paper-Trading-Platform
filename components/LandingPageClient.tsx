'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bell,
  Briefcase,
  CheckCircle2,
  Compass,
  Layers,
  Menu,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import ThemeToggle from '@/components/ThemeToggle';
import type { ThemePreference } from '@/lib/account-preferences';

const FEATURES = [
  {
    num: '01',
    icon: Compass,
    title: 'Explore Stocks',
    desc: 'Discover stocks, explore available market information and analyze historical price movements to understand stock performance.',
  },
  {
    num: '02',
    icon: Star,
    title: 'Smart Watchlist',
    desc: 'Keep your favorite stocks organized in one place. Monitor selected stocks and follow their price movements without searching repeatedly.',
  },
  {
    num: '03',
    icon: Newspaper,
    title: 'Market News',
    desc: 'Stay informed with relevant stock market news and financial updates. Explore market developments that may influence your watchlist and trading decisions.',
  },
  {
    num: '04',
    icon: Bell,
    title: 'Smart Price Alerts',
    desc: 'Stay updated on important stock price movements with alerts. Monitor selected stocks and get notified when your configured alert conditions are triggered.',
  },
  {
    num: '05',
    icon: Sparkles,
    title: 'AI Market Insights',
    desc: 'Understand market information with AI-powered insights. Explore AI-generated analysis and summaries for supported NSE and BSE equities.',
  },
  {
    num: '06',
    icon: TrendingUp,
    title: 'Paper Trading',
    desc: 'Practice buying and selling stocks using virtual INR funds. Explore trading strategies and supported order types without risking real money.',
  },
];

const STEPS = [
  {
    num: 'STEP 01',
    title: 'Create Your Account',
    desc: 'Sign up for EquityWars and get access to your personalized stock market dashboard and powerful market tools.',
  },
  {
    num: 'STEP 02',
    title: 'Explore & Analyze',
    desc: 'Discover stocks, build watchlists, follow market news, set price alerts and explore AI-powered market insights.',
  },
  {
    num: 'STEP 03',
    title: 'Practice & Track',
    desc: 'Practice trading with virtual INR funds, manage your orders and positions, and monitor your portfolio performance.',
  },
];

const PAPER_HIGHLIGHTS = [
  {
    num: '01',
    title: 'Virtual Portfolio Balance',
    desc: 'Start with virtual INR capital, monitor your available cash and track your total portfolio value as you practice trading.',
  },
  {
    num: '02',
    title: 'Portfolio Performance',
    desc: 'Monitor your total profit and loss, daily performance and portfolio equity curve to understand how your simulated trading portfolio changes over time.',
  },
  {
    num: '03',
    title: 'Positions Management',
    desc: 'View your open stock positions, track holdings and monitor your simulated portfolio exposure in one place.',
  },
  {
    num: '04',
    title: 'Orders & Trading History',
    desc: 'Manage your orders, review completed trades and explore your complete trading history and recent trading activity.',
  },
];

const BENEFITS = [
  {
    num: '01',
    icon: Layers,
    title: 'Everything in One Place',
    desc: 'Explore stocks, monitor watchlists, follow market news and manage trading activities from one platform.',
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'AI-Powered Market Exploration',
    desc: 'Use AI-powered insights to explore stock-related information and understand market developments.',
  },
  {
    num: '03',
    icon: Activity,
    title: 'Stay Connected to Market Movements',
    desc: 'Follow your selected stocks and configure alerts to monitor important price changes.',
  },
  {
    num: '04',
    icon: ShieldCheck,
    title: 'Practice Without Financial Risk',
    desc: 'Explore trading strategies through simulated transactions using virtual funds.',
  },
  {
    num: '05',
    icon: TrendingUp,
    title: 'Interactive Technical Charting',
    desc: 'Study NSE and BSE stock price movements using interactive charts, multiple timeframes, technical indicators and drawing tools.',
  },
  {
    num: '06',
    icon: Briefcase,
    title: 'Clear Portfolio & Order Tracking',
    desc: 'Monitor your holdings, open positions, order history and simulated profit and loss from a single organized view.',
  },
];

export default function LandingPageClient({
  isAuthenticated,
  initialThemePreference,
}: {
  isAuthenticated: boolean;
  initialThemePreference?: ThemePreference;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const paperHref = isAuthenticated ? '/paper-trading' : '/sign-up';
  const startHref = isAuthenticated ? '/dashboard' : '/sign-up';
  const insightsHref = isAuthenticated ? '/insights' : '/sign-up';
  const exploreHref = isAuthenticated ? '/explore' : '/sign-up';

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] overflow-x-clip scroll-smooth">
      {/* 1. NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--sidebar)]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[var(--muted-text)]">
            <a href="#home" onClick={(e) => scrollToSection(e, 'home')} className="hover:text-[var(--foreground)] transition-colors">Home</a>
            <a href="#features" onClick={(e) => scrollToSection(e, 'features')} className="hover:text-[var(--foreground)] transition-colors">Features</a>
            <a href="#ai-insights" onClick={(e) => scrollToSection(e, 'ai-insights')} className="hover:text-[var(--foreground)] transition-colors">AI Insights</a>
            <a href="#about" onClick={(e) => scrollToSection(e, 'about')} className="hover:text-[var(--foreground)] transition-colors">About Us</a>
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <ThemeToggle preferredTheme={initialThemePreference} />
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="group inline-flex items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 py-2 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
              >
                Dashboard <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="px-4 py-2 rounded-full text-sm font-semibold text-[var(--muted-text)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
                >
                  Login
                </Link>
                <Link
                  href="/sign-up"
                  className="group inline-flex items-center gap-1.5 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 py-2 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
                >
                  Create Account <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <ThemeToggle preferredTheme={initialThemePreference} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-indigo-500/40 transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 top-16 z-40" onClick={() => setMobileMenuOpen(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-4 top-2 w-64 rounded-2xl border border-[var(--border)] bg-[var(--card)]/95 backdrop-blur-xl p-3 space-y-2.5 text-sm shadow-2xl"
            >
              <div className="flex flex-col gap-1">
                <a
                  href="#home"
                  onClick={(e) => scrollToSection(e, 'home')}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[var(--foreground)] hover:bg-[var(--secondary-bg)] transition-colors"
                >
                  <span className="h-7 w-7 rounded-lg bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                    <TrendingUp className="h-3.5 w-3.5" />
                  </span>
                  <span>Home</span>
                </a>
                <a
                  href="#features"
                  onClick={(e) => scrollToSection(e, 'features')}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[var(--foreground)] hover:bg-[var(--secondary-bg)] transition-colors"
                >
                  <span className="h-7 w-7 rounded-lg bg-[#FF6B00]/15 text-[#FF6B00] flex items-center justify-center shrink-0">
                    <Layers className="h-3.5 w-3.5" />
                  </span>
                  <span>Features</span>
                </a>
                <a
                  href="#ai-insights"
                  onClick={(e) => scrollToSection(e, 'ai-insights')}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[var(--foreground)] hover:bg-[var(--secondary-bg)] transition-colors"
                >
                  <span className="h-7 w-7 rounded-lg bg-violet-500/15 text-violet-500 flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <span>AI Insights</span>
                </a>
                <a
                  href="#about"
                  onClick={(e) => scrollToSection(e, 'about')}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[var(--foreground)] hover:bg-[var(--secondary-bg)] transition-colors"
                >
                  <span className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <Compass className="h-3.5 w-3.5" />
                  </span>
                  <span>About Us</span>
                </a>
              </div>
              <div className="pt-2.5 border-t border-[var(--border)]">
                {isAuthenticated ? (
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-[#FF2442] hover:bg-[#E01E3A] text-center font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                  >
                    Go to Dashboard <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/sign-in"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)] text-center text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--accent)] transition-colors duration-150"
                    >
                      Login
                    </Link>
                    <Link
                      href="/sign-up"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2 rounded-xl bg-[#FF2442] hover:bg-[#E01E3A] text-center text-xs font-semibold text-white inline-flex items-center justify-center gap-1 transition-colors duration-150 shadow-sm"
                    >
                      Sign Up <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 2. HERO SECTION */}
      <section
        id="home"
        className="scroll-mt-16 relative py-10 sm:py-14 px-4 sm:px-6 lg:px-8 border-b border-[var(--border)] bg-[linear-gradient(to_right,#cbd5e140_1px,transparent_1px),linear-gradient(to_bottom,#cbd5e140_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#26334D24_1px,transparent_1px),linear-gradient(to_bottom,#26334D24_1px,transparent_1px)] bg-[size:48px_48px]"
      >
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
            <div className="flex justify-center lg:justify-start">
              <div className="inline-flex max-w-full items-center gap-1.5 sm:gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 sm:px-3.5 py-1 text-[9px] sm:text-[11px] font-semibold uppercase tracking-normal sm:tracking-wider text-rose-600 dark:text-rose-300 whitespace-nowrap">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                AI POWERED STOCK MARKET ANALYTICS AND PAPER TRADING
              </div>
            </div>

            <h1 className="text-[26px] sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-snug sm:leading-[1.12] text-[var(--foreground)]">
              Explore the Market.
              <span className="block text-[#FF6B00]">Understand the Trends.</span>
              <span className="block text-[#FF6B00]">Trade Smarter.</span>
            </h1>

            <p className="text-sm sm:text-base text-[var(--muted-text)] leading-relaxed">
              Discover stocks, track market movements, stay updated with financial news and get AI-powered market insights. Practice your trading strategies with virtual funds — all from one powerful platform.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3.5 pt-1">
              <Link
                href={startHref}
                className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 py-2.5 text-xs sm:px-7 sm:py-3.5 sm:text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Get Started for Free'}
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[#FF2442]/50 hover:bg-[var(--secondary-bg)] px-5 py-2.5 text-xs sm:px-7 sm:py-3.5 sm:text-sm font-semibold text-[var(--foreground)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                Explore Features
              </a>
            </div>

            <div className="flex flex-wrap justify-center lg:justify-start lg:flex-nowrap items-center gap-x-3 gap-y-1.5 sm:gap-x-4 text-[11px] sm:text-[13px] font-medium text-[var(--muted-text)] pt-2">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FF6B00] shrink-0" /> Stock Market Focus
              </span>
              <span className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FF6B00] shrink-0" /> AI-Powered Market Insights
              </span>
              <span className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FF6B00] shrink-0" /> Risk-Free Paper Trading
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border)] dark:border-indigo-500/30 bg-[var(--card)] p-2.5 shadow-xl dark:shadow-[0_0_50px_-12px_rgba(99,102,241,0.35)] overflow-hidden">
              <img
                src="/images/hero-dashboard-light.png"
                alt="EquityWars Market Overview Dashboard Preview"
                className="w-full h-auto rounded-xl object-cover dark:hidden"
              />
              <img
                src="/images/hero-dashboard-dark.png"
                alt="EquityWars Market Overview Dashboard Preview"
                className="w-full h-auto rounded-xl object-cover hidden dark:block"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURES SECTION */}
      <section id="features" className="scroll-mt-16 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 bg-slate-100/70 dark:bg-[#10172A]/40">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block rounded-full border border-orange-500/35 bg-orange-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FF6B00]">
              POWERFUL FEATURES. ONE PLATFORM.
            </span>
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug">
              Everything You Need to{' '}
              <span className="block sm:inline text-[#FF6B00]">Stay Ahead of the Market.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-text)]">
              From exploring stocks to understanding market trends, EquityWars brings powerful market tools and trading features together in one workspace.
            </p>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 scrollbar-hide sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:pb-0 sm:overflow-visible">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="min-w-[250px] w-[76vw] max-w-[285px] shrink-0 snap-start sm:min-w-0 sm:w-auto sm:max-w-none rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 sm:space-y-3 shadow-xs dark:shadow-none transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/50"
              >
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">{title}</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--muted-text)] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. AI MARKET INSIGHTS SECTION */}
      <section id="ai-insights" className="scroll-mt-16 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)]">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex justify-center lg:justify-start">
              <span className="inline-block rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                INTELLIGENCE MEETS MARKET ANALYSIS
              </span>
            </div>
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug text-center lg:text-left">
              Make Better Sense of{' '}
              <span className="block sm:inline text-[#FF6B00]">Market Information with AI.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-text)] leading-relaxed text-center lg:text-left">
              Understanding the stock market involves more than just watching prices. EquityWars brings AI-powered insights into your workflow to help you explore stock-related information and understand market developments.
            </p>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 scrollbar-hide sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:pb-0 text-xs font-semibold text-[var(--foreground)]">
              {[
                'Sentiment & Risk Analysis',
                'Bullish & Bearish Signals',
                'Important Market Movements',
                'Key Takeaways Summary',
              ].map((item) => (
                <div
                  key={item}
                  className="shrink-0 snap-start whitespace-nowrap sm:whitespace-normal rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 flex items-center gap-2 shadow-xs dark:shadow-none"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#FF6B00] shrink-0" />
                  {item}
                </div>
              ))}
            </div>
            <div className="flex justify-center lg:justify-start">
              <Link
                href={insightsHref}
                className="group inline-flex items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
              >
                Explore AI Insights <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[var(--border)] dark:border-indigo-500/30 bg-[var(--card)] p-2.5 shadow-lg dark:shadow-[0_0_40px_-12px_rgba(99,102,241,0.35)] overflow-hidden transition-all duration-200 hover:-translate-y-1">
            <img
              src="/images/ai-insights-light.png"
              alt="EquityWars Gemini AI Market Insights Preview"
              className="w-full h-auto rounded-xl object-cover dark:hidden"
            />
            <img
              src="/images/ai-insights-dark.png"
              alt="EquityWars Gemini AI Market Insights Preview"
              className="w-full h-auto rounded-xl object-cover hidden dark:block"
            />
          </div>
        </div>
      </section>

      {/* 6. PAPER TRADING SECTION */}
      <section id="paper-trading" className="scroll-mt-16 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)]">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="flex justify-center lg:justify-start">
                <span className="inline-block rounded-full border border-orange-500/35 bg-orange-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FF6B00]">
                  PRACTICE TRADING. TRACK YOUR PERFORMANCE.
                </span>
              </div>
              <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug text-center lg:text-left">
                Practice Trading.{' '}
                <span className="block text-[#FF6B00]">Track Every Move. Understand Your Performance.</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--muted-text)] leading-relaxed text-center lg:text-left">
                Experience stock market trading with virtual INR funds. Practice buying and selling stocks, manage your positions and orders, monitor your portfolio performance and analyze your trading activity — all without risking real money.
              </p>
              <div className="flex flex-col gap-3">
                <div className="flex justify-center lg:justify-start">
                  <Link
                    href={paperHref}
                    className="group inline-flex items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
                  >
                    Start Paper Trading <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </div>
                <div className="flex flex-nowrap justify-center lg:justify-start items-center gap-x-2.5 sm:gap-x-5 text-[10px] sm:text-xs text-[var(--muted-text)] whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 sm:gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B00] shrink-0" /> Virtual INR funds
                  </span>
                  <span className="inline-flex items-center gap-1 sm:gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B00] shrink-0" /> Simulated trading
                  </span>
                  <span className="inline-flex items-center gap-1 sm:gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B00] shrink-0" /> No real money required
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[var(--border)] dark:border-indigo-500/30 bg-[var(--card)] p-2.5 shadow-lg dark:shadow-[0_0_40px_-12px_rgba(99,102,241,0.35)] overflow-hidden transition-all duration-200 hover:-translate-y-1">
              <img
                src="/images/paper-trading-light.png"
                alt="EquityWars Paper Trading Dashboard Preview"
                className="w-full h-auto rounded-xl object-cover dark:hidden"
              />
              <img
                src="/images/paper-trading-dark.png"
                alt="EquityWars Paper Trading Dashboard Preview"
                className="w-full h-auto rounded-xl object-cover hidden dark:block"
              />
            </div>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 scrollbar-hide sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 sm:pb-0 sm:overflow-visible">
            {PAPER_HIGHLIGHTS.map((card) => (
              <div key={card.title} className="min-w-[250px] w-[76vw] max-w-[285px] shrink-0 snap-start sm:min-w-0 sm:w-auto sm:max-w-none rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 sm:space-y-2.5 shadow-xs dark:shadow-none">
                <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)] leading-snug">{card.title}</h3>
                <p className="text-xs sm:text-sm text-[var(--muted-text)] leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-16 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)] bg-slate-100/70 dark:bg-[#10172A]/40">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
              GET STARTED WITH EQUITYWARS
            </span>
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug">
              Your Market Journey <span className="text-[#FF6B00]">Starts Here.</span>
            </h2>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 scrollbar-hide md:grid md:grid-cols-3 md:gap-6 md:pb-0 md:overflow-visible">
            {STEPS.map((step) => (
              <div key={step.title} className="min-w-[260px] w-[78vw] max-w-[300px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 md:p-6 space-y-2 md:space-y-2.5 shadow-xs dark:shadow-none">
                <h3 className="text-base md:text-lg font-bold text-[var(--foreground)]">{step.title}</h3>
                <p className="text-xs md:text-sm text-[var(--muted-text)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. WHY EQUITYWARS? */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)]">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug">
              More Than Stock Tracking.{' '}
              <span className="block sm:inline text-[#FF6B00]">A Complete Market Workspace.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-text)]">
              EquityWars brings essential market exploration, analysis and trading practice tools together to create a more organized stock market experience.
            </p>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 scrollbar-hide sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:pb-0 sm:overflow-visible">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="min-w-[250px] w-[76vw] max-w-[285px] shrink-0 snap-start sm:min-w-0 sm:w-auto sm:max-w-none rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 sm:space-y-3 shadow-xs dark:shadow-none transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/50">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">{title}</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--muted-text)] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. ABOUT EQUITYWARS */}
      <section id="about" className="scroll-mt-16 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)] bg-slate-100/70 dark:bg-[#10172A]/40">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-5 lg:pt-1">
            <div className="flex justify-center lg:justify-start">
              <span className="inline-block rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                ABOUT OUR PLATFORM
              </span>
            </div>
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug text-center lg:text-left">
              <span className="block lg:whitespace-nowrap lg:text-[1.68rem] xl:text-[2.05rem]">
                Bringing Market Exploration, Intelligence and
              </span>
              <span className="block lg:whitespace-nowrap lg:text-[1.68rem] xl:text-[2.05rem] mt-1 bg-gradient-to-r from-[#FF6B00] to-[#FF2442] bg-clip-text text-transparent">
                Trading Practice Together.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-text)] leading-relaxed text-center lg:text-left">
              EquityWars is a stock market analytics and paper trading platform built to unify equity discovery, technical analysis, market news, and simulated trading inside one structured workspace.
            </p>
            <p className="text-sm sm:text-base text-[var(--muted-text)] leading-relaxed text-center lg:text-left">
              Whether you are exploring stocks, following market movements, or practicing strategies with virtual INR funds, everything stays organized without risking real capital.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3.5 gap-y-1.5 sm:gap-x-5 pt-1 text-[11px] sm:text-xs text-[var(--foreground)]">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                Explore Stocks
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                Analyze Market Movements
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                Practice with Virtual Funds
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <Link
                href={startHref}
                className="group inline-flex items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-6 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
              >
                <span>{isAuthenticated ? 'Open Workspace' : 'Start Exploring Free'}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[#FF2442]/50 hover:bg-[var(--secondary-bg)] px-6 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                Contact Support
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] dark:bg-[#0B1020]/70 p-6 space-y-5 shadow-md dark:shadow-none">
            <div className="space-y-1">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF6B00]">
                Inside EquityWars
              </span>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Built for Complete Market Clarity
              </h3>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 scrollbar-hide sm:grid sm:grid-cols-2 sm:gap-3 sm:pb-0 sm:overflow-visible lg:flex lg:flex-col lg:gap-4">
              {[
                {
                  icon: Compass,
                  title: 'Stocks Explore & Charts',
                  desc: 'Follow NIFTY 50, SENSEX, and equities with multi-timeframe candlestick charts and technical indicators.',
                },
                {
                  icon: Sparkles,
                  title: 'AI Research',
                  desc: 'Review structured sentiment analysis, bullish and bearish signals, risk context, and AI news digests.',
                },
                {
                  icon: Wallet,
                  title: 'Virtual Paper Trading',
                  desc: 'Practice Market, Limit, and Stop-Loss orders while tracking open positions, order history, and equity curves.',
                },
                {
                  icon: Bell,
                  title: 'Watchlists, Alerts & Support',
                  desc: 'Organize custom watchlists, set target price notifications, share invites, and reach support anytime.',
                },
              ].map(({ icon: ItemIcon, title, desc }) => (
                <div
                  key={title}
                  className="min-w-[235px] w-[72vw] max-w-[270px] shrink-0 snap-start sm:min-w-0 sm:w-auto sm:max-w-none flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 dark:bg-[#151E32]/70 p-3.5"
                >
                  <div className="h-9 w-9 rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <ItemIcon className="h-4 w-4" />
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-semibold text-[var(--foreground)]">{title}</h4>
                    <p className="text-xs text-[var(--muted-text)] leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center gap-2 text-[11px] text-[var(--muted-text)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span>Educational analytics &amp; simulated paper trading — no real-money financial advice.</span>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FINAL CTA SECTION */}
      <section className="py-12 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl rounded-3xl border border-indigo-500/20 dark:border-indigo-500/30 bg-gradient-to-br from-indigo-50 via-white to-orange-50/70 dark:from-[#6C63FF]/20 dark:via-[#151E32] dark:to-orange-500/10 p-6 sm:p-12 text-center space-y-6 shadow-lg dark:shadow-none transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/50">
          <span className="inline-block rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
            START WITH EQUITYWARS
          </span>

          <div className="space-y-3">
            <h2 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug">
              Your Market Journey Deserves a <span className="text-[#FF6B00]">Smarter Start.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-text)] max-w-2xl mx-auto leading-relaxed">
              Explore NSE &amp; BSE stocks, study interactive charts with technical indicators, stay updated with market news and Gemini AI insights, configure price alerts, and practice trading strategies with virtual INR funds — all in one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={startHref}
              className="group inline-flex items-center gap-1.5 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0"
            >
              <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Your Free Account'}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            {!isAuthenticated && (
              <Link
                href="/sign-in"
                className="rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[#FF2442]/50 hover:bg-[var(--secondary-bg)] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--foreground)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                Already a Member? Login
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-x-5 text-[11px] sm:text-xs text-[var(--muted-text)]">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              Free account setup
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              24×7 markets &amp; support
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              No real money required for paper trading
            </span>
          </div>
        </div>
      </section>

      {/* 12. FOOTER */}
      <footer className="border-t border-[var(--border)] bg-[var(--sidebar)] dark:bg-[#070A14] py-12 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-4 space-y-4">
              <BrandLogo />
              <p className="text-sm text-[var(--muted-text)] leading-relaxed max-w-[280px]">
                Explore stocks, understand market movements and practice trading with virtual funds — all from one platform.
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
              <div className="space-y-4">
                <h3 className="font-semibold text-[var(--foreground)] uppercase tracking-[0.12em] text-[11px]">Platform</h3>
                <ul className="space-y-2.5 text-[var(--muted-text)]">
                  <li><Link href={isAuthenticated ? '/dashboard' : '/sign-up'} className="hover:text-[var(--foreground)] transition-colors">Dashboard</Link></li>
                  <li><Link href={exploreHref} className="hover:text-[var(--foreground)] transition-colors">Explore Stocks</Link></li>
                  <li><Link href={isAuthenticated ? '/watchlist' : '/sign-up'} className="hover:text-[var(--foreground)] transition-colors">Watchlist</Link></li>
                  <li><Link href={isAuthenticated ? '/news' : '/sign-up'} className="hover:text-[var(--foreground)] transition-colors">Market News</Link></li>
                  <li><Link href={isAuthenticated ? '/alerts' : '/sign-up'} className="hover:text-[var(--foreground)] transition-colors">Alerts</Link></li>
                  <li><Link href={insightsHref} className="hover:text-[var(--foreground)] transition-colors">AI Insights</Link></li>
                  <li><Link href={isAuthenticated ? '/portfolio' : '/sign-up'} className="hover:text-[var(--foreground)] transition-colors">Portfolio</Link></li>
                  <li><Link href={paperHref} className="hover:text-[var(--foreground)] transition-colors">Paper Trading</Link></li>
                </ul>
              </div>

              <div className="space-y-8 sm:contents">
                <div className="space-y-4">
                  <h3 className="font-semibold text-[var(--foreground)] uppercase tracking-[0.12em] text-[11px]">Account</h3>
                  <ul className="space-y-3 text-[var(--muted-text)]">
                    <li><Link href="/sign-up" className="hover:text-[var(--foreground)] transition-colors">Create Account</Link></li>
                    <li><Link href="/sign-in" className="hover:text-[var(--foreground)] transition-colors">Login</Link></li>
                    <li><Link href={isAuthenticated ? '/profile' : '/sign-in'} className="hover:text-[var(--foreground)] transition-colors">Profile</Link></li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-[var(--foreground)] uppercase tracking-[0.12em] text-[11px]">Support</h3>
                  <ul className="space-y-3 text-[var(--muted-text)]">
                    <li><Link href="/contact" className="hover:text-[var(--foreground)] transition-colors">Contact Us</Link></li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-8 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--muted-text)]">
              <p>© 2026 EquityWars. All rights reserved.</p>
              <p className="text-[#EA580C] dark:text-[#FF6B00]/90 font-medium">
                EquityWars — Stock Market Intelligence &amp; Paper Trading Platform.
              </p>
            </div>
            <p className="text-[11px] text-[var(--muted-text)] leading-relaxed">
              EquityWars is a stock market analytics and paper trading platform. Paper trading involves virtual funds and does not represent actual investment returns. Market data and AI-generated insights may have limitations and should not be treated as guaranteed or personalized investment advice. All real-money investment decisions involve financial risk.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
