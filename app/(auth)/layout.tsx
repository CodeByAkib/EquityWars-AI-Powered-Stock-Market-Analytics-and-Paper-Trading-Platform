import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import ThemeToggle from "@/components/ThemeToggle";
import { auth } from "@/lib/better-auth/auth";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

const Layout = async ({ children }: { children: React.ReactNode }) => {
    const cookieStore = await cookies();
    const hasSessionCookie = cookieStore
        .getAll()
        .some((c) => c.name.includes('better-auth.session_token'));

    if (hasSessionCookie) {
        const session = await auth.api.getSession({ headers: await headers() });
        if (session?.user) redirect('/dashboard');
    }

    return (
        <main className="min-h-screen w-full flex flex-col items-center justify-center px-3 py-6 sm:px-6 lg:px-8 bg-[var(--background)] text-[var(--foreground)] relative overflow-x-hidden transition-colors duration-200">
            {/* Theme Toggle (Top Right) */}
            <div className="fixed top-4 right-4 z-30">
                <ThemeToggle />
            </div>

            {/* Subtle Ambient FinTech Backdrop */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 overflow-hidden"
            >
                <div className="absolute -top-40 -left-32 h-[420px] w-[420px] rounded-full bg-[#38BDF8]/10 blur-[120px]" />
                <div className="absolute -bottom-40 -right-32 h-[460px] w-[460px] rounded-full bg-[#6366F1]/12 blur-[130px]" />
            </div>

            <div className="relative z-10 w-full flex flex-col items-center">
                <div className="mb-5 lg:hidden">
                    <Link href="/" className="inline-flex items-center">
                        <BrandLogo />
                    </Link>
                </div>
                {children}
            </div>
        </main>
    );
};

export default Layout;
