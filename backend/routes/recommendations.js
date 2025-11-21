import express from 'express';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';
import { generateAIOutfitRecommendations, generateAIProductRecommendations } from '../services/aiRecommendations.js';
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
    console.log('\n📦 ====================================');
    console.log('📦 Generating AI recommendations');
    console.log('📦 Session:', req.params.sessionId);
    console.log('📦 ====================================\n');
    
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

    // DEBUG: Log the complete analysis data being used
    console.log('📊 === ANALYSIS DATA FROM DATABASE ===');
    console.log('   Gender:', session.analysis.gender || 'NOT SET');
    console.log('   Style Profile:', session.analysis.styleProfile || 'NOT SET');
    console.log('   Skin Tone:', session.analysis.skinTone || 'NOT SET');
    console.log('   Season Type:', session.analysis.seasonType || 'NOT SET');
    console.log('   Body Type:', session.analysis.bodyType || 'NOT SET');
    console.log('   Features:', JSON.stringify(session.analysis.features || {}, null, 2));
    console.log('   Dominant Colors:', session.analysis.dominantColors || []);
    console.log('==========================================\n');

    // Generate AI-powered outfit recommendations
    console.log('👗 Generating outfit recommendations...');
    const outfits = await generateAIOutfitRecommendations(session.analysis);

    // Generate AI-powered product recommendations
    console.log('🛍️ Generating product recommendations...');
    const aiProducts = await generateAIProductRecommendations(session.analysis);

    // Enrich products with Amazon data (prices, images, links)
    console.log('🔗 Enriching with Amazon data...');
    let products;
    try {
      products = await enrichProductsWithAmazon(aiProducts);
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

    console.log('\n✅ ====================================');
    console.log('✅ AI recommendations generated successfully');
    console.log(`   - ${outfits.length} outfits`);
    console.log(`   - ${products.length} products`);
    console.log('✅ ====================================\n');

    res.json({
      success: true,
      data: {
        session
      }
    });
  } catch (error) {
    console.error('Generate recommendations error:', error);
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
    console.error('Get recommendations error:', error);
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
    const outfits = await generateAIOutfitRecommendations(session.analysis);
    const aiProducts = await generateAIProductRecommendations(session.analysis);
    
    let products;
    try {
      products = await enrichProductsWithAmazon(aiProducts);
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
    console.error('Refresh recommendations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refresh recommendations: ' + error.message
    });
  }
});

export default router;
