import { generateHennaDesign } from './imageGeneration.js';

/**
 * Generate multiple henna design images based on AI analysis
 */
export async function generateHennaDesigns(suggestedDesigns, options = {}) {
  const {
    generateAll = false,
    maxDesigns = 4,
    userId,
    sessionId,
    coverage = '',
    customCoverage = '',
    bodyPartDetails = {},
    userTextDescription = '' // Original user text (e.g., "no gap mehendi")
  } = options;

  console.log(`\n🎨 === GENERATING HENNA DESIGN IMAGES ===`);
  console.log(`   Designs to generate: ${generateAll ? suggestedDesigns.length : Math.min(maxDesigns, suggestedDesigns.length)}`);
  console.log(`   Coverage requested: ${coverage || 'standard'}`);
  console.log(`   Body part details: ${JSON.stringify(bodyPartDetails)}`);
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

  console.log(`   📸 Generating images for ${designsToGenerate.length} design${designsToGenerate.length !== 1 ? 's' : ''}`);

  // Generate images for each design
  for (let i = 0; i < designsToGenerate.length; i++) {
    const design = designsToGenerate[i];

    try {
      console.log(`\n   [${i + 1}/${designsToGenerate.length}] Generating: ${design.title}`);
      console.log(`      Body Part (from design): "${design.bodyPart}"`);
      console.log(`      Cultural: ${design.culturalOrigin}`);
      console.log(`      Complexity: ${design.complexity}`);

      // Combine AI-generated description with user's original text for better fidelity
      // This ensures keywords like "no gap mehendi" or "dense coverage" get through
      const combinedPrompt = userTextDescription
        ? `${design.description}. USER'S SPECIFIC REQUEST: ${userTextDescription}`
        : design.description;

      // CRITICAL: Override bodyPartDetails if the design title explicitly specifies a particular view
      // This ensures "Back Hand Design" generates back-of-hand images, not palms
      let designSpecificBodyPartDetails = bodyPartDetails;
      const titleLower = (design.title || '').toLowerCase();
      const descriptionLower = (design.description || '').toLowerCase();

      if (titleLower.includes('back hand') || titleLower.includes('back of hand') ||
          descriptionLower.includes('back hand') || descriptionLower.includes('back of hand')) {
        designSpecificBodyPartDetails = { hands: ['back_of_hand'] };
        console.log(`      🖐️ Detected "back hand" in title/description - generating BACK OF HAND view only`);
      } else if (titleLower.includes('palm') && !titleLower.includes('back')) {
        designSpecificBodyPartDetails = { hands: ['palm'] };
        console.log(`      🖐️ Detected "palm" in title/description - generating PALM view only`);
      }

      const imageResult = await generateHennaDesign(
        combinedPrompt,
        design.bodyPart || 'hands', // fallback to hands if not specified
        design.culturalOrigin || 'traditional',
        design.patterns || [],
        design.culturalOrigin || 'traditional',
        design.coverage || coverage || '', // Pass coverage from design or options
        customCoverage || userTextDescription, // Pass custom coverage or user text as fallback
        1, // numImages - let auto-expansion handle it
        design.complexity || 'intricate', // complexityLabel
        designSpecificBodyPartDetails // Pass design-specific body part details
      );

      // generateHennaDesign now returns { url, provider } or { urls, providers, provider }
      const imageUrls = imageResult.urls || [imageResult.url];
      const primaryImageUrl = imageUrls[0];
      const alternativeImageUrls = imageUrls.slice(1);
      const usedProvider = imageResult.provider || 'unknown';

      const designResult = {
        ...design,
        imageUrl: primaryImageUrl,
        alternativeImages: alternativeImageUrls, // Additional angles/views for THIS design
        provider: usedProvider, // Track which AI provider generated this design
        generatedAt: new Date()
      };

      // First design is primary
      if (i === 0) {
        results.primaryDesign = designResult;
      } else {
        results.alternativeDesigns.push(designResult);
      }

      console.log(`      ✅ Generated: ${imageUrls[0]?.substring(0, 50)}... (${imageUrls.length} image${imageUrls.length !== 1 ? 's' : ''} total)`);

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
  console.log(`\n🔄 Regenerating henna design: ${designOption.title}`);
  if (options.preferProviders) {
    console.log(`   🎯 Provider preference: ${options.preferProviders.join(' → ')}`);
  }

  try {
    const imageResult = await generateHennaDesign(
      designOption.description,
      designOption.bodyPart || 'hands',
      designOption.culturalOrigin || 'traditional',
      designOption.patterns || [],
      designOption.culturalOrigin || 'traditional',
      designOption.coverage || options.coverage || '',
      designOption.customCoverage || options.customCoverage || '',
      1, // numImages
      designOption.complexity || 'intricate', // complexityLabel
      options.bodyPartDetails || {}, // bodyPartDetails
      options.preferProviders || null, // preferProviders — lock to same provider on customize
      { rawPrompt: options.rawPrompt || false } // bypass shot prompt builder for customization
    );

    // generateHennaDesign now returns { url, provider } or { urls, providers, provider }
    const imageUrls = imageResult.urls || [imageResult.url];
    const usedProvider = imageResult.provider || 'unknown';

    console.log(`✅ Regenerated successfully (${imageUrls.length} images, provider: ${usedProvider})`);

    return {
      imageUrl: imageUrls[0],
      alternativeImages: imageUrls.slice(1),
      provider: usedProvider,
      regeneratedAt: new Date()
    };

  } catch (error) {
    console.error(`❌ Regeneration failed:`, error.message);
    throw error;
  }
}
