import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

dotenv.config();

console.log('💅 Initializing Nail Vision Analysis Service...');

// Lazy-loaded clients (reuse pattern from visionAnalysis.js)
let openaiClient = null;
let openaiChecked = false;
let anthropicClient = null;
let anthropicChecked = false;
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
 * Get Perplexity API key
 */
function getPerplexityKey() {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (apiKey && apiKey.startsWith('pplx-')) {
    return apiKey;
  }
  return null;
}

/**
 * Get OpenAI client
 */
async function getOpenAIClient() {
  if (openaiChecked) return openaiClient;
  openaiChecked = true;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || !apiKey.startsWith('sk-')) return null;

  try {
    const OpenAIModule = await import('openai');
    const OpenAI = OpenAIModule.default || OpenAIModule.OpenAI || OpenAIModule;
    openaiClient = new OpenAI({ apiKey });
    return openaiClient;
  } catch (error) {
    console.error('   ❌ OpenAI init failed:', error.message);
    return null;
  }
}

/**
 * Get Anthropic client
 */
async function getAnthropicClient() {
  if (anthropicChecked) return anthropicClient;
  anthropicChecked = true;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || !apiKey.startsWith('sk-ant-')) return null;

  try {
    const AnthropicModule = await import('@anthropic-ai/sdk');
    const Anthropic = AnthropicModule.default || AnthropicModule.Anthropic || AnthropicModule;
    anthropicClient = new Anthropic({ apiKey });
    return anthropicClient;
  } catch (error) {
    console.error('   ❌ Anthropic init failed:', error.message);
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
    /black\s+henna/i // Only natural henna allowed
  ];

  const combinedText = [
    textDescription,
    predefinedOptions?.colors?.join(' '),
    predefinedOptions?.themes?.join(' '),
    predefinedOptions?.styles?.join(' ')
  ].filter(Boolean).join(' ');

  for (const pattern of unsafePatterns) {
    if (pattern.test(combinedText)) {
      return {
        safe: false,
        reason: 'Content contains inappropriate or unsafe keywords'
      };
    }
  }

  return { safe: true };
}

/**
 * Extract context from minimal text input
 */
function extractContextClues(textDescription) {
  const context = {
    outfitColors: [],
    eventType: null,
    vibe: null,
    seasonality: null
  };

  const text = textDescription.toLowerCase();

  // Extract colors
  const colorPatterns = {
    red: /\bred\b|\bcrimson\b|\bburgundy\b|\bmaroon\b/,
    pink: /\bpink\b|\brose\b|\bblush\b/,
    blue: /\bblue\b|\bnavy\b|\bteal\b|\bcyan\b/,
    green: /\bgreen\b|\bemerald\b|\bmint\b|\bsage\b/,
    yellow: /\byellow\b|\bgold\b|\bmustard\b/,
    orange: /\borange\b|\bcoral\b|\bpeach\b/,
    purple: /\bpurple\b|\bviolet\b|\blavender\b|\bplum\b/,
    black: /\bblack\b/,
    white: /\bwhite\b|\bivory\b/,
    brown: /\bbrown\b|\btan\b|\bbeige\b/,
    silver: /\bsilver\b|\bmetallic\b/,
    gold: /\bgold\b|\bgolden\b/
  };

  for (const [color, pattern] of Object.entries(colorPatterns)) {
    if (pattern.test(text)) {
      context.outfitColors.push(color);
    }
  }

  // Extract event type
  const eventPatterns = {
    'indian wedding': /indian\s+wedding|desi\s+wedding|shaadi|sangeet|mehndi|haldi/,
    'wedding': /wedding|bride|bridal/,
    'formal event': /formal|gala|black\s+tie|cocktail\s+party/,
    'casual': /casual|everyday|daily/,
    'party': /party|celebration|night\s+out/,
    'festival': /festival|concert|rave/,
    'date': /date|romantic|dinner/,
    'work': /work|office|professional|business/,
    'vacation': /vacation|beach|travel|tropical/
  };

  for (const [event, pattern] of Object.entries(eventPatterns)) {
    if (pattern.test(text)) {
      context.eventType = event;
      break;
    }
  }

  // Extract vibe/style
  const vibePatterns = {
    'elegant': /elegant|classy|sophisticated|chic/,
    'fun': /fun|playful|cute|quirky/,
    'edgy': /edgy|bold|dramatic|gothic/,
    'minimalist': /minimal|simple|clean|neutral/,
    'glamorous': /glamorous|glam|sparkly|glitter/,
    'natural': /natural|organic|earthy|nude/,
    'vintage': /vintage|retro|classic/
  };

  for (const [vibe, pattern] of Object.entries(vibePatterns)) {
    if (pattern.test(text)) {
      context.vibe = vibe;
      break;
    }
  }

  // Extract seasonality
  const seasonPatterns = {
    'spring': /spring|easter|pastel/,
    'summer': /summer|beach|bright|tropical/,
    'fall': /fall|autumn|thanksgiving|halloween|cozy/,
    'winter': /winter|christmas|holiday|snow|festive/
  };

  for (const [season, pattern] of Object.entries(seasonPatterns)) {
    if (pattern.test(text)) {
      context.seasonality = season;
      break;
    }
  }

  return context;
}

