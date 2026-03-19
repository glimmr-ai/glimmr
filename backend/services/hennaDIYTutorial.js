import { getHennaTutorials } from './youtubeSearch.js';

/**
 * Generate DIY tutorial for henna application
 */
export async function generateDIYTutorial(design, skinAnalysis = null) {
  const { complexity, bodyPart, patterns, culturalOrigin } = design;

  // Determine skill level
  const skillLevel = complexity === 'simple' ? 'beginner' :
                    complexity === 'medium' ? 'intermediate' :
                    'advanced';

  // Base materials needed for all designs
  const baseMaterials = [
    'Fresh natural henna powder (100% pure, no additives)',
    'Lemon juice or strong brewed tea/coffee',
    'Sugar (for sealant)',
    'Essential oils (eucalyptus, tea tree, or lavender)',
    'Mixing bowl and spoon',
    'Plastic wrap or plastic cone for application',
    'Cotton balls or tissue',
    'Natural oil (coconut, olive, or mustard oil) for aftercare'
  ];

  const advancedMaterials = complexity === 'intricate' || complexity === 'full_coverage' ? [
    'Fine-tip applicator cones or bottles',
    'Toothpicks for fine details',
    'Transfer paper (optional, for beginners)',
    'Practice paper or silicone mat'
  ] : [];

  // Preparation steps
  const preparationSteps = [
    {
      stepNumber: 1,
      title: 'Prepare Henna Paste (8-12 hours before)',
      description: 'Mix henna powder with lemon juice or tea until it reaches pancake batter consistency. Add 1 tablespoon sugar and 1 teaspoon essential oil. Cover with plastic wrap and let sit at room temperature for 8-12 hours to release dye.',
      tips: [
        'The paste should be smooth without lumps',
        'Add liquid gradually - you can always add more',
        'Henna paste can be refrigerated for up to 3 days',
        'Freeze for longer storage (up to 3 months)'
      ]
    },
    {
      stepNumber: 2,
      title: 'Prepare Your Skin',
      description: `Clean and exfoliate your ${bodyPart || 'hands'} 24 hours before application. On application day, wash thoroughly with soap and water. Ensure skin is completely dry and free of lotions, oils, or creams.`,
      tips: [
        'Exfoliation helps henna penetrate better',
        'Apply eucalyptus oil to skin before henna for darker stain',
        'Avoid moisturizer on the day of application',
        skinAnalysis ? `Based on your ${skinAnalysis.skinTone} skin tone, expect a ${skinAnalysis.predictedHennaColor} stain` : null
      ].filter(Boolean)
    },
    {
      stepNumber: 3,
      title: 'Set Up Your Workspace',
      description: 'Sit in a comfortable position with good lighting. Have tissues nearby for mistakes. Fill your applicator cone with henna paste.',
      tips: [
        'Work over a protected surface',
        'Have a damp cloth ready for quick clean-ups',
        'Keep your elbow supported to avoid shaky lines',
        'Take breaks to avoid hand fatigue'
      ]
    }
  ];

  // Application steps based on complexity
  const applicationSteps = [];

  if (complexity === 'simple') {
    applicationSteps.push({
      stepNumber: 4,
      title: 'Apply Simple Patterns',
      description: `Start with basic shapes: dots, lines, and simple ${patterns?.[0] || 'floral'} motifs. Work from wrist towards fingertips. Keep the henna cone at a 45-degree angle.`,
      tips: [
        'Practice on paper first',
        'Start with larger elements, add details later',
        'Use steady, continuous pressure for even lines',
        'Don\'t worry about perfection - henna is forgiving!'
      ]
    });
  } else if (complexity === 'medium') {
    applicationSteps.push({
      stepNumber: 4,
      title: 'Create the Base Pattern',
      description: `Draw the main outline or central motif first. For ${culturalOrigin} style, start with flowing ${patterns?.[0] || 'vines'} or ${patterns?.[1] || 'paisley'} shapes.`,
      tips: [
        'Plan your design mentally or sketch lightly with washable marker',
        'Work section by section to avoid smudging',
        'Let each section dry slightly before starting the next',
        'Mirror symmetry takes practice - don\'t stress if it\'s not perfect'
      ]
    },
    {
      stepNumber: 5,
      title: 'Add Details and Fill',
      description: 'Fill in patterns with smaller motifs, dots, lines, and shading. Build up complexity gradually.',
      tips: [
        'Smaller dots and lines add depth',
        'Leave some negative space for balance',
        'Use different line weights for visual interest',
        'Step back frequently to assess overall design'
      ]
    });
  } else {
    // Intricate/Full coverage
    applicationSteps.push({
      stepNumber: 4,
      title: 'Map Out the Design',
      description: `For intricate ${culturalOrigin} designs, start by outlining the main structure: central medallion, flowing borders, and key motifs. Work from center outward.`,
      tips: [
        'Take your time - intricate designs can take 2-4 hours',
        'Take photos at different stages for reference',
        'Consider using a transfer stencil for complex shapes',
        'This level requires practice - don\'t be discouraged!'
      ]
    },
    {
      stepNumber: 5,
      title: 'Build Layers of Detail',
      description: 'Add progressively finer details: inner patterns, shading, fine lines, and decorative dots. Work systematically to avoid missing areas.',
      tips: [
        'Keep a damp cloth nearby to wipe cone tip',
        'Fine details should be added after base dries slightly',
        'Don\'t rush - quality over speed',
        'Bridal designs traditionally include hidden elements (initials, etc.)'
      ]
    },
    {
      stepNumber: 6,
      title: 'Complete the Fill and Finishing',
      description: 'Fill any empty spaces with complementary patterns. Check for balance and add final touches.',
      tips: [
        'Step away and look at overall design',
        'Add small details to connect sections',
        'Ensure consistent line quality throughout',
        'Leave some areas lighter for depth'
      ]
    });
  }

  // Drying and aftercare
  const aftercareSteps = [
    {
      stepNumber: applicationSteps.length + 4,
      title: 'Let It Dry (30-60 minutes)',
      description: 'Keep your hands still and elevated. The paste needs to dry completely before sealing.',
      tips: [
        'Use a fan or sit in warm sunlight to speed drying',
        'Don\'t touch or move the area',
        'Watch a movie or read - you\'ll be still for a while!',
        'The longer you keep the paste on, the darker the stain'
      ]
    },
    {
      stepNumber: applicationSteps.length + 5,
      title: 'Apply Lemon-Sugar Sealant',
      description: 'Mix juice of 1 lemon with 2 tablespoons sugar. Dab gently onto dried henna with cotton ball. This keeps moisture in and helps darken the stain.',
      tips: [
        'Don\'t oversaturate - just dab lightly',
        'Reapply 2-3 times as it dries',
        'This step significantly darkens the final color',
        'Alternative: Seal with sugar-lemon-tea mixture'
      ]
    },
    {
      stepNumber: applicationSteps.length + 6,
      title: 'Keep Paste On (6-12 hours)',
      description: 'For darkest stain, keep dried paste on overnight. Wrap loosely with toilet paper and tape, or wear a sock/glove.',
      tips: [
        'Minimum 6 hours, but overnight is best',
        'The longer it stays, the darker the stain',
        'Avoid water at all costs',
        'Sleep carefully to avoid smudging'
      ]
    },
    {
      stepNumber: applicationSteps.length + 7,
      title: 'Remove Paste and Seal with Oil',
      description: 'Scrape off dried paste gently (don\'t wash!). Immediately apply natural oil and massage gently.',
      tips: [
        'DO NOT WASH WITH WATER for 24 hours',
        'Scrape with dull knife edge or fingernail',
        'Initial color will be bright orange',
        'Apply oil 2-3 times in first 24 hours'
      ]
    },
    {
      stepNumber: applicationSteps.length + 8,
      title: 'Watch Your Stain Develop',
      description: 'Color will deepen from orange to brown over 24-48 hours. Avoid water, soaps, and chlorine.',
      tips: [
        'Peak color at 48 hours',
        'Expect 1-2 weeks wear time',
        'Hands and feet stain darkest',
        'Protect from excessive water and scrubbing'
      ]
    }
  ];

  const allSteps = [...preparationSteps, ...applicationSteps, ...aftercareSteps];

  // Common mistakes
  const commonMistakes = [
    {
      issue: 'Henna paste is too thick',
      solution: 'Add a few drops of lemon juice or tea at a time until it flows smoothly from the cone'
    },
    {
      issue: 'Lines are shaky or uneven',
      solution: 'Support your elbow, use steady pressure, and practice on paper first. Confidence comes with practice!'
    },
    {
      issue: 'Henna paste cracks and falls off quickly',
      solution: 'Paste may be too dry. Add lemon-sugar sealant and wrap to keep moist'
    },
    {
      issue: 'Stain is very light orange',
      solution: 'Keep paste on longer (12+ hours), use lemon-sugar sealant, apply oil after removal, and wait 48 hours for full color development'
    },
    {
      issue: 'Design smudged before drying',
      solution: 'Keep area completely still for 30+ minutes. Use a fan to speed drying. Clean mistakes immediately with damp cloth'
    },
    {
      issue: 'Allergic reaction or irritation',
      solution: 'Stop immediately! This might be chemical "black henna". Only use 100% natural henna. If irritation continues, seek medical attention'
    }
  ];

  // YouTube tutorial videos based on skill level - dynamically search
  console.log(`🔍 Searching for ${skillLevel} henna tutorials (${culturalOrigin})...`);

  let tutorialVideos = [];
  try {
    tutorialVideos = await getHennaTutorials(skillLevel, culturalOrigin, patterns) || [];
    console.log(`   ✅ Found ${tutorialVideos.length} tutorial videos`);
  } catch (error) {
    console.error('   ⚠️ Failed to fetch YouTube tutorials:', error.message);
    // Fall back to static tutorials if API fails
    tutorialVideos = getFallbackTutorials(skillLevel);
  }

  // If no videos found or API failed, use fallback
  if (tutorialVideos.length === 0) {
    console.log('   ℹ️ Using fallback tutorials');
    tutorialVideos = getFallbackTutorials(skillLevel);
  }

  return {
    skillLevel,
    estimatedTime: complexity === 'simple' ? '1-2 hours total' :
                   complexity === 'medium' ? '2-3 hours total' :
                   '3-5 hours total',
    materialsNeeded: [...baseMaterials, ...advancedMaterials],
    steps: allSteps,
    commonMistakes,
    tutorialVideos,
    safetyWarning: '⚠️ ONLY use natural henna (Lawsonia inermis). Black henna contains PPD which can cause severe allergic reactions, burns, and scarring. Natural henna creates orange to dark brown stains, never black.',
    tips: [
      'Practice makes perfect - your first attempt won\'t be perfect and that\'s okay!',
      'Start with simple designs and build confidence',
      'Watch video tutorials for technique demonstrations',
      'Join henna communities online for inspiration and tips',
      `${culturalOrigin} style typically features ${patterns?.[0] || 'traditional'} patterns`,
      'The best henna artists started as beginners too!'
    ]
  };
}

