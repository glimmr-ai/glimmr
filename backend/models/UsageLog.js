import mongoose from 'mongoose';

const UsageLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sessionId: {
    type: String, // Can be ObjectId string OR random hex string (for nail/henna features)
    index: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'analysis',
      'recommendation',
      'api_call',
      'vision_analysis',
      'outfit_recommendations',
      'product_recommendations',
      'nail_design_generation',
      'nail_design_regeneration',
      'nail_salon_search',
      'nail_product_recommendations'
    ]
  },
  provider: {
    type: String,
    enum: [
      'Google Gemini',
      'Perplexity Pro',
      'OpenAI',
      'Claude',
      'Fallback',
      'DALL-E 3',
      'DALL-E 3 / Stable Diffusion',
      'Vertex AI Imagen 3',
      'Stable Diffusion',
      'Google Places API',
      'Internal'
    ]
  },
  estimatedCost: {
    type: Number,
    default: 0
  },
  photosCount: {
    type: Number,
    default: 0
  },
  tokensUsed: {
    type: Number,
    default: 0
  },
  responseTime: {
    type: Number, // milliseconds
    default: 0
  },
  success: {
    type: Boolean,
    default: true
  },
  errorMessage: String,
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
UsageLogSchema.index({ userId: 1, createdAt: -1 });
UsageLogSchema.index({ action: 1, createdAt: -1 });
UsageLogSchema.index({ provider: 1, createdAt: -1 });
UsageLogSchema.index({ createdAt: -1 });

// Static method to get usage statistics
UsageLogSchema.statics.getStats = async function(startDate, endDate) {
  const match = {};
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const stats = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalRequests: { $sum: 1 },
        totalCost: { $sum: '$estimatedCost' },
        totalPhotos: { $sum: '$photosCount' },
        avgResponseTime: { $avg: '$responseTime' },
        successCount: {
          $sum: { $cond: ['$success', 1, 0] }
        },
        failureCount: {
          $sum: { $cond: ['$success', 0, 1] }
        }
      }
    }
  ]);

  // Get provider breakdown
  const byProvider = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$provider',
        count: { $sum: 1 },
        totalCost: { $sum: '$estimatedCost' },
        avgResponseTime: { $avg: '$responseTime' }
      }
    },
    { $sort: { count: -1 } }
  ]);

  // Get daily breakdown
  const dailyStats = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
        },
        requests: { $sum: 1 },
        cost: { $sum: '$estimatedCost' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // Get top users
  const topUsers = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$userId',
        requestCount: { $sum: 1 },
        totalCost: { $sum: '$estimatedCost' }
      }
    },
    { $sort: { requestCount: -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }
    },
    { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } }
  ]);

  return {
    overall: stats[0] || {
      totalRequests: 0,
      totalCost: 0,
      totalPhotos: 0,
      avgResponseTime: 0,
      successCount: 0,
      failureCount: 0
    },
    byProvider,
    dailyStats,
    topUsers
  };
};

const UsageLog = mongoose.model('UsageLog', UsageLogSchema);

export default UsageLog;