/**
 * Get the nail analysis prompt with safety guardrails
 */
function getNailAnalysisPrompt(textDescription, predefinedOptions, contextClues, hasPhotos, hasHandPhoto, hasOutfitPhoto) {
  const optionsText = predefinedOptions ? `
PREDEFINED OPTIONS:
- Colors: ${predefinedOptions.colors?.join(', ') || 'none specified'}
- Themes: ${predefinedOptions.themes?.join(', ') || 'none specified'}
- Styles: ${predefinedOptions.styles?.join(', ') || 'none specified'}
- Occasions: ${predefinedOptions.occasions?.join(', ') || 'none specified'}
` : '';

  const contextText = `
EXTRACTED CONTEXT:
- Outfit Colors: ${contextClues.outfitColors.join(', ') || 'none detected'}
- Event Type: ${contextClues.eventType || 'none detected'}
- Vibe: ${contextClues.vibe || 'none detected'}
- Seasonality: ${contextClues.seasonality || 'current season'}
`;

  const photoContext = hasPhotos ?
    'Analyze the inspiration photos provided.' :
    'No inspiration photos provided - design based on text description.';

  const handPhotoContext = hasHandPhoto ?
    `\n\n=== HAND PHOTO ANALYSIS ===
A photo of the user's hand has been provided. Please analyze:
1. **Skin Tone**: Identify the skin tone (fair, light, medium, tan, deep, dark) and undertones (warm, cool, neutral)
2. **Skin Condition**: Look for visible signs of:
   - Dryness or dehydration
   - Texture issues
   - Cuticle health
   - Overall skin health
3. **Hand Shape**: Analyze finger length, nail bed size, and hand proportions
4. **Color Recommendations**: Based on the skin tone and undertones, recommend colors that will complement their natural coloring

If you detect any skin concerns, provide helpful tips in the "skinCareTips" field.

**IMPORTANT**: Include the "skinAnalysis" object in your response with all fields.` :
    '\n\nNo hand photo provided - color recommendations will be general.\n\n**IMPORTANT**: If no hand photo is provided, set "skinAnalysis" to null in your response.';

  const outfitPhotoContext = hasOutfitPhoto ?
    `\n\n=== OUTFIT PHOTO ANALYSIS ===
A photo of the user's outfit has been provided. Please analyze:
1. **Outfit Colors**: Identify the dominant colors, accent colors, and overall color scheme
2. **Outfit Style**: Determine the style (casual, formal, elegant, edgy, boho, modern, traditional, etc.)
3. **Outfit Vibe**: What's the overall mood/aesthetic (romantic, professional, fun, glamorous, minimalist, etc.)
4. **Pattern & Texture**: Note any patterns (floral, geometric, solid) and textures (silk, lace, denim, etc.)
5. **Color Matching Strategy**: Based on the outfit, recommend whether nail colors should:
   - Match the outfit exactly
   - Complement with analogous colors
   - Contrast for a bold statement
   - Use accent colors from the outfit

**CRITICAL**: Use the outfit analysis to inform ALL nail design recommendations. The nail designs should harmonize with the outfit's colors, style, and vibe. Include the outfit color analysis in the "extractedContext" field.` :
    '\n\nNo outfit photo provided - nail designs will be based on text description and preferences only.';

  return `You are an expert nail artist and designer. ${photoContext}${handPhotoContext}${outfitPhotoContext}

=== SAFETY GUARDRAILS ===
IMMEDIATELY REJECT if the request contains:
- Violence, harm, gore, weapons, or self-harm imagery
- Obscene, pornographic, or explicit sexual content
- Hate speech or discriminatory content
- Black henna or harmful chemicals (only natural henna allowed for future henna feature)

If unsafe content detected, return: {"contentSafe": false, "moderationFlags": ["reason"]}

=== USER INPUT ===
Text Description: "${textDescription}"
${optionsText}
${contextText}

=== INSTRUCTIONS ===
The user may have minimal information. That's OK! Extract what you can from:
1. The text description (look for colors, events, vibes)
2. Predefined options if selected
3. Photos if provided
4. Context clues extracted above

If input is minimal (like "my outfit is red and im attending an indian wedding"):
- Provide 3-4 DISTINCT nail design options
- Each option should have different styles/approaches
- Explain WHY each design works for their context
- Ask 1-2 optional follow-up questions they COULD answer

NEVER say "not enough information" - always provide creative options!

=== RETURN FORMAT ===
Return valid JSON ONLY (no markdown, no code blocks).

**CRITICAL VALIDATION RULES:**
- "difficultyLevel" must be EXACTLY one of: "beginner", "intermediate", or "advanced" (NO compound values like "intermediate to advanced")
- All enum fields must use exact values specified below

{
  "contentSafe": true,
  "moderationFlags": [],
  "confidence": 85,
  "extractedContext": {
    "outfitColors": ["red", "gold"],
    "eventType": "indian wedding",
    "vibe": "elegant",
    "seasonality": "current",
    "outfitAnalysis": {
      "dominantColors": ["red", "gold", "cream"],
      "accentColors": ["gold"],
      "style": "traditional indian",
      "vibe": "elegant and festive",
      "patterns": ["embroidered", "beaded"],
      "textures": ["silk", "satin"],
      "colorMatchingStrategy": "complement with analogous colors - use outfit's gold accents"
    }
  },
  "skinAnalysis": {
    "skinTone": "medium",
    "undertones": "warm",
    "skinCondition": {
      "dryness": "mild",
      "textureIssues": "none",
      "cuticleHealth": "good",
      "overallHealth": "healthy"
    },
    "handShape": {
      "fingerLength": "medium",
      "nailBedSize": "medium",
      "proportions": "balanced"
    },
    "recommendedColors": ["warm reds", "golds", "coral", "peach", "burgundy"],
    "colorsToAvoid": ["cool blues", "silver"],
    "skinCareTips": ["Apply cuticle oil daily", "Use hand cream with SPF"]
  },
  "suggestedDesigns": [
    {
      "title": "Classic Red & Gold Elegance",
      "description": "Traditional red base with intricate gold mandala patterns",
      "reasoning": "Complements red outfit and indian wedding theme perfectly",
      "colorPalette": ["#DC143C", "#FFD700", "#8B0000", "#FFF8DC"],
      "techniques": ["gel polish", "hand-painted art", "gold foil"],
      "difficultyLevel": "intermediate",
      "maintenanceLevel": "medium",
      "estimatedDuration": "90-120 minutes",
      "bestFor": "Making a statement at formal indian celebrations",
      "wearability": "special occasion"
    },
    {
      "title": "Modern Minimalist Red",
      "description": "Glossy red nails with delicate gold accent line",
      "reasoning": "Sophisticated take that won't overpower the outfit",
      "colorPalette": ["#C41E3A", "#FFD700"],
      "techniques": ["gel polish", "striping tape"],
      "difficultyLevel": "beginner",
      "maintenanceLevel": "low",
      "estimatedDuration": "45-60 minutes",
      "bestFor": "Elegant simplicity that lasts",
      "wearability": "versatile"
    },
    {
      "title": "Jeweled Bridal Nails",
      "description": "Nude base with red and gold gemstone embellishments",
      "reasoning": "Glamorous option inspired by indian bridal jewelry",
      "colorPalette": ["#F5DEB3", "#DC143C", "#FFD700"],
      "techniques": ["nail art", "rhinestone application", "3D embellishments"],
      "difficultyLevel": "advanced",
      "maintenanceLevel": "high",
      "estimatedDuration": "120-150 minutes",
      "bestFor": "Maximum glamour for multi-day wedding events",
      "wearability": "special occasion"
    },
    {
      "title": "Festive Ombre",
      "description": "Red to gold gradient with glitter fade",
      "reasoning": "Eye-catching design that transitions beautifully",
      "colorPalette": ["#DC143C", "#FFD700", "#FF6347"],
      "techniques": ["ombre technique", "glitter application"],
      "difficultyLevel": "intermediate",
      "maintenanceLevel": "medium",
      "estimatedDuration": "75-90 minutes",
      "bestFor": "Dynamic look for multi-event celebrations",
      "wearability": "special occasion"
    }
  ],
  "dominantColors": ["#DC143C", "#FFD700", "#8B0000", "#FFF8DC"],
  "recommendedNailShape": "almond",
  "recommendedLength": "medium",
  "clarifyingQuestions": [
    "Would you prefer a bold statement or subtle elegance?",
    "How long do you need the nails to last (single event vs multi-day)?"
  ]
}

CRITICAL: Return ONLY the JSON object, no other text.`;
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
 * Call Perplexity API
 */
async function callPerplexity(images, prompt) {
  const apiKey = getPerplexityKey();
  if (!apiKey) return null;

  try {
    const content = [];

    if (images.length > 0) {
      images.forEach(img => {
        content.push({
          type: 'image_url',
          image_url: {
            url: `data:${img.mediaType};base64,${img.base64}`
          }
        });
      });
    }

    content.push({
      type: 'text',
      text: prompt
    });

    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'sonar-pro',
        messages: [{ role: 'user', content }],
        max_tokens: 3000,
        temperature: 0.3
      })
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data.choices[0].message.content;

  } catch (error) {
    return null;
  }
}

