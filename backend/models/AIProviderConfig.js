import mongoose from 'mongoose';

const AIProviderConfigSchema = new mongoose.Schema({
  provider: {
    type: String,
    required: true,
    unique: true,
    enum: ['gemini', 'perplexity', 'openai', 'anthropic']
  },
  enabled: {
    type: Boolean,
    default: true
  },
  priority: {
    type: Number,
    required: true,
    default: 0
  },
  displayName: {
    type: String,
    required: true
  },
  costPerRequest: {
    type: Number,
    required: true,
    default: 0
  },
  isFree: {
    type: Boolean,
    default: false
  },
  models: [{
    name: String,
    description: String
  }],
  rateLimit: {
    requestsPerMinute: Number,
    requestsPerDay: Number
  },
  config: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  stats: {
    totalRequests: {
      type: Number,
      default: 0
    },
    successfulRequests: {
      type: Number,
      default: 0
    },
    failedRequests: {
      type: Number,
      default: 0
    },
    totalCost: {
      type: Number,
      default: 0
    },
    lastUsed: Date,
    avgResponseTime: {
      type: Number,
      default: 0
    }
  },
  notes: String,
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for efficient queries
AIProviderConfigSchema.index({ enabled: 1, priority: -1 });
// Note: provider field already has unique:true which creates an index

// Static method to get active providers in priority order
AIProviderConfigSchema.statics.getActiveProviders = async function() {
  // Only return providers that are explicitly enabled
  return await this.find({ enabled: true })
    .sort({ priority: -1, costPerRequest: 1 })
    .lean();
};

// Static method to initialize default providers
AIProviderConfigSchema.statics.initializeDefaults = async function() {
  const defaults = [
    {
      provider: 'gemini',
      enabled: true,
      priority: 100, // Highest priority (free tier)
      displayName: 'Google Gemini',
      costPerRequest: 0,
      isFree: true,
      models: [
        { name: 'gemini-2.0-flash-exp', description: 'Latest experimental flash model' },
        { name: 'gemini-1.5-flash', description: 'Fast, efficient vision model' },
        { name: 'gemini-1.5-pro', description: 'Advanced reasoning model' }
      ],
      rateLimit: {
        requestsPerMinute: 15,
        requestsPerDay: 1500
      },
      notes: 'Free tier with generous limits'
    },
    {
      provider: 'perplexity',
      enabled: false, // Disabled by default - requires subscription
      priority: 90,
      displayName: 'Perplexity Pro',
      costPerRequest: 0.005,
      isFree: false,
      models: [
        { name: 'sonar-pro', description: 'Premium vision-capable model' },
        { name: 'sonar', description: 'Standard model' },
        { name: 'sonar-reasoning', description: 'Enhanced reasoning' }
      ],
      notes: 'Perplexity Pro subscription - cost effective'
    },
    {
      provider: 'openai',
      enabled: false, // Disabled by default - requires API key and credits
      priority: 80,
      displayName: 'OpenAI GPT-4',
      costPerRequest: 0.015,
      isFree: false,
      models: [
        { name: 'gpt-4o', description: 'Latest optimized model' },
        { name: 'gpt-4-vision-preview', description: 'Vision preview' },
        { name: 'gpt-4-turbo', description: 'Turbo variant' }
      ],
      notes: 'High quality, higher cost'
    },
    {
      provider: 'anthropic',
      enabled: false, // Disabled by default (no credits)
      priority: 70,
      displayName: 'Anthropic Claude',
      costPerRequest: 0.020,
      isFree: false,
      models: [
        { name: 'claude-sonnet-4-20250514', description: 'Latest Sonnet model' }
      ],
      notes: 'Premium quality, requires credits'
    }
  ];

  for (const config of defaults) {
    await this.findOneAndUpdate(
      { provider: config.provider },
      { $setOnInsert: config },
      { upsert: true, new: true }
    );
  }

  console.log('✅ AI Provider configurations initialized');
};

// Method to record usage
AIProviderConfigSchema.methods.recordUsage = async function(success, responseTime, cost) {
  this.stats.totalRequests += 1;
  if (success) {
    this.stats.successfulRequests += 1;
  } else {
    this.stats.failedRequests += 1;
  }
  this.stats.totalCost += cost || this.costPerRequest;
  this.stats.lastUsed = new Date();
  
  // Update average response time
  if (responseTime) {
    const totalResponseTime = this.stats.avgResponseTime * (this.stats.totalRequests - 1);
    this.stats.avgResponseTime = (totalResponseTime + responseTime) / this.stats.totalRequests;
  }
  
  await this.save();
};

const AIProviderConfig = mongoose.model('AIProviderConfig', AIProviderConfigSchema);

export default AIProviderConfig;
