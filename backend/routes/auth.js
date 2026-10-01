import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    
    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email and password'
      });
    }

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser?.isPendingDeletion()) {
      return res.status(400).json({
        success: false,
        code: 'ACCOUNT_PENDING_DELETION',
        message: 'This email belongs to an account scheduled for deletion. Sign in to restore it.'
      });
    }
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Create user
    const user = new User({
      email,
      password,
      profile: { name }
    });

    await user.save();

    // Generate token
    const token = jwt.sign(
      { id: user._id }, 
      process.env.JWT_SECRET, 
      { expiresIn: '30d' }
    );

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.profile.name,
          role: user.role || 'user',
          stylePreferences: user.profile?.preferences?.stylePreferences ?? [],
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error(`[Email: ${req.body.email}] Registration error:`, error);
    res.status(500).json({
      success: false,
      message: 'Registration failed: ' + error.message
    });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    // Find user and include password for comparison
    const user = await User.findOne({ email }).select('+password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Only revealed after a correct password, so it can't be used to probe accounts.
    if (user.isPendingDeletion()) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_PENDING_DELETION',
        message: 'This account is scheduled for deletion. Restore it to sign in.',
        data: { scheduledFor: user.deletion.scheduledFor }
      });
    }

    // Generate token
    const token = jwt.sign(
      { id: user._id }, 
      process.env.JWT_SECRET, 
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.profile?.name || user.email.split('@')[0],
          role: user.role || 'user',
          stylePreferences: user.profile?.preferences?.stylePreferences ?? [],
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error(`[Email: ${req.body.email}] Login error:`, error);
    res.status(500).json({
      success: false,
      message: 'Login failed: ' + error.message
    });
  }
});

// GET /api/auth/me - Get current user
router.get('/me', async (req, res) => {
  try {
    // Get token from header
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user
    const user = await User.findById(decoded.id);
    
    if (user?.isPendingDeletion()) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_PENDING_DELETION',
        message: 'This account is scheduled for deletion'
      });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          name: user.profile?.name || user.email.split('@')[0],
          role: user.role || 'user',
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
});

// POST /api/auth/restore-account - Cancel a pending account deletion
router.post('/restore-account', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.isPendingDeletion()) {
      user.deletion = undefined;
      await user.save();
      console.log(`[User: ${user._id}] Account deletion cancelled`);
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      message: 'Your account has been restored',
      data: {
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.profile?.name || user.email.split('@')[0],
          role: user.role || 'user',
          stylePreferences: user.profile?.preferences?.stylePreferences ?? [],
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Restore account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to restore account'
    });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

export default router;