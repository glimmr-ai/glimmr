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
import { searchHennaArtists } from '../services/hennaArtistSearch.js';
import { generateDIYTutorial } from '../services/hennaDIYTutorial.js';
import { compressUploadedImages } from '../utils/imageProcessor.js';

const router = express.Router();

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
          primaryImage: d.generatedDesign?.primaryImageUrl || d.suggestedDesigns?.[0]?.imageUrl,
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
  { name: 'outfitPhoto', maxCount: 3 }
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
        userTextDescription: textDescription // Pass original user text for coverage/density keywords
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
          culturalSignificance: design.culturalSignificance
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
      data: hennaDesign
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

    // Update the design with primary image
    hennaDesign.suggestedDesigns[designIndex].imageUrl = result.imageUrl;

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

export default router;
