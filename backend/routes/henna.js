import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import HennaDesign from '../models/HennaDesign.js';
import User from '../models/User.js';
import { analyzeHennaDesign } from '../services/hennaVisionAnalysis.js';
import { generateHennaDesigns, regenerateHennaDesign } from '../services/hennaDesignGeneration.js';
import { editImageWithGemini } from '../services/imageGeneration.js';
import { searchHennaArtists } from '../services/hennaArtistSearch.js';
import { generateDIYTutorial } from '../services/hennaDIYTutorial.js';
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
  // GCS URLs are already public and permanent — don't rewrite
  if (url.includes('storage.googleapis.com/')) return url;
  // Only rewrite URLs that point to our local uploads directory
  const uploadsMatch = url.match(/\/uploads\/generated\/.+/);
  if (!uploadsMatch) return url;
  const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5001}`;
  return `${backendUrl}${uploadsMatch[0]}`;
}

function fixDesignUrls(doc) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };

  // Fix generatedDesign
  if (obj.generatedDesign) {
    obj.generatedDesign.primaryImageUrl = fixImageUrl(obj.generatedDesign.primaryImageUrl);
    if (Array.isArray(obj.generatedDesign.alternativeImages)) {
      obj.generatedDesign.alternativeImages = obj.generatedDesign.alternativeImages.map(fixImageUrl);
    }
  }

  // Fix suggestedDesigns
  if (Array.isArray(obj.suggestedDesigns)) {
    obj.suggestedDesigns = obj.suggestedDesigns.map(d => ({
      ...d,
      imageUrl: fixImageUrl(d.imageUrl),
      alternativeImages: Array.isArray(d.alternativeImages) ? d.alternativeImages.map(fixImageUrl) : [],
      editHistory: Array.isArray(d.editHistory) ? d.editHistory.map(h => ({
        ...h,
        imageUrl: fixImageUrl(h.imageUrl),
      })) : [],
    }));
  }

  // Fix jobs (for new pipeline data)
  if (Array.isArray(obj.jobs)) {
    obj.jobs = obj.jobs.map(job => ({
      ...job,
      designs: Array.isArray(job.designs) ? job.designs.map(d => ({
        ...d,
        imageUrl: fixImageUrl(d.imageUrl),
        alternativeImages: Array.isArray(d.alternativeImages) ? d.alternativeImages.map(fixImageUrl) : [],
      })) : [],
    }));
  }

  return obj;
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/henna/';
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

// GET /api/henna/my-designs - Get user's henna design history
router.get('/my-designs', authenticate, async (req, res) => {
  try {
    const designs = await HennaDesign.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .select('_id createdAt analysis.bodyPart analysis.complexity analysis.culturalSignificance suggestedDesigns.title suggestedDesigns.imageUrl suggestedDesigns.culturalOrigin generatedDesign.primaryImageUrl')
      .limit(50);

    res.json({
      success: true,
      data: {
        designs: designs.map(d => ({
          _id: d._id,
          createdAt: d.createdAt,
          bodyPart: d.analysis?.bodyPart,
          complexity: d.analysis?.complexity,
          culturalSignificance: d.analysis?.culturalSignificance,
          primaryImage: fixImageUrl(d.generatedDesign?.primaryImageUrl || d.suggestedDesigns?.[0]?.imageUrl),
          title: d.suggestedDesigns?.[0]?.title || 'Henna Design',
          culturalOrigin: d.suggestedDesigns?.[0]?.culturalOrigin,
          designCount: d.suggestedDesigns?.length || 0
        }))
      }
    });
  } catch (error) {
    console.error('Get henna designs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get henna designs'
    });
  }
});

// POST /api/henna/analyze - Upload photos + options + text, return analysis & generated design
router.post('/analyze', authenticate, upload.fields([
  { name: 'photos', maxCount: 5 },
  { name: 'bodyPartPhoto', maxCount: 5 },
  { name: 'outfitPhoto', maxCount: 5 }
]), compressUploadedImages(1024, 85), async (req, res) => {
  try {
    console.log('\n🎨 === HENNA DESIGN ANALYSIS REQUEST ===');
    console.log(`[User: ${req.userId}]`);

    // Parse request body
    const {
      textDescription,
      predefinedOptions,
      userLocation,
      generateAllDesigns = 'false',
      coverage,
      customCoverage
    } = req.body;

    // Parse predefined options early so the user's custom "Other" placement
    // free text gets the same moderation as the main description below.
    const options = predefinedOptions ? JSON.parse(predefinedOptions) : null;
    const otherPlacement =
      Array.isArray(options?.bodyParts) && options.bodyParts.includes('other')
        ? capCustomText((options?.otherBodyPartDescription || '').trim(), 200)
        : '';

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
    const earlyModeration = moderateFields([cappedTextDescription, otherPlacement]);
    if (!earlyModeration.safe) {
      console.warn(`[User: ${req.userId}] Henna create blocked (${earlyModeration.category})`);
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
      console.warn(`[User: ${req.userId}] Henna upload blocked (${imageModeration.category})`);
      return res.status(400).json({
        success: false,
        message: imageModeration.reason,
        category: imageModeration.category,
      });
    }

    // Parse remaining JSON fields (options parsed earlier for moderation)
    const location = userLocation ? JSON.parse(userLocation) : null;

    // Fold the custom "Other" placement into the text that actually reaches
    // the prompts (analysis + image generation). Empty unless 'other' chosen.
    const effectiveTextDescription = otherPlacement
      ? `${textDescription}\n\nHenna placement (custom area): ${otherPlacement}`
      : textDescription;

    // Get photo paths
    const photoPaths = req.files?.photos ? req.files.photos.map(file => file.path) : [];
    const bodyPartPhotoPaths = req.files?.bodyPartPhoto ? req.files.bodyPartPhoto.map(file => file.path) : [];
    const outfitPhotoPaths = req.files?.outfitPhoto ? req.files.outfitPhoto.map(file => file.path) : [];

    console.log(`   Photos: ${photoPaths.length}`);
    console.log(`   Body Part Photos: ${bodyPartPhotoPaths.length}`);
    console.log(`   Outfit Photos: ${outfitPhotoPaths.length}`);
    console.log(`   Text: "${textDescription.substring(0, 50)}..."`);
    console.log(`   Options: ${options ? JSON.stringify(options) : 'none'}`);
    console.log(`   Location: ${location ? `${location.lat}, ${location.lng}` : 'none'}`);

    // Generate session ID
    const sessionId = crypto.randomBytes(16).toString('hex');

    // Step 1: Analyze henna design with AI
    const analysis = await analyzeHennaDesign({
      photoPaths,
      bodyPartPhotoPaths,
      outfitPhotoPaths,
      textDescription: effectiveTextDescription,
      predefinedOptions: options,
      userId: req.userId,
      sessionId
    });

    // Check content safety
    if (!analysis.contentSafe) {
      console.warn(`[User: ${req.userId}] Content safety violation`);
      return res.status(400).json({
        success: false,
        message: analysis.error || 'Content violates safety guidelines',
        moderationFlags: analysis.moderationFlags
      });
    }

    // Validate that we have designs for all requested body parts
    const requestedBodyParts = options?.bodyParts || [];
    if (requestedBodyParts.length > 1) {
      // Count designs per body part
      const designsByBodyPart = {};
      analysis.suggestedDesigns.forEach(design => {
        const bodyPart = design.bodyPart || 'unknown';
        designsByBodyPart[bodyPart] = (designsByBodyPart[bodyPart] || 0) + 1;
      });

      // Check if we have at least one design per requested body part
      const missingBodyParts = requestedBodyParts.filter(part => !designsByBodyPart[part]);
      if (missingBodyParts.length > 0) {
        console.warn(`⚠️ AI did not generate designs for all body parts. Missing: ${missingBodyParts.join(', ')}`);
        console.log('   Designs by body part:', designsByBodyPart);
        console.log('   Requested body parts:', requestedBodyParts);

        // Add placeholder designs for missing body parts by duplicating similar designs
        missingBodyParts.forEach(missingPart => {
          // Find a design from another body part to use as template
          const templateDesign = analysis.suggestedDesigns[0];
          if (templateDesign) {
            const newDesign = {
              ...templateDesign,
              bodyPart: missingPart,
              title: templateDesign.title.replace(/hands?|feet|arms?|legs?/gi, missingPart),
              description: templateDesign.description.replace(/hands?|feet|arms?|legs?/gi, missingPart),
              bestFor: `${missingPart} henna design`
            };
            analysis.suggestedDesigns.push(newDesign);
            console.log(`   ✅ Added design for missing body part: ${missingPart}`);
          }
        });
      }

      console.log(`📊 Final design count: ${analysis.suggestedDesigns.length} designs for ${requestedBodyParts.length} body parts`);
    }

    // Step 2: Generate henna design images (generate all for multiple body parts)
    const generationResults = await generateHennaDesigns(
      analysis.suggestedDesigns,
      {
        generateAll: generateAllDesigns === 'true',
        maxDesigns: analysis.suggestedDesigns.length, // Generate ALL designs to cover all body parts
        userId: req.userId,
        sessionId,
        coverage: options?.coverage || coverage || '',
        customCoverage: options?.customCoverage || customCoverage || '',
        bodyPartDetails: options?.bodyPartDetails || {}, // Pass granular body part selections
        userTextDescription: effectiveTextDescription // User text (+ custom 'Other' placement) for coverage/density keywords
      }
    );

    // Step 3: Generate DIY tutorial
    const primaryDesign = generationResults.primaryDesign || analysis.suggestedDesigns[0];
    const diyTutorial = await generateDIYTutorial(primaryDesign, analysis.skinAnalysis);

    // Step 4: Search for nearby henna artists (if location provided)
    let artists = [];
    if (location && location.lat && location.lng) {
      try {
        artists = await searchHennaArtists({
          lat: location.lat,
          lng: location.lng,
          radiusMiles: location.radius || 25,
          city: location.city || null,
          userId: req.userId,
          sessionId
        });
      } catch (artistError) {
        console.warn(`[User: ${req.userId}] Artist search failed:`, artistError.message);
        // Continue without artists
      }
    }

    // Step 5: Save to database
    const hennaDesign = new HennaDesign({
      userId: req.userId,
      sessionId,
      inputSources: {
        photos: photoPaths.map(p => ({
          url: p,
          filename: path.basename(p),
          uploadedAt: new Date()
        })),
        bodyPartPhoto: bodyPartPhotoPaths.length > 0 ? {
          url: bodyPartPhotoPaths[0],
          filename: path.basename(bodyPartPhotoPaths[0]),
          uploadedAt: new Date()
        } : undefined,
        bodyPartPhotos: bodyPartPhotoPaths.map(p => ({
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
        bodyPart: options?.bodyPart || analysis.bodyPart || 'hands',
        bodyPartDetails: options?.bodyPartDetails || {}, // Store granular body part selections for regeneration
        designStyles: options?.designStyle || analysis.designStyles || [],
        dominantPatterns: analysis.dominantPatterns || [],
        complexity: options?.complexity || analysis.complexity || 'medium',
        estimatedApplicationTime: analysis.estimatedApplicationTime || '2-3 hours',
        estimatedWearTime: analysis.estimatedWearTime || '1-2 weeks',
        confidence: analysis.confidence > 1 ? analysis.confidence / 100 : analysis.confidence,
        culturalSignificance: analysis.culturalSignificance,
        extractedContext: analysis.extractedContext,
        contentSafe: true,
        moderationFlags: [],
        skinAnalysis: analysis.skinAnalysis || undefined,
        outfitAnalysis: analysis.extractedContext?.outfitAnalysis || undefined
      },
      generatedDesign: {
        primaryImageUrl: generationResults.primaryDesign?.imageUrl || null,
        // ONLY include alternative images from the PRIMARY design (different views of same body part)
        // Do NOT mix in images from other designs (which may be different body parts like feet vs hands)
        alternativeImages: [
          ...(generationResults.primaryDesign?.alternativeImages || [])
        ].filter(Boolean),
        description: primaryDesign.description,
        styleNotes: [primaryDesign.reasoning],
        difficultyLevel: primaryDesign.complexity,
        culturalContext: primaryDesign.culturalSignificance
      },
      suggestedDesigns: analysis.suggestedDesigns.map((design, index) => {
        const generatedDesign = index === 0
          ? generationResults.primaryDesign
          : generationResults.alternativeDesigns[index - 1];
        return {
          imageUrl: generatedDesign?.imageUrl || null,
          alternativeImages: generatedDesign?.alternativeImages || [], // Include this design's own alternative views
          bodyPart: design.bodyPart || 'hands', // Include body part for proper view labeling
          title: design.title,
          description: design.description,
          reasoning: design.reasoning,
          culturalOrigin: design.culturalOrigin,
          patterns: design.patterns,
          complexity: design.complexity,
          estimatedTime: design.estimatedTime,
          bestFor: design.bestFor,
          culturalSignificance: design.culturalSignificance,
          provider: generatedDesign?.provider || null, // Track which AI provider generated this
        };
      }),
      applicationGuide: analysis.applicationGuide || {},
      diyTutorial,
      artistRecommendations: artists.map(artist => ({
        placeId: artist.placeId,
        name: artist.name,
        rating: artist.rating,
        distance: artist.distance,
        distanceUnit: 'miles',
        coordinates: {
          lat: artist.coordinates?.lat || 0,
          lng: artist.coordinates?.lng || 0
        },
        googleMapsUrl: artist.googleMapsUrl,
        address: artist.address,
        phone: artist.phone,
        websiteUrl: artist.websiteUrl,
        priceLevel: artist.priceLevel,
        photoUrl: artist.photoUrl,
        specialties: artist.specialties || [],
        isInstagramArtist: artist.isInstagramArtist || false,
        instagramHandle: artist.instagramHandle || null,
        instagramUrl: artist.instagramUrl || null,
        instagramFollowers: artist.instagramFollowers || null,
        instagramBio: artist.instagramBio || null,
        portfolioImages: artist.portfolioImages || [],
        availableForHomeService: artist.availableForHomeService || false
      })),
      userLocation: location,
      clarifyingQuestions: analysis.clarifyingQuestions || [],
      isPublic: false,
      viewCount: 0
    });

    await hennaDesign.save();

    console.log(`✅ Henna design saved: ${hennaDesign._id}`);
    console.log('=== HENNA DESIGN ANALYSIS COMPLETE ===\n');

    res.json({
      success: true,
      data: {
        designId: hennaDesign._id,
        sessionId,
        analysis: hennaDesign.analysis,
        suggestedDesigns: hennaDesign.suggestedDesigns,
        generatedDesign: hennaDesign.generatedDesign,
        applicationGuide: hennaDesign.applicationGuide,
        diyTutorial: hennaDesign.diyTutorial,
        artistRecommendations: hennaDesign.artistRecommendations.slice(0, 10),
        clarifyingQuestions: hennaDesign.clarifyingQuestions
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Henna analysis error:`, error);
    res.status(500).json({
      success: false,
      message: 'Henna design analysis failed: ' + error.message
    });
  }
});

