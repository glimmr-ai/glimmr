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
import { editImageWithGemini } from '../services/imageGeneration.js';
import { getNailProductRecommendations } from '../services/nailProductRecommendations.js';
import { searchNailSalons, submitUserSalon } from '../services/salonSearch.js';
import { compressUploadedImages } from '../utils/imageProcessor.js';
import { moderateFields, capCustomText, MAX_CUSTOM_TEXT_LENGTH } from '../utils/contentModeration.js';
import { moderateUploadedFiles } from '../utils/imageModeration.js';

const router = express.Router();

/**
 * Rewrite image URLs to use the current BACKEND_URL.
 * Fixes old records that stored http://localhost:5000 or other stale origins.
 */
function fixImageUrl(url) {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('storage.googleapis.com/')) return url;
  const uploadsMatch = url.match(/\/uploads\/generated\/.+/);
  if (!uploadsMatch) return url;
  const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5001}`;
  return `${backendUrl}${uploadsMatch[0]}`;
}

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
          primaryImage: fixImageUrl(d.generatedDesign?.primaryImageUrl || d.designOptions?.[0]?.imageUrl),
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
  { name: 'outfitPhoto', maxCount: 5 }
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

    // Cap and run our expanded moderation on the user-supplied text BEFORE
    // we spend time/money on AI analysis. The vision analysis pipeline still
    // runs its own check (defense in depth).
    const cappedTextDescription = capCustomText(textDescription, 2000);
    const earlyModeration = moderateFields([cappedTextDescription]);
    if (!earlyModeration.safe) {
      console.warn(`[User: ${req.userId}] Nail create blocked (${earlyModeration.category})`);
      return res.status(400).json({
        success: false,
        message: earlyModeration.reason,
        category: earlyModeration.category,
      });
    }

    // Image moderation: run Cloud Vision SafeSearch on every uploaded photo
    // BEFORE we hand it off to the AI pipeline or persist anything. Rejected
    // uploads are deleted from disk inside moderateUploadedFiles. This is
    // the boundary where we keep CSAM/explicit/violent imagery out.
    const imageModeration = await moderateUploadedFiles(req.files);
    if (!imageModeration.safe) {
      console.warn(`[User: ${req.userId}] Nail upload blocked (${imageModeration.category})`);
      return res.status(400).json({
        success: false,
        message: imageModeration.reason,
        category: imageModeration.category,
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
        confidence: analysis.confidence, // Already normalized to 0-1 range in service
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

    // Fix image URLs for current environment
    const fixed = nailDesign.toObject ? nailDesign.toObject() : { ...nailDesign };
    if (fixed.generatedDesign) {
      fixed.generatedDesign.primaryImageUrl = fixImageUrl(fixed.generatedDesign.primaryImageUrl);
      if (Array.isArray(fixed.generatedDesign.alternativeImages)) {
        fixed.generatedDesign.alternativeImages = fixed.generatedDesign.alternativeImages.map(fixImageUrl);
      }
    }
    if (Array.isArray(fixed.designOptions)) {
      fixed.designOptions = fixed.designOptions.map(d => ({
        ...d,
        imageUrl: fixImageUrl(d.imageUrl),
      }));
    }
    if (Array.isArray(fixed.suggestedDesigns)) {
      fixed.suggestedDesigns = fixed.suggestedDesigns.map(d => ({
        ...d,
        imageUrl: fixImageUrl(d.imageUrl),
      }));
    }

    res.json({
      success: true,
      data: fixed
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

    // Save current version to edit history before overwriting
    if (designOption.imageUrl) {
      if (!nailDesign.suggestedDesigns[designIndex].editHistory) {
        nailDesign.suggestedDesigns[designIndex].editHistory = [];
      }
      nailDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'regenerate',
        createdAt: new Date(),
      });
    }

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

// POST /api/nails/design/:designId/customize - Edit nail design with Gemini image editing
router.post('/design/:designId/customize', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0, customization } = req.body;

    console.log(`\n💅 Nail Design Studio customization request`);
    console.log(`   Design ID: ${designId}, Index: ${designIndex}`);
    console.log(`   Customization:`, JSON.stringify(customization).substring(0, 300));

    const nailDesign = await NailDesign.findById(designId);
    if (!nailDesign) {
      return res.status(404).json({ success: false, message: 'Nail design not found' });
    }
    if (nailDesign.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const designOption = nailDesign.suggestedDesigns[designIndex];
    if (!designOption) {
      return res.status(400).json({ success: false, message: 'Invalid design index' });
    }
    if (!designOption.imageUrl) {
      return res.status(400).json({ success: false, message: 'Design has no image to edit' });
    }

    // Cap and moderate user-supplied free text and zone values before they
    // reach the image editor. The provider safety filters are still the main
    // backstop, but this is the first line of defense.
    if (customization && typeof customization === 'object') {
      customization.customText = capCustomText(customization.customText, MAX_CUSTOM_TEXT_LENGTH);
    }
    const moderationFields = [
      customization?.customText,
      ...(Array.isArray(customization?.styles) ? customization.styles : []),
      ...Object.values(customization?.zones || {}).flat().filter(v => typeof v === 'string'),
    ];
    const moderation = moderateFields(moderationFields);
    if (!moderation.safe) {
      console.warn(`[User: ${req.userId}] Nail customize blocked (${moderation.category}): "${(customization?.customText || '').substring(0, 100)}"`);
      return res.status(400).json({
        success: false,
        message: moderation.reason,
        category: moderation.category,
      });
    }

    const editPrompt = buildNailEditPrompt(designOption, customization);
    console.log(`   Edit prompt (first 200 chars): "${editPrompt.substring(0, 200)}..."`);

    console.log(`   ✏️ Using Gemini image editing on existing nail design`);
    const newImageUrl = await editImageWithGemini(designOption.imageUrl, editPrompt);

    // Save current version to edit history before overwriting
    if (designOption.imageUrl) {
      if (!nailDesign.suggestedDesigns[designIndex].editHistory) {
        nailDesign.suggestedDesigns[designIndex].editHistory = [];
      }
      nailDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'customize',
        customization,
        createdAt: new Date(),
      });
    }

    // Update the design with the edited image
    nailDesign.suggestedDesigns[designIndex].imageUrl = newImageUrl;
    nailDesign.suggestedDesigns[designIndex].provider = 'vertex';

    // Update metadata based on customization (heuristic baseline)
    const updatedMeta = buildNailMetadataUpdate(designOption, customization);
    Object.assign(nailDesign.suggestedDesigns[designIndex], updatedMeta);

    // Then ask Gemini to rewrite title + description so they match the new image.
    // The heuristic just appends "Customized with: ..." which leaves stale copy
    // (e.g. "Little Ladybugs" with a unicorn image). Best-effort — fall back silently.
    try {
      const regenerated = await regenerateNailTitleAndDescription(
        nailDesign.suggestedDesigns[designIndex],
        customization
      );
      if (regenerated?.title) nailDesign.suggestedDesigns[designIndex].title = regenerated.title;
      if (regenerated?.description) nailDesign.suggestedDesigns[designIndex].description = regenerated.description;
      if (regenerated?.reasoning) nailDesign.suggestedDesigns[designIndex].reasoning = regenerated.reasoning;
    } catch (e) {
      console.warn('   ⚠️ Title/description regeneration failed, keeping heuristic copy:', e.message);
    }

    await nailDesign.save();

    console.log(`✅ Nail Design Studio customization complete`);

    res.json({
      success: true,
      data: {
        imageUrl: newImageUrl,
        alternativeImages: [],
        provider: 'vertex',
        updatedDesign: nailDesign.suggestedDesigns[designIndex],
      },
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Nail customize error:`, error);
    res.status(500).json({ success: false, message: 'Customization failed: ' + error.message });
  }
});

