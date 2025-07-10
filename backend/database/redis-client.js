const redis = require('redis');
const dotenv = require('dotenv');

dotenv.config({ path: '../../.env' });

const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
const REDIS_PORT = process.env.REDIS_PORT || 6379;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || null;

class RedisClient {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    if (this.isConnected && this.client) {
      return this.client;
    }

    try {
      this.client = redis.createClient({
        socket: {
          host: REDIS_HOST,
          port: REDIS_PORT,
          reconnectStrategy: (retries) => {
            if (retries > 3) {
              console.error('Redis connection failed after 3 retries');
              return new Error('Redis connection failed');
            }
            return Math.min(retries * 50, 500);
          }
        },
        password: REDIS_PASSWORD,
        legacyMode: false
      });

      // Event listeners
      this.client.on('connect', () => {
        console.log('Redis client connected');
        this.isConnected = true;
      });

      this.client.on('error', (err) => {
        console.error('Redis error:', err);
        this.isConnected = false;
      });

      this.client.on('end', () => {
        console.log('Redis client disconnected');
        this.isConnected = false;
      });

      await this.client.connect();
      return this.client;
    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.disconnect();
      this.isConnected = false;
    }
  }

  // Session management methods
  async setSession(sessionId, sessionData, ttl = 3600) {
    try {
      const key = `session:${sessionId}`;
      const value = JSON.stringify(sessionData);
      await this.client.setEx(key, ttl, value);
      return true;
    } catch (error) {
      console.error('Error setting session:', error);
      return false;
    }
  }

  async getSession(sessionId) {
    try {
      const key = `session:${sessionId}`;
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  }

  async deleteSession(sessionId) {
    try {
      const key = `session:${sessionId}`;
      await this.client.del(key);
      return true;
    } catch (error) {
      console.error('Error deleting session:', error);
      return false;
    }
  }

  // Caching methods
  async set(key, value, ttl = 3600) {
    try {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
      await this.client.setEx(key, ttl, stringValue);
      return true;
    } catch (error) {
      console.error('Error setting cache:', error);
      return false;
    }
  }

  async get(key) {
    try {
      const value = await this.client.get(key);
      if (!value) return null;
      
      // Try to parse as JSON, fallback to string
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    } catch (error) {
      console.error('Error getting cache:', error);
      return null;
    }
  }

  async del(key) {
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      console.error('Error deleting cache:', error);
      return false;
    }
  }

  // Real-time session management
  async addUserToSession(sessionId, userId, userData) {
    try {
      const key = `session:${sessionId}:users`;
      await this.client.hSet(key, userId, JSON.stringify(userData));
      await this.client.expire(key, 3600); // 1 hour TTL
      return true;
    } catch (error) {
      console.error('Error adding user to session:', error);
      return false;
    }
  }

  async removeUserFromSession(sessionId, userId) {
    try {
      const key = `session:${sessionId}:users`;
      await this.client.hDel(key, userId);
      return true;
    } catch (error) {
      console.error('Error removing user from session:', error);
      return false;
    }
  }

  async getSessionUsers(sessionId) {
    try {
      const key = `session:${sessionId}:users`;
      const users = await this.client.hGetAll(key);
      const parsed = {};
      
      for (const [userId, userData] of Object.entries(users)) {
        parsed[userId] = JSON.parse(userData);
      }
      
      return parsed;
    } catch (error) {
      console.error('Error getting session users:', error);
      return {};
    }
  }

  // Rate limiting
  async checkRateLimit(identifier, limit = 100, window = 3600) {
    try {
      const key = `ratelimit:${identifier}`;
      const current = await this.client.get(key);
      
      if (!current) {
        await this.client.setEx(key, window, 1);
        return { allowed: true, remaining: limit - 1 };
      }
      
      const count = parseInt(current);
      if (count >= limit) {
        const ttl = await this.client.ttl(key);
        return { allowed: false, remaining: 0, resetTime: ttl };
      }
      
      await this.client.incr(key);
      return { allowed: true, remaining: limit - count - 1 };
    } catch (error) {
      console.error('Error checking rate limit:', error);
      return { allowed: true, remaining: limit };
    }
  }

  // Pub/Sub for real-time features
  async publish(channel, message) {
    try {
      const stringMessage = typeof message === 'string' ? message : JSON.stringify(message);
      await this.client.publish(channel, stringMessage);
      return true;
    } catch (error) {
      console.error('Error publishing message:', error);
      return false;
    }
  }

  async subscribe(channel, callback) {
    try {
      const subscriber = this.client.duplicate();
      await subscriber.connect();
      
      await subscriber.subscribe(channel, (message) => {
        try {
          const parsed = JSON.parse(message);
          callback(parsed);
        } catch {
          callback(message);
        }
      });
      
      return subscriber;
    } catch (error) {
      console.error('Error subscribing to channel:', error);
      return null;
    }
  }

  // Health check
  async ping() {
    try {
      const response = await this.client.ping();
      return response === 'PONG';
    } catch (error) {
      console.error('Redis ping failed:', error);
      return false;
    }
  }
}

// Create singleton instance
const redisClient = new RedisClient();

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Closing Redis connection...');
  await redisClient.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Closing Redis connection...');
  await redisClient.disconnect();
  process.exit(0);
});

module.exports = redisClient;