/**
 * Call OpenAI GPT-4
 */
async function callOpenAI(images, prompt) {
  const client = await getOpenAIClient();
  if (!client) return null;

  const models = ['gpt-4o', 'gpt-4-vision-preview', 'gpt-4-turbo'];

  for (const model of models) {
    try {
      const content = [];

      if (images.length > 0) {
        images.forEach(img => {
          content.push({
            type: 'image_url',
            image_url: {
              url: `data:${img.mediaType};base64,${img.base64}`,
              detail: 'high'
            }
          });
        });
      }

      content.push({
        type: 'text',
        text: prompt
      });

      const response = await client.chat.completions.create({
        model: model,
        max_tokens: 3000,
        messages: [{ role: 'user', content }]
      });

      return response.choices[0].message.content;
    } catch (error) {
      if (error.status === 404 || error.message?.includes('does not exist')) {
        continue;
      }
    }
  }

  return null;
}

/**
 * Call Anthropic Claude
 */
async function callClaude(images, prompt) {
  const client = await getAnthropicClient();
  if (!client) return null;

  try {
    const content = [];

    if (images.length > 0) {
      images.forEach(img => {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mediaType,
            data: img.base64
          }
        });
      });
    }

    content.push({
      type: 'text',
      text: prompt
    });

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 3000,
      messages: [{ role: 'user', content }]
    });

    return response.content[0].text;
  } catch (error) {
    return null;
  }
}

