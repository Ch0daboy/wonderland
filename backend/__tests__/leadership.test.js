const request = require('supertest');
const app = require('../index');
const { pool, initDatabase } = require('../database/pg-client');
const redisClient = require('../database/redis-client');

// Increase timeout for database operations
jest.setTimeout(30000);

describe('Leadership Management API', () => {
  let testUser1, testUser2, testCampaign, authToken1, authToken2;

  beforeAll(async () => {
    await redisClient.connect();
    await initDatabase();
    
    // Clean up existing test data
    await pool.query("DELETE FROM campaign_roles WHERE id > 0");
    await pool.query("DELETE FROM participants WHERE id > 0");
    await pool.query("DELETE FROM sessions WHERE id > 0");
    await pool.query("DELETE FROM campaigns WHERE id > 0");
    await pool.query("DELETE FROM users WHERE email LIKE '%test%'");
    
    // Create test users
    const user1Response = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser1',
        email: 'test1@example.com',
        password: 'password123',
        first_name: 'Test',
        last_name: 'User1'
      });
    
    testUser1 = user1Response.body.user;
    authToken1 = user1Response.body.token;

    const user2Response = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser2',
        email: 'test2@example.com',
        password: 'password123',
        first_name: 'Test',
        last_name: 'User2'
      });
    
    testUser2 = user2Response.body.user;
    authToken2 = user2Response.body.token;

    // Create test campaign
    const campaignResponse = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${authToken1}`)
      .send({
        title: 'Test Campaign',
        description: 'Test description',
        system_prompt: 'Test system',
        ai_personality: { difficulty: 'medium', style: 'adventure' },
        max_participants: 4,
        is_public: true
      });
    
    testCampaign = campaignResponse.body.campaign;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query("DELETE FROM campaign_roles WHERE id > 0");
    await pool.query("DELETE FROM participants WHERE id > 0");
    await pool.query("DELETE FROM sessions WHERE id > 0");
    await pool.query("DELETE FROM campaigns WHERE id > 0");
    await pool.query("DELETE FROM users WHERE email LIKE '%test%'");
    
    await pool.end();
    await redisClient.disconnect();
  });

  describe('GET /api/campaigns/:id/leadership', () => {
    test('should return leadership information for creator', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/leadership`)
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.leadership).toHaveProperty('creator');
      expect(response.body.leadership).toHaveProperty('roles');
      expect(response.body.leadership).toHaveProperty('participants');
      expect(response.body.leadership.creator.username).toBe('testuser1');
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/leadership`);

      expect(response.status).toBe(401);
    });

    test('should return 404 for non-existent campaign', async () => {
      const response = await request(app)
        .get('/api/campaigns/999/leadership')
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/campaigns/:id/leadership/check/:permission', () => {
    test('should return creator permissions', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/leadership/check/can_manage_roles`)
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.hasPermission).toBe(true);
      expect(response.body.role).toBe('creator');
    });

    test('should return false for non-creator without permissions', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/leadership/check/can_manage_roles`)
        .set('Authorization', `Bearer ${authToken2}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.hasPermission).toBe(false);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/leadership/check/can_manage_roles`);

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/campaigns/:id/leadership/transfer', () => {
    beforeEach(async () => {
      // Create a session and add user2 as participant
      const sessionResponse = await pool.query(
        'INSERT INTO sessions (campaign_id, name, status) VALUES ($1, $2, $3) RETURNING id',
        [testCampaign.id, 'Test Session', 'active']
      );
      const sessionId = sessionResponse.rows[0].id;

      await pool.query(
        'INSERT INTO participants (session_id, user_id, character_name, character_description) VALUES ($1, $2, $3, $4)',
        [sessionId, testUser2.id, 'Test Character', 'A test character']
      );
    });

    afterEach(async () => {
      // Clean up and reset campaign ownership
      await pool.query("DELETE FROM campaign_roles WHERE id > 0");
      await pool.query("DELETE FROM participants WHERE id > 0");
      await pool.query("DELETE FROM sessions WHERE id > 0");
      await pool.query("UPDATE campaigns SET creator_id = $1 WHERE id = $2", [testUser1.id, testCampaign.id]);
    });

    test('should allow creator to transfer leadership', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/leadership/transfer`)
        .set('Authorization', `Bearer ${authToken1}`)
        .send({
          new_leader_id: testUser2.id
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('transferred successfully');
      expect(response.body.newLeader.username).toBe('testuser2');
    });

    test('should not allow non-creator to transfer leadership', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/leadership/transfer`)
        .set('Authorization', `Bearer ${authToken2}`)
        .send({
          new_leader_id: testUser1.id
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Only campaign creator');
    });

    test('should require new leader to be a participant', async () => {
      // Create a third user who is not a participant
      const user3Response = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'testuser3',
          email: 'test3@example.com',
          password: 'password123',
          first_name: 'Test',
          last_name: 'User3'
        });

      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/leadership/transfer`)
        .set('Authorization', `Bearer ${authToken1}`)
        .send({
          new_leader_id: user3Response.body.user.id
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('must be an active participant');

      // Clean up
      await pool.query("DELETE FROM users WHERE id = $1", [user3Response.body.user.id]);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/leadership/transfer`)
        .send({
          new_leader_id: testUser2.id
        });

      expect(response.status).toBe(401);
    });
  });

  describe('Role Management', () => {
    let participantId;

    beforeEach(async () => {
      // Create a session and add user2 as participant
      const sessionResponse = await pool.query(
        'INSERT INTO sessions (campaign_id, name, status) VALUES ($1, $2, $3) RETURNING id',
        [testCampaign.id, 'Test Session', 'active']
      );
      const sessionId = sessionResponse.rows[0].id;

      const participantResponse = await pool.query(
        'INSERT INTO participants (session_id, user_id, character_name, character_description) VALUES ($1, $2, $3, $4) RETURNING id',
        [sessionId, testUser2.id, 'Test Character', 'A test character']
      );
      participantId = participantResponse.rows[0].id;
    });

    afterEach(async () => {
      await pool.query("DELETE FROM campaign_roles WHERE id > 0");
      await pool.query("DELETE FROM participants WHERE id > 0");
      await pool.query("DELETE FROM sessions WHERE id > 0");
    });

    test('should allow creator to update member roles', async () => {
      const response = await request(app)
        .put(`/api/campaigns/${testCampaign.id}/members/${participantId}`)
        .set('Authorization', `Bearer ${authToken1}`)
        .send({
          role: 'co-leader'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Role updated successfully');
    });

    test('should not allow non-creator to update member roles', async () => {
      const response = await request(app)
        .put(`/api/campaigns/${testCampaign.id}/members/${participantId}`)
        .set('Authorization', `Bearer ${authToken2}`)
        .send({
          role: 'co-leader'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('insufficient permissions');
    });
  });
});