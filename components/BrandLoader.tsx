'use client';

interface BrandLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-6 w-6',
  md: 'h-12 w-12',
  lg: 'h-20 w-20',
} as const;

export default function BrandLoader({
  size = 'lg',
  label,
  className = '',
}: BrandLoaderProps) {
  return (
    <div className={`inline-flex flex-col items-center justify-center gap-3 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/loader.gif"
        alt={label || 'Loading...'}
        className={`${SIZE_MAP[size]} object-contain select-none pointer-events-none`}
      />
      {label && (
        <span className="text-xs font-medium text-[var(--muted-text)]">{label}</span>
      )}
    </div>
  );
}
