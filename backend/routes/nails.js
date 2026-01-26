import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import NailDesign from '../models/NailDesign.js';
import User from '../models/User.js';
import ArtistSubmission from '../models/ArtistSubmission.js';
import { analyzeNailDesign } from '../services/nailVisionAnalysis.js';
import { generateNailDesigns, regenerateNailDesign } from '../services/nailDesignGeneration.js';
import { getNailProductRecommendations } from '../services/nailProductRecommendations.js';
import { searchNailSalons, submitUserSalon } from '../services/salonSearch.js';
import { compressUploadedImages } from '../utils/imageProcessor.js';

const router = express.Router();

// Helper function to normalize complexity values from AI
function normalizeComplexity(value) {
  if (!value) return 'intermediate';

  const normalized = value.toLowerCase().trim();

  // Handle compound values
  if (normalized.includes('beginner')) return 'beginner';
  if (normalized.includes('advanced')) return 'advanced';
  if (normalized.includes('intermediate')) return 'intermediate';

  // Valid single values
  if (['beginner', 'intermediate', 'advanced'].includes(normalized)) {
    return normalized;
  }

  // Default fallback
  return 'intermediate';
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/nails/';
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
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const token = authHeader.replace('Bearer ', '');

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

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

// GET /api/nails/my-designs - Get user's nail design history
router.get('/my-designs', authenticate, async (req, res) => {
  try {
    const designs = await NailDesign.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .select('_id createdAt analysis.nailShape analysis.nailLength analysis.designStyle generatedDesign.primaryImageUrl designOptions.title designOptions.imageUrl designOptions.style')
      .limit(50);

    res.json({
      success: true,
      data: {
        designs: designs.map(d => ({
          _id: d._id,
          createdAt: d.createdAt,
          nailShape: d.analysis?.nailShape,
          nailLength: d.analysis?.nailLength,
          designStyle: d.analysis?.designStyle,
          primaryImage: d.generatedDesign?.primaryImageUrl || d.designOptions?.[0]?.imageUrl,
          title: d.designOptions?.[0]?.title || 'Nail Design',
          style: d.designOptions?.[0]?.style,
          designCount: d.designOptions?.length || 0
        }))
      }
    });
  } catch (error) {
    console.error('Get nail designs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get nail designs'
    });
  }
});

