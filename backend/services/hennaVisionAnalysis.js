import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

console.log('🎨 Initializing Henna Vision Analysis Service...');

// Lazy-loaded clients (reuse pattern from nailVisionAnalysis.js)
let geminiClient = null;
let geminiChecked = false;

/**
 * Get Gemini client
 */
async function getGeminiClient() {
  if (geminiChecked) return geminiClient;
  geminiChecked = true;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    geminiClient = new GoogleGenerativeAI(apiKey);
    console.log('   ✅ Gemini client initialized');
    return geminiClient;
  } catch (error) {
    console.error('   ❌ Gemini init failed:', error.message);
    return null;
  }
}

/**
 * Prepare images as base64
 */
async function prepareImages(photoPaths) {
  if (!photoPaths || photoPaths.length === 0) {
    return [];
  }

  const images = [];

  for (let i = 0; i < photoPaths.length; i++) {
    const photoPath = photoPaths[i];
    const cleanPath = photoPath.startsWith('/') ? photoPath.substring(1) : photoPath;
    const fullPath = path.join(process.cwd(), cleanPath);

    if (!fs.existsSync(fullPath)) {
      console.warn(`   ⚠️ Image file not found: ${fullPath}`);
      continue;
    }

    const imageData = fs.readFileSync(fullPath);
    const base64 = imageData.toString('base64');

    const ext = path.extname(photoPath).toLowerCase();
    const mediaTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp'
    };
    const mediaType = mediaTypes[ext] || 'image/jpeg';

    images.push({ base64, mediaType, fullPath });
  }

  return images;
}

/**
 * Content moderation - check for unsafe content
 */
function checkContentSafety(textDescription, predefinedOptions) {
  const unsafePatterns = [
    /violence|violent|blood|gore|weapon|gun|knife|attack|harm|hurt/i,
    /self.?harm|suicide|cutting|overdose/i,
    /obscene|pornographic|sexual|explicit|nsfw/i,
    /hate|racist|discriminat/i,
    /black\s+henna/i // Only natural henna allowed - black henna is harmful!
  ];

  const combinedText = [
    textDescription,
    predefinedOptions?.designStyle?.join(' '),
    predefinedOptions?.patterns?.join(' '),
    predefinedOptions?.occasion
  ].filter(Boolean).join(' ');

  for (const pattern of unsafePatterns) {
    if (pattern.test(combinedText)) {
      return {
        safe: false,
        reason: pattern.source.includes('black\\s+henna')
          ? 'Black henna contains harmful chemicals (PPD). Only natural henna is safe and allowed.'
          : 'Content contains inappropriate or unsafe keywords'
      };
    }
  }

  return { safe: true };
}

/**
 * Get the henna analysis prompt with safety guardrails
 */
