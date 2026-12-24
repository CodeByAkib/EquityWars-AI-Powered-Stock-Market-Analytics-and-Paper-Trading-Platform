'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { signOut } from '@/lib/actions/auth.actions';

export default function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
    } finally {
      router.replace('/');
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#FF6B00]/40 bg-[#FF6B00]/10 px-4 text-sm font-semibold text-[#FF6B00] transition-all duration-200 hover:bg-[#FF6B00]/20 cursor-pointer disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" />
      {loading ? 'Signing out...' : 'Sign Out'}
    </button>
  );
}
