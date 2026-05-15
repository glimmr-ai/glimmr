import dotenv from 'dotenv';
import UsageLog from '../models/UsageLog.js';
import { searchAmazonProducts, getShoppingLinksForPreference } from './amazonProducts.js';
import { generateReferenceImage } from './imageGeneration.js';
dotenv.config();

// Lazy-loaded clients
let openaiClient = null;
let openaiChecked = false;
let anthropicClient = null;
let anthropicChecked = false;
let geminiClient = null;
let geminiChecked = false;

// Amazon affiliate tag - CHANGE THIS TO YOUR OWN TAG
const AMAZON_AFFILIATE_TAG = process.env.AMAZON_AFFILIATE_TAG || 'glimmr-20';

/**
 * Get Amazon search prefix based on age and gender for targeted results
 */
function getAmazonSearchPrefix(ageGroup, gender) {
  // Age-specific prefixes
  if (ageGroup === 'baby') {
    return gender === 'male' ? 'baby boy' : gender === 'female' ? 'baby girl' : 'baby unisex';
  }
  if (ageGroup === 'toddler') {
    return gender === 'male' ? 'toddler boy' : gender === 'female' ? 'toddler girl' : 'toddler';
  }
  if (ageGroup === 'child') {
    return gender === 'male' ? 'boys kids' : gender === 'female' ? 'girls kids' : 'kids';
  }
  if (ageGroup === 'teen') {
    return gender === 'male' ? 'teen boys' : gender === 'female' ? 'teen girls' : 'teen';
  }
  
  // Adult default
  return gender === 'male' ? 'mens' : gender === 'female' ? 'womens' : 'unisex';
}

/**
 * Create Amazon search URL
 */
function createAmazonSearchUrl(searchTerm) {
  const encodedSearch = encodeURIComponent(searchTerm);
  return `https://www.amazon.com/s?k=${encodedSearch}&tag=${AMAZON_AFFILIATE_TAG}`;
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
 * Call Perplexity API
 */
async function callPerplexity(prompt, systemPrompt = 'You are a helpful assistant.') {
  const apiKey = getPerplexityKey();
  if (!apiKey) {
    return null;
  }

  const models = ['llama-3.1-sonar-large-128k-online', 'llama-3.1-sonar-small-128k-online', 'llama-3.1-70b-instruct'];

  for (const model of models) {
    try {
      const response = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          max_tokens: 3000,
          temperature: 0.2
        })
      });

      if (response.ok) {
        const data = await response.json();
        return data.choices[0].message.content;
      }
    } catch (error) {
      // Try next model
    }
  }

  return null;
}

/**
 * Call OpenAI API
 */
async function callOpenAI(prompt, systemPrompt = 'You are a helpful assistant.') {
  const client = await getOpenAIClient();
  if (!client) return null;

  const models = ['gpt-4o', 'gpt-4o-mini', 'gpt-4', 'gpt-3.5-turbo'];
  
  for (const model of models) {
    try {
      const response = await client.chat.completions.create({
        model: model,
        max_tokens: 3000,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ]
      });
      
      return response.choices[0].message.content;
    } catch (error) {
      if (error.status === 404 || error.message?.includes('does not exist')) {
        continue;
      }
      // Try next model
    }
  }
  
  return null;
}

/**
 * Call Claude API
 */
async function callClaude(prompt, systemPrompt = 'You are a helpful assistant.') {
  const client = await getAnthropicClient();
  if (!client) return null;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 3000,
      system: systemPrompt,
      messages: [
        { role: 'user', content: prompt }
      ]
    });
    
    return response.content[0].text;
  } catch (error) {
    return null;
  }
}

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
    return geminiClient;
  } catch (error) {
    console.error('   ❌ Gemini init failed:', error.message);
    return null;
  }
}

/**
 * Call Gemini API
 */
async function callGemini(prompt, systemPrompt = 'You are a helpful assistant.') {
  const client = await getGeminiClient();
  if (!client) return null;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001'];
  
  for (const model of models) {
    try {
      const genModel = client.getGenerativeModel({ model });
      const result = await genModel.generateContent(`${systemPrompt}\n\n${prompt}`);
      const response = result.response;
      return response.text();
    } catch (error) {
      if (error.message?.includes('does not exist')) {
        continue;
      }
      // Try next model
    }
  }
  
  return null;
}

/**
 * Call AI with fallback chain based on database configuration
 */
async function callAIWithFallback(prompt, systemPrompt) {
  let response = null;
  let provider = null;

  // Load active providers from database
  try {
    const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
    const activeProviders = await AIProviderConfig.getActiveProviders();
    
    console.log('🤖 Active AI Providers:', activeProviders.map(p => ({ name: p.displayName, enabled: p.enabled })));
    
    // Try each active provider in priority order
    for (const providerConfig of activeProviders) {
      const providerName = providerConfig.provider.toLowerCase();
      
      if (providerName === 'perplexity') {
        response = await callPerplexity(prompt, systemPrompt);
        if (response) {
          provider = 'Perplexity';
          console.log('✅ Using Perplexity for AI recommendations');
          return { response, provider };
        }
      } else if (providerName === 'openai') {
        response = await callOpenAI(prompt, systemPrompt);
        if (response) {
          provider = 'OpenAI';
          console.log('✅ Using OpenAI for AI recommendations');
          return { response, provider };
        }
      } else if (providerName === 'anthropic') {
        response = await callClaude(prompt, systemPrompt);
        if (response) {
          provider = 'Claude';
          console.log('✅ Using Claude for AI recommendations');
          return { response, provider };
        }
      } else if (providerName === 'gemini') {
        response = await callGemini(prompt, systemPrompt);
        if (response) {
          provider = 'Gemini';
          console.log('✅ Using Gemini for AI recommendations');
          return { response, provider };
        }
      }
    }
  } catch (error) {
    console.error('❌ Error loading AI providers from database:', error.message);
  }

  console.warn('⚠️ No active AI providers available, recommendations will fail');
  return { response: null, provider: null };
}

/**
 * Determine age group from analysis - CRITICAL FOR APPROPRIATE RECOMMENDATIONS
 */
export function determineAgeGroup(analysis) {
  const ageGroup = analysis?.ageGroup || 'adult';
  const normalized = ageGroup.toLowerCase();
  
  if (normalized.includes('baby')) return 'baby';
  if (normalized.includes('toddler')) return 'toddler';
  if (normalized.includes('child')) return 'child';
  if (normalized.includes('teen')) return 'teen';
  return 'adult';
}

/**
 * Determine gender from analysis - CRITICAL FUNCTION
 */
function determineGender(analysis) {
  // Check multiple possible locations for gender
  const gender = analysis?.gender || analysis?.features?.gender || 'not-specified';
  
  // Normalize gender
  const normalizedGender = gender.toLowerCase();
  
  if (normalizedGender.includes('male') && !normalizedGender.includes('female')) {
    return 'male';
  } else if (normalizedGender.includes('female') || normalizedGender.includes('woman')) {
    return 'female';
  } else if (normalizedGender.includes('non-binary') || normalizedGender.includes('nonbinary')) {
    return 'non-binary';
  }
  
  return 'not-specified';
}

