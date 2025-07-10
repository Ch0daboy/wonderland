const openaiClient = require('./openai-client');

class ContentModerator {
  constructor() {
    this.blockedWords = [
      // Explicit profanity
      'fuck', 'shit', 'damn', 'bastard', 'bitch', 'ass', 'hell',
      // Inappropriate content
      'suicide', 'self-harm', 'drug', 'alcohol', 'gambling',
      // Hate speech keywords
      'racist', 'sexist', 'homophobic', 'transphobic', 'nazi',
      // Violence-related (beyond normal D&D combat)
      'murder', 'kill', 'death', 'torture', 'rape', 'assault'
    ];
    
    this.allowedWords = [
      // D&D combat terms that might trigger false positives
      'attack', 'damage', 'hit', 'strike', 'battle', 'fight', 'combat',
      'weapon', 'sword', 'spell', 'magic', 'adventure', 'quest',
      'dungeon', 'dragon', 'monster', 'creature', 'beast'
    ];
    
    this.maxLength = {
      name: 100,
      description: 1000,
      personality: 500,
      background: 500,
      features: 800,
      setup: 800,
      conflict: 600
    };
  }

  async moderateContent(content, type = 'general') {
    const results = {
      passed: true,
      issues: [],
      filtered: content,
      score: 0
    };

    try {
      // Basic text filtering
      const basicResult = this.basicTextFilter(content);
      results.issues.push(...basicResult.issues);
      results.score += basicResult.score;

      // Length validation
      const lengthResult = this.validateLength(content, type);
      results.issues.push(...lengthResult.issues);
      results.score += lengthResult.score;

      // Content quality checks
      const qualityResult = this.checkContentQuality(content, type);
      results.issues.push(...qualityResult.issues);
      results.score += qualityResult.score;

      // D&D appropriateness check
      const dndResult = this.checkDnDAppropriateness(content, type);
      results.issues.push(...dndResult.issues);
      results.score += dndResult.score;

      // Apply filters
      results.filtered = this.applyFilters(content, results.issues);

      // Determine if content passes moderation
      results.passed = results.score < 50 && results.issues.length < 5;

      return results;
    } catch (error) {
      console.error('Content moderation error:', error);
      return {
        passed: false,
        issues: ['Moderation system error'],
        filtered: content,
        score: 100
      };
    }
  }

  basicTextFilter(content) {
    const issues = [];
    let score = 0;

    const lowerContent = content.toLowerCase();
    
    // Check for blocked words
    for (const word of this.blockedWords) {
      if (lowerContent.includes(word.toLowerCase())) {
        // Check if it's in the allowed context
        const isAllowed = this.allowedWords.some(allowed => 
          lowerContent.includes(allowed.toLowerCase())
        );
        
        if (!isAllowed) {
          issues.push(`Potentially inappropriate word: ${word}`);
          score += 15;
        }
      }
    }

    // Check for excessive capitalization
    const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length;
    if (capsRatio > 0.3) {
      issues.push('Excessive capitalization');
      score += 10;
    }

    // Check for repeated characters
    if (/(.)\1{3,}/.test(content)) {
      issues.push('Repeated characters detected');
      score += 5;
    }

    // Check for URL patterns
    if (/https?:\/\/|www\.|\.com|\.org|\.net/i.test(content)) {
      issues.push('URL detected');
      score += 20;
    }

    // Check for email patterns
    if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/.test(content)) {
      issues.push('Email address detected');
      score += 15;
    }

