import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './ActivityFeed.css';

const ActivityFeed = ({ feedType = 'all', limit = 20 }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ total: 0, hasMore: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchActivities();
  }, [feedType]);

  const fetchActivities = async (offset = 0) => {
    if (offset === 0) {
      setLoading(true);
      setActivities([]);
    } else {
      setLoadingMore(true);
    }
    
    setError('');

    try {
      let endpoint;
      switch (feedType) {
        case 'friends':
          endpoint = '/api/friends/friend-activities';
          break;
        case 'public':
          endpoint = '/api/friends/public-activities';
          break;
        default:
          endpoint = '/api/friends/activity-feed';
      }

      const response = await fetch(`${endpoint}?limit=${limit}&offset=${offset}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        if (offset === 0) {
          setActivities(data.activities);
        } else {
          setActivities(prev => [...prev, ...data.activities]);
        }
        
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } else {
        setError(data.error || 'Failed to fetch activities');
      }
    } catch (err) {
      setError('Failed to fetch activities');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = () => {
    if (!loadingMore && pagination.hasMore) {
      fetchActivities(activities.length);
    }
  };

  const formatActivityType = (type) => {
    const types = {
      'friend_request_sent': 'sent a friend request',
      'friend_request_accepted': 'accepted a friend request',
      'friend_added': 'became friends',
      'campaign_created': 'created a new campaign',
      'session_joined': 'joined a session',
      'campaign_completed': 'completed a campaign',
      'achievement_earned': 'earned an achievement',
      'level_up': 'leveled up',
      'user_blocked': 'blocked a user',
      'user_unblocked': 'unblocked a user'
    };
    return types[type] || type;
  };

  const formatActivityData = (activity) => {
    const data = activity.activity_data;
    
    switch (activity.activity_type) {
      case 'friend_request_sent':
      case 'friend_request_accepted':
      case 'friend_added':
        return data?.recipientId ? `with another user` : '';
      case 'campaign_created':
        return data?.campaignTitle ? `"${data.campaignTitle}"` : '';
      case 'session_joined':
        return data?.sessionName ? `"${data.sessionName}"` : '';
      case 'campaign_completed':
        return data?.campaignTitle ? `"${data.campaignTitle}"` : '';
      case 'achievement_earned':
        return data?.achievementName ? `"${data.achievementName}"` : '';
      case 'level_up':
        return data?.newLevel ? `to level ${data.newLevel}` : '';
      default:
        return '';
    }
  };

  const getActivityIcon = (type) => {
    const icons = {
      'friend_request_sent': '👋',
      'friend_request_accepted': '🤝',
      'friend_added': '🫂',
      'campaign_created': '🎲',
      'session_joined': '🎯',
      'campaign_completed': '🏆',
      'achievement_earned': '🏅',
      'level_up': '⬆️',
      'user_blocked': '🚫',
      'user_unblocked': '✅'
    };
    return icons[type] || '📝';
  };

  const handleUserClick = (userId) => {
    navigate(`/profile/${userId}`);
  };

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);

    if (diffInSeconds < 60) {
      return 'just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} day${days !== 1 ? 's' : ''} ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  if (loading) {
    return <div className="activity-feed-loading">Loading activities...</div>;
  }

  if (error) {
    return <div className="activity-feed-error">{error}</div>;
  }

  if (activities.length === 0) {
    return (
      <div className="activity-feed-empty">
        <div className="empty-state">
          <div className="empty-icon">📭</div>
          <h3>No recent activity</h3>
          <p>
            {feedType === 'friends' ? 
              'Your friends haven\'t been active recently. Try adding more friends!' :
              feedType === 'public' ?
              'No public activities to show right now.' :
              'No recent activity to show. Connect with friends to see their updates!'
            }
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="activity-feed">
      <div className="activity-list">
        {activities.map((activity) => (
          <div key={activity.id} className="activity-item">
            <div className="activity-avatar">
              {activity.user.avatar_url ? (
                <img src={activity.user.avatar_url} alt={activity.user.username} />
              ) : (
                <div className="default-avatar">
                  {activity.user.username.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="activity-content">
              <div className="activity-header">
                <span className="activity-icon">{getActivityIcon(activity.activity_type)}</span>
                <span 
                  className="activity-user"
                  onClick={() => handleUserClick(activity.user.id)}
                >
                  {activity.user.display_name || activity.user.username}
                </span>
                <span className="activity-action">
                  {formatActivityType(activity.activity_type)}
                </span>
                <span className="activity-details">
                  {formatActivityData(activity)}
                </span>
                {activity.source === 'own' && (
                  <span className="activity-badge">You</span>
                )}
              </div>
              <div className="activity-time">
                {formatTimeAgo(activity.created_at)}
              </div>
            </div>
          </div>
        ))}
      </div>

      {pagination.hasMore && (
        <div className="activity-load-more">
          <Button
            variant="secondary"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading...' : 'Load More Activities'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default ActivityFeed;