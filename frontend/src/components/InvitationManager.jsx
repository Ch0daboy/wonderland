import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './InvitationManager.css';

const InvitationManager = ({ campaignId, onInvitationSent }) => {
  const { user } = useAuth();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [loadingInvitations, setLoadingInvitations] = useState(true);

  useEffect(() => {
    loadPendingInvitations();
  }, [campaignId]);

  const loadPendingInvitations = async () => {
    try {
      setLoadingInvitations(true);
      const response = await fetch(`/api/campaigns/${campaignId}/invitations`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPendingInvitations(data.invitations || []);
      }
    } catch (err) {
      console.error('Failed to load pending invitations:', err);
    } finally {
      setLoadingInvitations(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    
    if (!inviteEmail.trim()) {
      setInviteError('Email is required');
      return;
    }
    
    setInviteLoading(true);
    setInviteError(null);
    setInviteSuccess(false);
    
    try {
      // First validate the invitation
      const validationResponse = await fetch(`/api/campaigns/${campaignId}/invite/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          invitee_email: inviteEmail.trim()
        })
      });

      if (validationResponse.ok) {
        const validationData = await validationResponse.json();
        
        if (!validationData.canInvite) {
          const errorMessages = validationData.issues.map(issue => issue.message).join(', ');
          setInviteError(errorMessages);
          setInviteLoading(false);
          return;
        }

        // Show warnings if any
        if (validationData.warnings.length > 0) {
          const warningMessages = validationData.warnings.map(w => w.message).join(', ');
          if (!window.confirm(`Warning: ${warningMessages}\n\nProceed with invitation?`)) {
            setInviteLoading(false);
            return;
          }
        }
      }

      // Send the invitation
      const response = await fetch(`/api/campaigns/${campaignId}/invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          invitee_email: inviteEmail,
          message: inviteMessage
        })
      });
      
      if (response.ok) {
        setInviteSuccess(true);
        setInviteEmail('');
        setInviteMessage('');
        loadPendingInvitations(); // Refresh pending invitations
        if (onInvitationSent) onInvitationSent();
        
        setTimeout(() => setInviteSuccess(false), 3000);
      } else {
        const errorData = await response.json();
        setInviteError(errorData.error || 'Failed to send invitation');
      }
    } catch (err) {
      setInviteError('Network error. Please try again.');
    } finally {
      setInviteLoading(false);
    }
  };

  const cancelInvitation = async (invitationId) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/invitations/${invitationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        loadPendingInvitations(); // Refresh the list
      }
    } catch (err) {
      console.error('Failed to cancel invitation:', err);
    }
  };

  const resendInvitation = async (invitationId) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/invitations/${invitationId}/resend`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        loadPendingInvitations(); // Refresh the list
      }
    } catch (err) {
      console.error('Failed to resend invitation:', err);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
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
      default: return '#6b7280';
    }
  };

  return (
    <div className="invitation-manager">
      <h3>Manage Invitations</h3>
      
      {inviteSuccess && (
        <div className="success-message">
          Invitation sent successfully!
        </div>
      )}
      
      {inviteError && (
        <div className="error-message">
          {inviteError}
        </div>
      )}
      
      <form onSubmit={handleInvite} className="invite-form">
        <div className="form-group">
          <label htmlFor="inviteEmail">Email Address</label>
          <input
            id="inviteEmail"
            type="email"
            placeholder="Enter email address"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="inviteMessage">Personal Message (Optional)</label>
          <textarea
            id="inviteMessage"
            placeholder="Add a personal message to the invitation..."
            value={inviteMessage}
            onChange={(e) => setInviteMessage(e.target.value)}
            rows={3}
          />
        </div>
        
        <Button
          type="submit"
          variant="primary"
          loading={inviteLoading}
          disabled={!inviteEmail.trim()}
        >
          Send Invitation
        </Button>
      </form>
      
      <div className="pending-invitations">
        <h4>Pending Invitations</h4>
        
        {loadingInvitations ? (
          <div className="loading">Loading invitations...</div>
        ) : pendingInvitations.length === 0 ? (
          <p className="no-invitations">No pending invitations</p>
        ) : (
          <div className="invitations-list">
            {pendingInvitations.map(invitation => (
              <div key={invitation.id} className="invitation-item">
                <div className="invitation-info">
                  <div className="invitation-email">
                    {invitation.invitee_email}
                  </div>
                  <div className="invitation-meta">
                    <span 
                      className="invitation-status"
                      style={{ color: getStatusColor(invitation.status) }}
                    >
                      {invitation.status}
                    </span>
                    <span className="invitation-date">
                      Sent {formatDate(invitation.created_at)}
                    </span>
                  </div>
                  {invitation.expires_at && (
                    <div className="invitation-expiry">
                      Expires: {formatDate(invitation.expires_at)}
                    </div>
                  )}
                </div>
                
                <div className="invitation-actions">
                  {invitation.status === 'pending' && (
                    <>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => resendInvitation(invitation.id)}
                      >
                        Resend
                      </Button>
                      <Button
                        variant="danger"
                        size="small"
                        onClick={() => cancelInvitation(invitation.id)}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InvitationManager;