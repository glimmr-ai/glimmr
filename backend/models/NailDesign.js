import mongoose from 'mongoose';

const nailDesignSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },

  // Input sources - all optional except textDescription
  inputSources: {
    photos: [{
      url: String,
      filename: String,
      uploadedAt: Date
    }],
    handPhoto: {
      url: String,
      filename: String,
      uploadedAt: Date
    },
    predefinedOptions: {
      colors: [String],
      themes: [String],
      styles: [String],
      occasions: [String]
    },
    textDescription: {
      type: String,
      required: true,
      trim: true
    },
    inspirationLinks: [String] // Instagram/Pinterest URLs
  },

  // AI Analysis Results
  analysis: {
    dominantColors: [String],
    designStyle: String,
    complexity: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced']
    },
    nailShape: String,
    recommendedLength: String,
    techniques: [String],
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    wearability: String,
    maintenanceLevel: String,
    estimatedDuration: String,

    // For minimal input scenarios
    extractedContext: {
      outfitColors: [String],
      eventType: String,
      vibe: String,
      seasonality: String
    },

    // Safety validation
    contentSafe: {
      type: Boolean,
      default: true
    },
    moderationFlags: [String],

    // Skin analysis from hand photo (optional)
    skinAnalysis: {
      skinTone: String,
      undertones: String,
      skinCondition: {
        dryness: String,
        textureIssues: String,
        cuticleHealth: String,
        overallHealth: String
      },
      handShape: {
        fingerLength: String,
        nailBedSize: String,
        proportions: String
      },
      recommendedColors: [String],
      colorsToAvoid: [String],
      skinCareTips: [String]
    }
  },

  // Generated Design(s)
  generatedDesign: {
    primaryImageUrl: String,
    alternativeImages: [String],
    description: String,
    styleNotes: [String],
    difficultyLevel: String
  },

  // Multiple design suggestions for minimal input
  suggestedDesigns: [{
    imageUrl: String,
    title: String,
    description: String,
    reasoning: String,
    colorPalette: [String],
    techniques: [String],
    difficultyLevel: String,
    bestFor: String,
    provider: String, // AI provider that generated this image ('vertex', 'flux', 'dalle')
    editHistory: [{
      imageUrl: String,
      provider: String,
      action: String, // 'customize', 'regenerate', or 'restore'
      customization: mongoose.Schema.Types.Mixed,
      createdAt: { type: Date, default: Date.now }
    }]
  }],

  // Product Recommendations
  productRecommendations: [{
    name: String,
    brand: String,
    category: {
      type: String,
      enum: ['base_coat', 'polish', 'top_coat', 'tools', 'nail_health', 'kit']
    },
    colorMatch: String,
    hexCode: String,
    price: {
      amount: Number,
      currency: String
    },
    purchaseUrl: String,
    amazonLinks: [{
      asin: String,
      url: String,
      price: Number
    }],
    priority: {
      type: Number,
      default: 0
    },
    beginnerFriendly: Boolean,
    imageUrl: String
  }],

  // Salon Recommendations
  salonRecommendations: [{
    placeId: String,
    name: String,
    rating: Number,
    distance: Number,
    distanceUnit: {
      type: String,
      default: 'miles'
    },
    coordinates: {
      lat: Number,
      lng: Number
    },
    googleMapsUrl: String,
    address: String,
    phone: String,
    priceLevel: Number,
    photoUrl: String,
    isInstagramArtist: Boolean,
    instagramHandle: String
  }],

  // User Location for Salon Search
  userLocation: {
    lat: Number,
    lng: Number,
    radius: {
      type: Number,
      default: 25
    },
    radiusUnit: {
      type: String,
      default: 'miles'
    },
    zipCode: String
  },

  // Shareable Assets (may defer for MVP)
  shareableAssets: {
    highResImageUrl: String,
    designCardUrl: String,
    shareableLink: String,
    qrCodeUrl: String
  },

  // Public sharing
  isPublic: {
    type: Boolean,
    default: false
  },
  viewCount: {
    type: Number,
    default: 0
  },

  // Optional follow-up questions asked to user
  clarifyingQuestions: [String],

  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    index: true
  }
});

// TTL index - designs expire after 90 days
nailDesignSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Update updatedAt on save
nailDesignSchema.pre('save', function(next) {
  this.updatedAt = Date.now();

  // Set expiration to 90 days from now if not set
  if (!this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  }

  next();
});

// Instance method to increment view count
nailDesignSchema.methods.incrementViewCount = function() {
  this.viewCount += 1;
  return this.save();
};

// Static method to find by session ID
nailDesignSchema.statics.findBySessionId = function(sessionId) {
  return this.findOne({ sessionId });
};

// Static method to find user's recent designs
nailDesignSchema.statics.findUserRecent = function(userId, limit = 10) {
  return this.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit);
};

export default mongoose.model('NailDesign', nailDesignSchema);