/**
 * Generate AI outfit recommendations
 */
export async function generateAIOutfitRecommendations(analysis, userId = null, { clothingPreference = [], occasion = null } = {}) {
  const startTime = Date.now();
  let usedProvider = 'Fallback';
  let success = false;

  const ageGroup = determineAgeGroup(analysis);
  const gender = determineGender(analysis);

  const prompt = getOutfitPrompt(analysis, gender, ageGroup, clothingPreference, occasion);
  const cultureNote = clothingPreference.length > 0
    ? ` with expertise in ${clothingPreference.join(', ')} fashion`
    : '';
  const systemPrompt = `You are an expert fashion stylist${cultureNote} specializing in ${ageGroup !== 'adult' ? ageGroup.toUpperCase() + ' ' : ''}${gender === 'male' ? "BOYS'/MEN'S" : gender === 'female' ? "GIRLS'/WOMEN'S" : "CHILDREN'S/unisex"} fashion. You MUST only recommend clothing appropriate for ${ageGroup} ${gender === 'male' ? 'boys/men' : gender === 'female' ? 'girls/women' : 'children'}. Always respond with valid JSON only, no markdown.`;
  
  try {
    const { response, provider } = await callAIWithFallback(prompt, systemPrompt);
    
    if (response) {
      usedProvider = provider === 'Perplexity' ? 'Perplexity Pro' : provider === 'OpenAI' ? 'OpenAI' : provider === 'Claude' ? 'Claude' : 'Fallback';
      success = true;
      
      let outfits = parseOutfitResponse(response);
      
      // Add Amazon links to each outfit with age+gender specificity.
      // We also enrich each item with a product thumbnail via the Amazon
      // product search so the frontend can render a visual grid instead
      // of a plain bullet list. If RAPIDAPI_KEY is not set or a lookup
      // fails, the item still gets a name + search URL (no image).
      const amazonPrefix = getAmazonSearchPrefix(ageGroup, gender);
      const genderWord =
        gender === 'male' ? 'man' : gender === 'female' ? 'woman' : 'person';
      const skinTone = analysis.skinTone || '';
      const hairColor = analysis.features?.hairColor || '';

      outfits = await Promise.all(
        outfits.map(async (outfit) => {
          // In parallel: (1) enrich each item via Amazon, (2) generate a
          // hero image of the whole outfit via Flux so every card has a
          // visual even when Amazon returns no thumbnails (or no
          // RAPIDAPI_KEY is configured).
          const enrichedItemsPromise = Promise.all(
            outfit.items.map(async (item) => {
              const query = `${amazonPrefix} ${item}`.trim();
              const searchUrl = createAmazonSearchUrl(query);
              try {
                const [top] = await searchAmazonProducts(query, { maxResults: 1 });
                return {
                  name: item,
                  imageUrl: top?.imageUrl || null,
                  purchaseUrl: top?.purchaseUrl || searchUrl,
                  searchUrl,
                };
              } catch {
                return { name: item, imageUrl: null, purchaseUrl: searchUrl, searchUrl };
              }
            })
          );

          const heroPromise = (async () => {
            if (outfit.imageUrl) return outfit.imageUrl; // trust whatever the model provided
            const itemsDesc = (outfit.items || []).slice(0, 6).join(', ');
            // Prompt is engineered to force a full-body lookbook shot —
            // leading with "full body head to toe" and explicitly
            // forbidding close-ups / beauty shots, otherwise Flux tends
            // to interpret words like "glow" / "chic" / "evening" as a
            // makeup portrait rather than an outfit photo.
            // Add culture-specific image styling cues
            const cultureCue = clothingPreference.includes('indian')
              ? 'Indian fashion photography style, rich textures and draping'
              : clothingPreference.includes('korean')
              ? 'K-fashion editorial style, clean minimal aesthetic'
              : clothingPreference.includes('african')
              ? 'vibrant African fashion editorial, bold prints'
              : clothingPreference.includes('modest')
              ? 'modest fashion editorial, elegant layered styling'
              : 'editorial fashion catalog style';
            const prompt = [
              'Full body head-to-toe fashion lookbook photograph',
              'showing the complete outfit from head to feet',
              `featuring an ${ageGroup || 'adult'} ${genderWord}`,
              skinTone ? `with ${skinTone.toLowerCase()} skin` : '',
              hairColor ? `and ${hairColor.toLowerCase()} hair` : '',
              `wearing: ${itemsDesc}`,
              outfit.occasion ? `for ${outfit.occasion}` : '',
              'standing pose, full figure visible, plain studio background, soft even lighting',
              `${cultureCue}, photorealistic, magazine quality`,
              'NOT a close-up, NOT a portrait, NOT a beauty shot, NOT cropped at the waist',
            ]
              .filter(Boolean)
              .join(', ');
            return generateReferenceImage(prompt, { aspectRatio: '3:4' });
          })();

          const [enrichedItems, heroImage] = await Promise.all([
            enrichedItemsPromise,
            heroPromise,
          ]);

          // Build multi-platform shopping links when the user has a
          // non-Western clothing preference, otherwise just Amazon.
          const shopSearchTerm = `${amazonPrefix} ${outfit.occasion?.toLowerCase() || 'outfit'} outfit`;
          const shopLinks = getShoppingLinksForPreference(shopSearchTerm, clothingPreference);

          return {
            ...outfit,
            imageUrl: heroImage || outfit.imageUrl || null,
            itemLinks: enrichedItems.map(({ name, purchaseUrl }) => ({
              name,
              amazonUrl: purchaseUrl,
            })),
            itemDetails: enrichedItems,
            shopAllUrl: createAmazonSearchUrl(shopSearchTerm),
            shopLinks,
          };
        })
      );
      
      // Log usage
      const responseTime = Date.now() - startTime;
      if (userId) {
        try {
          const costs = { 'Perplexity Pro': 0.005, 'OpenAI': 0.015, 'Claude': 0.020, 'Fallback': 0 };
          await UsageLog.create({
            userId,
            provider: usedProvider,
            action: 'outfit_recommendations',
            success: true,
            responseTime,
            estimatedCost: costs[usedProvider] || 0
          });
        } catch (logError) {
          console.error(`[User: ${userId}] Failed to log outfit usage:`, logError.message);
        }
      }
      
      return outfits;
    }
  } catch (error) {
    console.error(`[User: ${userId}] AI services failed for outfit recommendations:`, error.message);
  }
  
  // Fallback
  const responseTime = Date.now() - startTime;
  if (userId) {
    try {
      await UsageLog.create({
        userId,
        provider: 'Fallback',
        action: 'outfit_recommendations',
        success: false,
        responseTime,
        estimatedCost: 0
      });
    } catch (logError) {
      // Ignore logging errors
    }
  }
  
  return getFallbackOutfits(gender, analysis, ageGroup);
}

/**
 * Generate AI product recommendations with Amazon links
 */
