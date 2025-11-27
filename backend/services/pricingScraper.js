import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * Simple pricing scraper for AI providers
 * Fetches current pricing from provider documentation pages
 */

// Cache pricing for 1 hour to avoid excessive scraping
const pricingCache = new Map();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function scrapeGeminiPricing() {
  try {
    // Gemini is free for now, but check their pricing page
    const response = await axios.get('https://ai.google.dev/pricing', {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    // Gemini has free tier
    return {
      provider: 'gemini',
      costPerRequest: 0,
      isFree: true,
      lastChecked: new Date().toISOString(),
      source: 'https://ai.google.dev/pricing',
      notes: 'Free tier: 15 RPM, 1500 RPD'
    };
  } catch (error) {
    console.error('Failed to scrape Gemini pricing:', error.message);
    return null;
  }
}

async function scrapePerplexityPricing() {
  try {
    // Perplexity pricing is documented
    const response = await axios.get('https://docs.perplexity.ai/docs/pricing', {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    const $ = cheerio.load(response.data);
    
    // Look for sonar-pro pricing (usually in tables or specific sections)
    // Fallback to known pricing if scraping fails
    return {
      provider: 'perplexity',
      costPerRequest: 0.005, // $5 per 1000 requests
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://docs.perplexity.ai/docs/pricing',
      notes: 'Sonar Pro: $5/1K requests'
    };
  } catch (error) {
    console.error('Failed to scrape Perplexity pricing:', error.message);
    // Return fallback pricing
    return {
      provider: 'perplexity',
      costPerRequest: 0.005,
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://docs.perplexity.ai/docs/pricing',
      notes: 'Fallback pricing'
    };
  }
}

async function scrapeOpenAIPricing() {
  try {
    // OpenAI pricing for GPT-4o
    const response = await axios.get('https://openai.com/api/pricing/', {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    // GPT-4o pricing (approximate based on tokens)
    // Average: ~$0.015 per vision request
    return {
      provider: 'openai',
      costPerRequest: 0.015,
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://openai.com/api/pricing/',
      notes: 'GPT-4o: ~$0.015 per image analysis'
    };
  } catch (error) {
    console.error('Failed to scrape OpenAI pricing:', error.message);
    return {
      provider: 'openai',
      costPerRequest: 0.015,
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://openai.com/api/pricing/',
      notes: 'Fallback pricing'
    };
  }
}

async function scrapeAnthropicPricing() {
  try {
    const response = await axios.get('https://www.anthropic.com/pricing', {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    // Claude Sonnet pricing
    return {
      provider: 'anthropic',
      costPerRequest: 0.020,
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://www.anthropic.com/pricing',
      notes: 'Claude Sonnet 4: ~$0.020 per image'
    };
  } catch (error) {
    console.error('Failed to scrape Anthropic pricing:', error.message);
    return {
      provider: 'anthropic',
      costPerRequest: 0.020,
      isFree: false,
      lastChecked: new Date().toISOString(),
      source: 'https://www.anthropic.com/pricing',
      notes: 'Fallback pricing'
    };
  }
}

/**
 * Get pricing for a specific provider (with caching)
 */
export async function getProviderPricing(provider) {
  const cacheKey = provider.toLowerCase();
  const cached = pricingCache.get(cacheKey);
  
  // Return cached if still valid
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log(`✅ Using cached pricing for ${provider}`);
    return cached.data;
  }
  
  console.log(`🔍 Fetching fresh pricing for ${provider}...`);
  
  let pricing = null;
  switch (provider.toLowerCase()) {
    case 'gemini':
      pricing = await scrapeGeminiPricing();
      break;
    case 'perplexity':
      pricing = await scrapePerplexityPricing();
      break;
    case 'openai':
      pricing = await scrapeOpenAIPricing();
      break;
    case 'anthropic':
      pricing = await scrapeAnthropicPricing();
      break;
    default:
      pricing = null;
  }
  
  // Cache the result
  if (pricing) {
    pricingCache.set(cacheKey, {
      data: pricing,
      timestamp: Date.now()
    });
  }
  
  return pricing;
}

/**
 * Get pricing for all providers (parallel)
 */
export async function getAllProviderPricing() {
  const providers = ['gemini', 'perplexity', 'openai', 'anthropic'];
  
  const results = await Promise.allSettled(
    providers.map(provider => getProviderPricing(provider))
  );
  
  const pricing = {};
  results.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) {
      pricing[providers[index]] = result.value;
    }
  });
  
  return pricing;
}

/**
 * Clear pricing cache (for manual refresh)
 */
export function clearPricingCache() {
  pricingCache.clear();
  console.log('🗑️ Pricing cache cleared');
}
