/**
 * Amazon Product Search Integration
 * 
 * Options for Amazon integration:
 * 1. Amazon Product Advertising API (requires Amazon Associates account)
 * 2. RapidAPI Amazon scrapers (easier to set up)
 * 3. Affiliate links with search URLs (simplest)
 */

// Option 1: Using RapidAPI's Amazon Product Search
// Sign up at https://rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-amazon-data

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = 'real-time-amazon-data.p.rapidapi.com';

// Track if we've already logged the missing API key warning
let hasLoggedMissingKey = false;

/**
 * Search Amazon for products
 */
export async function searchAmazonProducts(searchTerm, options = {}) {
  const {
    category = 'fashion',
    maxResults = 5,
    minPrice = null,
    maxPrice = null,
    sortBy = 'RELEVANCE',
    country = 'US'
  } = options;

  // If no API key, return affiliate search links
  if (!RAPIDAPI_KEY) {
    if (!hasLoggedMissingKey) {
      console.log('⚠️ No RapidAPI key, using affiliate links');
      hasLoggedMissingKey = true;
    }
    return generateAffiliateLinks(searchTerm, maxResults);
  }

  try {
    const url = new URL('https://real-time-amazon-data.p.rapidapi.com/search');
    url.searchParams.append('query', searchTerm);
    url.searchParams.append('page', '1');
    url.searchParams.append('country', country);
    url.searchParams.append('sort_by', sortBy);
    url.searchParams.append('category_id', 'aps');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': RAPIDAPI_HOST
      }
    });

    if (!response.ok) {
      throw new Error(`Amazon API error: ${response.status}`);
    }

    const data = await response.json();
    
    // Transform Amazon data to our format
    const products = data.data?.products?.slice(0, maxResults).map((product, index) => ({
      id: product.asin || `amazon-${index}`,
      name: product.product_title?.substring(0, 100) || 'Product',
      brand: extractBrand(product.product_title),
      price: parseFloat(product.product_price?.replace(/[^0-9.]/g, '')) || 0,
      originalPrice: parseFloat(product.product_original_price?.replace(/[^0-9.]/g, '')) || null,
      rating: product.product_star_rating || null,
      reviewCount: product.product_num_ratings || 0,
      imageUrl: product.product_photo || null,
      purchaseUrl: product.product_url || generateAmazonSearchUrl(searchTerm),
      isPrime: product.is_prime || false,
      source: 'amazon'
    })) || [];

    return products;

  } catch (error) {
    console.error('Amazon search error:', error);
    return generateAffiliateLinks(searchTerm, maxResults);
  }
}

/**
 * Get product details by ASIN
 */
export async function getAmazonProductDetails(asin) {
  if (!RAPIDAPI_KEY) {
    return null;
  }

  try {
    const url = `https://real-time-amazon-data.p.rapidapi.com/product-details?asin=${asin}&country=US`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': RAPIDAPI_HOST
      }
    });

    if (!response.ok) {
      throw new Error(`Amazon API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data;

  } catch (error) {
    console.error('Amazon product details error:', error);
    return null;
  }
}

/**
 * Search products for multiple terms and combine results
 */
export async function searchMultipleProducts(searchTerms, maxPerTerm = 3) {
  const allProducts = [];

  for (const term of searchTerms) {
    const products = await searchAmazonProducts(term, { maxResults: maxPerTerm });
    allProducts.push(...products);
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  return allProducts;
}

/**
 * Generate Amazon affiliate search URLs (no API needed)
 */
function generateAffiliateLinks(searchTerm, count = 5) {
  const affiliateTag = process.env.AMAZON_AFFILIATE_TAG || 'glimmr-20';
  const baseUrl = 'https://www.amazon.com/s';
  
  const searchUrl = `${baseUrl}?k=${encodeURIComponent(searchTerm)}&tag=${affiliateTag}`;
  
  // Return placeholder products with search links
  return [{
    id: `search-${Date.now()}`,
    name: searchTerm,
    brand: 'Various',
    price: null,
    imageUrl: null,
    purchaseUrl: searchUrl,
    isSearchLink: true,
    source: 'amazon-affiliate'
  }];
}

/**
 * Generate direct Amazon search URL
 */
export function generateAmazonSearchUrl(searchTerm) {
  const affiliateTag = process.env.AMAZON_AFFILIATE_TAG || 'glimmr-20';
  return `https://www.amazon.com/s?k=${encodeURIComponent(searchTerm)}&tag=${affiliateTag}`;
}

/**
 * Fetch first product image from Amazon search URL
 */
async function fetchImageFromAmazonSearch(searchUrl) {
  try {
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const html = await response.text();
    
    // Try multiple patterns to extract product image URLs
    // Pattern 1: Standard product image in data-image-source-density
    let match = html.match(/data-image-source-density="1"\s+src="([^"]+)"/);
    if (match && match[1]) {
      return match[1];
    }
    
    // Pattern 2: Image in s-image class
    match = html.match(/class="s-image"[^>]+src="([^"]+)"/);
    if (match && match[1]) {
      return match[1];
    }
    
    // Pattern 3: Any img with product in the URL
    match = html.match(/<img[^>]+src="(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+)"/);
    if (match && match[1]) {
      return match[1];
    }
    
    return null;
  } catch (error) {
    console.error('Failed to fetch image from Amazon:', error.message);
    return null;
  }
}

/**
 * Extract brand from product title
 */
