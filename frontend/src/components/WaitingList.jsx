import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import Button from './Button';
import './WaitingList.css';

const WaitingList = ({ campaignId, isCreator, onJoinList, onLeaveList }) => {
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const [waitingList, setWaitingList] = useState([]);
  const [userOnList, setUserOnList] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joinLoading, setJoinLoading] = useState(false);
  const [error, setError] = useState(null);
  const [characterName, setCharacterName] = useState('');
  const [characterDescription, setCharacterDescription] = useState('');
  const [showJoinForm, setShowJoinForm] = useState(false);

  useEffect(() => {
    loadWaitingList();
  }, [campaignId]);

  const loadWaitingList = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/campaigns/${campaignId}/waiting-list`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setWaitingList(data.waitingList || []);
        setUserOnList(data.userOnList || false);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load waiting list');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinList = async (e) => {
    e.preventDefault();
    
    setJoinLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/waiting-list`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          character_name: characterName,
          character_description: characterDescription
        })
      });
      
      if (response.ok) {
        setShowJoinForm(false);
        setCharacterName('');
        setCharacterDescription('');
        loadWaitingList();
        addNotification({
          type: 'success',
          title: 'Joined Waiting List',
          message: 'You have been added to the waiting list. You will be notified when a spot opens up.'
        });
        if (onJoinList) onJoinList();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to join waiting list');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setJoinLoading(false);
    }
  };

  const handleLeaveList = async () => {
    if (!window.confirm('Are you sure you want to leave the waiting list?')) return;
    
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/waiting-list`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        loadWaitingList();
        addNotification({
          type: 'info',
          title: 'Left Waiting List',
          message: 'You have been removed from the waiting list.'
        });
        if (onLeaveList) onLeaveList();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to leave waiting list');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const handleRemoveFromList = async (waitingListId) => {
    if (!window.confirm('Are you sure you want to remove this user from the waiting list?')) return;
    
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/waiting-list/${waitingListId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        loadWaitingList();
        addNotification({
          type: 'success',
          title: 'User Removed',
          message: 'User has been removed from the waiting list.'
        });
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to remove user from waiting list');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const handleInviteFromList = async (waitingListId) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/waiting-list/${waitingListId}/invite`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        loadWaitingList();
        addNotification({
          type: 'success',
          title: 'Invitation Sent',
          message: 'User has been invited from the waiting list.'
        });
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to invite user');
      }
    } catch (err) {
      setError('Network error. Please try again.');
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

  const getUserPosition = (userId) => {
    const index = waitingList.findIndex(item => item.user_id === userId);
    return index !== -1 ? index + 1 : null;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'waiting': return '#f59e0b';
      case 'notified': return '#3b82f6';
      case 'invited': return '#10b981';
      case 'removed': return '#6b7280';
      default: return '#6b7280';
    }
  };

  if (loading) {
    return (
      <div className="waiting-list">
        <div className="loading">Loading waiting list...</div>
      </div>
    );
  }

  return (
    <div className="waiting-list">
      <div className="waiting-list-header">
        <h3>Waiting List</h3>
        <div className="waiting-list-count">
          {waitingList.length} {waitingList.length === 1 ? 'person' : 'people'} waiting
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {!userOnList && !isCreator && (
        <div className="join-waiting-list">
          {!showJoinForm ? (
            <div className="join-prompt">
              <p>This campaign is full. Join the waiting list to be notified when a spot opens up!</p>
              <Button
                variant="primary"
                onClick={() => setShowJoinForm(true)}
              >
                Join Waiting List
              </Button>
            </div>
          ) : (
            <form onSubmit={handleJoinList} className="join-form">
              <h4>Join Waiting List</h4>
              
              <div className="form-group">
                <label htmlFor="characterName">Character Name (Optional)</label>
                <input
                  id="characterName"
                  type="text"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder="Enter your character's name"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="characterDescription">Character Description (Optional)</label>
                <textarea
                  id="characterDescription"
                  value={characterDescription}
                  onChange={(e) => setCharacterDescription(e.target.value)}
                  placeholder="Describe your character..."
                  rows={3}
                />
              </div>
              
              <div className="form-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowJoinForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={joinLoading}
                >
                  Join List
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {userOnList && (
        <div className="user-on-list">
          <div className="user-position">
            <span className="position-number">#{getUserPosition(user.id)}</span>
            <span className="position-text">You're on the waiting list</span>
          </div>
          <Button
            variant="secondary"
            size="small"
            onClick={handleLeaveList}
          >
            Leave List
          </Button>
        </div>
      )}

      {waitingList.length > 0 && (
        <div className="waiting-list-items">
          {waitingList.map((item, index) => (
            <div key={item.id} className="waiting-list-item">
              <div className="item-position">
                #{index + 1}
              </div>
              
              <div className="item-user">
                <div className="user-avatar">
                  {item.avatar_url ? (
                    <img src={item.avatar_url} alt={item.username} />
                  ) : (
                    <div className="default-avatar">
                      {item.first_name?.[0] || item.username[0]}
                    </div>
                  )}
                </div>
                
                <div className="user-info">
                  <div className="user-name">
                    {item.display_name || `${item.first_name} ${item.last_name}`}
                  </div>
                  <div className="user-username">@{item.username}</div>
                  
                  {item.character_name && (
                    <div className="character-info">
                      <strong>Character:</strong> {item.character_name}
                    </div>
                  )}
                  
                  {item.character_description && (
                    <div className="character-description">
                      {item.character_description}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="item-meta">
                <div className="item-status">
                  <span 
                    className="status-badge"
                    style={{ backgroundColor: getStatusColor(item.status) }}
                  >
                    {item.status}
                  </span>
                </div>
                
                <div className="item-date">
                  Joined {formatDate(item.created_at)}
                </div>
                
                {isCreator && (
                  <div className="item-actions">
                    {item.status === 'waiting' && (
                      <Button
                        variant="primary"
                        size="small"
                        onClick={() => handleInviteFromList(item.id)}
                      >
                        Invite
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="small"
                      onClick={() => handleRemoveFromList(item.id)}
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WaitingList;