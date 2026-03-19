import mongoose from 'mongoose';

const artistSubmissionSchema = new mongoose.Schema({
  // Basic Info
  name: {
    type: String,
    required: true,
    trim: true
  },
  instagramHandle: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  instagramUrl: {
    type: String,
    required: true
  },

  // Location
  location: {
    type: String,
    trim: true
  },

  // Artist Type
  artistType: {
    type: String,
    enum: ['nail_artist', 'henna_artist'],
    required: true
  },

  // Details
  specialties: [{
    type: String,
    trim: true
  }],
  bio: {
    type: String,
    trim: true
  },
  portfolioImages: [{
    type: String
  }],

  // Service Options
  availableForHomeService: {
    type: Boolean,
    default: false
  },
  availableForMobileService: {
    type: Boolean,
    default: false
  },

  // Submission Info
  submitterEmail: {
    type: String,
    trim: true,
    lowercase: true
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },

  // Approval Status
  approved: {
    type: Boolean,
    default: false
  },
  approvedAt: {
    type: Date
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectedAt: {
    type: Date
  },
  rejectionReason: {
    type: String
  },

  // Metadata
  notes: {
    type: String
  },
  featured: {
    type: Boolean,
    default: false
  },
  verified: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
artistSubmissionSchema.index({ instagramHandle: 1, artistType: 1 });
artistSubmissionSchema.index({ approved: 1 });
artistSubmissionSchema.index({ artistType: 1, approved: 1 });
artistSubmissionSchema.index({ submittedAt: -1 });

const ArtistSubmission = mongoose.model('ArtistSubmission', artistSubmissionSchema);

export default ArtistSubmission;
