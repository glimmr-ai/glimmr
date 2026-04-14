// import mongoose from 'mongoose';
// import bcrypt from 'bcryptjs';

// const UserSchema = new mongoose.Schema({
//   email: {
//     type: String,
//     required: true,
//     unique: true,
//     lowercase: true,
//     trim: true
//   },
//   password: {
//     type: String,
//     required: true,
//     minlength: 6
//   },
//   profile: {
//     name: {
//       type: String,
//       required: true,
//       trim: true
//     },
//     avatar: String,
//     skinTone: {
//       type: String,
//       enum: ['warm', 'cool', 'neutral', 'unknown'],
//       default: 'unknown'
//     },
//     preferences: {
//       styleAesthetic: [{
//         type: String,
//         enum: ['boho', 'minimalist', 'glam', 'traditional', 'modern', 'vintage', 'edgy', 'romantic']
//       }],
//       budgetRange: {
//         type: String,
//         enum: ['low', 'medium', 'high'],
//         default: 'medium'
//       },
//       culturalBackground: String,
//       favoriteColors: [String],
//       avoidColors: [String],
//       occasions: [{
//         type: String,
//         enum: ['work', 'casual', 'date', 'party', 'wedding', 'festival', 'travel']
//       }]
//     }
//   },
//   subscription: {
//     plan: {
//       type: String,
//       enum: ['free', 'premium', 'professional'],
//       default: 'free'
//     },
//     status: {
//       type: String,
//       enum: ['active', 'cancelled', 'expired'],
//       default: 'active'
//     },
//     expiresAt: Date
//   },
//   usage: {
//     analysesThisMonth: {
//       type: Number,
//       default: 0
//     },
//     lastResetDate: {
//       type: Date,
//       default: Date.now
//     }
//   }
// }, {
//   timestamps: true
// });

// // Hash password before saving
// UserSchema.pre('save', async function(next) {
//   if (!this.isModified('password')) return next();
  
//   const salt = await bcrypt.genSalt(10);
//   this.password = await bcrypt.hash(this.password, salt);
//   next();
// });

// // Compare password method
// UserSchema.methods.comparePassword = async function(password) {
//   return await bcrypt.compare(password, this.password);
// };

// export default mongoose.model('User', UserSchema);

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false // Don't include password by default in queries
  },
  profile: {
    name: {
      type: String,
      trim: true
    },
    avatar: String,
    preferences: {
      favoriteColors: [String],
      stylePreferences: [String],
      priceRange: {
        type: String,
        enum: ['budget', 'mid', 'luxury'],
        default: 'mid'
      }
      ,
      ethnicInterest: {
        type: Boolean,
        default: false
      },
      ethnicRegion: String,
      preferredRetailers: [String],
      occasions: [String],
      // Clothing culture preference — drives outfit prompt + shopping links.
      // Users select on the analyze page; absence = default to western.
      clothingPreference: [{
        type: String,
        enum: ['western', 'indian', 'fusion', 'korean', 'modest', 'streetwear', 'african', 'other']
      }],
      // Hairdo preferences for the hairdo suggestions feature.
      hairPreference: {
        styles: [{
          type: String,
          enum: ['open', 'waves', 'curls', 'ponytail', 'bun', 'braid', 'half-up', 'updo']
        }],
        effort: {
          type: String,
          enum: ['quick', 'moderate', 'elaborate'],
          default: 'quick'
        },
        heatTools: {
          type: Boolean,
          default: false
        },
        accessories: [{
          type: String,
          enum: ['none', 'clips', 'pins', 'headband', 'flowers', 'gajra', 'maang-tikka', 'ribbons', 'scrunchies']
        }]
      }
    }
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  subscription: {
    tier: {
      type: String,
      enum: ['free', 'premium', 'pro'],
      default: 'free'
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired'],
      default: 'active'
    },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    currentPeriodEnd: Date
  },
  rateLimitOverride: {
    enabled: {
      type: Boolean,
      default: false
    },
    dailyLimit: Number, // If set, overrides global default
    notes: String // Admin notes about why override was applied
  },
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  stats: {
    totalSessions: {
      type: Number,
      default: 0
    },
    totalPhotos: {
      type: Number,
      default: 0
    },
    lastAnalysis: Date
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

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Only hash if password is modified
  if (!this.isModified('password')) {
    return next();
  }
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Update the updatedAt timestamp
userSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

// Remove password from JSON output
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  return user;
};

const User = mongoose.model('User', userSchema);

export default User;