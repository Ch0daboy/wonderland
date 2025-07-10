import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import UserSearch from '../components/UserSearch';
import Button from '../components/Button';
import './Friends.css';

const Friends = () => {
  const [activeTab, setActiveTab] = useState('search');
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    if (activeTab === 'friends') {
      fetchFriends();
    } else if (activeTab === 'requests') {
      fetchFriendRequests();
    }
  }, [activeTab]);

  const fetchFriends = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/friends', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setFriends(data.friends);
      } else {
        setError(data.error || 'Failed to fetch friends');
      }
    } catch (err) {
      setError('Failed to fetch friends');
    } finally {
      setLoading(false);
    }
  };

  const fetchFriendRequests = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/friends/requests', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setFriendRequests(data.requests);
      } else {
        setError(data.error || 'Failed to fetch friend requests');
      }
    } catch (err) {
      setError('Failed to fetch friend requests');
    } finally {
      setLoading(false);
    }
  };

  const handleFriendRequest = async (requestId, action) => {
    try {
      const response = await fetch('/api/friends/request/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ requestId, action })
      });

      const data = await response.json();

      if (data.success) {
        // Remove the request from the list
        setFriendRequests(prev => prev.filter(req => req.id !== requestId));
        
        // If accepted, refresh friends list
        if (action === 'accept') {
          fetchFriends();
        }
      } else {
        setError(data.error || 'Failed to respond to friend request');
      }
    } catch (err) {
      setError('Failed to respond to friend request');
    }
  };

  const removeFriend = async (friendId) => {
    if (!confirm('Are you sure you want to remove this friend?')) {
      return;
    }

    try {
      const response = await fetch(`/api/friends/${friendId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setFriends(prev => prev.filter(friend => friend.id !== friendId));
      } else {
        setError(data.error || 'Failed to remove friend');
      }
    } catch (err) {
      setError('Failed to remove friend');
    }
  };

  const renderFriendsList = () => {
    if (loading) return <div className="loading">Loading friends...</div>;

    if (friends.length === 0) {
      return <div className="no-friends">You don't have any friends yet. Start by searching for people to add!</div>;
    }

    return (
      <div className="friends-list">
        {friends.map(friend => (
          <div key={friend.id} className="friend-card">
            <div className="friend-info">
              <div className="friend-avatar">
                {friend.avatar_url ? (
                  <img src={friend.avatar_url} alt={friend.username} />
                ) : (
                  <div className="default-avatar">
                    {friend.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="friend-details">
                <h3>{friend.display_name || friend.username}</h3>
                <p className="username">@{friend.username}</p>
                {friend.first_name && friend.last_name && (
                  <p className="real-name">{friend.first_name} {friend.last_name}</p>
                )}
                {friend.gaming_experience && (
                  <p className="experience">Experience: {friend.gaming_experience}</p>
                )}
                <p className="friends-since">
                  Friends since {new Date(friend.friends_since).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="friend-actions">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => removeFriend(friend.id)}
              >
                Remove Friend
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderFriendRequests = () => {
    if (loading) return <div className="loading">Loading requests...</div>;

    if (friendRequests.length === 0) {
      return <div className="no-requests">No pending friend requests.</div>;
    }

    return (
      <div className="friend-requests">
        {friendRequests.map(request => (
          <div key={request.id} className="request-card">
            <div className="request-info">
              <div className="request-avatar">
                {request.avatar_url ? (
                  <img src={request.avatar_url} alt={request.username} />
                ) : (
                  <div className="default-avatar">
                    {request.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="request-details">
                <h3>{request.first_name && request.last_name ? 
                  `${request.first_name} ${request.last_name}` : 
                  request.username
                }</h3>
                <p className="username">@{request.username}</p>
                {request.message && (
                  <p className="request-message">"{request.message}"</p>
                )}
                <p className="request-date">
                  {new Date(request.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="request-actions">
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleFriendRequest(request.id, 'accept')}
              >
                Accept
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleFriendRequest(request.id, 'decline')}
              >
                Decline
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="friends-page">
      <div className="friends-header">
        <h1>Friends</h1>
        <div className="tab-navigation">
          <button
            className={`tab-button ${activeTab === 'search' ? 'active' : ''}`}
            onClick={() => setActiveTab('search')}
          >
            Search Users
          </button>
          <button
            className={`tab-button ${activeTab === 'friends' ? 'active' : ''}`}
            onClick={() => setActiveTab('friends')}
          >
            My Friends ({friends.length})
          </button>
          <button
            className={`tab-button ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            Friend Requests ({friendRequests.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      <div className="friends-content">
        {activeTab === 'search' && <UserSearch />}
        {activeTab === 'friends' && renderFriendsList()}
        {activeTab === 'requests' && renderFriendRequests()}
      </div>
    </div>
  );
};

export default Friends;