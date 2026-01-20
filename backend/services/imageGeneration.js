//Nail art and henna, making progress, trying again
import Replicate from 'replicate';
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { getRedisClient } from '../config/redis.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Initialize Google Gen AI client for Gemini 3 Pro Image
let geminiClient = null;
if (process.env.GOOGLE_CLOUD_PROJECT_ID && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  geminiClient = new GoogleGenAI({
    vertexai: true,
    project: process.env.GOOGLE_CLOUD_PROJECT_ID,
    location: 'us-central1'
  });
}

/**
 * Save base64 image to file and return URL
 */
function saveBase64Image(base64Data) {
  try {
    // Extract base64 string (remove data:image/png;base64, prefix if present)
    const matches = base64Data.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    const base64String = matches ? matches[2] : base64Data;
    const imageType = matches ? matches[1] : 'png';

    // Create uploads directory if it doesn't exist
    const uploadsDir = path.join(process.cwd(), 'uploads', 'generated');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Generate unique filename
    const filename = `imagen-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${imageType}`;
    const filepath = path.join(uploadsDir, filename);

    // Convert base64 to buffer and save
    const buffer = Buffer.from(base64String, 'base64');
    fs.writeFileSync(filepath, buffer);

    // Return full URL (backend serves uploads as static files)
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:5000';
    return `${backendUrl}/uploads/generated/${filename}`;
  } catch (error) {
    console.error('Failed to save base64 image:', error);
    throw error;
  }
}

/**
 * Generate image using Google Nano Banana (Gemini 2.5 Flash Image)
 * STABLE production-ready model for image generation
 * Features: Character consistency, conversational editing, multi-image fusion
 */
async function generateWithNanoBananaPro(prompt) {
  if (!geminiClient) {
    throw new Error('Vertex AI not configured. Set GOOGLE_CLOUD_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS');
  }

  try {
    console.log('   🎯 Using Gemini 2.5 Flash Image (Nano Banana 🍌)');

    // -------------------- VERTEX DEBUG LOGGING (ADDED) --------------------
    const dbgProject = process.env.GOOGLE_CLOUD_PROJECT_ID || '(missing GOOGLE_CLOUD_PROJECT_ID)';
    const dbgCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS
      ? `set (${process.env.GOOGLE_APPLICATION_CREDENTIALS})`
      : '(missing GOOGLE_APPLICATION_CREDENTIALS)';
    const dbgLocation = 'us-central1';
    const dbgModel = 'gemini-2.5-flash-image';

    console.log('   🔎 Vertex AI debug:');
    console.log('      projectId:', dbgProject);
    console.log('      location:', dbgLocation);
    console.log('      model:', dbgModel);
    console.log('      credentials:', dbgCreds);
    // ---------------------------------------------------------------------

    // Generate image using Gemini 2.5 Flash Image model (the STABLE version of Nano Banana)
    const response = await geminiClient.models.generateContent({
      model: dbgModel,
      contents: prompt,
      config: {
        responseModalities: ['TEXT', 'IMAGE'], // Must include both
        imageConfig: {
          aspectRatio: '16:9', // Wider format for better display
          // Note: imageSize is not a parameter for this model
        }
      }
    });

    // -------------------- VERTEX DEBUG LOGGING (ADDED) --------------------
    const candidateCount = response?.candidates?.length ?? 0;
    console.log('   🔎 Vertex AI response debug:');
    console.log('      candidates:', candidateCount);

    // Log IDs/metadata if the SDK provides them (may be undefined depending on version)
    if (response?.responseId) console.log('      responseId:', response.responseId);
    if (response?.requestId) console.log('      requestId:', response.requestId);
    if (response?.usageMetadata) console.log('      usageMetadata:', response.usageMetadata);

    // Confirm whether an IMAGE part exists (without dumping base64)
    let hasImagePart = false;
    if (candidateCount > 0) {
      const parts = response?.candidates?.[0]?.content?.parts || [];
      hasImagePart = parts.some(p => p?.inlineData?.data);
    }
    console.log('      hasImagePart:', hasImagePart);
    // ---------------------------------------------------------------------

    // Extract image from response
    if (!response.candidates || response.candidates.length === 0) {
      throw new Error('No candidates returned from Gemini 2.5 Flash Image');
    }

    const candidate = response.candidates[0];
    if (!candidate.content || !candidate.content.parts) {
      throw new Error('No content parts in response');
    }

    // Find the image part in the response
    for (const part of candidate.content.parts) {
      if (part.inlineData && part.inlineData.data) {
        // Save base64 image to file
        const mimeType = part.inlineData.mimeType || 'image/png';
        const base64Data = `data:${mimeType};base64,${part.inlineData.data}`;
        const fileUrl = saveBase64Image(base64Data);
        console.log('   📁 Saved Nano Banana Pro image to:', fileUrl);
        return fileUrl;
      }
    }

    throw new Error('No image data found in Gemini 2.5 Flash Image response');

  } catch (error) {
    throw new Error(`Nano Banana Pro failed: ${error.message}`);
  }
}

