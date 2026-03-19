import mongoose from 'mongoose';

const hennaDesignSchema = new mongoose.Schema({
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

  // Input sources
  inputSources: {
    photos: [{
      url: String,
      filename: String,
      uploadedAt: Date
    }],
    bodyPartPhoto: {
      url: String,
      filename: String,
      uploadedAt: Date
    },
    bodyPartPhotos: [{
      url: String,
      filename: String,
      uploadedAt: Date
    }],
    outfitPhoto: {
      url: String,
      filename: String,
      uploadedAt: Date
    },
    outfitPhotos: [{
      url: String,
      filename: String,
      uploadedAt: Date
    }],
    predefinedOptions: {
      bodyPart: String, // 'hands', 'feet', 'arms', 'back', 'other'
      bodyPartDetail: String, // specific area
      designStyle: [String], // ['Traditional Indian/Pakistani', 'Arabic/Gulf', etc.]
      occasion: String,
      complexity: String, // 'simple', 'medium', 'intricate', 'full_coverage'
      patterns: [String], // ['Floral', 'Paisley', etc.]
      coverage: String // 'fingertips', 'half', 'full', 'extended'
    },
    textDescription: {
      type: String,
      required: true
    },
    inspirationLinks: [String]
  },

  // AI Analysis results
  analysis: {
    bodyPart: String,
    bodyPartDetails: mongoose.Schema.Types.Mixed, // Granular body part selections (e.g., { hands: ['palm', 'back_of_hand'], legs: ['up_to_knee'] })
    designStyles: [String],
    dominantPatterns: [String],
    complexity: String,
    estimatedApplicationTime: String, // e.g., "2-3 hours"
    estimatedWearTime: String, // e.g., "1-2 weeks"
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    culturalSignificance: String,
    extractedContext: mongoose.Schema.Types.Mixed,
    contentSafe: {
      type: Boolean,
      default: true
    },
    moderationFlags: [String],

    // Skin analysis for henna color prediction
    skinAnalysis: {
      skinTone: String,
      undertones: String,
      predictedHennaColor: String, // 'light orange', 'medium brown', 'dark brown'
      hennaQualityRecommendation: String,
      skinPreparation: [String],
      aftercareTips: [String]
    },

    // Outfit analysis (if outfit photo provided)
    outfitAnalysis: {
      dominantColors: [String],
      accentColors: [String],
      style: String,
      vibe: String,
      patterns: [String],
      textures: [String],
      colorMatchingStrategy: String
    }
  },

  // Generated design
  generatedDesign: {
    primaryImageUrl: String,
    alternativeImages: [String],
    description: String,
    styleNotes: [String],
    difficultyLevel: String,
    culturalContext: String
  },

  // Suggested design options (3-4 designs)
  suggestedDesigns: [{
    imageUrl: String,
    title: String,
    description: String,
    reasoning: String,
    culturalOrigin: String, // 'Indian', 'Arabic', 'Moroccan', 'Fusion'
    patterns: [String],
    complexity: String,
    estimatedTime: String,
    bestFor: String, // Who this design is best suited for
    culturalSignificance: String,
    provider: String, // AI provider that generated this image ('vertex', 'flux', 'dalle')
    editHistory: [{
      imageUrl: String,
      provider: String,
      action: String, // 'customize' or 'regenerate'
      customization: mongoose.Schema.Types.Mixed, // what the user changed
      createdAt: { type: Date, default: Date.now }
    }]
  }],

  // Application guidelines
  applicationGuide: {
    preparation: [String],
    applicationTips: [String],
    dryingTime: String,
    removalTiming: String, // e.g., "Keep on for 6-8 hours"
    aftercare: [String],
    expectedStainDevelopment: String,
    avoidDuring: [String] // Things to avoid during/after application
  },

  // DIY tutorial (if user wants to self-apply)
  diyTutorial: {
    skillLevel: String, // 'beginner', 'intermediate', 'advanced'
    estimatedTime: String,
    materialsNeeded: [String],
    steps: [{
      stepNumber: Number,
      title: String,
      description: String,
      tips: [String],
      imageUrl: String
    }],
    videoUrl: String,
    tutorialVideos: [{
      title: String,
      url: String,
      channel: String,
      duration: String,
      description: String,
      skillLevel: String,
      topics: [String]
    }],
    commonMistakes: [{
      issue: String,
      solution: String
    }],
    safetyWarning: String,
    tips: [String]
  },

  // Artist recommendations
  artistRecommendations: [{
    // Traditional salon/artist
    placeId: String,
    name: String,
    rating: Number,
    distance: Number,
    distanceUnit: String,
    coordinates: {
      lat: Number,
      lng: Number
    },
    googleMapsUrl: String,
    address: String,
    phone: String,
    websiteUrl: String,
    priceLevel: String,
    photoUrl: String,
    specialties: [String], // ['Bridal', 'Modern', 'Traditional']

    // Instagram artist info
    isInstagramArtist: {
      type: Boolean,
      default: false
    },
    instagramHandle: String,
    instagramUrl: String,
    instagramFollowers: Number,
    instagramBio: String,
    portfolioImages: [String], // Top posts
    availableForHomeService: Boolean,

    // Additional info
    reviews: [{
      author: String,
      rating: Number,
      text: String,
      date: Date
    }]
  }],

  // User location for artist search
  userLocation: {
    lat: Number,
    lng: Number,
    radius: Number,
    zipCode: String,
    city: String,
    state: String,
    country: String
  },

  // Inpainting pipeline results (template-based henna overlay)
  inpaintResults: [{
    jobId: String,
    imageUrl: String,
    provider: String,
    validated: Boolean,
    inkDensity: Number,
    attempts: Number,
    bodyPart: String,
    view: String,
    side: String,
    coverage: String,
    error: String,
    createdAt: { type: Date, default: Date.now }
  }],

  // Clarifying questions (if AI needs more info)
  clarifyingQuestions: [String],

  // Sharing
  isPublic: {
    type: Boolean,
    default: false
  },

  viewCount: {
    type: Number,
    default: 0
  },

  // User feedback
  userFeedback: {
    liked: Boolean,
    appliedDesign: Boolean,
    usedArtist: Boolean,
    artistUsed: String, // Instagram handle or salon name
    finalResult: String, // Photo URL of final henna
    rating: Number,
    comment: String
  }

}, {
  timestamps: true
});

// Indexes for performance
hennaDesignSchema.index({ userId: 1, createdAt: -1 });
hennaDesignSchema.index({ sessionId: 1 });
hennaDesignSchema.index({ 'userLocation.lat': 1, 'userLocation.lng': 1 });
hennaDesignSchema.index({ isPublic: 1, viewCount: -1 });

// Method to increment view count
hennaDesignSchema.methods.incrementViewCount = function() {
  this.viewCount += 1;
  return this.save();
};

const HennaDesign = mongoose.model('HennaDesign', hennaDesignSchema);

export default HennaDesign;
