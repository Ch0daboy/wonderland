import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './Notifications.css';

const Notifications = ({ showUnreadOnly = false, limit = 20 }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ total: 0, hasMore: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState(showUnreadOnly ? 'unread' : 'all');
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications();
  }, [filter]);

  const fetchNotifications = async (offset = 0) => {
    if (offset === 0) {
      setLoading(true);
      setNotifications([]);
    } else {
      setLoadingMore(true);
    }
    
    setError('');

    try {
      const unreadParam = filter === 'unread' ? '&unread=true' : '';
      const response = await fetch(`/api/friends/notifications?limit=${limit}&offset=${offset}${unreadParam}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        if (offset === 0) {
          setNotifications(data.notifications);
        } else {
          setNotifications(prev => [...prev, ...data.notifications]);
        }
        setPagination(data.pagination);
      } else {
        setError(data.error || 'Failed to fetch notifications');
      }
    } catch (err) {
      setError('Failed to fetch notifications');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = () => {
    if (!loadingMore && pagination.hasMore) {
      fetchNotifications(notifications.length);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      const response = await fetch(`/api/friends/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setNotifications(prev => 
          prev.map(notification => 
            notification.id === notificationId 
              ? { ...notification, is_read: true }
              : notification
          )
        );
      } else {
        setError(data.error || 'Failed to mark notification as read');
      }
    } catch (err) {
      setError('Failed to mark notification as read');
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/friends/notifications/read-all', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setNotifications(prev => 
          prev.map(notification => ({ ...notification, is_read: true }))
        );
      } else {
        setError(data.error || 'Failed to mark all notifications as read');
      }
    } catch (err) {
      setError('Failed to mark all notifications as read');
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      const response = await fetch(`/api/friends/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setNotifications(prev => 
          prev.filter(notification => notification.id !== notificationId)
        );
      } else {
        setError(data.error || 'Failed to delete notification');
      }
    } catch (err) {
      setError('Failed to delete notification');
    }
  };

  const getNotificationIcon = (type) => {
    const icons = {
      'friend_request': '👋',
      'friend_request_accepted': '🤝',
      'friend_added': '🫂',
      'campaign_invite': '🎲',
      'session_invite': '🎯',
      'campaign_update': '📢',
      'achievement': '🏅',
      'system': '⚙️'
    };
    return icons[type] || '📢';
  };

  const handleNotificationClick = (notification) => {
    // Mark as read when clicked
    if (!notification.is_read) {
      markAsRead(notification.id);
    }

    // Navigate based on notification type
    if (notification.data) {
      switch (notification.type) {
        case 'friend_request':
          navigate('/friends');
          break;
        case 'friend_request_accepted':
          if (notification.data.requesterId) {
            navigate(`/profile/${notification.data.requesterId}`);
          }
          break;
        case 'campaign_invite':
          if (notification.data.campaignId) {
            navigate(`/campaigns/${notification.data.campaignId}`);
          }
          break;
        case 'session_invite':
          if (notification.data.sessionId) {
            navigate(`/sessions/${notification.data.sessionId}`);
          }
          break;
        default:
          // Default action for other notification types
          break;
      }
    }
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
    return <div className="notifications-loading">Loading notifications...</div>;
  }

  if (error) {
    return <div className="notifications-error">{error}</div>;
  }

  return (
    <div className="notifications-container">
      <div className="notifications-header">
        <h2>Notifications</h2>
        <div className="notifications-controls">
          <div className="filter-buttons">
            <button
              className={`filter-button ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All
            </button>
            <button
              className={`filter-button ${filter === 'unread' ? 'active' : ''}`}
              onClick={() => setFilter('unread')}
            >
              Unread
            </button>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={markAllAsRead}
            disabled={notifications.every(n => n.is_read)}
          >
            Mark All Read
          </Button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="notifications-empty">
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No notifications</h3>
            <p>
              {filter === 'unread' ? 
                'You have no unread notifications.' :
                'You have no notifications yet.'
              }
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="notifications-list">
            {notifications.map(notification => (
              <div
                key={notification.id}
                className={`notification-item ${!notification.is_read ? 'unread' : ''}`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className="notification-icon">
                  {getNotificationIcon(notification.type)}
                </div>
                <div className="notification-content">
                  <div className="notification-header">
                    <h4>{notification.title}</h4>
                    <span className="notification-time">
                      {formatTimeAgo(notification.created_at)}
                    </span>
                  </div>
                  <p className="notification-message">
                    {notification.message}
                  </p>
                  {!notification.is_read && (
                    <div className="notification-badge">New</div>
                  )}
                </div>
                <div className="notification-actions">
                  <button
                    className="action-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(notification.id);
                    }}
                    title="Delete notification"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          {pagination.hasMore && (
            <div className="notifications-load-more">
              <Button
                variant="secondary"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading...' : 'Load More'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Notifications;