// POST /api/nails/design/:designId/restore - Restore a previous version from edit history
router.post('/design/:designId/restore', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0, historyIndex } = req.body;

    const nailDesign = await NailDesign.findById(designId);
    if (!nailDesign) {
      return res.status(404).json({ success: false, message: 'Nail design not found' });
    }
    if (nailDesign.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const designOption = nailDesign.suggestedDesigns[designIndex];
    if (!designOption) {
      return res.status(400).json({ success: false, message: 'Invalid design index' });
    }

    const history = designOption.editHistory || [];
    if (historyIndex < 0 || historyIndex >= history.length) {
      return res.status(400).json({ success: false, message: 'Invalid history index' });
    }

    const versionToRestore = history[historyIndex];

    // Save current version to history before restoring
    if (designOption.imageUrl) {
      nailDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'restore',
        createdAt: new Date(),
      });
    }

    // Restore the old version
    nailDesign.suggestedDesigns[designIndex].imageUrl = versionToRestore.imageUrl;
    nailDesign.suggestedDesigns[designIndex].provider = versionToRestore.provider || 'unknown';
    await nailDesign.save();

    console.log(`✅ Restored nail design ${designIndex} to version from ${versionToRestore.createdAt}`);

    res.json({
      success: true,
      data: {
        imageUrl: versionToRestore.imageUrl,
        provider: versionToRestore.provider,
      },
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Nail restore error:`, error);
    res.status(500).json({ success: false, message: 'Restore failed: ' + error.message });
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

/**
 * Build an edit prompt for nail design customization via Gemini image editing.
 */
function buildNailEditPrompt(originalDesign, customization) {
  const { zones = {}, shape = '', finish = '', length = '', styles = [], customText = '' } = customization || {};

  const ART_LABELS = {
    french: 'French tip',
    ombre: 'ombre/gradient blend',
    marble: 'marble swirl pattern',
    floral: 'floral nail art',
    geometric: 'geometric pattern',
    glitter: 'glitter/sparkle',
    chrome: 'chrome mirror finish',
    matte: 'matte finish',
    rhinestones: 'rhinestone/gem embellishments',
    foil: 'metallic foil accents',
    abstract: 'abstract art pattern',
    animal_print: 'animal print (leopard/zebra)',
    stars: 'stars and celestial motifs',
    hearts: 'heart designs',
    stripes: 'stripe pattern',
    dots: 'dot pattern',
    swirls: 'swirl/scroll design',
    negative_space: 'negative space design',
    cat_eye: 'cat eye magnetic effect',
    holographic: 'holographic rainbow effect',
    butterfly: 'butterfly motif',
    lace: 'lace pattern',
    minimalist_line: 'fine line minimalist art',
  };

  const resolveArtLabel = (a) => {
    if (a.startsWith('custom:')) return a.replace('custom:', '').trim();
    return ART_LABELS[a] || a;
  };

  const ZONE_LABELS = {
    thumb: 'thumb nail',
    index: 'index finger nail',
    middle: 'middle finger nail',
    ring: 'ring finger nail',
    pinky: 'pinky nail',
    tips: 'nail tips (free edge) of all nails',
    base: 'nail base (near cuticle) of all nails',
    all_nails: 'all nails',
  };

  const SHAPE_LABELS = {
    round: 'round shape',
    square: 'square shape',
    oval: 'oval shape',
    almond: 'almond shape',
    stiletto: 'stiletto/pointed shape',
    coffin: 'coffin/ballerina shape',
    squoval: 'squoval (square-oval) shape',
  };

  const FINISH_LABELS = {
    glossy: 'glossy high-shine finish',
    matte: 'matte flat finish',
    shimmer: 'shimmer/subtle sparkle finish',
    chrome: 'chrome mirror-like metallic finish',
    glitter: 'glitter particle finish',
    holographic: 'holographic rainbow-shift finish',
  };

  const LENGTH_LABELS = {
    natural: 'natural short length (close to fingertip)',
    short: 'short length (slightly past fingertip)',
    medium: 'medium length',
    long: 'long dramatic length',
    extra_long: 'extra long maximum length',
  };

  const STYLE_LABELS = {
    classic: 'classic elegant',
    minimalist: 'minimalist',
    maximalist: 'maximalist/bold',
    bridal: 'bridal/wedding',
    party: 'party/glam',
    everyday: 'everyday casual',
    artistic: 'artistic/creative',
    gothic: 'gothic/dark',
    kawaii: 'kawaii/cute',
    vintage: 'vintage/retro',
  };

  const modifications = [];

  if (shape) {
    modifications.push(`Change nail shape to: ${SHAPE_LABELS[shape] || shape}`);
  }

  if (length) {
    modifications.push(`Change nail length to: ${LENGTH_LABELS[length] || length}`);
  }

  if (finish) {
    modifications.push(`Change nail finish to: ${FINISH_LABELS[finish] || finish}`);
  }

  if (styles.length > 0) {
    const styleNames = styles.map(s => STYLE_LABELS[s] || s).join(', ');
    modifications.push(`Change overall style to: ${styleNames}`);
  }

  // Per-nail zone art
  const zoneEntries = Object.entries(zones).filter(([, arts]) => arts.length > 0);
  const editedZoneNames = [];
  if (zoneEntries.length > 0) {
    for (const [zoneId, arts] of zoneEntries) {
      const zoneName = ZONE_LABELS[zoneId] || zoneId;
      editedZoneNames.push(zoneName);
      const artNames = arts.map(a => resolveArtLabel(a)).join(', ');
      modifications.push(`On the ${zoneName}: apply ${artNames}`);
    }
  }

  if (customText.trim()) {
    modifications.push(`USER'S EXACT INSTRUCTION (follow PRECISELY — if they say "left" they mean ONLY the left hand, do NOT touch the right, and vice versa): ${customText.trim()}`);
  }

  if (modifications.length === 0) {
    return 'Regenerate this exact same nail design with no changes. Keep everything identical.';
  }

  const modList = modifications.map((m, i) => `${i + 1}. ${m}`).join('\n');

  const preservationNote = editedZoneNames.length > 0
    ? `CRITICAL PRESERVATION RULES:
- ONLY modify the ${editedZoneNames.join(' and ')}. Every other nail must be PIXEL-PERFECT identical to the original.
- Do NOT change the skin tone, hand pose, lighting, shadows, background, or camera angle AT ALL.
- The ONLY visible difference should be on the ${editedZoneNames.join(' and ')} — nothing else.`
    : `CRITICAL: Keep the hand pose, skin tone, lighting, shadows, background, and camera angle completely unchanged. Only modify the nails as described.`;

  const spatialNote = `SPATIAL AWARENESS:
- "Left" and "right" refer to the VIEWER'S perspective looking at the image.
- "Left hand" = the hand on the LEFT side of the image as you look at it.
- If the instruction targets only ONE hand, the OTHER must remain COMPLETELY UNCHANGED.
- "Thumb" = the innermost/thickest finger. "Pinky" = the outermost/smallest finger.
- "Index" = next to thumb. "Middle" = center finger. "Ring" = between middle and pinky.
- "All nails" means EVERY nail visible in the image — do not skip any.
- When modifying a specific nail, apply the change COMPLETELY to that nail.`;

  const styleAnchor = `STYLE / MEDIUM — MANDATORY:
- This image is a REALISTIC PHOTOGRAPH of nail art on REAL HUMAN HANDS/NAILS. It must STAY that way.
- Output MUST look like a real photo taken with a camera — natural skin texture, natural lighting, real nail surfaces.
- Do NOT render anything in 3D, CGI, digital art, illustration, cartoon, painting, or any non-photographic style.
- The nail polish/art must look like actual nail polish or gel on real nails — with natural reflections, texture, and the slight imperfections of real manicures.
- Maintain the exact same photographic quality, color temperature, depth-of-field, and realism as the input image.`;

  return `You are editing a nail art design image. This is a SURGICAL EDIT — not a regeneration.

${styleAnchor}

CHANGES REQUESTED:
${modList}

${spatialNote}

${preservationNote}

FINAL CHECKLIST before generating:
1. Did the user specify only ONE hand? → The OTHER hand must be IDENTICAL to the original.
2. Did the user specify only certain nails (e.g., ring finger)? → All other nails must be UNCHANGED.
3. Is the output a realistic photo? → It must look like a real camera photo of nail art on real hands, NOT 3D/CGI/illustration.
4. Did you preserve the hand pose, skin, lighting, and background exactly? → They must match the original.`;
}