// GET /api/henna/design/:designId - Get henna design details
router.get('/design/:designId', async (req, res) => {
  try {
    const { designId } = req.params;

    const hennaDesign = await HennaDesign.findById(designId);

    if (!hennaDesign) {
      return res.status(404).json({
        success: false,
        message: 'Henna design not found'
      });
    }

    // Check if public or owner
    const authHeader = req.headers.authorization;
    let isOwner = false;

    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        isOwner = decoded.id === hennaDesign.userId.toString();
      } catch (error) {
        // Not authenticated or invalid token
      }
    }

    if (!hennaDesign.isPublic && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: fixDesignUrls(hennaDesign)
    });

  } catch (error) {
    console.error('Get henna design error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get henna design: ' + error.message
    });
  }
});

// POST /api/henna/design/:designId/regenerate - Regenerate a specific design
router.post('/design/:designId/regenerate', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0 } = req.body;

    const hennaDesign = await HennaDesign.findById(designId);

    if (!hennaDesign) {
      return res.status(404).json({
        success: false,
        message: 'Henna design not found'
      });
    }

    // Check ownership
    if (hennaDesign.userId.toString() !== req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Get the design option to regenerate
    const designOption = hennaDesign.suggestedDesigns[designIndex];

    if (!designOption) {
      return res.status(400).json({
        success: false,
        message: 'Invalid design index'
      });
    }

    // Regenerate the design with body part details for multiple views
    const result = await regenerateHennaDesign(designOption, {
      userId: req.userId,
      sessionId: hennaDesign.sessionId,
      bodyPartDetails: hennaDesign.analysis?.bodyPartDetails || {}
    });

    // Save current version to edit history before overwriting
    if (designOption.imageUrl) {
      if (!hennaDesign.suggestedDesigns[designIndex].editHistory) {
        hennaDesign.suggestedDesigns[designIndex].editHistory = [];
      }
      hennaDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'regenerate',
        createdAt: new Date(),
      });
    }

    // Update the design with primary image
    hennaDesign.suggestedDesigns[designIndex].imageUrl = result.imageUrl;
    hennaDesign.suggestedDesigns[designIndex].provider = result.provider;

    // Update alternativeImages in generatedDesign if we got multiple views
    if (result.alternativeImages && result.alternativeImages.length > 0) {
      if (!hennaDesign.generatedDesign) {
        hennaDesign.generatedDesign = {};
      }
      hennaDesign.generatedDesign.alternativeImages = result.alternativeImages;
    }

    await hennaDesign.save();

    res.json({
      success: true,
      data: {
        imageUrl: result.imageUrl,
        alternativeImages: result.alternativeImages || [],
        provider: result.provider
      }
    });

  } catch (error) {
    console.error(`[User: ${req.userId}] Regenerate henna design error:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to regenerate design: ' + error.message
    });
  }
});

// POST /api/henna/design/:designId/customize - Regenerate with Design Studio customizations
router.post('/design/:designId/customize', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0, customization } = req.body;

    console.log(`\n🎨 === HENNA DESIGN STUDIO CUSTOMIZATION ===`);
    console.log(`[User: ${req.userId}] Design: ${designId}, Index: ${designIndex}`);

    const hennaDesign = await HennaDesign.findById(designId);
    if (!hennaDesign) {
      return res.status(404).json({ success: false, message: 'Henna design not found' });
    }
    if (hennaDesign.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const designOption = hennaDesign.suggestedDesigns[designIndex];
    if (!designOption) {
      return res.status(400).json({ success: false, message: 'Invalid design index' });
    }

    if (!designOption.imageUrl) {
      return res.status(400).json({ success: false, message: 'Design has no image to customize' });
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
      ...(Array.isArray(customization?.globalPatterns) ? customization.globalPatterns : []),
      ...Object.values(customization?.zones || {}).flat().filter(v => typeof v === 'string'),
    ];
    const moderation = moderateFields(moderationFields);
    if (!moderation.safe) {
      console.warn(`[User: ${req.userId}] Henna customize blocked (${moderation.category}): "${(customization?.customText || '').substring(0, 100)}"`);
      return res.status(400).json({
        success: false,
        message: moderation.reason,
        category: moderation.category,
      });
    }

    // Build edit instructions from the customization data
    const editPrompt = buildCustomizedEditPrompt(designOption, customization);
    console.log(`   Edit prompt (first 200 chars): "${editPrompt.substring(0, 200)}..."`);

    // Use Gemini image editing — send the ACTUAL existing image + edit instructions
    // This is true image-to-image editing, not text-to-image regeneration
    console.log(`   ✏️ Using Gemini image editing on existing design image`);
    const newImageUrl = await editImageWithGemini(designOption.imageUrl, editPrompt);

    // Save current version to edit history before overwriting
    if (designOption.imageUrl) {
      if (!hennaDesign.suggestedDesigns[designIndex].editHistory) {
        hennaDesign.suggestedDesigns[designIndex].editHistory = [];
      }
      hennaDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'customize',
        customization,
        createdAt: new Date(),
      });
    }

    // Update the design with the edited image
    hennaDesign.suggestedDesigns[designIndex].imageUrl = newImageUrl;
    hennaDesign.suggestedDesigns[designIndex].provider = 'vertex'; // Gemini always does the edit

    // Update metadata based on customization (heuristic baseline)
    const updatedMeta = buildHennaMetadataUpdate(designOption, customization);
    Object.assign(hennaDesign.suggestedDesigns[designIndex], updatedMeta);

    // Then ask Gemini to rewrite title + description so they reflect the new image.
    // The heuristic appends "Customized with: ..." which leaves stale copy and stacks
    // on repeated edits. Best-effort — fall back silently to the heuristic.
    try {
      const regenerated = await regenerateHennaTitleAndDescription(
        hennaDesign.suggestedDesigns[designIndex],
        customization
      );
      if (regenerated?.title) hennaDesign.suggestedDesigns[designIndex].title = regenerated.title;
      if (regenerated?.description) hennaDesign.suggestedDesigns[designIndex].description = regenerated.description;
      if (regenerated?.reasoning) hennaDesign.suggestedDesigns[designIndex].reasoning = regenerated.reasoning;
    } catch (e) {
      console.warn('   ⚠️ Title/description regeneration failed, keeping heuristic copy:', e.message);
    }

    await hennaDesign.save();

    console.log(`✅ Design Studio customization complete (image edited, not regenerated)`);

    res.json({
      success: true,
      data: {
        imageUrl: newImageUrl,
        alternativeImages: [],
        provider: 'vertex',
        updatedDesign: hennaDesign.suggestedDesigns[designIndex],
      },
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Customize error:`, error);
    res.status(500).json({ success: false, message: 'Customization failed: ' + error.message });
  }
});

