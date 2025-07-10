import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import InvitationManager from './InvitationManager';
import PartyChat from './PartyChat';
import CompositionValidator from './CompositionValidator';
import LeadershipManager from './LeadershipManager';
import WaitingList from './WaitingList';
import './PartyDashboard.css';

const PartyDashboard = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState(null);
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [showChat, setShowChat] = useState(false);
  const [compositionValid, setCompositionValid] = useState(true);

  useEffect(() => {
    loadCampaignData();
  }, [id]);

  const loadCampaignData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load campaign, members, and invitations in parallel
      const [campaignRes, membersRes, invitationsRes] = await Promise.all([
        fetch(`/api/campaigns/${id}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        }),
        fetch(`/api/campaigns/${id}/members`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        }),
        fetch(`/api/campaigns/${id}/invitations`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        })
      ]);
      
      if (campaignRes.ok) {
        const campaignData = await campaignRes.json();
        setCampaign(campaignData.campaign);
      }
      
      if (membersRes.ok) {
        const membersData = await membersRes.json();
        setMembers(membersData.members || []);
      }
      
      if (invitationsRes.ok) {
        const invitationsData = await invitationsRes.json();
        setInvitations(invitationsData.invitations || []);
      }
    } catch (err) {
      setError('Failed to load campaign data');
    } finally {
      setLoading(false);
    }
  };

  const handleMemberRemove = async (participantId) => {
    if (!window.confirm('Are you sure you want to remove this member?')) return;
    
    try {
      const response = await fetch(`/api/campaigns/${id}/members/${participantId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      
      if (response.ok) {
        loadCampaignData(); // Refresh data
      }
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  const handleRoleChange = async (participantId, newRole) => {
    try {
      const response = await fetch(`/api/campaigns/${id}/members/${participantId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ role: newRole })
      });
      
      if (response.ok) {
        loadCampaignData(); // Refresh data
      }
    } catch (err) {
      console.error('Failed to change role:', err);
    }
  };

  const handleValidationChange = (validation) => {
    setCompositionValid(validation.valid);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#f59e0b';
      case 'accepted': return '#10b981';
      case 'declined': return '#ef4444';
      case 'expired': return '#6b7280';
      case 'cancelled': return '#9ca3af';
      default: return '#6b7280';
    }
  };

  const getMemberStatus = (member) => {
    if (!member.is_active) return 'inactive';
    if (member.character_name) return 'ready';
    return 'pending';
  };

  const getStatusBadge = (status) => {
    const colors = {
      ready: '#10b981',
      pending: '#f59e0b',
      inactive: '#6b7280'
    };
    
    return (
      <span 
        className="status-badge"
        style={{ backgroundColor: colors[status] }}
      >
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="party-dashboard">
        <div className="loading">Loading party dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="party-dashboard">
        <div className="error-message">{error}</div>
        <Button onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </Button>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="party-dashboard">
        <div className="error-message">Campaign not found</div>
        <Button onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </Button>
      </div>
    );
  }

  const isCreator = campaign.is_creator;
  const activeMembers = members.filter(m => m.is_active);
  const readyMembers = activeMembers.filter(m => m.character_name);
  const pendingInvitations = invitations.filter(i => i.status === 'pending');

  return (
    <div className="party-dashboard">
      <div className="dashboard-header">
        <div className="campaign-title">
          <h1>{campaign.title}</h1>
          <div className="campaign-status">
            <span className="party-size">
              {activeMembers.length}/{campaign.max_participants} Members
            </span>
            <span className="ready-count">
              {readyMembers.length} Ready
            </span>
            {pendingInvitations.length > 0 && (
              <span className="pending-invites">
                {pendingInvitations.length} Pending
              </span>
            )}
          </div>
        </div>
        
        <div className="dashboard-actions">
          <Button
            variant="secondary"
            onClick={() => navigate(`/campaigns/${id}`)}
          >
            View Campaign
          </Button>
          {activeMembers.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => setShowChat(true)}
            >
              Party Chat
            </Button>
          )}
          {isCreator && (
            <Button
              variant="primary"
              onClick={() => navigate(`/campaigns/${id}/session`)}
              disabled={readyMembers.length === 0 || !compositionValid}
            >
              Start Session
            </Button>
          )}
        </div>
      </div>

      <div className="dashboard-tabs">
        <button
          className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          className={`tab ${activeTab === 'members' ? 'active' : ''}`}
          onClick={() => setActiveTab('members')}
        >
          Members ({activeMembers.length})
        </button>
        {isCreator && (
          <button
            className={`tab ${activeTab === 'invitations' ? 'active' : ''}`}
            onClick={() => setActiveTab('invitations')}
          >
            Invitations ({invitations.length})
          </button>
        )}
        <button
          className={`tab ${activeTab === 'leadership' ? 'active' : ''}`}
          onClick={() => setActiveTab('leadership')}
        >
          Leadership
        </button>
        <button
          className={`tab ${activeTab === 'waiting' ? 'active' : ''}`}
          onClick={() => setActiveTab('waiting')}
        >
          Waiting List
        </button>
      </div>

      <div className="dashboard-content">
        {activeTab === 'overview' && (
          <div className="overview-tab">
            <CompositionValidator
              campaignId={id}
              isCreator={isCreator}
              onValidationChange={handleValidationChange}
            />
            
            <div className="overview-cards">
              <div className="overview-card">
                <h3>Campaign Progress</h3>
                <div className="progress-stats">
                  <div className="stat">
                    <span className="stat-number">{activeMembers.length}</span>
                    <span className="stat-label">Active Members</span>
                  </div>
                  <div className="stat">
                    <span className="stat-number">{readyMembers.length}</span>
                    <span className="stat-label">Ready to Play</span>
                  </div>
                  <div className="stat">
                    <span className="stat-number">{pendingInvitations.length}</span>
                    <span className="stat-label">Pending Invites</span>
                  </div>
                </div>
                
                <div className="progress-bar">
                  <div 
                    className="progress-fill"
                    style={{ 
                      width: `${(activeMembers.length / campaign.max_participants) * 100}%` 
                    }}
                  />
                </div>
                <div className="progress-text">
                  {Math.round((activeMembers.length / campaign.max_participants) * 100)}% Full
                </div>
              </div>
              
              <div className="overview-card">
                <h3>Next Steps</h3>
                <div className="next-steps">
                  {activeMembers.length === 0 && (
                    <div className="step">
                      <span className="step-icon">👥</span>
                      <span>Invite players to join your campaign</span>
                    </div>
                  )}
                  {activeMembers.length > 0 && readyMembers.length < activeMembers.length && (
                    <div className="step">
                      <span className="step-icon">⚡</span>
                      <span>Wait for members to set up their characters</span>
                    </div>
                  )}
                  {readyMembers.length > 0 && (
                    <div className="step">
                      <span className="step-icon">🎮</span>
                      <span>Start your first session</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="recent-activity">
              <h3>Recent Activity</h3>
              <div className="activity-list">
                {members.slice(0, 5).map(member => (
                  <div key={member.participant_id} className="activity-item">
                    <div className="activity-avatar">
                      {member.avatar_url ? (
                        <img src={member.avatar_url} alt={member.username} />
                      ) : (
                        <div className="default-avatar">
                          {member.first_name?.[0] || member.username[0]}
                        </div>
                      )}
                    </div>
                    <div className="activity-content">
                      <span className="activity-text">
                        <strong>{member.display_name || `${member.first_name} ${member.last_name}`}</strong>
                        {member.character_name ? ' updated their character' : ' joined the party'}
                      </span>
                      <span className="activity-time">
                        {formatDate(member.joined_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="members-tab">
            <div className="members-grid">
              {activeMembers.map(member => (
                <div key={member.participant_id} className="member-card">
                  <div className="member-header">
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
                      <h4>{member.display_name || `${member.first_name} ${member.last_name}`}</h4>
                      <p className="member-username">@{member.username}</p>
                      {getStatusBadge(getMemberStatus(member))}
                    </div>
                  </div>
                  
                  {member.character_name && (
                    <div className="character-info">
                      <h5>Playing as: {member.character_name}</h5>
                      {member.character_description && (
                        <p className="character-description">
                          {member.character_description}
                        </p>
                      )}
                    </div>
                  )}
                  
                  <div className="member-meta">
                    <span className="joined-date">
                      Joined {formatDate(member.joined_at)}
                    </span>
                  </div>
                  
                  {isCreator && member.user_id !== user.id && (
                    <div className="member-actions">
                      <Button
                        variant="danger"
                        size="small"
                        onClick={() => handleMemberRemove(member.participant_id)}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'invitations' && isCreator && (
          <div className="invitations-tab">
            <InvitationManager 
              campaignId={id}
              onInvitationSent={loadCampaignData}
            />
          </div>
        )}

        {activeTab === 'leadership' && (
          <div className="leadership-tab">
            <LeadershipManager 
              campaignId={id}
              onRoleChange={loadCampaignData}
            />
          </div>
        )}

        {activeTab === 'waiting' && (
          <div className="waiting-tab">
            <WaitingList 
              campaignId={id}
              isCreator={isCreator}
              onJoinList={loadCampaignData}
              onLeaveList={loadCampaignData}
            />
          </div>
        )}
      </div>
      
      <PartyChat
        campaignId={id}
        isOpen={showChat}
        onClose={() => setShowChat(false)}
      />
    </div>
  );
};

export default PartyDashboard;