// Build updated metadata fields from customization params
function buildNailMetadataUpdate(originalDesign, customization) {
  const { zones = {}, shape = '', finish = '', length = '', styles = [], customText = '' } = customization || {};
  const updates = {};

  const SHAPE_LABELS = {
    round: 'Round', square: 'Square', oval: 'Oval', almond: 'Almond',
    stiletto: 'Stiletto', coffin: 'Coffin/Ballerina', squoval: 'Squoval',
  };
  const FINISH_LABELS = {
    glossy: 'Glossy', matte: 'Matte', shimmer: 'Shimmer',
    chrome: 'Chrome', glitter: 'Glitter', holographic: 'Holographic',
  };
  const LENGTH_LABELS = {
    natural: 'Natural', short: 'Short', medium: 'Medium',
    long: 'Long', extra_long: 'Extra Long',
  };
  const STYLE_LABELS = {
    classic: 'Classic', minimalist: 'Minimalist', maximalist: 'Maximalist',
    bridal: 'Bridal', party: 'Party/Glam', everyday: 'Everyday',
    artistic: 'Artistic', gothic: 'Gothic', kawaii: 'Kawaii/Cute', vintage: 'Vintage',
  };
  const ART_LABELS = {
    french: 'French tip', ombre: 'Ombre', marble: 'Marble', floral: 'Floral art',
    geometric: 'Geometric', glitter: 'Glitter', chrome: 'Chrome', rhinestones: 'Rhinestones',
    foil: 'Metallic foil', abstract: 'Abstract art', animal_print: 'Animal print',
    stars: 'Celestial motifs', hearts: 'Heart designs', stripes: 'Stripes', dots: 'Dot pattern',
    swirls: 'Swirl design', negative_space: 'Negative space', cat_eye: 'Cat eye',
    holographic: 'Holographic', butterfly: 'Butterfly', lace: 'Lace', minimalist_line: 'Fine line art',
  };

  // Build updated techniques list from customization
  const newTechniques = [...(originalDesign.techniques || [])];

  if (finish) {
    const finishLabel = FINISH_LABELS[finish] || finish;
    // Remove old finish-related techniques and add new one
    const finishTerms = Object.values(FINISH_LABELS).map(v => v.toLowerCase());
    const filtered = newTechniques.filter(t => !finishTerms.includes(t.toLowerCase()));
    filtered.push(finishLabel.toLowerCase());
    newTechniques.length = 0;
    newTechniques.push(...filtered);
  }

  // Add art techniques from zones
  const allArts = Object.values(zones).flat();
  for (const art of allArts) {
    const label = art.startsWith('custom:') ? art.replace('custom:', '').trim() : (ART_LABELS[art] || art);
    if (!newTechniques.some(t => t.toLowerCase() === label.toLowerCase())) {
      newTechniques.push(label.toLowerCase());
    }
  }

  if (newTechniques.length > 0) updates.techniques = newTechniques;

  // Build updated description
  const descParts = [originalDesign.description || ''];
  const customizations = [];
  if (shape) customizations.push(`${SHAPE_LABELS[shape] || shape} shape`);
  if (length) customizations.push(`${LENGTH_LABELS[length] || length} length`);
  if (finish) customizations.push(`${FINISH_LABELS[finish] || finish} finish`);
  if (styles.length > 0) customizations.push(`${styles.map(s => STYLE_LABELS[s] || s).join(', ')} style`);
  if (allArts.length > 0) {
    const artLabels = allArts.map(a => a.startsWith('custom:') ? a.replace('custom:', '').trim() : (ART_LABELS[a] || a));
    customizations.push(artLabels.join(', '));
  }
  if (customText.trim()) customizations.push(customText.trim());

  if (customizations.length > 0) {
    updates.description = `${originalDesign.description || ''} Customized with: ${customizations.join(', ')}.`;
  }

  // Update title to reflect major changes
  if (shape || finish || styles.length > 0) {
    const titleParts = [];
    if (styles.length > 0) titleParts.push(STYLE_LABELS[styles[0]] || styles[0]);
    if (finish) titleParts.push(FINISH_LABELS[finish] || finish);
    if (shape) titleParts.push(SHAPE_LABELS[shape] || shape);
    if (titleParts.length > 0) {
      updates.title = `${titleParts.join(' ')} Nails`;
    }
  }

  return updates;
}

