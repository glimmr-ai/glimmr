import axios from 'axios';

/**
 * Etsy Products Service (via RapidAPI)
 * Fetches saree and ethnic wear products from Etsy using RapidAPI
 */

// RapidAPI configuration
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;

// OPTION 1: Search-capable Etsy API (you need to subscribe to one of these)
// Visit https://rapidapi.com/search/etsy and subscribe to one with "search" functionality
// Popular options:
//   - "Etsy API" by apimaker.io - has search endpoint
//   - "Etsy Search and Details" - has both search and details
//   - "Etsy Product API" - check if it has search
// 
// After subscribing, update the RAPIDAPI_HOST below to match your chosen API

// Current API (etsy-api3) only supports /details endpoint, NOT search
// You need to find an API that supports search for this to work
const RAPIDAPI_HOST = 'etsy-api3.p.rapidapi.com'; // Change this after subscribing to search-capable API
const RAPIDAPI_BASE = `https://${RAPIDAPI_HOST}`;

// Etsy search endpoint format varies by provider - common patterns:
// - /search?query=saree
// - /listings/search?keywords=saree  
// - /api/search?q=saree
// Check your API's documentation after subscribing
const SEARCH_ENDPOINT = '/search'; // Update based on your API's docs

// Awin affiliate settings (optional)
const AWIN_PUBLISHER_ID = process.env.AWIN_PUBLISHER_ID || null;
const AWIN_MERCHANT_ID = process.env.AWIN_ETSY_MERCHANT_ID || '15336'; // Etsy's Awin merchant ID

/**
 * Convert Etsy product URL to affiliate link (if Awin is configured)
 */
function getAffiliateLink(productUrl) {
  if (!AWIN_PUBLISHER_ID) {
    return productUrl; // Return direct link if no affiliate
  }
  
  return `https://www.awin1.com/cread.php?awinmid=${AWIN_MERCHANT_ID}&awinaffid=${AWIN_PUBLISHER_ID}&clickref=glimmr&ued=${encodeURIComponent(productUrl)}`;
}

/**
 * Search Etsy for products via RapidAPI
 */
async function searchEtsyProducts(searchQuery, options = {}) {
  if (!RAPIDAPI_KEY) {
    console.warn('⚠️ RAPIDAPI_KEY not configured, skipping Etsy search');
    return [];
  }

  const {
    limit = 25,
    minPrice = null,
    maxPrice = null,
    sortOn = 'score',
    sortOrder = 'desc'
  } = options;

  try {
    console.log(`🔍 Searching Etsy (via RapidAPI) for: "${searchQuery}"`);
    console.log(`   Using API: ${RAPIDAPI_HOST}`);

    // Build request parameters - adjust based on your API's requirements
    const params = {
      q: searchQuery,           // or 'query', 'keywords', 'search' - check your API docs
      limit: Math.min(limit, 100),
      sort_order: sortOrder
    };

    if (minPrice) params.min_price = minPrice;
    if (maxPrice) params.max_price = maxPrice;

    const response = await axios.get(`${RAPIDAPI_BASE}${SEARCH_ENDPOINT}`, {
      params,
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': RAPIDAPI_HOST
      },
      timeout: 10000 // 10 second timeout
    });

    const listings = response.data?.results || response.data || [];
    
    if (!Array.isArray(listings)) {
      console.warn('⚠️ Unexpected Etsy API response format');
      return [];
    }

    console.log(`✅ Found ${listings.length} Etsy products via RapidAPI`);

    // Transform Etsy data to our standard format
    return listings.map(listing => {
      // Handle various response formats
      const price = listing.price?.value || listing.price?.amount || listing.price;
      const currency = listing.price?.currency_code || listing.currency_code || 'USD';
      
      return {
        id: listing.listing_id || listing.id,
        title: listing.title,
        description: listing.description || '',
        price: price ? {
          amount: typeof price === 'number' ? price : parseFloat(price) / 100,
          currency: currency
        } : null,
        url: listing.url || `https://www.etsy.com/listing/${listing.listing_id || listing.id}`,
        affiliateUrl: getAffiliateLink(listing.url || `https://www.etsy.com/listing/${listing.listing_id || listing.id}`),
        images: listing.images || listing.image || [],
        primaryImage: Array.isArray(listing.images) ? listing.images[0] : (listing.image || listing.main_image || null),
        seller: {
          name: listing.shop_name || listing.seller?.name || 'Etsy Seller',
          url: listing.shop_url || null
        },
        tags: listing.tags || [],
        rating: listing.rating || listing.average_rating || null,
        numFavorers: listing.num_favorers || listing.favorites || 0,
        platform: 'etsy'
      };
    });

  } catch (error) {
    console.error('❌ RapidAPI Etsy Error:', error.response?.data || error.message);
    if (error.response?.status === 429) {
      console.warn('⚠️ RapidAPI rate limit reached');
    } else if (error.response?.status === 403) {
      console.warn('⚠️ RapidAPI authentication failed - check your API key');
    }
    return [];
  }
}

