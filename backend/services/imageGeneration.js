// Nail art and henna, making progress, trying again
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import Replicate from 'replicate';
import { Storage } from '@google-cloud/storage';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Navigate from /services to /backend root
const backendRoot = path.dirname(__dirname);

// Initialize Google Cloud Storage LAZILY.
// On hosts like Railway, the runtime bootstrap that writes
// GOOGLE_APPLICATION_CREDENTIALS from GOOGLE_CREDENTIALS_JSON may not have
// executed yet when this module is first imported. Initializing eagerly here
// caused gcsBucket to stay null forever, so every generated image fell through
// to Railway's ephemeral local disk and disappeared on the next deploy.
let gcsBucket = null;
let gcsChecked = false;
const GCS_BUCKET_NAME = process.env.GCS_BUCKET_NAME || 'glimmr-generated-images';

function getGcsBucket() {
  if (gcsChecked) return gcsBucket;
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) return null; // try again later
  gcsChecked = true;
  try {
    const gcsStorage = new Storage();
    gcsBucket = gcsStorage.bucket(GCS_BUCKET_NAME);
    console.log(`☁️  GCS initialized lazily: bucket="${GCS_BUCKET_NAME}"`);
  } catch (err) {
    console.warn('⚠️  GCS initialization failed, falling back to local storage:', err.message);
  }
  return gcsBucket;
}

// Use separate DALL-E key (Glimmr) for image generation, fallback to regular OpenAI key
const openai = new OpenAI({
  apiKey: process.env.OPENAI_DALLE_API_KEY || process.env.OPENAI_API_KEY,
});

// Lazily initialize the Google Gen AI client for Vertex (Gemini 2.5 Flash Image).
// We can't init at module load because on hosts like Railway, the runtime
// bootstrap that writes GOOGLE_APPLICATION_CREDENTIALS from GOOGLE_CREDENTIALS_JSON
// may not have executed yet when this module is first imported.
let geminiClient = null;
function getGeminiClient() {
  if (geminiClient) return geminiClient;
  if (process.env.GOOGLE_CLOUD_PROJECT_ID && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    geminiClient = new GoogleGenAI({
      vertexai: true,
      project: process.env.GOOGLE_CLOUD_PROJECT_ID,
      location: 'us-central1',
    });
  }
  return geminiClient;
}

// Initialize Replicate client for Flux 1.1 Pro
let replicateClient = null;
if (process.env.REPLICATE_API_TOKEN) {
  replicateClient = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
  });
}

/**
 * Save base64 image to GCS (preferred) or local file, and return a public URL.
 */
