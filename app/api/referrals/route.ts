import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import {
  InvitationActivity,
  UserReferralCode,
  type SharingMethod,
} from '@/database/models/referral.model';

const METHOD_TO_ACTIVITY: Record<SharingMethod, string> = {
  'Copy Code': 'Code Copied',
  'Copy Link': 'Link Copied',
  WhatsApp: 'WhatsApp Share Initiated',
  Telegram: 'Telegram Share Initiated',
  Email: 'Email Share Initiated',
  'Native Share': 'Native Share Initiated',
};

function buildCandidateCode(name?: string | null): string {
  const clean = (name || 'USER')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'USER';
  const suffix = Math.floor(10 + Math.random() * 90);
  return `EQUITY-${clean}${suffix}`;
}

async function getOrCreateReferralCode(userId: string, name?: string | null): Promise<string> {
  const existing = await UserReferralCode.findOne({ userId }).lean();
  if (existing?.referralCode) return existing.referralCode;

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = buildCandidateCode(name);
    try {
      const created = await UserReferralCode.create({ userId, referralCode: candidate });
      return created.referralCode;
    } catch {
      // Retry on duplicate key collision
      const recheck = await UserReferralCode.findOne({ userId }).lean();
      if (recheck?.referralCode) return recheck.referralCode;
    }
  }
  const fallback = `EQUITY-${userId.slice(-6).toUpperCase()}`;
  const created = await UserReferralCode.create({ userId, referralCode: fallback });
  return created.referralCode;
}

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectToDatabase();
  const userId = session.user.id;

  const [referralCode, activities] = await Promise.all([
    getOrCreateReferralCode(userId, session.user.name),
    InvitationActivity.find({ userId }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  return NextResponse.json({
    referralCode,
    activities,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as { sharingMethod?: SharingMethod };
  const sharingMethod = body.sharingMethod;

  if (!sharingMethod || !(sharingMethod in METHOD_TO_ACTIVITY)) {
    return NextResponse.json({ error: 'Invalid sharing method' }, { status: 400 });
  }

  await connectToDatabase();
  const created = await InvitationActivity.create({
    userId: session.user.id,
    activityType: METHOD_TO_ACTIVITY[sharingMethod],
    sharingMethod,
  });

  return NextResponse.json({ activity: created.toObject() }, { status: 201 });
}
