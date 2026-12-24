'use client';

import * as React from 'react';

interface Offset {
  x: number;
  y: number;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, option, label, [role="button"], [role="option"], [role="menuitem"], [role="combobox"], [role="slider"], [data-no-drag="true"], [cmdk-list], [cmdk-input], [cmdk-item]';

function isNonDragTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('[data-drag-handle="true"]')) return false;
  if (target.closest(INTERACTIVE_SELECTOR)) return true;
  const scrollParent = target.closest('.overflow-y-auto, .overflow-auto');
  if (scrollParent && scrollParent.scrollHeight > scrollParent.clientHeight) {
    return true;
  }
  return false;
}

export function useDraggablePopup(enabled = true) {
  const elementRef = React.useRef<HTMLDivElement | null>(null);
  const offsetRef = React.useRef<Offset>({ x: 0, y: 0 });
  const cleanupRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const applyTransform = React.useCallback((x: number, y: number) => {
    offsetRef.current = { x, y };
    const el = elementRef.current;
    if (!el) return;
    el.style.transform = x === 0 && y === 0 ? '' : `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  const onPointerDown = React.useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled || e.button !== 0) return;
      if (isNonDragTarget(e.target)) return;

      const el = elementRef.current;
      if (!el) return;

      // Clean up any stale listeners
      cleanupRef.current?.();

      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const originX = offsetRef.current.x;
      const originY = offsetRef.current.y;
      const startX = e.clientX;
      const startY = e.clientY;

      // Clamp dynamically based on element's current bounding box so at least ~72px remains visible
      const minDx = 72 - rect.right;
      const maxDx = vw - 72 - rect.left;
      const minDy = 12 - rect.top;
      const maxDy = vh - 56 - rect.bottom;

      // Disable transitions & open animations during drag for instant 1:1 cursor tracking
      const prevTransition = el.style.transition;
      const prevWillChange = el.style.willChange;
      el.style.transition = 'none';
      el.style.animation = 'none';
      el.style.willChange = 'transform';
      el.style.userSelect = 'none';

      const onMove = (ev: PointerEvent) => {
        const dx = Math.max(minDx, Math.min(maxDx, ev.clientX - startX));
        const dy = Math.max(minDy, Math.min(maxDy, ev.clientY - startY));
        const nextX = originX + dx;
        const nextY = originY + dy;
        offsetRef.current = { x: nextX, y: nextY };
        el.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
      };

      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        cleanupRef.current = null;
        el.style.transition = prevTransition;
        el.style.willChange = prevWillChange;
        el.style.userSelect = '';
      };

      cleanupRef.current = finish;
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', finish, { passive: true });
      window.addEventListener('pointercancel', finish, { passive: true });
    },
    [enabled]
  );

  const resetPosition = React.useCallback(() => {
    applyTransform(0, 0);
  }, [applyTransform]);

  return {
    elementRef,
    onPointerDown,
    resetPosition,
  };
}

export function DraggableModalCard({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const { elementRef, onPointerDown, resetPosition } = useDraggablePopup(true);

  return (
    <div
      ref={elementRef}
      onPointerDown={onPointerDown}
      className={`${className} relative`}
    >
      <div
        data-drag-handle="true"
        onDoubleClick={resetPosition}
        title="Hold & drag to move anywhere (double-click to center)"
        className="mx-auto mb-1 -mt-2 flex h-5 w-20 items-center justify-center cursor-grab active:cursor-grabbing touch-none rounded-full group"
      >
        <span className="h-1 w-10 rounded-full bg-slate-400/45 group-hover:bg-indigo-400/85 transition-colors" />
      </div>
      {children}
    </div>
  );
}
