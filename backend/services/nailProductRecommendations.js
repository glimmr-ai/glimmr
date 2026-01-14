// Nail product recommendations service
import dotenv from 'dotenv';

dotenv.config();

/**
 * Generate AI-powered nail product recommendations
 */
async function generateProductRecommendations(nailAnalysis, designOption) {
  const { colorPalette, techniques, difficultyLevel } = designOption;
  const { extractedContext } = nailAnalysis;

  const products = [];

  // Base Coat (always recommended)
  products.push({
    name: 'Long-Lasting Base Coat',
    brand: 'OPI',
    category: 'base_coat',
    colorMatch: null,
    hexCode: null,
    price: { amount: 10.50, currency: 'USD' },
    purchaseUrl: null,
    amazonLinks: [{
      asin: 'B00178GW4A',
      url: 'https://www.amazon.com/dp/B00178GW4A',
      price: 10.50
    }],
    priority: 1,
    beginnerFriendly: true,
    imageUrl: null
  });

  // Polish recommendations based on color palette
  colorPalette.slice(0, 3).forEach((hex, index) => {
    products.push({
      name: `Nail Polish - Color ${index + 1}`,
      brand: 'OPI',
      category: 'polish',
      colorMatch: hex,
      hexCode: hex,
      price: { amount: 10.95, currency: 'USD' },
      purchaseUrl: null,
      amazonLinks: [],
      priority: index + 2,
      beginnerFriendly: true,
      imageUrl: null
    });
  });

  // Top Coat (always recommended)
  const topCoatType = techniques.includes('gel polish') ? 'Gel Top Coat' : 'High-Shine Top Coat';
  products.push({
    name: topCoatType,
    brand: 'Seche Vite',
    category: 'top_coat',
    colorMatch: null,
    hexCode: null,
    price: { amount: 9.99, currency: 'USD' },
    purchaseUrl: null,
    amazonLinks: [{
      asin: 'B00150LT40',
      url: 'https://www.amazon.com/dp/B00150LT40',
      price: 9.99
    }],
    priority: 5,
    beginnerFriendly: true,
    imageUrl: null
  });

  // Tools based on techniques
  if (techniques.includes('nail art') || techniques.includes('hand-painted art')) {
    products.push({
      name: 'Nail Art Brush Set',
      brand: 'Makartt',
      category: 'tools',
      colorMatch: null,
      hexCode: null,
      price: { amount: 12.99, currency: 'USD' },
      purchaseUrl: null,
      amazonLinks: [{
        asin: 'B07D3K9FRK',
        url: 'https://www.amazon.com/dp/B07D3K9FRK',
        price: 12.99
      }],
      priority: 6,
      beginnerFriendly: difficultyLevel === 'beginner',
      imageUrl: null
    });
  }

  if (techniques.includes('rhinestone') || techniques.includes('3D embellishments')) {
    products.push({
      name: 'Nail Rhinestone Kit',
      brand: 'Aobbiy',
      category: 'tools',
      colorMatch: null,
      hexCode: null,
      price: { amount: 8.99, currency: 'USD' },
      purchaseUrl: null,
      amazonLinks: [{
        asin: 'B07GCTG7DG',
        url: 'https://www.amazon.com/dp/B07GCTG7DG',
        price: 8.99
      }],
      priority: 7,
      beginnerFriendly: true,
      imageUrl: null
    });
  }

  if (techniques.includes('striping tape') || techniques.includes('gold foil')) {
    products.push({
      name: 'Nail Foil Transfer Kit',
      brand: 'MEILINDS',
      category: 'tools',
      colorMatch: null,
      hexCode: null,
      price: { amount: 7.99, currency: 'USD' },
      purchaseUrl: null,
      amazonLinks: [{
        asin: 'B07R1ZWBKN',
        url: 'https://www.amazon.com/dp/B07R1ZWBKN',
        price: 7.99
      }],
      priority: 8,
      beginnerFriendly: true,
      imageUrl: null
    });
  }

  // Beginner-friendly kit if difficulty is beginner
  if (difficultyLevel === 'beginner') {
    products.push({
      name: 'Complete Nail Art Starter Kit',
      brand: 'Beetles',
      category: 'kit',
      colorMatch: null,
      hexCode: null,
      price: { amount: 29.99, currency: 'USD' },
      purchaseUrl: null,
      amazonLinks: [{
        asin: 'B07MDHF5M9',
        url: 'https://www.amazon.com/dp/B07MDHF5M9',
        price: 29.99
      }],
      priority: 0, // Highest priority for beginners
      beginnerFriendly: true,
      imageUrl: null
    });
  }

  // Nail health products
  products.push({
    name: 'Cuticle Oil Treatment',
    brand: 'CND',
    category: 'nail_health',
    colorMatch: null,
    hexCode: null,
    price: { amount: 8.50, currency: 'USD' },
    purchaseUrl: null,
    amazonLinks: [{
      asin: 'B002S0V5HU',
      url: 'https://www.amazon.com/dp/B002S0V5HU',
      price: 8.50
    }],
    priority: 9,
    beginnerFriendly: true,
    imageUrl: null
  });

  // Sort by priority
  products.sort((a, b) => a.priority - b.priority);

  return products;
}

/**
 * Main function: Get nail product recommendations
 */
export async function getNailProductRecommendations({
  nailAnalysis,
  designOption,
  userId = null,
  sessionId = null
}) {
  const startTime = Date.now();

  try {
    console.log('\n🛍️  Generating Nail Product Recommendations...');

    const products = await generateProductRecommendations(nailAnalysis, designOption);
    const responseTime = Date.now() - startTime;

    console.log(`   Products: ${products.length}`);
    console.log(`   Time: ${responseTime}ms\n`);

    // Log usage
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_product_recommendations',
          provider: 'Internal',
          estimatedCost: 0,
          responseTime,
          success: true,
          metadata: {
            productsCount: products.length
          }
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    return products;

  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error('\n❌ Product Recommendations Error:', error.message);

    // Log error
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_product_recommendations',
          provider: 'Internal',
          estimatedCost: 0,
          responseTime,
          success: false,
          errorMessage: error.message
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    throw error;
  }
}

export default getNailProductRecommendations;