// POST /api/henna/design/:designId/restore - Restore a previous version from edit history
router.post('/design/:designId/restore', authenticate, async (req, res) => {
  try {
    const { designId } = req.params;
    const { designIndex = 0, historyIndex } = req.body;

    const hennaDesign = await HennaDesign.findById(designId);
    if (!hennaDesign) {
      return res.status(404).json({ success: false, message: 'Henna design not found' });
    }
    if (hennaDesign.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const designOption = hennaDesign.suggestedDesigns[designIndex];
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
      hennaDesign.suggestedDesigns[designIndex].editHistory.push({
        imageUrl: designOption.imageUrl,
        provider: designOption.provider || 'unknown',
        action: 'restore',
        createdAt: new Date(),
      });
    }

    // Restore the old version
    hennaDesign.suggestedDesigns[designIndex].imageUrl = versionToRestore.imageUrl;
    hennaDesign.suggestedDesigns[designIndex].provider = versionToRestore.provider || 'unknown';
    await hennaDesign.save();

    console.log(`✅ Restored design ${designIndex} to version from ${versionToRestore.createdAt}`);

    res.json({
      success: true,
      data: {
        imageUrl: versionToRestore.imageUrl,
        provider: versionToRestore.provider,
      },
    });
  } catch (error) {
    console.error(`[User: ${req.userId}] Restore error:`, error);
    res.status(500).json({ success: false, message: 'Restore failed: ' + error.message });
  }
});

