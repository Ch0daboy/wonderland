import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Input from './Input';
import Button from './Button';
import './CampaignForm.css';

const CampaignForm = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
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
    is_public: false
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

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

  const validateForm = () => {
    const newErrors = {};
    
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
    
    if (!formData.ai_personality.name.trim()) {
      newErrors.ai_name = 'AI personality name is required';
    }
    
    if (formData.max_participants < 1 || formData.max_participants > 8) {
      newErrors.max_participants = 'Maximum participants must be between 1 and 8';
    }
    
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validationErrors = validateForm();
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

  return (
    <div className="campaign-form-container">
      <h2>Create New Campaign</h2>
      
      {errors.submit && (
        <div className="error-message">
          {errors.submit}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="campaign-form">
        <div className="form-section">
          <h3>Campaign Details</h3>
          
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
          
          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Describe your campaign..."
              rows={4}
              className={errors.description ? 'error' : ''}
            />
            {errors.description && (
              <span className="error-text">{errors.description}</span>
            )}
          </div>
          
          <div className="form-group">
            <label htmlFor="system_prompt">System Prompt (Optional)</label>
            <textarea
              id="system_prompt"
              name="system_prompt"
              value={formData.system_prompt}
              onChange={handleInputChange}
              placeholder="Enter specific instructions for the AI..."
              rows={3}
            />
          </div>
        </div>
        
        <div className="form-section">
          <h3>AI Dungeon Master Settings</h3>
          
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
        </div>
        
        <div className="form-section">
          <h3>Party Settings</h3>
          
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
        
        <div className="form-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/campaigns')}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
          >
            Create Campaign
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CampaignForm;