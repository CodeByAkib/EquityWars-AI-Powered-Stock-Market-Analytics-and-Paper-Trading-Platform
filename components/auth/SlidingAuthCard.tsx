'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  CandlestickChart,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { authClient } from '@/lib/better-auth/auth-client';
import { signInWithEmail, signUpWithEmail } from '@/lib/actions/auth.actions';
import {
  INVESTMENT_GOALS,
  PREFERRED_INDUSTRIES,
  RISK_TOLERANCE_OPTIONS,
} from '@/lib/constants';

interface SlidingAuthCardProps {
  initialMode: 'login' | 'register';
  socialEnabled?: {
    google: boolean;
    github: boolean;
  };
}

type RegisterWithConfirmForm = SignUpFormData & {
  confirmPassword: string;
  acceptTerms: boolean;
};

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.3-2.04 3.01l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.42-.19-2.09H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.71-4.2H2.88v2.64A10 10 0 0 0 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.29 13.75A6 6 0 0 1 5.97 12c0-.61.11-1.2.32-1.75V7.61H2.88A10 10 0 0 0 2 12c0 1.61.39 3.13 1.08 4.39l3.21-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.74 2 12 2A10 10 0 0 0 2.88 7.61l3.41 2.64c.81-2.41 3.06-4.2 5.71-4.2z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function FinTechBackdropIllustration() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Subtle Architectural Coordinate Grid */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94A3B8 1px, transparent 1px), linear-gradient(to bottom, #94A3B8 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Abstract Stock Chart Splines & Stylised Candlesticks */}
      <svg
        viewBox="0 0 500 320"
        className="absolute bottom-0 left-0 w-full h-[58%] opacity-35"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="eq-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="eq-line-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>

        {/* Subtle Stylized Candlesticks (Ice Blue & Indigo palette) */}
        {[
          { x: 34, y: 215, h: 42, wy1: 202, wy2: 268, accent: '#38BDF8' },
          { x: 64, y: 200, h: 36, wy1: 188, wy2: 248, accent: '#6366F1' },
          { x: 94, y: 185, h: 52, wy1: 170, wy2: 250, accent: '#38BDF8' },
          { x: 124, y: 192, h: 30, wy1: 178, wy2: 235, accent: '#6366F1' },
          { x: 154, y: 162, h: 48, wy1: 148, wy2: 222, accent: '#38BDF8' },
          { x: 184, y: 150, h: 38, wy1: 138, wy2: 202, accent: '#38BDF8' },
          { x: 214, y: 165, h: 44, wy1: 152, wy2: 224, accent: '#6366F1' },
          { x: 244, y: 140, h: 54, wy1: 125, wy2: 210, accent: '#38BDF8' },
          { x: 274, y: 128, h: 40, wy1: 112, wy2: 182, accent: '#38BDF8' },
          { x: 304, y: 138, h: 34, wy1: 126, wy2: 186, accent: '#6366F1' },
          { x: 334, y: 108, h: 48, wy1: 94, wy2: 170, accent: '#38BDF8' },
          { x: 364, y: 98, h: 42, wy1: 82, wy2: 152, accent: '#38BDF8' },
          { x: 394, y: 112, h: 36, wy1: 96, wy2: 162, accent: '#6366F1' },
          { x: 424, y: 84, h: 52, wy1: 68, wy2: 148, accent: '#38BDF8' },
          { x: 454, y: 74, h: 44, wy1: 58, wy2: 132, accent: '#38BDF8' },
        ].map((c, idx) => (
          <g key={idx} opacity="0.42">
            <line
              x1={c.x + 5}
              y1={c.wy1}
              x2={c.x + 5}
              y2={c.wy2}
              stroke={c.accent}
              strokeWidth="1.5"
            />
            <rect
              x={c.x}
              y={c.y}
              width="10"
              height={c.h}
              rx="2"
              fill={c.accent}
              fillOpacity="0.45"
            />
          </g>
        ))}

        <path
          d="M0,255 Q70,225 130,210 T250,160 T370,118 T500,62 L500,320 L0,320 Z"
          fill="url(#eq-area-grad)"
        />
        <path
          d="M0,255 Q70,225 130,210 T250,160 T370,118 T500,62"
          fill="none"
          stroke="url(#eq-line-grad)"
          strokeWidth="2.4"
        />
      </svg>
    </div>
  );
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: 'Enter password', color: '#334155' };
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s += 1;
  if (/\d/.test(pw)) s += 1;
  if (/[^A-Za-z0-9]/.test(pw)) s += 1;

  if (s <= 1) return { score: 1, label: 'Weak', color: '#64748B' };
  if (s === 2) return { score: 2, label: 'Fair', color: '#818CF8' };
  if (s === 3) return { score: 3, label: 'Good', color: '#6366F1' };
  return { score: 4, label: 'Strong', color: '#38BDF8' };
}