/**
 * Build an edit prompt for Gemini image editing.
 * Unlike text-to-image, Gemini can SEE the original image — so the prompt
 * tells it what to change in the image it's looking at.
 */
function buildCustomizedEditPrompt(originalDesign, customization) {
  const { zones = {}, density = 'moderate', styles = [], globalPatterns = [], customText = '' } = customization || {};

  const PATTERN_LABELS = {
    mandala: 'mandala',
    paisley: 'paisley',
    lotus: 'lotus flower',
    peacock: 'peacock feather motif',
    elephant: 'elephant motif',
    mango: 'mango (aam) motif',
    sun: 'sun motif',
    moon: 'crescent moon and stars',
    butterfly: 'butterfly motif',
    bird: 'bird motif',
    vine: 'flowing vines',
    floral: 'floral patterns',
    rose: 'rose flower motif',
    bells: 'wedding bells motif',
    fish: 'fish (matsya) motif',
    kalash: 'kalash (sacred pot) motif',
    geometric: 'geometric shapes',
    dots: 'dots and circles',
    leaves: 'leaf patterns',
    arabic_trail: 'Arabic trailing vine',
    swirl: 'swirl/spiral patterns',
    checks: 'checkered pattern',
    jaali: 'jaali (lattice/mesh) pattern',
  };

  // Resolve pattern ID to label — handles custom:xxx user-entered patterns
  const resolvePatternLabel = (p) => {
    if (p.startsWith('custom:')) return p.replace('custom:', '').trim();
    return PATTERN_LABELS[p] || p;
  };

  const STYLE_LABELS = {
    traditional: 'Traditional Indian',
    arabic: 'Arabic / Gulf style',
    moroccan: 'Moroccan geometric style',
    indo_arabic: 'Indo-Arabic fusion style',
    modern: 'modern contemporary style',
    minimalist: 'minimalist style',
  };

  const DENSITY_DESC = {
    minimal: 'Make the henna patterns lighter and more spread out, with lots of skin showing between patterns',
    moderate: 'Keep a balanced mix of patterns and empty space',
    dense: 'Make the henna patterns denser with very little skin showing between them',
    bridal_full: 'Fill every gap with intricate patterns — maximum bridal density, no skin visible between motifs',
  };

  const ZONE_LABELS = {
    // Hands
    fingertips: 'fingertips area',
    fingers: 'finger bodies (along each finger)',
    palm_center: 'center of the palm (central motif)',
    palm_fill: 'surrounding palm fill area',
    wrist: 'wrist band/cuff area',
    // Arms
    forearm: 'forearm (wrist to elbow)',
    elbow: 'elbow joint area',
    upper_arm: 'upper arm (elbow to shoulder)',
    // Feet
    toes: 'toes area',
    top_of_foot: 'top of the foot (dorsal surface)',
    ankle: 'ankle band area',
    sole: 'sole (bottom of foot)',
    // Legs
    shin: 'shin (front of lower leg)',
    calf: 'calf (back of lower leg)',
    knee: 'knee area',
  };

  const modifications = [];

  if (styles.length > 0) {
    const styleNames = styles.map(s => STYLE_LABELS[s] || s).join(', ');
    modifications.push(`Change the overall style to: ${styleNames}`);
  }

  if (density && density !== 'moderate') {
    modifications.push(DENSITY_DESC[density] || `Adjust density to: ${density}`);
  }

  // Flat (non-zonal) pattern selection — used by the mobile customizer, which
  // does not expose the per-zone editor. Applied across the whole design.
  if (Array.isArray(globalPatterns) && globalPatterns.length > 0) {
    const patternNames = globalPatterns.map(p => resolvePatternLabel(p)).join(', ');
    modifications.push(`Incorporate these patterns/motifs throughout the design where they fit naturally: ${patternNames}`);
  }

  // Collect which zones are being changed vs untouched
  const zoneEntries = Object.entries(zones).filter(([, pats]) => pats.length > 0);
  const editedZoneNames = [];
  if (zoneEntries.length > 0) {
    for (const [zoneId, patterns] of zoneEntries) {
      const zoneName = ZONE_LABELS[zoneId] || zoneId;
      editedZoneNames.push(zoneName);
      const patternNames = patterns.map(p => resolvePatternLabel(p)).join(', ');
      modifications.push(`In the ${zoneName}: replace the existing pattern with ${patternNames}`);
    }
  }

  if (customText.trim()) {
    modifications.push(`USER'S EXACT INSTRUCTION (follow PRECISELY — if they say "left" they mean ONLY the left, do NOT touch the right, and vice versa): ${customText.trim()}`);
  }

  if (modifications.length === 0) {
    return 'Regenerate this exact same henna design with no changes. Keep everything identical.';
  }

  const modList = modifications.map((m, i) => `${i + 1}. ${m}`).join('\n');

  // Build a strong preservation instruction for untouched areas
  const preservationNote = editedZoneNames.length > 0
    ? `CRITICAL PRESERVATION RULES — READ CAREFULLY:
- ONLY modify the ${editedZoneNames.join(' and ')}. Every other area of the image must be PIXEL-PERFECT identical to the original.
- Do NOT change the direction, orientation, or facing of ANY motif outside the edited zone(s). If elephants face left, they must still face left. If peacocks face right, they stay facing right.
- Do NOT alter the size, position, spacing, or style of any pattern outside the edited zone(s).
- Do NOT change the hand/body pose, skin tone, lighting, shadows, background color, or camera angle AT ALL.
- The ONLY visible difference between the original and edited image should be in the ${editedZoneNames.join(' and ')} — nothing else.`
    : `CRITICAL: Keep the hand/body pose, skin tone, lighting, shadows, background, and camera angle completely unchanged. Only modify the henna patterns as described.`;

  // Spatial awareness instruction — Gemini needs explicit guidance on left vs right
  const spatialNote = `SPATIAL AWARENESS — CRITICAL (read every line):
- "Left" and "right" mean from the VIEWER'S perspective looking at the image.
- "Left palm/hand/foot" = the one on the LEFT side of the image as you look at it.
- "Right palm/hand/foot" = the one on the RIGHT side of the image as you look at it.

PAIRED BODY PARTS (two hands, two feet):
- The image may show TWO hands or TWO feet side by side. They are INDEPENDENT — each one can have DIFFERENT designs.
- If the instruction mentions ONLY "left foot" or "left hand", you must ONLY edit the LEFT one. The RIGHT one must remain PIXEL-PERFECT IDENTICAL to the original — same motifs, same orientation, same colors, ZERO changes.
- If the instruction mentions ONLY "right foot" or "right hand", you must ONLY edit the RIGHT one. The LEFT one must remain PIXEL-PERFECT IDENTICAL to the original.
- NEVER apply an edit to BOTH sides when only ONE side is specified. This is the #1 most common mistake — avoid it.
- If both feet/hands currently show the same design (e.g., both have elephants) and the user wants to change only ONE, the other MUST keep its original design unchanged.

COMPLETENESS:
- "Fingertips" means ALL 5 fingertip caps on the specified hand — thumb, index, middle, ring, and pinky. Do not skip any finger.
- "Fingers" means ALL 5 full finger segments. Every single finger must be modified, not just 2 or 3.
- "Toes" means ALL toes on the specified foot. Do not skip any.
- When modifying a specific zone, apply the change COMPLETELY and UNIFORMLY across that entire zone — do not partially apply it.`;

  const styleAnchor = `STYLE / MEDIUM — MANDATORY:
- This image is a REALISTIC PHOTOGRAPH of henna (mehndi) drawn on REAL HUMAN SKIN. It must STAY that way.
- Output MUST look like a real photo taken with a camera — natural skin texture, natural lighting, natural shadows.
- Do NOT render anything in 3D, CGI, digital art, illustration, cartoon, painting, or any non-photographic style.
- The henna ink must look like actual dried/drying henna paste on skin — dark reddish-brown, slightly raised, with the natural imperfections of real mehndi.
- Maintain the exact same photographic quality, color temperature, depth-of-field, and realism as the input image.`;

  return `You are editing a henna/mehndi design image. This is a SURGICAL EDIT — not a regeneration.

${styleAnchor}

CHANGES REQUESTED:
${modList}

${spatialNote}

${preservationNote}

Think of this like Photoshop — you are modifying ONLY the specifically mentioned area(s). Everything else must remain untouched, down to the exact direction each motif faces.

FINAL CHECKLIST before generating:
1. Did the user specify only ONE foot/hand? → The OTHER foot/hand must be IDENTICAL to the original. Do NOT touch it.
2. Did the user say "left"? → ONLY change the left side. Right side = untouched.
3. Did the user say "right"? → ONLY change the right side. Left side = untouched.
4. Are you editing fingertips/toes? → ALL of them on the specified hand/foot, not just some.
5. Is the output a realistic photo? → It must look like a real camera photo of henna on skin, NOT 3D/CGI/illustration.`;
}

