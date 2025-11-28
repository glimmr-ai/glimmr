import mongoose from 'mongoose';

const systemSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  value: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  description: String,
  category: {
    type: String,
    enum: ['rate-limiting', 'features', 'pricing', 'ai', 'general'],
    default: 'general'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Auto-update timestamp
systemSettingsSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Helper method to get setting
systemSettingsSchema.statics.getSetting = async function(key, defaultValue = null) {
  const setting = await this.findOne({ key });
  return setting ? setting.value : defaultValue;
};

// Helper method to set setting
systemSettingsSchema.statics.setSetting = async function(key, value, userId = null, description = null) {
  const update = { value, updatedBy: userId, updatedAt: Date.now() };
  if (description) update.description = description;
  
  return await this.findOneAndUpdate(
    { key },
    update,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

// Initialize default settings
systemSettingsSchema.statics.initializeDefaults = async function() {
  const defaults = [
    {
      key: 'rate_limit_free_daily',
      value: 3,
      description: 'Daily analysis limit for free tier users',
      category: 'rate-limiting'
    },
    {
      key: 'rate_limit_premium_daily',
      value: 100,
      description: 'Daily analysis limit for premium users',
      category: 'rate-limiting'
    },
    {
      key: 'rate_limit_pro_daily',
      value: -1,
      description: 'Daily analysis limit for pro users (-1 = unlimited)',
      category: 'rate-limiting'
    },
    {
      key: 'rate_limit_window_seconds',
      value: 86400,
      description: 'Rate limit window in seconds (86400 = 24 hours)',
      category: 'rate-limiting'
    },
    {
      key: 'max_file_size_mb',
      value: 10,
      description: 'Maximum upload file size in megabytes',
      category: 'features'
    },
    {
      key: 'cache_ttl_seconds',
      value: 2592000,
      description: 'Cache TTL in seconds (2592000 = 30 days)',
      category: 'features'
    }
  ];

  for (const setting of defaults) {
    const exists = await this.findOne({ key: setting.key });
    if (!exists) {
      await this.create(setting);
    }
  }
};

const SystemSettings = mongoose.model('SystemSettings', systemSettingsSchema);

export default SystemSettings;
