import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './InvitationAccept.css';

const InvitationAccept = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [responding, setResponding] = useState(false);
  const [characterName, setCharacterName] = useState('');
  const [characterDescription, setCharacterDescription] = useState('');

  useEffect(() => {
    loadInvitation();
  }, [token]);

  const loadInvitation = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/campaigns/invite/${token}`);
      
      if (response.ok) {
        const data = await response.json();
        setInvitation(data.invitation);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Invitation not found');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResponse = async (response) => {
    if (!user) {
      navigate('/login', { 
        state: { from: `/invitation/${token}` } 
      });
      return;
    }

    setResponding(true);
    setError(null);
    
    try {
      const body = {
        response
      };
      
      // Include character details if accepting
      if (response === 'accepted' && characterName.trim()) {
        body.character_name = characterName;
        body.character_description = characterDescription;
      }
      
      const apiResponse = await fetch(`/api/campaigns/invite/${token}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(body)
      });
      
      if (apiResponse.ok) {
        const data = await apiResponse.json();
        
        if (response === 'accepted') {
          navigate(`/campaigns/${data.campaign_id}`, {
            state: { message: 'Successfully joined the campaign!' }
          });
        } else {
          navigate('/campaigns', {
            state: { message: 'Invitation declined.' }
          });
        }
      } else {
        const errorData = await apiResponse.json();
        setError(errorData.error || `Failed to ${response} invitation`);
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setResponding(false);
    }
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

  if (loading) {
    return (
      <div className="invitation-accept">
        <div className="loading">Loading invitation...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="invitation-accept">
        <div className="error-container">
          <div className="error-message">{error}</div>
          <Button onClick={() => navigate('/campaigns')}>
            Go to Campaigns
          </Button>
        </div>
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="invitation-accept">
        <div className="error-container">
          <div className="error-message">Invitation not found</div>
          <Button onClick={() => navigate('/campaigns')}>
            Go to Campaigns
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="invitation-accept">
      <div className="invitation-card">
        <div className="invitation-header">
          <h1>Campaign Invitation</h1>
          <p className="invitation-subtitle">
            You've been invited to join a campaign
          </p>
        </div>

        <div className="campaign-info">
          <h2>{invitation.campaign_title}</h2>
          <p className="campaign-description">
            {invitation.campaign_description}
          </p>
          
          <div className="campaign-details">
            <div className="detail-item">
              <span className="detail-label">Invited by:</span>
              <span className="detail-value">
                {invitation.inviter_first_name} {invitation.inviter_last_name} 
                (@{invitation.inviter_username})
              </span>
            </div>
            
            <div className="detail-item">
              <span className="detail-label">Maximum Players:</span>
              <span className="detail-value">{invitation.max_participants}</span>
            </div>
            
            <div className="detail-item">
              <span className="detail-label">Expires:</span>
              <span className="detail-value">
                {formatDate(invitation.expires_at)}
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {!user && (
          <div className="login-prompt">
            <p>You need to be logged in to respond to this invitation.</p>
            <Button 
              variant="primary" 
              onClick={() => navigate('/login', { 
                state: { from: `/invitation/${token}` } 
              })}
            >
              Login to Respond
            </Button>
          </div>
        )}

        {user && (
          <div className="response-section">
            <div className="character-form">
              <h3>Character Details (Optional)</h3>
              <div className="form-group">
                <label htmlFor="characterName">Character Name</label>
                <input
                  id="characterName"
                  type="text"
                  placeholder="Enter your character's name"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="characterDescription">Character Description</label>
                <textarea
                  id="characterDescription"
                  placeholder="Describe your character (class, background, personality...)"
                  value={characterDescription}
                  onChange={(e) => setCharacterDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </div>

            <div className="response-actions">
              <Button
                variant="primary"
                onClick={() => handleResponse('accepted')}
                loading={responding}
                disabled={responding}
              >
                Accept Invitation
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleResponse('declined')}
                loading={responding}
                disabled={responding}
              >
                Decline
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvitationAccept;