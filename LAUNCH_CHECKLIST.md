# 🚀 Glimmr Launch Security & Readiness Checklist

## 🔴 CRITICAL - MUST FIX BEFORE LAUNCH

### 1. **API Key Security** ⚠️⚠️⚠️
- [ ] **REGENERATE ALL API KEYS** (current keys were exposed)
  - [ ] OpenAI API key: https://platform.openai.com/api-keys
  - [ ] Anthropic API key: https://console.anthropic.com/
  - [ ] Perplexity API key: https://www.perplexity.ai/settings/api
  - [ ] Google Gemini API key: https://makersuite.google.com/app/apikey
  - [ ] RapidAPI key: https://rapidapi.com/hub
  
- [ ] **Generate NEW JWT_SECRET**
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```

- [ ] **Update .env with new keys**
- [ ] **Verify .env is NOT in git** ✅ (Already done)
- [ ] **Never share .env file again**

### 2. **Production Environment Variables**
Create a `.env.production` file with:
```env
NODE_ENV=production
PORT=5001

# Database (use production MongoDB Atlas or similar)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/glimmr?retryWrites=true&w=majority
REDIS_URL=redis://production-redis-host:6379

# JWT Secret (64 char minimum in production)
JWT_SECRET=<GENERATE_NEW_SECRET>

# AI API Keys
GEMINI_API_KEY=<YOUR_KEY>
PERPLEXITY_API_KEY=<YOUR_KEY>
OPENAI_API_KEY=<YOUR_KEY>
ANTHROPIC_API_KEY=<YOUR_KEY>

# Amazon Affiliate
RAPIDAPI_KEY=<YOUR_KEY>
AMAZON_AFFILIATE_TAG=glimmr25-20

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=/var/uploads/

# CORS - Add your production domain
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

### 3. **Database Security**
- [ ] **MongoDB**:
  - [ ] Use MongoDB Atlas (not local MongoDB)
  - [ ] Enable authentication
  - [ ] Whitelist only your server IP
  - [ ] Use connection pooling (already configured)
  - [ ] Enable SSL/TLS connection

- [ ] **Redis**:
  - [ ] Use Redis Cloud or secure Redis instance
  - [ ] Require password authentication
  - [ ] Bind to specific IP (not 0.0.0.0)

### 4. **Input Validation** ✅ (Partially Done)
- [x] Email validation (Joi schema)
- [x] Password minimum length (6 chars)
- [x] File upload size limits (10MB)
- [ ] **ADD**: Stronger password requirements (8+ chars, special chars)
- [ ] **ADD**: Email rate limiting on registration
- [ ] **ADD**: CAPTCHA on registration/login (optional but recommended)

### 5. **Authentication & Authorization**
- [x] Password hashing with bcrypt ✅
- [x] JWT tokens ✅
- [x] Token expiration (currently set to 7 days)
- [ ] **RECOMMENDED**: Shorter token expiry (1 day) + refresh tokens
- [ ] **ADD**: Admin-only routes protection (partially done)
- [ ] **ADD**: Session management (logout, invalidate tokens)

### 6. **Rate Limiting** ✅ (Added, but needs tuning)
Current limits:
- ✅ Global: 100 requests per 15 min per IP
- ✅ Auth: 5 attempts per 15 min per IP
- ✅ Analysis: 10 per day per user (Redis-based)

**Recommended Adjustments**:
- [ ] Lower global limit in production: 50 per 15 min
- [ ] Add rate limit for recommendations endpoint
- [ ] Add rate limit for file uploads (separate from analysis)

