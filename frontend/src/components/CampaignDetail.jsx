import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import InvitationManager from './InvitationManager';
import WaitingList from './WaitingList';
import './CampaignDetail.css';

const CampaignDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadCampaign();
    loadMembers();
  }, [id]);

  const loadCampaign = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/campaigns/${id}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setCampaign(data.campaign);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load campaign');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadMembers = async () => {
    try {
      const response = await fetch(`/api/campaigns/${id}/members`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
      }
    } catch (err) {
      console.error('Failed to load members:', err);
    }
  };

  const handleInvitationSent = () => {
    loadMembers(); // Refresh member list when invitation is sent
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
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
      <div className="campaign-detail">
        <div className="loading">Loading campaign...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="campaign-detail">
        <div className="error-message">
          {error}
        </div>
        <Button onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </Button>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="campaign-detail">
        <div className="error-message">
          Campaign not found
        </div>
        <Button onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </Button>
      </div>
    );
  }

  const isCreator = campaign.is_creator;
  const isFull = members.length >= campaign.max_participants;

  return (
    <div className="campaign-detail">
      <div className="campaign-header">
        <div className="header-content">
          <h1>{campaign.title}</h1>
          <div className="header-meta">
            <span className="creator">
              Created by {campaign.creator_first_name} {campaign.creator_last_name}
            </span>
            <span className="date">
              {formatDate(campaign.created_at)}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <Button
            variant="secondary"
            onClick={() => navigate('/campaigns')}
          >
            Back to Campaigns
          </Button>
          {isCreator && (
            <>
              <Button
                variant="secondary"
                onClick={() => navigate(`/campaigns/${id}/dashboard`)}
              >
                Party Dashboard
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate(`/campaigns/${id}/session`)}
              >
                Start Session
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="campaign-content">
        <div className="main-content">
          <div className="campaign-description">
            <h2>Description</h2>
            <p>{campaign.description}</p>
          </div>

          {campaign.system_prompt && (
            <div className="system-prompt">
              <h2>System Instructions</h2>
              <p>{campaign.system_prompt}</p>
            </div>
          )}

          <div className="ai-personality">
            <h2>AI Dungeon Master</h2>
            <div className="ai-info">
              <div className="ai-name">
                <strong>{campaign.ai_personality.name}</strong>
              </div>
              <div className="ai-attributes">
                <div className="attribute">
                  <span className="attribute-label">Style:</span>
                  <span className="attribute-value">
                    {getStyleIcon(campaign.ai_personality.style)} {campaign.ai_personality.style}
                  </span>
                </div>
                <div className="attribute">
                  <span className="attribute-label">Difficulty:</span>
                  <span 
                    className="attribute-value difficulty"
                    style={{ color: getDifficultyColor(campaign.ai_personality.difficulty) }}
                  >
                    {campaign.ai_personality.difficulty}
                  </span>
                </div>
                <div className="attribute">
                  <span className="attribute-label">Creativity:</span>
                  <span className="attribute-value">
                    {campaign.ai_personality.creativity}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="sidebar">
          <div className="campaign-stats">
            <h3>Campaign Stats</h3>
            <div className="stat">
              <span className="stat-label">Players</span>
              <span className="stat-value">
                {members.length}/{campaign.max_participants}
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">Visibility</span>
              <span className="stat-value">
                {campaign.is_public ? 'Public' : 'Private'}
              </span>
            </div>
          </div>

          <div className="party-members">
            <h3>Party Members</h3>
            {members.length === 0 ? (
              <p className="no-members">No members yet</p>
            ) : (
              <div className="members-list">
                {members.map(member => (
                  <div key={member.participant_id} className="member">
                    <div className="member-avatar">
                      {member.avatar_url ? (
                        <img src={member.avatar_url} alt={member.username} />
                      ) : (
                        <div className="default-avatar">
                          {member.first_name?.[0] || member.username[0]}
                        </div>
                      )}
                    </div>
                    <div className="member-info">
                      <div className="member-name">
                        {member.display_name || `${member.first_name} ${member.last_name}`}
                      </div>
                      <div className="member-username">@{member.username}</div>
                      {member.character_name && (
                        <div className="character-name">
                          Playing: {member.character_name}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isCreator && !isFull && (
            <InvitationManager 
              campaignId={id}
              onInvitationSent={handleInvitationSent}
            />
          )}

          {isFull && (
            <WaitingList
              campaignId={id}
              isCreator={isCreator}
              onJoinList={handleInvitationSent}
              onLeaveList={handleInvitationSent}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default CampaignDetail;