/**
 * Get saree recommendations based on style analysis
 */
async function getSareeRecommendations(analysis) {
  const { gender, style, colors, season } = analysis;

  // Only recommend sarees for female/non-binary users
  if (gender === 'male') {
    return [];
  }

  const searchQueries = [];

  // Build search queries based on style
  if (style === 'Classic' || style === 'Elegant') {
    searchQueries.push('silk saree elegant');
    searchQueries.push('traditional saree formal');
  } else if (style === 'Romantic') {
    searchQueries.push('pastel saree floral');
    searchQueries.push('soft silk saree romantic');
  } else if (style === 'Dramatic') {
    searchQueries.push('bold saree statement');
    searchQueries.push('designer saree modern');
  } else if (style === 'Boho') {
    searchQueries.push('cotton saree bohemian');
    searchQueries.push('handloom saree ethnic');
  }

  // Add color-based search
  if (colors && colors.length > 0) {
    const topColor = colors[0].toLowerCase();
    searchQueries.push(`${topColor} saree`);
  }

  // Add season-based search
  if (season) {
    if (season === 'Summer' || season === 'Spring') {
      searchQueries.push('cotton saree lightweight');
    } else if (season === 'Winter' || season === 'Autumn') {
      searchQueries.push('silk saree warm tones');
    }
  }

  // Search Etsy with multiple queries and combine results
  const allProducts = [];
  
  for (const query of searchQueries.slice(0, 3)) { // Limit to 3 queries
    const products = await searchEtsyProducts(query, {
      limit: 10,
      sortOn: 'score'
    });
    allProducts.push(...products);
  }

  // Remove duplicates
  const uniqueProducts = Array.from(
    new Map(allProducts.map(p => [p.id, p])).values()
  );

  // Sort by rating and favorites
  uniqueProducts.sort((a, b) => {
    const scoreA = (a.rating || 0) * 100 + (a.numFavorers || 0);
    const scoreB = (b.rating || 0) * 100 + (b.numFavorers || 0);
    return scoreB - scoreA;
  });

  return uniqueProducts.slice(0, 12); // Return top 12
}

/**
 * Get Etsy products by specific search term
 */
async function getProductsBySearch(searchTerm, limit = 10) {
  return searchEtsyProducts(searchTerm, { limit });
}

/**
 * Get product details by listing ID via RapidAPI
 */
async function getProductDetails(listingId) {
  if (!RAPIDAPI_KEY) {
    throw new Error('RAPIDAPI_KEY not configured');
  }

  try {
    const response = await axios.get(
      `${RAPIDAPI_BASE}/listings/${listingId}`,
      {
        headers: {
          'X-RapidAPI-Key': RAPIDAPI_KEY,
          'X-RapidAPI-Host': RAPIDAPI_HOST
        },
        timeout: 10000
      }
    );

    const listing = response.data;
    const price = listing.price?.value || listing.price?.amount || listing.price;
    const currency = listing.price?.currency_code || listing.currency_code || 'USD';
    
    return {
      id: listing.listing_id || listing.id,
      title: listing.title,
      description: listing.description || '',
      price: price ? {
        amount: typeof price === 'number' ? price : parseFloat(price) / 100,
        currency: currency
      } : null,
      url: listing.url || `https://www.etsy.com/listing/${listingId}`,
      affiliateUrl: getAffiliateLink(listing.url || `https://www.etsy.com/listing/${listingId}`),
      images: listing.images || listing.image || [],
      seller: {
        name: listing.shop_name || listing.seller?.name || 'Etsy Seller',
        url: listing.shop_url || null
      },
      tags: listing.tags || [],
      rating: listing.rating || listing.average_rating || null,
      platform: 'etsy'
    };

  } catch (error) {
    console.error('❌ Error fetching Etsy product via RapidAPI:', error.message);
    throw error;
  }
}

export {
  searchEtsyProducts,
  getSareeRecommendations,
  getProductsBySearch,
  getProductDetails,
  getAffiliateLink
};

export default {
  searchEtsyProducts,
  getSareeRecommendations,
  getProductsBySearch,
  getProductDetails,
  getAffiliateLink
};