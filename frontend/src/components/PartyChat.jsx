import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import Button from './Button';
import './PartyChat.css';

const PartyChat = ({ campaignId, isOpen, onClose }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      loadMessages();
      // In a real app, this would be a WebSocket connection
      // For now, we'll use polling
      const interval = setInterval(loadMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [isOpen, campaignId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadMessages = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/campaigns/${campaignId}/messages`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    
    if (!newMessage.trim() || sending) return;
    
    setSending(true);
    
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          content: newMessage.trim(),
          message_type: 'user'
        })
      });
      
      if (response.ok) {
        setNewMessage('');
        loadMessages(); // Refresh messages
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setSending(false);
    }
  };

  const handleTyping = (e) => {
    setNewMessage(e.target.value);
    
    // Simulate typing indicator
    if (!isTyping) {
      setIsTyping(true);
      setTimeout(() => setIsTyping(false), 1000);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
    }
  };

  const groupMessagesByDate = (messages) => {
    const grouped = {};
    
    messages.forEach(message => {
      const date = new Date(message.created_at).toDateString();
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(message);
    });
    
    return grouped;
  };

  const getMessageStyle = (messageType) => {
    switch (messageType) {
      case 'system':
        return 'system-message';
      case 'ai':
        return 'ai-message';
      default:
        return 'user-message';
    }
  };

  const getUserAvatar = (message) => {
    if (message.avatar_url) {
      return <img src={message.avatar_url} alt={message.username} />;
    }
    return (
      <div className="default-avatar">
        {message.first_name?.[0] || message.username?.[0] || '?'}
      </div>
    );
  };

  if (!isOpen) return null;

  const groupedMessages = groupMessagesByDate(messages);

  return (
    <div className="party-chat-overlay">
      <div className="party-chat">
        <div className="chat-header">
          <h3>Party Chat</h3>
          <button className="close-button" onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className="chat-messages" ref={chatContainerRef}>
          {loading && messages.length === 0 ? (
            <div className="loading-messages">Loading messages...</div>
          ) : (
            Object.entries(groupedMessages).map(([date, dayMessages]) => (
              <div key={date} className="message-group">
                <div className="date-separator">
                  <span className="date-label">{formatDate(date)}</span>
                </div>
                
                {dayMessages.map((message, index) => (
                  <div
                    key={message.id}
                    className={`message ${getMessageStyle(message.message_type)}`}
                  >
                    {message.message_type === 'user' && (
                      <div className="message-avatar">
                        {getUserAvatar(message)}
                      </div>
                    )}
                    
                    <div className="message-content">
                      {message.message_type === 'user' && (
                        <div className="message-header">
                          <span className="message-author">
                            {message.display_name || 
                             `${message.first_name} ${message.last_name}` ||
                             message.username}
                          </span>
                          <span className="message-time">
                            {formatTime(message.created_at)}
                          </span>
                        </div>
                      )}
                      
                      <div className="message-text">
                        {message.content}
                      </div>
                      
                      {message.message_type === 'system' && (
                        <div className="message-time">
                          {formatTime(message.created_at)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
          
          {typingUsers.length > 0 && (
            <div className="typing-indicator">
              <div className="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <span className="typing-text">
                {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
              </span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
        
        <form className="chat-input" onSubmit={sendMessage}>
          <input
            type="text"
            value={newMessage}
            onChange={handleTyping}
            placeholder="Type a message..."
            disabled={sending}
            maxLength={500}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={!newMessage.trim() || sending}
            loading={sending}
          >
            Send
          </Button>
        </form>
      </div>
    </div>
  );
};

export default PartyChat;