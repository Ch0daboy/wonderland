import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Input from './Input';
import Button from './Button';
import ReportUser from './ReportUser';
import './UserSearch.css';

const UserSearch = () => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ total: 0, hasMore: false });
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const { user } = useAuth();
  const navigate = useNavigate();

  const debounce = (func, delay) => {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  };

  const searchUsers = useCallback(async (searchQuery, offset = 0) => {
    if (!searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/friends/search?q=${encodeURIComponent(searchQuery)}&limit=20&offset=${offset}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        if (offset === 0) {
          setSearchResults(data.users);
        } else {
          setSearchResults(prev => [...prev, ...data.users]);
        }
        setPagination(data.pagination);
      } else {
        setError(data.error || 'Search failed');
      }
    } catch (err) {
      setError('Failed to search users');
    } finally {
      setLoading(false);
    }
  }, []);

  const debouncedSearch = useCallback(debounce(searchUsers, 300), [searchUsers]);

  useEffect(() => {
    debouncedSearch(query, 0);
  }, [query, debouncedSearch]);

  const handleSendFriendRequest = async (recipientId) => {
    try {
      const response = await fetch('/api/friends/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ recipientId })
      });

      const data = await response.json();

      if (data.success) {
        // Update the search results to reflect the new status
        setSearchResults(prev => 
          prev.map(user => 
            user.id === recipientId 
              ? { ...user, relationship_status: 'request_sent' }
              : user
          )
        );
      } else {
        setError(data.error || 'Failed to send friend request');
      }
    } catch (err) {
      setError('Failed to send friend request');
    }
  };

  const loadMore = () => {
    if (!loading && pagination.hasMore) {
      searchUsers(query, searchResults.length);
    }
  };

  const getActionButton = (user) => {
    return (
      <div className="user-action-buttons">
        {(() => {
          switch (user.relationship_status) {
            case 'friend':
              return (
                <Button 
                  variant="secondary" 
                  size="sm" 
                  disabled
                >
                  Friends
                </Button>
              );
            case 'request_sent':
              return (
                <Button 
                  variant="secondary" 
                  size="sm" 
                  disabled
                >
                  Request Sent
                </Button>
              );
            case 'request_received':
              return (
                <Button 
                  variant="secondary" 
                  size="sm" 
                  disabled
                >
                  Request Pending
                </Button>
              );
            default:
              return (
                <Button 
                  variant="primary" 
                  size="sm"
                  onClick={() => handleSendFriendRequest(user.id)}
                >
                  Add Friend
                </Button>
              );
          }
        })()}
        <Button 
          variant="danger" 
          size="sm"
          onClick={() => {
            setSelectedUser(user);
            setShowReportModal(true);
          }}
        >
          Report
        </Button>
      </div>
    );
  };

  return (
    <div className="user-search">
      <div className="search-header">
        <h2>Find Friends</h2>
        <Input
          type="text"
          placeholder="Search by username, name, or display name..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {loading && searchResults.length === 0 && (
        <div className="loading">Searching...</div>
      )}

      <div className="search-results">
        {searchResults.map(user => (
          <div key={user.id} className="user-result">
            <div className="user-info" onClick={() => navigate(`/profile/${user.id}`)}>
              <div className="user-avatar">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.username} />
                ) : (
                  <div className="default-avatar">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="user-details">
                <h3>{user.display_name || user.username}</h3>
                <p className="username">@{user.username}</p>
                {!user.limited_profile && (
                  <>
                    {user.first_name && user.last_name && (
                      <p className="real-name">{user.first_name} {user.last_name}</p>
                    )}
                    {user.gaming_experience && (
                      <p className="experience">Experience: {user.gaming_experience}</p>
                    )}
                    {user.preferred_systems && user.preferred_systems.length > 0 && (
                      <p className="systems">
                        Preferred Systems: {user.preferred_systems.join(', ')}
                      </p>
                    )}
                  </>
                )}
                {user.limited_profile && (
                  <p className="limited-profile">Limited profile visibility</p>
                )}
              </div>
            </div>
            <div className="user-actions">
              {getActionButton(user)}
            </div>
          </div>
        ))}
      </div>

      {pagination.hasMore && (
        <div className="load-more">
          <Button 
            variant="secondary" 
            onClick={loadMore}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Load More'}
          </Button>
        </div>
      )}

      {query.length >= 2 && !loading && searchResults.length === 0 && (
        <div className="no-results">
          No users found matching "{query}"
        </div>
      )}

      {showReportModal && selectedUser && (
        <ReportUser
          userId={selectedUser.id}
          username={selectedUser.username}
          onClose={() => {
            setShowReportModal(false);
            setSelectedUser(null);
          }}
          onSuccess={(message) => {
            setSuccessMessage(message);
            setTimeout(() => setSuccessMessage(''), 5000);
          }}
        />
      )}

      {successMessage && (
        <div className="success-message">
          {successMessage}
        </div>
      )}
    </div>
  );
};

export default UserSearch;