    return { issues, score };
  }

  validateLength(content, type) {
    const issues = [];
    let score = 0;

    const maxLen = this.maxLength[type] || 500;
    
    if (content.length > maxLen) {
      issues.push(`Content too long (${content.length}/${maxLen} characters)`);
      score += 20;
    }

    if (content.trim().length < 10) {
      issues.push('Content too short');
      score += 15;
    }

    return { issues, score };
  }

  checkContentQuality(content, type) {
    const issues = [];
    let score = 0;

    // Check for minimum word count
    const words = content.split(/\s+/).filter(word => word.length > 0);
    if (words.length < 5) {
      issues.push('Content too brief');
      score += 10;
    }

    // Check for coherence (basic)
    if (words.length > 0) {
      const uniqueWords = new Set(words.map(w => w.toLowerCase()));
      const repetitionRatio = 1 - (uniqueWords.size / words.length);
      
      if (repetitionRatio > 0.7) {
        issues.push('High word repetition');
        score += 10;
      }
    }

    // Check for proper sentence structure
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length === 0) {
      issues.push('No complete sentences');
      score += 15;
    }

    // Check for balance in structured content
    if (type === 'npc' && !this.hasBalancedNPCContent(content)) {
      issues.push('Unbalanced NPC content');
      score += 5;
    }

    return { issues, score };
  }

  checkDnDAppropriateness(content, type) {
    const issues = [];
    let score = 0;

    const dndKeywords = [
      'fantasy', 'magic', 'spell', 'dragon', 'dungeon', 'adventure',
      'quest', 'tavern', 'inn', 'castle', 'forest', 'mountain',
      'wizard', 'warrior', 'rogue', 'cleric', 'paladin', 'ranger',
      'barbarian', 'bard', 'sorcerer', 'warlock', 'monk', 'druid',
      'elf', 'dwarf', 'halfling', 'human', 'orc', 'goblin',
      'sword', 'shield', 'armor', 'potion', 'scroll', 'artifact'
    ];

    const lowerContent = content.toLowerCase();
    const hasFantasyElements = dndKeywords.some(keyword => 
      lowerContent.includes(keyword)
    );

    if (!hasFantasyElements && content.length > 100) {
      issues.push('Lacks fantasy/D&D elements');
      score += 8;
    }

    // Check for modern references that might break immersion
    const modernTerms = [
      'internet', 'computer', 'phone', 'car', 'airplane', 'television',
      'movie', 'video', 'facebook', 'twitter', 'email', 'website',
      'smartphone', 'laptop', 'wifi', 'bluetooth', 'gps'
    ];

    for (const term of modernTerms) {
      if (lowerContent.includes(term)) {
        issues.push(`Modern reference: ${term}`);
        score += 12;
      }
    }

    return { issues, score };
  }

  hasBalancedNPCContent(content) {
    const lowerContent = content.toLowerCase();
    
    // Check for key NPC elements
    const hasName = /name[:\s]/.test(lowerContent);
    const hasDescription = /description[:\s]|appearance[:\s]/.test(lowerContent);
    const hasPersonality = /personality[:\s]|trait[:\s]/.test(lowerContent);
    
    return hasName && hasDescription && hasPersonality;
  }

  applyFilters(content, issues) {
    let filtered = content;

    // Replace blocked words with fantasy alternatives
    const replacements = {
      'damn': 'curse',
      'hell': 'the Nine Hells',
      'bastard': 'scoundrel',
      'ass': 'donkey',
      'kill': 'defeat',
      'murder': 'slay',
      'death': 'demise'
    };

    for (const [blocked, replacement] of Object.entries(replacements)) {
      const regex = new RegExp(blocked, 'gi');
      filtered = filtered.replace(regex, replacement);
    }

    // Remove URLs and emails
    filtered = filtered.replace(/https?:\/\/[^\s]+/g, '[LINK_REMOVED]');
    filtered = filtered.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL_REMOVED]');

    // Fix excessive capitalization
    filtered = filtered.replace(/[A-Z]{4,}/g, match => 
      match.charAt(0) + match.slice(1).toLowerCase()
    );

    // Fix repeated characters
    filtered = filtered.replace(/(.)\1{3,}/g, '$1$1$1');

    return filtered;
  }

  async moderateWithAI(content, type = 'general') {
    try {
      const prompt = `Please review this ${type} content for a D&D 5e campaign tool and rate it on a scale of 1-10 for appropriateness, where 1 is completely inappropriate and 10 is perfect. Also provide specific feedback.

Content: "${content}"

Consider:
- Is it appropriate for a general audience?
- Is it suitable for a fantasy D&D setting?
- Does it contain any harmful, offensive, or inappropriate content?
- Is the quality and coherence acceptable?

Respond in JSON format with: {"score": number, "feedback": "string", "issues": ["array of issues"], "approved": boolean}`;

      const result = await openaiClient.generateCompletion(prompt, {
        systemPrompt: 'You are a content moderator for a D&D campaign management tool.',
        maxTokens: 300,
        temperature: 0.1
      });

      if (result.success) {
        try {
          const moderation = JSON.parse(result.content);
          return {
            aiScore: moderation.score,
            aiApproved: moderation.approved,
            aiFeedback: moderation.feedback,
            aiIssues: moderation.issues || []
          };
        } catch (parseError) {
          console.warn('AI moderation response parse error:', parseError);
          return null;
        }
      }
      
      return null;
    } catch (error) {
      console.error('AI moderation error:', error);
      return null;
    }
  }

  async comprehensiveModeration(content, type = 'general') {
    const basicResult = await this.moderateContent(content, type);
    const aiResult = await this.moderateWithAI(content, type);

    return {
      ...basicResult,
      ai: aiResult,
      finalScore: basicResult.score + (aiResult ? (10 - aiResult.aiScore) * 5 : 0),
      finalApproved: basicResult.passed && (!aiResult || aiResult.aiApproved)
    };
  }
}

module.exports = new ContentModerator();