export async function generateAIProductRecommendations(analysis, userId = null, { clothingPreference = [] } = {}) {
  const startTime = Date.now();
  let usedProvider = 'Fallback';
  let success = false;

  const ageGroup = determineAgeGroup(analysis);
  const gender = determineGender(analysis);

  const prompt = getProductPrompt(analysis, gender, ageGroup, clothingPreference);
  const cultureNote = clothingPreference.length > 0
    ? ` with expertise in ${clothingPreference.join(', ')} fashion`
    : '';
  const systemPrompt = `You are a personal shopping expert${cultureNote} specializing in ${ageGroup !== 'adult' ? ageGroup.toUpperCase() + ' ' : ''}${gender === 'male' ? "BOYS'/MEN'S" : gender === 'female' ? "GIRLS'/WOMEN'S" : "CHILDREN'S/unisex"} clothing. You MUST only recommend products appropriate for ${ageGroup} ${gender === 'male' ? 'boys/men' : gender === 'female' ? 'girls/women' : 'children'}. Always respond with valid JSON only, no markdown.`;
  
  try {
    const { response, provider } = await callAIWithFallback(prompt, systemPrompt);
    
    if (response) {
      usedProvider = provider === 'Perplexity' ? 'Perplexity Pro' : provider === 'OpenAI' ? 'OpenAI' : provider === 'Claude' ? 'Claude' : 'Fallback';
      success = true;
      
      let products = parseProductResponse(response);
      
      // Add Amazon links to each product with age+gender specificity
      const amazonPrefix = getAmazonSearchPrefix(ageGroup, gender);
      products = products.map(product => {
        return {
          ...product,
          primaryAmazonLink: createAmazonSearchUrl(`${amazonPrefix} ${product.searchTerms?.[0] || product.name}`),
          amazonLinks: (product.searchTerms || [product.name]).map(term => ({
            text: term,
            url: createAmazonSearchUrl(`${amazonPrefix} ${term}`)
          })),
          purchaseUrl: createAmazonSearchUrl(`${amazonPrefix} ${product.searchTerms?.[0] || product.name}`)
        };
      });
      
      // Log usage
      const responseTime = Date.now() - startTime;
      if (userId) {
        try {
          const costs = { 'Perplexity Pro': 0.005, 'OpenAI': 0.015, 'Claude': 0.020, 'Fallback': 0 };
          await UsageLog.create({
            userId,
            provider: usedProvider,
            action: 'product_recommendations',
            success: true,
            responseTime,
            estimatedCost: costs[usedProvider] || 0
          });
        } catch (logError) {
          console.error(`[User: ${userId}] Failed to log product usage:`, logError.message);
        }
      }
      
      return products;
    }
  } catch (error) {
    console.error(`[User: ${userId}] AI services failed for product recommendations:`, error.message);
  }
  
  // Fallback
  const responseTime = Date.now() - startTime;
  if (userId) {
    try {
      await UsageLog.create({
        userId,
        provider: 'Fallback',
        action: 'product_recommendations',
        success: false,
        responseTime,
        estimatedCost: 0
      });
    } catch (logError) {
      // Ignore logging errors
    }
  }
  
  return getFallbackProducts(gender, analysis, ageGroup);
}

function getOutfitPrompt(analysis, gender, ageGroup = 'adult', clothingPreference = [], occasion = null) {
  // Age-appropriate descriptions
  let genderDescription, clothingType, occasions;
  
  if (ageGroup === 'baby') {
    genderDescription = gender === 'male' ? 'BABY BOY' : gender === 'female' ? 'BABY GIRL' : 'BABY';
    clothingType = "comfortable, soft baby clothing (onesies, rompers, sleepers, booties, etc.)";
    occasions = [
      'Everyday Comfort',
      'Playtime',
      'Naptime/Sleep',
      'Outdoor Stroller Walk',
      'Family Photo',
      'Special Occasion/Party'
    ];
  } else if (ageGroup === 'toddler') {
    genderDescription = gender === 'male' ? 'TODDLER BOY' : gender === 'female' ? 'TODDLER GIRL' : 'TODDLER';
    clothingType = "toddler clothing (t-shirts, pants, dresses, sneakers, etc.)";
    occasions = [
      'Everyday Play',
      'Preschool',
      'Park/Playground',
      'Family Outing',
      'Birthday Party',
      'Special Event'
    ];
  } else if (ageGroup === 'child') {
    genderDescription = gender === 'male' ? 'BOY' : gender === 'female' ? 'GIRL' : 'CHILD';
    clothingType = "kids clothing appropriate for school and activities";
    occasions = [
      'School Day',
      'Sports/Active',
      'Casual Weekend',
      'Birthday Party',
      'Family Event',
      'Holiday/Special'
    ];
  } else if (ageGroup === 'teen') {
    genderDescription = gender === 'male' ? 'TEEN BOY' : gender === 'female' ? 'TEEN GIRL' : 'TEEN';
    clothingType = gender === 'male' 
      ? "teen boys clothing (hoodies, jeans, sneakers, etc.)" 
      : gender === 'female'
      ? "teen girls clothing (tops, jeans, dresses, sneakers, etc.)"
      : "teen clothing";
    occasions = [
      'School',
      'Casual Hangout',
      'Sports/Activities',
      'Date/Social',
      'Family Event',
      'Special Occasion'
    ];
  } else {
    // Adult
    genderDescription = gender === 'male' ? 'MAN' : gender === 'female' ? 'WOMAN' : 'PERSON';
    clothingType = gender === 'male' 
      ? "men's clothing ONLY (suits, blazers, dress shirts, chinos, jeans, polos, oxfords, loafers, etc.)" 
      : gender === 'female'
      ? "women's clothing (dresses, blouses, skirts, heels, blazers, etc.)"
      : "unisex/gender-neutral clothing";
    occasions = [
      'Professional/Work',
      'Casual Weekend',
      'Evening/Date Night',
      'Smart Casual',
      'Active/Athleisure',
      'Special Event/Formal'
    ];
  }

  // If the user explicitly picked an occasion, generate 6 variations of THAT
  // occasion instead of varying across categories. Each slot becomes a
  // distinct take on the same target occasion (formal/elegant, modern,
  // statement, minimal, layered, accessorized).
  if (occasion) {
    occasions = [
      `${occasion} — elegant classic`,
      `${occasion} — modern contemporary`,
      `${occasion} — statement / bold`,
      `${occasion} — minimal / understated`,
      `${occasion} — layered / textured`,
      `${occasion} — accessorized / styled`,
    ];
  }

  // Build culture-specific clothing guidance based on user preference.
  // If no preference is set, this block is empty → pure Western default.
  let cultureGuidance = '';
  if (clothingPreference.length > 0) {
    const guides = {
      indian: `Include INDIAN clothing options: kurta sets, sarees, lehengas, salwar kameez, Indo-western fusion, sherwanis (for men). Use Indian fabric terms (silk, chanderi, cotton, chiffon, georgette). Include Indian occasion-appropriate options (puja, sangeet, office kurta, casual Anarkali, Diwali, wedding guest). Suggest Indian accessories like juttis, kolhapuris, potli bags, bindis, bangles, jhumkas.`,
      fusion: `Mix traditional and Western elements: Indo-western silhouettes, kurta with jeans, saree with belt, blazer over kurta, dhoti pants with crop top. Be creative with cross-cultural fusion.`,
      korean: `Include K-fashion aesthetics: oversized silhouettes, layered looks, neutral palettes, streetwear-meets-minimal, wide-leg pants, bucket hats, platform shoes. Reference Korean fashion brands and styling.`,
      modest: `All outfits MUST be modest: longer hemlines (below knee), covered shoulders, loose-fitting or layered pieces, hijab-friendly necklines. Include abayas, maxi dresses, wide-leg pants, longline blazers, tunic tops. No sleeveless, no deep necklines, no bodycon.`,
      streetwear: `Emphasize streetwear: oversized hoodies, cargo pants, sneakers, graphic tees, bucket hats, statement sneakers, layered chains, crossbody bags. Reference brands like Nike, Jordan, Stüssy, Supreme aesthetic.`,
      african: `Include African fashion: Ankara prints, kente cloth, dashiki, agbada (for men), headwraps/gele, Afrocentric jewelry, bold prints and colors. Mix traditional African textiles with modern silhouettes.`,
    };
    const applicableGuides = clothingPreference
      .filter((p) => guides[p])
      .map((p) => guides[p]);
    if (applicableGuides.length > 0) {
      cultureGuidance = `\n\n🌍 CLOTHING CULTURE PREFERENCE: The user prefers ${clothingPreference.join(' + ')} fashion.\n${applicableGuides.join('\n')}\nAt least 3 of the 6 outfits MUST reflect these preferences. The remaining can be versatile/Western.`;
    }
  }

  return `Create 6 outfit recommendations for a ${genderDescription}.

⚠️ CRITICAL: This is a ${genderDescription}. You MUST recommend ${clothingType}.
${ageGroup === 'adult' && gender === 'male' ? '❌ DO NOT recommend: dresses, skirts, heels, blouses, or any womens clothing.' : ''}
${ageGroup === 'adult' && gender === 'female' ? '❌ DO NOT recommend: mens suits, mens dress shirts, or masculine-only items unless styled for women.' : ''}
${ageGroup !== 'adult' ? '❌ DO NOT recommend adult clothing. Keep it age-appropriate!' : ''}
${cultureGuidance}

PERSON'S STYLE PROFILE:
- Age Group: ${ageGroup.toUpperCase()}
- Gender: ${gender.toUpperCase()}
- Style Type: ${analysis?.styleProfile || 'Classic'}
- Body Type: ${analysis?.bodyType || 'Average'}
- Skin Tone: ${analysis?.skinTone || 'Medium'}
- Season Type: ${analysis?.seasonType || 'Autumn'}
- Best Colors: ${analysis?.dominantColors?.join(', ') || 'Navy, White, Gray'}
- Hair Color: ${analysis?.features?.hairColor || 'Brown'}
- Eye Color: ${analysis?.features?.eyeColor || 'Brown'}

Create outfits for these 6 occasions:
${occasions.map((occ, i) => `${i + 1}. ${occ}`).join('\n')}

Return ONLY valid JSON (no markdown, no code blocks):
{
  "outfits": [
    {
      "id": "outfit-1",
      "name": "Outfit Name",
      "description": "Why this outfit works for this ${ageGroup} ${gender}'s style profile, body type, and coloring",
      "items": ["Specific Item 1 with Color", "Specific Item 2", "Specific Item 3", "Accessory"],
      "occasion": "${occasions[0]}",
      "season": "All",
      "colors": ["#hex1", "#hex2"],
      "styleNotes": "Age-appropriate styling tip",
      "hairdoSuggestion": {
        "name": "Hairstyle name that complements this outfit",
        "description": "Why this hairstyle works with this outfit and the person's face shape/hair",
        "searchQuery": "YouTube search query for this hairstyle tutorial"
      }
    }
  ]
}

Remember: All items MUST be appropriate for a ${genderDescription} (age: ${ageGroup}). Be specific with colors that match their palette.`;
}