/**
 * Build an enhanced prompt from Design Studio customization data.
 *
 * The key challenge: text-to-image models generate from scratch each time.
 * To make customization feel like an "edit" rather than a "regeneration",
 * we strongly anchor the prompt on preserving the original design and only
 * modifying the specific requested aspects.
 */
function buildCustomizedPrompt(originalDesign, customization) {
  const { zones = {}, density = 'moderate', styles = [], globalPatterns = [], customText = '' } = customization || {};

  const PATTERN_LABELS = {
    mandala: 'mandala',
    paisley: 'paisley',
    lotus: 'lotus flower',
    peacock: 'peacock feather motif',
    elephant: 'elephant motif',
    mango: 'mango (aam) motif',
    sun: 'sun motif',
    moon: 'crescent moon and stars',
    butterfly: 'butterfly motif',
    bird: 'bird motif',
    vine: 'flowing vines',
    floral: 'floral patterns',
    rose: 'rose flower motif',
    bells: 'wedding bells motif',
    fish: 'fish (matsya) motif',
    kalash: 'kalash (sacred pot) motif',
    geometric: 'geometric shapes',
    dots: 'dots and circles',
    leaves: 'leaf patterns',
    arabic_trail: 'Arabic trailing vine',
    swirl: 'swirl/spiral patterns',
    checks: 'checkered pattern',
    jaali: 'jaali (lattice/mesh) pattern',
  };

  // Resolve pattern ID to label — handles custom:xxx user-entered patterns
  const resolvePatternLabel = (p) => {
    if (p.startsWith('custom:')) return p.replace('custom:', '').trim();
    return PATTERN_LABELS[p] || p;
  };

  const STYLE_LABELS = {
    traditional: 'Traditional Indian',
    arabic: 'Arabic / Gulf style',
    moroccan: 'Moroccan geometric style',
    indo_arabic: 'Indo-Arabic fusion style',
    modern: 'modern contemporary style',
    minimalist: 'minimalist style',
  };

  const DENSITY_DESC = {
    minimal: 'Minimal density — light, airy, lots of skin showing between patterns',
    moderate: 'Moderate density — balanced patterns with some negative space',
    dense: 'Dense coverage — heavy pattern density with little skin showing',
    bridal_full: 'Maximum bridal density — no gaps at all, every surface covered with intricate patterns',
  };

  const ZONE_LABELS = {
    fingertips: 'fingertips',
    fingers: 'finger bodies (along each finger segment)',
    palm_center: 'palm center (central motif area)',
    palm_fill: 'surrounding palm fill area',
    wrist: 'wrist band/cuff area',
  };

  const originalDesc = originalDesign.description || '';

  // Collect only the modifications the user actually made
  const modifications = [];

  if (styles.length > 0) {
    const styleNames = styles.map(s => STYLE_LABELS[s] || s).join(', ');
    modifications.push(`adjust the style to: ${styleNames}`);
  }

  if (density && density !== 'moderate') {
    modifications.push(`change density to: ${DENSITY_DESC[density] || density}`);
  }

  if (globalPatterns.length > 0) {
    const patternNames = globalPatterns.map(p => resolvePatternLabel(p)).join(', ');
    modifications.push(`emphasize these patterns: ${patternNames}`);
  }

  const zoneEntries = Object.entries(zones).filter(([, pats]) => pats.length > 0);
  if (zoneEntries.length > 0) {
    for (const [zoneId, patterns] of zoneEntries) {
      const zoneName = ZONE_LABELS[zoneId] || zoneId;
      const patternNames = patterns.map(p => resolvePatternLabel(p)).join(', ');
      modifications.push(`on the ${zoneName}, use ${patternNames}`);
    }
  }

  if (customText.trim()) {
    modifications.push(customText.trim());
  }

  // If no modifications, just return the original
  if (modifications.length === 0) {
    return originalDesc;
  }

  // Build a prompt that HEAVILY anchors on the original design
  const modList = modifications.map((m, i) => `${i + 1}. ${m}`).join('\n');

  return `IMPORTANT: Recreate this EXACT same henna design as closely as possible — same overall composition, same layout, same pose, same camera angle, same skin tone, same background. The original design is: ${originalDesc}

KEEP EVERYTHING THE SAME except for these specific modifications:
${modList}

Only change what is listed above. Preserve the exact same overall look, motif placement, hand position, and visual style for everything else.`;
}

