import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import UsageLog from '../models/UsageLog.js';
import StyleSession from '../models/StyleSession.js';
import SystemSettings from '../models/SystemSettings.js';

const router = express.Router();

// Admin auth middleware
const authenticateAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user and check admin role
    const user = await User.findById(decoded.id);
    
    if (!user || user.isPendingDeletion()) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    req.userId = decoded.id;
    req.user = user;
    next();
  } catch (error) {
    console.error('Admin auth error:', error);
    res.status(401).json({
      success: false,
      message: 'Authentication failed: ' + error.message
    });
  }
};

// GET /api/admin/usage - Get usage statistics
router.get('/usage', authenticateAdmin, async (req, res) => {
  try {
    const { startDate, endDate, period = '30d' } = req.query;

    // Calculate date range
    let start = startDate ? new Date(startDate) : null;
    let end = endDate ? new Date(endDate) : new Date();

    if (!start) {
      const periodMap = {
        '7d': 7,
        '30d': 30,
        '90d': 90,
        '1y': 365
      };
      const days = periodMap[period] || 30;
      start = new Date();
      start.setDate(start.getDate() - days);
    }

    console.log('📊 Fetching usage stats from', start, 'to', end);

    // Get comprehensive stats
    const stats = await UsageLog.getStats(start, end);

    // Get total users
    const totalUsers = await User.countDocuments();
    const activeUsers = await UsageLog.distinct('userId', {
      createdAt: { $gte: start, $lte: end }
    });

    // Get total sessions
    const totalSessions = await StyleSession.countDocuments({
      createdAt: { $gte: start, $lte: end }
    });

    // Recent activity
    const recentActivity = await UsageLog.find()
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('userId', 'profile.name email')
      .lean();

    res.json({
      success: true,
      data: {
        overview: {
          ...stats.overall,
          totalUsers,
          activeUsers: activeUsers.length,
          totalSessions,
          avgCostPerAnalysis: stats.overall.totalRequests > 0 
            ? (stats.overall.totalCost / stats.overall.totalRequests).toFixed(4)
            : 0,
          successRate: stats.overall.totalRequests > 0
            ? ((stats.overall.successCount / stats.overall.totalRequests) * 100).toFixed(1)
            : 0
        },
        byProvider: stats.byProvider,
        dailyStats: stats.dailyStats,
        topUsers: stats.topUsers.map(u => ({
          userId: u._id,
          name: u.user?.profile?.name || u.user?.email?.split('@')[0] || 'Unknown',
          email: u.user?.email || 'Unknown',
          requestCount: u.requestCount,
          totalCost: u.totalCost.toFixed(4)
        })),
        recentActivity: recentActivity.map(log => ({
          id: log._id,
          user: log.userId ? {
            name: log.userId.profile?.name || log.userId.email?.split('@')[0] || 'Unknown User',
            email: log.userId.email
          } : null,
          action: log.action,
          provider: log.provider,
          cost: log.estimatedCost.toFixed(4),
          success: log.success,
          timestamp: log.createdAt
        })),
        dateRange: {
          start,
          end,
          period
        }
      }
    });
  } catch (error) {
    console.error('Admin usage error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get usage stats: ' + error.message
    });
  }
});

// GET /api/admin/users - Get user list with stats
router.get('/users', authenticateAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, sort = '-createdAt' } = req.query;

    const users = await User.find()
      .select('-password')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    const total = await User.countDocuments();

    // Enhance with usage data
    const userIds = users.map(u => u._id);
    const usageStats = await UsageLog.aggregate([
      { $match: { userId: { $in: userIds } } },
      {
        $group: {
          _id: '$userId',
          totalRequests: { $sum: 1 },
          totalCost: { $sum: '$estimatedCost' },
          lastActivity: { $max: '$createdAt' }
        }
      }
    ]);

    const usageMap = {};
    usageStats.forEach(stat => {
      usageMap[stat._id.toString()] = stat;
    });

    const enrichedUsers = users.map(user => ({
      ...user,
      usage: usageMap[user._id.toString()] || {
        totalRequests: 0,
        totalCost: 0,
        lastActivity: null
      }
    }));

    res.json({
      success: true,
      data: {
        users: enrichedUsers,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users: ' + error.message
    });
  }
});

