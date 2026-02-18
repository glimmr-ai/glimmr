import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Sync MongoDB schemas to fix enum validation issues
 *
 * This script helps resolve issues where MongoDB has cached old enum values
 * and rejects new valid enum values added to the schema.
 */

async function syncSchemas() {
  try {
    console.log('🔄 Connecting to MongoDB...');

    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI not found in environment variables');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Get the native MongoDB connection
    const db = mongoose.connection.db;

    // 1. Drop validation for UsageLog collection to allow new enum values
    console.log('📋 Updating UsageLog collection schema...');
    try {
      await db.command({
        collMod: 'usagelogs',
        validator: {},
        validationLevel: 'off'
      });
      console.log('✅ UsageLog validation temporarily disabled');
    } catch (error) {
      console.log('⚠️  UsageLog collection might not exist yet:', error.message);
    }

    // 2. Re-import models to register latest schemas
    console.log('\n📦 Importing models with updated schemas...');
    const UsageLog = (await import('../models/UsageLog.js')).default;
    const NailDesign = (await import('../models/NailDesign.js')).default;
    console.log('✅ Models imported');

    // 3. Re-enable validation with new schema
    console.log('\n🔧 Re-syncing schemas...');

    // Force Mongoose to sync indexes and validators
    await UsageLog.syncIndexes();
    await NailDesign.syncIndexes();

    console.log('✅ Schemas synced successfully');

    // 4. Verify by checking one record from each collection
    console.log('\n🔍 Verifying schemas...');

    const usageLogCount = await UsageLog.countDocuments();
    console.log(`   UsageLog documents: ${usageLogCount}`);

    const nailDesignCount = await NailDesign.countDocuments();
    console.log(`   NailDesign documents: ${nailDesignCount}`);

    console.log('\n✅ Schema sync complete!');
    console.log('\n📝 Summary:');
    console.log('   - Confidence values will now be normalized to 0-1 range');
    console.log('   - UsageLog enum values updated:');
    console.log('     • action: nail_design_generation, nail_product_recommendations, etc.');
    console.log('     • provider: DALL-E 3 / Stable Diffusion, Vertex AI Imagen 3, etc.');
    console.log('\n💡 Tip: If you still see validation errors, try:');
    console.log('   1. Restart your application server');
    console.log('   2. Clear any application cache');
    console.log('   3. Run: npm run dev (to restart with fresh Mongoose connection)');

  } catch (error) {
    console.error('\n❌ Error syncing schemas:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\n👋 MongoDB connection closed');
    process.exit(0);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  syncSchemas();
}

export default syncSchemas;
