import SlidingAuthCard from '@/components/auth/SlidingAuthCard';

export const dynamic = 'force-dynamic';

export default function SignUpPage() {
  const socialEnabled = {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  };

  return <SlidingAuthCard initialMode="register" socialEnabled={socialEnabled} />;
}
