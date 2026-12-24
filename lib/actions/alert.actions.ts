'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/database/mongoose';
import {
  AlertModel,
  type AlertNotifyFrequency,
  type AlertRuleType,
} from '@/database/models/alert.model';
import { auth } from '@/lib/better-auth/auth';
import { sendStockAlertEmail } from '@/lib/nodemailer';
import { getUnifiedStockDetails } from '@/lib/market-data';
import { detectMarketMeta, formatCurrencyValue } from '@/lib/market-data/utils';

export interface AlertItemDTO {
  id: string;
  symbol: string;
  company: string;
  market: 'IN' | 'US';
  exchange: string;
  currency: 'INR' | 'USD';
  alertName: string;
  alertType: AlertRuleType;
  threshold: number;
  notifyFrequency: AlertNotifyFrequency;
  isActive: boolean;
  isTriggered: boolean;
  triggeredAt: string | null;
  lastTriggeredPrice: number | null;
  notificationReadAt: string | null;
  currentPrice?: number;
  changePercent?: number;
  createdAt: string;
}

async function getCurrentUserContext(): Promise<{ id: string; email?: string } | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  return { id: session.user.id, email: session.user.email || undefined };
}

async function getCurrentUserId(): Promise<string | null> {
  const ctx = await getCurrentUserContext();
  return ctx?.id || null;
}

function checkAlertCondition(
  alertType: AlertRuleType,
  threshold: number,
  currentPrice?: number,
  changePercent?: number
): boolean {
  if (alertType === 'upper' && typeof currentPrice === 'number') {
    return currentPrice >= threshold;
  }
  if (alertType === 'lower' && typeof currentPrice === 'number') {
    return currentPrice <= threshold;
  }
  if (alertType === 'percent_up' && typeof changePercent === 'number') {
    return changePercent >= threshold;
  }
  if (alertType === 'percent_down' && typeof changePercent === 'number') {
    return changePercent <= -Math.abs(threshold);
  }
  return false;
}

export async function getUserAlerts(): Promise<AlertItemDTO[]> {
  try {
    const user = await getCurrentUserContext();
    if (!user) return [];

    await connectToDatabase();
    const docs = await AlertModel.find({ userId: user.id }).sort({ createdAt: -1 }).lean();
    const indiaDocs = docs.filter((doc) => {
      const symbol = String(doc.symbol).toUpperCase();
      return String(doc.market || '').toUpperCase() === 'IN' ||
        symbol.endsWith('.NS') ||
        symbol.endsWith('.BO');
    });
    if (!indiaDocs.length) return [];

    const uniqueSymbols = Array.from(new Set(indiaDocs.map((d) => String(d.symbol))));
    const quoteEntries = await Promise.all(
      uniqueSymbols.map(async (sym) => [sym, await getUnifiedStockDetails(sym, { fresh: true })] as const)
    );
    const quoteMap = Object.fromEntries(quoteEntries);

    const results: AlertItemDTO[] = [];
    for (const doc of indiaDocs) {
      const symbol = String(doc.symbol);
      const inferred = detectMarketMeta(symbol);
      const quote = quoteMap[symbol];
      const market = (doc.market as 'IN' | 'US') || quote?.market || inferred.market;
      const currency = (doc.currency as 'INR' | 'USD') || quote?.currency || inferred.currency;
      const exchange = String(doc.exchange || quote?.exchange || inferred.exchange);
      const notifyFrequency: AlertNotifyFrequency =
        doc.notifyFrequency === 'everytime' ? 'everytime' : 'once';

      const conditionMet =
        Boolean(doc.isActive) &&
        checkAlertCondition(
          doc.alertType as AlertRuleType,
          Number(doc.threshold),
          quote?.currentPrice,
          quote?.changePercent
        );

      let isActive = Boolean(doc.isActive);
      let triggeredAt = doc.triggeredAt ? new Date(doc.triggeredAt) : null;
      let lastTriggeredPrice =
        typeof doc.lastTriggeredPrice === 'number' ? doc.lastTriggeredPrice : null;

      if (conditionMet) {
        const now = new Date();
        const cooldownCutoff = new Date(now.getTime() - 15 * 60 * 1000);
        const claimFilter =
          notifyFrequency === 'once'
            ? { _id: doc._id, isActive: true, triggeredAt: null }
            : {
                _id: doc._id,
                isActive: true,
                $or: [
                  { triggeredAt: null },
                  { triggeredAt: { $lte: cooldownCutoff } },
                ],
              };

        const claimed = await AlertModel.findOneAndUpdate(
          claimFilter,
          {
            $set: {
              triggeredAt: now,
              lastTriggeredPrice: quote?.currentPrice ?? null,
              notificationReadAt: null,
              ...(notifyFrequency === 'once' ? { isActive: false } : {}),
            },
          },
          { new: true }
        );

        if (claimed) {
          triggeredAt = now;
          lastTriggeredPrice = quote?.currentPrice ?? null;
          if (notifyFrequency === 'once') {
            isActive = false;
          }

          if (user.email) {
            const direction: 'upper' | 'lower' =
              doc.alertType === 'lower' || doc.alertType === 'percent_down'
                ? 'lower'
                : 'upper';
            const companyDisplay = quote?.companyName || String(doc.company);
            const currPriceText =
              typeof quote?.currentPrice === 'number'
                ? formatCurrencyValue(quote.currentPrice, currency)
                : formatCurrencyValue(Number(doc.threshold), currency);
            const targetPriceText = formatCurrencyValue(Number(doc.threshold), currency);
            const istTimestamp = `${now.toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'medium',
              timeZone: 'Asia/Kolkata',
            })} IST`;

            try {
              await sendStockAlertEmail({
                email: user.email,
                symbol,
                company: companyDisplay,
                alertType: direction,
                currentPrice: currPriceText,
                targetPrice: targetPriceText,
                timestamp: istTimestamp,
              });
            } catch (mailErr) {
              console.error('sendStockAlertEmail error:', mailErr);
            }
          }
        } else if (notifyFrequency === 'everytime') {
          triggeredAt = now;
          lastTriggeredPrice = quote?.currentPrice ?? null;
        }
      }

      const notificationReadAt = doc.notificationReadAt
        ? new Date(doc.notificationReadAt).toISOString()
        : null;

      results.push({
        id: String(doc._id),
        symbol,
        company: quote?.companyName || String(doc.company),
        market,
        exchange,
        currency,
        alertName: String(doc.alertName),
        alertType: doc.alertType as AlertRuleType,
        threshold: Number(doc.threshold),
        notifyFrequency,
        isActive,
        isTriggered: Boolean(triggeredAt) || conditionMet,
        triggeredAt: triggeredAt ? triggeredAt.toISOString() : null,
        lastTriggeredPrice,
        notificationReadAt,
        currentPrice: quote?.currentPrice,
        changePercent: quote?.changePercent,
        createdAt: new Date(doc.createdAt).toISOString(),
      });
    }

    return results;
  } catch (err) {
    console.error('getUserAlerts error:', err);
    return [];
  }
}

