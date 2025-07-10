import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './CampaignsList.css';

const CampaignsList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    created_by_user: false,
    participating_in: false,
    public_only: false
  });

  useEffect(() => {
    loadCampaigns();
  }, [filters]);

  const loadCampaigns = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const queryParams = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) {
          queryParams.append(key, 'true');
        }
      });
      
      const response = await fetch(`/api/campaigns?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setCampaigns(data.campaigns || []);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load campaigns');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (filterName) => {
    setFilters(prev => ({
      ...prev,
      [filterName]: !prev[filterName]
    }));
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy': return '#10b981';
      case 'medium': return '#f59e0b';
      case 'hard': return '#ef4444';
      case 'deadly': return '#7c2d12';
      default: return '#6b7280';
    }
  };

  const getStyleIcon = (style) => {
    switch (style) {
      case 'narrative': return '📖';
      case 'tactical': return '⚔️';
      case 'balanced': return '⚖️';
      case 'roleplay': return '🎭';
      case 'exploration': return '🗺️';
      default: return '🎲';
    }
  };

  if (loading) {
    return (
      <div className="campaigns-list">
        <div className="loading">Loading campaigns...</div>
      </div>
    );
  }

  return (
    <div className="campaigns-list">
      <div className="campaigns-header">
        <h2>Campaigns</h2>
        <Button
          variant="primary"
          onClick={() => navigate('/campaigns/create')}
        >
          Create Campaign
        </Button>
      </div>
      
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
      
      <div className="campaigns-filters">
        <label className="filter-option">
          <input
            type="checkbox"
            checked={filters.created_by_user}
            onChange={() => handleFilterChange('created_by_user')}
          />
          My Campaigns
        </label>
        <label className="filter-option">
          <input
            type="checkbox"
            checked={filters.participating_in}
            onChange={() => handleFilterChange('participating_in')}
          />
          Participating In
        </label>
        <label className="filter-option">
          <input
            type="checkbox"
            checked={filters.public_only}
            onChange={() => handleFilterChange('public_only')}
          />
          Public Only
        </label>
      </div>
      
      {campaigns.length === 0 ? (
        <div className="no-campaigns">
          <p>No campaigns found.</p>
          <p>
            <Link to="/campaigns/create">Create your first campaign</Link>
          </p>
        </div>
      ) : (
        <div className="campaigns-grid">
          {campaigns.map(campaign => (
            <div key={campaign.id} className="campaign-card">
              <div className="campaign-header">
                <h3>
                  <Link to={`/campaigns/${campaign.id}`}>
                    {campaign.title}
                  </Link>
                </h3>
                <div className="campaign-meta">
                  <span className="creator">
                    by {campaign.creator_first_name} {campaign.creator_last_name}
                  </span>
                  <span className="date">
                    {formatDate(campaign.created_at)}
                  </span>
                </div>
              </div>
              
              <div className="campaign-description">
                {campaign.description}
              </div>
              
              <div className="campaign-stats">
                <div className="stat">
                  <span className="stat-label">Players:</span>
                  <span className="stat-value">
                    {campaign.participant_count}/{campaign.max_participants}
                  </span>
                </div>
                <div className="stat">
                  <span className="stat-label">Visibility:</span>
                  <span className="stat-value">
                    {campaign.is_public ? 'Public' : 'Private'}
                  </span>
                </div>
              </div>
              
              <div className="campaign-footer">
                <div className="campaign-tags">
                  {campaign.ai_personality && (
                    <>
                      <span className="tag style-tag">
                        {getStyleIcon(campaign.ai_personality.style)} {campaign.ai_personality.style}
                      </span>
                      <span 
                        className="tag difficulty-tag"
                        style={{ backgroundColor: getDifficultyColor(campaign.ai_personality.difficulty) }}
                      >
                        {campaign.ai_personality.difficulty}
                      </span>
                    </>
                  )}
                </div>
                
                <div className="campaign-actions">
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => navigate(`/campaigns/${campaign.id}`)}
                  >
                    View Details
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CampaignsList;