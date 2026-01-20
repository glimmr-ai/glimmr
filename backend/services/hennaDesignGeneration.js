import { generateHennaDesign } from './imageGeneration.js';

/**
 * Generate multiple henna design images based on AI analysis
 */
export async function generateHennaDesigns(suggestedDesigns, options = {}) {
  const { generateAll = false, maxDesigns = 4, userId, sessionId, coverage = '' } = options; // Added coverage option

  console.log(`\n🎨 === GENERATING HENNA DESIGN IMAGES ===`);
  console.log(`   Designs to generate: ${generateAll ? suggestedDesigns.length : Math.min(maxDesigns, suggestedDesigns.length)}`);
  console.log(`   Coverage requested: ${coverage || 'standard'}`);
  console.log(`   🎯 PREMIUM QUALITY MODE: Maximum resolution and detail`);

  const results = {
    primaryDesign: null,
    alternativeDesigns: [],
    errors: []
  };

  // Determine how many designs to generate
  // For multiple body parts, we want to generate more designs
  const designsToGenerate = generateAll
    ? suggestedDesigns
    : suggestedDesigns.slice(0, maxDesigns);

  // Generate images for each design
  for (let i = 0; i < designsToGenerate.length; i++) {
    const design = designsToGenerate[i];

    try {
      console.log(`\n   [${i + 1}/${designsToGenerate.length}] Generating: ${design.title}`);
      console.log(`      Cultural: ${design.culturalOrigin}`);
      console.log(`      Complexity: ${design.complexity}`);

      const imageUrl = await generateHennaDesign(
        design.description,
        design.bodyPart || 'hands', // fallback to hands if not specified
        design.culturalOrigin || 'traditional',
        design.patterns || [],
        design.culturalOrigin || 'traditional',
        design.coverage || coverage || '', // Pass coverage from design or options
        design.customCoverage || options.customCoverage || '' // Pass custom coverage
      );

      const designResult = {
        ...design,
        imageUrl,
        generatedAt: new Date()
      };

      // First design is primary
      if (i === 0) {
        results.primaryDesign = designResult;
      } else {
        results.alternativeDesigns.push(designResult);
      }

      console.log(`      ✅ Generated: ${imageUrl?.substring(0, 50)}...`);

    } catch (error) {
      console.error(`      ❌ Failed to generate design ${i + 1}:`, error.message);
      results.errors.push({
        designIndex: i,
        designTitle: design.title,
        error: error.message
      });

      // Add design without image
      const designResult = {
        ...design,
        imageUrl: null,
        generatedAt: new Date(),
        generationError: error.message
      };

      if (i === 0) {
        results.primaryDesign = designResult;
      } else {
        results.alternativeDesigns.push(designResult);
      }
    }
  }

  console.log(`\n✅ Henna design generation complete:`);
  console.log(`   Primary: ${results.primaryDesign?.imageUrl ? 'Success' : 'Failed'}`);
  console.log(`   Alternatives: ${results.alternativeDesigns.filter(d => d.imageUrl).length}/${results.alternativeDesigns.length}`);
  console.log(`   Errors: ${results.errors.length}`);
  console.log(`=== HENNA DESIGN GENERATION COMPLETE ===\n`);

  return results;
}

/**
 * Regenerate a single henna design
 */
export async function regenerateHennaDesign(designOption, options = {}) {
  const { userId, sessionId } = options;

  console.log(`\n🔄 Regenerating henna design: ${designOption.title}`);

  try {
    const imageUrl = await generateHennaDesign(
      designOption.description,
      designOption.bodyPart || 'hands',
      designOption.culturalOrigin || 'traditional',
      designOption.patterns || [],
      designOption.culturalOrigin || 'traditional'
    );

    console.log(`✅ Regenerated successfully`);

    return {
      imageUrl,
      provider: 'Nano Banana (Gemini 2.5 Flash Image)', // or whatever was used
      regeneratedAt: new Date()
    };

  } catch (error) {
    console.error(`❌ Regeneration failed:`, error.message);
    throw error;
  }
}
