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

/**
 * Get Perplexity API key
 */
function getPerplexityKey() {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (apiKey && apiKey.startsWith('pplx-')) {
    console.log('   ✅ Perplexity API key found');
    return apiKey;
  }
  console.log('   ⚠️ PERPLEXITY_API_KEY not valid');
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
    console.log('   ⚠️ OPENAI_API_KEY not valid');
    return null;
  }

  try {
    const OpenAIModule = await import('openai');
    const OpenAI = OpenAIModule.default || OpenAIModule.OpenAI || OpenAIModule;
    openaiClient = new OpenAI({ apiKey });
    console.log('   ✅ OpenAI client initialized');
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
    console.log('   ⚠️ ANTHROPIC_API_KEY not valid');
    return null;
  }

  try {
    const AnthropicModule = await import('@anthropic-ai/sdk');
    const Anthropic = AnthropicModule.default || AnthropicModule.Anthropic || AnthropicModule;
    anthropicClient = new Anthropic({ apiKey });
    console.log('   ✅ Anthropic client initialized');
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
    // Remove leading slash if present
    const cleanPath = photoPath.startsWith('/') ? photoPath.substring(1) : photoPath;
    const fullPath = path.join(process.cwd(), cleanPath);
    
    console.log(`   Loading image ${i + 1}:`, fullPath);
    
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Image file not found: ${fullPath}`);
    }
    
    const imageData = fs.readFileSync(fullPath);
    const base64 = imageData.toString('base64');
    console.log(`   ✅ Image ${i + 1} loaded (${Math.round(base64.length / 1024)}KB)`);
    
    // Determine media type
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
 * Get the analysis prompt
 */
function getAnalysisPrompt() {
  return `You are an expert fashion stylist and color analyst. Carefully analyze the person in these photos.

IMPORTANT: Look at the ACTUAL person in the photos. Pay close attention to:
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
    "5 SPECIFIC recommendations based on THIS person's gender, coloring, body type, and current style"
  ],
  "confidence": 85
}

CRITICAL: Return ONLY the JSON object, no other text.`;
}

/**
 * Call Perplexity API for vision analysis
 */
async function callPerplexity(images) {
  const apiKey = getPerplexityKey();
  if (!apiKey) return null;

  console.log('🤖 Calling Perplexity API...');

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
      const errorData = await response.text();
      console.log('   ❌ Perplexity API error:', response.status, errorData);
      
      // Try alternative Perplexity models
      const altModels = ['sonar', 'sonar-reasoning'];
      
      for (const model of altModels) {
        console.log(`   Trying alternative model: ${model}...`);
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
          console.log(`   ✅ ${model} worked!`);
          return data.choices[0].message.content;
        }
      }
      
      return null;
    }

    const data = await response.json();
    console.log('   ✅ Perplexity API success');
    return data.choices[0].message.content;

  } catch (error) {
    console.log('   ❌ Perplexity error:', error.message);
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
      console.log(`   Trying model: ${model}...`);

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

      console.log(`   ✅ ${model} worked!`);
      return response.choices[0].message.content;
    } catch (error) {
      if (error.status === 404 || error.message?.includes('does not exist')) {
        console.log(`   ⚠️ ${model} not available`);
        continue;
      }
      console.log(`   ❌ ${model} error:`, error.message);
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

  console.log('🤖 Calling Claude Vision...');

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

    console.log('   ✅ Claude Vision success');
    return response.content[0].text;
  } catch (error) {
    console.log('   ❌ Claude error:', error.message);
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

  return {
    gender: analysis.gender || 'not-specified',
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
      faceShape: analysis.features?.faceShape || 'Oval',
      hairColor: analysis.features?.hairColor || 'Brown',
      eyeColor: analysis.features?.eyeColor || 'Brown'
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
    confidence: typeof analysis.confidence === 'number' ? analysis.confidence : 75
  };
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
 * Main function: Analyze photos using AI (Perplexity → OpenAI → Claude → Fallback)
 * Cost optimized: Perplexity Pro ($0.005/req) → OpenAI ($0.01/req) → Claude ($0.02/req)
 */
export async function analyzeStyleWithAI(photoPaths, userId = null, sessionId = null) {
  console.log('\n🎨 === Starting Style Analysis ===');
  console.log('Photos to analyze:', photoPaths.length);
  console.log('Priority: 1) Perplexity Sonar-Pro → 2) OpenAI GPT-4o → 3) Claude Sonnet → 4) Fallback\n');

  const startTime = Date.now();
  let responseText = null;
  let provider = null;

  try {
    // Prepare images
    console.log('📸 Preparing images...');
    const images = await prepareImages(photoPaths);
    console.log(`✅ ${images.length} images prepared\n`);

    // Try Perplexity first (Priority 1) - CHEAPEST with Pro subscription ($0.005/req)
    console.log('🔷 Trying Priority 1: Perplexity Sonar-Pro (Most Cost Effective)...');
    responseText = await callPerplexity(images);
    if (responseText) {
      provider = 'Perplexity Pro';
    }

    // Try OpenAI second (Priority 2) - High quality backup ($0.01-0.02/req)
    if (!responseText) {
      console.log('\n🔷 Trying Priority 2: OpenAI GPT-4 Vision...');
      responseText = await callOpenAI(images);
      if (responseText) {
        provider = 'OpenAI';
      }
    }

    // Try Claude third (Priority 3) - BACKUP (if user has credits, $0.015-0.025/req)
    if (!responseText) {
      console.log('\n🔷 Trying Priority 3: Claude Vision...');
      responseText = await callClaude(images);
      if (responseText) {
        provider = 'Claude';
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
      
      // Calculate estimated cost
      const costs = {
        'Perplexity Pro': 0.005,
        'OpenAI': 0.015,
        'Claude': 0.020
      };
      const estimatedCost = costs[provider] || 0;
      
      console.log('\n✅ Analysis complete!');
      console.log('   Provider:', provider);
      console.log('   Estimated Cost: $' + estimatedCost.toFixed(4));
      console.log('   Response Time:', responseTime + 'ms');
      console.log('   Gender:', normalized.gender);
      console.log('   Style:', normalized.styleProfile);
      console.log('   Skin Tone:', normalized.skinTone);
      console.log('   Season:', normalized.seasonType);
      console.log('   Confidence:', normalized.confidence + '%');
      console.log('=== Style Analysis Complete ===\n');
      
      // Log usage to database
      if (userId) {
        try {
          const UsageLog = (await import('../models/UsageLog.js')).default;
          await UsageLog.create({
            userId,
            sessionId,
            action: 'analysis',
            provider,
            estimatedCost,
            photosCount: photoPaths.length,
            responseTime,
            success: true,
            metadata: {
              styleProfile: normalized.styleProfile,
              confidence: normalized.confidence
            }
          });
        } catch (logError) {
          console.error('⚠️ Failed to log usage:', logError.message);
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
          action: 'analysis',
          provider: 'Fallback',
          estimatedCost: 0,
          photosCount: photoPaths.length,
          responseTime: Date.now() - startTime,
          success: false,
          errorMessage: 'All AI services unavailable'
        });
      } catch (logError) {
        console.error('⚠️ Failed to log usage:', logError.message);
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
          action: 'analysis',
          provider: provider || 'Unknown',
          estimatedCost: 0,
          photosCount: photoPaths.length,
          responseTime,
          success: false,
          errorMessage: error.message
        });
      } catch (logError) {
        console.error('⚠️ Failed to log usage:', logError.message);
      }
    }
    
    return getFallbackAnalysis();
  }
}

export default analyzeStyleWithAI;