// POST /api/nails/analyze - Upload photos + options + text, return analysis & generated design
router.post('/analyze', authenticate, upload.fields([
  { name: 'photos', maxCount: 5 },
  { name: 'handPhoto', maxCount: 5 },
  { name: 'outfitPhoto', maxCount: 3 }
]), compressUploadedImages(1024, 85), async (req, res) => {
  try {
    console.log('\n💅 === NAIL DESIGN ANALYSIS REQUEST ===');
    console.log(`[User: ${req.userId}]`);

    // Parse request body
    const {
      textDescription,
      predefinedOptions, // JSON string
      userLocation, // JSON string
      generateAllDesigns = 'false'
    } = req.body;

    // Validate text description (required)
    if (!textDescription || textDescription.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Text description is required'
      });
    }

    // Parse JSON fields
    const options = predefinedOptions ? JSON.parse(predefinedOptions) : null;
    const location = userLocation ? JSON.parse(userLocation) : null;

    // Get photo paths
    const photoPaths = req.files?.photos ? req.files.photos.map(file => file.path) : [];
    const handPhotoPaths = req.files?.handPhoto ? req.files.handPhoto.map(file => file.path) : [];
    const outfitPhotoPaths = req.files?.outfitPhoto ? req.files.outfitPhoto.map(file => file.path) : [];

    console.log(`   Photos: ${photoPaths.length}`);
    console.log(`   Hand Photos: ${handPhotoPaths.length}`);
    console.log(`   Outfit Photos: ${outfitPhotoPaths.length}`);
    console.log(`   Text: "${textDescription.substring(0, 50)}..."`);
    console.log(`   Options: ${options ? JSON.stringify(options) : 'none'}`);
    console.log(`   Location: ${location ? `${location.lat}, ${location.lng}` : 'none'}`);

    // Generate session ID
    const sessionId = crypto.randomBytes(16).toString('hex');

    // Step 1: Analyze nail design with AI
    const analysis = await analyzeNailDesign({
      photoPaths,
      handPhotoPaths,
      outfitPhotoPaths,
      textDescription,
      predefinedOptions: options,
      userId: req.userId,
      sessionId
    });

    // Check content safety
    if (!analysis.contentSafe) {
      console.warn(`[User: ${req.userId}] Content safety violation`);
      return res.status(400).json({
        success: false,
        message: 'Content violates safety guidelines',
        moderationFlags: analysis.moderationFlags
      });
    }

    // Step 2: Generate nail design images (only 2 initially for speed)
    // Users can regenerate individual designs if they want more
    const generationResults = await generateNailDesigns(
      analysis.suggestedDesigns,
      {
        generateAll: generateAllDesigns === 'true',
        maxDesigns: 2, // Generate only 2 designs initially (faster UX)
        userId: req.userId,
        sessionId,
        skinAnalysis: analysis.skinAnalysis || null // Pass skin tone info for matching
      }
    );

    // Step 3: Get product recommendations
    const primaryDesign = generationResults.primaryDesign || analysis.suggestedDesigns[0];
    const products = await getNailProductRecommendations({
      nailAnalysis: analysis,
      designOption: primaryDesign,
      userId: req.userId,
      sessionId
    });

    // Step 4: Search for nearby salons (if location provided)
    let salons = [];
    if (location && location.lat && location.lng) {
      try {
        salons = await searchNailSalons({
          lat: location.lat,
          lng: location.lng,
          radiusMiles: location.radius || 25,
          zipCode: location.zipCode || null,
          userId: req.userId,
          sessionId
        });
      } catch (salonError) {
        console.warn(`[User: ${req.userId}] Salon search failed:`, salonError.message);
        // Continue without salons
      }
    }

    // Step 5: Save to database
    const nailDesign = new NailDesign({
      userId: req.userId,
      sessionId,
      inputSources: {
        photos: photoPaths.map(p => ({
          url: p,
          filename: path.basename(p),
          uploadedAt: new Date()
        })),
        handPhoto: handPhotoPaths.length > 0 ? {
          url: handPhotoPaths[0],
          filename: path.basename(handPhotoPaths[0]),
          uploadedAt: new Date()
        } : undefined,
        handPhotos: handPhotoPaths.map(p => ({
          url: p,
          filename: path.basename(p),
          uploadedAt: new Date()
        })),
        outfitPhoto: outfitPhotoPaths.length > 0 ? {
          url: outfitPhotoPaths[0],
          filename: path.basename(outfitPhotoPaths[0]),
          uploadedAt: new Date()
        } : undefined,
        outfitPhotos: outfitPhotoPaths.map(p => ({
          url: p,
          filename: path.basename(p),
          uploadedAt: new Date()
        })),
        predefinedOptions: options,
        textDescription,
        inspirationLinks: []
      },
      analysis: {
        dominantColors: analysis.dominantColors,
        designStyle: primaryDesign.title,
        complexity: normalizeComplexity(primaryDesign.difficultyLevel),
        nailShape: analysis.recommendedNailShape,
        recommendedLength: analysis.recommendedLength,
        techniques: primaryDesign.techniques,
        confidence: analysis.confidence > 1 ? analysis.confidence / 100 : analysis.confidence,
        wearability: primaryDesign.wearability,
        maintenanceLevel: primaryDesign.maintenanceLevel,
        estimatedDuration: primaryDesign.estimatedDuration,
        extractedContext: analysis.extractedContext,
        contentSafe: true,
        moderationFlags: [],
        skinAnalysis: analysis.skinAnalysis || undefined
      },
      generatedDesign: {
        primaryImageUrl: generationResults.primaryDesign?.imageUrl || null,
        alternativeImages: generationResults.alternativeDesigns.map(d => d.imageUrl),
        description: primaryDesign.description,
        styleNotes: [primaryDesign.reasoning],
        difficultyLevel: normalizeComplexity(primaryDesign.difficultyLevel)
      },
      suggestedDesigns: analysis.suggestedDesigns.map((design, index) => ({
        imageUrl: index === 0 ?
          generationResults.primaryDesign?.imageUrl :
          generationResults.alternativeDesigns[index - 1]?.imageUrl || null,
        title: design.title,
        description: design.description,
        reasoning: design.reasoning,
        colorPalette: design.colorPalette,
        techniques: design.techniques,
        difficultyLevel: normalizeComplexity(design.difficultyLevel),
        bestFor: design.bestFor
      })),
      productRecommendations: products,
      salonRecommendations: salons.map(salon => ({
        placeId: salon.placeId,
        name: salon.name,
        rating: salon.rating,
        distance: salon.distance,
        distanceUnit: 'miles',
        coordinates: {
          lat: salon.coordinates?.coordinates?.[1] || salon.coordinates?.lat || 0,
          lng: salon.coordinates?.coordinates?.[0] || salon.coordinates?.lng || 0
        },
        googleMapsUrl: salon.googleMapsUrl,
        address: salon.address,
        phone: salon.phone,
        priceLevel: salon.priceLevel,
        photoUrl: salon.photoUrl,
        isInstagramArtist: salon.isInstagramArtist || false,
        instagramHandle: salon.instagramHandle || null
      })),
      userLocation: location,
      clarifyingQuestions: analysis.clarifyingQuestions || [],
      isPublic: false,
      viewCount: 0
    });

    await nailDesign.save();

    console.log(`✅ Nail design saved: ${nailDesign._id}`);
    console.log('=== NAIL DESIGN ANALYSIS COMPLETE ===\n');

    res.json({
      success: true,
      data: {
        designId: nailDesign._id,
        sessionId,
        analysis: nailDesign.analysis,
        suggestedDesigns: nailDesign.suggestedDesigns,
        generatedDesign: nailDesign.generatedDesign,
        productRecommendations: nailDesign.productRecommendations.slice(0, 10),
        salonRecommendations: nailDesign.salonRecommendations.slice(0, 10),
        clarifyingQuestions: nailDesign.clarifyingQuestions
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Nail analysis error:`, error);
    res.status(500).json({
      success: false,
      message: 'Nail design analysis failed: ' + error.message
    });
  }
});

// GET /api/nails/design/:designId - Get nail design details
router.get('/design/:designId', async (req, res) => {
  try {
    const { designId } = req.params;

    const nailDesign = await NailDesign.findById(designId);

    if (!nailDesign) {
      return res.status(404).json({
        success: false,
        message: 'Nail design not found'
      });
    }

    // Check if public or owner
    const authHeader = req.headers.authorization;
    let isOwner = false;

    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        isOwner = decoded.id === nailDesign.userId.toString();
      } catch (error) {
        // Not authenticated or invalid token
      }
    }

    if (!nailDesign.isPublic && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: nailDesign
    });

  } catch (error) {
    console.error('Get nail design error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get nail design: ' + error.message
    });
  }
});

// POST /api/nails/design/:designId/regenerate - Generate alternative variations
router.post('/design/:designId/regenerate', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0 } = req.body;

    const nailDesign = await NailDesign.findById(designId);

    if (!nailDesign) {
      return res.status(404).json({
        success: false,
        message: 'Nail design not found'
      });
    }

    // Check ownership
    if (nailDesign.userId.toString() !== req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Get the design option to regenerate
    const designOption = nailDesign.suggestedDesigns[designIndex];

    if (!designOption) {
      return res.status(400).json({
        success: false,
        message: 'Invalid design index'
      });
    }

    // Regenerate the design
    const result = await regenerateNailDesign(designOption, {
      userId: req.userId,
      sessionId: nailDesign.sessionId,
      skinAnalysis: nailDesign.analysis?.skinAnalysis || null
    });

    // Update the design
    nailDesign.suggestedDesigns[designIndex].imageUrl = result.imageUrl;
    await nailDesign.save();

    res.json({
      success: true,
      data: {
        imageUrl: result.imageUrl,
        provider: result.provider,
        cost: result.cost
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Regenerate design error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to regenerate design: ' + error.message
    });
  }
});

// GET /api/nails/products/:designId - Get product recommendations for design
router.get('/products/:designId', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;

    const nailDesign = await NailDesign.findById(designId);

    if (!nailDesign) {
      return res.status(404).json({
        success: false,
        message: 'Nail design not found'
      });
    }

    res.json({
      success: true,
      data: nailDesign.productRecommendations
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Get products error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get products: ' + error.message
    });
  }
});

// POST /api/nails/salons/search - Search nearby salons with caching
router.post('/salons/search', authenticate, async (req, res) => {
  try {
    const { location, radius = 25 } = req.body;

    if (!location || !location.lat || !location.lng) {
      return res.status(400).json({
        success: false,
        message: 'Location (lat, lng) is required'
      });
    }

    const salons = await searchNailSalons({
      lat: location.lat,
      lng: location.lng,
      radiusMiles: radius,
      zipCode: location.zipCode || null,
      userId: req.userId
    });

    res.json({
      success: true,
      data: {
        salons,
        total: salons.length
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Salon search error:`, error);
    res.status(500).json({
      success: false,
      message: 'Salon search failed: ' + error.message
    });
  }
});

