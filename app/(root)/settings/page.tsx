import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { connectToDatabase } from '@/database/mongoose';
import AccountSettingsClient from '@/components/AccountSettingsClient';
import { auth } from '@/lib/better-auth/auth';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  parseNotificationPreferences,
  parseThemePreference,
} from '@/lib/account-preferences';
import {
  getBetterAuthUserIdFilter,
  type BetterAuthMongoObjectId,
} from '@/lib/better-auth/user-id';

interface AccountSettingsDocument {
  _id: string | BetterAuthMongoObjectId;
  themePreference?: string;
  notificationPreferences?: string;
}

export default async function SettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/sign-in');

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection not found');
  const userDocument = await db
    .collection<AccountSettingsDocument>('user')
    .findOne(
      getBetterAuthUserIdFilter(session.user.id),
      { projection: { themePreference: 1, notificationPreferences: 1 } },
    );

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link
          href="/profile"
          className="text-sm font-medium text-[var(--muted-text)] transition hover:text-indigo-500"
        >
          ← Back to Profile
        </Link>
        <div>
          <h1 className="watchlist-title">Settings</h1>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Manage your appearance, notifications, and password.
          </p>
        </div>
      </header>
      <AccountSettingsClient
        themePreference={parseThemePreference(userDocument?.themePreference)}
        notificationPreferences={
          userDocument?.notificationPreferences
            ? parseNotificationPreferences(userDocument.notificationPreferences)
            : DEFAULT_NOTIFICATION_PREFERENCES
        }
      />
    </div>
  );
}
