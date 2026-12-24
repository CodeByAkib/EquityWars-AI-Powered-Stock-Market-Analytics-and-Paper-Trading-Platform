import mongoose from 'mongoose';

export type BetterAuthMongoObjectId = InstanceType<typeof mongoose.mongo.ObjectId>;

export function getBetterAuthUserIdFilter(userId: string): {
  $or: Array<{ _id: string | BetterAuthMongoObjectId }>;
} {
  const filters: Array<{ _id: string | BetterAuthMongoObjectId }> = [{ _id: userId }];

  if (/^[a-f\d]{24}$/i.test(userId)) {
    filters.push({ _id: new mongoose.mongo.ObjectId(userId) });
  }

  return { $or: filters };
}