function getProductPrompt(analysis, gender, ageGroup = 'adult', clothingPreference = []) {
  // Age-appropriate descriptions
  let genderDescription, clothingType, categories;
  
  if (ageGroup === 'baby' || ageGroup === 'toddler') {
    genderDescription = ageGroup === 'baby' 
      ? (gender === 'male' ? 'BABY BOY' : gender === 'female' ? 'BABY GIRL' : 'BABY')
      : (gender === 'male' ? 'TODDLER BOY' : gender === 'female' ? 'TODDLER GIRL' : 'TODDLER');
    clothingType = `${ageGroup} clothing essentials`;
    categories = `
- Bodysuits/Onesies
- Sleep & Play
- Outerwear
- Accessories (hats, bibs)
- Footwear (soft booties, first shoes)
`;
  } else if (ageGroup === 'child') {
    genderDescription = gender === 'male' ? 'BOY' : gender === 'female' ? 'GIRL' : 'CHILD';
    clothingType = "kids clothing and accessories";
    categories = gender === 'male' ? `
- Tops (t-shirts, polos)
- Bottoms (pants, shorts)
- Outerwear (jackets)
- Footwear (sneakers, shoes)
- School clothing
` : gender === 'female' ? `
- Tops (t-shirts, blouses)
- Bottoms (pants, skirts, shorts)
- Dresses
- Outerwear (jackets, cardigans)
- Footwear (sneakers, shoes)
` : `
- Tops
- Bottoms
- Outerwear
- Footwear
`;
  } else if (ageGroup === 'teen') {
    genderDescription = gender === 'male' ? 'TEEN BOY' : gender === 'female' ? 'TEEN GIRL' : 'TEEN';
    clothingType = "teen clothing and accessories";
    categories = gender === 'male' ? `
- Hoodies & Sweatshirts
- Jeans & Pants
- T-shirts & Polos
- Sneakers
- Backpack/Accessories
` : gender === 'female' ? `
- Tops & Crop Tops
- Jeans & Leggings
- Dresses
- Sneakers & Boots
- Bags & Accessories
` : `
- Tops
- Bottoms
- Outerwear
- Footwear
- Accessories
`;
  } else {
    // Adult
    genderDescription = gender === 'male' ? 'MAN' : gender === 'female' ? 'WOMAN' : 'PERSON';
    clothingType = gender === 'male' 
      ? "men's clothing and accessories" 
      : gender === 'female'
      ? "women's clothing and accessories"
      : "unisex clothing and accessories";
    categories = gender === 'male' ? `
- Outerwear (blazers, jackets)
- Tops (dress shirts, polos, t-shirts)
- Bottoms (dress pants, chinos, jeans)
- Footwear (oxfords, loafers, sneakers)
- Accessories (belts, watches, ties)
` : gender === 'female' ? `
- Outerwear (blazers, cardigans, jackets)
- Tops (blouses, sweaters, tops)
- Bottoms (pants, skirts, jeans)
- Dresses
- Footwear (heels, flats, boots)
- Bags
- Accessories (jewelry, scarves)
` : `
- Outerwear
- Tops
- Bottoms
- Footwear
- Accessories
`;
  }

  // Culture-specific product guidance (mirrors outfit logic)
  let productCultureGuidance = '';
  if (clothingPreference.length > 0) {
    const guides = {
      indian: 'Include Indian wardrobe essentials: kurtas, silk scarves/dupattas, juttis/kolhapuris, ethnic jewelry (jhumkas, bangles, kundan sets), potli bags.',
      fusion: 'Mix Western basics with ethnic statement pieces: pair a blazer with a kurta, include Indo-western accessories.',
      korean: 'Include K-fashion staples: oversized basics, minimalist accessories, platform sneakers, bucket hats.',
      modest: 'All items must be modest-friendly: longer tops, wide-leg pants, layering pieces, hijab-friendly accessories.',
      streetwear: 'Include streetwear essentials: statement sneakers, graphic tees, cargo pants, crossbody bags, chains.',
      african: 'Include African fashion essentials: Ankara print items, bold accessories, headwraps, Afrocentric jewelry.',
    };
    const applicable = clothingPreference.filter((p) => guides[p]).map((p) => guides[p]);
    if (applicable.length > 0) {
      productCultureGuidance = `\n\n🌍 CLOTHING CULTURE PREFERENCE: ${clothingPreference.join(' + ')} fashion.\n${applicable.join('\n')}\nAt least half the products should reflect these preferences.`;
    }
  }

  return `Recommend 8 wardrobe essentials for a ${genderDescription}.

⚠️ CRITICAL: This is a ${genderDescription} (age: ${ageGroup}). You MUST recommend ${clothingType} ONLY.
${ageGroup === 'adult' && gender === 'male' ? '❌ DO NOT recommend womens items.' : ''}
${ageGroup === 'adult' && gender === 'female' ? '❌ DO NOT recommend mens items.' : ''}
${ageGroup !== 'adult' ? '❌ DO NOT recommend adult clothing. Keep it age-appropriate!' : ''}
${productCultureGuidance}

PERSON'S STYLE PROFILE:
- Age Group: ${ageGroup.toUpperCase()}
- Gender: ${gender.toUpperCase()}
- Style Type: ${analysis?.styleProfile || 'Classic'}
- Body Type: ${analysis?.bodyType || 'Average'}
- Skin Tone: ${analysis?.skinTone || 'Medium'}
- Best Colors: ${analysis?.dominantColors?.join(', ') || 'Navy, White, Gray'}

Categories to cover (pick items from these):
${categories}

Return ONLY valid JSON (no markdown, no code blocks):
{
  "products": [
    {
      "id": "prod-1",
      "name": "Product Name",
      "brand": "Brand suggestion",
      "category": "category",
      "colors": ["#hex1", "#hex2"],
      "priceRange": "$XX-YY",
      "searchTerms": ["search term 1", "search term 2"],
      "reason": "Why this ${ageGroup} needs this item based on their style profile and coloring"
    }
  ]
}

Remember: All products MUST be appropriate for a ${genderDescription} (age: ${ageGroup}). Focus on ${ageGroup}-appropriate items.`;
}

