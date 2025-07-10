import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import Input from './Input';
import ReportUser from './ReportUser';
import './Profile.css';

const Profile = () => {
  const { userId } = useParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [showReportModal, setShowReportModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const isOwnProfile = !userId || parseInt(userId) === user?.id;

  useEffect(() => {
    fetchProfile();
  }, [userId]);

  const fetchProfile = async () => {
    setLoading(true);
    setError('');

    try {
      const url = userId ? `/api/friends/profile/${userId}` : '/api/friends/profile';
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      const data = await response.json();

      if (data.success) {
        setProfile(data.profile);
        if (isOwnProfile) {
          setFormData({
            first_name: data.profile.first_name || '',
            last_name: data.profile.last_name || '',
            bio: data.profile.bio || '',
            display_name: data.profile.display_name || '',
            location: data.profile.location || '',
            timezone: data.profile.timezone || '',
            preferred_systems: data.profile.preferred_systems || [],
            gaming_experience: data.profile.gaming_experience || '',
            privacy_settings: data.profile.privacy_settings || {
              profile_visibility: 'friends',
              activity_visibility: 'friends',
              friend_list_visibility: 'friends'
            }
          });
        }
      } else {
        setError(data.error || 'Failed to fetch profile');
      }
    } catch (err) {
      setError('Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handlePrivacyChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      privacy_settings: {
        ...prev.privacy_settings,
        [field]: value
      }
    }));
  };

  const handleSystemsChange = (e) => {
    const systems = e.target.value.split(',').map(s => s.trim()).filter(s => s);
    setFormData(prev => ({
      ...prev,
      preferred_systems: systems
    }));
  };

  const handleSave = async () => {
    try {
      const response = await fetch('/api/friends/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (data.success) {
        setEditing(false);
        fetchProfile(); // Refresh the profile data
      } else {
        setError(data.error || 'Failed to update profile');
      }
    } catch (err) {
      setError('Failed to update profile');
    }
  };

  const handleSendFriendRequest = async () => {
    try {
      const response = await fetch('/api/friends/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ recipientId: profile.id })
      });

      const data = await response.json();

      if (data.success) {
        setProfile(prev => ({
          ...prev,
          relationship_status: 'request_sent'
        }));
      } else {
        setError(data.error || 'Failed to send friend request');
      }
    } catch (err) {
      setError('Failed to send friend request');
    }
  };

  const formatActivityType = (type) => {
    const types = {
      'friend_request_sent': 'Sent a friend request',
      'friend_request_accepted': 'Accepted a friend request',
      'friend_added': 'Added a new friend',
      'campaign_created': 'Created a campaign',
      'session_joined': 'Joined a session'
    };
    return types[type] || type;
  };

  if (loading) {
    return <div className="profile-loading">Loading profile...</div>;
  }

  if (error) {
    return <div className="profile-error">{error}</div>;
  }

  if (!profile) {
    return <div className="profile-error">Profile not found</div>;
  }

  if (!profile.can_view_profile && !isOwnProfile) {
    return (
      <div className="profile-private">
        <div className="profile-header">
          <div className="profile-avatar">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.username} />
            ) : (
              <div className="default-avatar">
                {profile.username.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="profile-info">
            <h1>{profile.username}</h1>
            <p>This profile is private</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <div className="profile-avatar">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt={profile.username} />
          ) : (
            <div className="default-avatar">
              {profile.username.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="profile-info">
          <h1>{profile.display_name || profile.username}</h1>
          <p className="username">@{profile.username}</p>
          {profile.first_name && profile.last_name && (
            <p className="real-name">{profile.first_name} {profile.last_name}</p>
          )}
          <p className="member-since">
            Member since {new Date(profile.created_at).toLocaleDateString()}
          </p>
        </div>
        <div className="profile-actions">
          {isOwnProfile ? (
            <Button
              variant="primary"
              onClick={() => setEditing(!editing)}
            >
              {editing ? 'Cancel' : 'Edit Profile'}
            </Button>
          ) : (
            <>
              {profile.relationship_status === 'none' && (
                <Button
                  variant="primary"
                  onClick={handleSendFriendRequest}
                >
                  Add Friend
                </Button>
              )}
              {profile.relationship_status === 'request_sent' && (
                <Button variant="secondary" disabled>
                  Request Sent
                </Button>
              )}
              {profile.relationship_status === 'friend' && (
                <Button variant="secondary" disabled>
                  Friends
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowReportModal(true)}
              >
                Report User
              </Button>
            </>
          )}
        </div>
      </div>

      {editing && isOwnProfile ? (
        <div className="profile-edit">
          <h2>Edit Profile</h2>
          <div className="edit-form">
            <div className="form-group">
              <label>First Name</label>
              <Input
                name="first_name"
                value={formData.first_name}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label>Last Name</label>
              <Input
                name="last_name"
                value={formData.last_name}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label>Display Name</label>
              <Input
                name="display_name"
                value={formData.display_name}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label>Bio</label>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleInputChange}
                className="bio-textarea"
                rows="4"
              />
            </div>
            <div className="form-group">
              <label>Location</label>
              <Input
                name="location"
                value={formData.location}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label>Gaming Experience</label>
              <select
                name="gaming_experience"
                value={formData.gaming_experience}
                onChange={handleInputChange}
                className="experience-select"
              >
                <option value="">Select experience level</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="experienced">Experienced</option>
                <option value="expert">Expert</option>
              </select>
            </div>
            <div className="form-group">
              <label>Preferred Systems (comma-separated)</label>
              <Input
                value={formData.preferred_systems.join(', ')}
                onChange={handleSystemsChange}
                placeholder="D&D 5e, Pathfinder, Call of Cthulhu"
              />
            </div>

            <div className="privacy-settings">
              <h3>Privacy Settings</h3>
              <div className="privacy-group">
                <label>Profile Visibility</label>
                <select
                  value={formData.privacy_settings.profile_visibility}
                  onChange={(e) => handlePrivacyChange('profile_visibility', e.target.value)}
                  className="privacy-select"
                >
                  <option value="public">Public</option>
                  <option value="friends">Friends Only</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <div className="privacy-group">
                <label>Activity Visibility</label>
                <select
                  value={formData.privacy_settings.activity_visibility}
                  onChange={(e) => handlePrivacyChange('activity_visibility', e.target.value)}
                  className="privacy-select"
                >
                  <option value="public">Public</option>
                  <option value="friends">Friends Only</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <div className="privacy-group">
                <label>Friend List Visibility</label>
                <select
                  value={formData.privacy_settings.friend_list_visibility}
                  onChange={(e) => handlePrivacyChange('friend_list_visibility', e.target.value)}
                  className="privacy-select"
                >
                  <option value="public">Public</option>
                  <option value="friends">Friends Only</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <Button variant="primary" onClick={handleSave}>
                Save Changes
              </Button>
              <Button variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="profile-content">
          <div className="profile-section">
            <h2>About</h2>
            <div className="profile-details">
              {profile.bio && (
                <div className="detail-item">
                  <strong>Bio:</strong>
                  <p>{profile.bio}</p>
                </div>
              )}
              {profile.location && (
                <div className="detail-item">
                  <strong>Location:</strong>
                  <p>{profile.location}</p>
                </div>
              )}
              {profile.gaming_experience && (
                <div className="detail-item">
                  <strong>Gaming Experience:</strong>
                  <p>{profile.gaming_experience}</p>
                </div>
              )}
              {profile.preferred_systems && profile.preferred_systems.length > 0 && (
                <div className="detail-item">
                  <strong>Preferred Systems:</strong>
                  <p>{profile.preferred_systems.join(', ')}</p>
                </div>
              )}
            </div>
          </div>

          {profile.friends && (
            <div className="profile-section">
              <h2>Friends ({profile.friend_count})</h2>
              <div className="friends-grid">
                {profile.friends.map(friend => (
                  <div key={friend.id} className="friend-card">
                    <div className="friend-avatar">
                      {friend.avatar_url ? (
                        <img src={friend.avatar_url} alt={friend.username} />
                      ) : (
                        <div className="default-avatar">
                          {friend.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="friend-info">
                      <h4>{friend.display_name || friend.username}</h4>
                      <p>@{friend.username}</p>
                      <p className="friends-since">
                        Friends since {new Date(friend.friends_since).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {profile.recent_activity && (
            <div className="profile-section">
              <h2>Recent Activity</h2>
              <div className="activity-feed">
                {profile.recent_activity.map((activity, index) => (
                  <div key={index} className="activity-item">
                    <div className="activity-content">
                      <p>{formatActivityType(activity.activity_type)}</p>
                      <span className="activity-time">
                        {new Date(activity.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showReportModal && (
        <ReportUser
          userId={profile.id}
          username={profile.username}
          onClose={() => setShowReportModal(false)}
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

export default Profile;