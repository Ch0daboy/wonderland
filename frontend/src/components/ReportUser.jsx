import React, { useState } from 'react';
import Button from './Button';
import Input from './Input';
import './ReportUser.css';

const ReportUser = ({ userId, username, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    reason: '',
    category: 'other',
    details: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const categories = [
    { value: 'harassment', label: 'Harassment or Bullying' },
    { value: 'spam', label: 'Spam or Unwanted Messages' },
    { value: 'inappropriate_content', label: 'Inappropriate Content' },
    { value: 'fake_profile', label: 'Fake Profile' },
    { value: 'other', label: 'Other' }
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.reason.trim()) {
      setError('Please provide a reason for reporting this user');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/friends/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          userId,
          reason: formData.reason,
          category: formData.category,
          details: formData.details || null
        })
      });

      const data = await response.json();

      if (data.success) {
        onSuccess(data.message);
        onClose();
      } else {
        setError(data.error || 'Failed to submit report');
      }
    } catch (err) {
      setError('Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="report-user-overlay">
      <div className="report-user-modal">
        <div className="modal-header">
          <h2>Report User</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="user-info">
            <p>You are reporting: <strong>@{username}</strong></p>
            <p className="disclaimer">
              Reports help keep our community safe. Please provide specific details about the issue.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Category *</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="category-select"
                required
              >
                {categories.map(cat => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Reason for reporting *</label>
              <textarea
                name="reason"
                value={formData.reason}
                onChange={handleInputChange}
                placeholder="Please describe the issue..."
                className="reason-textarea"
                rows="4"
                required
                maxLength="1000"
              />
              <div className="char-count">
                {formData.reason.length}/1000 characters
              </div>
            </div>

            <div className="form-group">
              <label>Additional details (optional)</label>
              <textarea
                name="details"
                value={formData.details}
                onChange={handleInputChange}
                placeholder="Any additional context or information..."
                className="details-textarea"
                rows="3"
                maxLength="2000"
              />
              <div className="char-count">
                {formData.details.length}/2000 characters
              </div>
            </div>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            <div className="modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={submitting || !formData.reason.trim()}
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ReportUser;