### 7. **File Upload Security**
- [x] File size limit (10MB) ✅
- [x] File type validation (images only) ✅
- [ ] **ADD**: Virus scanning (ClamAV or cloud service)
- [ ] **ADD**: Content validation (verify it's actually an image)
- [ ] **ADD**: Sanitize filenames
- [ ] **CHANGE**: Store files on S3/CloudFlare instead of local disk

### 8. **Error Handling**
- [ ] **CRITICAL**: Never expose stack traces in production
- [ ] **ADD**: Generic error messages to users
- [ ] **ADD**: Detailed error logging to monitoring service
- [ ] **REMOVE**: Console.log API keys or sensitive data

### 9. **CORS Configuration**
- [x] Localhost origins for development ✅
- [ ] **UPDATE**: Add production domain(s)
- [ ] **VERIFY**: credentials: true is needed
- [ ] **VERIFY**: No wildcard (*) origins in production

### 10. **HTTPS/SSL**
- [ ] **REQUIRED**: Use HTTPS in production
- [ ] **REQUIRED**: SSL certificate (Let's Encrypt free)
- [ ] **ADD**: Redirect HTTP → HTTPS
- [ ] **ADD**: HSTS headers (helmet handles this)

---

## 🟡 RECOMMENDED - SHOULD FIX BEFORE LAUNCH

### 11. **Logging & Monitoring**
- [ ] **Setup**: Winston or Pino for structured logging
- [ ] **Setup**: Error tracking (Sentry, Rollbar, or Bugsnag)
- [ ] **Setup**: Performance monitoring (New Relic, DataDog)
- [ ] **Setup**: Uptime monitoring (UptimeRobot, Pingdom)

### 12. **Backup Strategy**
- [ ] **MongoDB**: Automated daily backups
- [ ] **Redis**: RDB snapshots configured
- [ ] **Uploads**: Backup to S3 or similar
- [ ] **Database**: Point-in-time recovery enabled

### 13. **Performance Optimization**
- [x] Redis caching for vision analysis (30 days) ✅
- [ ] **ADD**: CDN for uploaded images (CloudFlare, AWS CloudFront)
- [ ] **ADD**: Image optimization/compression (already partially done)
- [ ] **ADD**: Database indexing (mostly done)
- [ ] **TUNE**: Connection pooling settings

### 14. **API Versioning**
- [ ] **CONSIDER**: Add /api/v1/ prefix to all routes
- [ ] **FUTURE-PROOF**: Easier to maintain breaking changes

### 15. **Documentation**
- [ ] **CREATE**: API documentation (Swagger/OpenAPI)
- [ ] **CREATE**: Deployment guide
- [ ] **CREATE**: Runbook for common issues

---

## 🟢 NICE TO HAVE - POST-LAUNCH

### 16. **Advanced Security**
- [ ] **ADD**: CAPTCHA on sensitive endpoints
- [ ] **ADD**: 2FA for admin accounts
- [ ] **ADD**: IP blocking for repeated violations
- [ ] **ADD**: Web Application Firewall (CloudFlare WAF)

### 17. **Compliance**
- [ ] **GDPR**: Data deletion endpoint
- [ ] **GDPR**: Privacy policy
- [ ] **GDPR**: Cookie consent
- [ ] **CCPA**: Compliance if targeting California users
- [ ] **Terms of Service**

### 18. **Testing**
- [ ] **ADD**: Unit tests for critical functions
- [ ] **ADD**: Integration tests for API endpoints
- [ ] **ADD**: Load testing (k6, Artillery)
- [ ] **ADD**: Security testing (OWASP ZAP)

---

## 💰 MONETIZATION & RATE LIMITING STRATEGY

### Current Free Tier Limits:
- **10 analyses per day** (Redis-based, per user)
- No credit card required
- Basic features only

### Recommended Pricing Tiers:

#### **Free Tier** (Current)
- 10 photo analyses per day
- Basic AI recommendations
- Standard product links
- Cache: 30 days
- **Cost to you**: ~$0.05-0.15 per user per month (mostly free Gemini)

#### **Premium Tier** ($9.99/month)
- **Unlimited** photo analyses
- Priority AI (faster, better models)
- Advanced style recommendations
- Product price tracking
- Save favorite outfits
- Export recommendations
- **Cost to you**: ~$5-10 per user per month (if heavy usage)
- **Profit margin**: ~50% if moderate usage

#### **Pro Tier** ($19.99/month)
- Everything in Premium
- Personal stylist AI chat
- Virtual try-on (future feature)
- API access (for businesses)
- Custom branding
- **Target**: Fashion bloggers, influencers, small businesses

### Implementation Plan:

1. **Add Subscription Model** (use Stripe)
   ```javascript
   // In User model
   subscription: {
     tier: { type: String, enum: ['free', 'premium', 'pro'], default: 'free' },
     stripeCustomerId: String,
     stripeSubscriptionId: String,
     status: { type: String, enum: ['active', 'cancelled', 'past_due'], default: 'active' },
     currentPeriodEnd: Date,
   }
   ```

2. **Update Rate Limiting Logic**:
   ```javascript
   // In checkRateLimit function
   async function checkRateLimit(userId, tier) {
     const user = await User.findById(userId);
     
     if (user.subscription.tier === 'free') {
       return checkLimit(userId, 10, 86400); // 10/day
     } else if (user.subscription.tier === 'premium') {
       return checkLimit(userId, 100, 86400); // 100/day (effectively unlimited)
     } else if (user.subscription.tier === 'pro') {
       return { allowed: true, unlimited: true }; // Truly unlimited
     }
   }
   ```

3. **Add Billing Routes**:
   - POST /api/billing/create-checkout-session
   - POST /api/billing/webhook (Stripe webhooks)
   - GET /api/billing/portal (manage subscription)

4. **Track Usage for Billing**:
   - Already have UsageLog model ✅
   - Add cost tracking per user
   - Monthly usage reports
   - Overage protection (for free tier)

### Cost Analysis (Per 1000 Users):

**Scenario: 70% Free, 25% Premium, 5% Pro**

**Monthly Costs**:
- Infrastructure (AWS/DigitalOcean): $50-200
- MongoDB Atlas: $57 (M10 cluster)
- Redis Cloud: $0-30 (depends on cache size)
- AI API costs:
  - Free users (limited): ~$50 (mostly Gemini free)
  - Premium users: ~$1,250 (moderate OpenAI/Claude usage)
  - Pro users: ~$500 (heavy usage)
- Total: ~$1,900-2,100/month

**Monthly Revenue**:
- 250 Premium × $9.99 = $2,498
- 50 Pro × $19.99 = $1,000
- Total: ~$3,498/month

**Profit**: ~$1,400-1,600/month (40-45% margin)

### Breakeven Point:
- Need ~200 Premium OR 100 Pro subscribers to cover costs
- With 1000 users (70/25/5 split), you're profitable

---

## 📝 DEPLOYMENT CHECKLIST

### Pre-Deployment:
- [ ] Run security audit: `npm audit`
- [ ] Update all dependencies: `npm update`
- [ ] Test on staging environment
- [ ] Load test API endpoints
- [ ] Verify all environment variables
- [ ] Setup monitoring/alerting
- [ ] Create database backups

### Deployment:
- [ ] Use process manager (PM2, systemd)
- [ ] Setup auto-restart on crash
- [ ] Configure log rotation
- [ ] Setup SSL certificate
- [ ] Configure firewall rules
- [ ] Setup health check endpoint ✅ (already have /api/health)

### Post-Deployment:
- [ ] Monitor error logs for 24-48 hours
- [ ] Check performance metrics
- [ ] Test critical user flows
- [ ] Verify email notifications work
- [ ] Monitor AI API costs

---

## 🔧 QUICK FIXES TO APPLY NOW

### 1. Stronger Password Validation:
```javascript
// In validation.js
password: Joi.string()
  .min(8)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
  .message('Password must contain uppercase, lowercase, number, and special character')
  .required()
```

### 2. Environment Check:
```javascript
// In server.js
if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  // Check other required env vars
}
```

### 3. Sanitize File Names:
```javascript
// In multer config
filename: (req, file, cb) => {
  const sanitized = file.originalname
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .toLowerCase();
  cb(null, `${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${ext}`);
}
```

---

## 📊 LAUNCH TIMELINE RECOMMENDATION

### Week 1: Critical Security
- Day 1-2: Regenerate all API keys
- Day 3-4: Add production environment config
- Day 5-7: Security testing & fixes

### Week 2: Infrastructure
- Day 1-3: Setup production database (MongoDB Atlas)
- Day 4-5: Setup Redis Cloud
- Day 6-7: Configure monitoring & logging

### Week 3: Deployment
- Day 1-3: Deploy to staging
- Day 4-5: Load testing & optimization
- Day 6-7: Deploy to production (soft launch)

### Week 4+: Monetization
- Day 1-7: Integrate Stripe payments
- Week 2: Add premium features
- Week 3: Marketing & user acquisition
- Week 4: Monitor, iterate, scale

---

## ✅ WHAT'S ALREADY GOOD

1. ✅ Password hashing with bcrypt
2. ✅ JWT authentication
3. ✅ Input validation (Joi)
4. ✅ Redis caching
5. ✅ Rate limiting (user-based)
6. ✅ File upload limits
7. ✅ CORS configuration
8. ✅ Error handling structure
9. ✅ Database indexes
10. ✅ Usage tracking
11. ✅ Multi-AI provider fallback
12. ✅ Cost optimization (Gemini free tier priority)

---

## 🎯 PRIORITY ACTIONS FOR THIS WEEK

1. **TODAY**: Regenerate all API keys
2. **TODAY**: Add helmet + rate limiting (just done ✅)
3. **TOMORROW**: Stronger password validation
4. **THIS WEEK**: Setup MongoDB Atlas + Redis Cloud
5. **THIS WEEK**: Add Stripe payment integration
6. **NEXT WEEK**: Deploy to staging + test

---

**Questions? Need help with any of these? Let me know!**
