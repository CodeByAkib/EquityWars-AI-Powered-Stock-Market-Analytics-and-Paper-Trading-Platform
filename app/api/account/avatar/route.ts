import mongooseDriver from 'mongoose';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function readImageBody(request: Request): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_AVATAR_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks);
}

async function getAuthenticatedUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user ?? null;
}

function matchesImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return (
    mimeType === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  );
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) return Response.json({ error: 'Database unavailable' }, { status: 503 });

  const file = await db
    .collection('profileImages.files')
    .find({ 'metadata.userId': user.id })
    .sort({ uploadDate: -1 })
    .limit(1)
    .next();
  if (!file) return new Response(null, { status: 404 });

  const bucket = new mongooseDriver.mongo.GridFSBucket(db, { bucketName: 'profileImages' });
  const chunks: Buffer[] = [];
  for await (const chunk of bucket.openDownloadStream(file._id)) {
    chunks.push(Buffer.from(chunk));
  }

  return new Response(Buffer.concat(chunks), {
    headers: {
      'Content-Type': String(file.contentType || 'application/octet-stream'),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function PUT(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const mimeType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
  if (!AVATAR_MIME_TYPES.has(mimeType)) {
    return Response.json({ error: 'Choose a JPG, PNG, or WebP image.' }, { status: 415 });
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_AVATAR_BYTES) {
    return Response.json({ error: 'Profile pictures must be 5 MB or smaller.' }, { status: 413 });
  }

  const image = await readImageBody(request);
  if (image === null) {
    return Response.json({ error: 'Profile pictures must be 5 MB or smaller.' }, { status: 413 });
  }
  if (!image.length) {
    return Response.json({ error: 'Profile pictures must be between 1 byte and 5 MB.' }, { status: 413 });
  }
  if (!matchesImageSignature(image, mimeType)) {
    return Response.json({ error: 'The uploaded file is not a valid image of the selected type.' }, { status: 415 });
  }

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) return Response.json({ error: 'Database unavailable' }, { status: 503 });

  const bucket = new mongooseDriver.mongo.GridFSBucket(db, { bucketName: 'profileImages' });
  const previousFiles = await db
    .collection('profileImages.files')
    .find({ 'metadata.userId': user.id }, { projection: { _id: 1 } })
    .toArray();
  const fileId = new mongooseDriver.mongo.ObjectId();
  const upload = bucket.openUploadStreamWithId(fileId, `${user.id}-profile`, {
    contentType: mimeType,
    metadata: { userId: user.id },
  });

  try {
    await new Promise<void>((resolve, reject) => {
      upload.once('error', reject);
      upload.once('finish', resolve);
      upload.end(image);
    });
    await auth.api.updateUser({
      headers: request.headers,
      body: { image: '/api/account/avatar' },
    });
    await Promise.all(previousFiles.map((file) => bucket.delete(file._id)));
    return Response.json({ success: true, image: '/api/account/avatar' });
  } catch (error) {
    await bucket.delete(fileId).catch((cleanupError) => {
      console.error('Failed to clean up uploaded profile image:', cleanupError);
    });
    console.error('Profile image upload failed:', error);
    return Response.json({ error: 'Unable to save the profile picture.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) return Response.json({ error: 'Database unavailable' }, { status: 503 });

  const bucket = new mongooseDriver.mongo.GridFSBucket(db, { bucketName: 'profileImages' });
  const files = await db
    .collection('profileImages.files')
    .find({ 'metadata.userId': user.id }, { projection: { _id: 1 } })
    .toArray();

  try {
    await auth.api.updateUser({ headers: request.headers, body: { image: null } });
    await Promise.all(files.map((file) => bucket.delete(file._id)));
    return Response.json({ success: true });
  } catch (error) {
    console.error('Profile image removal failed:', error);
    return Response.json({ error: 'Unable to remove the profile picture.' }, { status: 500 });
  }
}