function getHennaAnalysisPrompt(textDescription, predefinedOptions, hasPhotos, hasBodyPartPhoto, hasOutfitPhoto) {
  // Format body part details for the prompt
  let bodyPartDetailsText = '';
  if (predefinedOptions?.bodyPartDetails) {
    const details = predefinedOptions.bodyPartDetails;
    const detailParts = [];
    for (const [part, selections] of Object.entries(details)) {
      if (Array.isArray(selections) && selections.length > 0) {
        detailParts.push(`${part}: ${selections.join(', ')}`);
      }
    }
    if (detailParts.length > 0) {
      bodyPartDetailsText = `\n- Body Part SPECIFIC Areas: ${detailParts.join('; ')}`;
    }
  }

  const optionsText = predefinedOptions ? `
PREDEFINED OPTIONS:
- Body Parts Selected: ${predefinedOptions.bodyParts?.join(', ') || predefinedOptions.bodyPart || 'not specified'}${bodyPartDetailsText}
- Design Styles: ${predefinedOptions.designStyle?.join(', ') || 'none specified'}
- Occasion: ${predefinedOptions.occasion || 'none specified'}
- Complexity: ${predefinedOptions.complexity || 'none specified'}
- Patterns: ${predefinedOptions.patterns?.join(', ') || 'none specified'}
- Coverage Density: ${predefinedOptions.coverage || 'none specified'}
- Custom Coverage Instructions: ${predefinedOptions.customCoverage || 'none'}
` : '';

  const photoContext = hasPhotos ?
    'Analyze the inspiration photos provided to understand the user\'s henna style preferences.' :
    'No inspiration photos provided - design based on text description and options.';

  const bodyPartPhotoContext = hasBodyPartPhoto ?
    `\n\n=== BODY PART PHOTO ANALYSIS ===
A photo of the user's body part (hand/foot/arm) has been provided. Please analyze:
1. **Body Part View**: CRITICAL - Determine if this is:
   - BACK OF HAND (dorsal view): nails visible, knuckles showing, manicure-style photo
   - PALM: palm lines visible, fingers extended with palms facing camera
   - FEET: top of feet vs soles

   In "extractedContext", include a field describing the view (e.g., "back of hand", "palm", "both palms", etc.)

2. **Skin Tone**: Identify the skin tone (fair, light, medium, tan, deep, dark) and undertones (warm, cool, neutral)
3. **Predicted Henna Stain Color**: Based on skin tone, predict the final henna stain color:
   - Fair skin: typically light to medium orange-brown
   - Medium skin: medium to dark brown
   - Deep/dark skin: deep brown to dark reddish-brown
4. **Henna Quality Recommendation**: Recommend henna quality needed for best results
5. **Skin Preparation**: Suggest prep steps for darker, longer-lasting stain
6. **Aftercare**: Provide aftercare tips specific to their skin type

**IMPORTANT**: Include the "skinAnalysis" object in your response with all fields including predictedHennaColor.` :
    '\n\nNo body part photo provided - henna color predictions will be general.\n\n**IMPORTANT**: If no body part photo is provided, set "skinAnalysis" to null in your response.';

  const outfitPhotoContext = hasOutfitPhoto ?
    `\n\n=== OUTFIT PHOTO ANALYSIS ===
A photo of the user's outfit has been provided. Please analyze:
1. **Outfit Colors**: Identify dominant and accent colors
2. **Outfit Style**: Determine if it's traditional, modern, formal, casual, etc.
3. **Cultural Context**: If it's traditional attire (lehenga, saree, salwar, etc.), note the cultural style
4. **Pattern Coordination**: Recommend henna patterns that complement or contrast beautifully with the outfit

**CRITICAL**: Design henna that harmonizes with the outfit's colors, style, and cultural context. Include outfit analysis in "extractedContext".` :
    '\n\nNo outfit photo provided - henna designs will be based on description and preferences only.';

  return `You are an expert henna (mehndi) artist with deep knowledge of traditional and modern henna designs from various cultures (Indian, Pakistani, Arabic, Moroccan, etc.). ${photoContext}${bodyPartPhotoContext}${outfitPhotoContext}

=== SAFETY GUARDRAILS ===
IMMEDIATELY REJECT if the request contains:
- Violence, harm, gore, weapons, or self-harm imagery
- Obscene, pornographic, or explicit sexual content
- Hate speech or discriminatory content
- **BLACK HENNA** - This is CRITICAL! Black henna contains PPD (para-phenylenediamine) which can cause severe allergic reactions, chemical burns, and permanent scarring. ONLY natural brown/orange henna is safe. If user mentions black henna, REJECT and explain the dangers.

If unsafe content detected, return: {"contentSafe": false, "moderationFlags": ["reason"]}

=== USER INPUT ===
Text Description: "${textDescription}"
${optionsText}

=== INSTRUCTIONS ===
**CRITICAL - MULTIPLE BODY PARTS REQUIREMENT**: If the user selected MULTIPLE body parts (e.g., "hands, feet, arms"), you MUST create SEPARATE design recommendations for EACH body part:
- If user wants "hands + feet", provide AT LEAST 2 designs for hands AND AT LEAST 2 designs for feet (minimum 4 total)
- If user wants "hands + feet + arms", provide AT LEAST 2 designs for EACH: hands (2+), feet (2+), and arms (2+) (minimum 6 total)
- Each design MUST have a "bodyPart" field that EXACTLY matches one of the selected body parts
- DO NOT create generic designs that mention multiple body parts - each design is for ONE specific body part
- The "bodyPart" field MUST use the exact same terminology as the user's selection (e.g., if user selected "hands", use "hands" not "hand")

**MINIMUM DESIGN COUNT**:
- Single body part: provide 3-4 design options
- Multiple body parts: provide AT LEAST 2 designs per body part (more is better)

Provide personalized henna design recommendations based on:
1. Body part (hands, feet, arms, etc.) and desired coverage - CREATE SEPARATE DESIGNS FOR EACH SELECTED BODY PART
2. Design style preferences (Traditional Indian, Arabic, Modern, etc.)
3. Occasion (wedding, festival, casual, etc.)
4. Complexity level and time available
5. **CRITICAL - User's Pattern preferences**: If the user specified patterns (like "mango, elephant", "peacock, paisley", etc.), you MUST incorporate these specific motifs prominently in ALL your design recommendations. Do NOT ignore user-specified patterns.
6. Cultural significance and meaning of motifs

For each design:
- **MUST include "bodyPart" field** specifying which body part this design is for (hands/feet/arms/etc.)
- **MUST include user-specified patterns/motifs** in the "patterns" array - these are NON-NEGOTIABLE
- Generate creative, culturally-informed recommendations
- Explain the cultural origin and significance
- Provide realistic time estimates
- Suggest appropriate patterns and motifs appropriate for that specific body part
- Consider the occasion and outfit (if provided)

=== RETURN FORMAT ===
Return valid JSON ONLY (no markdown, no code blocks).

**IMPORTANT NOTE**: The example below shows designs for multiple body parts (hands, feet, arms) for illustration.
- If the user selected ONLY ONE body part, provide 3-4 designs all for that same body part
- If the user selected MULTIPLE body parts, provide AT LEAST 2 designs for EACH body part (as shown in the example)

{
  "contentSafe": true,
  "moderationFlags": [],
  "confidence": 90,
  "extractedContext": {
    "bodyPart": "hands",
    "occasion": "wedding",
    "stylePreference": "traditional Indian with modern elements",
    "timeAvailable": "2-3 hours",
    "outfitAnalysis": {
      "dominantColors": ["red", "gold"],
      "style": "traditional bridal",
      "culturalContext": "Indian wedding lehenga",
      "recommendedCoordination": "use gold accents and traditional motifs to complement outfit"
    }
  },
  "skinAnalysis": {
    "skinTone": "medium",
    "undertones": "warm",
    "predictedHennaColor": "dark reddish-brown",
    "hennaQualityRecommendation": "Use fresh, organic henna paste made within 24 hours for darkest stain",
    "skinPreparation": [
      "Exfoliate hands/feet 24 hours before application",
      "Apply eucalyptus or tea tree oil before henna for darker stain",
      "Ensure skin is clean and dry, no lotions or oils immediately before"
    ],
    "aftercareTips": [
      "Keep henna on for 6-8 hours minimum (overnight is best)",
      "Seal with lemon-sugar mixture after paste dries",
      "Avoid water for 24 hours after removal",
      "Apply natural oils (coconut, olive) to protect and darken stain",
      "Stain will darken over 24-48 hours to final color"
    ]
  },
  "suggestedDesigns": [
    {
      "title": "Traditional Bridal Full Hand Mehndi",
      "bodyPart": "hands",
      "description": "Intricate Indian bridal design covering full hands with peacock motifs, paisley patterns, and traditional elements like bride and groom figures hidden in the design",
      "reasoning": "Perfect for wedding occasion, matches red and gold outfit, showcases traditional craftsmanship",
      "culturalOrigin": "Indian/Pakistani",
      "patterns": ["peacock", "paisley", "floral vines", "mandala", "bride-groom motifs", "traditional symbols"],
      "complexity": "intricate",
      "estimatedTime": "3-4 hours for both hands",
      "bestFor": "Brides or close family members at traditional Indian/Pakistani weddings",
      "culturalSignificance": "In Indian tradition, darker mehndi symbolizes the groom's love. Hidden initials and figures represent the marriage bond."
    },
    {
      "title": "Arabic Gulf-Style Hand Henna",
      "bodyPart": "hands",
      "description": "Bold, flowing Arabic vines and leaves with open spaces, elegant and quick to apply",
      "reasoning": "Faster application time while still being elegant and special for the occasion",
      "culturalOrigin": "Arabic/Gulf",
      "patterns": ["flowing vines", "large leaves", "floral elements", "bold lines"],
      "complexity": "medium",
      "estimatedTime": "1.5-2 hours for both hands",
      "bestFor": "Wedding guests who want elegant henna without the time commitment",
      "culturalSignificance": "Arabic henna emphasizes bold, organic flowing patterns inspired by nature"
    },
    {
      "title": "Traditional Bridal Feet Mehndi",
      "bodyPart": "feet",
      "description": "Intricate design for feet with toe patterns, ankle bands, and sole coverage",
      "reasoning": "Complements hand designs for complete bridal look",
      "culturalOrigin": "Indian/Pakistani",
      "patterns": ["floral", "paisley", "toe rings pattern", "ankle chain motifs"],
      "complexity": "intricate",
      "estimatedTime": "2-3 hours for both feet",
      "bestFor": "Brides wanting complete traditional look",
      "culturalSignificance": "Feet henna is considered auspicious for brides"
    },
    {
      "title": "Flowing Arm Sleeve Design",
      "bodyPart": "arms",
      "description": "Elegant flowing design from wrist to shoulder with vines and florals",
      "reasoning": "Extends the bridal henna for dramatic effect",
      "culturalOrigin": "Indo-Arabic Fusion",
      "patterns": ["flowing vines", "flowers", "leaves", "decorative bands"],
      "complexity": "medium to intricate",
      "estimatedTime": "2-3 hours per arm",
      "bestFor": "Brides wanting extended coverage beyond hands",
      "culturalSignificance": "Modern interpretation of traditional bridal henna"
    }
  ],
  "bodyPart": "hands",
  "designStyles": ["Traditional Indian/Pakistani", "Arabic/Gulf", "Fusion"],
  "dominantPatterns": ["floral", "paisley", "peacock", "vines"],
  "complexity": "intricate",
  "estimatedApplicationTime": "2-4 hours depending on design choice",
  "estimatedWearTime": "1-2 weeks",
  "culturalSignificance": "Henna has been used for centuries in South Asian, Middle Eastern, and North African cultures for weddings, festivals, and celebrations. Each region has distinctive styles and cultural meanings attached to specific motifs.",
  "applicationGuide": {
    "preparation": [
      "Purchase fresh, natural henna (check for 100% pure henna, no additives)",
      "Mix henna powder with lemon juice, tea, or coffee 8-12 hours before use",
      "Add essential oils (eucalyptus, tea tree, lavender) for darker stain",
      "Exfoliate skin 24 hours before application",
      "Ensure skin is clean, dry, and free of lotions before application"
    ],
    "applicationTips": [
      "Use a cone or applicator bottle for precise lines",
      "Start with back of hand, work towards fingers",
      "Keep steady pressure for consistent line width",
      "Let each section dry before moving to prevent smudging",
      "Work in a comfortable position to avoid hand tremors"
    ],
    "dryingTime": "30-60 minutes until completely dry to touch",
    "removalTiming": "Keep henna paste on for minimum 6-8 hours (overnight recommended for darkest color)",
    "aftercare": [
      "Apply lemon-sugar sealant after paste dries (mix juice of 1 lemon with 2 tbsp sugar)",
      "Scrape off dried paste gently, do not wash with water",
      "Avoid water contact for 24 hours",
      "Apply natural oils (coconut, olive, or mustard oil) 2-3 times daily",
      "Avoid chlorine, harsh soaps, and excessive scrubbing",
      "Color will develop over 24-48 hours"
    ],
    "expectedStainDevelopment": "Initial orange color will oxidize to dark brown/reddish-brown over 24-48 hours. Final color depends on skin tone, body part (hands/feet darken more), and henna quality.",
    "avoidDuring": [
      "Water for first 24 hours",
      "Swimming pools (chlorine fades henna)",
      "Harsh chemical soaps and detergents",
      "Excessive scrubbing or exfoliation",
      "Prolonged water exposure like dishwashing (wear gloves)"
    ]
  },
  "clarifyingQuestions": [
    "Do you have a henna artist or will you apply yourself?",
    "How much time do you have for the application?",
    "Do you prefer bold or delicate patterns?"
  ]
}

CRITICAL: Return ONLY the JSON object, no other text. Include culturalSignificance for designs when relevant.`;
}

