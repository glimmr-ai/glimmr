import express from 'express';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';
import { generateAIOutfitRecommendations, generateAIProductRecommendations, determineAgeGroup } from '../services/aiRecommendations.js';
import { enrichProductsWithAmazon, generateAmazonSearchUrl } from '../services/amazonProducts.js';

const router = express.Router();

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'for', 'of', 'in', 'on',
  'mens', 'womens', 'boys', 'girls', 'unisex',
]);

function tokenize(str) {
  return String(str ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length > 2 && !STOPWORDS.has(t));
}

function attachOutfitImages(outfits, products) {
  if (!Array.isArray(outfits) || !Array.isArray(products) || products.length === 0) {
    return outfits;
  }

  const productsWithImages = products.filter(p => p?.imageUrl);
  if (productsWithImages.length === 0) return outfits;

  const productHaystacks = productsWithImages.map(p => ({
    product: p,
    tokens: new Set([
      ...tokenize(p.name),
      ...tokenize(p.category),
      ...(Array.isArray(p.searchTerms) ? p.searchTerms.flatMap(tokenize) : []),
    ]),
  }));

  return outfits.map(outfit => {
    if (outfit?.imageUrl) return outfit;

    const items = Array.isArray(outfit?.items) ? outfit.items : [];
    let bestMatch = null;
    let bestScore = 0;

    for (const item of items) {
      const itemTokens = tokenize(item);
      if (itemTokens.length === 0) continue;

      for (const { product, tokens } of productHaystacks) {
        const overlap = itemTokens.filter(t => tokens.has(t)).length;
        if (overlap > bestScore) {
          bestScore = overlap;
          bestMatch = product;
        }
      }
    }

    const chosen = bestMatch ?? productsWithImages[0];
    return { ...outfit, imageUrl: chosen.imageUrl };
  });
}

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
    // Locked accounts (pending deletion) can't use their old tokens.
    const user = await User.findById(decoded.id).select('deletion');
    if (!user || user.isPendingDeletion()) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_PENDING_DELETION',
        message: 'This account is scheduled for deletion'
      });
    }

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

    const clothingPreference = Array.isArray(session.clothingPreference) ? session.clothingPreference : [];

    // Generate AI-powered outfit recommendations
    const outfits = await generateAIOutfitRecommendations(session.analysis, req.userId, clothingPreference);

    // Generate AI-powered product recommendations
    const aiProducts = await generateAIProductRecommendations(session.analysis, req.userId, clothingPreference);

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

    // Attach product images to outfits as thumbnails
    const outfitsWithImages = attachOutfitImages(outfits, products);

    // Update session with recommendations
    session.recommendations = {
      outfits: outfitsWithImages,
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

    const outfitsWithImages = attachOutfitImages(outfits, products);

    session.recommendations = {
      outfits: outfitsWithImages,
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
