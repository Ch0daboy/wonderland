import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import Input from './Input';
import Button from './Button';
import RichTextEditor from './RichTextEditor';
import './MultiStepCampaignForm.css';

const MultiStepCampaignForm = () => {
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const navigate = useNavigate();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    system_prompt: '',
    ai_personality: {
      name: '',
      style: 'balanced',
      difficulty: 'medium',
      creativity: 'medium'
    },
    max_participants: 6,
    is_public: false,
    tags: [],
    estimated_duration: 'medium',
    themes: [],
    campaign_image: null
  });
  
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [aiLoading, setAiLoading] = useState({});
  
  const steps = [
    {
      id: 1,
      title: 'Basic Information',
      description: 'Set up your campaign title and description'
    },
    {
      id: 2,
      title: 'AI Dungeon Master',
      description: 'Configure your AI dungeon master personality'
    },
    {
      id: 3,
      title: 'Party Settings',
      description: 'Set up party size and accessibility'
    },
    {
      id: 4,
      title: 'Advanced Settings',
      description: 'Tags, themes, and additional options'
    },
    {
      id: 5,
      title: 'Review & Submit',
      description: 'Review your campaign and submit'
    }
  ];

  const availableTags = [
    'Fantasy', 'Sci-Fi', 'Horror', 'Mystery', 'Adventure', 'Romance', 
    'Comedy', 'Drama', 'Action', 'Thriller', 'Post-Apocalyptic', 
    'Cyberpunk', 'Steampunk', 'Medieval', 'Modern', 'Historical'
  ];

  const availableThemes = [
    'Dungeon Crawl', 'Political Intrigue', 'Exploration', 'Survival', 
    'War', 'Diplomacy', 'Trade', 'Investigation', 'Heist', 'Rescue Mission',
    'Tournament', 'Festival', 'Plague', 'Corruption', 'Redemption'
  ];

  useEffect(() => {
    loadDrafts();
  }, []);

  const loadDrafts = async () => {
    try {
      const response = await fetch('/api/campaigns/drafts', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setDrafts(data.drafts || []);
      }
    } catch (error) {
      console.error('Failed to load drafts:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name.startsWith('ai_personality.')) {
      const aiField = name.replace('ai_personality.', '');
      setFormData(prev => ({
        ...prev,
        ai_personality: {
          ...prev.ai_personality,
          [aiField]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      }));
    }
  };

  const handleTagToggle = (tag) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) 
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag]
    }));
  };

  const handleThemeToggle = (theme) => {
    setFormData(prev => ({
      ...prev,
      themes: prev.themes.includes(theme) 
        ? prev.themes.filter(t => t !== theme)
        : [...prev.themes, theme]
    }));
  };

  const validateStep = (step) => {
    const newErrors = {};
    
    switch (step) {
      case 1:
        if (!formData.title.trim()) {
          newErrors.title = 'Campaign title is required';
        } else if (formData.title.length > 100) {
          newErrors.title = 'Title must be 100 characters or less';
        }
        
        if (!formData.description.trim()) {
          newErrors.description = 'Campaign description is required';
        } else if (formData.description.length > 500) {
          newErrors.description = 'Description must be 500 characters or less';
        }
        break;
        
      case 2:
        if (!formData.ai_personality.name.trim()) {
          newErrors.ai_name = 'AI personality name is required';
        }
        break;
        
      case 3:
        if (formData.max_participants < 1 || formData.max_participants > 8) {
          newErrors.max_participants = 'Maximum participants must be between 1 and 8';
        }
        break;
        
      case 4:
        // Optional validation for advanced settings
        break;
        
      case 5:
        // Final validation - combine all previous validations
        return validateStep(1) && validateStep(2) && validateStep(3) && validateStep(4);
    }
    
    return newErrors;
  };

  const handleNext = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    
    setErrors({});
    setCurrentStep(prev => Math.min(prev + 1, steps.length));
  };

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const saveDraft = async () => {
    try {
      const response = await fetch('/api/campaigns/drafts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...formData,
          current_step: currentStep
        })
      });
      
      if (response.ok) {
        addNotification({
          type: 'success',
          title: 'Draft Saved',
          message: 'Your campaign draft has been saved successfully.'
        });
        loadDrafts();
      }
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Save Failed',
        message: 'Failed to save draft. Please try again.'
      });
    }
  };

  const loadDraft = (draft) => {
    setFormData(draft);
    setCurrentStep(draft.current_step || 1);
    addNotification({
      type: 'info',
      title: 'Draft Loaded',
      message: 'Your campaign draft has been loaded.'
    });
  };


  const generateCampaignTitle = async () => {
    const themes = formData.themes.join(', ');
    const tags = formData.tags.join(', ');
    const style = formData.ai_personality.style;
    
    try {
      const response = await fetch('/api/content/npc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ type: 'title_generator', prompt })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          // Extract title from response
          const title = data.data.name || 'The Realm of Mysteries';
          setFormData(prev => ({ ...prev, title }));
          addNotification({
            type: 'success',
            title: 'Title Generated',
            message: 'AI-generated campaign title added!'
          });
        }
      }
    } catch (err) {
      console.error('Title generation error:', err);
      // Use fallback titles
      const fallbackTitles = [
        'The Realm of Mysteries',
        'Shadows of the Ancient Kingdom',
        'The Dragon\'s Gambit',
        'Chronicles of the Forgotten',
        'The Twilight Prophecy'
      ];
      const randomTitle = fallbackTitles[Math.floor(Math.random() * fallbackTitles.length)];
      setFormData(prev => ({ ...prev, title: randomTitle }));
      addNotification({
        type: 'info',
        title: 'Fallback Title',
        message: 'Used a fallback title. You can modify it as needed.'
      });
    }
  };

  const generateCampaignDescription = async () => {
    const title = formData.title;
    const themes = formData.themes.join(', ');
    const tags = formData.tags.join(', ');
    const style = formData.ai_personality.style;
    const difficulty = formData.ai_personality.difficulty;
    
    const prompt = `Generate a campaign description for "${title}"` + 
      (themes ? ` with themes: ${themes}` : '') + 
      (tags ? ` and tags: ${tags}` : '') + 
      `. Style: ${style}, Difficulty: ${difficulty}. Make it engaging and 2-3 sentences.`;
    
    try {
      const response = await fetch('/api/content/plot-hook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ theme: themes, level: 5 })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          const description = data.data.setup || 'An epic adventure awaits brave heroes in a world full of mystery and danger.';
          setFormData(prev => ({ ...prev, description }));
          addNotification({
            type: 'success',
            title: 'Description Generated',
            message: 'AI-generated campaign description added!'
          });
        }
      }
    } catch (err) {
      console.error('Description generation error:', err);
      const fallbackDesc = 'An epic adventure awaits brave heroes in a world full of mystery, danger, and untold treasures. Will you rise to meet the challenge?';
      setFormData(prev => ({ ...prev, description: fallbackDesc }));
      addNotification({
        type: 'info',
        title: 'Fallback Description',
        message: 'Used a fallback description. You can modify it as needed.'
      });
    }
  };

  const generateAiPersonalityName = async () => {
    try {
      const response = await fetch('/api/content/npc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ 
          type: 'dungeon_master', 
          location: 'mysterious realm',
          level: 10 
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          const name = data.data.name || 'The Chronicler';
          setFormData(prev => ({
            ...prev,
            ai_personality: {
              ...prev.ai_personality,
              name
            }
          }));
          addNotification({
            type: 'success',
            title: 'AI Name Generated',
            message: 'AI-generated dungeon master name added!'
          });
        }
      }
    } catch (err) {
      console.error('AI name generation error:', err);
      const fallbackNames = [
        'The Chronicler',
        'Master Sage',
        'The Weaver',
        'Keeper of Tales',
        'The Oracle',
        'Master of Fates',
        'The Narrator',
        'Lore Keeper'
      ];
      const randomName = fallbackNames[Math.floor(Math.random() * fallbackNames.length)];
      setFormData(prev => ({
        ...prev,
        ai_personality: {
          ...prev.ai_personality,
          name: randomName
        }
      }));
      addNotification({
        type: 'info',
        title: 'Fallback Name',
        message: 'Used a fallback AI name. You can modify it as needed.'
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validationErrors = validateStep(5);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    
    setLoading(true);
    setErrors({});
    
    try {
      const response = await fetch('/api/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      });
      
      if (response.ok) {
        const data = await response.json();
        addNotification({
          type: 'success',
          title: 'Campaign Created',
          message: 'Your campaign has been created successfully!'
        });
        navigate(`/campaigns/${data.campaign.id}`);
      } else {
        const errorData = await response.json();
        setErrors({ submit: errorData.error || 'Failed to create campaign' });
      }
    } catch (error) {
      setErrors({ submit: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const getStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="form-section">
            <h3>Basic Information</h3>
            <p className="step-description">
              Start by giving your campaign a compelling title and description that will attract players.
            </p>
            
            <div className="input-with-ai">
              <Input
                label="Campaign Title"
                name="title"
                type="text"
                value={formData.title}
                onChange={handleInputChange}
                error={errors.title}
                placeholder="Enter campaign title"
                required
              />
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={generateCampaignTitle}
                disabled={aiLoading.title}
                className="ai-assist-button"
              >
                {aiLoading.title ? 'Generating...' : '🤖 AI Suggest'}
              </Button>
            </div>
            
            <div className="form-group">
              <div className="label-with-ai">
                <label htmlFor="description">Campaign Description</label>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  onClick={generateCampaignDescription}
                  disabled={aiLoading.description || !formData.title}
                  className="ai-assist-button"
                >
                  {aiLoading.description ? 'Generating...' : '🤖 AI Generate'}
                </Button>
              </div>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Describe your campaign world, setting, and what players can expect..."
                rows={6}
                className={errors.description ? 'error' : ''}
              />
              {errors.description && (
                <span className="error-text">{errors.description}</span>
              )}
              <small className="help-text">
                {formData.description.length}/500 characters
              </small>
            </div>
          </div>
        );
        
      case 2:
        return (
          <div className="form-section">
            <h3>AI Dungeon Master</h3>
            <p className="step-description">
              Configure your AI dungeon master's personality and behavior to match your campaign style.
            </p>
            
            <div className="input-with-ai">
              <Input
                label="AI Personality Name"
                name="ai_personality.name"
                type="text"
                value={formData.ai_personality.name}
                onChange={handleInputChange}
                error={errors.ai_name}
                placeholder="e.g., Gandalf, Merlin, The Chronicler"
                required
              />
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={generateAiPersonalityName}
                disabled={aiLoading.aiName}
                className="ai-assist-button"
              >
                {aiLoading.aiName ? 'Generating...' : '🎭 AI Suggest'}
              </Button>
            </div>
            
            <div className="form-group">
              <label htmlFor="ai_personality.style">Dungeon Master Style</label>
              <select
                id="ai_personality.style"
                name="ai_personality.style"
                value={formData.ai_personality.style}
                onChange={handleInputChange}
              >
                <option value="narrative">Narrative-Focused</option>
                <option value="tactical">Tactical/Combat-Focused</option>
                <option value="balanced">Balanced</option>
                <option value="roleplay">Roleplay-Heavy</option>
                <option value="exploration">Exploration-Focused</option>
              </select>
            </div>
            
            <div className="form-group">
              <label htmlFor="ai_personality.difficulty">Difficulty Level</label>
              <select
                id="ai_personality.difficulty"
                name="ai_personality.difficulty"
                value={formData.ai_personality.difficulty}
                onChange={handleInputChange}
              >
                <option value="easy">Easy (Forgiving)</option>
                <option value="medium">Medium (Balanced)</option>
                <option value="hard">Hard (Challenging)</option>
                <option value="deadly">Deadly (Brutal)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label htmlFor="ai_personality.creativity">AI Creativity</label>
              <select
                id="ai_personality.creativity"
                name="ai_personality.creativity"
                value={formData.ai_personality.creativity}
                onChange={handleInputChange}
              >
                <option value="low">Low (Predictable)</option>
                <option value="medium">Medium (Balanced)</option>
                <option value="high">High (Creative)</option>
                <option value="wild">Wild (Unpredictable)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label htmlFor="system_prompt">System Prompt (Optional)</label>
              <textarea
                id="system_prompt"
                name="system_prompt"
                value={formData.system_prompt}
                onChange={handleInputChange}
                placeholder="Enter specific instructions for the AI dungeon master..."
                rows={4}
              />
              <small className="help-text">
                Provide specific instructions or guidelines for your AI dungeon master.
              </small>
            </div>
          </div>
        );
        
      case 3:
        return (
          <div className="form-section">
            <h3>Party Settings</h3>
            <p className="step-description">
              Configure how many players can join your campaign and its accessibility.
            </p>
            
            <div className="form-group">
              <label htmlFor="max_participants">Maximum Participants</label>
              <input
                id="max_participants"
                name="max_participants"
                type="number"
                min="1"
                max="8"
                value={formData.max_participants}
                onChange={handleInputChange}
                className={errors.max_participants ? 'error' : ''}
              />
              {errors.max_participants && (
                <span className="error-text">{errors.max_participants}</span>
              )}
              <small className="help-text">
                Recommended: 3-6 players for optimal experience
              </small>
            </div>
            
            <div className="form-group">
              <label htmlFor="estimated_duration">Estimated Session Duration</label>
              <select
                id="estimated_duration"
                name="estimated_duration"
                value={formData.estimated_duration}
                onChange={handleInputChange}
              >
                <option value="short">Short (1-2 hours)</option>
                <option value="medium">Medium (2-4 hours)</option>
                <option value="long">Long (4-6 hours)</option>
                <option value="marathon">Marathon (6+ hours)</option>
              </select>
            </div>
            
            <div className="form-group checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="is_public"
                  checked={formData.is_public}
                  onChange={handleInputChange}
                />
                <span>Make this campaign public</span>
              </label>
              <small className="help-text">
                Public campaigns can be found and joined by anyone. Private campaigns require invitations.
              </small>
            </div>
          </div>
        );
        
      case 4:
        return (
          <div className="form-section">
            <h3>Advanced Settings</h3>
            <p className="step-description">
              Add tags and themes to help players find your campaign and set expectations.
            </p>
            
            <div className="form-group">
              <label>Campaign Tags</label>
              <div className="tag-grid">
                {availableTags.map(tag => (
                  <button
                    key={tag}
                    type="button"
                    className={`tag-button ${formData.tags.includes(tag) ? 'selected' : ''}`}
                    onClick={() => handleTagToggle(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <small className="help-text">
                Select tags that describe your campaign's genre and style
              </small>
            </div>
            
            <div className="form-group">
              <label>Campaign Themes</label>
              <div className="tag-grid">
                {availableThemes.map(theme => (
                  <button
                    key={theme}
                    type="button"
                    className={`tag-button ${formData.themes.includes(theme) ? 'selected' : ''}`}
                    onClick={() => handleThemeToggle(theme)}
                  >
                    {theme}
                  </button>
                ))}
              </div>
              <small className="help-text">
                Select themes that will be prominent in your campaign
              </small>
            </div>
          </div>
        );
        
      case 5:
        return (
          <div className="form-section">
            <h3>Review & Submit</h3>
            <p className="step-description">
              Review your campaign settings before creating it.
            </p>
            
            <div className="campaign-preview">
              <div className="preview-section">
                <h4>Basic Information</h4>
                <p><strong>Title:</strong> {formData.title}</p>
                <p><strong>Description:</strong> {formData.description}</p>
              </div>
              
              <div className="preview-section">
                <h4>AI Dungeon Master</h4>
                <p><strong>Name:</strong> {formData.ai_personality.name}</p>
                <p><strong>Style:</strong> {formData.ai_personality.style}</p>
                <p><strong>Difficulty:</strong> {formData.ai_personality.difficulty}</p>
                <p><strong>Creativity:</strong> {formData.ai_personality.creativity}</p>
              </div>
              
              <div className="preview-section">
                <h4>Party Settings</h4>
                <p><strong>Max Participants:</strong> {formData.max_participants}</p>
                <p><strong>Duration:</strong> {formData.estimated_duration}</p>
                <p><strong>Visibility:</strong> {formData.is_public ? 'Public' : 'Private'}</p>
              </div>
              
              {formData.tags.length > 0 && (
                <div className="preview-section">
                  <h4>Tags</h4>
                  <div className="tag-list">
                    {formData.tags.map(tag => (
                      <span key={tag} className="tag">{tag}</span>
                    ))}
                  </div>
                </div>
              )}
              
              {formData.themes.length > 0 && (
                <div className="preview-section">
                  <h4>Themes</h4>
                  <div className="tag-list">
                    {formData.themes.map(theme => (
                      <span key={theme} className="tag">{theme}</span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* AI Content Preview Section */}
              <div className="preview-section">
                <h4>AI Content Generation Tools</h4>
                <div className="ai-tools-preview">
                  <p className="help-text">
                    This campaign form includes AI-powered content generation tools to help you create:
                  </p>
                  <ul className="ai-features-list">
                    <li>✨ Campaign titles and descriptions</li>
                    <li>🎭 AI dungeon master personality names</li>
                    <li>📚 Plot hooks and story elements</li>
                    <li>🏰 Locations and NPCs (coming soon)</li>
                  </ul>
                  <p className="help-text">
                    Use the AI assist buttons throughout the form to generate content suggestions.
                  </p>
                </div>
              </div>
            </div>
            
            {errors.submit && (
              <div className="error-message">
                {errors.submit}
              </div>
            )}
          </div>
        );
        
      default:
        return null;
    }
  };

  return (
    <div className="multi-step-form-container">
      <div className="form-header">
        <h2>Create New Campaign</h2>
        
        {/* Progress Indicator */}
        <div className="progress-indicator">
          {steps.map((step) => (
            <div
              key={step.id}
              className={`progress-step ${currentStep >= step.id ? 'active' : ''} ${currentStep === step.id ? 'current' : ''}`}
            >
              <div className="step-number">{step.id}</div>
              <div className="step-info">
                <div className="step-title">{step.title}</div>
                <div className="step-description">{step.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Draft Management */}
      {drafts.length > 0 && (
        <div className="draft-section">
          <h3>Load Draft</h3>
          <div className="draft-list">
            {drafts.map(draft => (
              <div key={draft.id} className="draft-item">
                <div className="draft-info">
                  <h4>{draft.title || 'Untitled Draft'}</h4>
                  <p>Last saved: {new Date(draft.updated_at).toLocaleDateString()}</p>
                </div>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => loadDraft(draft)}
                >
                  Load
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="multi-step-form">
        {getStepContent()}
        
        <div className="form-actions">
          <div className="left-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={saveDraft}
              disabled={loading}
            >
              Save Draft
            </Button>
          </div>
          
          <div className="right-actions">
            {currentStep > 1 && (
              <Button
                type="button"
                variant="secondary"
                onClick={handlePrevious}
                disabled={loading}
              >
                Previous
              </Button>
            )}
            
            {currentStep < steps.length ? (
              <Button
                type="button"
                variant="primary"
                onClick={handleNext}
                disabled={loading}
              >
                Next
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                loading={loading}
              >
                Create Campaign
              </Button>
            )}
            
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/campaigns')}
              disabled={loading}
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default MultiStepCampaignForm;