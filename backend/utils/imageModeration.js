/**
 * Image content moderation using Google Cloud Vision SafeSearch.
 *
 * Runs on every uploaded image at the boundary of the API, BEFORE the file
 * is treated as committed. Anything that fails is deleted from disk
 * immediately so we never persist policy-violating bytes (especially
 * relevant for CSAM and revenge-porn liability).
 *
 * SafeSearch returns 5 likelihood values:
 *   adult, racy, violence, medical, spoof
 *
 * Each value is one of: UNKNOWN, VERY_UNLIKELY, UNLIKELY, POSSIBLE, LIKELY,
 * VERY_LIKELY. Our policy is to reject:
 *   - adult    >= LIKELY      (sexual / explicit nudity)
 *   - violence >= LIKELY      (graphic violence, weapons, blood)
 *   - racy     >= VERY_LIKELY (suggestive — leave room for legitimate
 *                              swimwear / bridal photography)
 *
 * If Vision is unavailable for any reason we FAIL CLOSED — we'd rather
 * temporarily block uploads than let unmoderated images through.
 */

import fs from 'fs';
import { ImageAnnotatorClient } from '@google-cloud/vision';

let visionClient = null;
let visionChecked = false;

function getVisionClient() {
  if (visionChecked) return visionClient;
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) return null; // try again later
  visionChecked = true;
  try {
    visionClient = new ImageAnnotatorClient();
    console.log('☁️  Cloud Vision SafeSearch initialized');
  } catch (err) {
    console.warn('⚠️  Cloud Vision init failed:', err.message);
  }
  return visionClient;
}

const LIKELIHOOD_RANK = {
  UNKNOWN: 0,
  VERY_UNLIKELY: 1,
  UNLIKELY: 2,
  POSSIBLE: 3,
  LIKELY: 4,
  VERY_LIKELY: 5,
};

function rank(value) {
  return LIKELIHOOD_RANK[value] ?? 0;
}

/**
 * Check a single image file path with SafeSearch.
 * Returns { safe: boolean, category?: string, reason?: string, scores?: object }
 */
export async function moderateImageFile(filePath) {
  const client = getVisionClient();
  if (!client) {
    // Fail closed: if SafeSearch isn't available, reject so we don't
    // accidentally let unmoderated content through.
    return {
      safe: false,
      category: 'service_unavailable',
      reason: 'Image moderation service is temporarily unavailable. Please try again later.',
    };
  }

  try {
    const [result] = await client.safeSearchDetection(filePath);
    const detection = result?.safeSearchAnnotation;
    if (!detection) {
      return {
        safe: false,
        category: 'check_failed',
        reason: 'Could not verify image content. Please try a different photo.',
      };
    }

    const adult = detection.adult;
    const racy = detection.racy;
    const violence = detection.violence;
    const medical = detection.medical;
    const spoof = detection.spoof;

    if (rank(adult) >= LIKELIHOOD_RANK.LIKELY) {
      return {
        safe: false,
        category: 'adult',
        reason: 'Photo appears to contain explicit or nude content, which is not allowed.',
        scores: { adult, racy, violence, medical, spoof },
      };
    }
    if (rank(violence) >= LIKELIHOOD_RANK.LIKELY) {
      return {
        safe: false,
        category: 'violence',
        reason: 'Photo appears to contain violent or graphic content, which is not allowed.',
        scores: { adult, racy, violence, medical, spoof },
      };
    }
    if (rank(racy) >= LIKELIHOOD_RANK.VERY_LIKELY) {
      return {
        safe: false,
        category: 'racy',
        reason: 'Photo appears to be sexually suggestive, which is not allowed.',
        scores: { adult, racy, violence, medical, spoof },
      };
    }

    return { safe: true, scores: { adult, racy, violence, medical, spoof } };
  } catch (err) {
    console.error('SafeSearch error:', err.message);
    // Fail closed on errors as well.
    return {
      safe: false,
      category: 'check_failed',
      reason: 'Could not verify image content. Please try a different photo.',
    };
  }
}

/**
 * Detect whether at least one face is visible in an image file.
 * Used to gate style-analysis uploads so we never try to analyze a photo
 * that has no person in it (which used to cause Gemini to hallucinate
 * face shape, hair color, etc., or return enum values the schema rejects).
 *
 * Returns { hasFace: boolean, faceCount: number, error?: string }.
 * On any Vision error, falls back to { hasFace: false, error } — the
 * caller decides whether to fail closed or pass through.
 */
export async function detectFacesInImage(filePath) {
  const client = getVisionClient();
  if (!client) {
    return { hasFace: false, faceCount: 0, error: 'vision_unavailable' };
  }
  try {
    const [result] = await client.faceDetection(filePath);
    const faces = result?.faceAnnotations || [];
    return { hasFace: faces.length > 0, faceCount: faces.length };
  } catch (err) {
    console.error('Face detection error:', err.message);
    return { hasFace: false, faceCount: 0, error: err.message };
  }
}

/**
 * Check every uploaded file across the multer req.files object. Deletes
 * rejected files from disk immediately so we never persist them.
 *
 * @param {object} reqFiles - the multer req.files object (fields → arrays)
 * @returns {Promise<{safe: boolean, category?: string, reason?: string}>}
 */
export async function moderateUploadedFiles(reqFiles) {
  if (!reqFiles || typeof reqFiles !== 'object') return { safe: true };

  const allFiles = [];
  for (const fieldFiles of Object.values(reqFiles)) {
    if (Array.isArray(fieldFiles)) allFiles.push(...fieldFiles);
  }
  if (allFiles.length === 0) return { safe: true };

  // Run all image checks in parallel for speed.
  const results = await Promise.all(
    allFiles.map((file) =>
      moderateImageFile(file.path).then((r) => ({ file, result: r }))
    )
  );

  const failure = results.find((r) => !r.result.safe);
  if (failure) {
    // Delete ALL uploaded files in this request — we don't want partial
    // persistence, and the user has to retry the whole batch anyway.
    for (const { file } of results) {
      try {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      } catch (e) {
        console.warn('Failed to delete rejected upload:', file.path, e.message);
      }
    }
    return failure.result;
  }

  return { safe: true };
}
