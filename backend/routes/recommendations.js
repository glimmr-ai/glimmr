import express from 'express';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';
import User from '../models/User.js';
import { generateAIOutfitRecommendations, generateAIProductRecommendations, determineAgeGroup } from '../services/aiRecommendations.js';
import { enrichProductsWithAmazon, generateAmazonSearchUrl } from '../services/amazonProducts.js';

const router = express.Router();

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

// POST /api/recommendations/generate/:sessionId - Generate AI recommendations
router.post('/generate/:sessionId', authenticate, async (req, res) => {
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

    if (!session.analysis) {
      return res.status(400).json({
        success: false,
        message: 'Session has no analysis data'
      });
    }

    // Fetch user's clothing preference to inject into prompts.
    // No preference = Western default (existing behavior unchanged).
    const user = await User.findById(req.userId);
    const clothingPref = user?.profile?.preferences?.clothingPreference || [];
    const occasion = session.occasion || null;

    // Generate AI-powered outfit recommendations
    const outfits = await generateAIOutfitRecommendations(session.analysis, req.userId, { clothingPreference: clothingPref, occasion });

    // Generate AI-powered product recommendations
    const aiProducts = await generateAIProductRecommendations(session.analysis, req.userId, { clothingPreference: clothingPref });

    // Enrich products with Amazon data (prices, images, links)
    let products;
    try {
      const gender = session.analysis?.gender || null;
      const ageGroup = determineAgeGroup(session.analysis);
      products = await enrichProductsWithAmazon(aiProducts, gender, ageGroup);
    } catch (error) {
      console.error('Amazon enrichment failed, using AI products:', error.message);
      // Add Amazon search links as fallback
      products = aiProducts.map(product => ({
        ...product,
        purchaseUrl: generateAmazonSearchUrl(product.searchTerms?.[0] || product.name),
        price: null,
        imageUrl: null
      }));
    }

    // Update session with recommendations
    session.recommendations = {
      outfits,
      products,
      generatedAt: new Date()
    };
    await session.save();

    res.json({
      success: true,
      data: {
        session
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Generate recommendations error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate recommendations: ' + error.message
    });
  }
});

// GET /api/recommendations/:sessionId - Get recommendations for a session
router.get('/:sessionId', authenticate, async (req, res) => {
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
        recommendations: session.recommendations
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Get recommendations error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recommendations: ' + error.message
    });
  }
});

// POST /api/recommendations/refresh/:sessionId - Regenerate recommendations
router.post('/refresh/:sessionId', authenticate, async (req, res) => {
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

    // DEBUG: Log analysis data
    console.log('\n📊 === REFRESH: Analysis Data ===');
    console.log('   Gender:', session.analysis?.gender || 'NOT SET');
    console.log('================================\n');

    // Clear existing recommendations
    session.recommendations = undefined;
    await session.save();

    // Regenerate
    const outfits = await generateAIOutfitRecommendations(session.analysis, req.userId);
    const aiProducts = await generateAIProductRecommendations(session.analysis, req.userId);
    
    let products;
    try {
      const gender = session.analysis?.gender || null;
      const ageGroup = determineAgeGroup(session.analysis);
      products = await enrichProductsWithAmazon(aiProducts, gender, ageGroup);
    } catch {
      products = aiProducts.map(product => ({
        ...product,
        purchaseUrl: generateAmazonSearchUrl(product.searchTerms?.[0] || product.name)
      }));
    }

    session.recommendations = {
      outfits,
      products,
      generatedAt: new Date()
    };
    await session.save();

    res.json({
      success: true,
      data: {
        session
      }
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Refresh recommendations error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to refresh recommendations: ' + error.message
    });
  }
});

export default router;
