// Salon search service with Google Places API and MongoDB caching
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const CACHE_DURATION_DAYS = 7;

/**
 * Generate cache key for location-based search
 * Fuzzy matching: rounds coordinates to reduce cache misses
 */
function generateCacheKey(lat, lng, radius) {
  // Round to 2 decimal places (~1.1km precision)
  const roundedLat = Math.round(lat * 100) / 100;
  const roundedLng = Math.round(lng * 100) / 100;
  const roundedRadius = Math.round(radius / 5) * 5; // Round to nearest 5 miles

  return `${roundedLat},${roundedLng}:${roundedRadius}mi`;
}

/**
 * Search Google Places API for nail salons
 */
async function searchGooglePlaces(lat, lng, radiusMiles) {
  if (!GOOGLE_PLACES_API_KEY) {
    console.warn('   ⚠️  Google Places API key not configured');
    return [];
  }

  try {
    const radiusMeters = radiusMiles * 1609.34; // Convert miles to meters

    // Use Google Places API (New) - Nearby Search
    const url = 'https://places.googleapis.com/v1/places:searchNearby';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.priceLevel,places.photos,places.googleMapsUri,places.websiteUri,places.regularOpeningHours,places.businessStatus'
      },
      body: JSON.stringify({
        includedTypes: ['nail_salon', 'beauty_salon'],
        maxResultCount: 20,
        locationRestriction: {
          circle: {
            center: {
              latitude: lat,
              longitude: lng
            },
            radius: radiusMeters
          }
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('   ❌ Google Places API error:', response.status, errorText);
      return [];
    }

    const data = await response.json();
    const places = data.places || [];

    console.log(`   ✅ Found ${places.length} salons from Google Places API`);

    return places.map(place => ({
      placeId: place.id,
      name: place.displayName?.text || 'Unnamed Salon',
      address: place.formattedAddress || '',
      phone: place.internationalPhoneNumber || null,
      websiteUrl: place.websiteUri || null,
      coordinates: {
        type: 'Point',
        coordinates: [place.location?.longitude || 0, place.location?.latitude || 0]
      },
      rating: place.rating || 0,
      reviewCount: place.userRatingCount || 0,
      priceLevel: place.priceLevel ? place.priceLevel.replace('PRICE_LEVEL_', '') : null,
      photoUrl: place.photos?.[0]?.name ?
        `https://places.googleapis.com/${place.photos[0].name}/media?key=${GOOGLE_PLACES_API_KEY}&maxHeightPx=400&maxWidthPx=400` :
        null,
      photos: place.photos?.map(photo =>
        `https://places.googleapis.com/${photo.name}/media?key=${GOOGLE_PLACES_API_KEY}&maxHeightPx=400&maxWidthPx=400`
      ) || [],
      googleMapsUrl: place.googleMapsUri || null,
      googlePlaceUrl: place.googleMapsUri || null,
      openingHours: place.regularOpeningHours ? {
        weekdayText: place.regularOpeningHours.weekdayDescriptions || [],
        isOpen: place.regularOpeningHours.openNow || false,
        periods: place.regularOpeningHours.periods || []
      } : null,
      servicesOffered: ['manicure', 'pedicure', 'nail_art'], // Default services
      specialties: [],
      amenities: [],
      userSubmitted: false,
      submittedBy: null,
      verificationStatus: 'verified',
      isInstagramArtist: false,
      instagramHandle: null,
      lastFetchedFromGoogle: new Date(),
      cachedAt: new Date(),
      expiresAt: new Date(Date.now() + CACHE_DURATION_DAYS * 24 * 60 * 60 * 1000),
      businessStatus: place.businessStatus || 'OPERATIONAL'
    }));

  } catch (error) {
    console.error('   ❌ Google Places search error:', error.message);
    return [];
  }
}

/**
 * Check cache and fetch from Google Places if needed
 */
async function searchWithCache(lat, lng, radiusMiles, NailSalon) {
  const cacheKey = generateCacheKey(lat, lng, radiusMiles);

  console.log(`   🔍 Cache key: ${cacheKey}`);

  // Check if we have fresh cached results
  try {
    const cachedSalons = await NailSalon.findNearby(lat, lng, radiusMiles);

    if (cachedSalons && cachedSalons.length > 0) {
      console.log(`   ✅ Cache HIT: Found ${cachedSalons.length} salons in cache`);
      return cachedSalons.map(salon => ({
        ...salon.toObject(),
        distance: salon.distanceFrom(lat, lng),
        distanceUnit: 'miles',
        fromCache: true
      }));
    }

    console.log('   ⚠️  Cache MISS: Fetching from Google Places API');

  } catch (cacheError) {
    console.warn('   ⚠️  Cache check failed:', cacheError.message);
  }

  // Fetch from Google Places API
  const googleResults = await searchGooglePlaces(lat, lng, radiusMiles);

  // Save to cache
  if (googleResults.length > 0) {
    try {
      const savePromises = googleResults.map(salonData =>
        NailSalon.findOneAndUpdate(
          { placeId: salonData.placeId },
          salonData,
          { upsert: true, new: true }
        )
      );

      await Promise.all(savePromises);
      console.log(`   ✅ Cached ${googleResults.length} salons to MongoDB`);

    } catch (saveError) {
      console.warn('   ⚠️  Failed to cache salons:', saveError.message);
    }
  }

  // Calculate distances
  return googleResults.map(salon => ({
    ...salon,
    distance: calculateDistance(lat, lng, salon.coordinates.coordinates[1], salon.coordinates.coordinates[0]),
    distanceUnit: 'miles',
    fromCache: false
  }));
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 3958.8; // Earth radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Search for nail salons near a location
 */
export async function searchNailSalons({
  lat,
  lng,
  radiusMiles = 25,
  zipCode = null,
  userId = null,
  sessionId = null
}) {
  const startTime = Date.now();

  try {
    console.log('\n💅 Searching for Nail Salons...');
    console.log(`   Location: ${lat}, ${lng}`);
    console.log(`   Radius: ${radiusMiles} miles`);

    const NailSalon = (await import('../models/NailSalon.js')).default;

    // Search with caching
    const salons = await searchWithCache(lat, lng, radiusMiles, NailSalon);

    // Sort by distance
    salons.sort((a, b) => a.distance - b.distance);

    // Limit to top 20
    const topSalons = salons.slice(0, 20);

    const responseTime = Date.now() - startTime;

    console.log(`   ✅ Found ${topSalons.length} salons`);
    console.log(`   Response Time: ${responseTime}ms\n`);

    // Log usage
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        const estimatedCost = topSalons[0]?.fromCache ? 0 : 0.032; // $0.032 per search if not cached

        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_salon_search',
          provider: 'Google Places API',
          estimatedCost,
          responseTime,
          success: true,
          metadata: {
            salonsFound: topSalons.length,
            cacheHit: topSalons[0]?.fromCache || false,
            location: { lat, lng },
            radius: radiusMiles
          }
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    return topSalons;

  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error('\n❌ Salon Search Error:', error.message);

    // Log error
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_salon_search',
          provider: 'Google Places API',
          estimatedCost: 0,
          responseTime,
          success: false,
          errorMessage: error.message
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    throw error;
  }
}

/**
 * Submit a user-recommended salon
 */
export async function submitUserSalon({
  name,
  address,
  phone = null,
  websiteUrl = null,
  lat,
  lng,
  servicesOffered = [],
  instagramHandle = null,
  userId,
  sessionId = null
}) {
  try {
    console.log('\n📍 Submitting User Salon...');

    const NailSalon = (await import('../models/NailSalon.js')).default;

    // Create a pseudo place ID for user-submitted salons
    const placeId = `user_${crypto.randomBytes(8).toString('hex')}`;

    const salonData = {
      placeId,
      name,
      address,
      phone,
      websiteUrl,
      coordinates: {
        type: 'Point',
        coordinates: [lng, lat]
      },
      rating: 0,
      reviewCount: 0,
      priceLevel: null,
      photoUrl: null,
      photos: [],
      googleMapsUrl: null,
      googlePlaceUrl: null,
      openingHours: null,
      servicesOffered: servicesOffered.length > 0 ? servicesOffered : ['manicure', 'pedicure'],
      specialties: [],
      amenities: [],
      userSubmitted: true,
      submittedBy: userId,
      verificationStatus: 'pending',
      isInstagramArtist: !!instagramHandle,
      instagramHandle,
      lastFetchedFromGoogle: null,
      cachedAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days for user-submitted
      businessStatus: 'OPERATIONAL'
    };

    const salon = await NailSalon.create(salonData);

    console.log(`   ✅ User salon submitted: ${name}\n`);

    // Log usage
    try {
      const UsageLog = (await import('../models/UsageLog.js')).default;
      await UsageLog.create({
        userId,
        sessionId,
        action: 'user_salon_submission',
        provider: 'Internal',
        estimatedCost: 0,
        success: true,
        metadata: {
          salonName: name,
          isInstagramArtist: !!instagramHandle
        }
      });
    } catch (logError) {
      console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
    }

    return salon;

  } catch (error) {
    console.error('\n❌ User Salon Submission Error:', error.message);
    throw error;
  }
}

export default {
  searchNailSalons,
  submitUserSalon
};
