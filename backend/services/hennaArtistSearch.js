import axios from 'axios';
import { getRedisClient } from '../config/redis.js';
import ArtistSubmission from '../models/ArtistSubmission.js';

/**
 * Search for henna artists using Google Places API
 */
async function searchGooglePlaces({ lat, lng, radiusMiles = 25 }) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey || apiKey === 'your-google-maps-api-key') {
    console.log('   ⚠️  Google Maps API key not configured');
    return [];
  }

  try {
    // Convert miles to meters for Google API
    const radiusMeters = radiusMiles * 1609.34;

    const searchTerms = [
      'henna artist',
      'mehndi artist',
      'henna tattoo',
      'bridal henna',
      'mehndi service'
    ];

    const allResults = [];

    for (const term of searchTerms) {
      try {
        const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
          params: {
            location: `${lat},${lng}`,
            radius: radiusMeters,
            keyword: term,
            key: apiKey
          }
        });

        if (response.data.results) {
          allResults.push(...response.data.results);
        }
      } catch (error) {
        console.log(`   ⚠️  Search failed for "${term}":`, error.message);
      }
    }

    // Remove duplicates by place_id
    const uniquePlaces = {};
    allResults.forEach(place => {
      if (!uniquePlaces[place.place_id]) {
        uniquePlaces[place.place_id] = place;
      }
    });

    return Object.values(uniquePlaces);

  } catch (error) {
    console.error('   ❌ Google Places search error:', error.message);
    return [];
  }
}

/**
 * Scrape public Instagram data for henna artists
 * Note: This scrapes publicly available data only
 */
async function searchInstagramArtists({ lat, lng, radiusMiles = 25, city = null }) {
  try {
    console.log('   🔍 Searching Instagram for henna artists...');

    // Location-based hashtags
    const locationHashtags = city
      ? [`${city.toLowerCase().replace(/\s+/g, '')}henna`, `${city.toLowerCase().replace(/\s+/g, '')}mehndi`]
      : [];

    // General henna hashtags
    const hennaHashtags = [
      'hennaartist',
      'mehndiartist',
      'bridalhenna',
      'hennainspiration',
      'hennadesign',
      'mehndidesign',
      'hennalove',
      'mehndilove'
    ];

    // For now, return mock data structure
    // In production, you would:
    // 1. Use Instagram's public web scraping (be careful with rate limits)
    // 2. Or integrate with Instagram Graph API (requires app approval)
    // 3. Or maintain a curated database of verified artists

    const mockInstagramArtists = [
      {
        instagramHandle: 'henna_by_art',
        instagramUrl: 'https://instagram.com/henna_by_art',
        name: 'Henna by Art',
        instagramFollowers: 15000,
        instagramBio: 'Bridal & Party Henna | Traditional & Modern Designs | DM for bookings',
        portfolioImages: [
          'https://example.com/portfolio1.jpg',
          'https://example.com/portfolio2.jpg',
          'https://example.com/portfolio3.jpg'
        ],
        specialties: ['Bridal', 'Traditional Indian', 'Modern'],
        availableForHomeService: true,
        estimatedDistance: 5.2,
        isInstagramArtist: true
      }
    ];

    console.log(`   ✅ Found ${mockInstagramArtists.length} Instagram artists`);
    return mockInstagramArtists;

  } catch (error) {
    console.error('   ❌ Instagram search error:', error.message);
    return [];
  }
}

/**
 * Calculate distance between two coordinates in miles
 */
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Search for henna artists (salons + Instagram artists)
 */
