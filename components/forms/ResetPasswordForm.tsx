'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import InputField from '@/components/forms/InputField';
import FooterLink from '@/components/forms/FooterLink';
import { resetPasswordAction } from '@/lib/actions/auth.actions';

type ResetPasswordFormData = {
    newPassword: string;
    confirmPassword: string;
};

export default function ResetPasswordForm({ token }: { token: string }) {
    const router = useRouter();
    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<ResetPasswordFormData>({
        defaultValues: { newPassword: '', confirmPassword: '' },
        mode: 'onBlur',
    });

    const newPasswordValue = watch('newPassword');

    const onSubmit = async (data: ResetPasswordFormData) => {
        try {
            const result = await resetPasswordAction({
                token,
                newPassword: data.newPassword,
            });
            if (result.success) {
                toast.success('Password updated', {
                    description: 'You can now sign in with your new password.',
                });
                router.push('/sign-in');
            } else {
                toast.error('Reset failed', {
                    description: result.error || 'Invalid or expired reset link.',
                });
            }
        } catch (e) {
            toast.error('Reset failed', {
                description: e instanceof Error ? e.message : 'Something went wrong.',
            });
        }
    };

    return (
        <>
            <h1 className="form-title !mb-3">Set new password</h1>
            <p className="text-gray-500 mb-8">
                Enter your new password below. Must be at least 8 characters.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <InputField
                    name="newPassword"
                    label="New Password"
                    placeholder="Enter a strong password"
                    type="password"
                    register={register}
                    error={errors.newPassword}
                    validation={{
                        required: 'New password is required',
                        minLength: {
                            value: 8,
                            message: 'Password must be at least 8 characters',
                        },
                    }}
                />

                <InputField
                    name="confirmPassword"
                    label="Confirm Password"
                    placeholder="Re-enter your new password"
                    type="password"
                    register={register}
                    error={errors.confirmPassword}
                    validation={{
                        required: 'Please confirm your password',
                        validate: (val: string) =>
                            val === newPasswordValue || 'Passwords do not match',
                    }}
                />

                <Button type="submit" disabled={isSubmitting} className="yellow-btn w-full mt-5">
                    {isSubmitting ? 'Updating Password...' : 'Reset Password'}
                </Button>

                <FooterLink text="Need a new link?" linkText="Request reset again" href="/forgot-password" />
            </form>
        </>
    );
}

