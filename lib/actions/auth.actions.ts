'use server';

import {auth} from "@/lib/better-auth/auth";
import {inngest} from "@/lib/inngest/client";
import {PERSONALIZED_WELCOME_EMAIL_PROMPT} from "@/lib/inngest/prompts";
import {generateGeminiText} from "@/lib/ai/gemini";
import {sendWelcomeEmail} from "@/lib/nodemailer";
import {headers} from "next/headers";

const DEFAULT_WELCOME_INTRO =
    'Thanks for joining EquityWars. You now have the tools to track markets and make smarter moves.';

async function sendWelcomeEmailFallback(data: {
    email: string;
    name: string;
    country: string;
    investmentGoals: string;
    riskTolerance: string;
    preferredIndustry: string;
}) {
    const userProfile = `
        - Country: ${data.country}
        - Investment goals: ${data.investmentGoals}
        - Risk tolerance: ${data.riskTolerance}
        - Preferred industry: ${data.preferredIndustry}
    `;
    const prompt = PERSONALIZED_WELCOME_EMAIL_PROMPT.replace('{{userProfile}}', userProfile);
    const intro = await generateGeminiText(prompt, DEFAULT_WELCOME_INTRO);
    await sendWelcomeEmail({ email: data.email, name: data.name, intro });
}

export const signUpWithEmail = async ({ email, password, fullName, country, investmentGoals, riskTolerance, preferredIndustry }: SignUpFormData) => {
    try {
        const response = await auth.api.signUpEmail({ body: { email, password, name: fullName } })

        if(response) {
            const eventData = { email, name: fullName, country, investmentGoals, riskTolerance, preferredIndustry };
            const baseUrl = process.env.BETTER_AUTH_URL || '';
            const isLocalhost = !baseUrl || baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');

            // Inngest Cloud cannot call back to localhost without a public tunnel, so send directly on localhost
            if (isLocalhost && process.env.INNGEST_EVENT_KEY) {
                try {
                    await sendWelcomeEmailFallback(eventData);
                } catch (emailError) {
                    console.error('Welcome email fallback failed:', emailError);
                }
            } else {
                try {
                    await inngest.send({
                        name: 'app/user.created',
                        data: eventData,
                    });
                } catch (inngestError) {
                    console.warn('Inngest unavailable, using direct AI + Nodemailer welcome email fallback:', inngestError);
                    try {
                        await sendWelcomeEmailFallback(eventData);
                    } catch (emailError) {
                        console.error('Welcome email fallback failed:', emailError);
                    }
                }
            }
        }

        return { success: true, data: response }
    } catch (e) {
        console.log('Sign up failed', e)
        return { success: false, error: e instanceof Error ? e.message : 'Sign up failed' }
    }
}

export const signInWithEmail = async ({ email, password, rememberMe = true }: SignInFormData) => {
    try {
        const response = await auth.api.signInEmail({ body: { email, password, rememberMe } })

        return { success: true, data: response }
    } catch (e) {
        console.log('Sign in failed', e)
        return { success: false, error: 'Invalid email or password.' }
    }
}

export const signOut = async () => {
    try {
        await auth.api.signOut({ headers: await headers() });
    } catch (e) {
        console.log('Sign out failed', e)
        return { success: false, error: 'Sign out failed' }
    }
}

export const requestPasswordResetAction = async (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
        return { success: false, error: 'Email address is required' };
    }

    try {
        await auth.api.requestPasswordReset({
            body: { email: normalizedEmail },
        });
        return {
            success: true,
            message: 'If an account exists for this email, a reset link has been sent.',
        };
    } catch (e) {
        console.error('Request password reset failed', e);
        return {
            success: false,
            error: e instanceof Error ? e.message : 'Failed to send password reset email.',
        };
    }
};

export const resetPasswordAction = async ({
    token,
    newPassword,
}: {
    token: string;
    newPassword: string;
}) => {
    if (!token) {
        return { success: false, error: 'Invalid or missing reset token.' };
    }

    try {
        await auth.api.resetPassword({
            body: { token, newPassword },
        });
        return { success: true };
    } catch (e) {
        console.error('Reset password failed', e);
        return {
            success: false,
            error: e instanceof Error ? e.message : 'Invalid or expired reset link.',
        };
    }
};
