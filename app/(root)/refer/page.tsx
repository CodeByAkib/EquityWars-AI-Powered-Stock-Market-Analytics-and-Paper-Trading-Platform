import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import { InvitationActivity, UserReferralCode } from '@/database/models/referral.model';
import ReferInviteClient from '@/components/ReferInviteClient';

function buildCandidateCode(name?: string | null): string {
  const clean = (name || 'USER')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'USER';
  const suffix = Math.floor(10 + Math.random() * 90);
  return `EQUITY-${clean}${suffix}`;
}

async function getOrCreateCode(userId: string, name?: string | null): Promise<string> {
  const existing = await UserReferralCode.findOne({ userId }).lean();
  if (existing?.referralCode) return existing.referralCode;

  for (let i = 0; i < 6; i++) {
    try {
      const created = await UserReferralCode.create({
        userId,
        referralCode: buildCandidateCode(name),
      });
      return created.referralCode;
    } catch {
      const recheck = await UserReferralCode.findOne({ userId }).lean();
      if (recheck?.referralCode) return recheck.referralCode;
    }
  }
  const fallback = `EQUITY-${userId.slice(-6).toUpperCase()}`;
  const created = await UserReferralCode.create({ userId, referralCode: fallback });
  return created.referralCode;
}

export default async function ReferPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect('/sign-in');
  }

  await connectToDatabase();
  const [referralCode, rawActivities] = await Promise.all([
    getOrCreateCode(session.user.id, session.user.name),
    InvitationActivity.find({ userId: session.user.id, activityType: 'Friend Registered' })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  const activities = rawActivities.map((a) => ({
    _id: String(a._id),
    activityType: a.activityType,
    sharingMethod: a.sharingMethod,
    createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : new Date().toISOString(),
  }));

  return <ReferInviteClient initialCode={referralCode} initialActivities={activities} />;
}
