const request = require('supertest');
const app = require('../index');
const { pool, initDatabase } = require('../database/pg-client');
const redisClient = require('../database/redis-client');
const jwt = require('jsonwebtoken');

// Increase timeout for database operations
jest.setTimeout(30000);

describe('Waiting List API', () => {
  let testUser1, testUser2, testCampaign, authToken1, authToken2;

  beforeAll(async () => {
    await redisClient.connect();
    await initDatabase();
    
    // Clean up existing test data
    await pool.query("DELETE FROM waiting_list WHERE id > 0");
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
        max_participants: 2,
        is_public: true
      });
    
    testCampaign = campaignResponse.body.campaign;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query("DELETE FROM waiting_list WHERE id > 0");
    await pool.query("DELETE FROM participants WHERE id > 0");
    await pool.query("DELETE FROM sessions WHERE id > 0");
    await pool.query("DELETE FROM campaigns WHERE id > 0");
    await pool.query("DELETE FROM users WHERE email LIKE '%test%'");
    
    await pool.end();
    await redisClient.disconnect();
  });

  describe('GET /api/campaigns/:id/waiting-list', () => {
    test('should return empty waiting list for new campaign', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.waitingList).toEqual([]);
      expect(response.body.userOnList).toBe(false);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`);

      expect(response.status).toBe(401);
    });

    test('should return 404 for non-existent campaign', async () => {
      const response = await request(app)
        .get('/api/campaigns/999/waiting-list')
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/campaigns/:id/waiting-list', () => {
    test('should allow user to join waiting list', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken2}`)
        .send({
          character_name: 'Test Character',
          character_description: 'A test character'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('joined waiting list');
    });

    test('should prevent duplicate entries', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken2}`)
        .send({
          character_name: 'Test Character',
          character_description: 'A test character'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('already on the waiting list');
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .send({
          character_name: 'Test Character'
        });

      expect(response.status).toBe(401);
    });
  });

  describe('DELETE /api/campaigns/:id/waiting-list', () => {
    test('should allow user to leave waiting list', async () => {
      const response = await request(app)
        .delete(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken2}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('left waiting list');
    });

    test('should return error if user not on waiting list', async () => {
      const response = await request(app)
        .delete(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken2}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('not on the waiting list');
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .delete(`/api/campaigns/${testCampaign.id}/waiting-list`);

      expect(response.status).toBe(401);
    });
  });

  describe('Creator-only operations', () => {
    beforeEach(async () => {
      // Add user2 back to waiting list for testing
      await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken2}`)
        .send({
          character_name: 'Test Character',
          character_description: 'A test character'
        });
    });

    test('should allow creator to remove user from waiting list', async () => {
      // First get the waiting list entry ID
      const listResponse = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken1}`);

      const waitingListId = listResponse.body.waitingList[0].id;

      const response = await request(app)
        .delete(`/api/campaigns/${testCampaign.id}/waiting-list/${waitingListId}`)
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('removed user from waiting list');
    });

    test('should not allow non-creator to remove user from waiting list', async () => {
      // First get the waiting list entry ID
      const listResponse = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken1}`);

      const waitingListId = listResponse.body.waitingList[0].id;

      const response = await request(app)
        .delete(`/api/campaigns/${testCampaign.id}/waiting-list/${waitingListId}`)
        .set('Authorization', `Bearer ${authToken2}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Access denied');
    });

    test('should allow creator to invite user from waiting list', async () => {
      // First get the waiting list entry ID
      const listResponse = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken1}`);

      const waitingListId = listResponse.body.waitingList[0].id;

      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list/${waitingListId}/invite`)
        .set('Authorization', `Bearer ${authToken1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('invited user from waiting list');
    });

    test('should not allow non-creator to invite user from waiting list', async () => {
      // First get the waiting list entry ID
      const listResponse = await request(app)
        .get(`/api/campaigns/${testCampaign.id}/waiting-list`)
        .set('Authorization', `Bearer ${authToken1}`);

      const waitingListId = listResponse.body.waitingList[0].id;

      const response = await request(app)
        .post(`/api/campaigns/${testCampaign.id}/waiting-list/${waitingListId}/invite`)
        .set('Authorization', `Bearer ${authToken2}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Access denied');
    });
  });
});