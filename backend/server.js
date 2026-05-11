import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createClient } from 'redis';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure uploads directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const generatedDir = path.join(uploadsDir, 'generated');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(generatedDir)) {
  fs.mkdirSync(generatedDir, { recursive: true });
}


// Load environment variables FIRST
dotenv.config();

// ========================================
// GOOGLE CLOUD CREDENTIALS BOOTSTRAP
// ========================================
// On hosts like Railway we can't mount a credentials file, so we accept
// the service-account JSON as an env var and write it to a temp file,
// then point GOOGLE_APPLICATION_CREDENTIALS at it so the Google SDKs work.
if (process.env.GOOGLE_CREDENTIALS_JSON) {
  try {
    const credsPath = path.join(__dirname, 'google-credentials-runtime.json');
    fs.writeFileSync(credsPath, process.env.GOOGLE_CREDENTIALS_JSON, { mode: 0o600 });
    process.env.GOOGLE_APPLICATION_CREDENTIALS = credsPath;
    console.log('☁️  Google credentials loaded from GOOGLE_CREDENTIALS_JSON env var');
  } catch (err) {
    console.error('❌ Failed to write Google credentials from env var:', err.message);
  }
}

// Fail fast if required environment variables are missing
const requiredEnv = ['JWT_SECRET', 'MONGODB_URI', 'REDIS_URL'];
const missing = requiredEnv.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('❌ Missing required environment variables:', missing.join(', '));
  console.error('ℹ️  Copy backend/.env.example to backend/.env and set these values.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

// ========================================
// TRUST PROXY (Required for Railway/Heroku/etc)
// ========================================
app.set('trust proxy', 1);

// ========================================
// SECURITY MIDDLEWARE
// ========================================

// Helmet for security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  crossOriginEmbedderPolicy: false, // Allow embedded content
}));

// Global rate limiter (prevent DDoS).
// Dev gets 10x headroom so active testing doesn't burn through the bucket.
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per 15 minutes per IP
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 5 login attempts per 15 minutes
  skipSuccessfulRequests: true,
});

// Export auth limiter for use in routes
export { authLimiter };

// ========================================
// CORS CONFIGURATION
// ========================================
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'https://glimmr-prod.vercel.app',
  'https://glimmr-prod-86bqrwipw-glimmr.vercel.app',
  'https://glimmrapp.com',
  'https://www.glimmrapp.com'
];

// Add production origins from environment variable
if (process.env.ALLOWED_ORIGINS) {
  const productionOrigins = process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim());
  allowedOrigins.push(...productionOrigins);
}

console.log('🔐 CORS Allowed Origins:', allowedOrigins);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1 || (origin && origin.includes('vercel.app'))){
      callback(null, true);
    } else {
      console.warn('❌ CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 600 // Cache preflight for 10 minutes
}));

// Handle preflight requests explicitly
app.options('*', cors());

// Body parsing middleware (AFTER CORS)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files from uploads directory with CORS headers
const uploadsPath = path.join(__dirname, 'uploads');
console.log('📁 Serving static files from:', uploadsPath);
app.use('/uploads', (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(uploadsPath));

// Request logging middleware (helpful for debugging)
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// ========================================
// DATABASE CONNECTIONS
// ========================================

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => {
    console.error('❌ MongoDB Error:', err.message);
    console.log('⚠️  Make sure MongoDB is running:');
    console.log('   docker ps | grep mongo');
    console.log('   If not running: docker start glimmr-mongodb');
  });

// Connect to Redis
let redisClient;
try {
  redisClient = createClient({
    url: process.env.REDIS_URL,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          console.log('⚠️  Redis reconnection limit reached. Running without cache.');
          return false; // Stop reconnecting after 10 attempts
        }
        return Math.min(retries * 100, 3000);
      },
      tls: process.env.REDIS_URL?.includes('upstash.io') // Enable TLS for Upstash
    }
  });

  redisClient.on('error', (err) => {
    // Silently handle errors - Redis is optional for caching
  });

  redisClient.on('connect', () => {
    console.log('✅ Redis Connected');
  });

  await redisClient.connect();
} catch (error) {
  console.warn('⚠️  Redis unavailable. Running without cache (slower but functional).');
  redisClient = null;
}

