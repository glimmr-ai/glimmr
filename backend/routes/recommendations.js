import express from 'express';
import jwt from 'jsonwebtoken';
import StyleSession from '../models/StyleSession.js';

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

// POST /api/recommendations/generate/:sessionId - Generate recommendations
router.post('/generate/:sessionId', authenticate, async (req, res) => {
  try {
    console.log('📦 Generating recommendations for session:', req.params.sessionId);
    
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

    // Generate recommendations based on analysis
    const recommendations = await generateRecommendations(session.analysis);

    // Update session with recommendations
    session.recommendations = recommendations;
    await session.save();

    console.log('✅ Recommendations generated successfully');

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

// Generate recommendations based on analysis
async function generateRecommendations(analysis) {
  const styleProfile = analysis?.styleProfile || 'Classic';
  const colors = analysis?.dominantColors || ['#2C3E50', '#E74C3C'];

  // Generate outfit recommendations
  const outfits = [
    {
      id: 'outfit-1',
      name: 'Professional Elegance',
      description: `A sophisticated look perfect for your ${styleProfile} style. This outfit combines structure with refinement.`,
      items: ['Tailored blazer', 'Silk blouse', 'High-waisted trousers', 'Leather pumps'],
      occasion: 'Work',
      season: 'Fall',
      imageUrl: null,
      colors: colors.slice(0, 2),
      styleNotes: 'Pair with minimal gold jewelry for a polished finish'
    },
    {
      id: 'outfit-2',
      name: 'Weekend Casual',
      description: 'Relaxed yet put-together for casual outings.',
      items: ['Cashmere sweater', 'Dark jeans', 'White sneakers', 'Crossbody bag'],
      occasion: 'Casual',
      season: 'Spring',
      imageUrl: null,
      colors: colors.slice(0, 2),
      styleNotes: 'Add a scarf for extra style points'
    },
    {
      id: 'outfit-3',
      name: 'Evening Out',
      description: 'Glamorous look for dinner or special events.',
      items: ['Little black dress', 'Statement earrings', 'Strappy heels', 'Clutch'],
      occasion: 'Evening',
      season: 'All',
      imageUrl: null,
      colors: ['#1a1a2e', colors[0] || '#000000'],
      styleNotes: 'A bold lip color completes this look'
    },
    {
      id: 'outfit-4',
      name: 'Smart Casual',
      description: 'Versatile outfit for various occasions.',
      items: ['Button-down shirt', 'Chinos', 'Loafers', 'Leather belt'],
      occasion: 'Smart Casual',
      season: 'Summer',
      imageUrl: null,
      colors: colors.slice(0, 2),
      styleNotes: 'Roll up sleeves for a relaxed vibe'
    }
  ];

  // Generate product recommendations
  const products = [
    {
      id: 'prod-1',
      name: 'Classic Wool Blazer',
      brand: 'Theory',
      price: 425,
      category: 'Outerwear',
      imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400',
      purchaseUrl: '#',
      description: 'Timeless single-breasted blazer in premium wool',
      colors: ['Navy', 'Black', 'Charcoal'],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      rating: 4.8
    },
    {
      id: 'prod-2',
      name: 'Silk Button-Up Blouse',
      brand: 'Equipment',
      price: 280,
      category: 'Tops',
      imageUrl: 'https://images.unsplash.com/photo-1598554747436-c9293d6a588f?w=400',
      purchaseUrl: '#',
      description: 'Luxurious silk blouse with a relaxed fit',
      colors: ['White', 'Ivory', 'Blush'],
      sizes: ['XS', 'S', 'M', 'L'],
      rating: 4.6
    },
    {
      id: 'prod-3',
      name: 'High-Rise Straight Jeans',
      brand: 'Citizens of Humanity',
      price: 198,
      category: 'Bottoms',
      imageUrl: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=400',
      purchaseUrl: '#',
      description: 'Flattering high-rise jeans with a straight leg',
      colors: ['Dark Indigo', 'Light Wash', 'Black'],
      sizes: ['24', '25', '26', '27', '28', '29', '30', '31', '32'],
      rating: 4.7
    },
    {
      id: 'prod-4',
      name: 'Leather Ankle Boots',
      brand: 'Sam Edelman',
      price: 180,
      category: 'Shoes',
      imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      purchaseUrl: '#',
      description: 'Versatile ankle boots with a comfortable block heel',
      colors: ['Black', 'Brown', 'Cognac'],
      sizes: ['5', '6', '7', '8', '9', '10', '11'],
      rating: 4.5
    },
    {
      id: 'prod-5',
      name: 'Cashmere Crewneck Sweater',
      brand: 'Naadam',
      price: 175,
      category: 'Knitwear',
      imageUrl: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400',
      purchaseUrl: '#',
      description: 'Ultra-soft Mongolian cashmere sweater',
      colors: ['Camel', 'Grey', 'Navy', 'Cream'],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      rating: 4.9
    },
    {
      id: 'prod-6',
      name: 'Structured Leather Tote',
      brand: 'Madewell',
      price: 168,
      category: 'Bags',
      imageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400',
      purchaseUrl: '#',
      description: 'Spacious leather tote perfect for work',
      colors: ['Black', 'Brown', 'Tan'],
      sizes: ['One Size'],
      rating: 4.4
    }
  ];

  return {
    outfits,
    products
  };
}

export default router;