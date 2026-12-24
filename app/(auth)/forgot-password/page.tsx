'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import InputField from '@/components/forms/InputField';
import FooterLink from '@/components/forms/FooterLink';
import { requestPasswordResetAction } from '@/lib/actions/auth.actions';

type ForgotPasswordFormData = {
    email: string;
};

export default function ForgotPasswordPage() {
    const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<ForgotPasswordFormData>({
        defaultValues: { email: '' },
        mode: 'onBlur',
    });

    const onSubmit = async (data: ForgotPasswordFormData) => {
        try {
            const result = await requestPasswordResetAction(data.email);
            if (result.success) {
                setSubmittedEmail(data.email.trim());
                toast.success('Reset link sent', {
                    description: result.message,
                });
            } else {
                toast.error('Request failed', {
                    description: result.error || 'Could not send reset email.',
                });
            }
        } catch (e) {
            toast.error('Request failed', {
                description: e instanceof Error ? e.message : 'Something went wrong.',
            });
        }
    };

    if (submittedEmail) {
        return (
            <div className="w-full max-w-md bg-[#172338] border border-[#334155] p-6 sm:p-8 rounded-3xl shadow-2xl space-y-6">
                <div className="flex items-center gap-3 text-indigo-400">
                    <MailCheck className="h-8 w-8" />
                    <h1 className="form-title !mb-0">Check your email</h1>
                </div>
                <p className="text-[var(--muted-text)] leading-relaxed">
                    If an account exists for <strong className="text-[var(--foreground)]">{submittedEmail}</strong>,
                    we&apos;ve sent a password reset link. The link expires in 1 hour.
                </p>
                <div className="space-y-3 pt-2">
                    <Link href="/sign-in" className="yellow-btn flex items-center justify-center w-full">
                        Back to Sign In
                    </Link>
                    <button
                        type="button"
                        onClick={() => setSubmittedEmail(null)}
                        className="w-full text-sm text-[var(--muted-text)] hover:text-indigo-400 transition-colors cursor-pointer py-2"
                    >
                        Use a different email address
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-md bg-[#172338] border border-[#334155] p-6 sm:p-8 rounded-3xl shadow-2xl">
            <div className="hidden lg:block mb-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">Account Security</span>
            </div>
            <h1 className="form-title !mb-3">Forgot password</h1>
            <p className="text-gray-500 mb-8">
                Enter your registered email address and we&apos;ll send you a link to reset your password.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <InputField
                    name="email"
                    label="Email"
                    placeholder="contact@jsmastery.com"
                    register={register}
                    error={errors.email}
                    validation={{
                        required: 'Email is required',
                        pattern: {
                            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                            message: 'Enter a valid email address',
                        },
                    }}
                />

                <Button type="submit" disabled={isSubmitting} className="fintech-auth-cta mt-5">
                    {isSubmitting ? 'Sending Reset Link...' : 'Send Reset Link'}
                </Button>

                <FooterLink text="Remembered your password?" linkText="Back to Sign In" href="/sign-in" />
            </form>
        </div>
    );
}