/**
 * Parse AI response to JSON
 */
function parseResponse(responseText) {
  // Log the first 500 chars for debugging
  console.log('   📝 Raw response preview:', responseText.substring(0, 500));

  // Try parsing as-is
  try {
    return JSON.parse(responseText);
  } catch (e) {
    console.log('   ⚠️ Direct JSON parse failed:', e.message);
  }

  // Try extracting from markdown code block
  const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      console.log('   ✅ Extracted JSON from code block');
      return parsed;
    } catch (e) {
      console.log('   ⚠️ Code block JSON parse failed:', e.message);
    }
  }

  // Try extracting the largest JSON object
  const objectMatch = responseText.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      const parsed = JSON.parse(objectMatch[0]);
      console.log('   ✅ Extracted JSON object from text');
      return parsed;
    } catch (e) {
      console.log('   ⚠️ Object extraction parse failed:', e.message);
    }
  }

  // Log full response for debugging
  console.error('   ❌ Full response text:', responseText);
  throw new Error('Could not parse AI response as JSON');
}

/**
 * Main function: Analyze nail design request with minimal input support
 */
export async function analyzeNailDesign({
  photoPaths = [],
  handPhotoPath = null,
  handPhotoPaths = [],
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
    const actualHandPhotoPaths = handPhotoPaths.length > 0 ? handPhotoPaths : (handPhotoPath ? [handPhotoPath] : []);
    const actualOutfitPhotoPaths = outfitPhotoPaths.length > 0 ? outfitPhotoPaths : (outfitPhotoPath ? [outfitPhotoPath] : []);

    // Content safety check
    const safetyCheck = checkContentSafety(textDescription, predefinedOptions);
    if (!safetyCheck.safe) {
      return {
        contentSafe: false,
        moderationFlags: [safetyCheck.reason],
        error: 'Content violates safety guidelines'
      };
    }

    // Extract context clues from minimal input
    const contextClues = extractContextClues(textDescription);

    // Prepare images (may be empty)
    const images = await prepareImages(photoPaths);
    const hasPhotos = images.length > 0;

    // Prepare hand photos separately if provided
    const handImages = await prepareImages(actualHandPhotoPaths);
    const hasHandPhoto = handImages.length > 0;

    // Prepare outfit photos separately if provided
    const outfitImages = await prepareImages(actualOutfitPhotoPaths);
    const hasOutfitPhoto = outfitImages.length > 0;

    // Combine all images for analysis (inspiration photos + hand photos + outfit photos)
    const allImages = [...images, ...handImages, ...outfitImages];

    // Get analysis prompt
    const prompt = getNailAnalysisPrompt(
      textDescription,
      predefinedOptions,
      contextClues,
      hasPhotos,
      hasHandPhoto,
      hasOutfitPhoto
    );

    // Try providers in order
    let responseText = null;
    let provider = null;

    // Load AI provider configurations from database
    try {
      const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
      const activeProviders = await AIProviderConfig.getActiveProviders();

      for (const config of activeProviders) {
        if (responseText) break;

        try {
          switch (config.provider) {
            case 'gemini':
              responseText = await callGemini(allImages, prompt);
              if (responseText) provider = config.displayName;
              break;
            case 'perplexity':
              responseText = await callPerplexity(allImages, prompt);
              if (responseText) provider = config.displayName;
              break;
            case 'openai':
              responseText = await callOpenAI(allImages, prompt);
              if (responseText) provider = config.displayName;
              break;
            case 'anthropic':
              responseText = await callClaude(allImages, prompt);
              if (responseText) provider = config.displayName;
              break;
          }
        } catch (error) {
          console.log(`   ❌ ${config.displayName} failed:`, error.message);
        }
      }
    } catch (error) {
      console.warn('   ⚠️ No database provider config, using fallback order');
    }

    // Fallback to hardcoded order
    if (!responseText) {
      responseText = await callGemini(allImages, prompt);
      if (responseText) provider = 'Google Gemini';

      if (!responseText) {
        responseText = await callPerplexity(allImages, prompt);
        if (responseText) provider = 'Perplexity Pro';
      }

      if (!responseText) {
        responseText = await callOpenAI(allImages, prompt);
        if (responseText) provider = 'OpenAI';
      }

      if (!responseText) {
        responseText = await callClaude(allImages, prompt);
        if (responseText) provider = 'Claude';
      }
    }

    // Parse response
    if (responseText) {
      const responseTime = Date.now() - startTime;
      console.log(`\n✅ Nail analysis from ${provider}`);

      const analysis = parseResponse(responseText);

      // Fail closed: if the model didn't return contentSafe, assume the
      // response is malformed/untrusted and treat as unsafe. The previous
      // default was true, which let any parsing failure silently bypass
      // the LLM-side content check.
      if (!analysis.hasOwnProperty('contentSafe')) {
        console.warn('   ⚠️ contentSafe missing from analysis — failing closed');
        analysis.contentSafe = false;
        analysis.moderationFlags = analysis.moderationFlags || ['Content safety could not be verified'];
      }

      // Normalize confidence to 0-1 range if it's in percentage format (0-100)
      if (analysis.confidence && analysis.confidence > 1) {
        console.log(`   ⚠️ Normalizing confidence from ${analysis.confidence}% to ${analysis.confidence / 100}`);
        analysis.confidence = analysis.confidence / 100;
      }

      console.log('   Confidence:', (analysis.confidence * 100) + '%');
      console.log('   Designs:', analysis.suggestedDesigns?.length || 0);
      console.log('   Response Time:', responseTime + 'ms\n');

      return analysis;
    }

    throw new Error('All AI services unavailable');

  } catch (error) {
    console.error('\n❌ Nail Analysis Error:', error.message);
    throw error;
  }
}

export default analyzeNailDesign;