function extractBrand(title) {
  if (!title) return 'Unknown';
  
  // Common patterns: "Brand Name Product..." or product titles starting with brand
  const words = title.split(' ');
  
  // Take first 1-2 words as potential brand
  if (words.length >= 2) {
    // Check if second word is also capitalized (likely brand name)
    if (words[1] && words[1][0] === words[1][0]?.toUpperCase()) {
      return `${words[0]} ${words[1]}`;
    }
  }
  
  return words[0] || 'Unknown';
}

/**
 * Enrich AI product recommendations with Amazon data
 */
export async function enrichProductsWithAmazon(aiProducts, gender = null, ageGroup = 'adult') {
  const enrichedProducts = [];

  // Get gender prefix for better search results
  const genderPrefix = gender === 'male' 
    ? (ageGroup === 'child' || ageGroup === 'teen' ? "boys" : "mens")
    : gender === 'female'
    ? (ageGroup === 'child' || ageGroup === 'teen' ? "girls" : "womens")
    : '';

  for (const product of aiProducts) {
    // Use the search terms from AI recommendations
    const searchTerms = product.searchTerms || [product.name];
    let searchTerm = searchTerms[0];
    
    // Prepend gender prefix to search term for better matching
    if (genderPrefix && !searchTerm.toLowerCase().includes(genderPrefix)) {
      searchTerm = `${genderPrefix} ${searchTerm}`;
    }

    // Search Amazon for this product
    const amazonResults = await searchAmazonProducts(searchTerm, { maxResults: 3 });

    if (amazonResults.length > 0 && !amazonResults[0].isSearchLink) {
      // Use actual Amazon product data
      const amazonProduct = amazonResults[0];
      enrichedProducts.push({
        ...product,
        name: product.name, // Keep AI-generated name
        amazonName: amazonProduct.name,
        brand: amazonProduct.brand || product.brand,
        price: amazonProduct.price,
        originalPrice: amazonProduct.originalPrice,
        rating: amazonProduct.rating,
        reviewCount: amazonProduct.reviewCount,
        imageUrl: amazonProduct.imageUrl,
        purchaseUrl: amazonProduct.purchaseUrl,
        isPrime: amazonProduct.isPrime,
        alternatives: amazonResults.slice(1) // Other options
      });
    } else {
      // Use affiliate search link and try to fetch image from search results
      const searchUrl = generateAmazonSearchUrl(searchTerm);
      const imageUrl = await fetchImageFromAmazonSearch(searchUrl);
      
      enrichedProducts.push({
        ...product,
        purchaseUrl: searchUrl,
        imageUrl: imageUrl || null // Will show placeholder emoji if null
      });
    }

    // Rate limiting delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return enrichedProducts;
}

/**
 * Generate shopping links for Indian / cultural fashion platforms.
 * These platforms don't have public APIs, so we construct search URLs
 * that drop the user into a pre-filtered search page. Each returns
 * { platform, label, url, icon }.
 *
 * Called from the outfit enrichment when the user has a non-Western
 * clothing preference.
 */
export function getIndianShoppingLinks(searchTerm) {
  const q = encodeURIComponent(searchTerm);
  const amazonInTag = process.env.AMAZON_IN_AFFILIATE_TAG || process.env.AMAZON_AFFILIATE_TAG || 'glimmr-21';
  return [
    { platform: 'amazon_in', label: 'Amazon.in', url: `https://www.amazon.in/s?k=${q}&tag=${amazonInTag}`, icon: '🛒' },
    { platform: 'myntra', label: 'Myntra', url: `https://www.myntra.com/${q.replace(/%20/g, '-')}`, icon: '👗' },
    { platform: 'ajio', label: 'Ajio', url: `https://www.ajio.com/search/?text=${q}`, icon: '🛍️' },
    { platform: 'kalki', label: 'Kalki Fashion', url: `https://www.kalkifashion.com/catalogsearch/result/?q=${q}`, icon: '✨' },
    { platform: 'fabindia', label: 'FabIndia', url: `https://www.fabindia.com/search?q=${q}`, icon: '🪷' },
  ];
}

export function getEtsySearchUrl(searchTerm) {
  const q = encodeURIComponent(searchTerm);
  return `https://www.etsy.com/search?q=${q}`;
}

/**
 * Build the right set of "Shop this look" links based on the user's
 * clothing preference. Returns an array of { platform, label, url, icon }.
 */
export function getShoppingLinksForPreference(searchTerm, clothingPreference = []) {
  const links = [];
  const hasIndian = clothingPreference.some(p => ['indian', 'fusion'].includes(p));
  const hasAfrican = clothingPreference.includes('african');

  if (hasIndian) {
    links.push(...getIndianShoppingLinks(searchTerm));
  }
  // Etsy is great for ethnic / handmade across cultures
  if (hasIndian || hasAfrican || clothingPreference.includes('other')) {
    links.push({ platform: 'etsy', label: 'Etsy', url: getEtsySearchUrl(searchTerm), icon: '🧡' });
  }
  // Always include Amazon US/global as fallback
  links.push({ platform: 'amazon', label: 'Amazon', url: generateAmazonSearchUrl(searchTerm), icon: '🛒' });

  return links;
}

export default {
  searchAmazonProducts,
  getAmazonProductDetails,
  searchMultipleProducts,
  generateAmazonSearchUrl,
  enrichProductsWithAmazon,
  getIndianShoppingLinks,
  getEtsySearchUrl,
  getShoppingLinksForPreference,
};