// POST /api/nails/salons/submit - User-submitted salons
router.post('/salons/submit', authenticate, async (req, res) => {
  try {
    const {
      name,
      address,
      phone,
      websiteUrl,
      lat,
      lng,
      servicesOffered,
      instagramHandle
    } = req.body;

    if (!name || !address || !lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Name, address, and location are required'
      });
    }

    const salon = await submitUserSalon({
      name,
      address,
      phone,
      websiteUrl,
      lat,
      lng,
      servicesOffered,
      instagramHandle,
      userId: req.userId
    });

    res.json({
      success: true,
      data: salon,
      message: 'Salon submitted successfully. It will be reviewed before appearing in search results.'
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Submit salon error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit salon: ' + error.message
    });
  }
});

// GET /api/nails/share/:sessionId - Public shareable page (no auth)
router.get('/share/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const nailDesign = await NailDesign.findOne({ sessionId, isPublic: true });

    if (!nailDesign) {
      return res.status(404).json({
        success: false,
        message: 'Shareable nail design not found or not public'
      });
    }

    // Increment view count
    await nailDesign.incrementViewCount();

    res.json({
      success: true,
      data: {
        design: nailDesign.generatedDesign,
        suggestedDesigns: nailDesign.suggestedDesigns,
        analysis: nailDesign.analysis,
        products: nailDesign.productRecommendations.slice(0, 10),
        salons: nailDesign.salonRecommendations.slice(0, 10),
        viewCount: nailDesign.viewCount
      }
    });

  } catch (error) {
    console.error('Get shareable nail design error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get shareable design: ' + error.message
    });
  }
});

