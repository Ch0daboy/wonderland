const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const {
  corsOptions,
  generalLimiter,
  securityHeaders,
  requestLogger,
  errorHandler
} = require('./middleware/security');
const redisClient = require('./database/redis-client');

dotenv.config({ path: '../.env' });

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(securityHeaders);

// CORS configuration
app.use(cors(corsOptions));

// Rate limiting
app.use(generalLimiter);

// Request logging
app.use(requestLogger);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Initialize Redis connection (non-blocking)
redisClient.connect().catch(err => {
  console.warn('Redis connection failed, continuing without Redis:', err.message);
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/content', require('./routes/content'));
app.use('/api/friends', require('./routes/friends'));
app.use('/api/campaigns', require('./routes/campaigns'));

// Basic route
app.get('/', (req, res) => {
  res.json({ message: 'Wonderland API is running!' });
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const redisStatus = await redisClient.ping();
    res.json({ 
      status: 'OK', 
      timestamp: new Date().toISOString(),
      services: {
        redis: redisStatus ? 'connected' : 'disconnected'
      }
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'ERROR', 
      timestamp: new Date().toISOString(),
      error: 'Service health check failed'
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handling middleware (must be last)
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});