// Export Redis client
export { redisClient };

// ========================================
// INITIALIZE AI PROVIDERS
// ========================================

// Initialize AI provider configurations and system settings
async function initializeAIProviders() {
  try {
    const AIProviderConfig = (await import('./models/AIProviderConfig.js')).default;
    await AIProviderConfig.initializeDefaults();
  } catch (error) {
    console.error('⚠️  Failed to initialize AI providers:', error.message);
  }
}

async function initializeSystemSettings() {
  try {
    const SystemSettings = (await import('./models/SystemSettings.js')).default;
    await SystemSettings.initializeDefaults();
    console.log('✅ System settings initialized');
  } catch (error) {
    console.error('⚠️  Failed to initialize system settings:', error.message);
  }
}

// Initialize on startup
initializeAIProviders();
initializeSystemSettings();

// ========================================
// ROUTES
// ========================================

// Health check endpoint (NO AUTH REQUIRED)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: '🎉 Glimmr Backend is Running!',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    services: {
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      redis: redisClient?.isOpen ? 'connected' : 'disconnected'
    }
  });
});

// Import routes
import authRoutes from './routes/auth.js';
import analysisRoutes from './routes/analysis.js';
import recommendationRoutes from './routes/recommendations.js';
import userRoutes from './routes/user.js';
import adminRoutes from './routes/admin.js';
import nailsRoutes from './routes/nails.js';
import hennaRoutes from './routes/henna.js';
import hairdoRoutes from './routes/hairdo.js';
import ratingsRoutes from './routes/ratings.js';
import legalRoutes from './routes/legal.js';

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/user', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/nails', nailsRoutes);
app.use('/api/henna', hennaRoutes);
app.use('/api/hairdo', hairdoRoutes);
app.use('/api/ratings', ratingsRoutes);
app.use('/', legalRoutes);

// ========================================
// ERROR HANDLERS
// ========================================

// 404 handler - only for API routes, not static files
app.use('/api/*', (req, res) => {
  console.log('❌ 404 - API route not found:', req.method, req.originalUrl);
  res.status(404).json({
    success: false,
    message: 'API route not found',
    path: req.originalUrl,
    method: req.method,
    availableRoutes: [
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET  /api/auth/me',
      'GET  /api/health'
    ]
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { 
      stack: err.stack,
      error: err 
    })
  });
});

// ========================================
// START SERVER
// ========================================

app.listen(PORT, () => {
  console.log('');
  console.log('═══════════════════════════════════════════════════');
  console.log('🚀 Glimmr Backend Server Started Successfully!');
  console.log('═══════════════════════════════════════════════════');
  console.log(`📡 API Server:    http://localhost:${PORT}`);
  console.log(`🏥 Health Check:  http://localhost:${PORT}/api/health`);
  console.log(`🔐 Auth Endpoint: http://localhost:${PORT}/api/auth/*`);
  console.log(`🌍 Environment:   ${process.env.NODE_ENV}`);
  console.log('═══════════════════════════════════════════════════');
  console.log('');
  console.log('📚 Available Routes:');
  console.log('  POST /api/auth/register  - Register new user');
  console.log('  POST /api/auth/login     - Login user');
  console.log('  GET  /api/auth/me        - Get current user');
  console.log('  GET  /api/health         - Health check');
  console.log('');
  console.log('🔍 Watching for requests...');
  console.log('');
});

// ========================================
// GRACEFUL SHUTDOWN
// ========================================

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  
  if (redisClient) {
    await redisClient.quit();
    console.log('✅ Redis connection closed');
  }
  
  await mongoose.connection.close();
  console.log('✅ MongoDB connection closed');
  
  process.exit(0);
});