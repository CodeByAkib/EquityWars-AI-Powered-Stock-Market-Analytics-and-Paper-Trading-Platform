'use client';

import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import PaperTradeForm from '@/components/paper-trading/PaperTradeForm';
import type { PaperOrderSide } from '@/lib/paper-trading/engine';

interface Props {
  symbol?: string;
  defaultSide?: PaperOrderSide;
  allowSymbolSearch?: boolean;
  triggerLabel?: string;
  triggerClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function PaperTradeModal({
  symbol = 'RELIANCE.NS',
  defaultSide = 'BUY',
  allowSymbolSearch = true,
  triggerLabel = 'Paper Trade',
  triggerClassName,
  open: controlledOpen,
  onOpenChange,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof controlledOpen === 'boolean';
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? onOpenChange || (() => {}) : setInternalOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          <button
            type="button"
            className={
              triggerClassName ||
              'h-9 px-4 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] cursor-pointer'
            }
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{triggerLabel}</span>
          </button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[440px] rounded-2xl bg-[var(--card)] border border-white/10 text-[var(--foreground)] max-h-[90vh] overflow-y-auto p-5 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <span>Paper Trading Ticket</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              Virtual
            </span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Paper Trade order form
          </DialogDescription>
        </DialogHeader>
        <PaperTradeForm
          initialSymbol={symbol}
          initialSide={defaultSide}
          allowSymbolSearch={allowSymbolSearch}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
