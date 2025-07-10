const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../database/pg-client');
const { 
  authLimiter, 
  validateInput, 
  schemas, 
  authenticateToken 
} = require('../middleware/security');
const redisClient = require('../database/redis-client');

const router = express.Router();

// Apply rate limiting to all auth routes
router.use(authLimiter);

router.post('/register', validateInput(schemas.user.register), async (req, res, next) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({ 
        error: 'User already exists with this email or username' 
      });
    }

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const result = await query(
      `INSERT INTO users (username, email, password_hash, first_name, last_name) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, username, email, first_name, last_name, created_at`,
      [username, email, passwordHash, firstName || null, lastName || null]
    );

    const user = result.rows[0];

    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username, 
        email: user.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await redisClient.setSession(user.id.toString(), {
      userId: user.id,
      username: user.username,
      email: user.email,
      loginTime: new Date().toISOString()
    }, 24 * 60 * 60);

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        createdAt: user.created_at
      },
      token
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', validateInput(schemas.user.login), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await query(
      'SELECT id, username, email, password_hash, first_name, last_name, is_active FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username, 
        email: user.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await redisClient.setSession(user.id.toString(), {
      userId: user.id,
      username: user.username,
      email: user.email,
      loginTime: new Date().toISOString()
    }, 24 * 60 * 60);

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name
      },
      token
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', authenticateToken, async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const userId = req.user.id;

    if (token) {
      const decoded = jwt.decode(token);
      const timeToExpiry = decoded.exp * 1000 - Date.now();
      
      if (timeToExpiry > 0) {
        await redisClient.set(
          `blacklist:${token}`, 
          'blacklisted', 
          Math.ceil(timeToExpiry / 1000)
        );
      }
    }

    await redisClient.deleteSession(userId.toString());

    res.json({ message: 'Logout successful' });
  } catch (error) {
    next(error);
  }
});

router.get('/profile', authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;

    const result = await query(
      'SELECT id, username, email, first_name, last_name, avatar_url, bio, created_at FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatarUrl: user.avatar_url,
        bio: user.bio,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    next(error);
  }
});

router.put('/profile', authenticateToken, validateInput(schemas.user.updateProfile), async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { firstName, lastName, bio, avatarUrl } = req.body;

    const result = await query(
      `UPDATE users 
       SET first_name = $1, last_name = $2, bio = $3, avatar_url = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 
       RETURNING id, username, email, first_name, last_name, avatar_url, bio, updated_at`,
      [firstName, lastName, bio, avatarUrl, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatarUrl: user.avatar_url,
        bio: user.bio,
        updatedAt: user.updated_at
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/forgot-password', validateInput(schemas.user.forgotPassword), async (req, res, next) => {
  try {
    const { email } = req.body;

    const result = await query(
      'SELECT id, email, username FROM users WHERE email = $1 AND is_active = true',
      [email]
    );

    if (result.rows.length === 0) {
      return res.json({ 
        message: 'If an account with that email exists, a password reset link has been sent.' 
      });
    }

    const user = result.rows[0];

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

    await redisClient.set(
      `reset_token:${resetTokenHash}`,
      JSON.stringify({
        userId: user.id,
        email: user.email,
        createdAt: new Date().toISOString()
      }),
      15 * 60
    );

    console.log('Password reset token for', email, ':', resetToken);
    console.log('Reset URL would be: http://localhost:3000/reset-password?token=' + resetToken);

    res.json({ 
      message: 'If an account with that email exists, a password reset link has been sent.',
      ...(process.env.NODE_ENV === 'development' && { resetToken })
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reset-password', validateInput(schemas.user.resetPassword), async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const tokenData = await redisClient.get(`reset_token:${tokenHash}`);
    
    if (!tokenData) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const { userId, email } = JSON.parse(tokenData);

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(newPassword, saltRounds);

    await query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [passwordHash, userId]
    );

    await redisClient.del(`reset_token:${tokenHash}`);

    await redisClient.deleteSession(userId.toString());

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    next(error);
  }
});

router.get('/verify', authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const result = await query(
      'SELECT id, username, email, is_active FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0 || !result.rows[0].is_active) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    res.json({ 
      valid: true, 
      user: {
        id: result.rows[0].id,
        username: result.rows[0].username,
        email: result.rows[0].email
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;