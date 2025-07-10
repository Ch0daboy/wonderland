const request = require('supertest');
const app = require('../index');
const { pool, initDatabase } = require('../database/pg-client');
const redisClient = require('../database/redis-client');

// Increase timeout for database operations
jest.setTimeout(30000);

describe('Composition Validation API', () => {
  let testUser, testCampaign, authToken;

  beforeAll(async () => {
    await redisClient.connect();
    await initDatabase();
    
    // Clean up existing test data
    await pool.query("DELETE FROM participants WHERE id > 0");
    await pool.query("DELETE FROM sessions WHERE id > 0");
    await pool.query("DELETE FROM campaigns WHERE id > 0");
    await pool.query("DELETE FROM users WHERE email LIKE '%test%'");
    
    // Create test user
    const userResponse = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        first_name: 'Test',
        last_name: 'User'
      });
    
    testUser = userResponse.body.user;
    authToken = userResponse.body.token;

    // Create test campaign
    const campaignResponse = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Test Campaign',
        description: 'Test description',
        system_prompt: 'Test system',
        ai_personality: { 
          difficulty: 'medium', 
          style: 'adventure',
          creativity: 'balanced'
        },
        max_participants: 4,
        is_public: true
      });
    
    testCampaign = campaignResponse.body.campaign;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query("DELETE FROM participants WHERE id > 0");
    await pool.query("DELETE FROM sessions WHERE id > 0");
    await pool.query("DELETE FROM campaigns WHERE id > 0");
    await pool.query("DELETE FROM users WHERE email LIKE '%test%'");
    
    await pool.end();
    await redisClient.disconnect();
  });

  describe('GET /api/campaigns/:id/composition/validate', () => {
    test('should validate party composition', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/validate`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('valid');
      expect(response.body).toHaveProperty('issues');
      expect(response.body).toHaveProperty('warnings');
      expect(response.body).toHaveProperty('suggestions');
    });

    test('should return empty party validation', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/validate`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.valid).toBe(false);
      expect(response.body.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'empty_party'
          })
        ])
      );
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/validate`);

      expect(response.status).toBe(401);
    });

    test('should return 404 for non-existent campaign', async () => {
      const response = await request(app)
        .get('/api/campaigns/999/composition/validate')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/campaigns/:id/composition/report', () => {
    test('should return composition report', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/report`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.report).toHaveProperty('campaign');
      expect(response.body.report).toHaveProperty('composition');
      expect(response.body.report).toHaveProperty('validation');
      expect(response.body.report).toHaveProperty('members');
      
      // Check campaign details
      expect(response.body.report.campaign.title).toBe('Test Campaign');
      expect(response.body.report.campaign.maxParticipants).toBe(4);
      expect(response.body.report.campaign.aiPersonality).toHaveProperty('difficulty');
      expect(response.body.report.campaign.aiPersonality).toHaveProperty('style');
      
      // Check composition details
      expect(response.body.report.composition.totalMembers).toBe(0);
      expect(response.body.report.composition.membersWithCharacters).toBe(0);
      expect(response.body.report.composition.readyForPlay).toBe(false);
    });

    test('should include validation details in report', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/report`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.report.validation).toHaveProperty('valid');
      expect(response.body.report.validation).toHaveProperty('issues');
      expect(response.body.report.validation).toHaveProperty('warnings');
      expect(response.body.report.validation).toHaveProperty('suggestions');
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/report`);

      expect(response.status).toBe(401);
    });
  });

  describe('Composition validation with members', () => {
    beforeEach(async () => {
      // Create a session and add a participant
      const sessionResponse = await pool.query(
        'INSERT INTO sessions (campaign_id, name, status) VALUES ($1, $2, $3) RETURNING id',
        [testCampaign.id, 'Test Session', 'active']
      );
      const sessionId = sessionResponse.rows[0].id;

      // Add participant
      await pool.query(
        'INSERT INTO participants (session_id, user_id, character_name, character_description) VALUES ($1, $2, $3, $4)',
        [sessionId, testUser.id, 'Test Character', 'A test character description']
      );
    });

    afterEach(async () => {
      // Clean up participants and sessions
      await pool.query("DELETE FROM participants WHERE id > 0");
      await pool.query("DELETE FROM sessions WHERE id > 0");
    });

    test('should validate party with members', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/validate`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.valid).toBe(true);
      expect(response.body.issues).toEqual([]);
    });

    test('should include member details in report', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/composition/report`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.report.composition.totalMembers).toBe(1);
      expect(response.body.report.composition.membersWithCharacters).toBe(1);
      expect(response.body.report.composition.readyForPlay).toBe(true);
      expect(response.body.report.members).toHaveLength(1);
      expect(response.body.report.members[0].username).toBe('testuser');
      expect(response.body.report.members[0].characterName).toBe('Test Character');
      expect(response.body.report.members[0].hasDescription).toBe(true);
    });
  });
});