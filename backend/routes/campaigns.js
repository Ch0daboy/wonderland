const express = require('express');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const campaignService = require('../services/campaign-service');
const { authenticateToken } = require('../middleware/security');
const { pool } = require('../database/pg-client');

const router = express.Router();

// Rate limiting for campaign operations
const campaignRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 requests per 15 minutes
  message: {
    error: 'Too many campaign requests. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation schemas
const createCampaignSchema = Joi.object({
  title: Joi.string().trim().min(1).max(100).required(),
  description: Joi.string().trim().min(1).max(500).required(),
  system_prompt: Joi.string().trim().max(1000).optional().allow(''),
  ai_personality: Joi.object({
    name: Joi.string().trim().min(1).max(50).required(),
    style: Joi.string().valid('narrative', 'tactical', 'balanced', 'roleplay', 'exploration').required(),
    difficulty: Joi.string().valid('easy', 'medium', 'hard', 'deadly').required(),
    creativity: Joi.string().valid('low', 'medium', 'high', 'wild').required()
  }).required(),
  max_participants: Joi.number().integer().min(1).max(8).required(),
  is_public: Joi.boolean().required()
});

const getCampaignsSchema = Joi.object({
  created_by_user: Joi.boolean().optional(),
  participating_in: Joi.boolean().optional(),
  public_only: Joi.boolean().optional(),
  limit: Joi.number().integer().min(1).max(50).optional(),
  offset: Joi.number().integer().min(0).optional()
});

const inviteSchema = Joi.object({
  invitee_email: Joi.string().email().required(),
  message: Joi.string().trim().max(200).optional().allow('')
});

// Apply rate limiting to all routes
router.use(campaignRateLimit);

// Create a new campaign
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { error, value } = createCampaignSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign data',
        details: error.details
      });
    }

    const result = await campaignService.createCampaign(req.user.id, value);
    
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Create campaign route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get campaigns with filtering
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { error, value } = getCampaignsSchema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid query parameters',
        details: error.details
      });
    }

    const result = await campaignService.getCampaigns(req.user.id, value);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Get campaigns route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get a specific campaign
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getCampaign(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      const statusCode = result.error === 'Campaign not found' || result.error === 'Access denied' ? 404 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    console.error('Get campaign route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Create party invitation
router.post('/:id/invite', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const { error, value } = inviteSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Invalid invitation data',
        details: error.details
      });
    }

    const result = await campaignService.createPartyInvitation(
      req.user.id,
      campaignId,
      value.invitee_email,
      value.message
    );
    
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Create invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get party members
router.get('/:id/members', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getPartyMembers(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      const statusCode = result.error === 'Campaign not found' || result.error === 'Access denied' ? 404 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    console.error('Get party members route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get invitation by token (public endpoint)
router.get('/invite/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Invalid invitation token'
      });
    }

    const result = await campaignService.getInvitation(token);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    console.error('Get invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Respond to invitation
router.post('/invite/:token/respond', authenticateToken, async (req, res) => {
  try {
    const { token } = req.params;
    const { response, character_name, character_description } = req.body;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Invalid invitation token'
      });
    }

    if (!['accepted', 'declined'].includes(response)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid response. Must be "accepted" or "declined"'
      });
    }

    const result = await campaignService.respondToInvitation(
      token, 
      response, 
      req.user.id, 
      character_name, 
      character_description
    );
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Respond to invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get campaign invitations (for creators)
router.get('/:id/invitations', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getCampaignInvitations(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      const statusCode = result.error === 'Campaign not found' || result.error === 'Access denied' ? 404 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    console.error('Get campaign invitations route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Cancel invitation
router.delete('/:id/invitations/:invitationId', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const invitationId = parseInt(req.params.invitationId);
    
    if (isNaN(campaignId) || isNaN(invitationId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or invitation ID'
      });
    }

    const result = await campaignService.cancelInvitation(campaignId, invitationId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Cancel invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Resend invitation
router.post('/:id/invitations/:invitationId/resend', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const invitationId = parseInt(req.params.invitationId);
    
    if (isNaN(campaignId) || isNaN(invitationId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or invitation ID'
      });
    }

    const result = await campaignService.resendInvitation(campaignId, invitationId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Resend invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Remove member from campaign
router.delete('/:id/members/:participantId', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const participantId = parseInt(req.params.participantId);
    
    if (isNaN(campaignId) || isNaN(participantId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or participant ID'
      });
    }

    const result = await campaignService.removeMember(campaignId, participantId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Remove member route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Update member role
router.put('/:id/members/:participantId', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const participantId = parseInt(req.params.participantId);
    const { role } = req.body;
    
    if (isNaN(campaignId) || isNaN(participantId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or participant ID'
      });
    }

    const result = await campaignService.updateMemberRole(campaignId, participantId, role, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Update member role route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get campaign messages
router.get('/:id/messages', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { limit = 50, offset = 0 } = req.query;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getCampaignMessages(campaignId, req.user.id, limit, offset);
    
    if (result.success) {
      res.json(result);
    } else {
      const statusCode = result.error === 'Campaign not found' || result.error === 'Access denied' ? 404 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    console.error('Get campaign messages route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Send campaign message
router.post('/:id/messages', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { content, message_type = 'user' } = req.body;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Message content is required'
      });
    }

    if (content.length > 500) {
      return res.status(400).json({
        success: false,
        error: 'Message content too long (max 500 characters)'
      });
    }

    const result = await campaignService.sendCampaignMessage(
      campaignId, 
      req.user.id, 
      content.trim(), 
      message_type
    );
    
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Send campaign message route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get waiting list for campaign
router.get('/:id/waiting-list', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getWaitingList(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Get waiting list route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Join waiting list
router.post('/:id/waiting-list', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { character_name, character_description, notes } = req.body;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.joinWaitingList(
      campaignId,
      req.user.id,
      character_name,
      character_description,
      notes
    );
    
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Join waiting list route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Leave waiting list
router.delete('/:id/waiting-list', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.leaveWaitingList(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Leave waiting list route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Remove user from waiting list (creator only)
router.delete('/:id/waiting-list/:waitingListId', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const waitingListId = parseInt(req.params.waitingListId);
    
    if (isNaN(campaignId) || isNaN(waitingListId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or waiting list ID'
      });
    }

    const result = await campaignService.removeFromWaitingList(campaignId, waitingListId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Remove from waiting list route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Invite user from waiting list
router.post('/:id/waiting-list/:waitingListId/invite', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const waitingListId = parseInt(req.params.waitingListId);
    
    if (isNaN(campaignId) || isNaN(waitingListId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign or waiting list ID'
      });
    }

    const result = await campaignService.inviteFromWaitingList(campaignId, waitingListId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Invite from waiting list route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Validate party composition
router.get('/:id/composition/validate', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.validatePartyComposition(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Validate party composition route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get composition report
router.get('/:id/composition/report', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getCompositionReport(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Get composition report route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Validate invitation before sending
router.post('/:id/invite/validate', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { invitee_email } = req.body;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    if (!invitee_email) {
      return res.status(400).json({
        success: false,
        error: 'Invitee email is required'
      });
    }

    const result = await campaignService.validateInvitation(campaignId, invitee_email, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Validate invitation route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get campaign leadership information
router.get('/:id/leadership', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.getCampaignLeadership(campaignId, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Get campaign leadership route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Check leadership permission
router.get('/:id/leadership/check/:permission', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { permission } = req.params;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    const result = await campaignService.checkLeadershipPermission(campaignId, req.user.id, permission);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Check leadership permission route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Transfer leadership
router.post('/:id/leadership/transfer', authenticateToken, async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { new_leader_id } = req.body;
    
    if (isNaN(campaignId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid campaign ID'
      });
    }

    if (!new_leader_id) {
      return res.status(400).json({
        success: false,
        error: 'New leader ID is required'
      });
    }

    const result = await campaignService.transferLeadership(campaignId, new_leader_id, req.user.id);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Transfer leadership route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get user's campaign drafts
router.get('/drafts', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT id, title, description, ai_personality, tags, themes, 
             current_step, created_at, updated_at
      FROM campaign_drafts
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `;
    
    const result = await pool.query(query, [req.user.id]);
    
    const drafts = result.rows.map(draft => ({
      ...draft,
      ai_personality: typeof draft.ai_personality === 'string' 
        ? JSON.parse(draft.ai_personality) 
        : draft.ai_personality,
      tags: typeof draft.tags === 'string' 
        ? JSON.parse(draft.tags) 
        : draft.tags || [],
      themes: typeof draft.themes === 'string' 
        ? JSON.parse(draft.themes) 
        : draft.themes || []
    }));
    
    res.json({
      success: true,
      drafts: drafts
    });
  } catch (error) {
    console.error('Get drafts route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Save campaign draft
router.post('/drafts', authenticateToken, async (req, res) => {
  try {
    const {
      title = '',
      description = '',
      system_prompt = '',
      ai_personality = {},
      max_participants = 6,
      is_public = false,
      tags = [],
      themes = [],
      estimated_duration = 'medium',
      current_step = 1
    } = req.body;
    
    const query = `
      INSERT INTO campaign_drafts 
      (user_id, title, description, system_prompt, ai_personality, max_participants, 
       is_public, tags, themes, estimated_duration, current_step)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (user_id, title) DO UPDATE SET
        description = $3,
        system_prompt = $4,
        ai_personality = $5,
        max_participants = $6,
        is_public = $7,
        tags = $8,
        themes = $9,
        estimated_duration = $10,
        current_step = $11,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, created_at, updated_at
    `;
    
    const result = await pool.query(query, [
      req.user.id,
      title,
      description,
      system_prompt,
      JSON.stringify(ai_personality),
      max_participants,
      is_public,
      JSON.stringify(tags),
      JSON.stringify(themes),
      estimated_duration,
      current_step
    ]);
    
    res.status(201).json({
      success: true,
      draft: result.rows[0]
    });
  } catch (error) {
    console.error('Save draft route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Delete campaign draft
router.delete('/drafts/:id', authenticateToken, async (req, res) => {
  try {
    const draftId = parseInt(req.params.id);
    
    if (isNaN(draftId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid draft ID'
      });
    }
    
    const query = `
      DELETE FROM campaign_drafts
      WHERE id = $1 AND user_id = $2
      RETURNING id
    `;
    
    const result = await pool.query(query, [draftId, req.user.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Draft not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Draft deleted successfully'
    });
  } catch (error) {
    console.error('Delete draft route error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

module.exports = router;