import mongoose from 'mongoose';

const designRatingSchema = new mongoose.Schema({
  // Reference to the design being rated
  designId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true
  },

  // Type of design (henna or nails)
  designType: {
    type: String,
    enum: ['henna', 'nails'],
    required: true,
    index: true
  },

  // User who submitted the rating (optional - allow anonymous ratings)
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true
  },

  // The specific image URL that was rated (for designs with multiple views)
  imageUrl: {
    type: String,
    required: true
  },

  // Rating type: simple like/dislike
  ratingType: {
    type: String,
    enum: ['like', 'dislike'],
    required: true
  },

  // Optional star rating (1-5) for more granular feedback
  starRating: {
    type: Number,
    min: 1,
    max: 5
  },

  // Optional feedback text
  feedback: {
    type: String,
    maxlength: 500
  },

  // Metadata about the design for analytics
  designMetadata: {
    title: String,
    culturalOrigin: String,
    complexity: String,
    bodyPart: String,
    patterns: [String],
    // Image generation provider used
    provider: String
  },

  // Generation context (useful for understanding what prompts work)
  generationContext: {
    promptUsed: String,
    coverageType: String,
    userDescription: String
  },

  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
designRatingSchema.index({ designId: 1, userId: 1 });
designRatingSchema.index({ designType: 1, ratingType: 1 });
designRatingSchema.index({ designType: 1, createdAt: -1 });

// Static method to get rating stats for a design
designRatingSchema.statics.getDesignStats = async function(designId) {
  const stats = await this.aggregate([
    { $match: { designId: new mongoose.Types.ObjectId(designId) } },
    {
      $group: {
        _id: '$designId',
        totalRatings: { $sum: 1 },
        likes: { $sum: { $cond: [{ $eq: ['$ratingType', 'like'] }, 1, 0] } },
        dislikes: { $sum: { $cond: [{ $eq: ['$ratingType', 'dislike'] }, 1, 0] } },
        avgStarRating: { $avg: '$starRating' },
        starRatingCount: { $sum: { $cond: [{ $gt: ['$starRating', 0] }, 1, 0] } }
      }
    }
  ]);

  return stats[0] || { totalRatings: 0, likes: 0, dislikes: 0, avgStarRating: null, starRatingCount: 0 };
};

// Static method to get aggregate stats by design type
designRatingSchema.statics.getAggregateStats = async function(designType, options = {}) {
  const { startDate, endDate, limit = 10 } = options;

  const match = { designType };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  // Most liked designs
  const topLiked = await this.aggregate([
    { $match: { ...match, ratingType: 'like' } },
    {
      $group: {
        _id: '$designId',
        likes: { $sum: 1 },
        title: { $first: '$designMetadata.title' },
        imageUrl: { $first: '$imageUrl' },
        culturalOrigin: { $first: '$designMetadata.culturalOrigin' },
        complexity: { $first: '$designMetadata.complexity' }
      }
    },
    { $sort: { likes: -1 } },
    { $limit: limit }
  ]);

  // Rating distribution
  const distribution = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$ratingType',
        count: { $sum: 1 }
      }
    }
  ]);

  // Ratings over time (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const ratingsOverTime = await this.aggregate([
    { $match: { ...match, createdAt: { $gte: thirtyDaysAgo } } },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          ratingType: '$ratingType'
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.date': 1 } }
  ]);

  // Popular patterns/styles
  const popularPatterns = await this.aggregate([
    { $match: { ...match, ratingType: 'like' } },
    { $unwind: '$designMetadata.patterns' },
    {
      $group: {
        _id: '$designMetadata.patterns',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } },
    { $limit: 10 }
  ]);

  return {
    topLiked,
    distribution: distribution.reduce((acc, d) => ({ ...acc, [d._id]: d.count }), {}),
    ratingsOverTime,
    popularPatterns
  };
};

const DesignRating = mongoose.model('DesignRating', designRatingSchema);

export default DesignRating;