/**
 * Use Gemini to rewrite title + description so they reflect the actual customized
 * design instead of stale copy from the original. Returns null if Gemini is
 * unavailable, so callers should keep the heuristic baseline as a fallback.
 */
async function regenerateNailTitleAndDescription(updatedDesign, customization) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const client = new GoogleGenerativeAI(apiKey);

  const { zones = {}, shape = '', finish = '', length = '', styles = [], customText = '' } = customization || {};
  const arts = Object.values(zones).flat();

  const prompt = `You are writing copy for a nail design that the user just customized.

ORIGINAL design (now stale — the image has been edited):
- Title: ${updatedDesign.title || ''}
- Description: ${(updatedDesign.description || '').replace(/\s*Customized with:.*$/i, '')}

USER'S CUSTOMIZATION (this is what the new image now shows):
${shape ? `- Shape: ${shape}\n` : ''}${finish ? `- Finish: ${finish}\n` : ''}${length ? `- Length: ${length}\n` : ''}${styles.length ? `- Styles: ${styles.join(', ')}\n` : ''}${arts.length ? `- Art elements: ${arts.join(', ')}\n` : ''}${customText ? `- Free-text request: "${customText}"\n` : ''}
The free-text request is the MOST important signal — if the user said "I love unicorns",
the new design has unicorns and the title/description must reflect unicorns, NOT the old theme.

Return ONLY a JSON object (no markdown fences, no commentary) with this exact shape:
{"title": "...", "description": "...", "reasoning": "..."}

Rules:
- title: 2-4 words, catchy, reflects the NEW design
- description: 1-2 sentences describing the new design as if from scratch
- reasoning: 1 sentence on why this design fits the request`;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001'];
  for (const model of models) {
    try {
      const genModel = client.getGenerativeModel({ model });
      const result = await genModel.generateContent(prompt);
      const text = result.response.text().trim();
      // Strip accidental markdown fences
      const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.title || parsed.description) return parsed;
    } catch (err) {
      if (err.message?.includes('does not exist')) continue;
      // Parse error or other — try next model
    }
  }
  return null;
}

export default router;
