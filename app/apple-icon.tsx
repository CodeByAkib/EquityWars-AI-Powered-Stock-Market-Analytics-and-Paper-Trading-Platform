import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0B1020',
          borderRadius: 36,
        }}
      >
        <svg width="132" height="126" viewBox="0 0 42 40" fill="none">
          <rect x="9.5" y="10" width="2" height="4" rx="1" fill="#10B981" />
          <rect x="7" y="13.5" width="7" height="10" rx="1" fill="#10B981" />
          <rect x="7" y="25.5" width="7" height="6.5" rx="1" fill="#3B82F6" />
          <rect x="9.5" y="32" width="2" height="3" rx="1" fill="#2563EB" />

          <rect x="19" y="6" width="2" height="4" rx="1" fill="#3B82F6" />
          <rect x="16.5" y="9.5" width="7" height="16" rx="1" fill="#3B82F6" />

          <rect x="28.5" y="2" width="2" height="4.5" rx="1" fill="#10B981" />
          <rect x="26" y="6" width="7" height="16" rx="1" fill="#10B981" />

          <path d="M16.5 29.5L20 33L23.5 29.5V33L20 36.5L16.5 33V29.5Z" fill="#475569" />
          <path d="M26 26.5L33 20.5V25.5L26 31.5V26.5Z" fill="#475569" />

          <path
            d="M3 31.5L13.5 21.5L19.5 26.5L32.5 14L30 12L39.5 9.5L36.8 18.5L34.6 16.4L19.6 30.8L13.4 25.5L3 31.5Z"
            fill="#10B981"
          />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