// POST /api/henna/artists/submit - Submit Instagram henna artist for approval
router.post('/artists/submit', async (req, res) => {
  try {
    const {
      name,
      instagramHandle,
      location,
      specialties,
      bio,
      portfolioImages,
      availableForHomeService,
      submitterEmail
    } = req.body;

    console.log('📝 Instagram henna artist submission:', { name, instagramHandle });

    // Validation
    if (!name || !instagramHandle) {
      return res.status(400).json({
        success: false,
        message: 'Name and Instagram handle are required'
      });
    }

    // Clean Instagram handle
    const cleanHandle = instagramHandle.replace('@', '').trim();

    // Create a pending submission (in production, save to database with approval: false)
    const submission = {
      name,
      instagramHandle: cleanHandle,
      instagramUrl: `https://instagram.com/${cleanHandle}`,
      location,
      specialties: Array.isArray(specialties) ? specialties : [],
      bio: bio || '',
      portfolioImages: Array.isArray(portfolioImages) ? portfolioImages : [],
      availableForHomeService: availableForHomeService === true,
      submitterEmail: submitterEmail || null,
      submittedAt: new Date(),
      approved: false, // Requires admin approval
      type: 'henna_artist'
    };

    // In production, you would save this to a database
    // For now, just log it
    console.log('✅ Henna artist submission received:', submission);

    res.json({
      success: true,
      message: 'Thank you! Your artist submission is pending approval. We\'ll review it and add them to our directory soon.',
      submission: {
        name: submission.name,
        instagramHandle: submission.instagramHandle
      }
    });

  } catch (error) {
    console.error('Henna artist submission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit artist: ' + error.message
    });
  }
});

