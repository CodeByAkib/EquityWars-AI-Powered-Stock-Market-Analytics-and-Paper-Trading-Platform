'use client';

import React, { memo, useMemo } from 'react';
import { useTheme } from 'next-themes';
import useTradingViewWidget from "@/hooks/useTradingViewWidget";
import { cn } from "@/lib/utils";

interface TradingViewWidgetProps {
    title?: string;
    scriptUrl: string;
    config: Record<string, unknown>;
    height?: number;
    className?: string;
}

const TradingViewWidget = ({ title, scriptUrl, config, height = 600, className }: TradingViewWidgetProps) => {
    const { resolvedTheme } = useTheme();
    const isLight = resolvedTheme === 'light';

    const themedConfig = useMemo(() => {
        const next: Record<string, unknown> = { ...config };
        if ('colorTheme' in next) {
            next.colorTheme = isLight ? 'light' : 'dark';
        }
        if ('theme' in next) {
            next.theme = isLight ? 'light' : 'dark';
        }
        if ('backgroundColor' in next) {
            next.backgroundColor = isLight ? '#FFFFFF' : '#151F32';
        }
        if ('gridColor' in next) {
            next.gridColor = isLight ? '#E2E8F0' : '#263247';
        }
        if ('scaleFontColor' in next) {
            next.scaleFontColor = isLight ? '#475569' : '#94A3B8';
        }
        return next;
    }, [config, isLight]);

    const containerRef = useTradingViewWidget(scriptUrl, themedConfig, height);

    return (
        <div className="w-full">
            {title && (
                <h3 className="font-semibold text-lg md:text-xl text-[var(--foreground)] mb-3">
                    {title}
                </h3>
            )}
            <div
                className={cn(
                    'tradingview-widget-container border border-[var(--border)] bg-[var(--card)]',
                    className
                )}
                style={{ minHeight: height }}
                ref={containerRef}
            >
                <div
                    className="tradingview-widget-container__widget animate-pulse bg-[var(--secondary-bg)]"
                    style={{ height, width: "100%" }}
                />
            </div>
        </div>
    );
};

export default memo(TradingViewWidget);