export async function searchHennaArtists({
  lat,
  lng,
  radiusMiles = 25,
  zipCode = null,
  city = null,
  userId = null,
  sessionId = null
}) {
  console.log('\n🔍 === SEARCHING FOR HENNA ARTISTS ===');
  console.log(`   Location: ${lat}, ${lng}`);
  console.log(`   Radius: ${radiusMiles} miles`);

  const cacheKey = `henna_artists:${lat}:${lng}:${radiusMiles}`;

  try {
    // Check Redis cache
    const redis = await getRedisClient();
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        console.log('   ✅ Returning cached results');
        return JSON.parse(cached);
      }
    }

    // Search Google Places
    console.log('   🔍 Searching Google Places...');
    const googlePlaces = await searchGooglePlaces({ lat, lng, radiusMiles });
    console.log(`   ✅ Found ${googlePlaces.length} places from Google`);

    // Search Instagram
    const instagramArtists = await searchInstagramArtists({ lat, lng, radiusMiles, city });

    // Fetch approved henna artists from database
    console.log('   🔍 Searching database for approved henna artists...');
    let dbArtists = [];
    try {
      dbArtists = await ArtistSubmission.find({
        artistType: 'henna_artist',
        approved: true
      }).sort({ featured: -1, createdAt: -1 }).limit(20);
      console.log(`   ✅ Found ${dbArtists.length} approved henna artists in database`);
    } catch (error) {
      console.error('   ❌ Database artist search error:', error.message);
    }

    // Process and format results
    const results = [];

    // Add Google Places results
    for (const place of googlePlaces) {
      const distance = calculateDistance(
        lat,
        lng,
        place.geometry.location.lat,
        place.geometry.location.lng
      );

      results.push({
        placeId: place.place_id,
        name: place.name,
        rating: place.rating || null,
        distance: Math.round(distance * 10) / 10,
        distanceUnit: 'miles',
        coordinates: {
          lat: place.geometry.location.lat,
          lng: place.geometry.location.lng
        },
        googleMapsUrl: `https://www.google.com/maps/place/?q=place_id:${place.place_id}`,
        address: place.vicinity || place.formatted_address || null,
        phone: null, // Would need Place Details API for this
        priceLevel: place.price_level ? '$'.repeat(place.price_level) : null,
        photoUrl: place.photos && place.photos.length > 0
          ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photo_reference=${place.photos[0].photo_reference}&key=${process.env.GOOGLE_MAPS_API_KEY}`
          : null,
        specialties: ['Henna', 'Mehndi'],
        isInstagramArtist: false
      });
    }

    // Add Instagram artists
    for (const artist of instagramArtists) {
      results.push({
        name: artist.name,
        rating: null,
        distance: artist.estimatedDistance || null,
        distanceUnit: 'miles',
        coordinates: { lat, lng }, // Approximate
        address: city || 'Location varies',
        phone: null,
        websiteUrl: null,
        instagramHandle: artist.instagramHandle,
        instagramUrl: artist.instagramUrl,
        instagramFollowers: artist.instagramFollowers,
        instagramBio: artist.instagramBio,
        portfolioImages: artist.portfolioImages || [],
        specialties: artist.specialties || [],
        availableForHomeService: artist.availableForHomeService || false,
        isInstagramArtist: true
      });
    }

    // Add database artists (approved submissions)
    for (const artist of dbArtists) {
      results.push({
        name: artist.name,
        rating: null,
        distance: null, // No location data for database artists yet
        distanceUnit: 'miles',
        coordinates: null,
        address: artist.location || 'Location not specified',
        phone: null,
        websiteUrl: null,
        instagramHandle: artist.instagramHandle,
        instagramUrl: artist.instagramUrl,
        instagramFollowers: null,
        instagramBio: artist.bio || '',
        portfolioImages: artist.portfolioImages || [],
        specialties: artist.specialties || [],
        availableForHomeService: artist.availableForHomeService || artist.availableForMobileService || false,
        isInstagramArtist: true,
        featured: artist.featured || false,
        verified: artist.verified || false
      });
    }

    // Sort by distance
    results.sort((a, b) => {
      if (a.distance === null) return 1;
      if (b.distance === null) return -1;
      return a.distance - b.distance;
    });

    // Cache results for 24 hours
    if (redis) {
      await redis.setEx(cacheKey, 86400, JSON.stringify(results));
    }

    console.log(`✅ Total artists found: ${results.length}`);
    console.log('=== HENNA ARTIST SEARCH COMPLETE ===\n');

    return results;

  } catch (error) {
    console.error('❌ Henna artist search error:', error.message);
    return [];
  }
}

/**
 * Get detailed information for a specific artist/salon
 */
export async function getArtistDetails(placeId) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey || apiKey === 'your-google-maps-api-key') {
    throw new Error('Google Maps API key not configured');
  }

  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/place/details/json', {
      params: {
        place_id: placeId,
        fields: 'name,rating,formatted_phone_number,formatted_address,website,photos,reviews,opening_hours,price_level',
        key: apiKey
      }
    });

    return response.data.result;

  } catch (error) {
    console.error('Get artist details error:', error.message);
    throw error;
  }
}
