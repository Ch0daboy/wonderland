const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: '../../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/wonderland';

// Campaign Content Schema - MongoDB
const campaignContentSchema = new mongoose.Schema({
  campaignId: {
    type: String,
    required: true,
    index: true
  },
  storyElements: {
    worldBuilding: {
      type: String,
      default: ''
    },
    setting: {
      type: String,
      default: ''
    },
    theme: {
      type: String,
      default: ''
    },
    tone: {
      type: String,
      default: ''
    }
  },
  characters: [{
    name: String,
    description: String,
    personality: String,
    backstory: String,
    relationships: [String],
    stats: mongoose.Schema.Types.Mixed,
    imageUrl: String,
    isNPC: { type: Boolean, default: false },
    createdBy: String
  }],
  scenes: [{
    title: String,
    description: String,
    location: String,
    mood: String,
    objectives: [String],
    challenges: [String],
    rewards: [String],
    outcomes: [String],
    npcs: [String],
    items: [String],
    order: Number,
    isCompleted: { type: Boolean, default: false }
  }],
  items: [{
    name: String,
    description: String,
    type: String,
    rarity: String,
    effects: [String],
    value: Number,
    imageUrl: String,
    location: String,
    owner: String
  }],
  locations: [{
    name: String,
    description: String,
    type: String,
    connections: [String],
    features: [String],
    secrets: [String],
    imageUrl: String,
    isDiscovered: { type: Boolean, default: false }
  }],
  rules: {
    systemType: {
      type: String,
      default: 'narrative'
    },
    customRules: [String],
    dice: {
      type: String,
      default: 'd20'
    },
    stats: [String],
    skills: [String]
  },
  aiPersonality: {
    voice: String,
    style: String,
    tendencies: [String],
    restrictions: [String],
    favoriteResponses: [String]
  },
  media: [{
    type: String, // 'image', 'audio', 'video', 'document'
    url: String,
    filename: String,
    description: String,
    tags: [String],
    uploadedBy: String,
    uploadedAt: { type: Date, default: Date.now }
  }],
  version: {
    type: Number,
    default: 1
  },
  lastModified: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  versionKey: false
});

// Session State Schema - MongoDB
const sessionStateSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  currentScene: {
    sceneId: String,
    progress: Number,
    notes: String
  },
  gameState: {
    turn: Number,
    phase: String,
    activePlayer: String,
    lastAction: String,
    conditions: [String],
    environment: mongoose.Schema.Types.Mixed
  },
  playerStates: [{
    userId: String,
    participantId: String,
    characterName: String,
    health: Number,
    resources: mongoose.Schema.Types.Mixed,
    inventory: [String],
    status: [String],
    location: String,
    lastAction: String,
    isActive: { type: Boolean, default: true }
  }],
  narrative: {
    currentNarrative: String,
    plotPoints: [String],
    completedObjectives: [String],
    pendingObjectives: [String],
    timeline: [{
      event: String,
      timestamp: Date,
      participants: [String]
    }]
  },
  aiContext: {
    lastPrompt: String,
    lastResponse: String,
    conversationHistory: [{
      role: String,
      content: String,
      timestamp: Date
    }],
    memoryBank: [String],
    personalityState: mongoose.Schema.Types.Mixed
  },
  metadata: {
    sessionStarted: Date,
    lastActivity: Date,
    totalMessages: Number,
    totalTurns: Number,
    averageResponseTime: Number
  }
}, {
  timestamps: true,
  versionKey: false
});

// Chat Archive Schema - MongoDB (for long-term storage)
const chatArchiveSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  messages: [{
    messageId: String,
    userId: String,
    participantId: String,
    messageType: String,
    content: String,
    metadata: mongoose.Schema.Types.Mixed,
    timestamp: Date,
    reactions: [{
      userId: String,
      type: String,
      timestamp: Date
    }],
    attachments: [{
      type: String,
      url: String,
      filename: String
    }]
  }],
  dateRange: {
    start: Date,
    end: Date
  },
  messageCount: Number,
  participants: [String],
  archived: {
    type: Boolean,
    default: false
  },
  archivedAt: Date
}, {
  timestamps: true,
  versionKey: false
});

// Create models
const CampaignContent = mongoose.model('CampaignContent', campaignContentSchema);
const SessionState = mongoose.model('SessionState', sessionStateSchema);
const ChatArchive = mongoose.model('ChatArchive', chatArchiveSchema);

// Connection management
let isConnected = false;

const connectToMongoDB = async () => {
  if (isConnected) {
    return;
  }

  try {
    await mongoose.connect(MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    
    isConnected = true;
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    throw error;
  }
};

// Connection event handlers
mongoose.connection.on('connected', () => {
  console.log('Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('Mongoose connection error:', err);
  isConnected = false;
});

mongoose.connection.on('disconnected', () => {
  console.log('Mongoose disconnected');
  isConnected = false;
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  process.exit(0);
});

module.exports = {
  connectToMongoDB,
  CampaignContent,
  SessionState,
  ChatArchive,
  mongoose
};