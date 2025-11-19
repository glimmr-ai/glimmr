import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';
import User from '../models/User.js';
import { analyzeStyleWithAI } from '../services/visionAnalysis.js';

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

// Auth middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// POST /api/analysis/analyze - Analyze uploaded photos
router.post('/analyze', authenticate, upload.array('photos', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No photos uploaded'
      });
    }

    // Get photo paths
    const photoPaths = req.files.map(file => `/uploads/${file.filename}`);

    // Perform AI analysis using Claude Vision
    console.log('🤖 Starting AI style analysis...');
    const analysis = await analyzeStyleWithAI(photoPaths);
    console.log('✅ AI analysis complete');

    // Create style session
    const session = new StyleSession({
      userId: req.userId,
      photos: photoPaths,
      analysis: analysis,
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

    res.status(201).json({
      success: true,
      data: {
        sessionId: session._id,
        analysis: session.analysis
      }
    });
  } catch (error) {
    console.error('Analysis error:', error);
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
    console.error('Get session error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get session: ' + error.message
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
    console.error('Delete session error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete session: ' + error.message
    });
  }
});

export default router;