export async function generateNailArt(prompt, style = "realistic", colors = [], skinAnalysis = null) {
  console.log('🎨 Generating nail art:', prompt);

  // Determine nail bed color based on skin tone analysis
  let nailBedColor = 'natural beige'; // default
  if (skinAnalysis && skinAnalysis.skinTone) {
    const skinTone = skinAnalysis.skinTone.toLowerCase();
    const undertones = skinAnalysis.undertones?.toLowerCase() || '';

    // Map skin tone to nail bed color for fake nails
    if (skinTone.includes('fair') || skinTone.includes('light')) {
      nailBedColor = undertones.includes('cool') ? 'pale pink' : 'light peachy beige';
    } else if (skinTone.includes('medium') || skinTone.includes('tan')) {
      nailBedColor = undertones.includes('warm') ? 'warm tan' : 'medium beige';
    } else if (skinTone.includes('deep') || skinTone.includes('dark')) {
      nailBedColor = undertones.includes('cool') ? 'deep brown' : 'rich caramel brown';
    }

    console.log(`   Matching nail bed color to skin tone: ${skinTone} (${undertones}) → ${nailBedColor}`);
  }

  // Use fake press-on nails / nail tips display - no real hands
  // This shows 5 artificial nail tips arranged in a row, like you'd see in a nail salon display wheel
  const enhancedPrompt = `Product photography: five individual detached press-on nail tips laid flat on pure white background. Each nail tip is a separate piece (like in nail salon sample displays or nail tip packaging). Almond shape, medium length artificial nails. The exposed nail bed area on each tip is ${nailBedColor} colored. Design on each nail: ${prompt}. ${colors.length > 0 ? `Colors: ${colors.slice(0, 3).join(', ')}.` : ''} The five nail tips are arranged in a neat horizontal row, completely separated from each other, lying flat on white surface. Product shot style - similar to press-on nail packaging or nail tip display wheels. Glossy professional finish. IMPORTANT: Show ONLY the five nail tips themselves as standalone objects - absolutely no hands, no fingers, no skin, no person. Just five individual nail tip pieces on white background.`;

  let lastError = null;

  // Try DALL-E first (highest quality for hands)
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key') {
    try {
      console.log('   Attempting DALL-E 3 generation...');
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt: enhancedPrompt,
        n: 1,
        size: "1024x1024",
        quality: "hd"
      });

      console.log('   ✅ DALL-E 3 generation successful!');
      return response.data[0].url;
    } catch (dalleError) {
      console.log('   ⚠️  DALL-E failed:', dalleError.message);
      lastError = dalleError;
    }
  } else {
    console.log('   ⚠️  OpenAI API key not configured, skipping DALL-E');
  }

  // Try Google Nano Banana (Gemini 2.5 Flash Image - STABLE, production-ready)
  if (geminiClient && process.env.GOOGLE_CLOUD_PROJECT_ID) {
    try {
      console.log('   Attempting Google Nano Banana 🍌 (Gemini 2.5 Flash Image) generation...');
      const imageUrl = await generateWithNanoBananaPro(enhancedPrompt);
      console.log('   ✅ Google Nano Banana generation successful!');
      return imageUrl;
    } catch (nanoBananaError) {
      console.log('   ⚠️  Nano Banana failed:', nanoBananaError.message);
      lastError = nanoBananaError;
    }
  } else {
    console.log('   ⚠️  Vertex AI not configured, skipping Nano Banana (need GOOGLE_CLOUD_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS)');
  }

  // Fallback to Stable Diffusion via Replicate
  if (process.env.REPLICATE_API_TOKEN && process.env.REPLICATE_API_TOKEN !== 'r8_YOUR_TOKEN_HERE') {
    try {
      console.log('   Attempting Stable Diffusion generation...');
      const output = await replicate.run(
        "stability-ai/stable-diffusion:ac732df83cea7fff18b8472768c88ad041fa750ff7682a21affe81863cbe77e4",
        {
          input: {
            prompt: enhancedPrompt,
            negative_prompt: "real hands, human hands, fingers, skin, person, body parts, attached nails, hands holding nails, natural nails on fingers, blurry, low quality, distorted, ugly, deformed, cartoon, anime, painting, drawing, illustration, oversaturated, unrealistic lighting",
            width: 512,
            height: 512,
            num_inference_steps: 50,
            guidance_scale: 7.5,
            scheduler: "DPMSolverMultistep"
          }
        }
      );

      console.log('   ✅ Stable Diffusion generation successful!');
      return Array.isArray(output) ? output[0] : output;
    } catch (replicateError) {
      console.log('   ⚠️  Stable Diffusion failed:', replicateError.message);
      lastError = replicateError;
    }
  } else {
    console.log('   ⚠️  Replicate API token not configured, skipping Stable Diffusion');
  }

  // If we get here, all methods failed
  const errorMsg = lastError
    ? `Image generation failed: ${lastError.message}`
    : 'No image generation service is configured. Please set OPENAI_API_KEY or REPLICATE_API_TOKEN.';

  console.error('❌', errorMsg);
  throw new Error(errorMsg);
}