// POST /api/nails/design/:designId/share - Make design public and get shareable link
router.post('/design/:designId/share', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;

    const nailDesign = await NailDesign.findById(designId);

    if (!nailDesign) {
      return res.status(404).json({
        success: false,
        message: 'Nail design not found'
      });
    }

    // Check ownership
    if (nailDesign.userId.toString() !== req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Make public
    nailDesign.isPublic = true;
    await nailDesign.save();

    const shareableLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/share/${nailDesign.sessionId}`;

    res.json({
      success: true,
      data: {
        shareableLink,
        sessionId: nailDesign.sessionId,
        isPublic: true
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Share design error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to share design: ' + error.message
    });
  }
});

// POST /api/nails/artists/submit - Submit Instagram nail artist for approval
router.post('/artists/submit', async (req, res) => {
  try {
    const {
      name,
      instagramHandle,
      location,
      specialties,
      bio,
      portfolioImages,
      availableForMobileService,
      submitterEmail
    } = req.body;

    console.log('📝 Instagram nail artist submission:', { name, instagramHandle });

    // Validation
    if (!name || !instagramHandle) {
      return res.status(400).json({
        success: false,
        message: 'Name and Instagram handle are required'
      });
    }

    // Clean Instagram handle
    const cleanHandle = instagramHandle.replace('@', '').trim();

    // Create and save artist submission to database
    const artistSubmission = new ArtistSubmission({
      name,
      instagramHandle: cleanHandle,
      instagramUrl: `https://instagram.com/${cleanHandle}`,
      location,
      artistType: 'nail_artist',
      specialties: Array.isArray(specialties) ? specialties :
                   (typeof specialties === 'string' ? specialties.split(',').map(s => s.trim()).filter(Boolean) : []),
      bio: bio || '',
      portfolioImages: Array.isArray(portfolioImages) ? portfolioImages : [],
      availableForMobileService: availableForMobileService === true,
      submitterEmail: submitterEmail || null,
      submittedBy: req.userId || null, // If user is logged in
      approved: false // Requires admin approval
    });

    const savedSubmission = await artistSubmission.save();
    console.log('✅ Nail artist submission saved to database:', savedSubmission._id);

    res.json({
      success: true,
      message: 'Thank you! Your artist submission is pending approval. We\'ll review it and add them to our directory soon.',
      submission: {
        id: savedSubmission._id,
        name: savedSubmission.name,
        instagramHandle: savedSubmission.instagramHandle
      }
    });

  } catch (error) {
    console.error('Nail artist submission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit artist: ' + error.message
    });
  }
});

export default router;
