import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { moderateImageFile, detectFacesInImage } from '../utils/imageModeration.js';
import { compressUploadedImages } from '../utils/imageProcessor.js';
import { generateReferenceImage } from '../services/imageGeneration.js';
import { searchYouTubeTutorials } from '../services/youtubeSearch.js';

const router = express.Router();

// Multer for outfit photo upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/hairdo/';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png|webp/.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only image files are allowed'));
  },
});

// Auth middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ success: false, message: 'No token' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

/**
 * POST /api/hairdo/suggest
 *
 * Accepts an outfit photo + optional hair preferences. Returns 3-5
 * hairstyle suggestions each with:
 *   - text description + step-by-step cues
 *   - a generated reference image (Vertex / Flux)
 *   - 1-2 YouTube tutorial links
 *
 * Also cross-references the user's existing style analysis (face shape,
 * hair texture, hair color) if available.
 */
router.post(
  '/suggest',
  authenticate,
  upload.single('outfitPhoto'),
  compressUploadedImages(1024, 85),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Please upload an outfit photo.' });
      }

      // Moderate the uploaded photo
      const mod = await moderateImageFile(req.file.path);
      if (!mod.safe) {
        try { fs.unlinkSync(req.file.path); } catch {}
        return res.status(400).json({ success: false, message: mod.reason });
      }

      // Parse preferences from body
      const hairPreference = req.body.hairPreference ? JSON.parse(req.body.hairPreference) : {};
      const styles = hairPreference.styles || [];
      const effort = hairPreference.effort || 'quick';
      const heatTools = hairPreference.heatTools === true || hairPreference.heatTools === 'true';
      const accessories = hairPreference.accessories || [];

      // Load user's existing style analysis for cross-referencing
      const user = await User.findById(req.userId);
      const clothingPref = user?.profile?.preferences?.clothingPreference || [];

      // Find the user's most recent style session for face/hair data
      const StyleSession = (await import('../models/StyleSession.js')).default;
      const latestSession = await StyleSession.findOne({ userId: req.userId, status: 'completed' })
        .sort({ createdAt: -1 });
      const analysis = latestSession?.analysis || {};

      const faceShape = analysis.features?.faceShape || 'unknown';
      const hairColor = analysis.features?.hairColor || 'unknown';
      const skinTone = analysis.skinTone || 'medium';
      const gender = analysis.gender || 'not-specified';
      const genderWord = gender === 'male' ? 'man' : gender === 'female' ? 'woman' : 'person';

      // Read the outfit photo as base64 for Gemini
      const imageBuffer = fs.readFileSync(req.file.path);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = req.file.mimetype || 'image/jpeg';

      // Call Gemini to analyze outfit + suggest hairstyles
      const { GoogleGenAI } = await import('@google/genai');
      const geminiClient = new GoogleGenAI({
        vertexai: true,
        project: process.env.GOOGLE_CLOUD_PROJECT_ID,
        location: 'us-central1',
      });
      const model = geminiClient.models;

      const styleHint = styles.length > 0 ? `The user prefers these styles: ${styles.join(', ')}.` : '';
      const effortHint = `Time available: ${effort === 'quick' ? 'under 5 minutes' : effort === 'moderate' ? '5-15 minutes' : '15+ minutes (elaborate ok)'}.`;
      const heatHint = heatTools ? 'Heat tools (curling iron, straightener) are available.' : 'NO heat tools available — suggest heat-free styles only.';
      const accessoryHint = accessories.length > 0 ? `Available accessories: ${accessories.join(', ')}.` : '';
      const cultureHint = clothingPref.includes('indian')
        ? 'Include Indian hairstyle options where appropriate (gajra bun, side braid with flowers, maang tikka-friendly styles).'
        : '';

      const geminiPrompt = `You are an expert hairstylist. Analyze this outfit photo and suggest 4 hairstyles that complement it.

CONTEXT ABOUT THE PERSON:
- Face shape: ${faceShape}
- Hair color: ${hairColor}
- Skin tone: ${skinTone}
- Gender: ${genderWord}
${styleHint}
${effortHint}
${heatHint}
${accessoryHint}
${cultureHint}

First, briefly describe the outfit you see (occasion, formality, colors, neckline).
Then suggest 4 hairstyles that:
1. Complement the outfit's style and occasion
2. Flatter the person's face shape
3. Respect the time/effort constraint
4. Only use heat tools if available

Return ONLY valid JSON (no markdown):
{
  "outfitAnalysis": {
    "occasion": "what occasion this outfit suits",
    "formality": "casual/smart casual/formal/black tie",
    "colors": ["main colors"],
    "neckline": "neckline description"
  },
  "suggestions": [
    {
      "name": "Hairstyle Name",
      "description": "2-3 sentence description of the look and why it works with this outfit",
      "steps": ["Step 1: ...", "Step 2: ...", "Step 3: ..."],
      "timeMinutes": 5,
      "needsHeat": false,
      "accessories": ["any accessories needed"],
      "searchQuery": "YouTube search query for this tutorial (e.g. 'easy low bun tutorial medium hair')"
    }
  ]
}`;

      const geminiResponse = await model.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { data: base64Image, mimeType } },
              { text: geminiPrompt },
            ],
          },
        ],
      });

      const responseText = geminiResponse?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text)
        .join('') || '';

      // Parse JSON from response
      let parsed;
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        parsed = JSON.parse(jsonMatch?.[0] || responseText);
      } catch (parseErr) {
        console.error('Hairdo Gemini parse error:', parseErr.message);
        return res.status(500).json({ success: false, message: 'Failed to parse hairstyle suggestions.' });
      }

      const suggestions = parsed.suggestions || [];

      // Enrich each suggestion with a reference image + YouTube tutorials (in parallel)
      const enriched = await Promise.all(
        suggestions.slice(0, 4).map(async (sug) => {
          // Reference image
          const imgPrompt = [
            `Professional hairstyle reference photo of a ${genderWord}`,
            hairColor !== 'unknown' ? `with ${hairColor.toLowerCase()} hair` : '',
            skinTone !== 'medium' ? `and ${skinTone.toLowerCase()} skin` : '',
            `styled with ${sug.name}`,
            'clean background, soft lighting, showing the hairstyle from a flattering angle, photorealistic',
          ]
            .filter(Boolean)
            .join(', ');
          const imagePromise = generateReferenceImage(imgPrompt, { aspectRatio: '1:1' });

          // YouTube tutorials
          const ytPromise = searchYouTubeTutorials(sug.searchQuery || `${sug.name} tutorial`, 2);

          const [imageUrl, tutorials] = await Promise.all([imagePromise, ytPromise]);

          return {
            ...sug,
            imageUrl: imageUrl || null,
            tutorials: tutorials || [],
          };
        })
      );

      // Clean up temp file
      try { fs.unlinkSync(req.file.path); } catch {}

      res.json({
        success: true,
        data: {
          outfitAnalysis: parsed.outfitAnalysis || null,
          suggestions: enriched,
        },
      });
    } catch (error) {
      console.error(`[User: ${req.userId}] Hairdo suggestion error:`, error);
      // Clean up temp file on error
      if (req.file?.path) {
        try { fs.unlinkSync(req.file.path); } catch {}
      }
      res.status(500).json({
        success: false,
        message: 'Failed to generate hairstyle suggestions: ' + error.message,
      });
    }
  }
);

export default router;
