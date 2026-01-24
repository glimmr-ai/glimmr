import express from 'express';
import DesignRating from '../models/DesignRating.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = express.Router();

/**
 * POST /api/ratings
 * Submit a rating for a design
 * Auth is optional - allows anonymous ratings but records user if logged in
 */
router.post('/', optionalAuth, async (req, res) => {
  try {
    const {
      designId,
      designType,
      imageUrl,
      ratingType,
      starRating,
      feedback,
      designMetadata,
      generationContext
    } = req.body;

    // Validate required fields
    if (!designId || !designType || !imageUrl || !ratingType) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: designId, designType, imageUrl, ratingType'
      });
    }

    if (!['henna', 'nails'].includes(designType)) {
      return res.status(400).json({
        success: false,
        message: 'designType must be "henna" or "nails"'
      });
    }

    if (!['like', 'dislike'].includes(ratingType)) {
      return res.status(400).json({
        success: false,
        message: 'ratingType must be "like" or "dislike"'
      });
    }

    // Check if user already rated this specific image
    const existingRating = await DesignRating.findOne({
      designId,
      imageUrl,
      userId: req.userId || null
    });

    if (existingRating) {
      // Update existing rating
      existingRating.ratingType = ratingType;
      if (starRating) existingRating.starRating = starRating;
      if (feedback) existingRating.feedback = feedback;
      await existingRating.save();

      return res.json({
        success: true,
        message: 'Rating updated',
        data: {
          ratingId: existingRating._id,
          updated: true
        }
      });
    }

    // Create new rating
    const rating = new DesignRating({
      designId,
      designType,
      userId: req.userId || null,
      imageUrl,
      ratingType,
      starRating: starRating || null,
      feedback: feedback || null,
      designMetadata: designMetadata || {},
      generationContext: generationContext || {}
    });

    await rating.save();

    res.status(201).json({
      success: true,
      message: 'Rating submitted',
      data: {
        ratingId: rating._id,
        updated: false
      }
    });
  } catch (error) {
    console.error('Rating submission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating: ' + error.message
    });
  }
});

/**
 * DELETE /api/ratings/:designId
 * Remove a user's rating for a design
 */
router.delete('/:designId', optionalAuth, async (req, res) => {
  try {
    const { designId } = req.params;
    const { imageUrl } = req.query;

    const query = {
      designId,
      userId: req.userId || null
    };

    if (imageUrl) {
      query.imageUrl = imageUrl;
    }

    const result = await DesignRating.deleteOne(query);

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Rating not found'
      });
    }

    res.json({
      success: true,
      message: 'Rating removed'
    });
  } catch (error) {
    console.error('Rating deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove rating: ' + error.message
    });
  }
});

/**
 * GET /api/ratings/design/:designId
 * Get rating stats for a specific design
 */
router.get('/design/:designId', async (req, res) => {
  try {
    const { designId } = req.params;

    const stats = await DesignRating.getDesignStats(designId);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Rating stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get rating stats: ' + error.message
    });
  }
});

/**
 * GET /api/ratings/user/:designId
 * Get the current user's rating for a design
 */
router.get('/user/:designId', optionalAuth, async (req, res) => {
  try {
    const { designId } = req.params;
    const { imageUrl } = req.query;

    const query = {
      designId,
      userId: req.userId || null
    };

    if (imageUrl) {
      query.imageUrl = imageUrl;
    }

    const ratings = await DesignRating.find(query);

    res.json({
      success: true,
      data: {
        ratings: ratings.map(r => ({
          imageUrl: r.imageUrl,
          ratingType: r.ratingType,
          starRating: r.starRating,
          feedback: r.feedback
        }))
      }
    });
  } catch (error) {
    console.error('User rating fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user ratings: ' + error.message
    });
  }
});

/**
 * GET /api/ratings/stats/:designType
 * Get aggregate stats for a design type (admin/analytics)
 */
router.get('/stats/:designType', async (req, res) => {
  try {
    const { designType } = req.params;
    const { startDate, endDate, limit } = req.query;

    if (!['henna', 'nails'].includes(designType)) {
      return res.status(400).json({
        success: false,
        message: 'designType must be "henna" or "nails"'
      });
    }

    const stats = await DesignRating.getAggregateStats(designType, {
      startDate,
      endDate,
      limit: limit ? parseInt(limit) : 10
    });

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Aggregate stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get aggregate stats: ' + error.message
    });
  }
});

/**
 * GET /api/ratings/popular/:designType
 * Get most popular designs by likes
 */
router.get('/popular/:designType', async (req, res) => {
  try {
    const { designType } = req.params;
    const { limit = 10 } = req.query;

    if (!['henna', 'nails'].includes(designType)) {
      return res.status(400).json({
        success: false,
        message: 'designType must be "henna" or "nails"'
      });
    }

    const popular = await DesignRating.aggregate([
      { $match: { designType, ratingType: 'like' } },
      {
        $group: {
          _id: '$designId',
          likes: { $sum: 1 },
          title: { $first: '$designMetadata.title' },
          imageUrl: { $first: '$imageUrl' },
          culturalOrigin: { $first: '$designMetadata.culturalOrigin' },
          complexity: { $first: '$designMetadata.complexity' },
          bodyPart: { $first: '$designMetadata.bodyPart' }
        }
      },
      { $sort: { likes: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.json({
      success: true,
      data: popular
    });
  } catch (error) {
    console.error('Popular designs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get popular designs: ' + error.message
    });
  }
});

export default router;
