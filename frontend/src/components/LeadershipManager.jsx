import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './LeadershipManager.css';

const LeadershipManager = ({ campaignId, onRoleChange }) => {
  const { user } = useAuth();
  const [leadership, setLeadership] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [userPermissions, setUserPermissions] = useState({});
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferCandidate, setTransferCandidate] = useState(null);

  useEffect(() => {
    loadLeadership();
    checkUserPermissions();
  }, [campaignId]);

  const loadLeadership = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/campaigns/${campaignId}/leadership`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setLeadership(data.leadership);
      } else {
        setError('Failed to load leadership information');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const checkUserPermissions = async () => {
    const permissions = ['can_manage_roles', 'can_transfer_leadership', 'can_kick'];
    const permissionChecks = {};

    for (const permission of permissions) {
      try {
        const response = await fetch(`/api/campaigns/${campaignId}/leadership/check/${permission}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          permissionChecks[permission] = data.hasPermission;
        } else {
          permissionChecks[permission] = false;
        }
      } catch (err) {
        permissionChecks[permission] = false;
      }
    }

    setUserPermissions(permissionChecks);
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/members/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ role: newRole })
      });

      if (response.ok) {
        await loadLeadership();
        if (onRoleChange) {
          onRoleChange();
        }
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to update role');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const handleTransferLeadership = async () => {
    if (!transferCandidate) return;

    try {
      const response = await fetch(`/api/campaigns/${campaignId}/leadership/transfer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ new_leader_id: transferCandidate.user_id })
      });

      if (response.ok) {
        await loadLeadership();
        setShowTransferModal(false);
        setTransferCandidate(null);
        if (onRoleChange) {
          onRoleChange();
        }
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to transfer leadership');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const getRoleIcon = (role) => {
    switch (role) {
      case 'leader':
        return '👑';
      case 'co-leader':
        return '⭐';
      case 'member':
      default:
        return '👤';
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'leader':
        return '#f59e0b';
      case 'co-leader':
        return '#3b82f6';
      case 'member':
      default:
        return '#6b7280';
    }
  };

  const getPermissionList = (permissions) => {
    const permissionLabels = {
      can_invite: 'Invite Members',
      can_kick: 'Remove Members',
      can_manage_roles: 'Manage Roles',
      can_start_session: 'Start Sessions',
      can_edit_campaign: 'Edit Campaign',
      can_transfer_leadership: 'Transfer Leadership'
    };

    return Object.entries(permissions)
      .filter(([_, allowed]) => allowed)
      .map(([key, _]) => permissionLabels[key])
      .filter(Boolean);
  };

  const getAllMembers = () => {
    if (!leadership) return [];
    
    const allMembers = [
      ...leadership.roles,
      ...leadership.participants
    ];

    // Remove duplicates and add creator info
    const uniqueMembers = allMembers.reduce((acc, member) => {
      if (!acc.find(m => m.user_id === member.user_id)) {
        acc.push({
          ...member,
          isCreator: member.user_id === leadership.creator.id
        });
      }
      return acc;
    }, []);

    return uniqueMembers;
  };

  const isCreator = leadership && leadership.creator.id === user.id;

  if (loading) {
    return (
      <div className="leadership-manager">
        <div className="loading">Loading leadership information...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="leadership-manager">
        <div className="error-message">{error}</div>
        <Button variant="secondary" onClick={loadLeadership}>
          Retry
        </Button>
      </div>
    );
  }

  if (!leadership) {
    return null;
  }

  const allMembers = getAllMembers();

  return (
    <div className="leadership-manager">
      <div className="leadership-header">
        <h3>Leadership & Roles</h3>
        {isCreator && (
          <Button
            variant="secondary"
            size="small"
            onClick={() => setShowTransferModal(true)}
          >
            Transfer Leadership
          </Button>
        )}
      </div>

      <div className="creator-section">
        <div className="creator-info">
          <div className="creator-avatar">
            {leadership.creator.avatar_url ? (
              <img src={leadership.creator.avatar_url} alt={leadership.creator.username} />
            ) : (
              <div className="default-avatar">
                {leadership.creator.first_name?.[0] || leadership.creator.username[0]}
              </div>
            )}
          </div>
          <div className="creator-details">
            <h4>{leadership.creator.first_name} {leadership.creator.last_name}</h4>
            <p className="creator-username">@{leadership.creator.username}</p>
            <span className="creator-badge">Campaign Creator</span>
          </div>
        </div>
      </div>

      <div className="members-roles">
        <h4>Members & Roles</h4>
        <div className="members-list">
          {allMembers.map(member => (
            <div key={member.user_id} className="member-role-item">
              <div className="member-info">
                <div className="member-avatar">
                  {member.avatar_url ? (
                    <img src={member.avatar_url} alt={member.username} />
                  ) : (
                    <div className="default-avatar">
                      {member.first_name?.[0] || member.username[0]}
                    </div>
                  )}
                </div>
                <div className="member-details">
                  <h5>{member.first_name} {member.last_name}</h5>
                  <p className="member-username">@{member.username}</p>
                  {member.isCreator && (
                    <span className="creator-indicator">Creator</span>
                  )}
                </div>
              </div>

              <div className="role-section">
                <div className="current-role">
                  <span 
                    className="role-badge"
                    style={{ backgroundColor: getRoleColor(member.role) }}
                  >
                    {getRoleIcon(member.role)} {member.role}
                  </span>
                </div>

                {userPermissions.can_manage_roles && member.user_id !== user.id && !member.isCreator && (
                  <div className="role-controls">
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.user_id, e.target.value)}
                      className="role-select"
                    >
                      <option value="member">Member</option>
                      <option value="co-leader">Co-Leader</option>
                      {isCreator && <option value="leader">Leader</option>}
                    </select>
                  </div>
                )}
              </div>

              <div className="permissions-section">
                <h6>Permissions</h6>
                <div className="permissions-list">
                  {getPermissionList(member.permissions).map(permission => (
                    <span key={permission} className="permission-tag">
                      {permission}
                    </span>
                  ))}
                  {getPermissionList(member.permissions).length === 0 && (
                    <span className="no-permissions">No special permissions</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showTransferModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Transfer Leadership</h3>
            <p>Select a new leader for this campaign. This action cannot be undone.</p>
            
            <div className="transfer-candidates">
              {allMembers
                .filter(member => member.user_id !== user.id)
                .map(member => (
                  <div
                    key={member.user_id}
                    className={`candidate-item ${transferCandidate?.user_id === member.user_id ? 'selected' : ''}`}
                    onClick={() => setTransferCandidate(member)}
                  >
                    <div className="candidate-avatar">
                      {member.avatar_url ? (
                        <img src={member.avatar_url} alt={member.username} />
                      ) : (
                        <div className="default-avatar">
                          {member.first_name?.[0] || member.username[0]}
                        </div>
                      )}
                    </div>
                    <div className="candidate-info">
                      <h5>{member.first_name} {member.last_name}</h5>
                      <p>@{member.username}</p>
                    </div>
                  </div>
                ))}
            </div>

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowTransferModal(false);
                  setTransferCandidate(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleTransferLeadership}
                disabled={!transferCandidate}
              >
                Transfer Leadership
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeadershipManager;