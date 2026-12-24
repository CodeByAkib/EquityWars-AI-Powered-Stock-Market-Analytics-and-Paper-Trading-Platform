'use server';

import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { getWatchlistSymbolsByEmail } from '@/lib/actions/watchlist.actions';
import { getNews } from '@/lib/actions/finnhub.actions';
import {
    generateMarketInsightsAction,
    type StructuredAIInsight,
} from '@/lib/actions/ai.actions';
import { sendNewsSummaryEmail } from '@/lib/nodemailer';
import { getFormattedTodayDate } from '@/lib/utils';
import { connectToDatabase } from '@/database/mongoose';
import { parseNotificationPreferences } from '@/lib/account-preferences';
import {
    getBetterAuthUserIdFilter,
    type BetterAuthMongoObjectId,
} from '@/lib/better-auth/user-id';

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildInsightEmailHtml(
    insight: StructuredAIInsight,
    articles: MarketNewsArticle[]
): string {
    const sentimentStyles =
        insight.sentiment === 'Bullish'
            ? { color: '#10B981', bg: '#064E3B', border: '#059669' }
            : insight.sentiment === 'Bearish'
              ? { color: '#FB923C', bg: '#431407', border: '#EA580C' }
              : { color: '#A5B4FC', bg: '#1E1B4B', border: '#4F46E5' };

    const renderListSection = (
        title: string,
        items: string[],
        accentColor: string
    ): string => {
        if (!items || items.length === 0) return '';
        const listItems = items
            .map(
                (item, idx) => `
                <tr>
                    <td style="padding: ${idx === 0 ? '0' : '8px 0 0 0'}; vertical-align: top; width: 16px;">
                        <span style="display: inline-block; width: 6px; height: 6px; border-radius: 999px; background-color: ${accentColor}; margin-top: 7px;"></span>
                    </td>
                    <td style="padding: ${idx === 0 ? '0' : '8px 0 0 0'}; color: #CBD5E1; font-size: 13.5px; line-height: 1.55;">
                        ${escapeHtml(item)}
                    </td>
                </tr>`
            )
            .join('');

        return `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 14px 0 0 0; background-color: #19243B; border: 1px solid #26344F; border-left: 3px solid ${accentColor}; border-radius: 10px;">
            <tr>
                <td style="padding: 16px 18px;">
                    <h3 style="margin: 0 0 10px 0; font-size: 14px; font-weight: 700; color: ${accentColor}; letter-spacing: 0.2px;">
                        ${escapeHtml(title)}
                    </h3>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        ${listItems}
                    </table>
                </td>
            </tr>
        </table>`;
    };

    const topArticles = articles.slice(0, 5);
    const headlinesHtml =
        topArticles.length > 0
            ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 16px 0 0 0; background-color: #19243B; border: 1px solid #26344F; border-radius: 10px;">
            <tr>
                <td style="padding: 18px;">
                    <h3 style="margin: 0 0 14px 0; font-size: 14px; font-weight: 700; color: #F8FAFC; letter-spacing: 0.2px;">
                        Top Market Headlines
                    </h3>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        ${topArticles
                            .map((a, idx) => {
                                const isLast = idx === topArticles.length - 1;
                                return `
                        <tr>
                            <td style="padding: ${idx === 0 ? '0' : '12px'} 0 ${isLast ? '0' : '12px'} 0; ${isLast ? '' : 'border-bottom: 1px solid #26344F;'}">
                                <a href="${escapeHtml(a.url || 'https://equitywars.app')}" target="_blank" rel="noopener noreferrer" style="display: block; color: #F8FAFC; font-size: 13.5px; font-weight: 600; text-decoration: none; line-height: 1.45;">
                                    ${escapeHtml(a.headline)}
                                </a>
                                <p style="margin: 5px 0 0 0; color: #94A3B8; font-size: 11.5px;">
                                    ${escapeHtml(a.source || 'Market News')}
                                </p>
                            </td>
                        </tr>`;
                            })
                            .join('')}
                    </table>
                </td>
            </tr>
        </table>`
            : '';

    return `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #19243B; border: 1px solid #26344F; border-top: 3px solid #6366F1; border-radius: 10px;">
            <tr>
                <td style="padding: 18px 20px;">
                    <p style="margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.7px; color: #94A3B8; font-weight: 600;">
                        Gemini AI Market Insight · ${insight.sourceArticlesCount} Live Articles Analyzed
                    </p>
                    <h2 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 700; color: #F8FAFC; line-height: 1.3;">
                        ${escapeHtml(insight.subject)}
                    </h2>
                    <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; color: ${sentimentStyles.color}; background-color: ${sentimentStyles.bg}; border: 1px solid ${sentimentStyles.border}; margin-bottom: 14px;">
                        Sentiment: ${escapeHtml(insight.sentiment)}
                    </span>
                    <div style="padding: 12px 14px; background-color: #0F172A; border: 1px solid #26344F; border-radius: 8px;">
                        <p style="margin: 0; color: #E2E8F0; font-size: 13.5px; line-height: 1.6;">
                            ${escapeHtml(insight.summary)}
                        </p>
                    </div>
                </td>
            </tr>
        </table>

        ${renderListSection('Bullish Signals', insight.bullishSignals, '#10B981')}
        ${renderListSection('Bearish Signals & Headwinds', insight.bearishSignals, '#EF4444')}

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 14px 0 0 0; background-color: #19243B; border: 1px solid #26344F; border-left: 3px solid #F59E0B; border-radius: 10px;">
            <tr>
                <td style="padding: 16px 18px;">
                    <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: 700; color: #FBBF24; letter-spacing: 0.2px;">
                        Risk Analysis
                    </h3>
                    <p style="margin: 0; color: #CBD5E1; font-size: 13.5px; line-height: 1.55;">
                        ${escapeHtml(insight.riskAnalysis)}
                    </p>
                </td>
            </tr>
        </table>

        ${renderListSection('Important Market Movements', insight.marketMovements, '#38BDF8')}
        ${renderListSection('Key Takeaways', insight.keyInsights, '#818CF8')}
        ${headlinesHtml}
    `;
}

/**
 * Generates and emails an AI-summarized market insight & news digest for the
 * currently signed-in user.
 */
export async function sendDailyNewsDigestForCurrentUser(symbol?: string): Promise<{
    success: boolean;
    message: string;
}> {
    try {
        const session = await auth.api.getSession({ headers: await headers() });
        const email = session?.user?.email;

        if (!email) {
            return { success: false, message: 'You must be signed in to receive the news digest.' };
        }

        const mongoose = await connectToDatabase();
        const userDocument = await mongoose.connection.db
            ?.collection<{
                _id: string | BetterAuthMongoObjectId;
                notificationPreferences?: string;
            }>('user')
            .findOne(getBetterAuthUserIdFilter(session.user.id), {
                projection: { notificationPreferences: 1 },
            });
        if (!parseNotificationPreferences(userDocument?.notificationPreferences).dailyNewsDigest) {
            return { success: false, message: 'Daily market news emails are disabled in your settings.' };
        }

        const cleanSymbol = symbol?.trim().toUpperCase() || undefined;
        const symbols = await getWatchlistSymbolsByEmail(email);

        const [insightRes, indiaArticles] = await Promise.all([
            generateMarketInsightsAction(cleanSymbol),
            getNews(symbols.length > 0 ? symbols : undefined, 'india', 6),
        ]);

        let articles = (indiaArticles || []).slice(0, 6);
        if (articles.length === 0) {
            articles = (await getNews(undefined, 'india', 6)).slice(0, 6);
        }

        if (!insightRes.success || !insightRes.data) {
            return {
                success: false,
                message: insightRes.error || 'Could not generate market insights right now.',
            };
        }

        const newsContent = buildInsightEmailHtml(insightRes.data, articles);

        await sendNewsSummaryEmail({
            email,
            date: getFormattedTodayDate(),
            newsContent,
        });

        return {
            success: true,
            message: `AI Market Insights & News Digest sent to ${email}`,
        };
    } catch (error) {
        console.error('sendDailyNewsDigestForCurrentUser error:', error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Failed to send AI news digest.',
        };
    }
}
