import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import { parseThemePreference, type ThemePreference } from '@/lib/account-preferences';
import {
  getBetterAuthUserIdFilter,
  type BetterAuthMongoObjectId,
} from '@/lib/better-auth/user-id';
import LandingPageClient from '@/components/LandingPageClient';

export const metadata: Metadata = {
  title: 'EquityWars — Stock Market Analytics & Paper Trading Platform',
  description:
    'Analyze stocks, explore market trends, track your portfolio and practice trading with virtual money — all in one powerful platform.',
};

interface UserThemeDoc {
  _id: string | BetterAuthMongoObjectId;
  themePreference?: string;
}

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  let initialThemePreference: ThemePreference | undefined;

  if (session?.user?.id) {
    try {
      const mongoose = await connectToDatabase();
      const db = mongoose.connection.db;
      if (db) {
        const userDoc = await db
          .collection<UserThemeDoc>('user')
          .findOne(getBetterAuthUserIdFilter(session.user.id), { projection: { themePreference: 1 } });
        initialThemePreference = parseThemePreference(userDoc?.themePreference);
      }
    } catch {
      initialThemePreference = undefined;
    }
  }

  return (
    <LandingPageClient
      isAuthenticated={Boolean(session?.user)}
      initialThemePreference={initialThemePreference}
    />
  );
}
