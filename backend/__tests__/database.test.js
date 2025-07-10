const { pool, initDatabase } = require('../database/pg-client');
const redisClient = require('../database/redis-client');
const { connectToMongoDB, mongoose } = require('../database/mongo-client');

// Increase timeout for database connections
jest.setTimeout(30000);

describe('Database Connections', () => {
  beforeAll(async () => {
    await redisClient.connect();
    await connectToMongoDB();
  });

  afterAll(async () => {
    await pool.end();
    await redisClient.disconnect();
    await mongoose.connection.close();
  });

  test('should connect to PostgreSQL and initialize schema', async () => {
    await initDatabase();
    const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    const tableNames = res.rows.map(row => row.table_name);
    expect(tableNames).toContain('users');
    expect(tableNames).toContain('campaigns');
  });

  test('should connect to Redis', async () => {
    const isConnected = await redisClient.ping();
    expect(isConnected).toBe(true);
  });

  test('should connect to MongoDB', async () => {
    const dbState = mongoose.connection.readyState;
    expect(dbState).toBe(1);
  });
});