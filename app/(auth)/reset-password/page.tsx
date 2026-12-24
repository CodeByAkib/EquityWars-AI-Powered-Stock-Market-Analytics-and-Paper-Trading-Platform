import Link from 'next/link';
import ResetPasswordForm from '@/components/forms/ResetPasswordForm';

export default async function ResetPasswordPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string; error?: string }>;
}) {
    const { token, error } = await searchParams;

    if (!token || error) {
        return (
            <div className="w-full max-w-md bg-[#172338] border border-[#334155] p-6 sm:p-8 rounded-3xl shadow-2xl space-y-6">
                <h1 className="form-title !mb-3">Invalid reset link</h1>
                <p className="text-gray-400 leading-relaxed">
                    This password reset link is missing, invalid, or has expired. Please request a new one.
                </p>
                <Link href="/forgot-password" className="yellow-btn flex items-center justify-center w-full">
                    Request New Reset Link
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full max-w-md bg-[#172338] border border-[#334155] p-6 sm:p-8 rounded-3xl shadow-2xl">
            <ResetPasswordForm token={token} />
        </div>
    );
}