export async function createAlertAction(input: {
  symbol: string;
  company?: string;
  alertName?: string;
  alertType?: AlertRuleType;
  threshold: number;
  notifyFrequency?: AlertNotifyFrequency;
}): Promise<{ success: boolean; error?: string }> {
  const meta = detectMarketMeta(input.symbol);
  const threshold = Number(input.threshold);
  const notifyFrequency: AlertNotifyFrequency =
    input.notifyFrequency === 'everytime' ? 'everytime' : 'once';

  if (!meta.symbol) return { success: false, error: 'Stock symbol is required.' };
  if (!Number.isFinite(threshold) || threshold <= 0) {
    return { success: false, error: 'Target price must be greater than 0.' };
  }

  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    const details = await getUnifiedStockDetails(meta.symbol);
    const company = input.company?.trim() || details.companyName || meta.ticker;

    // Determine direction automatically vs live price when not explicitly supplied
    const inferredType: AlertRuleType =
      input.alertType ??
      (typeof details.currentPrice === 'number' && threshold < details.currentPrice
        ? 'lower'
        : 'upper');

    const autoName =
      input.alertName?.trim() ||
      `Target ${formatCurrencyValue(threshold, meta.currency)}`;

    await AlertModel.create({
      userId,
      symbol: meta.symbol,
      company,
      market: meta.market,
      exchange: details.exchange || meta.exchange,
      currency: meta.currency,
      alertName: autoName,
      alertType: inferredType,
      threshold,
      notifyFrequency,
      isActive: true,
    });

    revalidatePath('/alerts');
    revalidatePath('/markets/india');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('createAlertAction error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create alert.',
    };
  }
}

export async function toggleAlertStatusAction(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    await AlertModel.updateOne(
      { _id: id, userId },
      {
        $set: {
          isActive,
          ...(isActive ? { triggeredAt: null, lastTriggeredPrice: null, notificationReadAt: null } : {}),
        },
      }
    );

    revalidatePath('/alerts');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('toggleAlertStatusAction error:', err);
    return { success: false, error: 'Failed to update alert status.' };
  }
}

export async function updateAlertAction(input: {
  id: string;
  threshold: number;
  alertType: 'upper' | 'lower';
  notifyFrequency: AlertNotifyFrequency;
  reactivate?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const threshold = Number(input.threshold);
  const alertType: AlertRuleType = input.alertType === 'lower' ? 'lower' : 'upper';
  const notifyFrequency: AlertNotifyFrequency =
    input.notifyFrequency === 'everytime' ? 'everytime' : 'once';

  if (!input.id) return { success: false, error: 'Missing alert ID.' };
  if (!Number.isFinite(threshold) || threshold <= 0) {
    return { success: false, error: 'Target price must be greater than 0.' };
  }

  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    const existing = await AlertModel.findOne({ _id: input.id, userId }).lean();
    if (!existing) return { success: false, error: 'Alert not found.' };

    const currency = existing.currency === 'USD' ? 'USD' : 'INR';
    const autoName = `Target ${formatCurrencyValue(threshold, currency)}`;

    await AlertModel.updateOne(
      { _id: input.id, userId },
      {
        $set: {
          threshold,
          alertType,
          notifyFrequency,
          alertName: autoName,
          ...(input.reactivate
            ? { isActive: true, triggeredAt: null, lastTriggeredPrice: null, notificationReadAt: null }
            : {}),
        },
      }
    );

    revalidatePath('/alerts');
    revalidatePath('/markets/india');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('updateAlertAction error:', err);
    return { success: false, error: 'Failed to update alert.' };
  }
}

export async function markAlertNotificationsReadAction(
  alertIds: string[]
): Promise<{ success: boolean }> {
  try {
    const userId = await getCurrentUserId();
    if (!userId || !Array.isArray(alertIds) || alertIds.length === 0) {
      return { success: false };
    }

    await connectToDatabase();
    await AlertModel.updateMany(
      { _id: { $in: alertIds }, userId },
      { $set: { notificationReadAt: new Date() } }
    );

    revalidatePath('/alerts');
    revalidatePath('/markets/india');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('markAlertNotificationsReadAction error:', err);
    return { success: false };
  }
}

export async function deleteAlertAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    await AlertModel.deleteOne({ _id: id, userId });

    revalidatePath('/alerts');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('deleteAlertAction error:', err);
    return { success: false, error: 'Failed to delete alert.' };
  }
}
