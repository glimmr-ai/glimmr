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
    dominantColors: [String],
    colorPalette: [String],
    styleProfile: String,
    bodyType: String,
    skinTone: String,
    seasonType: String,
    features: {
      faceShape: String,
      hairColor: String,
      eyeColor: String
    },
    recommendations: [String],
    confidence: Number
  },
  recommendations: {
    outfits: [{
      id: String,
      name: String,
      description: String,
      items: [String],
      occasion: String,
      season: String,
      imageUrl: String,
      colors: [String],
      styleNotes: String
    }],
    products: [{
      id: String,
      name: String,
      brand: String,
      price: Number,
      category: String,
      imageUrl: String,
      purchaseUrl: String,
      description: String,
      colors: [String],
      sizes: [String],
      rating: Number
    }]
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update timestamp on save
styleSessionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for faster queries
styleSessionSchema.index({ userId: 1, createdAt: -1 });

const StyleSession = mongoose.model('StyleSession', styleSessionSchema);

export default StyleSession;