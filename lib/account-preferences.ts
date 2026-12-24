export type ThemePreference = 'dark' | 'light';

export interface NotificationPreferences {
  inAppPriceAlerts: boolean;
  dailyNewsDigest: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inAppPriceAlerts: true,
  dailyNewsDigest: true,
};

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' ? 'light' : 'dark';
}

export function parseNotificationPreferences(value: unknown): NotificationPreferences {
  if (typeof value !== 'string') return DEFAULT_NOTIFICATION_PREFERENCES;

  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_NOTIFICATION_PREFERENCES;

    const preferences = parsed as Record<string, unknown>;
    return {
      inAppPriceAlerts:
        typeof preferences.inAppPriceAlerts === 'boolean'
          ? preferences.inAppPriceAlerts
          : DEFAULT_NOTIFICATION_PREFERENCES.inAppPriceAlerts,
      dailyNewsDigest:
        typeof preferences.dailyNewsDigest === 'boolean'
          ? preferences.dailyNewsDigest
          : DEFAULT_NOTIFICATION_PREFERENCES.dailyNewsDigest,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}
