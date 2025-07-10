const express = require('express');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const friendsService = require('../services/friends-service');
const { authenticateToken } = require('../middleware/security');

const router = express.Router();

// Rate limiting for friend-related actions
const friendsRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 requests per 15 minutes
  message: { 
    error: 'Too many friend requests. Please try again later.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// More restrictive rate limiting for sending friend requests
const sendRequestRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 friend requests per hour
  message: { 
    error: 'Too many friend requests sent. Please try again later.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation schemas
const sendRequestSchema = Joi.object({
  recipientId: Joi.number().integer().required(),
  message: Joi.string().max(500).optional()
});

const respondRequestSchema = Joi.object({
  requestId: Joi.number().integer().required(),
  action: Joi.string().valid('accept', 'decline').required()
});

const blockUserSchema = Joi.object({
  userId: Joi.number().integer().required(),
  reason: Joi.string().max(500).optional()
});

const reportUserSchema = Joi.object({
  userId: Joi.number().integer().required(),
  reason: Joi.string().max(1000).required(),
  category: Joi.string().valid('harassment', 'spam', 'inappropriate_content', 'fake_profile', 'other').optional(),
  details: Joi.string().max(2000).optional()
});

const searchUsersSchema = Joi.object({
  q: Joi.string().min(2).max(100).required(),
  limit: Joi.number().integer().min(1).max(50).optional(),
  offset: Joi.number().integer().min(0).optional()
});

const updateProfileSchema = Joi.object({
  first_name: Joi.string().max(255).optional(),
  last_name: Joi.string().max(255).optional(),
  bio: Joi.string().max(1000).optional(),
  display_name: Joi.string().max(255).optional(),
  location: Joi.string().max(255).optional(),
  timezone: Joi.string().max(100).optional(),
  preferred_systems: Joi.array().items(Joi.string()).optional(),
  gaming_experience: Joi.string().valid('beginner', 'intermediate', 'experienced', 'expert').optional(),
  avatar_url: Joi.string().uri().max(500).optional(),
  privacy_settings: Joi.object({
    profile_visibility: Joi.string().valid('public', 'friends', 'private').optional(),
    activity_visibility: Joi.string().valid('public', 'friends', 'private').optional(),
    friend_list_visibility: Joi.string().valid('public', 'friends', 'private').optional()
  }).optional()
});

// Apply authentication and rate limiting to all friend routes
router.use(authenticateToken);
router.use(friendsRateLimit);

// Search users
router.get('/search', async (req, res) => {
  try {
    const { error, value } = searchUsersSchema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid search parameters',
        details: error.details
      });
    }

    const { q: query, limit = 20, offset = 0 } = value;
    const searcherId = req.user.id;

    const result = await friendsService.searchUsers(searcherId, query, limit, offset);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Search users route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get user profile
router.get('/profile/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const viewerId = req.user.id;

    if (isNaN(userId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID'
      });
    }

    const result = await friendsService.getUserProfile(userId, viewerId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    console.error('Get user profile route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get own profile
router.get('/profile', async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await friendsService.getUserProfile(userId, userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get own profile route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Update own profile
router.put('/profile', async (req, res) => {
  try {
    const { error, value } = updateProfileSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid profile data',
        details: error.details
      });
    }

    const userId = req.user.id;
    const result = await friendsService.updateUserProfile(userId, value);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Update profile route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get activity feed
router.get('/activity-feed', async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    const result = await friendsService.getActivityFeed(userId, limit, offset);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get activity feed route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get friend activities only
router.get('/friend-activities', async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 10;
    const offset = parseInt(req.query.offset) || 0;

    const result = await friendsService.getFriendActivities(userId, limit, offset);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get friend activities route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get public activities
router.get('/public-activities', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const offset = parseInt(req.query.offset) || 0;

    const result = await friendsService.getPublicActivities(limit, offset);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get public activities route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Send friend request
router.post('/request', sendRequestRateLimit, async (req, res) => {
  try {
    const { error, value } = sendRequestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request data',
        details: error.details
      });
    }

    const { recipientId, message } = value;
    const requesterId = req.user.id; // Assuming auth middleware sets req.user

    if (requesterId === recipientId) {
      return res.status(400).json({
        success: false,
        error: 'Cannot send friend request to yourself'
      });
    }

    const result = await friendsService.sendFriendRequest(requesterId, recipientId, message);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Send friend request route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Respond to friend request
router.post('/request/respond', async (req, res) => {
  try {
    const { error, value } = respondRequestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request data',
        details: error.details
      });
    }

    const { requestId, action } = value;
    const userId = req.user.id;

    const result = await friendsService.respondToFriendRequest(requestId, userId, action);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Respond to friend request route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get friend requests (received and sent)
router.get('/requests', async (req, res) => {
  try {
    const type = req.query.type || 'received'; // 'received' or 'sent'
    const userId = req.user.id;

    const result = await friendsService.getFriendRequests(userId, type);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get friend requests route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get friends list
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await friendsService.getFriends(userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get friends route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Remove friend
router.delete('/:friendId', async (req, res) => {
  try {
    const friendId = parseInt(req.params.friendId);
    const userId = req.user.id;

    if (isNaN(friendId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid friend ID'
      });
    }

    const result = await friendsService.removeFriend(userId, friendId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Remove friend route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Block user
router.post('/block', async (req, res) => {
  try {
    const { error, value } = blockUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request data',
        details: error.details
      });
    }

    const { userId: blockedId, reason } = value;
    const blockerId = req.user.id;

    if (blockerId === blockedId) {
      return res.status(400).json({
        success: false,
        error: 'Cannot block yourself'
      });
    }

    const result = await friendsService.blockUser(blockerId, blockedId, reason);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Block user route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Unblock user
router.delete('/block/:userId', async (req, res) => {
  try {
    const blockedId = parseInt(req.params.userId);
    const blockerId = req.user.id;

    if (isNaN(blockedId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID'
      });
    }

    const result = await friendsService.unblockUser(blockerId, blockedId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Unblock user route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get blocked users
router.get('/blocked', async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await friendsService.getBlockedUsers(userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get blocked users route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get notifications
router.get('/notifications', async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const unreadOnly = req.query.unread === 'true';

    const result = await friendsService.getNotifications(userId, limit, offset, unreadOnly);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get notifications route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get notification count
router.get('/notifications/count', async (req, res) => {
  try {
    const userId = req.user.id;
    const unreadOnly = req.query.unread !== 'false';

    const result = await friendsService.getNotificationCount(userId, unreadOnly);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Get notification count route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Mark notification as read
router.put('/notifications/:notificationId/read', async (req, res) => {
  try {
    const notificationId = parseInt(req.params.notificationId);
    const userId = req.user.id;

    if (isNaN(notificationId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid notification ID'
      });
    }

    const result = await friendsService.markNotificationAsRead(notificationId, userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Mark notification as read route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Mark all notifications as read
router.put('/notifications/read-all', async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await friendsService.markAllNotificationsAsRead(userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('Mark all notifications as read route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Delete notification
router.delete('/notifications/:notificationId', async (req, res) => {
  try {
    const notificationId = parseInt(req.params.notificationId);
    const userId = req.user.id;

    if (isNaN(notificationId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid notification ID'
      });
    }

    const result = await friendsService.deleteNotification(notificationId, userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Delete notification route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Report user
router.post('/report', async (req, res) => {
  try {
    const { error, value } = reportUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid report data',
        details: error.details
      });
    }

    const { userId: reportedId, reason, category, details } = value;
    const reporterId = req.user.id;

    if (reporterId === reportedId) {
      return res.status(400).json({
        success: false,
        error: 'Cannot report yourself'
      });
    }

    const result = await friendsService.reportUser(reporterId, reportedId, reason, category, details);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Report user route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

module.exports = router;