/**
 * Fallback tutorials in case YouTube API fails
 * Note: These are YouTube search links that will show relevant results
 * instead of direct video links that may become unavailable
 */
function getFallbackTutorials(skillLevel) {
  const fallbackVideos = {
    beginner: [
      {
        title: 'Simple Mehndi Design for Beginners',
        url: 'https://www.youtube.com/results?search_query=easy+simple+mehndi+henna+design+beginners+tutorial',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Learn basic henna application techniques including how to hold the cone, create consistent lines, and make simple patterns perfect for beginners.'
      },
      {
        title: 'Step by Step Henna Tutorial for First Timers',
        url: 'https://www.youtube.com/results?search_query=step+by+step+henna+tutorial+beginners+hands',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Step-by-step tutorial showing how to create a beautiful, simple henna design on hands. Perfect for first-time henna applicators.'
      }
    ],
    intermediate: [
      {
        title: 'Arabic Mehndi Design Tutorial',
        url: 'https://www.youtube.com/results?search_query=arabic+mehndi+design+tutorial+intermediate',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Learn to create more complex floral patterns, paisley designs, and intricate detailing for intermediate level henna artists.'
      },
      {
        title: 'Indian Mehndi Design Tutorial',
        url: 'https://www.youtube.com/results?search_query=indian+mehndi+design+tutorial+hands',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Master the flowing, bold strokes of traditional Indian henna with this intermediate tutorial covering traditional motifs and modern variations.'
      }
    ],
    advanced: [
      {
        title: 'Bridal Mehndi Full Hand Tutorial',
        url: 'https://www.youtube.com/results?search_query=bridal+mehndi+full+hand+tutorial+design',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Complete advanced bridal henna tutorial showing intricate patterns, detailed fill work, and professional techniques for full coverage designs.'
      },
      {
        title: 'Dulhan Bridal Mehndi Design',
        url: 'https://www.youtube.com/results?search_query=dulhan+bridal+mehndi+design+full+hand',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Learn advanced Rajasthani bridal mehndi techniques including peacock motifs, bride-groom portraits, mandala work, and full arm coverage with continuous patterns.'
      },
      {
        title: 'Professional Intricate Henna Design',
        url: 'https://www.youtube.com/results?search_query=professional+intricate+henna+mehndi+design+tutorial',
        channel: 'YouTube Search',
        duration: 'Various',
        description: 'Master the art of blending Indian and Arabic styles with advanced shading, 3D effects, and contemporary fusion techniques.'
      }
    ]
  };

  return fallbackVideos[skillLevel] || fallbackVideos.beginner;
}
