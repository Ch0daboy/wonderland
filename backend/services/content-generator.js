const openaiClient = require('./openai-client');
const contentModerator = require('./content-moderator');
const rateLimit = require('express-rate-limit');

class ContentGenerator {
  constructor() {
    this.cache = new Map();
    this.cacheTimeout = 60 * 60 * 1000; // 1 hour
  }

  async generateNPC(options = {}) {
    const cacheKey = `npc-${JSON.stringify(options)}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    const systemPrompt = `You are a D&D 5e NPC generator. Create detailed, interesting NPCs with:
- Name (appropriate to fantasy setting)
- Brief physical description
- Personality traits (2-3 key traits)
- Background or profession
- Potential plot hooks or connections

Keep descriptions concise but evocative. Make NPCs feel alive and memorable.`;

    const prompt = `Generate an NPC ${options.type ? `who is a ${options.type}` : ''} 
    ${options.location ? `found in ${options.location}` : ''}
    ${options.level ? `suitable for level ${options.level} characters` : ''}
    
    Return the response in JSON format with fields: name, description, personality, background, plotHooks`;

    try {
      const result = await openaiClient.generateCompletion(prompt, {
        systemPrompt,
        type: 'npc',
        temperature: 0.8,
        maxTokens: 500
      });

      if (result.success) {
        try {
          const npcData = JSON.parse(result.content);
          
          // Moderate the generated content
          const moderationResult = await contentModerator.moderateContent(
            JSON.stringify(npcData), 'npc'
          );
          
          if (!moderationResult.passed) {
            console.warn('NPC content failed moderation:', moderationResult.issues);
            // Use fallback if moderation fails
            return {
              success: false,
              data: openaiClient.getFallbackResponse('npc'),
              generated: false,
              moderation: moderationResult
            };
          }
          
          const response = {
            success: true,
            data: npcData,
            generated: true,
            moderation: moderationResult
          };
          
          // Cache the result
          this.cache.set(cacheKey, {
            data: response,
            timestamp: Date.now()
          });
          
          return response;
        } catch (parseError) {
          // If JSON parsing fails, return structured fallback
          return {
            success: true,
            data: {
              name: this.extractName(result.content),
              description: result.content,
              personality: 'Mysterious and intriguing',
              background: 'Unknown origins',
              plotHooks: ['Has information about local events']
            },
            generated: true
          };
        }
      } else {
        return {
          success: false,
          data: result.fallback,
          generated: false,
          error: result.error
        };
      }
    } catch (error) {
      console.error('NPC Generation Error:', error);
      return {
        success: false,
        data: openaiClient.getFallbackResponse('npc'),
        generated: false,
        error: error.message
      };
    }
  }

  async generateLocation(options = {}) {
    const cacheKey = `location-${JSON.stringify(options)}`;
    
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    const systemPrompt = `You are a D&D 5e location generator. Create interesting locations with:
- Name (evocative and memorable)
- Description (visual and atmospheric)
- Notable features (3-5 key elements)
- Potential encounters or events
- Atmosphere/mood

Make locations feel lived-in and story-rich.`;

    const prompt = `Generate a location ${options.type ? `that is a ${options.type}` : ''}
    ${options.theme ? `with a ${options.theme} theme` : ''}
    ${options.size ? `that is ${options.size} in size` : ''}
    
    Return the response in JSON format with fields: name, description, features, encounters, atmosphere`;

    try {
      const result = await openaiClient.generateCompletion(prompt, {
        systemPrompt,
        type: 'location',
        temperature: 0.7,
        maxTokens: 600
      });

      if (result.success) {
        try {
          const locationData = JSON.parse(result.content);
          
          // Moderate the generated content
          const moderationResult = await contentModerator.moderateContent(
            JSON.stringify(locationData), 'location'
          );
          
          if (!moderationResult.passed) {
            console.warn('Location content failed moderation:', moderationResult.issues);
            return {
              success: false,
              data: openaiClient.getFallbackResponse('location'),
              generated: false,
              moderation: moderationResult
            };
          }
          
          const response = {
            success: true,
            data: locationData,
            generated: true,
            moderation: moderationResult
          };
          
          this.cache.set(cacheKey, {
            data: response,
            timestamp: Date.now()
          });
          
          return response;
        } catch (parseError) {
          return {
            success: true,
            data: {
              name: this.extractName(result.content),
              description: result.content,
              features: ['Mysterious aura', 'Ancient stonework', 'Hidden passages'],
              encounters: ['Wandering spirits', 'Lost travelers'],
              atmosphere: 'Mystical and ancient'
            },
            generated: true
          };
        }
      } else {
        return {
          success: false,
          data: result.fallback,
          generated: false,
          error: result.error
        };
      }
    } catch (error) {
      console.error('Location Generation Error:', error);
      return {
        success: false,
        data: openaiClient.getFallbackResponse('location'),
        generated: false,
        error: error.message
      };
    }
  }

  async generatePlotHook(options = {}) {
    const cacheKey = `plot-${JSON.stringify(options)}`;
    
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    const systemPrompt = `You are a D&D 5e plot hook generator. Create engaging story starters with:
- Title (intriguing and concise)
- Setup (the initial situation)
- Conflict (what's at stake)
- Potential resolutions (2-3 different approaches)
- Key NPCs involved
- Estimated duration/scope

Make hooks adaptable to different party levels and campaign styles.`;

    const prompt = `Generate a plot hook ${options.theme ? `with a ${options.theme} theme` : ''}
    ${options.level ? `suitable for level ${options.level} characters` : ''}
    ${options.duration ? `that can be resolved in ${options.duration}` : ''}
    
    Return the response in JSON format with fields: title, setup, conflict, resolutions, npcs, duration`;

    try {
      const result = await openaiClient.generateCompletion(prompt, {
        systemPrompt,
        type: 'plot',
        temperature: 0.8,
        maxTokens: 700
      });

      if (result.success) {
        try {
          const plotData = JSON.parse(result.content);
          
          // Moderate the generated content
          const moderationResult = await contentModerator.moderateContent(
            JSON.stringify(plotData), 'plot'
          );
          
          if (!moderationResult.passed) {
            console.warn('Plot hook content failed moderation:', moderationResult.issues);
            return {
              success: false,
              data: openaiClient.getFallbackResponse('plot'),
              generated: false,
              moderation: moderationResult
            };
          }
          
          const response = {
            success: true,
            data: plotData,
            generated: true,
            moderation: moderationResult
          };
          
          this.cache.set(cacheKey, {
            data: response,
            timestamp: Date.now()
          });
          
          return response;
        } catch (parseError) {
          return {
            success: true,
            data: {
              title: this.extractTitle(result.content),
              setup: result.content,
              conflict: 'Unknown forces threaten the peace',
              resolutions: ['Direct confrontation', 'Diplomatic solution', 'Stealth approach'],
              npcs: ['Mysterious contact', 'Local authority'],
              duration: '1-2 sessions'
            },
            generated: true
          };
        }
      } else {
        return {
          success: false,
          data: result.fallback,
          generated: false,
          error: result.error
        };
      }
    } catch (error) {
      console.error('Plot Hook Generation Error:', error);
      return {
        success: false,
        data: openaiClient.getFallbackResponse('plot'),
        generated: false,
        error: error.message
      };
    }
  }

  extractName(content) {
    const nameMatch = content.match(/name[:\s]+([A-Za-z\s]+)/i);
    return nameMatch ? nameMatch[1].trim() : 'Unknown';
  }

  extractTitle(content) {
    const titleMatch = content.match(/title[:\s]+([A-Za-z\s]+)/i);
    return titleMatch ? titleMatch[1].trim() : 'Mysterious Quest';
  }

  clearCache() {
    this.cache.clear();
  }

  getCacheStats() {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.keys())
    };
  }
}

module.exports = new ContentGenerator();