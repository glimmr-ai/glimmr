// Nail design generation service - wraps existing imageGeneration.js functions
import { generateNailArt } from './imageGeneration.js';

/**
 * Generate multiple nail design variations from analysis
 * @param {Array} designOptions - Array of design options from nail analysis
 * @param {Object} options - Generation options
 * @returns {Object} Generated images with metadata
 */
export async function generateNailDesigns(designOptions, options = {}) {
  const {
    generateAll = false, // If false, only generate primary design
    maxDesigns = 4,
    userId = null,
    sessionId = null,
    skinAnalysis = null // Skin tone info for matching nail bed color
  } = options;

  console.log('\n💅 Starting Nail Design Generation...');
  console.log(`   Designs to generate: ${generateAll ? Math.min(designOptions.length, maxDesigns) : 1}`);

  const results = {
    primaryDesign: null,
    alternativeDesigns: [],
    totalCost: 0,
    generationTime: 0,
    provider: 'DALL-E 3 / Stable Diffusion'
  };

  const startTime = Date.now();

  try {
    // Always generate primary design (first option)
    if (designOptions.length > 0) {
      const primaryOption = designOptions[0];
      const prompt = `${primaryOption.title}: ${primaryOption.description}`;
      const colors = primaryOption.colorPalette || [];

      const imageUrl = await generateNailArt(prompt, 'realistic', colors, skinAnalysis);

      results.primaryDesign = {
        ...primaryOption,
        imageUrl: imageUrl
      };
      results.totalCost += 0.04; // Estimated cost
    }

    // Generate alternative designs if requested
    if (generateAll && designOptions.length > 1) {
      const altCount = Math.min(designOptions.length - 1, maxDesigns - 1);

      for (let i = 1; i <= altCount; i++) {
        try {
          const altOption = designOptions[i];
          const prompt = `${altOption.title}: ${altOption.description}`;
          const colors = altOption.colorPalette || [];

          const imageUrl = await generateNailArt(prompt, 'realistic', colors, skinAnalysis);

          results.alternativeDesigns.push({
            ...altOption,
            imageUrl: imageUrl
          });
          results.totalCost += 0.04; // Estimated cost
        } catch (error) {
          console.warn(`   ⚠️  Failed to generate alternative design ${i}:`, error.message);
        }
      }
    }

    results.generationTime = Date.now() - startTime;

    console.log(`\n✅ Nail Design Generation Complete!`);
    console.log(`   Designs Generated: ${1 + results.alternativeDesigns.length}`);
    console.log(`   Total Cost: $${results.totalCost.toFixed(4)}`);
    console.log(`   Generation Time: ${results.generationTime}ms\n`);

    // Log usage to database
    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_design_generation',
          provider: results.provider,
          estimatedCost: results.totalCost,
          responseTime: results.generationTime,
          success: true,
          metadata: {
            designsGenerated: 1 + results.alternativeDesigns.length
          }
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    return results;

  } catch (error) {
    const generationTime = Date.now() - startTime;
    console.error('\n❌ Nail Design Generation Error:', error.message);

    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_design_generation',
          provider: 'Unknown',
          estimatedCost: 0,
          responseTime: generationTime,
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

/**
 * Regenerate a single nail design
 */
export async function regenerateNailDesign(designOption, options = {}) {
  const { userId = null, sessionId = null, skinAnalysis = null } = options;

  console.log('\n🔄 Regenerating Nail Design...');

  const startTime = Date.now();

  try {
    const prompt = `${designOption.title}: ${designOption.description}`;
    const colors = designOption.colorPalette || [];

    const imageUrl = await generateNailArt(prompt, 'realistic', colors, skinAnalysis);
    const generationTime = Date.now() - startTime;

    console.log(`\n✅ Regeneration Complete!`);
    console.log(`   Cost: $0.0400`);
    console.log(`   Time: ${generationTime}ms\n`);

    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_design_regeneration',
          provider: 'DALL-E 3 / Stable Diffusion',
          estimatedCost: 0.04,
          responseTime: generationTime,
          success: true,
          metadata: {
            designTitle: designOption.title
          }
        });
      } catch (logError) {
        console.error(`[User: ${userId}] Failed to log usage:`, logError.message);
      }
    }

    return {
      imageUrl,
      provider: 'DALL-E 3 / Stable Diffusion',
      cost: 0.04,
      generationTime
    };

  } catch (error) {
    const generationTime = Date.now() - startTime;
    console.error('\n❌ Regeneration Error:', error.message);

    if (userId) {
      try {
        const UsageLog = (await import('../models/UsageLog.js')).default;
        await UsageLog.create({
          userId,
          sessionId,
          action: 'nail_design_regeneration',
          provider: 'Unknown',
          estimatedCost: 0,
          responseTime: generationTime,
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

export default {
  generateNailDesigns,
  regenerateNailDesign
};
