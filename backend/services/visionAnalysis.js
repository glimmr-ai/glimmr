import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

console.log('🔧 Initializing Vision Analysis Service...');

// Lazy-loaded clients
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
  if (!apiKey) {
    return null;
  }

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
  if (!apiKey || !apiKey.startsWith('sk-')) {
    return null;
  }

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
  if (!apiKey || !apiKey.startsWith('sk-ant-')) {
    return null;
  }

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
  const images = [];

  for (let i = 0; i < photoPaths.length; i++) {
    const photoPath = photoPaths[i];
    let imageData;
    let fullPath = photoPath;

    if (/^https?:\/\//i.test(photoPath)) {
      // Remote URL (e.g. GCS) — fetch into a buffer
      console.log(`   Fetching image ${i + 1}:`, photoPath);
      const resp = await fetch(photoPath);
      if (!resp.ok) throw new Error(`Failed to fetch image: ${resp.status}`);
      const arr = await resp.arrayBuffer();
      imageData = Buffer.from(arr);
    } else {
      // Local path (leading-slash tolerated)
      const cleanPath = photoPath.startsWith('/') ? photoPath.substring(1) : photoPath;
      fullPath = path.join(process.cwd(), cleanPath);
      console.log(`   Loading image ${i + 1}:`, fullPath);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Image file not found: ${fullPath}`);
      }
      imageData = fs.readFileSync(fullPath);
    }

    const base64 = imageData.toString('base64');
    console.log(`   ✅ Image ${i + 1} loaded (${Math.round(base64.length / 1024)}KB)`);

    // Determine media type from extension (GCS URLs still carry one)
    const ext = path.extname(photoPath.split('?')[0]).toLowerCase();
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
 * Get the analysis prompt
 */
function getAnalysisPrompt() {
  return `You are an expert fashion stylist and color analyst. Carefully analyze the person in these photos.

IMPORTANT: Look at the ACTUAL person in the photos. Pay close attention to:
- Their AGE GROUP (baby/toddler/child/teen/adult) - CRITICAL for appropriate recommendations
- Their gender/presentation (male/female/non-binary)
- Their actual skin tone and undertones
- Their natural hair color and eye color
- Their face shape
- Their body proportions (if visible)
- Their current style choices in the photos
- The colors they're wearing

Provide a detailed, PERSONALIZED analysis based on what you SEE in the photos. Each person should get a UNIQUE analysis.

Return your response as valid JSON ONLY (no markdown, no explanation, no code blocks):

{
  "ageGroup": "baby (0-2) / toddler (2-5) / child (5-12) / teen (13-17) / adult (18+) - MUST BE ACCURATE",
  "gender": "male or female or non-binary - based on what you see",
  "dominantColors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4", "#hex5", "#hex6", "#hex7", "#hex8"],
  "styleProfile": "Classic/Romantic/Dramatic/Natural/Creative/Minimalist/Bohemian/Sporty/Elegant",
  "bodyType": "Athletic/Slim/Muscular/Average/Curvy/Plus Size/Petite/Tall",
  "skinTone": "Very Fair/Fair/Light/Medium/Tan/Deep/Very Deep",
  "seasonType": "Spring/Summer/Autumn/Winter",
  "features": {
    "faceShape": "Oval/Round/Square/Heart/Oblong/Diamond",
    "hairColor": "actual hair color you see",
    "eyeColor": "actual eye color you see or estimate"
  },
  "currentStyle": "describe the style shown in the photos",
  "recommendations": [
    "5 SPECIFIC recommendations based on THIS person's AGE, gender, coloring, body type, and current style"
  ],
  "styleTips": {
    "hairstyle": {
      "suits": ["3-5 specific cuts/styles that flatter THIS person's face shape, hair texture, and features"],
      "avoid": ["2-4 cuts/styles that would not flatter them, with a brief reason"],
      "why": "One short sentence explaining the reasoning grounded in what you see (face shape, features, proportions)."
    },
    "eyewear": {
      "suits": ["3-4 frame shapes/styles that flatter this face shape (e.g. 'round wire frames', 'cat-eye acetate', 'rimless aviators')"],
      "avoid": ["2-3 frame shapes to avoid with brief reasons"]
    },
    "jewelry": {
      "suits": ["3-4 jewelry recommendations tailored to skin tone, face shape, and current style (metal tone, earring length/shape, necklace length, etc.)"],
      "avoid": ["1-3 jewelry choices that would clash or overwhelm"]
    },
    "makeup": {
      "lips": { "suits": ["2-4 lip color families that complement this skin tone and season"], "avoid": ["1-3 lip colors to avoid with a brief reason e.g. 'baby pink will wash out tan skin'"] },
      "eyes": { "suits": ["2-4 eye looks/colors that flatter this eye color and undertone"], "avoid": ["1-3 eye looks to avoid"] },
      "complexion": "1-sentence tip on foundation undertone / bronzer / blush that suits this person"
    }
  },
  "confidence": 85
}

IMPORTANT for styleTips:
- Only include "makeup" when the person appears to present feminine or non-binary. For masculine-presenting adults, return "makeup": null.
- For babies / toddlers (ageGroup baby or toddler), return styleTips: null — age-inappropriate.
- Every "suits" / "avoid" value must be a short concrete phrase, not a paragraph.
- Ground every tip in what you actually SEE in the photo. Do not give generic advice.

CRITICAL: Return ONLY the JSON object, no other text.`;
}

/**
 * Call Google Gemini API for vision analysis
 */
async function callGemini(images) {
  const client = await getGeminiClient();
  if (!client) return null;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001'];

  for (const modelName of models) {
    try {
      const model = client.getGenerativeModel({ model: modelName });

      // Prepare image parts for Gemini
      const imageParts = images.map(img => ({
        inlineData: {
          data: img.base64,
          mimeType: img.mediaType
        }
      }));

      const result = await model.generateContent([
        ...imageParts,
        getAnalysisPrompt()
      ]);

      const response = await result.response;
      const text = response.text();
      
      return text;
    } catch (error) {
      // Try next model
      continue;
    }
  }

  return null;
}

/**
 * Call Perplexity API for vision analysis
 */
async function callPerplexity(images) {
  const apiKey = getPerplexityKey();
  if (!apiKey) return null;

  try {
    // Perplexity uses OpenAI-compatible API format
    const messages = [
      {
        role: 'user',
        content: [
          ...images.map(img => ({
            type: 'image_url',
            image_url: {
              url: `data:${img.mediaType};base64,${img.base64}`
            }
          })),
          {
            type: 'text',
            text: getAnalysisPrompt()
          }
        ]
      }
    ];

    // Perplexity API call
    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'sonar-pro', // Perplexity Pro with vision support
        messages: messages,
        max_tokens: 2000,
        temperature: 0.2
      })
    });

    if (!response.ok) {
      // Try alternative Perplexity models
      const altModels = ['sonar', 'sonar-reasoning'];
      
      for (const model of altModels) {
        const altResponse = await fetch('https://api.perplexity.ai/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: model,
            messages: messages,
            max_tokens: 2000,
            temperature: 0.2
          })
        });
        
        if (altResponse.ok) {
          const data = await altResponse.json();
          return data.choices[0].message.content;
        }
      }
      
      return null;
    }

    const data = await response.json();
    return data.choices[0].message.content;

  } catch (error) {
    return null;
  }
}

/**
 * Call OpenAI GPT-4 Vision
 */
async function callOpenAI(images) {
  const client = await getOpenAIClient();
  if (!client) return null;

  console.log('🤖 Calling OpenAI GPT-4 Vision...');

  const models = ['gpt-4o', 'gpt-4-vision-preview', 'gpt-4-turbo'];

  for (const model of models) {
    try {
      const response = await client.chat.completions.create({
        model: model,
        max_tokens: 2000,
        messages: [
          {
            role: 'user',
            content: [
              ...images.map(img => ({
                type: 'image_url',
                image_url: {
                  url: `data:${img.mediaType};base64,${img.base64}`,
                  detail: 'high'
                }
              })),
              {
                type: 'text',
                text: getAnalysisPrompt()
              }
            ]
          }
        ]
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
 * Call Anthropic Claude Vision
 */
async function callClaude(images) {
  const client = await getAnthropicClient();
  if (!client) return null;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: [
            ...images.map(img => ({
              type: 'image',
              source: {
                type: 'base64',
                media_type: img.mediaType,
                data: img.base64
              }
            })),
            {
              type: 'text',
              text: getAnalysisPrompt()
            }
          ]
        }
      ]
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
  // Try direct parse
  try {
    return JSON.parse(responseText);
  } catch {}

  // Try to extract from markdown code blocks
  const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[1]);
    } catch {}
  }

  // Try to find JSON object
  const objectMatch = responseText.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[0]);
    } catch {}
  }

  throw new Error('Could not parse AI response as JSON');
}

/**
 * Validate and normalize the analysis response
 */
function validateAndNormalizeAnalysis(analysis) {
  const styleProfiles = ['Classic', 'Romantic', 'Dramatic', 'Natural', 'Creative', 'Minimalist', 'Bohemian', 'Sporty', 'Elegant'];
  const skinTones = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep', 'Very Deep'];
  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const ageGroups = ['baby', 'toddler', 'child', 'teen', 'adult'];
  const genders = ['male', 'female', 'non-binary', 'not-specified'];

  // Gender must match the enum on StyleSession.analysis.gender or the
  // save will blow up. Gemini sometimes returns freeform strings like
  // "N/A - no person visible" when it can't decide — coerce to the
  // closest enum value rather than passing garbage straight to mongoose.
  const rawGender = (analysis.gender || '').toString().toLowerCase().trim();
  let normalizedGender = 'not-specified';
  if (genders.includes(rawGender)) {
    normalizedGender = rawGender;
  } else if (rawGender.includes('female') || rawGender === 'f' || rawGender.includes('woman')) {
    normalizedGender = 'female';
  } else if (rawGender.includes('male') && !rawGender.includes('female')) {
    normalizedGender = 'male';
  } else if (rawGender.includes('non') || rawGender.includes('nb') || rawGender.includes('enby')) {
    normalizedGender = 'non-binary';
  }

  return {
    ageGroup: ageGroups.includes(analysis.ageGroup?.toLowerCase()) ? analysis.ageGroup.toLowerCase() : 'adult',
    gender: normalizedGender,
    dominantColors: Array.isArray(analysis.dominantColors) && analysis.dominantColors.length > 0 
      ? analysis.dominantColors 
      : ['#2C3E50', '#E74C3C', '#3498DB', '#F39C12'],
    colorPalette: Array.isArray(analysis.colorPalette) && analysis.colorPalette.length > 0
      ? analysis.colorPalette 
      : ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#533483', '#f5f5f5', '#d4a373', '#a98467'],
    styleProfile: styleProfiles.includes(analysis.styleProfile) ? analysis.styleProfile : 'Classic',
    bodyType: analysis.bodyType || 'Average',
    skinTone: skinTones.includes(analysis.skinTone) ? analysis.skinTone : 'Medium',
    seasonType: seasons.includes(analysis.seasonType) ? analysis.seasonType : 'Autumn',
    features: {
      // Don't fabricate defaults — if Gemini couldn't see a feature, leave
      // it null so the UI can say "Not visible" instead of lying.
      faceShape: analysis.features?.faceShape || null,
      hairColor: analysis.features?.hairColor || null,
      eyeColor: analysis.features?.eyeColor || null
    },
    currentStyle: analysis.currentStyle || 'Casual',
    recommendations: Array.isArray(analysis.recommendations) && analysis.recommendations.length > 0
      ? analysis.recommendations
      : [
        'Focus on structured pieces that enhance your natural silhouette',
        'Incorporate colors from your personal palette',
        'Balance proportions with strategic layering',
        'Invest in quality basics that suit your style profile',
        'Accessorize thoughtfully to complete your looks'
      ],
    styleTips: normalizeStyleTips(analysis.styleTips, normalizedGender),
    confidence: typeof analysis.confidence === 'number' ? analysis.confidence : 75
  };
}

/**
 * Pass through styleTips with shape coercion. We intentionally don't
 * fabricate tips when the model omitted them — better to hide the section
 * than lie to the user.
 */
function normalizeStyleTips(tips, gender) {
  if (!tips || typeof tips !== 'object') return null;

  const normSuitsAvoid = (obj) => {
    if (!obj || typeof obj !== 'object') return null;
    const suits = Array.isArray(obj.suits) ? obj.suits.filter(Boolean).slice(0, 6) : [];
    const avoid = Array.isArray(obj.avoid) ? obj.avoid.filter(Boolean).slice(0, 6) : [];
    if (suits.length === 0 && avoid.length === 0) return null;
    return { suits, avoid, ...(obj.why ? { why: String(obj.why) } : {}) };
  };

  const out = {
    hairstyle: normSuitsAvoid(tips.hairstyle),
    eyewear: normSuitsAvoid(tips.eyewear),
    jewelry: normSuitsAvoid(tips.jewelry),
  };

  // Skip makeup for masculine-presenting analyses
  if (gender !== 'male' && tips.makeup && typeof tips.makeup === 'object') {
    out.makeup = {
      lips: normSuitsAvoid(tips.makeup.lips),
      eyes: normSuitsAvoid(tips.makeup.eyes),
      ...(tips.makeup.complexion ? { complexion: String(tips.makeup.complexion) } : {}),
    };
  } else {
    out.makeup = null;
  }

  // If everything is null, return null so the UI can hide the tab
  if (!out.hairstyle && !out.eyewear && !out.jewelry && !out.makeup) return null;
  return out;
}

/**
 * Enrich each "suits" tip with a thumbnail. Hair suggestions get a
 * Flux-generated reference portrait grounded in the user's coloring and
 * age group. Eyewear/jewelry/makeup suggestions get Amazon product
 * thumbnails so they're shoppable. Failures are non-fatal — any tip that
 * couldn't be enriched just renders as text like before.
 *
 * Capped at 4 hair images per session to bound cost and latency.
 */
async function enrichStyleTipsWithImages(styleTips, analysis) {
  if (!styleTips) return styleTips;

  const { searchAmazonProducts } = await import('./amazonProducts.js');
  const { generateReferenceImage } = await import('./imageGeneration.js');

  const gender = analysis.gender;
  const ageGroup = analysis.ageGroup;
  const skinTone = analysis.skinTone;
  const hairColor = analysis.features?.hairColor;

  const genderWord =
    gender === 'male' ? 'man' : gender === 'female' ? 'woman' : 'person';
  const genderPrefix = gender === 'male' ? 'mens' : gender === 'female' ? 'womens' : '';

  // --- Hair: generate reference portraits via Flux ------------------------
  const enrichHairSuits = async (suits) => {
    if (!Array.isArray(suits) || suits.length === 0) return suits;
    // Cap to 4 to bound cost/latency (~$0.003 × 4 ≈ $0.012 per session).
    const capped = suits.slice(0, 4);
    const results = await Promise.all(
      capped.map(async (text) => {
        const prompt = [
          `Professional studio portrait photograph of a ${ageGroup || 'adult'} ${genderWord}`,
          hairColor ? `with ${hairColor.toLowerCase()} hair` : '',
          skinTone ? `and ${skinTone.toLowerCase()} skin tone` : '',
          `styled with ${text}`,
          'neutral grey background, soft even lighting, high-end photography, photorealistic, head and shoulders, looking at camera',
        ]
          .filter(Boolean)
          .join(', ');
        const imageUrl = await generateReferenceImage(prompt, { aspectRatio: '1:1' });
        return { text, imageUrl: imageUrl || null };
      })
    );
    // Tail items beyond the cap stay as plain strings so the UI still
    // shows them as text-only bullets.
    const tail = suits.slice(4).map((text) => ({ text, imageUrl: null }));
    return [...results, ...tail];
  };

  // --- Product categories: enrich via Amazon product search --------------
  const productQueryFor = {
    eyewear: (s) => `${genderPrefix} ${s} sunglasses`.trim(),
    jewelry: (s) => `${genderPrefix} ${s}`.trim(),
    lips: (s) => `${s} lipstick`,
    eyes: (s) => `${s} eyeshadow`,
  };

  const enrichProductSuits = async (suits, category) => {
    if (!Array.isArray(suits) || suits.length === 0) return suits;
    return Promise.all(
      suits.map(async (text) => {
        try {
          const query = productQueryFor[category](text);
          const [top] = await searchAmazonProducts(query, { maxResults: 1 });
          return {
            text,
            imageUrl: top?.imageUrl || null,
            purchaseUrl: top?.purchaseUrl || null,
          };
        } catch {
          return { text, imageUrl: null, purchaseUrl: null };
        }
      })
    );
  };

  const enrichSection = async (section, category) => {
    if (!section) return section;
    const suits =
      category === 'hairstyle'
        ? await enrichHairSuits(section.suits)
        : await enrichProductSuits(section.suits, category);
    return { ...section, suits };
  };

  // Fire all categories in parallel
  const [hairstyle, eyewear, jewelry, lips, eyes] = await Promise.all([
    enrichSection(styleTips.hairstyle, 'hairstyle'),
    enrichSection(styleTips.eyewear, 'eyewear'),
    enrichSection(styleTips.jewelry, 'jewelry'),
    styleTips.makeup ? enrichSection(styleTips.makeup.lips, 'lips') : Promise.resolve(null),
    styleTips.makeup ? enrichSection(styleTips.makeup.eyes, 'eyes') : Promise.resolve(null),
  ]);

  const enriched = { hairstyle, eyewear, jewelry };
  if (styleTips.makeup) {
    enriched.makeup = {
      lips,
      eyes,
      ...(styleTips.makeup.complexion ? { complexion: styleTips.makeup.complexion } : {}),
    };
  } else {
    enriched.makeup = null;
  }
  return enriched;
}

/**
 * Fallback analysis when all AI services are unavailable
 */
function getFallbackAnalysis() {
  return {
    gender: 'not-specified',
    dominantColors: ['#2C3E50', '#E74C3C', '#3498DB', '#F39C12'],
    colorPalette: ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#533483', '#f5f5f5', '#d4a373', '#a98467'],
    styleProfile: 'Classic',
    bodyType: 'Average',
    skinTone: 'Medium',
    seasonType: 'Autumn',
    features: {
      faceShape: 'Oval',
      hairColor: 'Brown',
      eyeColor: 'Brown'
    },
    currentStyle: 'Casual',
    recommendations: [
      'Analysis currently unavailable - using default recommendations',
      'Focus on timeless, well-fitted pieces',
      'Neutral colors are always a safe choice',
      'Invest in quality basics',
      'Accessorize to add personality'
    ],
    confidence: 50
  };
}

/**
 * Main function: Analyze photos using AI with dynamic provider selection
 * Uses database configuration for provider priority and availability
 */
export async function analyzeStyleWithAI(photoPaths, userId = null, sessionId = null) {
  const startTime = Date.now();
  let responseText = null;
  let provider = null;
  let providerConfig = null;

  try {
    // Load AI provider configurations from database
    const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
    const activeProviders = await AIProviderConfig.getActiveProviders();

    // Prepare images
    const images = await prepareImages(photoPaths);

    // Try providers in priority order from database
    for (const config of activeProviders) {
      if (responseText) break;
      
      try{
        switch (config.provider) {
          case 'gemini':
            responseText = await callGemini(images);
            if (responseText) {
              provider = config.displayName;
              providerConfig = config;
            }
            break;
          case 'perplexity':
            responseText = await callPerplexity(images);
            if (responseText) {
              provider = config.displayName;
              providerConfig = config;
            }
            break;
          case 'openai':
            responseText = await callOpenAI(images);
            if (responseText) {
              provider = config.displayName;
              providerConfig = config;
            }
            break;
          case 'anthropic':
            responseText = await callClaude(images);
            if (responseText) {
              provider = config.displayName;
              providerConfig = config;
            }
            break;
        }
      } catch (error) {
        console.log(`   ❌ ${config.displayName} failed:`, error.message);
      }
    }

    // Fallback to hardcoded order if no database config
    if (!responseText && activeProviders.length === 0) {
      console.log('\n🔷 Trying Gemini (Free Tier)...');
      responseText = await callGemini(images);
      if (responseText) provider = 'Google Gemini';

      if (!responseText) {
        console.log('\n🔷 Trying Perplexity Sonar-Pro...');
        responseText = await callPerplexity(images);
        if (responseText) provider = 'Perplexity Pro';
      }

      if (!responseText) {
        console.log('\n🔷 Trying OpenAI GPT-4 Vision...');
        responseText = await callOpenAI(images);
        if (responseText) provider = 'OpenAI';
      }

      if (!responseText) {
        console.log('\n🔷 Trying Claude Vision...');
        responseText = await callClaude(images);
        if (responseText) provider = 'Claude';
      }
    }

    // Parse and return
    if (responseText) {
      const responseTime = Date.now() - startTime;
      console.log(`\n✅ Got response from ${provider}`);
      console.log('📝 Parsing response...');
      
      const analysis = parseResponse(responseText);
      const normalized = validateAndNormalizeAnalysis(analysis);

      // Ensure confidence is high for AI-powered analysis (not fallback)
      if (normalized.confidence < 70) {
        normalized.confidence = 85; // Set default high confidence for real AI analysis
      }

      // Enrich style tips with images (Flux-generated hair refs, Amazon
      // thumbnails for the rest). Non-fatal — text tips still render if
      // enrichment fails.
      if (normalized.styleTips) {
        try {
          normalized.styleTips = await enrichStyleTipsWithImages(normalized.styleTips, normalized);
        } catch (enrichErr) {
          console.warn('Style tips enrichment failed (text-only fallback):', enrichErr.message);
        }
      }
      
      // Calculate estimated cost
      const estimatedCost = providerConfig ? providerConfig.costPerRequest : 0;
      
      console.log('\n✅ Analysis complete!');
      console.log('   Provider:', provider);
      console.log('   Cost:', providerConfig?.isFree ? 'FREE' : '$' + estimatedCost.toFixed(4));
      console.log('   Response Time:', responseTime + 'ms');
      console.log('   Gender:', normalized.gender);
      console.log('   Style:', normalized.styleProfile);
      console.log('   Skin Tone:', normalized.skinTone);
      console.log('   Season:', normalized.seasonType);
      console.log('   Confidence:', normalized.confidence + '%');
      console.log('=== Style Analysis Complete ===\n');
      
      // Record provider usage stats
      if (providerConfig) {
        try {
          const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
          const dbConfig = await AIProviderConfig.findOne({ provider: providerConfig.provider });
          if (dbConfig) {
            await dbConfig.recordUsage(true, responseTime, estimatedCost);
          }
        } catch (error) {
          console.error('⚠️ Failed to update provider stats:', error.message);
        }
      }
      
      // Log usage to database
      if (userId) {
        try {
          const UsageLog = (await import('../models/UsageLog.js')).default;
          await UsageLog.create({
            userId,
            sessionId,
            action: 'vision_analysis',
            provider,
            estimatedCost,
            photosCount: photoPaths.length,
            responseTime,
            success: true,
            metadata: {
              styleProfile: normalized.styleProfile,
              confidence: normalized.confidence,
              isFree: providerConfig?.isFree || false
            }
          });
        } catch (logError) {
          console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
        }
      }
      
      return normalized;
    }

    // Fallback
    console.log('\n⚠️ All AI services unavailable, using fallback');
    const fallback = getFallbackAnalysis();
    
    // Log fallback usage
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'vision_analysis',
          provider: 'Fallback',
          estimatedCost: 0,
          photosCount: photoPaths.length,
          responseTime: Date.now() - startTime,
          success: false,
          errorMessage: 'All AI services unavailable'
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }
    
    return fallback;

  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error('\n❌ Vision Analysis Error:', error.message);
    console.warn('⚠️ Using fallback analysis\n');
    
    // Log error
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'vision_analysis',
          provider: provider || 'Unknown',
          estimatedCost: 0,
          photosCount: photoPaths.length,
          responseTime,
          success: false,
          errorMessage: error.message
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }
    
    return getFallbackAnalysis();
  }
}

export default analyzeStyleWithAI;
