import AppShell from "@/components/AppShell";
import { auth } from "@/lib/better-auth/auth";
import { searchStocks } from "@/lib/actions/finnhub.actions";
import { getUserAlerts } from "@/lib/actions/alert.actions";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connectToDatabase } from "@/database/mongoose";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  parseNotificationPreferences,
  parseThemePreference,
} from "@/lib/account-preferences";
import {
  getBetterAuthUserIdFilter,
  type BetterAuthMongoObjectId,
} from "@/lib/better-auth/user-id";

interface UserPreferencesDocument {
  _id: string | BetterAuthMongoObjectId;
  themePreference?: string;
  notificationPreferences?: string;
}

let cachedInitialStocks: StockWithWatchlistStatus[] | null = null;
let cachedInitialStocksExpires = 0;

async function getCachedInitialStocks(): Promise<StockWithWatchlistStatus[]> {
  if (cachedInitialStocks && cachedInitialStocksExpires > Date.now()) {
    return cachedInitialStocks;
  }
  const timeout = new Promise<StockWithWatchlistStatus[]>((resolve) =>
    setTimeout(() => resolve(cachedInitialStocks ?? []), 2000)
  );
  const fresh = searchStocks()
    .then((stocks) => {
      if (stocks.length > 0) {
        cachedInitialStocks = stocks;
        cachedInitialStocksExpires = Date.now() + 5 * 60 * 1000;
      }
      return stocks;
    })
    .catch(() => cachedInitialStocks ?? []);

  return Promise.race([fresh, timeout]);
}

const Layout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) redirect('/sign-in');

  const user = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
  };

  const [initialStocks, alerts, userDocument] = await Promise.all([
    getCachedInitialStocks(),
    Promise.race([
      getUserAlerts().catch(() => []),
      new Promise<Awaited<ReturnType<typeof getUserAlerts>>>((resolve) =>
        setTimeout(() => resolve([]), 2500)
      ),
    ]),
    (async () => {
      const mongoose = await connectToDatabase();
      const db = mongoose.connection.db;
      if (!db) throw new Error('MongoDB connection not found');
      return db
        .collection<UserPreferencesDocument>('user')
        .findOne(
          getBetterAuthUserIdFilter(session.user.id),
          { projection: { themePreference: 1, notificationPreferences: 1 } },
        );
    })(),
  ]);

  return (
    <AppShell
      user={user}
      initialStocks={initialStocks}
      alerts={alerts}
      themePreference={parseThemePreference(userDocument?.themePreference)}
      notificationPreferences={
        userDocument?.notificationPreferences
          ? parseNotificationPreferences(userDocument.notificationPreferences)
          : DEFAULT_NOTIFICATION_PREFERENCES
      }
    >
      {children}
    </AppShell>
  );
};

export default Layout;
