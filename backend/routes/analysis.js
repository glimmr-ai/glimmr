import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';
import User from '../models/User.js';
import SystemSettings from '../models/SystemSettings.js';
import { analyzeStyleWithAI } from '../services/visionAnalysis.js';
import { compressUploadedImages, generateImageHash, generateCacheKey } from '../utils/imageProcessor.js';
import { getCachedAnalysis, setCachedAnalysis, checkRateLimit } from '../utils/cache.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed'));
  }
});

// Auth middleware with detailed logging
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    // Extract token
    const token = authHeader.replace('Bearer ', '');

    // Check JWT_SECRET
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if user ID exists in token
    if (!decoded.id) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token structure'
      });
    }

    req.userId = decoded.id;
    
    next();
  } catch (error) {
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please log in again.'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    
    res.status(401).json({
      success: false,
      message: 'Authentication failed: ' + error.message
    });
  }
};

// GET /api/analysis/analyze - Get user's analysis history
router.get('/analyze', authenticate, async (req, res) => {
  try {
    console.log('📋 Fetching analysis history for user:', req.userId);
    
    const sessions = await StyleSession.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(20);

    console.log('✅ Found', sessions.length, 'sessions');

    res.json({
      success: true,
      data: {
        sessions,
        total: sessions.length
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Get analyses error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get analyses: ' + error.message
    });
  }
});

// POST /api/analysis/analyze - Analyze uploaded photos
router.post('/analyze', authenticate, upload.array('photos', 10), compressUploadedImages(1024, 85), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No photos uploaded'
      });
    }

    // Check rate limit (user override > subscription tier > global default)
    const user = await User.findById(req.userId);
    let dailyLimit, windowSeconds, rateLimit = null;
    
    if (user.rateLimitOverride?.enabled && user.rateLimitOverride.dailyLimit) {
      // User-specific override (admin set)
      dailyLimit = user.rateLimitOverride.dailyLimit;
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    } else if (user.subscription?.tier) {
      // Subscription tier
      const tierMap = {
        'free': 'rate_limit_free_daily',
        'premium': 'rate_limit_premium_daily',
        'pro': 'rate_limit_pro_daily'
      };
      const settingKey = tierMap[user.subscription.tier] || 'rate_limit_free_daily';
      dailyLimit = await SystemSettings.getSetting(settingKey, 10);
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    } else {
      // Default to free tier
      dailyLimit = await SystemSettings.getSetting('rate_limit_free_daily', 10);
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    }
    
    // Skip rate limit check for unlimited plans
    if (dailyLimit === -1) {
      console.log('✅ Unlimited plan - skipping rate limit');
    } else {
      rateLimit = await checkRateLimit(req.userId, dailyLimit, windowSeconds);
      if (!rateLimit.allowed) {
        return res.status(429).json({
          success: false,
          message: `Rate limit exceeded. You can analyze ${rateLimit.limit} photos per day. Try again after ${rateLimit.resetAt.toLocaleString()}.`,
          data: {
            limit: rateLimit.limit,
            resetAt: rateLimit.resetAt
          }
        });
      }
    }

    // Get photo paths
    const photoPaths = req.files.map(file => `/uploads/${file.filename}`);

    // Generate cache key from image hashes
    console.log('🔑 Generating cache key...');
    const imageHashes = await Promise.all(
      req.files.map(file => generateImageHash(file.path))
    );
    const cacheKey = generateCacheKey(imageHashes);

    // Check cache first
    const cachedAnalysis = await getCachedAnalysis(cacheKey);
    if (cachedAnalysis) {
      console.log('✅ Using cached analysis');
      
      // Create session with cached results
      const session = new StyleSession({
        userId: req.userId,
        photos: photoPaths,
        analysis: cachedAnalysis,
        status: 'completed'
      });
      await session.save();

      // Update user stats
      await User.findByIdAndUpdate(req.userId, {
        $inc: { 
          'stats.totalSessions': 1,
          'stats.totalPhotos': req.files.length
        },
        $set: { 'stats.lastAnalysis': new Date() }
      });

      return res.status(201).json({
        success: true,
        data: {
          sessionId: session._id,
          analysis: cachedAnalysis,
          cached: true,
          compressionStats: req.compressionStats,
          ...(rateLimit && {
            rateLimit: {
              remaining: rateLimit.remaining,
              limit: rateLimit.limit,
              resetAt: rateLimit.resetAt
            }
          })
        }
      });
    }

    // Perform AI analysis with usage tracking
    console.log('🤖 Starting AI style analysis...');
    
    // Create session first to get ID for tracking
    const session = new StyleSession({
      userId: req.userId,
      photos: photoPaths,
      analysis: {},
      status: 'processing'
    });
    await session.save();
    
    // Perform analysis with tracking
    const analysis = await analyzeStyleWithAI(photoPaths, req.userId, session._id);
    console.log('✅ AI analysis complete');

    // Cache the result
    await setCachedAnalysis(cacheKey, analysis);

    // Update session with results
    session.analysis = analysis;
    session.status = 'completed';
    await session.save();

    // Update user stats
    await User.findByIdAndUpdate(req.userId, {
      $inc: { 
        'stats.totalSessions': 1,
        'stats.totalPhotos': req.files.length
      },
      $set: { 'stats.lastAnalysis': new Date() }
    });

    res.status(201).json({
      success: true,
      data: {
        sessionId: session._id,
        analysis: session.analysis,
        cached: false,
        compressionStats: req.compressionStats,
        ...(rateLimit && {
          rateLimit: {
            remaining: rateLimit.remaining,
            limit: rateLimit.limit,
            resetAt: rateLimit.resetAt
          }
        })
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Analysis error:`, error);
    res.status(500).json({
      success: false,
      message: 'Analysis failed: ' + error.message
    });
  }
});

// GET /api/analysis/session/:sessionId - Get session results
router.get('/session/:sessionId', authenticate, async (req, res) => {
  try {
    const session = await StyleSession.findOne({
      _id: req.params.sessionId,
      userId: req.userId
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    res.json({
      success: true,
      data: {
        session
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Get session error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get session: ' + error.message
    });
  }
});

// POST /api/analysis/session/:sessionId/retry - Retry failed analysis
router.post('/session/:sessionId/retry', authenticate, async (req, res) => {
  try {
    console.log('🔄 Retry analysis request for session:', req.params.sessionId);
    
    const session = await StyleSession.findOne({
      _id: req.params.sessionId,
      userId: req.userId
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Check if retry is warranted (low confidence or failed status)
    const shouldRetry = session.analysis?.confidence < 70 || session.status === 'failed';
    
    if (!shouldRetry) {
      return res.status(400).json({
        success: false,
        message: 'This analysis does not need to be retried. Confidence is already high.',
        data: { currentConfidence: session.analysis?.confidence }
      });
    }

    // Check rate limit (user override > subscription tier > global default)
    const user = await User.findById(req.userId);
    let dailyLimit, windowSeconds, rateLimit = null;
    
    if (user.rateLimitOverride?.enabled && user.rateLimitOverride.dailyLimit) {
      dailyLimit = user.rateLimitOverride.dailyLimit;
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    } else if (user.subscription?.tier) {
      const tierMap = {
        'free': 'rate_limit_free_daily',
        'premium': 'rate_limit_premium_daily',
        'pro': 'rate_limit_pro_daily'
      };
      const settingKey = tierMap[user.subscription.tier] || 'rate_limit_free_daily';
      dailyLimit = await SystemSettings.getSetting(settingKey, 10);
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    } else {
      dailyLimit = await SystemSettings.getSetting('rate_limit_free_daily', 10);
      windowSeconds = await SystemSettings.getSetting('rate_limit_window_seconds', 86400);
    }
    
    if (dailyLimit !== -1) {
      rateLimit = await checkRateLimit(req.userId, dailyLimit, windowSeconds);
      if (!rateLimit.allowed) {
        return res.status(429).json({
          success: false,
          message: `Rate limit exceeded. Try again after ${rateLimit.resetAt.toLocaleString()}.`,
          data: {
            limit: rateLimit.limit,
            resetAt: rateLimit.resetAt
          }
        });
      }
    }

    // Update session status
    session.status = 'processing';
    await session.save();

    // Re-run analysis with existing photos (no re-upload needed)
    console.log('🤖 Re-analyzing with existing photos:', session.photos.length);
    const analysis = await analyzeStyleWithAI(session.photos, req.userId, session._id);
    console.log('✅ Retry analysis complete');

    // Generate cache key and cache the new result
    const fs = await import('fs/promises');
    const imageHashes = await Promise.all(
      session.photos.map(async (photoPath) => {
        const fullPath = path.join(process.cwd(), photoPath.substring(1)); // Remove leading /
        return generateImageHash(fullPath);
      })
    );
    const cacheKey = generateCacheKey(imageHashes);
    await setCachedAnalysis(cacheKey, analysis);

    // Update session with new results
    session.analysis = analysis;
    session.status = 'completed';
    session.retryCount = (session.retryCount || 0) + 1;
    session.lastRetryAt = new Date();
    await session.save();

    res.json({
      success: true,
      message: 'Analysis retried successfully',
      data: {
        session,
        improved: analysis.confidence > (session.analysis?.confidence || 0),
        previousConfidence: session.analysis?.confidence,
        newConfidence: analysis.confidence,
        ...(rateLimit && {
          rateLimit: {
            remaining: rateLimit.remaining,
            limit: rateLimit.limit,
            resetAt: rateLimit.resetAt
          }
        })
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Retry analysis error:`, error);
    res.status(500).json({
      success: false,
      message: 'Retry failed: ' + error.message
    });
  }
});

// DELETE /api/analysis/session/:sessionId - Delete a session
router.delete('/session/:sessionId', authenticate, async (req, res) => {
  try {
    const session = await StyleSession.findOneAndDelete({
      _id: req.params.sessionId,
      userId: req.userId
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Delete associated files
    session.photos.forEach(photoPath => {
      const fullPath = path.join(process.cwd(), photoPath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    });

    res.json({
      success: true,
      message: 'Session deleted successfully'
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Delete session error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete session: ' + error.message
    });
  }
});

export default router;
