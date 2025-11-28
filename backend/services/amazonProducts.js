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
    sortBy = 'RELEVANCE'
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
    url.searchParams.append('country', 'US');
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
export async function enrichProductsWithAmazon(aiProducts) {
  const enrichedProducts = [];

  for (const product of aiProducts) {
    // Use the search terms from AI recommendations
    const searchTerms = product.searchTerms || [product.name];
    const searchTerm = searchTerms[0];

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
      // Use affiliate search link
      enrichedProducts.push({
        ...product,
        purchaseUrl: generateAmazonSearchUrl(searchTerm),
        imageUrl: null
      });
    }

    // Rate limiting delay
    await new Promise(resolve => setTimeout(resolve, 300));
  }

  return enrichedProducts;
}

export default {
  searchAmazonProducts,
  getAmazonProductDetails,
  searchMultipleProducts,
  generateAmazonSearchUrl,
  enrichProductsWithAmazon
};