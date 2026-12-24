'use client';
import { useEffect, useRef } from "react";

const useTradingViewWidget = (scriptUrl: string, config: Record<string, unknown>, height = 600) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const configJson = JSON.stringify(config);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let cancelled = false;

        const mountWidget = () => {
            if (cancelled || container.dataset.loaded === 'true') return;
            container.innerHTML = `<div class="tradingview-widget-container__widget" style="width: 100%; height: ${height}px;"></div>`;

            const script = document.createElement("script");
            script.src = scriptUrl;
            script.async = true;
            script.innerHTML = configJson;

            container.appendChild(script);
            container.dataset.loaded = 'true';
        };

        // Defer offscreen TradingView iframes until near the viewport so initial render stays responsive
        if (typeof IntersectionObserver !== 'undefined') {
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        mountWidget();
                        observer.disconnect();
                    }
                },
                { rootMargin: '250px' }
            );
            observer.observe(container);

            return () => {
                cancelled = true;
                observer.disconnect();
                container.innerHTML = '';
                delete container.dataset.loaded;
            };
        }

        mountWidget();

        return () => {
            cancelled = true;
            container.innerHTML = '';
            delete container.dataset.loaded;
        };
    }, [scriptUrl, configJson, height]);

    return containerRef;
};

export default useTradingViewWidget;