export default function SlidingAuthCard({
  initialMode,
  socialEnabled = { google: false, github: false },
}: SlidingAuthCardProps) {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [socialPending, setSocialPending] = useState<'google' | 'github' | null>(null);

  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const loginForm = useForm<SignInFormData>({
    defaultValues: { email: '', password: '', rememberMe: true },
    mode: 'onBlur',
  });

  const registerForm = useForm<RegisterWithConfirmForm>({
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      country: 'IN',
      investmentGoals: 'Growth',
      riskTolerance: 'Medium',
      preferredIndustry: 'Technology',
      acceptTerms: true,
    },
    mode: 'onBlur',
  });

  // Restore remembered email cleanly if previously saved
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('equitywars.rememberedEmail');
      if (saved) loginForm.setValue('email', saved);
    } catch {
      // Ignore storage access errors
    }
  }, [loginForm]);

  const watchedRegPassword = registerForm.watch('password');
  const pwStrength = useMemo(() => getPasswordStrength(watchedRegPassword), [watchedRegPassword]);

  const switchMode = () => {
    const next = !isLogin;
    setIsLogin(next);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', next ? '/sign-in' : '/sign-up');
    }
  };

  const handleSocialAuth = async (provider: 'google' | 'github') => {
    if (!socialEnabled[provider]) {
      const envHint =
        provider === 'google'
          ? 'GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET'
          : 'GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET';
      const label = provider === 'google' ? 'Google' : 'GitHub';
      toast.info(`${label} OAuth not configured yet`, {
        description: `Add ${envHint} in .env to enable 1-click OAuth, or use your email below.`,
      });
      return;
    }

    try {
      setSocialPending(provider);
      await authClient.signIn.social({
        provider,
        callbackURL: '/dashboard',
      });
    } catch (e) {
      toast.error('Authentication failed', {
        description: e instanceof Error ? e.message : 'Unable to start OAuth sign-in.',
      });
      setSocialPending(null);
    }
  };

  const onLoginSubmit = async (data: SignInFormData) => {
    try {
      try {
        if (data.rememberMe) {
          window.localStorage.setItem('equitywars.rememberedEmail', data.email.trim());
        } else {
          window.localStorage.removeItem('equitywars.rememberedEmail');
        }
      } catch {
        // Ignore storage errors
      }

      const result = await signInWithEmail({
        email: data.email.trim(),
        password: data.password,
        rememberMe: data.rememberMe ?? true,
      });

      if (result.success) {
        toast.success('Welcome back to EquityWars');
        router.push('/dashboard');
        router.refresh();
      } else {
        toast.error('Sign in failed', {
          description: result.error || 'Invalid email or password.',
        });
      }
    } catch (e) {
      toast.error('Sign in failed', {
        description: e instanceof Error ? e.message : 'Failed to sign in.',
      });
    }
  };

  const onRegisterSubmit = async (data: RegisterWithConfirmForm) => {
    if (!data.acceptTerms) {
      toast.error('Please accept the Terms and Privacy Policy to continue.');
      return;
    }

    try {
      const result = await signUpWithEmail({
        fullName: data.fullName.trim(),
        email: data.email.trim(),
        password: data.password,
        country: data.country,
        investmentGoals: data.investmentGoals,
        riskTolerance: data.riskTolerance,
        preferredIndustry: data.preferredIndustry,
      });

      if (result.success) {
        toast.success('Account created! Welcome to EquityWars.');
        router.push('/dashboard');
        router.refresh();
      } else {
        toast.error('Registration failed', {
          description: result.error || 'Failed to create an account.',
        });
      }
    } catch (e) {
      toast.error('Registration failed', {
        description: e instanceof Error ? e.message : 'Failed to create an account.',
      });
    }
  };

  const loginHighlights = [
    { icon: Globe2, title: 'Market Intelligence', desc: 'NSE & BSE market breadth' },
    { icon: BarChart3, title: 'Stock Analytics', desc: 'Technicals & fundamentals' },
    { icon: Bell, title: 'Smart Alerts', desc: 'Instant threshold triggers' },
    { icon: Sparkles, title: 'AI Insights', desc: 'Data-backed summaries' },
  ];

  const signupHighlights = [
    { icon: Globe2, title: 'Stock Markets', desc: 'NSE & BSE equities' },
    { icon: CandlestickChart, title: 'Advanced Stock Analytics', desc: 'Interactive charts & heatmaps' },
    { icon: Bell, title: 'Intelligent Market Alerts', desc: 'Real-time price monitoring' },
    { icon: Activity, title: 'Market Watchlists', desc: 'Multi-exchange tracking' },
  ];

  return (
    <div className={`sliding-auth-card ${isLogin ? 'login' : ''}`}>
      {/* Sliding FinTech Panel Background */}
      <div className="card-bg">
        <FinTechBackdropIllustration />
      </div>

      {/* Mobile Compact Header Toggle (< 768px) */}
      <div className="md:hidden px-5 py-4 bg-slate-100 dark:bg-[#111C30] border-b border-[var(--border)] flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-sky-600 dark:text-[#38BDF8] uppercase tracking-wider">
            {isLogin ? 'EquityWars Terminal' : 'New Account'}
          </p>
          <p className="text-[11px] text-[var(--muted-text)]">
            {isLogin ? 'New to EquityWars?' : 'Already registered?'}
          </p>
        </div>
        <button
          type="button"
          onClick={switchMode}
          className="px-4 py-2 rounded-full text-xs font-semibold bg-[#FF2442] hover:bg-[#E01E3A] text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] cursor-pointer"
        >
          {isLogin ? 'Create Account' : 'Login'}
        </button>
      </div>

      {/* LEFT SIDE HERO PANEL (Visible when Signup is active) */}
      <div className="hero register">
        <FinTechBackdropIllustration />
        <div className="relative z-10 flex flex-col items-start text-left max-w-[430px] space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#38BDF8]/10 text-sky-600 dark:text-[#38BDF8] border border-[#38BDF8]/25">
            <ShieldCheck className="h-4 w-4" />
            Institutional Grade Analytics
          </span>

          <div className="space-y-3">
            <h2 className="text-3xl lg:text-[34px] font-bold tracking-tight leading-tight text-[var(--foreground)]">
              Your Market Journey Starts Here
            </h2>
            <p className="text-[15px] text-[var(--muted-text)] leading-relaxed">
              Build your investment knowledge, explore global markets, and stay informed across
              leading exchanges.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full pt-1">
            {signupHighlights.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="p-3.5 rounded-xl bg-white/85 dark:bg-[#172338]/75 backdrop-blur-md border border-slate-200 dark:border-[#334155]/80"
              >
                <Icon className="h-5 w-5 text-sky-600 dark:text-[#38BDF8] mb-2" />
                <p className="text-sm font-semibold text-[var(--foreground)]">{title}</p>
                <p className="text-xs text-[var(--muted-text)] mt-1">{desc}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={switchMode}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-[#FF2442] hover:bg-[#E01E3A] text-white hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] transition-all duration-200 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-white" />
            <span>Back to Login</span>
          </button>
        </div>
      </div>

      {/* RIGHT SIDE SIGNUP FORM (Visible when Signup is active) */}
      <div className="form register">
        <form
          onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
          className="w-full max-w-[430px] mx-auto space-y-3.5"
        >
          <div className="hidden lg:block mb-1">
            <BrandLogo />
          </div>

          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[var(--foreground)] tracking-tight">
              Create Your Account
            </h1>
            <p className="text-sm text-[var(--muted-text)] mt-1">
              Join EquityWars and explore smarter stock market analytics.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={socialPending !== null}
              onClick={() => handleSocialAuth('google')}
              className="fintech-oauth-btn"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              disabled={socialPending !== null}
              onClick={() => handleSocialAuth('github')}
              className="fintech-oauth-btn"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--muted-text)]">
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#334155]" />
            <span>Or register with email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#334155]" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-[var(--muted-text)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="John Doe"
                  className="fintech-auth-input !h-11 !text-sm"
                  {...registerForm.register('fullName', {
                    required: 'Full name is required',
                    minLength: { value: 2, message: 'At least 2 characters' },
                  })}
                />
                {registerForm.formState.errors.fullName && (
                  <p className="text-xs text-rose-400 mt-0.5">
                    {registerForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-medium text-[var(--muted-text)] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  className="fintech-auth-input !h-11 !text-sm"
                  {...registerForm.register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Valid email required',
                    },
                  })}
                />
                {registerForm.formState.errors.email && (
                  <p className="text-xs text-rose-400 mt-0.5">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-[var(--muted-text)] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showRegPw ? 'text' : 'password'}
                    placeholder="Min 8 chars"
                    className="fintech-auth-input !h-11 pr-9 !text-sm"
                    {...registerForm.register('password', {
                      required: 'Password required',
                      minLength: { value: 8, message: 'Min 8 characters' },
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPw((v) => !v)}
                    aria-label={showRegPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-3 text-[var(--muted-text)] hover:text-[var(--foreground)]"
                  >
                    {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {registerForm.formState.errors.password && (
                  <p className="text-xs text-rose-400 mt-0.5">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-medium text-[var(--muted-text)] mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? 'text' : 'password'}
                    placeholder="Re-enter password"
                    className="fintech-auth-input !h-11 pr-9 !text-sm"
                    {...registerForm.register('confirmPassword', {
                      required: 'Confirm password',
                      validate: (val) => val === watchedRegPassword || 'Passwords do not match',
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-3 text-[var(--muted-text)] hover:text-[var(--foreground)]"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {registerForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-rose-400 mt-0.5">
                    {registerForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            {/* Password Strength Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--muted-text)]">Password strength</span>
                <span style={{ color: pwStrength.color }} className="font-semibold">
                  {pwStrength.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 h-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className="rounded-full transition-colors duration-200"
                    style={{
                      backgroundColor: pwStrength.score >= step ? pwStrength.color : '#1E293B',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Preserved EquityWars Investor Profile Preferences */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <div>
                <label className="block text-xs font-medium text-[var(--muted-text)] mb-1">
                  Market Region
                </label>
                <select className="fintech-auth-select" {...registerForm.register('country')}>
                  <option value="IN">India (NSE / BSE)</option>
                  <option value="GB">United Kingdom (UK)</option>
                  <option value="SG">Singapore (SG)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--muted-text)] mb-1">
                  Investment Goal
                </label>
                <select
                  className="fintech-auth-select"
                  {...registerForm.register('investmentGoals')}
                >
                  {INVESTMENT_GOALS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--muted-text)] mb-1">
                  Risk Profile
                </label>
                <select className="fintech-auth-select" {...registerForm.register('riskTolerance')}>
                  {RISK_TOLERANCE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label} Risk
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--muted-text)] mb-1">
                  Preferred Sector
                </label>
                <select
                  className="fintech-auth-select"
                  {...registerForm.register('preferredIndustry')}
                >
                  {PREFERRED_INDUSTRIES.map((i) => (
                    <option key={i.value} value={i.value}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2 pt-1 cursor-pointer text-xs text-[var(--muted-text)]">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-[var(--border)] bg-[var(--secondary-bg)] accent-[#38BDF8]"
                {...registerForm.register('acceptTerms', {
                  required: 'Please accept Terms & Privacy Policy',
                })}
              />
              <span>
                I agree to the{' '}
                <span className="text-[#38BDF8] font-medium">Terms of Service</span> and{' '}
                <span className="text-[#38BDF8] font-medium">Privacy Policy</span>.
              </span>
            </label>
            {registerForm.formState.errors.acceptTerms && (
              <p className="text-xs text-rose-400">
                {registerForm.formState.errors.acceptTerms.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={registerForm.formState.isSubmitting}
            className="fintech-auth-cta flex items-center justify-center gap-2"
          >
            {registerForm.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </button>
        </form>
      </div>

      {/* RIGHT SIDE HERO PANEL (Visible when Login is active) */}
      <div className="hero login">
        <FinTechBackdropIllustration />
        <div className="relative z-10 flex flex-col items-start text-left max-w-[430px] space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#38BDF8]/10 text-sky-600 dark:text-[#38BDF8] border border-[#38BDF8]/25">
            <Sparkles className="h-4 w-4" />
            EquityWars Intelligence Platform
          </span>

          <div className="space-y-3">
            <h2 className="text-3xl lg:text-[34px] font-bold tracking-tight leading-tight text-[var(--foreground)]">
              Stay Ahead of the Market
            </h2>
            <p className="text-[15px] text-[var(--muted-text)] leading-relaxed">
              Track stocks, analyze NSE/BSE market trends, manage smart alerts, and
              discover powerful market insights.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full pt-1">
            {loginHighlights.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="p-3.5 rounded-xl bg-white/85 dark:bg-[#172338]/75 backdrop-blur-md border border-slate-200 dark:border-[#334155]/80"
              >
                <Icon className="h-5 w-5 text-sky-600 dark:text-[#38BDF8] mb-2" />
                <p className="text-sm font-semibold text-[var(--foreground)]">{title}</p>
                <p className="text-xs text-[var(--muted-text)] mt-1">{desc}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={switchMode}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-[#FF2442] hover:bg-[#E01E3A] text-white hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] transition-all duration-200 cursor-pointer"
          >
            <span>Create Account</span>
            <ArrowRight className="h-4 w-4 text-white" />
          </button>
        </div>
      </div>

      {/* LEFT SIDE LOGIN FORM (Visible when Login is active) */}
      <div className="form login">
        <form
          onSubmit={loginForm.handleSubmit(onLoginSubmit)}
          className="w-full max-w-[400px] mx-auto space-y-4"
        >
          <div className="hidden lg:block mb-1">
            <BrandLogo />
          </div>

          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[var(--foreground)] tracking-tight">
              Welcome Back to EquityWars
            </h1>
            <p className="text-sm text-[var(--muted-text)] mt-1.5 leading-relaxed">
              Track stocks, analyze market trends, manage smart alerts, and discover
              powerful market insights.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={socialPending !== null}
              onClick={() => handleSocialAuth('google')}
              className="fintech-oauth-btn"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              disabled={socialPending !== null}
              onClick={() => handleSocialAuth('github')}
              className="fintech-oauth-btn"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--muted-text)]">
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#334155]" />
            <span>Or continue with email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#334155]" />
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-[var(--muted-text)] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                placeholder="investor@equitywars.com"
                className="fintech-auth-input"
                {...loginForm.register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address',
                  },
                })}
              />
              {loginForm.formState.errors.email && (
                <p className="text-xs text-rose-400 mt-1">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--muted-text)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showLoginPw ? 'text' : 'password'}
                  placeholder="Enter your password"
                  className="fintech-auth-input pr-11"
                  {...loginForm.register('password', {
                    required: 'Password is required',
                    minLength: { value: 8, message: 'Password must be at least 8 characters' },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-3.5 text-[var(--muted-text)] hover:text-[var(--foreground)] transition-colors"
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {loginForm.formState.errors.password && (
                <p className="text-xs text-rose-400 mt-1">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="inline-flex items-center gap-2 text-[var(--muted-text)] cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-[var(--border)] bg-[var(--secondary-bg)] accent-[#38BDF8]"
                {...loginForm.register('rememberMe')}
              />
              <span>Remember me</span>
            </label>

            <Link
              href="/forgot-password"
              className="text-[#38BDF8] hover:underline font-medium transition-colors"
            >
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loginForm.formState.isSubmitting}
            className="fintech-auth-cta flex items-center justify-center gap-2"
          >
            {loginForm.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <span>Login</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