function parseOutfitResponse(text) {
  try {
    const result = JSON.parse(text);
    if (result.outfits && Array.isArray(result.outfits)) {
      return result.outfits;
    }
  } catch {}
  
  // Try to extract from markdown
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    try {
      const result = JSON.parse(jsonMatch[1]);
      if (result.outfits) return result.outfits;
    } catch {}
  }

  // Try to find JSON object
  const objectMatch = text.match(/\{[\s\S]*"outfits"[\s\S]*\}/);
  if (objectMatch) {
    try {
      const result = JSON.parse(objectMatch[0]);
      if (result.outfits) return result.outfits;
    } catch {}
  }
  
  throw new Error('Could not parse outfit response');
}

function parseProductResponse(text) {
  try {
    const result = JSON.parse(text);
    if (result.products && Array.isArray(result.products)) {
      return result.products;
    }
  } catch {}
  
  // Try to extract from markdown
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    try {
      const result = JSON.parse(jsonMatch[1]);
      if (result.products) return result.products;
    } catch {}
  }

  // Try to find JSON object
  const objectMatch = text.match(/\{[\s\S]*"products"[\s\S]*\}/);
  if (objectMatch) {
    try {
      const result = JSON.parse(objectMatch[0]);
      if (result.products) return result.products;
    } catch {}
  }
  
  throw new Error('Could not parse product response');
}

