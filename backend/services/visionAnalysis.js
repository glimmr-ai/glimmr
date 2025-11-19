import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
import path from 'path';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

/**
 * Analyze photos using Claude's Vision API
 * @param {string[]} photoPaths - Array of photo file paths
 * @returns {Object} Style analysis results
 */
export async function analyzeStyleWithAI(photoPaths) {
  try {
    // Prepare images for Claude
    const imageContents = await Promise.all(
      photoPaths.map(async (photoPath) => {
        const fullPath = path.join(process.cwd(), photoPath);
        const imageData = fs.readFileSync(fullPath);
        const base64 = imageData.toString('base64');
        
        // Determine media type
        const ext = path.extname(photoPath).toLowerCase();
        const mediaTypes = {
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.webp': 'image/webp'
        };
        const mediaType = mediaTypes[ext] || 'image/jpeg';

        return {
          type: 'image',
          source: {
            type: 'base64',
            media_type: mediaType,
            data: base64
          }
        };
      })
    );

    // Create the prompt for style analysis
    const analysisPrompt = `You are an expert fashion stylist and color analyst. Analyze the person in these photos and provide a comprehensive style analysis.

Please analyze the following aspects and return your response in valid JSON format:

{
  "dominantColors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4", "#hex5", "#hex6", "#hex7", "#hex8"],
  "styleProfile": "one of: Classic, Romantic, Dramatic, Natural, Creative, Minimalist, Bohemian, Sporty, Elegant",
  "bodyType": "one of: Hourglass, Pear, Apple, Rectangle, Inverted Triangle, Athletic",
  "skinTone": "one of: Very Fair, Fair, Light, Medium, Tan, Deep",
  "seasonType": "one of: Spring, Summer, Autumn, Winter - based on color analysis",
  "features": {
    "faceShape": "Oval, Round, Square, Heart, or Oblong",
    "hairColor": "description",
    "eyeColor": "description"
  },
  "recommendations": [
    "5 specific style recommendations based on your analysis"
  ],
  "confidence": 85
}

Guidelines:
- dominantColors: Colors that would look best on this person based on their coloring
- colorPalette: Extended palette of flattering colors
- styleProfile: Based on their apparent style preferences and what would suit them
- bodyType: Based on visible proportions (if full body is visible)
- seasonType: Based on skin undertone, hair, and eye color
- recommendations: Specific, actionable style advice

Only return the JSON object, no other text.`;

    // Call Claude API with vision
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: [
            ...imageContents,
            {
              type: 'text',
              text: analysisPrompt
            }
          ]
        }
      ]
    });

    // Parse the response
    const responseText = response.content[0].text;
    
    // Extract JSON from the response
    let analysis;
    try {
      // Try to parse directly
      analysis = JSON.parse(responseText);
    } catch {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[1]);
      } else {
        // Try to find JSON object in the text
        const objectMatch = responseText.match(/\{[\s\S]*\}/);
        if (objectMatch) {
          analysis = JSON.parse(objectMatch[0]);
        } else {
          throw new Error('Could not parse AI response as JSON');
        }
      }
    }

    // Validate and ensure all required fields exist
    return validateAndNormalizeAnalysis(analysis);

  } catch (error) {
    console.error('AI Vision Analysis Error:', error);
    
    // Return fallback analysis if AI fails
    return getFallbackAnalysis();
  }
}

/**
 * Validate and normalize the analysis response
 */
function validateAndNormalizeAnalysis(analysis) {
  const styleProfiles = ['Classic', 'Romantic', 'Dramatic', 'Natural', 'Creative', 'Minimalist', 'Bohemian', 'Sporty', 'Elegant'];
  const bodyTypes = ['Hourglass', 'Pear', 'Apple', 'Rectangle', 'Inverted Triangle', 'Athletic'];
  const skinTones = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep'];
  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];

  return {
    dominantColors: analysis.dominantColors || ['#2C3E50', '#E74C3C', '#3498DB', '#F39C12'],
    colorPalette: analysis.colorPalette || ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#533483', '#f5f5f5', '#d4a373', '#a98467'],
    styleProfile: styleProfiles.includes(analysis.styleProfile) ? analysis.styleProfile : 'Classic',
    bodyType: bodyTypes.includes(analysis.bodyType) ? analysis.bodyType : 'Rectangle',
    skinTone: skinTones.includes(analysis.skinTone) ? analysis.skinTone : 'Medium',
    seasonType: seasons.includes(analysis.seasonType) ? analysis.seasonType : 'Autumn',
    features: {
      faceShape: analysis.features?.faceShape || 'Oval',
      hairColor: analysis.features?.hairColor || 'Brown',
      eyeColor: analysis.features?.eyeColor || 'Brown'
    },
    recommendations: analysis.recommendations || [
      'Focus on structured pieces that enhance your natural silhouette',
      'Incorporate colors from your personal palette',
      'Balance proportions with strategic layering',
      'Invest in quality basics that suit your style profile',
      'Accessorize thoughtfully to complete your looks'
    ],
    confidence: typeof analysis.confidence === 'number' ? analysis.confidence : 85
  };
}

/**
 * Fallback analysis when AI is unavailable
 */
function getFallbackAnalysis() {
  return {
    dominantColors: ['#2C3E50', '#E74C3C', '#3498DB', '#F39C12'],
    colorPalette: ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#533483', '#f5f5f5', '#d4a373', '#a98467'],
    styleProfile: 'Classic',
    bodyType: 'Rectangle',
    skinTone: 'Medium',
    seasonType: 'Autumn',
    features: {
      faceShape: 'Oval',
      hairColor: 'Brown',
      eyeColor: 'Brown'
    },
    recommendations: [
      'Analysis currently unavailable - using default recommendations',
      'Focus on timeless, well-fitted pieces',
      'Neutral colors are always a safe choice',
      'Invest in quality basics',
      'Accessorize to add personality'
    ],
    confidence: 50
  };
}

export default analyzeStyleWithAI;