// Build updated metadata fields from customization params
function buildHennaMetadataUpdate(originalDesign, customization) {
  const { zones = {}, density = '', styles = [], globalPatterns = [], customText = '' } = customization || {};
  const updates = {};

  const PATTERN_LABELS = {
    mandala: 'Mandala', paisley: 'Paisley', lotus: 'Lotus', peacock: 'Peacock',
    elephant: 'Elephant', mango: 'Mango', sun: 'Sun', moon: 'Moon & Stars',
    butterfly: 'Butterfly', bird: 'Bird', vine: 'Vines', floral: 'Floral',
    rose: 'Rose', bells: 'Wedding Bells', fish: 'Fish', kalash: 'Kalash',
    geometric: 'Geometric', dots: 'Dots & Circles', leaves: 'Leaf patterns',
    arabic_trail: 'Arabic Trail', swirl: 'Swirls', checks: 'Checkered', jaali: 'Jaali/Lattice',
  };
  const STYLE_LABELS = {
    traditional: 'Traditional Indian', arabic: 'Arabic', moroccan: 'Moroccan',
    indo_arabic: 'Indo-Arabic Fusion', modern: 'Modern', minimalist: 'Minimalist',
  };
  const DENSITY_LABELS = {
    minimal: 'Simple', moderate: 'Medium', dense: 'Intricate', bridal_full: 'Full Coverage',
  };

  // Update patterns list
  const allPatterns = [...globalPatterns];
  for (const pats of Object.values(zones)) {
    allPatterns.push(...pats);
  }
  if (allPatterns.length > 0) {
    const patternLabels = allPatterns.map(p =>
      p.startsWith('custom:') ? p.replace('custom:', '').trim() : (PATTERN_LABELS[p] || p)
    );
    // Merge with existing, deduplicating
    const existing = originalDesign.patterns || [];
    const merged = [...new Set([...existing, ...patternLabels])];
    updates.patterns = merged;
  }

  // Update complexity based on density
  if (density && DENSITY_LABELS[density]) {
    updates.complexity = DENSITY_LABELS[density];
  }

  // Update cultural origin based on style
  if (styles.length > 0) {
    updates.culturalOrigin = STYLE_LABELS[styles[0]] || styles[0];
  }

  // Update description
  const customizations = [];
  if (styles.length > 0) customizations.push(`${styles.map(s => STYLE_LABELS[s] || s).join(', ')} style`);
  if (density && density !== 'moderate') customizations.push(`${DENSITY_LABELS[density] || density} density`);
  if (allPatterns.length > 0) {
    const labels = allPatterns.map(p => p.startsWith('custom:') ? p.replace('custom:', '').trim() : (PATTERN_LABELS[p] || p));
    customizations.push(labels.join(', '));
  }
  if (customText.trim()) customizations.push(customText.trim());

  if (customizations.length > 0) {
    // Strip any prior "Customized with: ..." tail so repeated edits don't stack.
    const baseDescription = (originalDesign.description || '').replace(/\s*Customized with:.*$/i, '').trim();
    updates.description = `${baseDescription} Customized with: ${customizations.join(', ')}.`;
  }

  // Update title for major style changes
  if (styles.length > 0 || (density && density !== 'moderate')) {
    const titleParts = [];
    if (styles.length > 0) titleParts.push(STYLE_LABELS[styles[0]] || styles[0]);
    if (density && DENSITY_LABELS[density]) titleParts.push(DENSITY_LABELS[density]);
    if (titleParts.length > 0) {
      updates.title = `${titleParts.join(' ')} Henna Design`;
    }
  }

  return updates;
}

