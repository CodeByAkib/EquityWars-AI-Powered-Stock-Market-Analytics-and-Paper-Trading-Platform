export type AppNotificationKind = 'alert' | 'mail' | 'trade' | 'watchlist' | 'info';

export interface AppNotificationPayload {
  id?: string;
  title: string;
  description: string;
  badge?: string;
  href?: string;
  kind?: AppNotificationKind;
  createdAt?: string;
}

export function pushAppNotification(payload: AppNotificationPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('equitywar:notification', {
      detail: {
        ...payload,
        id:
          payload.id ||
          `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: payload.createdAt || new Date().toISOString(),
      },
    })
  );
}