function getFallbackOutfits(gender, analysis) {
  const colors = analysis?.dominantColors || ['#2C3E50', '#E74C3C'];

  if (gender === 'male') {
    return [
      { 
        id: 'outfit-1', 
        name: 'Business Professional', 
        description: 'A sharp, professional look perfect for important meetings and office settings. The navy and white combination is timeless and flattering.', 
        items: ['Navy Wool Blazer', 'White Cotton Dress Shirt', 'Charcoal Dress Pants', 'Brown Leather Oxford Shoes'], 
        occasion: 'Work', 
        season: 'All', 
        colors,
        styleNotes: 'Add a leather belt and classic watch for polish',
        itemLinks: [
          { name: 'Navy Wool Blazer', amazonUrl: createAmazonSearchUrl('mens navy wool blazer') },
          { name: 'White Cotton Dress Shirt', amazonUrl: createAmazonSearchUrl('mens white dress shirt slim fit') },
          { name: 'Charcoal Dress Pants', amazonUrl: createAmazonSearchUrl('mens charcoal dress pants') },
          { name: 'Brown Leather Oxford Shoes', amazonUrl: createAmazonSearchUrl('mens brown leather oxford shoes') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens business professional outfit')
      },
      { 
        id: 'outfit-2', 
        name: 'Smart Casual', 
        description: 'Versatile everyday look that works for casual Fridays and weekend outings.', 
        items: ['Navy Polo Shirt', 'Khaki Chinos', 'Brown Leather Loafers', 'Brown Leather Belt'], 
        occasion: 'Casual', 
        season: 'Spring', 
        colors,
        styleNotes: 'Roll up sleeves slightly for a relaxed feel',
        itemLinks: [
          { name: 'Navy Polo Shirt', amazonUrl: createAmazonSearchUrl('mens navy polo shirt') },
          { name: 'Khaki Chinos', amazonUrl: createAmazonSearchUrl('mens khaki chinos slim fit') },
          { name: 'Brown Leather Loafers', amazonUrl: createAmazonSearchUrl('mens brown leather loafers') },
          { name: 'Brown Leather Belt', amazonUrl: createAmazonSearchUrl('mens brown leather belt') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens smart casual outfit')
      },
      { 
        id: 'outfit-3', 
        name: 'Evening Out', 
        description: 'Sophisticated look for dinner dates and evening events.', 
        items: ['Black Dress Shirt', 'Dark Wash Jeans', 'Gray Sport Coat', 'Black Chelsea Boots'], 
        occasion: 'Evening', 
        season: 'All', 
        colors,
        styleNotes: 'Keep accessories minimal - a nice watch is all you need',
        itemLinks: [
          { name: 'Black Dress Shirt', amazonUrl: createAmazonSearchUrl('mens black dress shirt slim') },
          { name: 'Dark Wash Jeans', amazonUrl: createAmazonSearchUrl('mens dark wash jeans slim') },
          { name: 'Gray Sport Coat', amazonUrl: createAmazonSearchUrl('mens gray sport coat blazer') },
          { name: 'Black Chelsea Boots', amazonUrl: createAmazonSearchUrl('mens black chelsea boots leather') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens evening outfit date night')
      },
      { 
        id: 'outfit-4', 
        name: 'Weekend Casual', 
        description: 'Comfortable yet stylish for relaxed weekend activities.', 
        items: ['Gray Henley Shirt', 'Slim Fit Dark Jeans', 'White Leather Sneakers', 'Navy Bomber Jacket'], 
        occasion: 'Casual', 
        season: 'Fall', 
        colors,
        styleNotes: 'Layer the bomber jacket for cooler weather',
        itemLinks: [
          { name: 'Gray Henley Shirt', amazonUrl: createAmazonSearchUrl('mens gray henley shirt long sleeve') },
          { name: 'Slim Fit Dark Jeans', amazonUrl: createAmazonSearchUrl('mens slim fit dark jeans') },
          { name: 'White Leather Sneakers', amazonUrl: createAmazonSearchUrl('mens white leather sneakers') },
          { name: 'Navy Bomber Jacket', amazonUrl: createAmazonSearchUrl('mens navy bomber jacket') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens casual weekend outfit')
      },
      { 
        id: 'outfit-5', 
        name: 'Active Athleisure', 
        description: 'Performance meets style for gym or active days.', 
        items: ['Gray Performance T-Shirt', 'Black Joggers', 'Running Shoes', 'Lightweight Zip Hoodie'], 
        occasion: 'Active', 
        season: 'All', 
        colors,
        styleNotes: 'Choose moisture-wicking fabrics for comfort',
        itemLinks: [
          { name: 'Gray Performance T-Shirt', amazonUrl: createAmazonSearchUrl('mens athletic t-shirt moisture wicking') },
          { name: 'Black Joggers', amazonUrl: createAmazonSearchUrl('mens black joggers athletic') },
          { name: 'Running Shoes', amazonUrl: createAmazonSearchUrl('mens running shoes') },
          { name: 'Lightweight Zip Hoodie', amazonUrl: createAmazonSearchUrl('mens lightweight zip hoodie') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens athleisure outfit')
      },
      { 
        id: 'outfit-6', 
        name: 'Formal Event', 
        description: 'Classic formal look for special occasions and events.', 
        items: ['Charcoal Wool Suit', 'White French Cuff Shirt', 'Silk Tie', 'Black Oxford Shoes'], 
        occasion: 'Formal', 
        season: 'All', 
        colors,
        styleNotes: 'Add cufflinks and a pocket square for extra polish',
        itemLinks: [
          { name: 'Charcoal Wool Suit', amazonUrl: createAmazonSearchUrl('mens charcoal wool suit') },
          { name: 'White French Cuff Shirt', amazonUrl: createAmazonSearchUrl('mens white french cuff dress shirt') },
          { name: 'Silk Tie', amazonUrl: createAmazonSearchUrl('mens silk tie navy') },
          { name: 'Black Oxford Shoes', amazonUrl: createAmazonSearchUrl('mens black oxford dress shoes') }
        ],
        shopAllUrl: createAmazonSearchUrl('mens formal suit outfit')
      }
    ];
  }

  // Female fallback outfits
  return [
    { 
      id: 'outfit-1', 
      name: 'Professional Elegance', 
      description: 'A polished, sophisticated work look that commands respect and confidence.', 
      items: ['Black Tailored Blazer', 'White Silk Blouse', 'Navy Dress Pants', 'Nude Leather Pumps'], 
      occasion: 'Work', 
      season: 'All', 
      colors,
      styleNotes: 'Add delicate gold jewelry for refined elegance',
      itemLinks: [
        { name: 'Black Tailored Blazer', amazonUrl: createAmazonSearchUrl('womens black tailored blazer') },
        { name: 'White Silk Blouse', amazonUrl: createAmazonSearchUrl('womens white silk blouse') },
        { name: 'Navy Dress Pants', amazonUrl: createAmazonSearchUrl('womens navy dress pants') },
        { name: 'Nude Leather Pumps', amazonUrl: createAmazonSearchUrl('womens nude pumps heels') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens professional work outfit')
    },
    { 
      id: 'outfit-2', 
      name: 'Weekend Ease', 
      description: 'Comfortable yet stylish for brunch, shopping, or casual meetups.', 
      items: ['Cream Cashmere Sweater', 'High-Rise Dark Jeans', 'White Leather Sneakers', 'Tan Crossbody Bag'], 
      occasion: 'Casual', 
      season: 'Spring', 
      colors,
      styleNotes: 'Layer with a denim jacket for cooler weather',
      itemLinks: [
        { name: 'Cream Cashmere Sweater', amazonUrl: createAmazonSearchUrl('womens cream cashmere sweater') },
        { name: 'High-Rise Dark Jeans', amazonUrl: createAmazonSearchUrl('womens high rise dark jeans') },
        { name: 'White Leather Sneakers', amazonUrl: createAmazonSearchUrl('womens white leather sneakers') },
        { name: 'Tan Crossbody Bag', amazonUrl: createAmazonSearchUrl('womens tan crossbody bag') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens casual weekend outfit')
    },
    { 
      id: 'outfit-3', 
      name: 'Evening Elegance', 
      description: 'Stunning look for date nights, dinners, and special occasions.', 
      items: ['Navy Wrap Midi Dress', 'Black Strappy Heels', 'Gold Statement Earrings', 'Black Clutch'], 
      occasion: 'Evening', 
      season: 'All', 
      colors,
      styleNotes: 'A bold red lip completes this sophisticated look',
      itemLinks: [
        { name: 'Navy Wrap Midi Dress', amazonUrl: createAmazonSearchUrl('womens navy wrap dress midi') },
        { name: 'Black Strappy Heels', amazonUrl: createAmazonSearchUrl('womens black strappy heels') },
        { name: 'Gold Statement Earrings', amazonUrl: createAmazonSearchUrl('gold statement earrings women') },
        { name: 'Black Clutch', amazonUrl: createAmazonSearchUrl('womens black clutch bag') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens evening dress outfit')
    },
    { 
      id: 'outfit-4', 
      name: 'Smart Casual', 
      description: 'Versatile outfit for client meetings, networking, or nice dinners.', 
      items: ['White Button-Down Shirt', 'Camel Wide-Leg Pants', 'Black Leather Loafers', 'Structured Leather Tote'], 
      occasion: 'Smart Casual', 
      season: 'Summer', 
      colors,
      styleNotes: 'Tuck the shirt partially for a relaxed yet polished vibe',
      itemLinks: [
        { name: 'White Button-Down Shirt', amazonUrl: createAmazonSearchUrl('womens white button down shirt') },
        { name: 'Camel Wide-Leg Pants', amazonUrl: createAmazonSearchUrl('womens camel wide leg pants') },
        { name: 'Black Leather Loafers', amazonUrl: createAmazonSearchUrl('womens black leather loafers') },
        { name: 'Structured Leather Tote', amazonUrl: createAmazonSearchUrl('womens leather tote bag') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens smart casual outfit')
    },
    { 
      id: 'outfit-5', 
      name: 'Active Chic', 
      description: 'Stylish athleisure for workouts, errands, or casual days.', 
      items: ['Black Leggings', 'Cropped Tank Top', 'Lightweight Zip Jacket', 'White Running Shoes'], 
      occasion: 'Active', 
      season: 'All', 
      colors,
      styleNotes: 'Add a baseball cap and sunglasses for outdoor activities',
      itemLinks: [
        { name: 'Black Leggings', amazonUrl: createAmazonSearchUrl('womens black leggings high waist') },
        { name: 'Cropped Tank Top', amazonUrl: createAmazonSearchUrl('womens cropped tank top workout') },
        { name: 'Lightweight Zip Jacket', amazonUrl: createAmazonSearchUrl('womens lightweight zip jacket') },
        { name: 'White Running Shoes', amazonUrl: createAmazonSearchUrl('womens white running shoes') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens athleisure outfit')
    },
    { 
      id: 'outfit-6', 
      name: 'Glamorous Gala', 
      description: 'Show-stopping formal look for galas, weddings, and special events.', 
      items: ['Red Floor-Length Gown', 'Gold Stiletto Heels', 'Diamond Drop Earrings', 'Gold Clutch'], 
      occasion: 'Formal', 
      season: 'All', 
      colors,
      styleNotes: 'Wear hair in an elegant updo to showcase the earrings',
      itemLinks: [
        { name: 'Red Floor-Length Gown', amazonUrl: createAmazonSearchUrl('womens red formal gown dress') },
        { name: 'Gold Stiletto Heels', amazonUrl: createAmazonSearchUrl('womens gold stiletto heels') },
        { name: 'Diamond Drop Earrings', amazonUrl: createAmazonSearchUrl('womens diamond drop earrings') },
        { name: 'Gold Clutch', amazonUrl: createAmazonSearchUrl('womens gold clutch evening bag') }
      ],
      shopAllUrl: createAmazonSearchUrl('womens formal gala dress')
    }
  ];
}

function getFallbackProducts(gender, analysis) {
  if (gender === 'male') {
    return [
      { 
        id: 'prod-1', 
        name: 'Mens Classic Navy Wool Blazer', 
        brand: 'Ralph Lauren',
        category: 'Outerwear', 
        description: 'Essential versatile piece for professional and smart casual looks', 
        priceRange: '$$', 
        colors: ['Navy', 'Charcoal'], 
        searchTerms: ['mens navy wool blazer', 'mens sport coat navy'],
        styling: 'Dress up jeans or complete a suit',
        priority: 'Essential',
        primaryAmazonLink: createAmazonSearchUrl('mens navy wool blazer'),
        purchaseUrl: createAmazonSearchUrl('mens navy wool blazer'),
        amazonLinks: [{ text: 'Navy Blazer', url: createAmazonSearchUrl('mens navy wool blazer') }]
      },
      { 
        id: 'prod-2', 
        name: 'Mens White Cotton Dress Shirt', 
        brand: 'Calvin Klein',
        category: 'Tops', 
        description: 'Crisp white shirt - a wardrobe essential', 
        priceRange: '$', 
        colors: ['White'], 
        searchTerms: ['mens white dress shirt slim fit', 'mens button down shirt'],
        styling: 'Perfect base for suits and blazers',
        priority: 'Essential',
        primaryAmazonLink: createAmazonSearchUrl('mens white dress shirt slim fit'),
        purchaseUrl: createAmazonSearchUrl('mens white dress shirt slim fit'),
        amazonLinks: [{ text: 'Dress Shirt', url: createAmazonSearchUrl('mens white dress shirt') }]
      },
      { 
        id: 'prod-3', 
        name: 'Mens Dark Wash Slim Jeans', 
        brand: "Levi's",
        category: 'Bottoms', 
        description: 'Versatile jeans for any casual occasion', 
        priceRange: '$$', 
        colors: ['Dark Indigo', 'Black'], 
        searchTerms: ['mens dark wash jeans slim', 'levis 511 jeans men'],
        styling: 'Dress up with a blazer or down with a t-shirt',
        priority: 'Essential',
        primaryAmazonLink: createAmazonSearchUrl('mens dark wash slim jeans'),
        purchaseUrl: createAmazonSearchUrl('mens dark wash slim jeans'),
        amazonLinks: [{ text: 'Dark Jeans', url: createAmazonSearchUrl('mens dark wash slim jeans') }]
      },
      { 
        id: 'prod-4', 
        name: 'Mens Brown Leather Oxford Shoes', 
        brand: 'Cole Haan',
        category: 'Footwear', 
        description: 'Classic dress shoes for professional settings', 
        priceRange: '$$', 
        colors: ['Brown', 'Black'], 
        searchTerms: ['mens brown oxford shoes leather', 'mens dress shoes oxford'],
        styling: 'Essential for business attire',
        priority: 'Essential',
        primaryAmazonLink: createAmazonSearchUrl('mens brown leather oxford shoes'),
        purchaseUrl: createAmazonSearchUrl('mens brown leather oxford shoes'),
        amazonLinks: [{ text: 'Oxford Shoes', url: createAmazonSearchUrl('mens brown oxford shoes') }]
      },
      { 
        id: 'prod-5', 
        name: 'Mens Leather Belt', 
        brand: 'Tommy Hilfiger',
        category: 'Accessories', 
        description: 'Quality leather belt that matches your shoes', 
        priceRange: '$', 
        colors: ['Brown', 'Black'], 
        searchTerms: ['mens brown leather belt', 'mens dress belt'],
        styling: 'Match belt color to your shoes',
        priority: 'Essential',
        primaryAmazonLink: createAmazonSearchUrl('mens brown leather belt'),
        purchaseUrl: createAmazonSearchUrl('mens brown leather belt'),
        amazonLinks: [{ text: 'Leather Belt', url: createAmazonSearchUrl('mens brown leather belt') }]
      },
      { 
        id: 'prod-6', 
        name: 'Mens Navy Polo Shirt', 
        brand: 'Lacoste',
        category: 'Tops', 
        description: 'Smart casual essential for weekends', 
        priceRange: '$', 
        colors: ['Navy', 'White', 'Gray'], 
        searchTerms: ['mens navy polo shirt', 'mens polo shirt cotton'],
        styling: 'Pair with chinos or shorts',
        priority: 'Recommended',
        primaryAmazonLink: createAmazonSearchUrl('mens navy polo shirt'),
        purchaseUrl: createAmazonSearchUrl('mens navy polo shirt'),
        amazonLinks: [{ text: 'Polo Shirt', url: createAmazonSearchUrl('mens navy polo shirt') }]
      },
      { 
        id: 'prod-7', 
        name: 'Mens White Leather Sneakers', 
        brand: 'Common Projects',
        category: 'Footwear', 
        description: 'Clean minimal sneakers for casual looks', 
        priceRange: '$$', 
        colors: ['White'], 
        searchTerms: ['mens white leather sneakers', 'mens minimalist sneakers'],
        styling: 'Perfect for smart casual and weekend outfits',
        priority: 'Recommended',
        primaryAmazonLink: createAmazonSearchUrl('mens white leather sneakers'),
        purchaseUrl: createAmazonSearchUrl('mens white leather sneakers'),
        amazonLinks: [{ text: 'White Sneakers', url: createAmazonSearchUrl('mens white leather sneakers') }]
      },
      { 
        id: 'prod-8', 
        name: 'Mens Classic Watch', 
        brand: 'Seiko',
        category: 'Accessories', 
        description: 'Timeless watch that elevates any outfit', 
        priceRange: '$$', 
        colors: ['Silver', 'Gold'], 
        searchTerms: ['mens classic watch', 'mens dress watch'],
        styling: 'The finishing touch for any professional look',
        priority: 'Recommended',
        primaryAmazonLink: createAmazonSearchUrl('mens classic dress watch'),
        purchaseUrl: createAmazonSearchUrl('mens classic dress watch'),
        amazonLinks: [{ text: 'Classic Watch', url: createAmazonSearchUrl('mens classic dress watch') }]
      }
    ];
  }

  // Female fallback products
  return [
    { 
      id: 'prod-1', 
      name: 'Womens Classic Black Blazer', 
      brand: 'Theory',
      category: 'Outerwear', 
      description: 'Timeless piece that elevates any outfit', 
      priceRange: '$$', 
      colors: ['Black', 'Navy'], 
      searchTerms: ['womens black blazer fitted', 'womens tailored blazer'],
      styling: 'Wear open over dresses or closed with jeans',
      priority: 'Essential',
      primaryAmazonLink: createAmazonSearchUrl('womens black tailored blazer'),
      purchaseUrl: createAmazonSearchUrl('womens black tailored blazer'),
      amazonLinks: [{ text: 'Black Blazer', url: createAmazonSearchUrl('womens black tailored blazer') }]
    },
    { 
      id: 'prod-2', 
      name: 'Womens White Silk Blouse', 
      brand: 'Equipment',
      category: 'Tops', 
      description: 'Elegant versatile top for work and evening', 
      priceRange: '$$', 
      colors: ['White', 'Ivory'], 
      searchTerms: ['womens white silk blouse', 'womens elegant work top'],
      styling: 'Tuck into high-waisted pants or skirts',
      priority: 'Essential',
      primaryAmazonLink: createAmazonSearchUrl('womens white silk blouse'),
      purchaseUrl: createAmazonSearchUrl('womens white silk blouse'),
      amazonLinks: [{ text: 'Silk Blouse', url: createAmazonSearchUrl('womens white silk blouse') }]
    },
    { 
      id: 'prod-3', 
      name: 'Womens High-Rise Straight Jeans', 
      brand: "Levi's",
      category: 'Bottoms', 
      description: 'Flattering cut that works for all occasions', 
      priceRange: '$$', 
      colors: ['Dark Indigo', 'Black'], 
      searchTerms: ['womens high rise straight jeans', 'womens dark wash jeans'],
      styling: 'Pair with heels for an elongating effect',
      priority: 'Essential',
      primaryAmazonLink: createAmazonSearchUrl('womens high rise straight jeans'),
      purchaseUrl: createAmazonSearchUrl('womens high rise straight jeans'),
      amazonLinks: [{ text: 'High Rise Jeans', url: createAmazonSearchUrl('womens high rise straight jeans') }]
    },
    { 
      id: 'prod-4', 
      name: 'Womens Leather Tote Bag', 
      brand: 'Michael Kors',
      category: 'Bags', 
      description: 'Spacious professional bag for everyday', 
      priceRange: '$$', 
      colors: ['Black', 'Cognac'], 
      searchTerms: ['womens leather tote bag', 'womens work bag leather'],
      styling: 'Great for work and weekend',
      priority: 'Essential',
      primaryAmazonLink: createAmazonSearchUrl('womens leather tote bag'),
      purchaseUrl: createAmazonSearchUrl('womens leather tote bag'),
      amazonLinks: [{ text: 'Leather Tote', url: createAmazonSearchUrl('womens leather tote bag') }]
    },
    { 
      id: 'prod-5', 
      name: 'Womens Nude Heels', 
      brand: 'Sam Edelman',
      category: 'Footwear', 
      description: 'Leg-lengthening classic pumps', 
      priceRange: '$$', 
      colors: ['Nude', 'Black'], 
      searchTerms: ['womens nude pumps heels', 'womens nude high heels'],
      styling: 'Creates a seamless leg line',
      priority: 'Essential',
      primaryAmazonLink: createAmazonSearchUrl('womens nude pumps heels'),
      purchaseUrl: createAmazonSearchUrl('womens nude pumps heels'),
      amazonLinks: [{ text: 'Nude Heels', url: createAmazonSearchUrl('womens nude pumps heels') }]
    },
    { 
      id: 'prod-6', 
      name: 'Womens Cashmere Sweater', 
      brand: 'Everlane',
      category: 'Tops', 
      description: 'Luxuriously soft wardrobe staple', 
      priceRange: '$$', 
      colors: ['Cream', 'Gray', 'Black'], 
      searchTerms: ['womens cashmere sweater', 'womens cream sweater'],
      styling: 'Layer over blouses or wear alone',
      priority: 'Recommended',
      primaryAmazonLink: createAmazonSearchUrl('womens cashmere sweater'),
      purchaseUrl: createAmazonSearchUrl('womens cashmere sweater'),
      amazonLinks: [{ text: 'Cashmere Sweater', url: createAmazonSearchUrl('womens cashmere sweater') }]
    },
    { 
      id: 'prod-7', 
      name: 'Womens White Sneakers', 
      brand: 'Veja',
      category: 'Footwear', 
      description: 'Chic casual sneakers for everyday', 
      priceRange: '$$', 
      colors: ['White'], 
      searchTerms: ['womens white leather sneakers', 'womens minimalist sneakers'],
      styling: 'Perfect with jeans, dresses, and skirts',
      priority: 'Recommended',
      primaryAmazonLink: createAmazonSearchUrl('womens white leather sneakers'),
      purchaseUrl: createAmazonSearchUrl('womens white leather sneakers'),
      amazonLinks: [{ text: 'White Sneakers', url: createAmazonSearchUrl('womens white leather sneakers') }]
    },
    { 
      id: 'prod-8', 
      name: 'Womens Gold Jewelry Set', 
      brand: 'Gorjana',
      category: 'Accessories', 
      description: 'Delicate layering pieces for everyday elegance', 
      priceRange: '$', 
      colors: ['Gold', 'Silver'], 
      searchTerms: ['womens gold jewelry set', 'womens delicate gold necklace'],
      styling: 'Layer for a curated look',
      priority: 'Recommended',
      primaryAmazonLink: createAmazonSearchUrl('womens gold jewelry set delicate'),
      purchaseUrl: createAmazonSearchUrl('womens gold jewelry set delicate'),
      amazonLinks: [{ text: 'Gold Jewelry', url: createAmazonSearchUrl('womens gold jewelry set') }]
    }
  ];
}

export default { generateAIOutfitRecommendations, generateAIProductRecommendations };
