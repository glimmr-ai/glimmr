import sharp from 'sharp';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

/**
 * Compress and optimize images for AI analysis
 * Reduces image size by 50-70% while maintaining quality
 */
export async function compressImage(filePath, maxDimension = 1024, quality = 85) {
  try {
    // .rotate() with no args applies EXIF orientation and strips the tag.
    // Must run before .resize() or iPhone photos come out sideways because
    // resize drops EXIF but doesn't bake the rotation into pixels.
    const imageBuffer = await sharp(filePath)
      .rotate()
      .resize(maxDimension, maxDimension, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();

    // Overwrite original file with compressed version
    await fs.writeFile(filePath, imageBuffer);
    
    const stats = await fs.stat(filePath);
    return {
      size: stats.size,
      compressed: true
    };
  } catch (error) {
    console.error('Image compression error:', error);
    throw error;
  }
}

/**
 * Generate hash for image file (for caching)
 */
export async function generateImageHash(filePath) {
  const buffer = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Generate cache key from multiple image hashes
 */
export function generateCacheKey(imageHashes) {
  const combined = imageHashes.sort().join('-');
  return crypto.createHash('sha256').update(combined).digest('hex');
}

/**
 * Middleware to compress uploaded images
 */
export function compressUploadedImages(maxDimension = 1024, quality = 85) {
  return async (req, res, next) => {
    if (!req.files) {
      return next();
    }

    try {
      // Handle both single array and fields object
      const allFiles = Array.isArray(req.files)
        ? req.files
        : Object.values(req.files).flat();

      if (allFiles.length === 0) {
        return next();
      }

      console.log('📦 Compressing', allFiles.length, 'images...');
      const startTime = Date.now();
      let totalOriginalSize = 0;
      let totalCompressedSize = 0;

      for (const file of allFiles) {
        const originalStats = await fs.stat(file.path);
        totalOriginalSize += originalStats.size;

        const result = await compressImage(file.path, maxDimension, quality);
        totalCompressedSize += result.size;
      }

      const compressionRatio = ((1 - totalCompressedSize / totalOriginalSize) * 100).toFixed(1);
      const timeTaken = Date.now() - startTime;

      console.log('✅ Compression complete:');
      console.log(`   Original: ${(totalOriginalSize / 1024).toFixed(1)} KB`);
      console.log(`   Compressed: ${(totalCompressedSize / 1024).toFixed(1)} KB`);
      console.log(`   Saved: ${compressionRatio}% in ${timeTaken}ms`);

      // Add compression info to request
      req.compressionStats = {
        originalSize: totalOriginalSize,
        compressedSize: totalCompressedSize,
        compressionRatio: parseFloat(compressionRatio),
        timeTaken
      };

      next();
    } catch (error) {
      console.error('Compression middleware error:', error);
      // Don't fail the request if compression fails
      next();
    }
  };
}
