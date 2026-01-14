const mongoose = require('mongoose');

const nailSalonSchema = new mongoose.Schema({
  // Google Places ID (unique identifier)
  placeId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },

  // Basic Information
  name: {
    type: String,
    required: true,
    trim: true
  },
  address: {
    type: String,
    required: true
  },
  phone: String,
  websiteUrl: String,

  // Location (for geospatial queries)
  coordinates: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },

  // Ratings & Reviews
  rating: {
    type: Number,
    min: 0,
    max: 5
  },
  reviewCount: {
    type: Number,
    default: 0
  },
  priceLevel: {
    type: Number,
    min: 1,
    max: 4
  },

  // Media
  photoUrl: String,
  photos: [String],

  // Google Maps Integration
  googleMapsUrl: String,
  googlePlaceUrl: String,

  // Operating Hours
  openingHours: {
    weekdayText: [String],
    isOpen: Boolean,
    periods: [{
      open: {
        day: Number,
        time: String
      },
      close: {
        day: Number,
        time: String
      }
    }]
  },

  // Services & Amenities
  servicesOffered: [{
    type: String,
    enum: [
      'manicure',
      'pedicure',
      'gel_nails',
      'acrylic_nails',
      'nail_art',
      'dip_powder',
      'nail_extensions',
      'nail_repair',
      'polish_change',
      'french_manicure',
      'spa_services'
    ]
  }],
  specialties: [String],
  amenities: [{
    type: String,
    enum: [
      'walk_ins_welcome',
      'appointments_only',
      'wheelchair_accessible',
      'free_wifi',
      'parking_available',
      'accepts_credit_cards',
      'sanitized_tools',
      'private_rooms'
    ]
  }],

  // User Submission
  userSubmitted: {
    type: Boolean,
    default: false
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'verified'
  },

  // Instagram Nail Artist
  isInstagramArtist: {
    type: Boolean,
    default: false
  },
  instagramHandle: String,
  instagramFollowers: Number,
  portfolioImages: [String],

  // Caching Metadata
  lastFetchedFromGoogle: Date,
  cachedAt: {
    type: Date,
    default: Date.now,
    index: true
  },

  // TTL - expires after 7 days
  expiresAt: {
    type: Date,
    required: true,
    index: true
  },

  // Additional metadata
  businessStatus: {
    type: String,
    enum: ['OPERATIONAL', 'CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY'],
    default: 'OPERATIONAL'
  },
  utcOffset: Number
});

// Geospatial index for location-based queries
nailSalonSchema.index({ coordinates: '2dsphere' });

// TTL index - documents expire after expiresAt date
nailSalonSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for location + cache freshness
nailSalonSchema.index({ cachedAt: -1, verificationStatus: 1 });

// Set expiresAt to 7 days from now on new documents
nailSalonSchema.pre('save', function(next) {
  if (this.isNew && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  }
  next();
});

// Static method to find salons near a location
nailSalonSchema.statics.findNearby = function(lat, lng, radiusMiles = 25) {
  const radiusMeters = radiusMiles * 1609.34; // Convert miles to meters

  return this.find({
    coordinates: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [lng, lat] // [longitude, latitude]
        },
        $maxDistance: radiusMeters
      }
    },
    verificationStatus: 'verified',
    businessStatus: 'OPERATIONAL',
    expiresAt: { $gt: new Date() } // Not expired
  }).limit(20);
};

// Static method to check if salon cache is fresh
nailSalonSchema.statics.isCacheFresh = function(placeId) {
  return this.findOne({
    placeId,
    expiresAt: { $gt: new Date() }
  });
};

// Static method to refresh salon data from Google Places
nailSalonSchema.statics.refreshFromGoogle = async function(placeId, googleData) {
  return this.findOneAndUpdate(
    { placeId },
    {
      ...googleData,
      lastFetchedFromGoogle: new Date(),
      cachedAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    },
    { upsert: true, new: true }
  );
};

// Instance method to calculate distance from a point
nailSalonSchema.methods.distanceFrom = function(lat, lng) {
  const R = 3958.8; // Earth radius in miles
  const lat1 = lat * Math.PI / 180;
  const lat2 = this.coordinates.coordinates[1] * Math.PI / 180;
  const deltaLat = (this.coordinates.coordinates[1] - lat) * Math.PI / 180;
  const deltaLng = (this.coordinates.coordinates[0] - lng) * Math.PI / 180;

  const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in miles
};

module.exports = mongoose.model('NailSalon', nailSalonSchema);
