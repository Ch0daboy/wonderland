const pgClient = require('../database/pg-client');
const { v4: uuidv4 } = require('uuid');

class CampaignService {
  constructor() {
    this.client = pgClient;
  }

  async createCampaign(creatorId, campaignData) {
    try {
      const {
        title,
        description,
        system_prompt,
        ai_personality,
        max_participants = 6,
        is_public = false
      } = campaignData;

      const query = `
        INSERT INTO campaigns (creator_id, title, description, system_prompt, ai_personality, max_participants, is_public)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, title, description, max_participants, is_public, created_at
      `;
      
      const result = await this.client.query(query, [
        creatorId,
        title,
        description,
        system_prompt,
        JSON.stringify(ai_personality),
        max_participants,
        is_public
      ]);

      return {
        success: true,
        campaign: result.rows[0]
      };
    } catch (error) {
      console.error('Create campaign error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCampaign(campaignId, userId = null) {
    try {
      const query = `
        SELECT 
          c.*,
          u.username as creator_username,
          u.first_name as creator_first_name,
          u.last_name as creator_last_name,
          (SELECT COUNT(*) FROM participants p JOIN sessions s ON p.session_id = s.id WHERE s.campaign_id = c.id AND p.is_active = true) as participant_count
        FROM campaigns c
        JOIN users u ON c.creator_id = u.id
        WHERE c.id = $1 AND c.is_active = true
      `;
      
      const result = await this.client.query(query, [campaignId]);
      
      if (result.rows.length === 0) {
        throw new Error('Campaign not found');
      }

      const campaign = result.rows[0];
      
      // Check if user has access to this campaign
      const isCreator = userId && campaign.creator_id === userId;
      const isPublic = campaign.is_public;
      
      if (!isCreator && !isPublic) {
        // Check if user is a participant
        const participantQuery = `
          SELECT p.id FROM participants p 
          JOIN sessions s ON p.session_id = s.id 
          WHERE s.campaign_id = $1 AND p.user_id = $2 AND p.is_active = true
        `;
        const participantResult = await this.client.query(participantQuery, [campaignId, userId]);
        
        if (participantResult.rows.length === 0) {
          throw new Error('Access denied');
        }
      }

      return {
        success: true,
        campaign: {
          ...campaign,
          ai_personality: campaign.ai_personality ? JSON.parse(campaign.ai_personality) : null,
          is_creator: isCreator
        }
      };
    } catch (error) {
      console.error('Get campaign error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCampaigns(userId, filters = {}) {
    try {
      const { 
        created_by_user = false, 
        participating_in = false, 
        public_only = false,
        limit = 20, 
        offset = 0 
      } = filters;

      let query = `
        SELECT DISTINCT
          c.id,
          c.title,
          c.description,
          c.max_participants,
          c.is_public,
          c.created_at,
          u.username as creator_username,
          u.first_name as creator_first_name,
          u.last_name as creator_last_name,
          (SELECT COUNT(*) FROM participants p JOIN sessions s ON p.session_id = s.id WHERE s.campaign_id = c.id AND p.is_active = true) as participant_count
        FROM campaigns c
        JOIN users u ON c.creator_id = u.id
        WHERE c.is_active = true
      `;

      const params = [];
      let paramIndex = 1;

      if (created_by_user) {
        query += ` AND c.creator_id = $${paramIndex}`;
        params.push(userId);
        paramIndex++;
      }

      if (participating_in) {
        query += ` AND EXISTS (
          SELECT 1 FROM participants p 
          JOIN sessions s ON p.session_id = s.id 
          WHERE s.campaign_id = c.id AND p.user_id = $${paramIndex} AND p.is_active = true
        )`;
        params.push(userId);
        paramIndex++;
      }

      if (public_only) {
        query += ` AND c.is_public = true`;
      }

      query += ` ORDER BY c.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
      params.push(limit, offset);

      const result = await this.client.query(query, params);

      return {
        success: true,
        campaigns: result.rows
      };
    } catch (error) {
      console.error('Get campaigns error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async createPartyInvitation(inviterId, campaignId, inviteeEmail, message = null) {
    try {
      // First validate the invitation
      const validationResult = await this.validateInvitation(campaignId, inviteeEmail, inviterId);
      if (!validationResult.success) {
        throw new Error(validationResult.error);
      }

      if (!validationResult.canInvite) {
        const errorMessages = validationResult.issues.map(issue => issue.message).join(', ');
        throw new Error(errorMessages);
      }

      // Verify campaign exists and user has permission
      const campaignQuery = `
        SELECT c.*, u.username as creator_username
        FROM campaigns c
        JOIN users u ON c.creator_id = u.id
        WHERE c.id = $1 AND c.is_active = true
      `;
      const campaignResult = await this.client.query(campaignQuery, [campaignId]);
      
      if (campaignResult.rows.length === 0) {
        throw new Error('Campaign not found');
      }

      const campaign = campaignResult.rows[0];
      
      // Check if inviter has permission to invite
      const hasPermission = await this.checkLeadershipPermission(campaignId, inviterId, 'can_invite');
      if (!hasPermission.success) {
        throw new Error(hasPermission.error);
      }

      if (!hasPermission.hasPermission) {
        throw new Error('Access denied - insufficient permissions to invite members');
      }

      // Create invitation
      const token = uuidv4();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

      const insertQuery = `
        INSERT INTO invitations (campaign_id, inviter_id, invitee_email, token, expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, token, expires_at
      `;
      
      const result = await this.client.query(insertQuery, [
        campaignId,
        inviterId,
        inviteeEmail,
        token,
        expiresAt
      ]);

      return {
        success: true,
        invitation: {
          id: result.rows[0].id,
          token: result.rows[0].token,
          expires_at: result.rows[0].expires_at,
          campaign_title: campaign.title,
          inviter_username: campaign.creator_username
        }
      };
    } catch (error) {
      console.error('Create party invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getInvitation(token) {
    try {
      const query = `
        SELECT 
          i.*,
          c.title as campaign_title,
          c.description as campaign_description,
          c.max_participants,
          u.username as inviter_username,
          u.first_name as inviter_first_name,
          u.last_name as inviter_last_name
        FROM invitations i
        JOIN campaigns c ON i.campaign_id = c.id
        JOIN users u ON i.inviter_id = u.id
        WHERE i.token = $1
      `;
      
      const result = await this.client.query(query, [token]);
      
      if (result.rows.length === 0) {
        throw new Error('Invitation not found');
      }

      const invitation = result.rows[0];
      
      // Check if expired
      if (new Date() > new Date(invitation.expires_at)) {
        throw new Error('Invitation has expired');
      }

      if (invitation.status !== 'pending') {
        throw new Error('Invitation is no longer valid');
      }

      return {
        success: true,
        invitation
      };
    } catch (error) {
      console.error('Get invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async respondToInvitation(token, response, userId = null, characterName = null, characterDescription = null) {
    try {
      if (!['accepted', 'declined'].includes(response)) {
        throw new Error('Invalid response');
      }

      const invitation = await this.getInvitation(token);
      
      if (!invitation.success) {
        throw new Error(invitation.error);
      }

      // Update invitation status
      const updateQuery = `
        UPDATE invitations 
        SET status = $1
        WHERE token = $2
        RETURNING id, campaign_id
      `;
      
      const result = await this.client.query(updateQuery, [response, token]);
      const campaignId = result.rows[0].campaign_id;
      
      if (response === 'accepted' && userId) {
        // Create or get a session for this campaign
        let sessionQuery = `
          SELECT id FROM sessions 
          WHERE campaign_id = $1 AND status = 'active'
          ORDER BY created_at DESC
          LIMIT 1
        `;
        let sessionResult = await this.client.query(sessionQuery, [campaignId]);
        
        let sessionId;
        if (sessionResult.rows.length === 0) {
          // Create a new session
          const createSessionQuery = `
            INSERT INTO sessions (campaign_id, name, status)
            VALUES ($1, $2, 'active')
            RETURNING id
          `;
          const newSession = await this.client.query(createSessionQuery, [
            campaignId,
            `Session for ${invitation.invitation.campaign_title}`
          ]);
          sessionId = newSession.rows[0].id;
        } else {
          sessionId = sessionResult.rows[0].id;
        }
        
        // Add user as participant
        const participantQuery = `
          INSERT INTO participants (session_id, user_id, character_name, character_description)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (session_id, user_id) DO UPDATE SET
            character_name = $3,
            character_description = $4,
            is_active = true
          RETURNING id
        `;
        
        await this.client.query(participantQuery, [
          sessionId,
          userId,
          characterName,
          characterDescription
        ]);
        
        return {
          success: true,
          message: `Invitation ${response} successfully`,
          campaign_id: campaignId
        };
      }

      return {
        success: true,
        message: `Invitation ${response} successfully`
      };
    } catch (error) {
      console.error('Respond to invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCampaignInvitations(campaignId, userId) {
    try {
      // Verify user has permission to view invitations
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Access denied');
      }

      const query = `
        SELECT 
          i.id,
          i.invitee_email,
          i.status,
          i.created_at,
          i.expires_at,
          u.username as inviter_username,
          u.first_name as inviter_first_name,
          u.last_name as inviter_last_name
        FROM invitations i
        JOIN users u ON i.inviter_id = u.id
        WHERE i.campaign_id = $1
        ORDER BY i.created_at DESC
      `;
      
      const result = await this.client.query(query, [campaignId]);

      return {
        success: true,
        invitations: result.rows
      };
    } catch (error) {
      console.error('Get campaign invitations error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async cancelInvitation(campaignId, invitationId, userId) {
    try {
      // Verify user has permission
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Access denied');
      }

      // Cancel the invitation
      const updateQuery = `
        UPDATE invitations 
        SET status = 'cancelled'
        WHERE id = $1 AND campaign_id = $2 AND status = 'pending'
        RETURNING id
      `;
      
      const result = await this.client.query(updateQuery, [invitationId, campaignId]);
      
      if (result.rows.length === 0) {
        throw new Error('Invitation not found or cannot be cancelled');
      }

      return {
        success: true,
        message: 'Invitation cancelled successfully'
      };
    } catch (error) {
      console.error('Cancel invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async resendInvitation(campaignId, invitationId, userId) {
    try {
      // Verify user has permission
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Access denied');
      }

      // Get the invitation
      const invitationQuery = `
        SELECT invitee_email FROM invitations 
        WHERE id = $1 AND campaign_id = $2 AND status = 'pending'
      `;
      
      const invitationResult = await this.client.query(invitationQuery, [invitationId, campaignId]);
      
      if (invitationResult.rows.length === 0) {
        throw new Error('Invitation not found or cannot be resent');
      }

      // Generate new token and extend expiry
      const newToken = uuidv4();
      const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

      const updateQuery = `
        UPDATE invitations 
        SET token = $1, expires_at = $2
        WHERE id = $3
        RETURNING id, token, expires_at
      `;
      
      const result = await this.client.query(updateQuery, [newToken, newExpiresAt, invitationId]);

      return {
        success: true,
        message: 'Invitation resent successfully',
        invitation: {
          id: result.rows[0].id,
          token: result.rows[0].token,
          expires_at: result.rows[0].expires_at
        }
      };
    } catch (error) {
      console.error('Resend invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getPartyMembers(campaignId, userId) {
    try {
      // Verify access to campaign
      const accessResult = await this.getCampaign(campaignId, userId);
      
      if (!accessResult.success) {
        throw new Error(accessResult.error);
      }

      const query = `
        SELECT 
          p.id as participant_id,
          p.character_name,
          p.character_description,
          p.joined_at,
          p.is_active,
          u.id as user_id,
          u.username,
          u.first_name,
          u.last_name,
          u.avatar_url,
          up.display_name
        FROM participants p
        JOIN users u ON p.user_id = u.id
        LEFT JOIN user_profiles up ON u.id = up.user_id
        JOIN sessions s ON p.session_id = s.id
        WHERE s.campaign_id = $1
        ORDER BY p.joined_at ASC
      `;
      
      const result = await this.client.query(query, [campaignId]);

      return {
        success: true,
        members: result.rows
      };
    } catch (error) {
      console.error('Get party members error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async removeMember(campaignId, participantId, userId) {
    try {
      // Verify user has permission
      const hasPermission = await this.checkLeadershipPermission(campaignId, userId, 'can_kick');
      if (!hasPermission.success) {
        throw new Error(hasPermission.error);
      }

      if (!hasPermission.hasPermission) {
        throw new Error('Access denied - insufficient permissions to remove members');
      }

      // Check if trying to remove self
      const participantQuery = `
        SELECT p.user_id 
        FROM participants p
        JOIN sessions s ON p.session_id = s.id
        WHERE p.id = $1 AND s.campaign_id = $2
      `;
      
      const participantResult = await this.client.query(participantQuery, [participantId, campaignId]);
      
      if (participantResult.rows.length === 0) {
        throw new Error('Participant not found');
      }

      if (participantResult.rows[0].user_id === userId) {
        throw new Error('Cannot remove yourself from the campaign');
      }

      // Remove the participant
      const removeQuery = `
        UPDATE participants 
        SET is_active = false
        WHERE id = $1
        RETURNING id
      `;
      
      const result = await this.client.query(removeQuery, [participantId]);

      return {
        success: true,
        message: 'Member removed successfully'
      };
    } catch (error) {
      console.error('Remove member error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async updateMemberRole(campaignId, participantId, role, userId) {
    try {
      // Verify user has permission
      const hasPermission = await this.checkLeadershipPermission(campaignId, userId, 'can_manage_roles');
      if (!hasPermission.success) {
        throw new Error(hasPermission.error);
      }

      if (!hasPermission.hasPermission) {
        throw new Error('Access denied - insufficient permissions to manage roles');
      }

      // Validate role
      const validRoles = ['member', 'co-leader', 'leader'];
      if (!validRoles.includes(role)) {
        throw new Error('Invalid role specified');
      }

      // Get participant information
      const participantQuery = `
        SELECT p.*, u.username, u.email, s.campaign_id
        FROM participants p
        JOIN users u ON p.user_id = u.id
        JOIN sessions s ON p.session_id = s.id
        WHERE p.id = $1 AND s.campaign_id = $2
      `;
      const participantResult = await this.client.query(participantQuery, [participantId, campaignId]);

      if (participantResult.rows.length === 0) {
        throw new Error('Participant not found');
      }

      const participant = participantResult.rows[0];

      // Prevent assigning leader role to anyone other than creator
      if (role === 'leader' && participant.user_id !== userId) {
        const campaignResult = await this.getCampaign(campaignId, userId);
        if (!campaignResult.success || !campaignResult.campaign.is_creator) {
          throw new Error('Only campaign creator can assign leader role');
        }
      }

      // Set permissions based on role
      const permissions = this.getRolePermissions(role);

      // Update participant role
      const updateQuery = `
        UPDATE participants 
        SET role = $1, permissions = $2
        WHERE id = $3
        RETURNING id, role, permissions
      `;
      const updateResult = await this.client.query(updateQuery, [role, JSON.stringify(permissions), participantId]);

      // Update or create campaign role entry
      const upsertRoleQuery = `
        INSERT INTO campaign_roles (campaign_id, user_id, role, permissions, granted_by)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (campaign_id, user_id) DO UPDATE SET
          role = $3,
          permissions = $4,
          granted_by = $5,
          granted_at = CURRENT_TIMESTAMP,
          is_active = true
        RETURNING id
      `;
      
      await this.client.query(upsertRoleQuery, [
        campaignId,
        participant.user_id,
        role,
        JSON.stringify(permissions),
        userId
      ]);

      return {
        success: true,
        message: 'Role updated successfully',
        participant: {
          id: updateResult.rows[0].id,
          role: updateResult.rows[0].role,
          permissions: updateResult.rows[0].permissions
        }
      };
    } catch (error) {
      console.error('Update member role error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  getRolePermissions(role) {
    switch (role) {
      case 'leader':
        return {
          can_invite: true,
          can_kick: true,
          can_manage_roles: true,
          can_start_session: true,
          can_edit_campaign: true,
          can_transfer_leadership: true
        };
      case 'co-leader':
        return {
          can_invite: true,
          can_kick: true,
          can_manage_roles: false,
          can_start_session: true,
          can_edit_campaign: false,
          can_transfer_leadership: false
        };
      case 'member':
      default:
        return {
          can_invite: false,
          can_kick: false,
          can_manage_roles: false,
          can_start_session: false,
          can_edit_campaign: false,
          can_transfer_leadership: false
        };
    }
  }

  async checkLeadershipPermission(campaignId, userId, permission) {
    try {
      // Check if user is campaign creator (always has all permissions)
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (campaignResult.campaign.is_creator) {
        return {
          success: true,
          hasPermission: true,
          role: 'creator'
        };
      }

      // Check campaign role permissions
      const roleQuery = `
        SELECT role, permissions 
        FROM campaign_roles 
        WHERE campaign_id = $1 AND user_id = $2 AND is_active = true
      `;
      const roleResult = await this.client.query(roleQuery, [campaignId, userId]);

      if (roleResult.rows.length === 0) {
        // Check participant permissions as fallback
        const participantQuery = `
          SELECT p.role, p.permissions
          FROM participants p
          JOIN sessions s ON p.session_id = s.id
          WHERE s.campaign_id = $1 AND p.user_id = $2 AND p.is_active = true
        `;
        const participantResult = await this.client.query(participantQuery, [campaignId, userId]);

        if (participantResult.rows.length === 0) {
          return {
            success: true,
            hasPermission: false,
            role: 'none'
          };
        }

        const participant = participantResult.rows[0];
        const permissions = typeof participant.permissions === 'string' 
          ? JSON.parse(participant.permissions) 
          : participant.permissions || {};

        return {
          success: true,
          hasPermission: !!permissions[permission],
          role: participant.role || 'member'
        };
      }

      const userRole = roleResult.rows[0];
      const permissions = typeof userRole.permissions === 'string' 
        ? JSON.parse(userRole.permissions) 
        : userRole.permissions || {};

      return {
        success: true,
        hasPermission: !!permissions[permission],
        role: userRole.role
      };
    } catch (error) {
      console.error('Check leadership permission error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async transferLeadership(campaignId, newLeaderId, userId) {
    try {
      // Verify current user has permission to transfer leadership
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Only campaign creator can transfer leadership');
      }

      // Verify new leader is a participant
      const participantQuery = `
        SELECT p.*, u.username, u.email
        FROM participants p
        JOIN users u ON p.user_id = u.id
        JOIN sessions s ON p.session_id = s.id
        WHERE s.campaign_id = $1 AND p.user_id = $2 AND p.is_active = true
      `;
      const participantResult = await this.client.query(participantQuery, [campaignId, newLeaderId]);

      if (participantResult.rows.length === 0) {
        throw new Error('New leader must be an active participant in the campaign');
      }

      // Update campaign creator
      const updateCampaignQuery = `
        UPDATE campaigns
        SET creator_id = $1
        WHERE id = $2
        RETURNING id, title
      `;
      const updateResult = await this.client.query(updateCampaignQuery, [newLeaderId, campaignId]);

      // Update role permissions
      const leaderPermissions = this.getRolePermissions('leader');
      const memberPermissions = this.getRolePermissions('member');

      // Set new leader role
      await this.client.query(`
        INSERT INTO campaign_roles (campaign_id, user_id, role, permissions, granted_by)
        VALUES ($1, $2, 'leader', $3, $4)
        ON CONFLICT (campaign_id, user_id) DO UPDATE SET
          role = 'leader',
          permissions = $3,
          granted_by = $4,
          granted_at = CURRENT_TIMESTAMP,
          is_active = true
      `, [campaignId, newLeaderId, JSON.stringify(leaderPermissions), userId]);

      // Update previous leader to member
      await this.client.query(`
        INSERT INTO campaign_roles (campaign_id, user_id, role, permissions, granted_by)
        VALUES ($1, $2, 'member', $3, $4)
        ON CONFLICT (campaign_id, user_id) DO UPDATE SET
          role = 'member',
          permissions = $3,
          granted_by = $4,
          granted_at = CURRENT_TIMESTAMP,
          is_active = true
      `, [campaignId, userId, JSON.stringify(memberPermissions), newLeaderId]);

      // Update participant roles
      await this.client.query(`
        UPDATE participants 
        SET role = 'leader', permissions = $1
        WHERE user_id = $2 AND session_id IN (
          SELECT id FROM sessions WHERE campaign_id = $3
        )
      `, [JSON.stringify(leaderPermissions), newLeaderId, campaignId]);

      await this.client.query(`
        UPDATE participants 
        SET role = 'member', permissions = $1
        WHERE user_id = $2 AND session_id IN (
          SELECT id FROM sessions WHERE campaign_id = $3
        )
      `, [JSON.stringify(memberPermissions), userId, campaignId]);

      const participant = participantResult.rows[0];

      return {
        success: true,
        message: 'Leadership transferred successfully',
        newLeader: {
          id: newLeaderId,
          username: participant.username,
          email: participant.email
        }
      };
    } catch (error) {
      console.error('Transfer leadership error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCampaignLeadership(campaignId, userId) {
    try {
      // Verify user has access to campaign
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      // Get campaign creator
      const creatorQuery = `
        SELECT u.id, u.username, u.first_name, u.last_name, u.email, u.avatar_url
        FROM campaigns c
        JOIN users u ON c.creator_id = u.id
        WHERE c.id = $1
      `;
      const creatorResult = await this.client.query(creatorQuery, [campaignId]);

      // Get all role assignments
      const rolesQuery = `
        SELECT 
          cr.role,
          cr.permissions,
          cr.granted_at,
          cr.granted_by,
          u.id as user_id,
          u.username,
          u.first_name,
          u.last_name,
          u.email,
          u.avatar_url,
          granter.username as granted_by_username
        FROM campaign_roles cr
        JOIN users u ON cr.user_id = u.id
        LEFT JOIN users granter ON cr.granted_by = granter.id
        WHERE cr.campaign_id = $1 AND cr.is_active = true
        ORDER BY 
          CASE cr.role 
            WHEN 'leader' THEN 1
            WHEN 'co-leader' THEN 2
            WHEN 'member' THEN 3
          END,
          cr.granted_at ASC
      `;
      const rolesResult = await this.client.query(rolesQuery, [campaignId]);

      // Get participant roles for users not in campaign_roles
      const participantRolesQuery = `
        SELECT DISTINCT
          p.role,
          p.permissions,
          p.joined_at,
          u.id as user_id,
          u.username,
          u.first_name,
          u.last_name,
          u.email,
          u.avatar_url
        FROM participants p
        JOIN sessions s ON p.session_id = s.id
        JOIN users u ON p.user_id = u.id
        WHERE s.campaign_id = $1 AND p.is_active = true
          AND p.user_id NOT IN (
            SELECT user_id FROM campaign_roles 
            WHERE campaign_id = $1 AND is_active = true
          )
        ORDER BY p.joined_at ASC
      `;
      const participantRolesResult = await this.client.query(participantRolesQuery, [campaignId]);

      const leadership = {
        creator: creatorResult.rows[0],
        roles: rolesResult.rows.map(row => ({
          ...row,
          permissions: typeof row.permissions === 'string' 
            ? JSON.parse(row.permissions) 
            : row.permissions
        })),
        participants: participantRolesResult.rows.map(row => ({
          ...row,
          permissions: typeof row.permissions === 'string' 
            ? JSON.parse(row.permissions) 
            : row.permissions || this.getRolePermissions('member')
        }))
      };

      return {
        success: true,
        leadership
      };
    } catch (error) {
      console.error('Get campaign leadership error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCampaignMessages(campaignId, userId, limit = 50, offset = 0) {
    try {
      // Verify user has access to campaign
      const accessResult = await this.getCampaign(campaignId, userId);
      if (!accessResult.success) {
        throw new Error(accessResult.error);
      }

      const query = `
        SELECT 
          m.id,
          m.content,
          m.message_type,
          m.created_at,
          u.id as user_id,
          u.username,
          u.first_name,
          u.last_name,
          u.avatar_url,
          up.display_name,
          p.character_name
        FROM messages m
        LEFT JOIN users u ON m.user_id = u.id
        LEFT JOIN user_profiles up ON u.id = up.user_id
        LEFT JOIN participants p ON m.participant_id = p.id
        JOIN sessions s ON m.session_id = s.id
        WHERE s.campaign_id = $1
        ORDER BY m.created_at DESC
        LIMIT $2 OFFSET $3
      `;
      
      const result = await this.client.query(query, [campaignId, limit, offset]);
      
      // Reverse to get chronological order
      const messages = result.rows.reverse();

      return {
        success: true,
        messages: messages
      };
    } catch (error) {
      console.error('Get campaign messages error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async sendCampaignMessage(campaignId, userId, content, messageType = 'user') {
    try {
      // Verify user has access to campaign
      const accessResult = await this.getCampaign(campaignId, userId);
      if (!accessResult.success) {
        throw new Error(accessResult.error);
      }

      // Get or create active session
      let sessionQuery = `
        SELECT id FROM sessions 
        WHERE campaign_id = $1 AND status = 'active'
        ORDER BY created_at DESC
        LIMIT 1
      `;
      let sessionResult = await this.client.query(sessionQuery, [campaignId]);
      
      let sessionId;
      if (sessionResult.rows.length === 0) {
        // Create a new session
        const createSessionQuery = `
          INSERT INTO sessions (campaign_id, name, status)
          VALUES ($1, $2, 'active')
          RETURNING id
        `;
        const newSession = await this.client.query(createSessionQuery, [
          campaignId,
          `Chat Session`
        ]);
        sessionId = newSession.rows[0].id;
      } else {
        sessionId = sessionResult.rows[0].id;
      }

      // Get participant info if user is a participant
      let participantId = null;
      if (messageType === 'user') {
        const participantQuery = `
          SELECT p.id FROM participants p
          JOIN sessions s ON p.session_id = s.id
          WHERE s.campaign_id = $1 AND p.user_id = $2 AND p.is_active = true
        `;
        const participantResult = await this.client.query(participantQuery, [campaignId, userId]);
        
        if (participantResult.rows.length > 0) {
          participantId = participantResult.rows[0].id;
        }
      }

      // Insert message
      const messageQuery = `
        INSERT INTO messages (session_id, user_id, participant_id, message_type, content)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, created_at
      `;
      
      const messageResult = await this.client.query(messageQuery, [
        sessionId,
        userId,
        participantId,
        messageType,
        content
      ]);

      return {
        success: true,
        message: {
          id: messageResult.rows[0].id,
          content: content,
          message_type: messageType,
          created_at: messageResult.rows[0].created_at
        }
      };
    } catch (error) {
      console.error('Send campaign message error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getWaitingList(campaignId, userId) {
    try {
      // Verify user has access to campaign
      const accessResult = await this.getCampaign(campaignId, userId);
      if (!accessResult.success) {
        throw new Error(accessResult.error);
      }

      const query = `
        SELECT 
          wl.id,
          wl.priority,
          wl.character_name,
          wl.character_description,
          wl.notes,
          wl.status,
          wl.created_at,
          wl.updated_at,
          wl.user_id,
          u.username,
          u.first_name,
          u.last_name,
          u.avatar_url,
          up.display_name
        FROM waiting_list wl
        JOIN users u ON wl.user_id = u.id
        LEFT JOIN user_profiles up ON u.id = up.user_id
        WHERE wl.campaign_id = $1
        ORDER BY wl.priority DESC, wl.created_at ASC
      `;
      
      const result = await this.client.query(query, [campaignId]);
      
      // Check if current user is on the waiting list
      const userOnList = result.rows.some(item => item.user_id === userId);

      return {
        success: true,
        waitingList: result.rows,
        userOnList: userOnList
      };
    } catch (error) {
      console.error('Get waiting list error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async joinWaitingList(campaignId, userId, characterName = null, characterDescription = null, notes = null) {
    try {
      // Verify user has access to campaign
      const accessResult = await this.getCampaign(campaignId, userId);
      if (!accessResult.success) {
        throw new Error(accessResult.error);
      }

      // Check if user is already a participant
      const participantQuery = `
        SELECT p.id FROM participants p
        JOIN sessions s ON p.session_id = s.id
        WHERE s.campaign_id = $1 AND p.user_id = $2 AND p.is_active = true
      `;
      const participantResult = await this.client.query(participantQuery, [campaignId, userId]);
      
      if (participantResult.rows.length > 0) {
        throw new Error('You are already a participant in this campaign');
      }

      // Check if user is already on the waiting list
      const waitingListQuery = `
        SELECT id FROM waiting_list
        WHERE campaign_id = $1 AND user_id = $2
      `;
      const waitingResult = await this.client.query(waitingListQuery, [campaignId, userId]);
      
      if (waitingResult.rows.length > 0) {
        throw new Error('You are already on the waiting list for this campaign');
      }

      // Add user to waiting list
      const insertQuery = `
        INSERT INTO waiting_list (campaign_id, user_id, character_name, character_description, notes)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, created_at
      `;
      
      const result = await this.client.query(insertQuery, [
        campaignId,
        userId,
        characterName,
        characterDescription,
        notes
      ]);

      return {
        success: true,
        message: 'Successfully joined waiting list',
        waitingListEntry: {
          id: result.rows[0].id,
          created_at: result.rows[0].created_at
        }
      };
    } catch (error) {
      console.error('Join waiting list error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async leaveWaitingList(campaignId, userId) {
    try {
      // Remove user from waiting list
      const deleteQuery = `
        DELETE FROM waiting_list
        WHERE campaign_id = $1 AND user_id = $2
        RETURNING id
      `;
      
      const result = await this.client.query(deleteQuery, [campaignId, userId]);
      
      if (result.rows.length === 0) {
        throw new Error('You are not on the waiting list for this campaign');
      }

      return {
        success: true,
        message: 'Successfully left waiting list'
      };
    } catch (error) {
      console.error('Leave waiting list error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async removeFromWaitingList(campaignId, waitingListId, userId) {
    try {
      // Verify user has permission
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Access denied - only campaign creator can remove users from waiting list');
      }

      // Remove user from waiting list
      const deleteQuery = `
        DELETE FROM waiting_list
        WHERE id = $1 AND campaign_id = $2
        RETURNING id
      `;
      
      const result = await this.client.query(deleteQuery, [waitingListId, campaignId]);
      
      if (result.rows.length === 0) {
        throw new Error('Waiting list entry not found');
      }

      return {
        success: true,
        message: 'Successfully removed user from waiting list'
      };
    } catch (error) {
      console.error('Remove from waiting list error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async inviteFromWaitingList(campaignId, waitingListId, userId) {
    try {
      // Verify user has permission
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      if (!campaignResult.campaign.is_creator) {
        throw new Error('Access denied - only campaign creator can invite users from waiting list');
      }

      // Get waiting list entry
      const waitingListQuery = `
        SELECT wl.*, u.email
        FROM waiting_list wl
        JOIN users u ON wl.user_id = u.id
        WHERE wl.id = $1 AND wl.campaign_id = $2
      `;
      
      const waitingResult = await this.client.query(waitingListQuery, [waitingListId, campaignId]);
      
      if (waitingResult.rows.length === 0) {
        throw new Error('Waiting list entry not found');
      }

      const waitingListEntry = waitingResult.rows[0];

      // Create invitation
      const inviteResult = await this.createPartyInvitation(
        userId,
        campaignId,
        waitingListEntry.email,
        'You have been invited from the waiting list!'
      );

      if (!inviteResult.success) {
        throw new Error(inviteResult.error);
      }

      // Update waiting list status
      const updateQuery = `
        UPDATE waiting_list
        SET status = 'invited'
        WHERE id = $1
        RETURNING id
      `;
      
      await this.client.query(updateQuery, [waitingListId]);

      return {
        success: true,
        message: 'Successfully invited user from waiting list'
      };
    } catch (error) {
      console.error('Invite from waiting list error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async validatePartyComposition(campaignId, userId) {
    try {
      // Get campaign details
      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      const campaign = campaignResult.campaign;

      // Get current party members
      const membersResult = await this.getPartyMembers(campaignId, userId);
      if (!membersResult.success) {
        throw new Error(membersResult.error);
      }

      const members = membersResult.members.filter(m => m.is_active);
      const validationResult = {
        success: true,
        valid: true,
        issues: [],
        warnings: [],
        suggestions: []
      };

      // Check party size
      if (members.length === 0) {
        validationResult.issues.push({
          type: 'empty_party',
          message: 'Party has no members',
          severity: 'error'
        });
        validationResult.valid = false;
      } else if (members.length > campaign.max_participants) {
        validationResult.issues.push({
          type: 'oversize_party',
          message: `Party has ${members.length} members, but maximum is ${campaign.max_participants}`,
          severity: 'error'
        });
        validationResult.valid = false;
      }

      // Check for minimum party size (typically 2-3 for effective gameplay)
      if (members.length < 2) {
        validationResult.warnings.push({
          type: 'small_party',
          message: 'Party size is very small - consider adding more members for better gameplay',
          severity: 'warning'
        });
      }

      // Check for characters without names/descriptions
      const membersWithoutCharacters = members.filter(m => !m.character_name || !m.character_description);
      if (membersWithoutCharacters.length > 0) {
        validationResult.warnings.push({
          type: 'incomplete_characters',
          message: `${membersWithoutCharacters.length} member(s) haven't completed their character setup`,
          severity: 'warning',
          details: membersWithoutCharacters.map(m => ({
            username: m.username,
            issues: [
              !m.character_name ? 'Missing character name' : null,
              !m.character_description ? 'Missing character description' : null
            ].filter(Boolean)
          }))
        });
      }

      // Check for duplicate character names
      const characterNames = members
        .filter(m => m.character_name)
        .map(m => m.character_name.toLowerCase());
      const duplicates = characterNames.filter((name, index) => 
        characterNames.indexOf(name) !== index
      );
      
      if (duplicates.length > 0) {
        validationResult.issues.push({
          type: 'duplicate_characters',
          message: 'Multiple characters have the same name',
          severity: 'error',
          details: [...new Set(duplicates)]
        });
        validationResult.valid = false;
      }

      // AI personality based suggestions
      if (campaign.ai_personality) {
        const { difficulty, style } = campaign.ai_personality;
        
        // Suggest optimal party size based on difficulty
        if (difficulty === 'hard' || difficulty === 'deadly') {
          if (members.length < 4) {
            validationResult.suggestions.push({
              type: 'party_size_recommendation',
              message: `For ${difficulty} difficulty, consider having 4+ party members for better survival chances`,
              severity: 'suggestion'
            });
          }
        }

        // Style-based suggestions
        if (style === 'tactical' && members.length < 3) {
          validationResult.suggestions.push({
            type: 'tactical_composition',
            message: 'Tactical campaigns work best with 3+ members for diverse strategy options',
            severity: 'suggestion'
          });
        }

        if (style === 'roleplay' && members.length > 6) {
          validationResult.suggestions.push({
            type: 'roleplay_composition',
            message: 'Roleplay-focused campaigns may benefit from smaller groups for more individual attention',
            severity: 'suggestion'
          });
        }
      }

      return validationResult;
    } catch (error) {
      console.error('Validate party composition error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCompositionReport(campaignId, userId) {
    try {
      const validation = await this.validatePartyComposition(campaignId, userId);
      if (!validation.success) {
        throw new Error(validation.error);
      }

      const membersResult = await this.getPartyMembers(campaignId, userId);
      if (!membersResult.success) {
        throw new Error(membersResult.error);
      }

      const campaignResult = await this.getCampaign(campaignId, userId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      const members = membersResult.members.filter(m => m.is_active);
      const campaign = campaignResult.campaign;

      return {
        success: true,
        report: {
          campaign: {
            title: campaign.title,
            maxParticipants: campaign.max_participants,
            aiPersonality: campaign.ai_personality
          },
          composition: {
            totalMembers: members.length,
            membersWithCharacters: members.filter(m => m.character_name && m.character_description).length,
            readyForPlay: validation.valid && members.length >= 2
          },
          validation: {
            valid: validation.valid,
            issues: validation.issues,
            warnings: validation.warnings,
            suggestions: validation.suggestions
          },
          members: members.map(m => ({
            username: m.username,
            characterName: m.character_name || null,
            hasDescription: !!m.character_description,
            joinedAt: m.joined_at
          }))
        }
      };
    } catch (error) {
      console.error('Get composition report error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async validateInvitation(campaignId, inviteeEmail, inviterId) {
    try {
      // Get campaign details
      const campaignResult = await this.getCampaign(campaignId, inviterId);
      if (!campaignResult.success) {
        throw new Error(campaignResult.error);
      }

      const campaign = campaignResult.campaign;

      // Check current composition
      const validation = await this.validatePartyComposition(campaignId, inviterId);
      if (!validation.success) {
        throw new Error(validation.error);
      }

      const membersResult = await this.getPartyMembers(campaignId, inviterId);
      if (!membersResult.success) {
        throw new Error(membersResult.error);
      }

      const currentMembers = membersResult.members.filter(m => m.is_active);
      const invitationResult = {
        success: true,
        canInvite: true,
        issues: [],
        warnings: []
      };

      // Check if adding one more member would exceed capacity
      if (currentMembers.length >= campaign.max_participants) {
        invitationResult.issues.push({
          type: 'party_full',
          message: `Party is at maximum capacity (${campaign.max_participants} members)`,
          severity: 'error'
        });
        invitationResult.canInvite = false;
      }

      // Check if invitee is already a member
      const memberEmailsQuery = `
        SELECT DISTINCT u.email
        FROM participants p
        JOIN sessions s ON p.session_id = s.id
        JOIN users u ON p.user_id = u.id
        WHERE s.campaign_id = $1 AND p.is_active = true
      `;
      const memberEmailsResult = await this.client.query(memberEmailsQuery, [campaignId]);
      const memberEmails = memberEmailsResult.rows.map(row => row.email);
      
      if (memberEmails.includes(inviteeEmail)) {
        invitationResult.issues.push({
          type: 'already_member',
          message: 'User is already a member of this campaign',
          severity: 'error'
        });
        invitationResult.canInvite = false;
      }

      // Check pending invitations
      const pendingQuery = `
        SELECT id FROM invitations 
        WHERE campaign_id = $1 AND invitee_email = $2 AND status = 'pending'
      `;
      const pendingResult = await this.client.query(pendingQuery, [campaignId, inviteeEmail]);
      
      if (pendingResult.rows.length > 0) {
        invitationResult.issues.push({
          type: 'pending_invitation',
          message: 'User already has a pending invitation to this campaign',
          severity: 'error'
        });
        invitationResult.canInvite = false;
      }

      // Party size warnings
      if (currentMembers.length + 1 > 6) {
        invitationResult.warnings.push({
          type: 'large_party',
          message: 'Large parties may be difficult to manage effectively',
          severity: 'warning'
        });
      }

      return invitationResult;
    } catch (error) {
      console.error('Validate invitation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new CampaignService();