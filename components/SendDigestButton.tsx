'use client';

import React, { useTransition } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { sendDailyNewsDigestForCurrentUser } from '@/lib/actions/email.actions';
import { pushAppNotification } from '@/lib/notifications';

export default function SendDigestButton({
  responsiveIconOnMobile = false,
  symbol,
}: {
  responsiveIconOnMobile?: boolean;
  symbol?: string;
}) {
  const [isPending, startTransition] = useTransition();

  const handleSendDigest = () => {
    startTransition(async () => {
      const result = await sendDailyNewsDigestForCurrentUser(symbol);
      if (result.success) {
        toast.success('AI News Digest Sent', {
          description: result.message,
        });
        pushAppNotification({
          title: 'AI News Digest Emailed',
          description: result.message,
          badge: 'Emailed',
          href: '/insights',
          kind: 'mail',
        });
      } else {
        toast.error('Failed to send AI digest', {
          description: result.message,
        });
      }
    });
  };

  return (
    <Button
      type="button"
      onClick={handleSendDigest}
      disabled={isPending}
      aria-label={isPending ? 'Sending AI Digest...' : 'Email AI News Digest'}
      title="Email AI News Digest"
      className={
        responsiveIconOnMobile
          ? 'cursor-pointer h-10 w-10 p-0 sm:w-fit sm:px-5 sm:py-2.5 shrink-0 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-full !bg-[#FF6B00] hover:!bg-[#E55F00] text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,107,0,0.5)] active:translate-y-0 disabled:opacity-50'
          : 'cursor-pointer px-5 py-2.5 h-10 w-fit inline-flex items-center gap-2 text-sm font-semibold rounded-full !bg-[#FF6B00] hover:!bg-[#E55F00] text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,107,0,0.5)] active:translate-y-0 disabled:opacity-50'
      }
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Mail className="h-4 w-4" />
      )}
      <span className={responsiveIconOnMobile ? 'hidden sm:inline' : ''}>
        {isPending ? 'Sending AI Digest...' : 'Email AI News Digest'}
      </span>
    </Button>
  );
}
