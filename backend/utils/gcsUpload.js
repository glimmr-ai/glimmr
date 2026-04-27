/**
 * Minimal GCS upload helper for arbitrary buffers (user uploads, etc.).
 *
 * Separate from imageGeneration.js's saveBase64Image so routes that handle
 * multer file buffers can upload directly without the base64 detour. Uses
 * the same lazy-init pattern — Railway may not have bootstrapped
 * GOOGLE_APPLICATION_CREDENTIALS by the time this module first imports.
 */

import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { Storage } from '@google-cloud/storage';

let gcsBucket = null;
let gcsChecked = false;
const GCS_BUCKET_NAME = process.env.GCS_BUCKET_NAME || 'glimmr-generated-images';

function getGcsBucket() {
  if (gcsChecked) return gcsBucket;
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) return null;
  gcsChecked = true;
  try {
    const storage = new Storage();
    gcsBucket = storage.bucket(GCS_BUCKET_NAME);
    console.log(`☁️  gcsUpload: initialized bucket="${GCS_BUCKET_NAME}"`);
  } catch (err) {
    console.warn('⚠️  gcsUpload: init failed:', err.message);
  }
  return gcsBucket;
}

/**
 * Upload a file on disk to GCS under the given subdir and return its public URL.
 * Fails closed — throws if GCS is not available, so callers don't silently
 * fall back to ephemeral local disk (which used to cause user uploads to
 * disappear on every Railway redeploy).
 */
export async function uploadFilePathToGcs(filePath, { subdir = 'uploads', mimeType } = {}) {
  const bucket = getGcsBucket();
  if (!bucket) {
    throw new Error('GCS is not configured — cannot persist uploaded file');
  }

  const ext = path.extname(filePath) || '.jpg';
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const gcsPath = `${subdir}/${filename}`;

  const buffer = fs.readFileSync(filePath);
  const file = bucket.file(gcsPath);
  await file.save(buffer, {
    metadata: { contentType: mimeType || 'image/jpeg' },
    resumable: false,
  });

  return `https://storage.googleapis.com/${GCS_BUCKET_NAME}/${gcsPath}`;
}
