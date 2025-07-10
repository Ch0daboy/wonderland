const OpenAI = require('openai');
const dotenv = require('dotenv');

dotenv.config({ path: '../../.env' });

class OpenAIClient {
  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 30000, // 30 second timeout
      maxRetries: 3,
    });
  }

  async generateCompletion(prompt, options = {}) {
    try {
      const response = await this.client.chat.completions.create({
        model: options.model || 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: options.systemPrompt || 'You are a helpful assistant for a D&D 5e campaign management tool.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: options.maxTokens || 1000,
        temperature: options.temperature || 0.7,
        ...options
      });

      return {
        success: true,
        content: response.choices[0].message.content,
        usage: response.usage
      };
    } catch (error) {
      console.error('OpenAI API Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate content',
        fallback: this.getFallbackResponse(options.type)
      };
    }
  }

  getFallbackResponse(type) {
    const fallbacks = {
      npc: {
        name: 'Mysterious Stranger',
        description: 'A figure shrouded in mystery, with secrets yet to be revealed.',
        personality: 'Enigmatic and cautious, speaks in riddles.'
      },
      location: {
        name: 'The Crossroads',
        description: 'A simple intersection where four paths meet, marked by an ancient stone.',
        features: 'Well-worn paths, weathered signpost, scattered merchant stalls.'
      },
      plot: {
        title: 'The Missing Merchant',
        description: 'A local merchant has vanished without a trace, leaving behind only a cryptic note.',
        hooks: 'Strange symbols, worried family, mysterious buyer.'
      }
    };

    return fallbacks[type] || { error: 'No fallback available' };
  }

  async testConnection() {
    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: 'Test connection' }],
        max_tokens: 10
      });
      return { success: true, message: 'OpenAI API connection successful' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = new OpenAIClient();