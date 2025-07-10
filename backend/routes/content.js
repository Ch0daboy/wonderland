const express = require('express');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const contentGenerator = require('../services/content-generator');
const openaiClient = require('../services/openai-client');

const router = express.Router();

// Rate limiting for content generation (more restrictive due to AI API costs)
const contentRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 requests per 15 minutes
  message: { 
    error: 'Too many content generation requests. Please try again later.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation schemas
const npcSchema = Joi.object({
  type: Joi.string().optional(),
  location: Joi.string().optional(),
  level: Joi.number().integer().min(1).max(20).optional()
});

const locationSchema = Joi.object({
  type: Joi.string().optional(),
  theme: Joi.string().optional(),
  size: Joi.string().valid('small', 'medium', 'large').optional()
});

const plotHookSchema = Joi.object({
  theme: Joi.string().optional(),
  level: Joi.number().integer().min(1).max(20).optional(),
  duration: Joi.string().optional()
});

// Apply rate limiting to all content generation endpoints
router.use(contentRateLimit);

// Test OpenAI connection
router.get('/test', async (req, res) => {
  try {
    const result = await openaiClient.testConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Failed to test OpenAI connection' 
    });
  }
});

// Generate NPC
router.post('/npc', async (req, res) => {
  try {
    const { error, value } = npcSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request parameters',
        details: error.details
      });
    }

    const result = await contentGenerator.generateNPC(value);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json({
        success: false,
        error: result.error || 'Failed to generate NPC',
        fallback: result.data
      });
    }
  } catch (error) {
    console.error('NPC Generation Route Error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      fallback: openaiClient.getFallbackResponse('npc')
    });
  }
});

// Generate Location
router.post('/location', async (req, res) => {
  try {
    const { error, value } = locationSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request parameters',
        details: error.details
      });
    }

    const result = await contentGenerator.generateLocation(value);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json({
        success: false,
        error: result.error || 'Failed to generate location',
        fallback: result.data
      });
    }
  } catch (error) {
    console.error('Location Generation Route Error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      fallback: openaiClient.getFallbackResponse('location')
    });
  }
});

// Generate Plot Hook
router.post('/plot-hook', async (req, res) => {
  try {
    const { error, value } = plotHookSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request parameters',
        details: error.details
      });
    }

    const result = await contentGenerator.generatePlotHook(value);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json({
        success: false,
        error: result.error || 'Failed to generate plot hook',
        fallback: result.data
      });
    }
  } catch (error) {
    console.error('Plot Hook Generation Route Error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      fallback: openaiClient.getFallbackResponse('plot')
    });
  }
});

// Get cache statistics (for debugging/monitoring)
router.get('/cache-stats', (req, res) => {
  try {
    const stats = contentGenerator.getCacheStats();
    res.json({
      success: true,
      cache: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get cache statistics'
    });
  }
});

// Clear cache (for debugging)
router.delete('/cache', (req, res) => {
  try {
    contentGenerator.clearCache();
    res.json({
      success: true,
      message: 'Cache cleared successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to clear cache'
    });
  }
});

module.exports = router;