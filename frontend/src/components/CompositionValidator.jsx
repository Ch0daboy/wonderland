import React, { useState, useEffect } from 'react';
import Button from './Button';
import './CompositionValidator.css';

const CompositionValidator = ({ campaignId, isCreator, onValidationChange }) => {
  const [validation, setValidation] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    validateComposition();
  }, [campaignId]);

  const validateComposition = async () => {
    if (!campaignId) return;

    try {
      setLoading(true);
      setError(null);

      const [validationResponse, reportResponse] = await Promise.all([
        fetch(`/api/campaigns/${campaignId}/composition/validate`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }),
        fetch(`/api/campaigns/${campaignId}/composition/report`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        })
      ]);

      if (validationResponse.ok && reportResponse.ok) {
        const validationData = await validationResponse.json();
        const reportData = await reportResponse.json();

        setValidation(validationData);
        setReport(reportData.report);

        // Notify parent component of validation status
        if (onValidationChange) {
          onValidationChange(validationData);
        }
      } else {
        setError('Failed to validate party composition');
      }
    } catch (err) {
      console.error('Validation error:', err);
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (valid) => {
    if (valid) {
      return <span className="status-icon valid">✓</span>;
    } else {
      return <span className="status-icon invalid">✗</span>;
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'error':
        return <span className="severity-icon error">⚠️</span>;
      case 'warning':
        return <span className="severity-icon warning">⚠️</span>;
      case 'suggestion':
        return <span className="severity-icon suggestion">💡</span>;
      default:
        return <span className="severity-icon">ℹ️</span>;
    }
  };

  const handleRefresh = () => {
    validateComposition();
  };

  if (loading) {
    return (
      <div className="composition-validator loading">
        <div className="validator-header">
          <h3>Party Composition</h3>
          <div className="loading-spinner">Validating...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="composition-validator error">
        <div className="validator-header">
          <h3>Party Composition</h3>
          <Button variant="secondary" size="small" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
        <div className="error-message">
          {error}
        </div>
      </div>
    );
  }

  if (!validation || !report) {
    return null;
  }

  const totalIssues = validation.issues.length + validation.warnings.length;
  const isValid = validation.valid;
  const readyForPlay = report.composition.readyForPlay;

  return (
    <div className="composition-validator">
      <div className="validator-header" onClick={() => setExpanded(!expanded)}>
        <div className="header-content">
          <h3>Party Composition</h3>
          <div className="composition-summary">
            {getStatusIcon(isValid)}
            <span className="member-count">
              {report.composition.totalMembers}/{report.campaign.maxParticipants} members
            </span>
            {totalIssues > 0 && (
              <span className="issue-count">
                {totalIssues} issue{totalIssues > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        <div className="header-actions">
          <Button 
            variant="secondary" 
            size="small" 
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
          >
            Refresh
          </Button>
          <span className={`expand-icon ${expanded ? 'expanded' : ''}`}>
            ▼
          </span>
        </div>
      </div>

      {expanded && (
        <div className="validator-content">
          <div className="composition-overview">
            <div className="overview-stats">
              <div className="stat">
                <span className="stat-label">Total Members</span>
                <span className="stat-value">{report.composition.totalMembers}</span>
              </div>
              <div className="stat">
                <span className="stat-label">With Characters</span>
                <span className="stat-value">{report.composition.membersWithCharacters}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Ready for Play</span>
                <span className={`stat-value ${readyForPlay ? 'ready' : 'not-ready'}`}>
                  {readyForPlay ? 'Yes' : 'No'}
                </span>
              </div>
            </div>
          </div>

          {/* Issues */}
          {validation.issues.length > 0 && (
            <div className="validation-section">
              <h4>Issues</h4>
              <div className="validation-items">
                {validation.issues.map((issue, index) => (
                  <div key={index} className="validation-item error">
                    <div className="item-header">
                      {getSeverityIcon(issue.severity)}
                      <span className="item-message">{issue.message}</span>
                    </div>
                    {issue.details && (
                      <div className="item-details">
                        {Array.isArray(issue.details) ? (
                          <ul>
                            {issue.details.map((detail, detailIndex) => (
                              <li key={detailIndex}>
                                {typeof detail === 'string' ? detail : JSON.stringify(detail)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>{JSON.stringify(issue.details)}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Warnings */}
          {validation.warnings.length > 0 && (
            <div className="validation-section">
              <h4>Warnings</h4>
              <div className="validation-items">
                {validation.warnings.map((warning, index) => (
                  <div key={index} className="validation-item warning">
                    <div className="item-header">
                      {getSeverityIcon(warning.severity)}
                      <span className="item-message">{warning.message}</span>
                    </div>
                    {warning.details && (
                      <div className="item-details">
                        {Array.isArray(warning.details) ? (
                          <ul>
                            {warning.details.map((detail, detailIndex) => (
                              <li key={detailIndex}>
                                {typeof detail === 'object' ? (
                                  <div>
                                    <strong>{detail.username}:</strong> {detail.issues.join(', ')}
                                  </div>
                                ) : (
                                  detail
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>{JSON.stringify(warning.details)}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Suggestions */}
          {validation.suggestions.length > 0 && (
            <div className="validation-section">
              <h4>Suggestions</h4>
              <div className="validation-items">
                {validation.suggestions.map((suggestion, index) => (
                  <div key={index} className="validation-item suggestion">
                    <div className="item-header">
                      {getSeverityIcon(suggestion.severity)}
                      <span className="item-message">{suggestion.message}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Members List */}
          <div className="validation-section">
            <h4>Members Status</h4>
            <div className="members-status">
              {report.members.map((member, index) => (
                <div key={index} className="member-status">
                  <div className="member-info">
                    <span className="member-name">{member.username}</span>
                    <span className="character-name">
                      {member.characterName || 'No character'}
                    </span>
                  </div>
                  <div className="member-indicators">
                    {member.characterName && (
                      <span className="indicator has-character">Named</span>
                    )}
                    {member.hasDescription && (
                      <span className="indicator has-description">Described</span>
                    )}
                    {!member.characterName && (
                      <span className="indicator missing-character">Missing Name</span>
                    )}
                    {!member.hasDescription && (
                      <span className="indicator missing-description">Missing Description</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Personality Impact */}
          {report.campaign.aiPersonality && (
            <div className="validation-section">
              <h4>AI Personality Impact</h4>
              <div className="ai-impact">
                <div className="ai-attributes">
                  <span className="attribute">
                    <strong>Style:</strong> {report.campaign.aiPersonality.style}
                  </span>
                  <span className="attribute">
                    <strong>Difficulty:</strong> {report.campaign.aiPersonality.difficulty}
                  </span>
                  <span className="attribute">
                    <strong>Creativity:</strong> {report.campaign.aiPersonality.creativity}
                  </span>
                </div>
                <p className="ai-description">
                  Current party composition is {isValid ? 'compatible' : 'not optimal'} for 
                  this AI personality configuration.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CompositionValidator;