export async function generateHennaDesign(prompt, bodyPart, style, patterns = [], cultural = 'traditional', coverage = '', customCoverage = '') {
  console.log('🎨 Generating henna design:', { bodyPart, style, cultural, coverage });

  // Detect body part side from prompt (front/palm vs back)
  const promptLower = prompt.toLowerCase();
  const bodyPartLower = bodyPart.toLowerCase();
  let bodySide = '';

  // Detect if prompt mentions wedding scene with bride and groom
  const isWeddingScene = promptLower.includes('wedding scene') || promptLower.includes('bride and groom') || promptLower.includes('tamil brahmin wedding');

  // Check if prompt mentions back or front
  const isBack = promptLower.includes('back') || promptLower.includes('back side');
  const isFront = promptLower.includes('palm') || promptLower.includes('palm side') || promptLower.includes('front');

  if (bodyPartLower.includes('hand')) {
    if (isBack) {
      bodySide = 'BACK of the hand (dorsal side, showing knuckles and top of hand)';
    } else if (isFront || !isBack) {
      // Default to palm for hands if not specified
      bodySide = 'PALM of the hand (inner side, showing fingers and palm surface)';
    }
  } else if (bodyPartLower.includes('leg') || bodyPartLower.includes('thigh') || bodyPartLower.includes('calf')) {
    if (isBack) {
      bodySide = 'BACK of the leg (posterior side, showing calf muscles)';
    } else if (isFront) {
      bodySide = 'FRONT of the leg (anterior side, showing shin and thigh)';
    }
  } else if (bodyPartLower.includes('foot') || bodyPartLower.includes('feet')) {
    if (isBack) {
      bodySide = 'TOP of the foot (dorsal side, showing ankle and foot surface)';
    } else {
      bodySide = 'SOLE of the foot (bottom side, showing arch and toes)';
    }
  } else if (bodyPartLower.includes('arm')) {
    if (isBack) {
      bodySide = 'BACK of the arm (posterior side, showing triceps)';
    } else if (isFront) {
      bodySide = 'FRONT of the arm (anterior side, showing biceps and inner arm)';
    }
  }

  // Build coverage description based on user selection or custom input
  let coverageDescription = '';
  if (customCoverage && customCoverage.trim()) {
    coverageDescription = `Coverage style: ${customCoverage}`;
  } else if (coverage) {
    switch (coverage.toLowerCase()) {
      case 'fingertips':
        coverageDescription = 'Design covering only fingertips with delicate patterns';
        break;
      case 'half':
        coverageDescription = 'Design covering half of the hand/foot from fingers/toes to mid-palm/mid-foot';
        break;
      case 'full':
        coverageDescription = 'Design covering the entire hand/foot completely from fingertips/toes to wrist/ankle with dense, continuous patterns';
        break;
      case 'extended':
        coverageDescription = 'Design extending beyond the hand/foot, covering the entire forearm up to elbow OR entire leg up to knee with continuous, flowing patterns throughout';
        break;
      default:
        coverageDescription = 'Traditional coverage with intricate patterns';
    }
  }

  // Special handling for wedding scenes with portraits
  let sceneDescription = '';
  if (isWeddingScene) {
    sceneDescription = 'CRITICAL: This design depicts a Tamil Brahmin wedding ceremony scene showing detailed portraits of the BRIDE wearing traditional silk saree with jewelry and GROOM wearing traditional veshti/dhoti with sacred thread. The bride and groom figures should be clearly recognizable as human portraits with faces, traditional attire, and wedding elements like temple, mandapam, or ceremonial items. NOT abstract symbols.';
  }

  // IMPORTANT: Never use "black henna" in prompts - it's harmful!
  // Natural henna creates orange to dark brown stains, never black
  const enhancedPrompt = `Ultra-detailed, high-resolution photograph of ${prompt}. ${sceneDescription} Professional ${cultural} ${style} henna mehndi design on ${bodyPart}${bodySide ? ` - specifically the ${bodySide}` : ''}. ${coverageDescription} Intricate natural brown henna patterns with extremely fine lines and detailed motifs. ${patterns.length > 0 ? `Featuring beautifully rendered ${patterns.join(', ')} patterns with crisp, sharp details.` : ''} Traditional craftsmanship showing precise linework, delicate shading, elaborate filigree patterns, and ornate details. Professional studio photography, perfect focus, sharp clarity, cultural authenticity, warm natural skin tones, realistic henna stain ranging from orange-brown to deep mahogany. Ultra-high detail, 8K quality, crystal clear, professional grade.`;

  let lastError = null;

  // Try DALL-E first (best quality for detailed henna)
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key') {
    try {
      console.log('   Attempting DALL-E 3 generation...');
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt: enhancedPrompt,
        n: 1,
        size: "1792x1024", // Wider format for hands/arms
        quality: "hd",
        style: "natural" // More photorealistic
      });

      console.log('   ✅ DALL-E 3 generation successful!');
      return response.data[0].url;
    } catch (dalleError) {
      // Check if it's a billing/quota error
      if (dalleError.message && (dalleError.message.includes('billing') || dalleError.message.includes('quota') || dalleError.message.includes('limit'))) {
        console.log('   ⚠️  DALL-E billing limit reached - falling back to Vertex AI');
      } else {
        console.log('   ⚠️  DALL-E failed:', dalleError.message);
      }
      lastError = dalleError;
    }
  } else {
    console.log('   ⚠️  OpenAI API key not configured, skipping DALL-E');
  }

  // Try Google Nano Banana (Gemini 2.5 Flash Image - STABLE, production-ready for henna)
  if (geminiClient && process.env.GOOGLE_CLOUD_PROJECT_ID) {
    try {
      console.log('   Attempting Google Nano Banana 🍌 (Gemini 2.5 Flash Image) generation...');
      const imageUrl = await generateWithNanoBananaPro(enhancedPrompt);
      console.log('   ✅ Google Nano Banana generation successful!');
      return imageUrl;
    } catch (nanoBananaError) {
      // Check if it's a 429 rate limiting error
      if (nanoBananaError.message && nanoBananaError.message.includes('429')) {
        console.log('   ⚠️  Nano Banana rate limit (429) - Resource exhausted. Skipping to fallback...');
        console.log('   💡 TIP: Consider implementing exponential backoff or upgrading quota');
      } else {
        console.log('   ⚠️  Nano Banana failed:', nanoBananaError.message);
      }
      lastError = nanoBananaError;
    }
  } else {
    console.log('   ⚠️  Vertex AI not configured, skipping Nano Banana');
  }

  // Fallback to Stable Diffusion XL (higher quality for detailed henna)
  if (process.env.REPLICATE_API_TOKEN && process.env.REPLICATE_API_TOKEN !== 'r8_YOUR_TOKEN_HERE') {
    try {
      console.log('   Attempting Stable Diffusion XL generation...');

      // CRITICAL: Add explicit henna-specific keywords to prevent abstract patterns
      const sdxlPrompt = `professional photograph of ${enhancedPrompt}, detailed henna mehndi tattoo art, intricate traditional patterns, realistic brown orange henna stain, cultural body art, wedding henna design, professional mehndi photography, sharp focus, high detail`;

      const output = await replicate.run(
        "stability-ai/sdxl:39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
        {
          input: {
            prompt: sdxlPrompt,
            negative_prompt: "black henna, cartoon, low quality, distorted, inappropriate, western tattoo, permanent ink, chemical PPD, black ink, blurry, amateur, poor lighting, stripes, abstract patterns, geometric wallpaper, fabric texture, lines only, no henna, textile pattern",
            width: 1024,
            height: 1024,
            num_inference_steps: 50,
            guidance_scale: 10.0, // Increased for better prompt adherence
            refine: "expert_ensemble_refiner",
            high_noise_frac: 0.8,
            scheduler: "K_EULER_ANCESTRAL" // Better for detailed artwork
          }
        }
      );

      console.log('   ✅ Stable Diffusion XL generation successful!');
      return Array.isArray(output) ? output[0] : output;
    } catch (replicateError) {
      console.log('   ⚠️  Stable Diffusion failed:', replicateError.message);
      lastError = replicateError;
    }
  } else {
    console.log('   ⚠️  Replicate API token not configured, skipping Stable Diffusion');
  }

  // If we get here, all methods failed
  const errorMsg = lastError
    ? `Henna image generation failed: ${lastError.message}`
    : 'No image generation service is configured.';

  console.error('❌', errorMsg);
  throw new Error(errorMsg);
}

export async function generateMoodboard(recommendations, analysis) {
  try {
    const prompt = `Create a beautiful fashion moodboard collage featuring: ${analysis.styleClassification} style outfit in ${analysis.colorPalette.primary.join(', ')} colors, with ${recommendations.jewelry?.necklace?.name}, ${recommendations.makeup?.lips?.color} lipstick, ${recommendations.hair?.styles?.[0]?.name} hairstyle, styled for ${analysis.occasion}, high-end fashion photography, clean layout, Pinterest style moodboard`;

    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "hd"
    });

    return response.data[0].url;
  } catch (error) {
    console.error('❌ Moodboard generation error:', error);
    return null;
  }
}
