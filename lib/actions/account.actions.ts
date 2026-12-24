'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/database/mongoose';
import { auth } from '@/lib/better-auth/auth';
import {
  getBetterAuthUserIdFilter,
  type BetterAuthMongoObjectId,
} from '@/lib/better-auth/user-id';
import type { ThemePreference, NotificationPreferences } from '@/lib/account-preferences';

const GENDER_OPTIONS = new Set(['female', 'male', 'non_binary', 'other', 'prefer_not_to_say']);
const MARITAL_STATUS_OPTIONS = new Set([
  'single',
  'married',
  'divorced',
  'widowed',
  'prefer_not_to_say',
]);
const INCOME_RANGE_OPTIONS = new Set([
  'under_5_lakh',
  '5_to_10_lakh',
  '10_to_25_lakh',
  '25_to_50_lakh',
  'over_50_lakh',
  'prefer_not_to_say',
]);

function validateProfile(name: string, phoneNumber: string): string | null {
  const cleanName = name.trim();
  const cleanPhone = phoneNumber.trim();

  if (cleanName.length < 2 || cleanName.length > 80) {
    return 'Full name must be between 2 and 80 characters.';
  }
  if (
    cleanPhone &&
    (!/^[+\d\s().-]+$/.test(cleanPhone) ||
      cleanPhone.replace(/\D/g, '').length < 7 ||
      cleanPhone.replace(/\D/g, '').length > 15)
  ) {
    return 'Enter a valid phone number with 7 to 15 digits.';
  }

  return null;
}

export async function updateAccountProfileAction(input: {
  name: string;
  phoneNumber: string;
}) {
  if (
    !input ||
    typeof input.name !== 'string' ||
    typeof input.phoneNumber !== 'string'
  ) {
    return { success: false, error: 'Enter a valid name and phone number.' };
  }

  const validationError = validateProfile(input.name, input.phoneNumber);
  if (validationError) return { success: false, error: validationError };

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to update your profile.' };

    await auth.api.updateUser({
      headers: requestHeaders,
      body: {
        name: input.name.trim(),
        phoneNumber: input.phoneNumber.trim(),
      },
    });

    revalidatePath('/settings');
    revalidatePath('/profile');
    revalidatePath('/profile/details');
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('updateAccountProfileAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update your profile.',
    };
  }
}

export async function updatePersonalProfileAction(input: {
  name: string;
  dateOfBirth: string;
  gender: string;
  maritalStatus: string;
  occupation: string;
  incomeRange: string;
}) {
  if (
    !input ||
    typeof input.name !== 'string' ||
    typeof input.dateOfBirth !== 'string' ||
    typeof input.gender !== 'string' ||
    typeof input.maritalStatus !== 'string' ||
    typeof input.occupation !== 'string' ||
    typeof input.incomeRange !== 'string'
  ) {
    return { success: false, error: 'Enter valid profile details.' };
  }

  const name = input.name.trim();
  const occupation = input.occupation.trim();
  if (name.length < 2 || name.length > 80) {
    return { success: false, error: 'Full name must be between 2 and 80 characters.' };
  }
  if (occupation.length > 80 || /[\u0000-\u001f\u007f]/.test(occupation)) {
    return { success: false, error: 'Occupation must be 80 characters or fewer.' };
  }
  if (
    input.dateOfBirth &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth) ||
      Number.isNaN(Date.parse(`${input.dateOfBirth}T00:00:00.000Z`)) ||
      new Date(`${input.dateOfBirth}T00:00:00.000Z`).toISOString().slice(0, 10) !==
        input.dateOfBirth ||
      input.dateOfBirth > new Date().toISOString().slice(0, 10))
  ) {
    return { success: false, error: 'Enter a valid date of birth that is not in the future.' };
  }
  if (input.gender && !GENDER_OPTIONS.has(input.gender)) {
    return { success: false, error: 'Choose a valid gender option.' };
  }
  if (input.maritalStatus && !MARITAL_STATUS_OPTIONS.has(input.maritalStatus)) {
    return { success: false, error: 'Choose a valid marital status.' };
  }
  if (input.incomeRange && !INCOME_RANGE_OPTIONS.has(input.incomeRange)) {
    return { success: false, error: 'Choose a valid income range.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to update your profile.' };

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) return { success: false, error: 'Database unavailable.' };

    const updateResult = await db
      .collection<{
        _id: string | BetterAuthMongoObjectId;
        dateOfBirth?: string;
        gender?: string;
        maritalStatus?: string;
        occupation?: string;
        incomeRange?: string;
      }>('user')
      .updateOne(
        getBetterAuthUserIdFilter(session.user.id),
        {
          $set: {
            dateOfBirth: input.dateOfBirth,
            gender: input.gender,
            maritalStatus: input.maritalStatus,
            occupation,
            incomeRange: input.incomeRange,
          },
        },
      );
    if (updateResult.matchedCount !== 1) {
      return { success: false, error: 'Your account could not be found.' };
    }

    await auth.api.updateUser({ headers: requestHeaders, body: { name } });

    revalidatePath('/profile');
    revalidatePath('/profile/details');
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('updatePersonalProfileAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save profile details.',
    };
  }
}