// GET /api/admin/costs - Get cost breakdown
router.get('/costs', authenticateAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const match = {};
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = new Date(startDate);
      if (endDate) match.createdAt.$lte = new Date(endDate);
    }

    // Get costs by provider over time
    const costTimeline = await UsageLog.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            provider: '$provider'
          },
          cost: { $sum: '$estimatedCost' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    // Total cost per provider
    const totalByProvider = await UsageLog.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$provider',
          totalCost: { $sum: '$estimatedCost' },
          totalRequests: { $sum: 1 },
          avgCostPerRequest: { $avg: '$estimatedCost' }
        }
      },
      { $sort: { totalCost: -1 } }
    ]);

    // Projected costs (next 30 days based on current trends)
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);
    
    const recentCosts = await UsageLog.aggregate([
      { $match: { createdAt: { $gte: last30Days } } },
      {
        $group: {
          _id: null,
          totalCost: { $sum: '$estimatedCost' },
          totalRequests: { $sum: 1 }
        }
      }
    ]);

    const projectedMonthlyCost = recentCosts.length > 0 
      ? recentCosts[0].totalCost 
      : 0;
    const projectedYearlyCost = projectedMonthlyCost * 12;

    res.json({
      success: true,
      data: {
        costTimeline,
        totalByProvider,
        projections: {
          monthly: projectedMonthlyCost.toFixed(2),
          yearly: projectedYearlyCost.toFixed(2),
          avgPerRequest: recentCosts.length > 0 
            ? (recentCosts[0].totalCost / recentCosts[0].totalRequests).toFixed(4)
            : 0
        }
      }
    });
  } catch (error) {
    console.error('Admin costs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cost data: ' + error.message
    });
  }
});

// GET /api/admin/providers - Get AI provider configurations
router.get('/providers', authenticateAdmin, async (req, res) => {
  try {
    const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
    
    // Initialize defaults if none exist
    const count = await AIProviderConfig.countDocuments();
    if (count === 0) {
      await AIProviderConfig.initializeDefaults();
    }
    
    const providers = await AIProviderConfig.find()
      .sort({ priority: -1, costPerRequest: 1 });

    res.json({
      success: true,
      data: { providers }
    });
  } catch (error) {
    console.error('Get providers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get providers: ' + error.message
    });
  }
});

// GET /api/admin/providers/pricing - Get current pricing from provider websites
router.get('/providers/pricing', authenticateAdmin, async (req, res) => {
  try {
    const { getAllProviderPricing } = await import('../services/pricingScraper.js');
    
    console.log('📊 Fetching current pricing from providers...');
    const pricing = await getAllProviderPricing();
    
    res.json({
      success: true,
      data: { pricing },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get pricing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pricing: ' + error.message
    });
  }
});

// PUT /api/admin/providers/:provider - Update provider configuration
router.put('/providers/:provider', authenticateAdmin, async (req, res) => {
  try {
    const { provider } = req.params;
    const { enabled, priority, costPerRequest, notes, models } = req.body;
    
    const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
    
    const updateData = {};
    if (typeof enabled === 'boolean') updateData.enabled = enabled;
    if (typeof priority === 'number') updateData.priority = priority;
    if (typeof costPerRequest === 'number') updateData.costPerRequest = costPerRequest;
    if (notes !== undefined) updateData.notes = notes;
    if (models) updateData.models = models;
    updateData.updatedAt = new Date();

    const config = await AIProviderConfig.findOneAndUpdate(
      { provider },
      { $set: updateData },
      { new: true }
    );

    if (!config) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found'
      });
    }

    res.json({
      success: true,
      data: { provider: config },
      message: `${config.displayName} updated successfully`
    });
  } catch (error) {
    console.error('Update provider error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update provider: ' + error.message
    });
  }
});

// POST /api/admin/providers/reset - Reset provider stats
router.post('/providers/reset', authenticateAdmin, async (req, res) => {
  try {
    const AIProviderConfig = (await import('../models/AIProviderConfig.js')).default;
    
    await AIProviderConfig.updateMany(
      {},
      {
        $set: {
          'stats.totalRequests': 0,
          'stats.successfulRequests': 0,
          'stats.failedRequests': 0,
          'stats.totalCost': 0,
          'stats.avgResponseTime': 0
        }
      }
    );

    res.json({
      success: true,
      message: 'Provider stats reset successfully'
    });
  } catch (error) {
    console.error('Reset stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset stats: ' + error.message
    });
  }
});

