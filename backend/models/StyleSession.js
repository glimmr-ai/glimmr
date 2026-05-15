import mongoose from 'mongoose';

const styleSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  photos: [{
    type: String,
    required: true
  }],
  analysis: {
    // CRITICAL: Age and gender fields for recommendations
    ageGroup: {
      type: String,
      enum: ['baby', 'toddler', 'child', 'teen', 'adult'],
      default: 'adult'
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'non-binary', 'not-specified'],
      default: 'not-specified'
    },
    dominantColors: [{
      type: String
    }],
    colorPalette: [{
      type: String
    }],
    styleProfile: {
      type: String,
      default: 'Classic'
    },
    bodyType: {
      type: String,
      default: 'Average'
    },
    skinTone: {
      type: String,
      default: 'Medium'
    },
    seasonType: {
      type: String,
      default: 'Autumn'
    },
    features: {
      faceShape: String,
      hairColor: String,
      eyeColor: String,
      age: String
    },
    currentStyle: String,
    recommendations: [{
      type: String
    }],
    // Personalized enhancement tips generated from the same Gemini pass
    // as the rest of the analysis. Uses Mixed so we can iterate on the
    // shape without schema migrations.
    styleTips: {
      hairstyle: mongoose.Schema.Types.Mixed,
      eyewear: mongoose.Schema.Types.Mixed,
      jewelry: mongoose.Schema.Types.Mixed,
      makeup: mongoose.Schema.Types.Mixed,
    },
    confidence: {
      type: Number,
      default: 75
    }
  },
  clothingPreference: [{
    type: String
  }],
  occasion: {
    type: String,
    enum: ['Wedding', 'Festival', 'Casual', 'Work', 'Date Night', null],
    default: null
  },
  recommendations: {
    outfits: [{
      id: String,
      name: String,
      description: String,
      items: [String],
      occasion: String,
      season: String,
      colors: [String],
      styleNotes: String,
      imageUrl: String,
      itemLinks: [{
        name: String,
        amazonUrl: String
      }],
      shopAllUrl: String
    }],
    products: [{
      id: String,
      name: String,
      brand: String,
      category: String,
      description: String,
      price: Number,
      priceRange: String,
      imageUrl: String,
      purchaseUrl: String,
      primaryAmazonLink: String,
      amazonLinks: [{
        text: String,
        url: String
      }],
      colors: [String],
      sizes: [String],
      rating: Number,
      searchTerms: [String],
      styling: String,
      priority: String
    }],
    generatedAt: Date
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  retryCount: {
    type: Number,
    default: 0
  },
  lastRetryAt: Date,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
styleSessionSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Add index for faster queries
styleSessionSchema.index({ userId: 1, createdAt: -1 });

const StyleSession = mongoose.model('StyleSession', styleSessionSchema);

export default StyleSession;