export async function requestAccountEmailChangeAction(newEmail: string) {
  if (typeof newEmail !== 'string') {
    return { success: false, error: 'Enter a valid email address.' };
  }

  const normalizedEmail = newEmail.trim().toLowerCase();
  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return { success: false, error: 'Enter a valid email address.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to change your email.' };
    if (normalizedEmail === session.user.email.toLowerCase()) {
      return { success: true, unchanged: true };
    }

    await auth.api.changeEmail({
      headers: requestHeaders,
      body: { newEmail: normalizedEmail, callbackURL: '/profile/details' },
    });

    return { success: true, verificationRequired: true };
  } catch (error) {
    console.error('requestAccountEmailChangeAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to send email verification.',
    };
  }
}

export async function updateThemePreferenceAction(theme: ThemePreference) {
  if (theme !== 'dark' && theme !== 'light') {
    return { success: false, error: 'Choose dark mode or light mode.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to update settings.' };

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) return { success: false, error: 'Database unavailable.' };
    const updateResult = await db
      .collection<{
        _id: string | BetterAuthMongoObjectId;
        themePreference?: string;
      }>('user')
      .updateOne(getBetterAuthUserIdFilter(session.user.id), { $set: { themePreference: theme } });
    if (updateResult.matchedCount !== 1) {
      return { success: false, error: 'Your account could not be found.' };
    }
    revalidatePath('/settings');
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('updateThemePreferenceAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to save the theme preference.',
    };
  }
}

export async function updateNotificationPreferencesAction(
  preferences: NotificationPreferences,
) {
  if (
    !preferences ||
    typeof preferences.inAppPriceAlerts !== 'boolean' ||
    typeof preferences.dailyNewsDigest !== 'boolean'
  ) {
    return { success: false, error: 'Choose valid notification preferences.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to update settings.' };

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) return { success: false, error: 'Database unavailable.' };
    const updateResult = await db
      .collection<{
        _id: string | BetterAuthMongoObjectId;
        notificationPreferences?: string;
      }>('user')
      .updateOne(
        getBetterAuthUserIdFilter(session.user.id),
        { $set: { notificationPreferences: JSON.stringify(preferences) } },
      );
    if (updateResult.matchedCount !== 1) {
      return { success: false, error: 'Your account could not be found.' };
    }
    revalidatePath('/settings');
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('updateNotificationPreferencesAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to save notification preferences.',
    };
  }
}

export async function changeAccountPasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  if (
    !input ||
    typeof input.currentPassword !== 'string' ||
    typeof input.newPassword !== 'string' ||
    typeof input.confirmPassword !== 'string'
  ) {
    return { success: false, error: 'Enter valid password details.' };
  }

  if (!input.currentPassword) return { success: false, error: 'Enter your current password.' };
  if (input.newPassword.length < 8 || input.newPassword.length > 128) {
    return { success: false, error: 'New password must be between 8 and 128 characters.' };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { success: false, error: 'New passwords do not match.' };
  }
  if (input.currentPassword === input.newPassword) {
    return { success: false, error: 'Choose a new password different from your current password.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to change your password.' };

    await auth.api.changePassword({
      headers: requestHeaders,
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: true,
      },
    });

    return { success: true };
  } catch (error) {
    console.error('changeAccountPasswordAction error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to change your password.',
    };
  }
}

export async function deleteAccountAction(currentPassword: string) {
  if (typeof currentPassword !== 'string') {
    return { success: false, error: 'Enter a valid password to confirm account deletion.' };
  }

  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return { success: false, error: 'Please sign in to delete your account.' };

    await auth.api.deleteUser({
      headers: requestHeaders,
      body: currentPassword ? { password: currentPassword } : {},
    });

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('deleteAccountAction error:', error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to delete your account. Re-authenticate and try again.',
    };
  }
}
