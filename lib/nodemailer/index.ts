import nodemailer from 'nodemailer';
import {
    WELCOME_EMAIL_TEMPLATE,
    NEWS_SUMMARY_EMAIL_TEMPLATE,
    PASSWORD_RESET_EMAIL_TEMPLATE,
    STOCK_ALERT_UPPER_EMAIL_TEMPLATE,
    STOCK_ALERT_LOWER_EMAIL_TEMPLATE,
} from "@/lib/nodemailer/templates";

export const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.NODEMAILER_EMAIL!,
        pass: process.env.NODEMAILER_PASSWORD!,
    }
})

export const sendWelcomeEmail = async ({ email, name, intro }: WelcomeEmailData) => {
    const htmlTemplate = WELCOME_EMAIL_TEMPLATE
        .replace('{{name}}', name)
        .replace('{{intro}}', intro);

    const mailOptions = {
        from: `"EquityWars" <${process.env.NODEMAILER_EMAIL}>`,
        to: email,
        subject: `Welcome to EquityWars - your stock market toolkit is ready!`,
        text: 'Thanks for joining EquityWars',
        html: htmlTemplate,
    }

    await transporter.sendMail(mailOptions);
}

export const sendNewsSummaryEmail = async (
    { email, date, newsContent }: { email: string; date: string; newsContent: string }
): Promise<void> => {
    const htmlTemplate = NEWS_SUMMARY_EMAIL_TEMPLATE
        .replace('{{date}}', date)
        .replace('{{newsContent}}', newsContent);

    const mailOptions = {
        from: `"EquityWars News" <${process.env.NODEMAILER_EMAIL}>`,
        to: email,
        subject: `📈 Market News Summary Today - ${date}`,
        text: `Today's market news summary from EquityWars`,
        html: htmlTemplate,
    };

    await transporter.sendMail(mailOptions);
};

export const sendPasswordResetEmail = async ({
    email,
    name,
    resetUrl,
}: {
    email: string;
    name: string;
    resetUrl: string;
}): Promise<void> => {
    const htmlTemplate = PASSWORD_RESET_EMAIL_TEMPLATE
        .replace('{{name}}', name)
        .replaceAll('{{resetUrl}}', resetUrl);

    const mailOptions = {
        from: `"EquityWars" <${process.env.NODEMAILER_EMAIL}>`,
        to: email,
        subject: 'Reset your EquityWars password',
        text: `Reset your EquityWars password using this link: ${resetUrl}`,
        html: htmlTemplate,
    };

    await transporter.sendMail(mailOptions);
};

export const sendEmailVerificationEmail = async ({
    email,
    name,
    verificationUrl,
}: {
    email: string;
    name: string;
    verificationUrl: string;
}): Promise<void> => {
    const escapeHtml = (value: string) =>
        value.replace(/[&<>"']/g, (character) => {
            const entities: Record<string, string> = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            };
            return entities[character];
        });
    const safeName = escapeHtml(name);
    const safeUrl = escapeHtml(verificationUrl);

    await transporter.sendMail({
        from: `"EquityWars" <${process.env.NODEMAILER_EMAIL}>`,
        to: email,
        subject: 'Verify your EquityWars email address',
        text: `Hello ${name}, verify your new email address using this link: ${verificationUrl}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#0f172a"><h1 style="font-size:22px">Verify your email address</h1><p>Hello ${safeName},</p><p>Confirm this address for your EquityWars account using the link below.</p><p><a href="${safeUrl}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#6366f1;color:#fff;text-decoration:none">Verify email address</a></p><p style="font-size:12px;color:#64748b">If you did not request this change, you can ignore this message.</p></div>`,
    });
};

export const sendStockAlertEmail = async ({
    email,
    symbol,
    company,
    alertType,
    currentPrice,
    targetPrice,
    timestamp,
}: {
    email: string;
    symbol: string;
    company: string;
    alertType: 'upper' | 'lower';
    currentPrice: string;
    targetPrice: string;
    timestamp: string;
}): Promise<void> => {
    const template =
        alertType === 'lower'
            ? STOCK_ALERT_LOWER_EMAIL_TEMPLATE
            : STOCK_ALERT_UPPER_EMAIL_TEMPLATE;
    const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.BETTER_AUTH_URL ||
        'http://localhost:3000';

    const htmlTemplate = template
        .replaceAll('{{symbol}}', symbol)
        .replaceAll('{{company}}', company)
        .replaceAll('{{currentPrice}}', currentPrice)
        .replaceAll('{{targetPrice}}', targetPrice)
        .replaceAll('{{timestamp}}', timestamp)
        .replaceAll('https://stock-market-dev.vercel.app/', `${appUrl.replace(/\/$/, '')}/alerts`);

    const subject =
        alertType === 'lower'
            ? `📉 Price Alert: ${symbol} dropped to ${currentPrice} (Target: ${targetPrice})`
            : `📈 Price Alert: ${symbol} hit ${currentPrice} (Target: ${targetPrice})`;

    await transporter.sendMail({
        from: `"EquityWars Alerts" <${process.env.NODEMAILER_EMAIL}>`,
        to: email,
        subject,
        text: `${symbol} (${company}) triggered your ${alertType === 'lower' ? 'lower' : 'upper'} price alert at ${currentPrice} (Target: ${targetPrice}) on ${timestamp}.`,
        html: htmlTemplate,
    });
};