// POST /api/admin/set-role - Update user role
router.post('/set-role', authenticateAdmin, async (req, res) => {
  try {
    const { userId, role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be "user" or "admin"'
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { role },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('Set role error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update role: ' + error.message
    });
  }
});

// GET /api/admin/settings - Get all system settings
router.get('/settings', authenticateAdmin, async (req, res) => {
  try {
    const { category } = req.query;
    
    // Initialize defaults if none exist
    const count = await SystemSettings.countDocuments();
    if (count === 0) {
      await SystemSettings.initializeDefaults();
    }
    
    const query = category ? { category } : {};
    const settings = await SystemSettings.find(query)
      .sort({ category: 1, key: 1 })
      .populate('updatedBy', 'profile.name email')
      .lean();

    res.json({
      success: true,
      data: { settings }
    });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get settings: ' + error.message
    });
  }
});

// PUT /api/admin/settings/:key - Update a system setting
router.put('/settings/:key', authenticateAdmin, async (req, res) => {
  try {
    const { key } = req.params;
    const { value, description } = req.body;

    if (value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Value is required'
      });
    }

    const setting = await SystemSettings.setSetting(
      key,
      value,
      req.userId,
      description
    );

    res.json({
      success: true,
      data: { setting },
      message: `Setting "${key}" updated successfully`
    });
  } catch (error) {
    console.error('Update setting error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update setting: ' + error.message
    });
  }
});

// POST /api/admin/settings - Create a new system setting
router.post('/settings', authenticateAdmin, async (req, res) => {
  try {
    const { key, value, description, category } = req.body;

    if (!key || value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Key and value are required'
      });
    }

    const exists = await SystemSettings.findOne({ key });
    if (exists) {
      return res.status(400).json({
        success: false,
        message: 'Setting already exists. Use PUT to update.'
      });
    }

    const setting = await SystemSettings.create({
      key,
      value,
      description,
      category: category || 'general',
      updatedBy: req.userId
    });

    res.json({
      success: true,
      data: { setting },
      message: `Setting "${key}" created successfully`
    });
  } catch (error) {
    console.error('Create setting error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create setting: ' + error.message
    });
  }
});

// PUT /api/admin/users/:userId/rate-limit - Set user-specific rate limit override
router.put('/users/:userId/rate-limit', authenticateAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { dailyLimit, notes } = req.body;

    if (dailyLimit === undefined) {
      return res.status(400).json({
        success: false,
        message: 'dailyLimit is required'
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          'rateLimitOverride.enabled': true,
          'rateLimitOverride.dailyLimit': dailyLimit,
          'rateLimitOverride.notes': notes || ''
        }
      },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user },
      message: `Rate limit override set for ${user.email}: ${dailyLimit === -1 ? 'unlimited' : dailyLimit + ' per day'}`
    });
  } catch (error) {
    console.error('Set rate limit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to set rate limit: ' + error.message
    });
  }
});

// DELETE /api/admin/users/:userId/rate-limit - Remove user rate limit override
router.delete('/users/:userId/rate-limit', authenticateAdmin, async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          'rateLimitOverride.enabled': false,
          'rateLimitOverride.dailyLimit': null,
          'rateLimitOverride.notes': ''
        }
      },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user },
      message: `Rate limit override removed for ${user.email}`
    });
  } catch (error) {
    console.error('Remove rate limit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove rate limit: ' + error.message
    });
  }
});

// PUT /api/admin/users/:userId/subscription - Update user subscription tier
router.put('/users/:userId/subscription', authenticateAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { tier } = req.body;

    if (!['free', 'premium', 'pro'].includes(tier)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid tier. Must be: free, premium, or pro'
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          'subscription.tier': tier,
          'subscription.status': 'active'
        }
      },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user },
      message: `Subscription updated for ${user.email}: ${tier}`
    });
  } catch (error) {
    console.error('Update subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update subscription: ' + error.message
    });
  }
});

export default router;