async function saveBase64Image(base64Data) {
  const matches = base64Data.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  const base64String = matches ? matches[2] : base64Data;
  const imageType = matches ? matches[1] : 'png';
  const mimeType = imageType === 'jpg' ? 'image/jpeg' : `image/${imageType}`;
  const buffer = Buffer.from(base64String, 'base64');
  const filename = `imagen-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${imageType}`;

  // ── Try GCS first ──
  const bucket = getGcsBucket();
  if (bucket) {
    try {
      const gcsPath = `generated/${filename}`;
      const file = bucket.file(gcsPath);
      await file.save(buffer, {
        metadata: { contentType: mimeType },
        resumable: false,
        // No per-object ACL — uniform bucket IAM (allUsers: objectViewer) handles public access
      });
      const publicUrl = `https://storage.googleapis.com/${GCS_BUCKET_NAME}/${gcsPath}`;
      console.log('☁️  Saved to GCS:', publicUrl);
      return publicUrl;
    } catch (gcsErr) {
      console.warn('⚠️  GCS upload failed, falling back to local:', gcsErr.message);
    }
  }

  // ── Fallback: local file ──
  try {
    const uploadsDir = path.join(backendRoot, 'uploads', 'generated');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filepath = path.join(uploadsDir, filename);
    fs.writeFileSync(filepath, buffer);
    console.log('💾 Saved locally:', filepath);

    const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5001}`;
    return `${backendUrl}/uploads/generated/${filename}`;
  } catch (error) {
    console.error('Failed to save image:', error);
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/*                           RELIABLE QUEUE + RETRIES                          */
/* -------------------------------------------------------------------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Serialize image calls inside this Node process so burst requests don't insta-429.
const _queues = {
  openai: Promise.resolve(),
  vertex: Promise.resolve(),
  flux: Promise.resolve(),
};

function runQueued(provider, fn) {
  const prev = _queues[provider] || Promise.resolve();
  const run = prev.then(fn, fn);
  _queues[provider] = run.catch(() => {});
  return run;
}

function isRetryable(err) {
  const msg = (err?.message || '').toLowerCase();
  const code = err?.status || err?.code;

  // OpenAI/Vertex common retry cases
  const looks429 = msg.includes('429') || msg.includes('rate limit') || msg.includes('resource exhausted');
  const looks5xx =
    msg.includes('internal') ||
    msg.includes('unavailable') ||
    msg.includes('timeout') ||
    msg.includes('temporarily') ||
    msg.includes('try again');

  return code === 429 || code === 408 || (code >= 500 && code <= 599) || looks429 || looks5xx;
}

async function withRetries(label, fn, { maxAttempts = 4, baseDelayMs = 900 } = {}) {
  let attempt = 0;
  let lastErr = null;

  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      return await fn(attempt, maxAttempts);
    } catch (e) {
      lastErr = e;
      if (!isRetryable(e) || attempt >= maxAttempts) break;

      const backoff = baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = Math.floor(Math.random() * 250);
      const waitMs = backoff + jitter;

      console.log(`   ⚠️  ${label} retry ${attempt}/${maxAttempts} in ${waitMs}ms... (${e?.message || e})`);
      await sleep(waitMs);
    }
  }

  throw lastErr;
}

async function generateWithDalleQueued(prompt, { size = '1024x1024', quality = 'hd', style } = {}) {
  const dalleKey = process.env.OPENAI_DALLE_API_KEY || process.env.OPENAI_API_KEY;
  if (!dalleKey || dalleKey === 'your-openai-api-key') {
    throw new Error('OpenAI DALL-E API key not configured (set OPENAI_DALLE_API_KEY or OPENAI_API_KEY)');
  }

  return runQueued('openai', async () => {
    // tiny pacing so 4 sequential images doesn't hammer the API
    await sleep(250);

    return withRetries('DALL·E', async (attempt, maxAttempts) => {
      console.log(`   🎨 Using DALL-E 3 (attempt ${attempt}/${maxAttempts})`);
      const response = await openai.images.generate({
        model: 'dall-e-3',
        prompt,
        n: 1, // dall-e-3 is effectively 1-at-a-time; we loop to get 4 reliably
        size,
        quality,
        ...(style ? { style } : {}),
      });

      const url = response?.data?.[0]?.url;
      if (!url) throw new Error('DALL·E returned no image URL');
      return url;
    });
  });
}

/**
 * Generate image using Google Nano Banana (Gemini 2.5 Flash Image)
 * Production model for image generation (Vertex AI)
 */
async function generateWithNanoBananaPro(prompt) {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('Vertex AI not configured. Set GOOGLE_CLOUD_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS');
  }

  return runQueued('vertex', async () => {
    // pacing between queued calls so “4 images ASAP” still respects quotas
    await sleep(900);

    return withRetries('Nano Banana', async (attempt, maxAttempts) => {
      console.log('   🎯 Using Gemini 2.5 Flash Image (Nano Banana 🍌)');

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
      console.log('      attempt:', attempt, '/', maxAttempts);

      const response = await client.models.generateContent({
        model: dbgModel,
        contents: prompt,
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: {
            aspectRatio: '16:9',
          },
        },
      });

      const candidateCount = response?.candidates?.length ?? 0;
      console.log('   🔎 Vertex AI response debug:');
      console.log('      candidates:', candidateCount);
      if (response?.responseId) console.log('      responseId:', response.responseId);
      if (response?.requestId) console.log('      requestId:', response.requestId);
      if (response?.usageMetadata) console.log('      usageMetadata:', response.usageMetadata);

      if (!response?.candidates?.length) throw new Error('No candidates returned from Gemini 2.5 Flash Image');

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p?.inlineData?.data);
      console.log('      hasImagePart:', Boolean(imgPart?.inlineData?.data));

      if (!imgPart?.inlineData?.data) throw new Error('No image data found in Gemini 2.5 Flash Image response');

      const mimeType = imgPart.inlineData.mimeType || 'image/png';
      const base64Data = `data:${mimeType};base64,${imgPart.inlineData.data}`;
      const fileUrl = await saveBase64Image(base64Data);
      console.log('   📁 Saved Nano Banana Pro image to:', fileUrl);
      return fileUrl;
    });
  });
}

/**
 * Edit an existing image using Gemini 2.5 Flash Image.
 * Sends the source image + edit instructions; Gemini returns a modified version.
 * This is true image-to-image editing — the AI sees the original and modifies it.
 */
export async function editImageWithGemini(sourceImageUrl, editPrompt) {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('Vertex AI not configured. Set GOOGLE_CLOUD_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS');
  }

  return runQueued('vertex', async () => {
    await sleep(900);

    return withRetries('Gemini Edit', async (attempt, maxAttempts) => {
      console.log(`   ✏️ Gemini image edit (attempt ${attempt}/${maxAttempts})`);
      console.log(`   📷 Source image: ${sourceImageUrl}`);
      console.log(`   📝 Edit prompt: ${editPrompt.substring(0, 150)}...`);

      // Load the source image as base64
      let imageBase64;
      let mimeType = 'image/png';

      if (sourceImageUrl.startsWith('http')) {
        // Check if it's a local server URL pointing to a file on disk
        const localMatch = sourceImageUrl.match(/\/uploads\/generated\/(.+)$/);
        const isGcsUrl = sourceImageUrl.includes(`storage.googleapis.com/${GCS_BUCKET_NAME}/`);

        if (localMatch && !isGcsUrl) {
          // Try loading from local disk first
          const filepath = path.join(backendRoot, 'uploads', 'generated', localMatch[1]);
          if (fs.existsSync(filepath)) {
            const buffer = fs.readFileSync(filepath);
            imageBase64 = buffer.toString('base64');
            const ext = path.extname(localMatch[1]).slice(1);
            mimeType = ext === 'webp' ? 'image/webp' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
            console.log(`   📁 Loaded local file: ${filepath} (${mimeType})`);
          } else {
            // File not found locally, fetch from URL
            const resp = await fetch(sourceImageUrl);
            if (!resp.ok) throw new Error(`Failed to fetch source image: ${resp.status}`);
            const buf = Buffer.from(await resp.arrayBuffer());
            imageBase64 = buf.toString('base64');
            mimeType = resp.headers.get('content-type') || 'image/png';
            console.log(`   🌐 Fetched from URL (${mimeType})`);
          }
        } else {
          // GCS URL or external URL (e.g. DALL-E CDN) — fetch directly
          const resp = await fetch(sourceImageUrl);
          if (!resp.ok) throw new Error(`Failed to fetch source image: ${resp.status}`);
          const buf = Buffer.from(await resp.arrayBuffer());
          imageBase64 = buf.toString('base64');
          mimeType = resp.headers.get('content-type') || 'image/png';
          console.log(`   🌐 Fetched from ${isGcsUrl ? 'GCS' : 'external'} URL (${mimeType})`);
        }
      } else {
        throw new Error(`Unsupported image source: ${sourceImageUrl}`);
      }

      // Send image + edit prompt to Gemini
      const response = await client.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
              {
                text: editPrompt,
              },
            ],
          },
        ],
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: {
            aspectRatio: '16:9',
          },
        },
      });

      if (!response?.candidates?.length) throw new Error('No candidates returned from Gemini image edit');

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p?.inlineData?.data);

      if (!imgPart?.inlineData?.data) throw new Error('No image data in Gemini edit response');

      const resultMime = imgPart.inlineData.mimeType || 'image/png';
      const base64Data = `data:${resultMime};base64,${imgPart.inlineData.data}`;
      const fileUrl = await saveBase64Image(base64Data);
      console.log(`   ✅ Gemini edit complete, saved to: ${fileUrl}`);
      return fileUrl;
    });
  });
}

/**
 * Generate image using Flux 1.1 Pro via Replicate
 * Best prompt adherence for specific poses and compositions
 */
async function generateWithFluxPro(prompt, { aspectRatio = '16:9', outputFormat = 'webp' } = {}) {
  if (!replicateClient) {
    throw new Error('Replicate not configured. Set REPLICATE_API_TOKEN');
  }

  return runQueued('flux', async () => {
    // pacing between queued calls
    await sleep(500);

    return withRetries('Flux 1.1 Pro', async (attempt, maxAttempts) => {
      console.log(`   🌊 Using Flux 1.1 Pro via Replicate (attempt ${attempt}/${maxAttempts})`);

      const output = await replicateClient.run(
        'black-forest-labs/flux-1.1-pro',
        {
          input: {
            prompt: prompt,
            aspect_ratio: aspectRatio,
            output_format: outputFormat,
            output_quality: 90,
            safety_tolerance: 2, // 1-5, higher is more permissive
            prompt_upsampling: true, // Enhances prompt for better results
          }
        }
      );

      // Flux returns a URL directly (or array of URLs)
      const imageUrl = Array.isArray(output) ? output[0] : output;

      if (!imageUrl) {
        throw new Error('No image URL returned from Flux 1.1 Pro');
      }

      console.log(`   ✅ Flux 1.1 Pro generated image: ${imageUrl.substring(0, 60)}...`);

      // Download the image and save locally (Replicate URLs expire)
      try {
        const response = await fetch(imageUrl);
        if (!response.ok) throw new Error(`Failed to download Flux image: ${response.status}`);

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const base64 = buffer.toString('base64');
        const mimeType = outputFormat === 'webp' ? 'image/webp' : 'image/png';
        const base64Data = `data:${mimeType};base64,${base64}`;

        const localUrl = await saveBase64Image(base64Data);
        console.log('   📁 Saved Flux 1.1 Pro image:', localUrl);
        return localUrl;
      } catch (downloadErr) {
        console.log('   ⚠️ Could not save locally, returning Replicate URL (may expire):', downloadErr.message);
        return imageUrl;
      }
    });
  });
}

async function generateBatch({
  prompt,
  count = 4,
  prefer = ['dalle', 'vertex'], // order of attempts per image (DALL-E first, Vertex fallback)
  dalleOpts = {},
}) {
  const urls = [];
  const providers = [];

  console.log(`🖼️  generateBatch: generating ${count} image(s), provider preference: ${prefer.join(' → ')}`);

  for (let i = 0; i < count; i++) {
    let lastErr = null;
    console.log(`   📷 Image ${i + 1}/${count}: trying providers in order...`);

    for (const provider of prefer) {
      try {
        console.log(`   🔄 Attempting provider: ${provider}`);
        if (provider === 'dalle') {
          const url = await generateWithDalleQueued(prompt, dalleOpts);
          console.log(`   ✅ DALL-E succeeded for image ${i + 1}/${count}`);
          urls.push(url);
          providers.push('dalle');
          lastErr = null;
          break;
        }

        if (provider === 'vertex') {
          const url = await generateWithNanoBananaPro(prompt);
          console.log(`   ✅ Gemini/Vertex succeeded for image ${i + 1}/${count}`);
          urls.push(url);
          providers.push('vertex');
          lastErr = null;
          break;
        }

        if (provider === 'flux') {
          const url = await generateWithFluxPro(prompt);
          console.log(`   ✅ Flux 1.1 Pro succeeded for image ${i + 1}/${count}`);
          urls.push(url);
          providers.push('flux');
          lastErr = null;
          break;
        }
      } catch (e) {
        lastErr = e;
        console.log(`   ⚠️  Provider ${provider} failed for image ${i + 1}/${count}:`, e?.message || e);
      }
    }

    if (lastErr) {
      throw new Error(`All providers failed for image ${i + 1}/${count}: ${lastErr?.message || lastErr}`);
    }
  }

  return { urls, providers };
}

/* -------------------------------------------------------------------------- */
/*                                  NAIL ART                                  */
/* -------------------------------------------------------------------------- */

export async function generateNailArt(
  prompt,
  style = 'realistic',
  colors = [],
  skinAnalysis = null,
  numImages = 1
) {
  console.log('🎨 Generating nail art:', prompt);

  let nailBedColor = 'natural beige';
  if (skinAnalysis && skinAnalysis.skinTone) {
    const skinTone = skinAnalysis.skinTone.toLowerCase();
    const undertones = skinAnalysis.undertones?.toLowerCase() || '';

    if (skinTone.includes('fair') || skinTone.includes('light')) {
      nailBedColor = undertones.includes('cool') ? 'pale pink' : 'light peachy beige';
    } else if (skinTone.includes('medium') || skinTone.includes('tan')) {
      nailBedColor = undertones.includes('warm') ? 'warm tan' : 'medium beige';
    } else if (skinTone.includes('deep') || skinTone.includes('dark')) {
      nailBedColor = undertones.includes('cool') ? 'deep brown' : 'rich caramel brown';
    }

    console.log(`   Matching nail bed color to skin tone: ${skinTone} (${undertones}) → ${nailBedColor}`);
  }

  const enhancedPrompt = `luxury nail art design, almond-shaped nails, ${
    colors.length > 0 ? `${colors.slice(0, 4).join(' and ')} color palette` : 'elegant color palette'
  }, ${prompt}, elegant motifs on nails, rhinestones and crystal embellishments, high-end salon nail art, designed for ${nailBedColor} skin tone, clean nail focus, no hands holding objects, soft neutral background, sharp focus on nails, beautiful, polished, professional finish`;

  // "4 images ASAP but reliable" => call generateBatch with queue+retries
  // Prefer Gemini (Vertex) first for better quality, DALL-E as fallback
  const { urls } = await generateBatch({
    prompt: enhancedPrompt,
    count: Math.max(1, Number(numImages) || 1),
    prefer: ['flux', 'vertex', 'dalle'],
    dalleOpts: { size: '1024x1024', quality: 'hd' },
  });

  return urls.length === 1 ? urls[0] : urls;
}

/* -------------------------------------------------------------------------- */
/*                                  HENNA                                     */
/* -------------------------------------------------------------------------- */

function normalizeToArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

/**
 * Coverage intent rules (IMPORTANT, to match your UI expectations):
 * - "Full hand/foot" means BOTH sides when applicable:
 *    - Hands: palm + back of hand (front & back)
 *    - Feet: TOP of feet + ankle banding (NOT soles unless user explicitly asks for soles)
 * - "Extended (up to elbow/knee)" means:
 *    - Arms: palms+backs + BOTH sides of forearm up to elbow AND optionally just above elbow/blouse line when "bridal/full coverage"
 *    - Legs: TOP of feet + BOTH sides of lower leg/shin/calf up to knee
 */
function buildHennaShotPrompts({
  userPrompt,
  bodyParts,
  bodyPartDetails = {},
  styles,
  patterns,
  cultural,
  coverage,
  customCoverage,
  complexityLabel,
}) {
  console.log('   🖌️ buildHennaShotPrompts called with:');
  console.log(`      userPrompt: "${(userPrompt || '').substring(0, 100)}..."`);
  console.log(`      coverage: "${coverage}"`);
  console.log(`      customCoverage: "${customCoverage}"`);
  console.log(`      bodyParts: ${JSON.stringify(bodyParts)}`);
  console.log(`      bodyPartDetails: ${JSON.stringify(bodyPartDetails)}`);

  const promptLower = (userPrompt || '').toLowerCase();
  const customCoverageLower = (customCoverage || '').toLowerCase();
  const coverageLower = (coverage || '').toLowerCase();

  // Detect dense/full coverage keywords from user's text or custom coverage
  const wantsDenseCoverage =
    promptLower.includes('no gap') ||
    promptLower.includes('no gaps') ||
    promptLower.includes('full coverage') ||
    promptLower.includes('dense') ||
    promptLower.includes('bridal') ||
    promptLower.includes('heavy') ||
    promptLower.includes('intricate') ||
    promptLower.includes('filled') ||
    promptLower.includes('complete coverage') ||
    customCoverageLower.includes('no gap') ||
    customCoverageLower.includes('no gaps') ||
    customCoverageLower.includes('dense') ||
    customCoverageLower.includes('full') ||
    coverageLower === 'dense' ||
    coverageLower === 'bridal_full';

  // Flatten bodyPartDetails into a searchable string
  const allDetailsFlat = Object.values(bodyPartDetails || {}).flat().join(' ').toLowerCase();

  const wantsWeddingScene =
    promptLower.includes('tamil brahmin wedding') ||
    promptLower.includes('tamil brahmin') ||
    promptLower.includes('wedding scene') ||
    promptLower.includes('bride and groom');

  const wantsSoles =
    promptLower.includes('sole') ||
    promptLower.includes('soles') ||
    promptLower.includes('bottom of foot') ||
    allDetailsFlat.includes('sole');

  const wantsBackOfHand =
    promptLower.includes('back of hand') ||
    promptLower.includes('back of hands') ||
    allDetailsFlat.includes('back_of_hand') ||
    allDetailsFlat.includes('full_hand');

  const wantsPalm =
    promptLower.includes('palm') ||
    allDetailsFlat.includes('palm') ||
    allDetailsFlat.includes('full_hand');

  const wantsKnee =
    promptLower.includes('knee') ||
    customCoverageLower.includes('knee') ||
    coverageLower.includes('knee') ||
    allDetailsFlat.includes('up_to_knee');

  const wantsBlouseLine =
    promptLower.includes('blouse') ||
    promptLower.includes('sleeve') ||
    customCoverageLower.includes('blouse') ||
    customCoverageLower.includes('sleeve') ||
    allDetailsFlat.includes('up_to_blouse_line') ||
    allDetailsFlat.includes('up_to_shoulder');

  const wantsShoulder =
    promptLower.includes('shoulder') ||
    allDetailsFlat.includes('up_to_shoulder');

  const isBridalHeavy =
    (complexityLabel || '').toLowerCase().includes('full') ||
    (complexityLabel || '').toLowerCase().includes('bridal') ||
    coverageLower.includes('bridal') ||
    (styles || []).some((s) => String(s).toLowerCase().includes('bridal'));

  const styleText = styles.length ? styles.join(', ') : '';
  const patternText = patterns.length ? patterns.join(', ') : '';

  // Build coverage/density instruction - this is CRITICAL for the AI to understand
  let densityInstruction = '';

  // If user explicitly requested dense/no-gap coverage in their text, prioritize that
  console.log(`      wantsDenseCoverage: ${wantsDenseCoverage}`);
  if (wantsDenseCoverage) {
    densityInstruction = `CRITICAL COVERAGE REQUIREMENT: MAXIMUM DENSITY - absolutely NO GAPS between patterns, NO negative space, NO visible skin between henna elements. Every area must be filled with ultra-fine intricate patterns. This is a DENSE/FULL coverage design where patterns touch and interlock with zero spacing.`;
    console.log(`      📌 Using DENSE coverage instruction`);
  } else if (customCoverage?.trim()) {
    densityInstruction = `CRITICAL COVERAGE REQUIREMENT: ${customCoverage.trim()}`;
  } else if (coverage) {
    const coverageMap = {
      'minimal': 'SPARSE coverage - light patterns with LOTS of visible skin/negative space between designs',
      'moderate': 'MODERATE coverage - balanced mix of henna patterns and negative space',
      'dense': 'DENSE/FULL coverage - heavily filled patterns with MINIMAL negative space, every area filled with intricate details, NO GAPS between patterns',
      'bridal_full': 'MAXIMUM BRIDAL DENSITY - absolutely NO gaps, NO negative space, EVERY millimeter covered with ultra-fine intricate patterns, traditional bridal full coverage style'
    };
    densityInstruction = `CRITICAL COVERAGE REQUIREMENT: ${coverageMap[coverage] || coverage}`;
  }

  const coverageText = densityInstruction;

  // Extra reinforcement for dense coverage in each shot
  const denseReinforcement = wantsDenseCoverage
    ? ' DENSITY: NO GAPS, NO NEGATIVE SPACE, patterns touch and interlock continuously.'
    : '';

  const sceneText = wantsWeddingScene
    ? `CRITICAL: Include a Tamil Brahmin wedding story element inside the mehndi (NOT random jewelry): subtle mandapam/temple pillar details, thali (mangalsutra) motif, sacred fire (homam) iconography, lotus, kalasham, small but readable bride+groom portrait panels where requested. Keep the art as MEHNDI linework (henna), not a standalone photo collage.`
    : '';

  // Condensed quality guards to stay under DALL-E's 4000 char limit
  const qualityGuards = `
REQUIREMENTS: EXACTLY TWO matching body parts (2 hands/feet/legs), 5 fingers per hand, 5 toes per foot. REALISTIC COLOR PHOTO on REAL HUMAN SKIN with natural skin tones and dark reddish-brown henna stain. Professional DSLR macro photography, 8K resolution, razor-sharp crisp linework, dense intricate patterns. FORBIDDEN: NO black-and-white, NO grayscale, NO illustrations, NO jewelry unless requested, NO paper/fabric surfaces, NO colored overlays or cartoon characters within the design area, NO blue/green/yellow/non-henna colors inside the henna design, NO 3D objects, NO painted illustrations, NO stickers pasted on the skin. Every motif must be rendered IN HENNA STAIN (dark reddish-brown line-work) as stylized traditional illustrations integrated into the pattern — never as separate colored objects.`;

  // Base prompt header - emphasize REALISTIC COLOR PHOTO and specific motifs
  const motifInstruction = patternText
    ? `Incorporate these motifs AS PART OF THE HENNA LINE-WORK ITSELF, drawn in the same dark reddish-brown henna stain as the rest of the design: ${patternText}. These must be stylized traditional henna illustrations — NOT separate colored objects, NOT painted illustrations, NOT 3D renderings, NOT cartoon overlays. Render every motif as flat henna stain line-art, seamlessly integrated into the surrounding intricate patterns.`
    : 'Include intricate traditional motifs (paisley, mandala, floral, peacock, jaali) — all rendered as henna stain line-work, never as colored overlays.';

  const base = `REALISTIC COLOR PHOTOGRAPH of professional mehndi/henna art on REAL HUMAN SKIN with NATURAL SKIN TONES. ${sceneText} Style: ${cultural}${styleText ? `, ${styleText}` : ''}.
${motifInstruction}
User request: ${userPrompt}. ${coverageText}. Complexity: ${complexityLabel || 'highly intricate bridal'}. ${qualityGuards}`;

  const shots = [];

  // HANDS
  if (bodyParts.some((p) => p.toLowerCase().includes('hand'))) {
    // Check what specific hand areas user wants
    const handDetails = bodyPartDetails?.hands || [];
    console.log(`   🖐️ Hand details from bodyPartDetails: ${JSON.stringify(handDetails)}`);
    console.log(`   🖐️ allDetailsFlat: "${allDetailsFlat}"`);

    const wantsOnlyPalm = handDetails.includes('palm') && !handDetails.includes('back_of_hand') && !handDetails.includes('full_hand');
    const wantsOnlyBack = handDetails.includes('back_of_hand') && !handDetails.includes('palm') && !handDetails.includes('full_hand');
    const wantsBothSides = handDetails.includes('full_hand') || (wantsPalm && wantsBackOfHand) || handDetails.length === 0;

    console.log(`   🖐️ wantsOnlyPalm: ${wantsOnlyPalm}, wantsOnlyBack: ${wantsOnlyBack}, wantsBothSides: ${wantsBothSides}`);

    // Generate palm shot if requested or default (full hand)
    console.log(`   🖐️ Will generate PALM shot: ${!wantsOnlyBack}`);
    if (!wantsOnlyBack) {
      // Palm view: explicitly describe as palm-reading pose, NOT a nail photo
      // CRITICAL: Emphasize EXACTLY 2 hands - no more, no less
      shots.push(
        `${base} SUBJECT: EXACTLY TWO HUMAN HANDS (left and right) IN PALM-READING POSE.
CRITICAL COUNT: ONLY 2 HANDS TOTAL - one left hand and one right hand. NOT 3 hands, NOT 4 hands - EXACTLY 2.
POSE: Open palms facing UP toward camera, like showing a fortune teller your palm lines. Hands placed side by side symmetrically.
The viewer sees: PALM CREASES (heart line, life line, head line), soft inner palm skin, finger pads.
The viewer does NOT see: fingernails (they face DOWN away from camera).
HENNA PLACEMENT: Beautiful intricate mehndi on INNER PALM surfaces - fingertip caps, central mandala, paisley fills, wrist band.${denseReinforcement}
COMPOSITION: EXACTLY 2 hands (1 left + 1 right), 5 fingers each, palms up, elegant neutral background.
NOT a manicure photo - palms facing UP showing palm lines.`
      );
    }

    // Generate back of hand shot if requested or default (full hand)
    console.log(`   🖐️ Will generate BACK OF HAND shot: ${!wantsOnlyPalm}`);
    if (!wantsOnlyPalm) {
      // CRITICAL: Models default to palm-up when they hear "henna" + "hands".
      // Anchor the pose with unmistakable physical cues: visible FINGERNAILS, KNUCKLES,
      // TENDONS, and the back of the wrist (where a watch sits). Lead with the pose,
      // mention henna only AFTER the camera/anatomy is locked in. Hard-ban palm cues.
      shots.push(
        `${base} PHOTOGRAPH OF THE BACK (DORSAL SIDE) OF TWO HUMAN HANDS.

ANATOMY VISIBLE TO CAMERA (this is what defines the shot):
- FINGERNAILS on all 10 fingers, clearly visible, facing the lens
- KNUCKLE BONES and finger joints raised and visible
- HAND TENDONS and slight VEINS across the back of the hand
- HAIR FOLLICLES on the skin (back of hand has hair, palms do not)
- The BACK of the WRIST (where a wristwatch would sit), NOT the inner wrist

ABSOLUTELY NOT VISIBLE (these would mean the wrong side):
- NO palm lines, NO heart line, NO life line, NO head line
- NO palm creases, NO soft inner-palm skin, NO finger pads
- NO cupped or open-palm pose
- The palms are FACING THE GROUND, hidden from camera

POSE: Both hands laid FLAT with the BACK SIDE UP, like resting hands on a table for a manicure photo, fingers gently extended, side by side.

HENNA: Intricate mehndi applied to the DORSAL (top) skin surface — flowing from fingernails over the knuckles and down to the back of the wrist. Central motif on the back of each hand.${denseReinforcement}

COUNT: Exactly 2 hands total (1 left + 1 right), 5 fingers each, 10 fingernails visible.
BACKGROUND: Elegant neutral.
NEGATIVE: not palm-up, not palm reading, not fortune teller pose, no palm lines.`
      );
    }
  }

  // ARMS
  if (bodyParts.some((p) => p.toLowerCase().includes('arm'))) {
    // Check arm detail selections
    const armDetails = bodyPartDetails?.arms || [];

    // Determine arm extent based on user selections
    let armExtent = 'up to elbow';
    let armExtentDescription = 'from wrist to elbow (forearm only)';

    if (wantsBlouseLine || armDetails.includes('up_to_blouse_line')) {
      armExtent = 'extending from wrist all the way to UPPER ARM, covering ENTIRE FOREARM AND BICEP, stopping at the BLOUSE SLEEVE LINE';
      armExtentDescription = 'CRITICAL: The mehndi must cover the ENTIRE ARM - starting at wrist, continuing past elbow WITHOUT STOPPING, all the way up the bicep/upper arm to where a sleeveless blouse would end (about 2/3 up the upper arm). This is EXTENDED BRIDAL COVERAGE - NOT just forearm.';
    } else if (wantsShoulder || armDetails.includes('up_to_shoulder')) {
      armExtent = 'extending from wrist all the way to SHOULDER, covering ENTIRE ARM';
      armExtentDescription = 'CRITICAL: The mehndi must cover the COMPLETE ARM - wrist to shoulder, including full forearm, full bicep, and upper arm. This is MAXIMUM BRIDAL COVERAGE.';
    } else if (armDetails.includes('up_to_elbow') || (isBridalHeavy && coverageLower.includes('extended'))) {
      armExtent = 'up to elbow';
      armExtentDescription = 'from wrist to elbow (forearm only)';
    }

    // Check if user wants specific arm sides
    const wantsInnerArm = armDetails.includes('inner_forearm') || armDetails.includes('full_forearm') || armDetails.length === 0;
    const wantsOuterArm = armDetails.includes('outer_forearm') || armDetails.includes('full_forearm') || armDetails.length === 0;

    if (wantsInnerArm) {
      shots.push(
        `${base} SUBJECT: TWO HUMAN ARMS showing INNER FOREARMS with mehndi ${armExtent}.
${armExtentDescription}
MEHNDI DESIGN: Continuous elaborate bridal henna starting at wrist and flowing upward with large central motifs (peacocks, elephants, paisley mandalas), intricate fill patterns, decorative bands at joints, NO bare skin patches.${denseReinforcement}
CAMERA ANGLE: Front view of both arms extended forward, inner forearms/palms facing camera, showing the full length of coverage.
COMPOSITION: Two complete arms visible, skin tone clearly shown, mehndi patterns vivid and detailed. NO jewelry, NO sleeves.`
      );
    }

    if (wantsOuterArm) {
      shots.push(
        `${base} SUBJECT: TWO HUMAN ARMS showing OUTER FOREARMS/BACKS OF ARMS with mehndi ${armExtent}.
${armExtentDescription}
MEHNDI DESIGN: Continuous elaborate bridal henna on outer arm surfaces, complementary patterns with flowing vines, floral chains, geometric borders at elbow/upper arm, elegant cohesive design.${denseReinforcement}
CAMERA ANGLE: Back/outer view of both arms extended, showing outer forearm and back of arm surfaces, displaying full coverage length.
COMPOSITION: Two complete arms visible from outer perspective, mehndi clearly visible from wrist upward. NO jewelry, NO sleeves.`
      );
    }
  }

  // FEET / LEGS
  if (bodyParts.some((p) => p.toLowerCase().includes('feet') || p.toLowerCase().includes('foot') || p.toLowerCase().includes('leg'))) {
    const isExtendedToKnee = wantsKnee || (coverage || '').toLowerCase().includes('extended');
    const legExtent = isExtendedToKnee ? 'up to KNEE' : 'up to mid-calf';
    const legExtentDescription = isExtendedToKnee
      ? 'CRITICAL: The mehndi must extend from the TOES all the way up to the KNEE, covering the entire lower leg. This is EXTENDED BRIDAL LEG COVERAGE - not just feet and ankles, but the FULL SHIN/CALF up to knee level.'
      : 'Mehndi extends from toes up the ankle and mid-calf area.';

    shots.push(
      `${base} SUBJECT: TWO HUMAN FEET and LOWER LEGS showing TOP OF FEET and FRONT OF SHINS with mehndi ${legExtent}.
${legExtentDescription}
MEHNDI DESIGN: Elaborate bridal henna starting at toes (5 toes each foot with detailed patterns), covering entire top of foot, flowing through ankle bands, continuing up the shin/front of lower leg with large paisley motifs, mandalas, floral vines.${denseReinforcement}
CAMERA ANGLE: Top-down angled view showing both feet and lower legs from front, displaying full vertical coverage from toes ${isExtendedToKnee ? 'to knees' : 'to mid-calf'}.
COMPOSITION: Two complete feet and lower legs visible, mehndi patterns clear and continuous. NO jewelry, NO anklets.`
    );
    shots.push(
      `${base} SUBJECT: TWO HUMAN LOWER LEGS showing BACK OF CALVES with mehndi ${legExtent}.
${legExtentDescription}
MEHNDI DESIGN: Continuous bridal henna on back of calves with flowing vine patterns, paisley chains, geometric decorative bands, elegant ankle cuffs, cohesive design flowing upward.${denseReinforcement}
CAMERA ANGLE: Back view of both lower legs from heels ${isExtendedToKnee ? 'up to knees' : 'to mid-calf'}, showing calf muscles and ankle area.
COMPOSITION: Two legs visible from behind, mehndi clearly visible on calf surfaces. NO anklets.`
    );

    if (wantsSoles) {
      shots.push(
        `${base} SUBJECT: TWO HUMAN FEET showing SOLES (bottom surfaces of feet).
MEHNDI DESIGN: Dense intricate bridal patterns covering entire sole - toe pads (5 toes each), ball of foot, arch, and heel with central mandala on heel.${denseReinforcement}
CAMERA ANGLE: Bottom-up view looking at soles, both feet positioned side by side or slightly overlapping.
COMPOSITION: Clear view of both foot soles, all patterns visible. NO jewelry.`
      );
    }
  }

  // If user chose only one body part, keep at least 1–2 shots. For "4 images ASAP", we'll take the first 4.
  if (shots.length === 0) {
    shots.push(`${base} SUBJECT: ${userPrompt}. Close-up, ultra-detailed mehndi photograph.`);
  }

  console.log(`      📸 Generated ${shots.length} shot prompts`);
  shots.forEach((shot, i) => {
    // Log just the view type from each shot
    const viewMatch = shot.match(/SUBJECT:\s*([^.]+)/);
    console.log(`         Shot ${i + 1}: ${viewMatch ? viewMatch[1].substring(0, 60) : 'unknown view'}...`);
  });

  return shots;
}

export async function generateHennaDesign(
  prompt,
  bodyPart,
  style,
  patterns = [],
  cultural = 'traditional',
  coverage = '',
  customCoverage = '',
  numImages = 1,
  complexityLabel = 'intricate',
  bodyPartDetails = {},
  preferProviders = null, // e.g. ['flux'] to force Flux, null = default order
  { rawPrompt = false } = {} // when true, skip buildHennaShotPrompts — used for customization
) {
  console.log('🎨 Generating henna design:', { bodyPart, style, cultural, coverage, numImages, bodyPartDetails, rawPrompt });

  let promptsToGenerate;

  if (rawPrompt) {
    // Customization mode: send the prompt almost as-is with minimal quality guards
    // The caller (buildCustomizedPrompt) already composed the full instruction
    const qualityGuards = `REALISTIC COLOR PHOTOGRAPH on REAL HUMAN SKIN with natural skin tones and dark reddish-brown henna stain. Professional photography, high resolution, sharp crisp linework. NO black-and-white, NO grayscale, NO illustrations.`;
    promptsToGenerate = [`${prompt}\n\n${qualityGuards}`];
    console.log('   🎯 Raw prompt mode (customization) — bypassing shot prompt builder');
  } else {
    const bodyParts = normalizeToArray(bodyPart);
    const styles = normalizeToArray(style);
    const motifs = normalizeToArray(patterns);

    // IMPORTANT semantics:
    // - Full hand/foot implies BOTH sides (hands: palm+back; feet: top-of-foot by default)
    // - Extended implies arms to elbow/blouse line; legs to knee
    // - bodyPartDetails contains granular user selections (e.g., {hands: ['palm', 'back_of_hand'], arms: ['up_to_blouse_line']})
    const shotPrompts = buildHennaShotPrompts({
      userPrompt: prompt,
      bodyParts: bodyParts.length ? bodyParts : ['hands'],
      bodyPartDetails,
      styles,
      patterns: motifs,
      cultural,
      coverage,
      customCoverage,
      complexityLabel,
    });

    // If numImages is not specified (or is 1), auto-determine based on body parts selected
    // For full bridal coverage with hands+arms+feet, we want all the different angle shots
    let targetCount = Math.max(1, Number(numImages) || 1);

    // Auto-expand to cover all shot angles if user selected multiple body parts or full coverage
    if (targetCount === 1 && shotPrompts.length > 1) {
      // User didn't specify count but we have multiple shots for different body parts/angles
      // Generate all the unique shots (palms, backs, arms, feet, etc.)
      // No artificial cap - generate images for all requested body parts/views
      targetCount = shotPrompts.length;
      console.log(`   📸 Auto-expanding to ${targetCount} images for full coverage (${shotPrompts.length} shots available)`);
    }

    // If user asks for specific count, we generate different *shots* (not same design everywhere).
    // We cap to available unique shots; if they ask for more, we cycle with small variations.
    promptsToGenerate = [];
    for (let i = 0; i < targetCount; i++) {
      const baseShot = shotPrompts[i % shotPrompts.length];
      // Small controlled variance so repeated shots aren't identical (short to stay under DALL-E 4000 char limit)
      const variant = i > 0 ? ' Vary pattern layout from previous images.' : '';
      promptsToGenerate.push(`${baseShot}${variant}`);
    }
  }

  const urls = [];
  const usedProviders = [];
  for (let i = 0; i < promptsToGenerate.length; i++) {
    const p = promptsToGenerate[i];

    // per-image provider fallback with queue+retries
    // Use caller-specified providers if given, else default order
    const providerOrder = preferProviders || ['vertex', 'flux', 'dalle'];
    const { urls: batchUrls, providers: batchProviders } = await generateBatch({
      prompt: p,
      count: 1,
      prefer: providerOrder,
      // Wider is better for arms/legs; DALL·E supports 1792x1024 nicely for sleeves.
      dalleOpts: { size: '1792x1024', quality: 'hd', style: 'natural' },
    });

    urls.push(batchUrls[0]);
    usedProviders.push(batchProviders[0]);
  }

  // Return provider info alongside URLs so callers can store it
  const provider = usedProviders[0]; // primary provider used
  if (urls.length === 1) {
    return { url: urls[0], provider };
  }
  return { urls, providers: usedProviders, provider };
}

/* -------------------------------------------------------------------------- */
/*                                  MOODBOARD                                 */
/* -------------------------------------------------------------------------- */

export async function generateMoodboard(recommendations, analysis) {
  try {
    const prompt = `Create a beautiful fashion moodboard collage featuring: ${analysis.styleClassification} style outfit in ${analysis.colorPalette.primary.join(
      ', '
    )} colors, with ${recommendations.jewelry?.necklace?.name}, ${recommendations.makeup?.lips?.color} lipstick, ${
      recommendations.hair?.styles?.[0]?.name
    } hairstyle, styled for ${analysis.occasion}, high-end fashion photography, clean layout, Pinterest style moodboard`;

    const url = await generateWithDalleQueued(prompt, { size: '1024x1024', quality: 'hd' });
    return url;
  } catch (error) {
    console.error('❌ Moodboard generation error:', error);
    return null;
  }
}

// Re-export shared utilities
export { saveBase64Image, withRetries, runQueued, isRetryable };

/**
 * Generate a one-off reference image using the cheapest available provider.
 *
 * Priority: Vertex (Gemini 2.5 Flash Image) → Flux 1.1 Pro → DALL-E 3.
 *
 * Vertex is ~$0.001/img vs Flux ~$0.03-0.05 vs DALL-E $0.08. At scale
 * (e.g. 6 outfit heroes × 10K users) the difference is $120 vs $2,400/mo.
 * Vertex also saves to GCS natively with no download/re-upload hop.
 *
 * Returns a public URL or null on total failure.
 */
export async function generateReferenceImage(prompt, { aspectRatio = '1:1' } = {}) {
  // --- Try Vertex first (cheapest, fastest, native GCS) ---
  try {
    const url = await generateWithNanoBananaPro(prompt);
    if (url) return url;
  } catch (vertexErr) {
    console.warn('generateReferenceImage: Vertex failed, trying Flux:', vertexErr.message);
  }

  // --- Fallback to Flux (reliable, mid-cost) ---
  try {
    const url = await generateWithFluxPro(prompt, { aspectRatio });
    if (url) return url;
  } catch (fluxErr) {
    console.warn('generateReferenceImage: Flux failed, trying DALL-E:', fluxErr.message);
  }

  // --- Last resort: DALL-E 3 (most expensive but most prompt-faithful) ---
  try {
    const size = aspectRatio === '1:1' ? '1024x1024' : '1024x1792';
    const url = await generateWithDalleQueued(prompt, { size, quality: 'standard' });
    if (url) return url;
  } catch (dalleErr) {
    console.warn('generateReferenceImage: all providers failed:', dalleErr.message);
  }

  return null;
}