/**
 * Use Gemini to rewrite title + description so they reflect the actual customized
 * henna design instead of stale copy. Returns null if Gemini is unavailable, so
 * callers should keep the heuristic baseline as a fallback.
 */
async function regenerateHennaTitleAndDescription(updatedDesign, customization) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const client = new GoogleGenerativeAI(apiKey);

  const { zones = {}, density = '', styles = [], globalPatterns = [], customText = '' } = customization || {};
  const zonePatterns = Object.entries(zones)
    .filter(([, pats]) => Array.isArray(pats) && pats.length > 0)
    .map(([zone, pats]) => `${zone}: ${pats.join(', ')}`);

  const baseDescription = (updatedDesign.description || '').replace(/\s*Customized with:.*$/i, '').trim();

  const prompt = `You are writing copy for a henna/mehndi design that the user just customized.

ORIGINAL design (now stale — the image has been edited):
- Title: ${updatedDesign.title || ''}
- Description: ${baseDescription}

USER'S CUSTOMIZATION (this is what the new image now shows):
${density ? `- Density: ${density}\n` : ''}${styles.length ? `- Styles: ${styles.join(', ')}\n` : ''}${globalPatterns.length ? `- Global patterns: ${globalPatterns.join(', ')}\n` : ''}${zonePatterns.length ? `- Zone patterns:\n  ${zonePatterns.join('\n  ')}\n` : ''}${customText ? `- Free-text request: "${customText}"\n` : ''}
The free-text request is the MOST important signal — it overrides the original theme.

Return ONLY a JSON object (no markdown fences, no commentary) with this exact shape:
{"title": "...", "description": "...", "reasoning": "..."}

Rules:
- title: 4-8 words, descriptive, reflects the NEW design (not the old one)
- description: 2-4 sentences describing the new design as if from scratch — do NOT include any "Customized with:" suffix
- reasoning: 1-2 sentences on why this design fits the request`;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001'];
  for (const model of models) {
    try {
      const genModel = client.getGenerativeModel({ model });
      const result = await genModel.generateContent(prompt);
      const text = result.response.text().trim();
      const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.title || parsed.description) return parsed;
    } catch (err) {
      if (err.message?.includes('does not exist')) continue;
    }
  }
  return null;
}

export default router;