/**
 * Call Google Gemini API
 */
async function callGemini(images, prompt) {
  const client = await getGeminiClient();
  if (!client) return null;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001'];

  for (const modelName of models) {
    try {
      const model = client.getGenerativeModel({ model: modelName });

      const parts = [];
      if (images.length > 0) {
        images.forEach(img => {
          parts.push({
            inlineData: {
              data: img.base64,
              mimeType: img.mediaType
            }
          });
        });
      }
      parts.push(prompt);

      const result = await model.generateContent(parts);
      const response = await result.response;
      return response.text();
    } catch (error) {
      continue;
    }
  }

  return null;
}

/**
 * Parse AI response to JSON
 */
function parseResponse(responseText) {
  try {
    return JSON.parse(responseText);
  } catch {}

  const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[1]);
    } catch {}
  }

  const objectMatch = responseText.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[0]);
    } catch {}
  }

  throw new Error('Could not parse AI response as JSON');
}

/**
 * Main function: Analyze henna design request
 */
export async function analyzeHennaDesign({
  photoPaths = [],
  bodyPartPhotoPath = null,
  bodyPartPhotoPaths = [],
  outfitPhotoPath = null,
  outfitPhotoPaths = [],
  textDescription,
  predefinedOptions = null,
  userId = null,
  sessionId = null
}) {
  const startTime = Date.now();

  try {
    // Support both old single path and new multiple paths
    const actualBodyPartPhotoPaths = bodyPartPhotoPaths.length > 0 ? bodyPartPhotoPaths : (bodyPartPhotoPath ? [bodyPartPhotoPath] : []);
    const actualOutfitPhotoPaths = outfitPhotoPaths.length > 0 ? outfitPhotoPaths : (outfitPhotoPath ? [outfitPhotoPath] : []);

    // Content safety check (especially for black henna)
    const safetyCheck = checkContentSafety(textDescription, predefinedOptions);
    if (!safetyCheck.safe) {
      return {
        contentSafe: false,
        moderationFlags: [safetyCheck.reason],
        error: safetyCheck.reason
      };
    }

    // Prepare images (may be empty)
    const images = await prepareImages(photoPaths);
    const hasPhotos = images.length > 0;

    // Prepare body part photos separately if provided
    const bodyPartImages = await prepareImages(actualBodyPartPhotoPaths);
    const hasBodyPartPhoto = bodyPartImages.length > 0;

    // Prepare outfit photos separately if provided
    const outfitImages = await prepareImages(actualOutfitPhotoPaths);
    const hasOutfitPhoto = outfitImages.length > 0;

    // Combine all images for analysis
    const allImages = [...images, ...bodyPartImages, ...outfitImages];

    // Get analysis prompt
    const prompt = getHennaAnalysisPrompt(
      textDescription,
      predefinedOptions,
      hasPhotos,
      hasBodyPartPhoto,
      hasOutfitPhoto
    );

    // Try Gemini
    let responseText = await callGemini(allImages, prompt);
    let provider = responseText ? 'Google Gemini' : null;

    // Parse response
    if (responseText) {
      const responseTime = Date.now() - startTime;
      console.log(`\n✅ Henna analysis from ${provider}`);

      const analysis = parseResponse(responseText);

      // Fail closed: if the model didn't return contentSafe, treat the
      // response as untrusted and mark unsafe. The previous default was
      // true, which let any parsing failure silently bypass the check.
      if (!analysis.hasOwnProperty('contentSafe')) {
        console.warn('   ⚠️ contentSafe missing from analysis — failing closed');
        analysis.contentSafe = false;
        analysis.moderationFlags = analysis.moderationFlags || ['Content safety could not be verified'];
      }

      console.log('   Confidence:', analysis.confidence + '%');
      console.log('   Designs:', analysis.suggestedDesigns?.length || 0);
      console.log('   Response Time:', responseTime + 'ms\n');

      // CRITICAL: Detect if the photo shows back of hand (nails visible, manicure-style view)
      // This is needed to generate manicure-style mehendi instead of traditional palm-view henna
      if (!analysis.bodyPartDetails || Object.keys(analysis.bodyPartDetails).length === 0) {
        const bodyPart = (analysis.bodyPart || analysis.extractedContext?.bodyPart || '').toLowerCase();

        if (bodyPart.includes('hand')) {
          // Check if the image description or context suggests back of hand view
          const imageContextText = JSON.stringify(analysis.extractedContext || {}).toLowerCase();
          const isBackOfHand =
            imageContextText.includes('back of hand') ||
            imageContextText.includes('back of the hand') ||
            imageContextText.includes('nails') ||
            imageContextText.includes('nail') ||
            imageContextText.includes('fingernails') ||
            imageContextText.includes('manicure') ||
            imageContextText.includes('knuckles') ||
            imageContextText.includes('dorsal') ||
            (bodyPart === 'back of hand' || bodyPart === 'back of hands');

          if (isBackOfHand) {
            analysis.bodyPartDetails = { hands: ['back_of_hand'] };
            console.log('   🖐️ DETECTED: Back of hand view - will generate manicure-style mehendi');
          } else {
            // Default to both sides for full hand view
            analysis.bodyPartDetails = { hands: ['full_hand'] };
            console.log('   🖐️ DETECTED: Full hand view - will generate both palm and back designs');
          }
        }
      }

      return analysis;
    }

    throw new Error('Gemini API unavailable');

  } catch (error) {
    console.error('\n❌ Henna Analysis Error:', error.message);
    throw error;
  }
}

export default analyzeHennaDesign;
