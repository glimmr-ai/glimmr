#!/usr/bin/env node

/**
 * Script to make a user an admin
 * Usage: node make-admin.js <email>
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';

dotenv.config();

async function makeAdmin(email) {
  try {
    console.log('🔧 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    console.log(`🔍 Looking for user: ${email}`);
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      console.log('❌ User not found');
      process.exit(1);
    }

    console.log('✅ User found:', user.profile.name || user.email);
    console.log('Current role:', user.role || 'user');

    if (user.role === 'admin') {
      console.log('ℹ️  User is already an admin');
      process.exit(0);
    }

    console.log('\n📝 Updating user to admin...');
    user.role = 'admin';
    await user.save();

    console.log('✅ User is now an admin!');
    console.log('\nUser details:');
    console.log('  Email:', user.email);
    console.log('  Name:', user.profile.name || 'N/A');
    console.log('  Role:', user.role);
    console.log('  ID:', user._id);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Get email from command line
const email = process.argv[2];

if (!email) {
  console.log('Usage: node make-admin.js <email>');
  console.log('Example: node make-admin.js amrut@yahoo.com');
  process.exit(1);
}

makeAdmin(email);
