import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { connectToDatabase } from '@/database/mongoose';
import PersonalProfileClient from '@/components/PersonalProfileClient';
import { auth } from '@/lib/better-auth/auth';
import {
  getBetterAuthUserIdFilter,
  type BetterAuthMongoObjectId,
} from '@/lib/better-auth/user-id';

interface UserProfileDocument {
  _id: string | BetterAuthMongoObjectId;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  occupation?: string;
  incomeRange?: string;
}

export default async function PersonalProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/sign-in');

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection not found');

  const userDocument = await db
    .collection<UserProfileDocument>('user')
    .findOne(
      getBetterAuthUserIdFilter(session.user.id),
      {
        projection: {
          dateOfBirth: 1,
          gender: 1,
          maritalStatus: 1,
          occupation: 1,
          incomeRange: 1,
        },
      },
    );
  if (!userDocument) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-700 dark:text-amber-200">
        We couldn’t load your account details. Please sign out and sign in again before trying to
        edit your profile.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-3">
        <Link
          href="/profile"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--muted-text)] transition hover:text-indigo-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Profile
        </Link>
        <div>
          <h1 className="watchlist-title">Profile</h1>
          <p className="mt-1 text-sm text-[var(--muted-text)]">
            Manage the personal information connected to your account.
          </p>
        </div>
      </header>

      <PersonalProfileClient
        user={{
          name: session.user.name,
          email: session.user.email,
          image: session.user.image ?? null,
          dateOfBirth: userDocument.dateOfBirth ?? '',
          gender: userDocument.gender ?? '',
          maritalStatus: userDocument.maritalStatus ?? '',
          occupation: userDocument.occupation ?? '',
          incomeRange: userDocument.incomeRange ?? '',
        }}
      />
    </div>
  );
}
