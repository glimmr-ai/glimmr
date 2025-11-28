import { getRedisClient } from '../config/redis.js';

const CACHE_TTL = 30 * 24 * 60 * 60; // 30 days in seconds
const CACHE_PREFIX = 'analysis:';

/**
 * Get cached analysis result
 */
export async function getCachedAnalysis(cacheKey) {
  try {
    const redis = getRedisClient();
    if (!redis) return null;

    const cached = await redis.get(`${CACHE_PREFIX}${cacheKey}`);
    if (cached) {
      console.log('✅ Cache hit for key:', cacheKey.substring(0, 16) + '...');
      return JSON.parse(cached);
    }
    
    console.log('❌ Cache miss for key:', cacheKey.substring(0, 16) + '...');
    return null;
  } catch (error) {
    console.error('Cache get error:', error);
    return null;
  }
}

/**
 * Store analysis result in cache
 */
export async function setCachedAnalysis(cacheKey, analysis) {
  try {
    const redis = getRedisClient();
    if (!redis) return false;

    await redis.setEx(
      `${CACHE_PREFIX}${cacheKey}`,
      CACHE_TTL,
      JSON.stringify(analysis)
    );
    
    console.log('💾 Cached analysis for key:', cacheKey.substring(0, 16) + '...');
    return true;
  } catch (error) {
    console.error('Cache set error:', error);
    return false;
  }
}

/**
 * Check and update user rate limit
 * Returns { allowed: boolean, remaining: number, resetAt: Date }
 */
export async function checkRateLimit(userId, limit = 3, windowSeconds = 86400) {
  try {
    const redis = getRedisClient();
    if (!redis) {
      // If Redis unavailable, allow request
      return { allowed: true, remaining: limit - 1, resetAt: null };
    }

    const key = `ratelimit:${userId}`;
    const now = Date.now();
    
    // Get current count
    const current = await redis.get(key);
    const count = current ? parseInt(current) : 0;
    
    if (count >= limit) {
      const ttl = await redis.ttl(key);
      const resetAt = new Date(now + ttl * 1000);
      console.log('🚫 Rate limit exceeded for user:', userId);
      return { 
        allowed: false, 
        remaining: 0, 
        resetAt,
        limit,
        window: windowSeconds
      };
    }
    
    // Increment counter
    if (count === 0) {
      // First request in window, set with expiry
      await redis.setEx(key, windowSeconds, '1');
    } else {
      await redis.incr(key);
    }
    
    const ttl = await redis.ttl(key);
    const resetAt = new Date(now + ttl * 1000);
    const remaining = limit - count - 1;
    
    console.log(`✅ Rate limit check passed: ${remaining}/${limit} remaining`);
    return { 
      allowed: true, 
      remaining, 
      resetAt,
      limit,
      window: windowSeconds
    };
  } catch (error) {
    console.error('Rate limit check error:', error);
    // On error, allow request
    return { allowed: true, remaining: limit - 1, resetAt: null };
  }
}

/**
 * Get cache statistics
 */
export async function getCacheStats() {
  try {
    const redis = getRedisClient();
    if (!redis) return null;

    const keys = await redis.keys(`${CACHE_PREFIX}*`);
    const info = await redis.info('stats');
    
    return {
      cachedAnalyses: keys.length,
      redisInfo: info
    };
  } catch (error) {
    console.error('Cache stats error:', error);
    return null;
  }
}

/**
 * Clear all cached analyses
 */
export async function clearAnalysisCache() {
  try {
    const redis = getRedisClient();
    if (!redis) return 0;

    const keys = await redis.keys(`${CACHE_PREFIX}*`);
    if (keys.length === 0) return 0;

    const result = await redis.del(...keys);
    console.log(`🗑️  Cleared ${result} cached analyses`);
    return result;
  } catch (error) {
    console.error('Cache clear error:', error);
    return 0;
  }
}
