import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { connectToDatabase } from "@/database/mongoose";
import { nextCookies } from "better-auth/next-js";
import { sendEmailVerificationEmail, sendPasswordResetEmail } from "@/lib/nodemailer";
import { GridFSBucket, ObjectId, type Db } from "mongodb";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/account-preferences";

type MongoDbParam = Parameters<typeof mongodbAdapter>[0];

function buildSocialProviders() {
    const providers: Record<string, { clientId: string; clientSecret: string }> = {};

    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
        providers.google = {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        };
    }

    if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
        providers.github = {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
        };
    }

    return Object.keys(providers).length > 0 ? providers : undefined;
}

function createAuthInstance(db: MongoDbParam) {
    const socialProviders = buildSocialProviders();
    const database = db as Db;

    return betterAuth({
        database: mongodbAdapter(db),
        secret: process.env.BETTER_AUTH_SECRET,
        baseURL: process.env.BETTER_AUTH_URL,
        trustedOrigins: [
            "http://localhost:3000",
            "http://192.168.1.33:3000",
            "http://192.168.*.*:3000",
        ],
        emailAndPassword: {
            enabled: true,
            disableSignUp: false,
            requireEmailVerification: false,
            minPasswordLength: 8,
            maxPasswordLength: 128,
            autoSignIn: true,
            sendResetPassword: async ({ user, token }) => {
                const baseUrl = (process.env.BETTER_AUTH_URL || 'http://localhost:3000')
                    .split('#')[0]
                    .trim()
                    .replace(/\/$/, '');
                const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
                await sendPasswordResetEmail({
                    email: user.email,
                    name: user.name || 'Investor',
                    resetUrl,
                });
            },
        },
        emailVerification: {
            sendOnSignUp: false,
            sendVerificationEmail: async ({ user, url }) => {
                await sendEmailVerificationEmail({
                    email: user.email,
                    name: user.name || 'Investor',
                    verificationUrl: url,
                });
            },
        },
        user: {
            additionalFields: {
                phoneNumber: {
                    type: "string",
                    required: false,
                    input: true,
                },
                dateOfBirth: { type: "string", required: false, input: false },
                gender: { type: "string", required: false, input: false },
                maritalStatus: { type: "string", required: false, input: false },
                occupation: { type: "string", required: false, input: false },
                incomeRange: { type: "string", required: false, input: false },
                themePreference: {
                    type: "string",
                    required: false,
                    defaultValue: "dark",
                    input: false,
                },
                notificationPreferences: {
                    type: "string",
                    required: false,
                    defaultValue: JSON.stringify(DEFAULT_NOTIFICATION_PREFERENCES),
                    input: false,
                },
            },
            changeEmail: { enabled: true },
            deleteUser: {
                enabled: true,
                afterDelete: async (user) => {
                    await Promise.all([
                        database.collection("watchlists").deleteMany({ userId: user.id }),
                        database.collection("portfolioholdings").deleteMany({ userId: user.id }),
                        database.collection("alerts").deleteMany({ userId: user.id }),
                        database.collection("papertradingaccounts").deleteMany({ userId: user.id }),
                        database.collection("papertradingorders").deleteMany({ userId: user.id }),
                        database.collection("papertradingpositions").deleteMany({ userId: user.id }),
                        database.collection("papertradingtransactions").deleteMany({ userId: user.id }),
                        database.collection("portfoliosnapshots").deleteMany({ userId: user.id }),
                        database.collection("papertradingresetlogs").deleteMany({ userId: user.id }),
                    ]);

                    const bucket = new GridFSBucket(database, { bucketName: "profileImages" });
                    const files = await database
                        .collection("profileImages.files")
                        .find({ "metadata.userId": user.id }, { projection: { _id: 1 } })
                        .toArray();
                    await Promise.all(
                        files.map((file) => bucket.delete(file._id as ObjectId))
                    );
                },
            },
        },
        ...(socialProviders ? { socialProviders } : {}),
        session: {
            cookieCache: {
                enabled: true,
                maxAge: 5 * 60,
            },
        },
        plugins: [nextCookies()],
    });
}

let authInstance: ReturnType<typeof createAuthInstance> | null = null;

export const getAuth = async () => {
    if (authInstance) return authInstance;

    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;

    if (!db) throw new Error('MongoDB connection not found');

    authInstance = createAuthInstance(db as unknown as MongoDbParam);

    return authInstance;
};

export const auth = await getAuth();
