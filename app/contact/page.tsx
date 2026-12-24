import Link from 'next/link';
import { headers } from 'next/headers';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/lib/better-auth/auth';
import BrandLogo from '@/components/BrandLogo';
import ContactUsClient from '@/components/ContactUsClient';
import ThemeToggle from '@/components/ThemeToggle';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const isAuthenticated = Boolean(session?.user);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--sidebar)]/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link href={isAuthenticated ? '/dashboard' : '/'}>
              <BrandLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle preferredTheme="dark" />
            <Link
              href={isAuthenticated ? '/dashboard' : '/'}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary-bg)] px-4 py-1.5 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isAuthenticated ? 'Dashboard' : 'Home'}</span>
            </Link>
            {!isAuthenticated && (
              <Link
                href="/sign-in"
                className="inline-flex items-center rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-4 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="px-4 sm:px-6 py-8 sm:py-10">
        <ContactUsClient
          defaultEmail={session?.user?.email || ''}
          supportEmail={process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'mdaquibkhan1133@gmail.com'}
        />
      </main>
    </div>
  );
}
