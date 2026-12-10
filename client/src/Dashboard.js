import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import './Dashboard.css';

function Dashboard({ name, email, accessToken, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);

  const loadMessages = useCallback(async () => {
    try {
      const response = await axios.get('/messages', {
        headers: { Authorization: 'Bearer ' + accessToken }
      });
      setMessages(response.data);
      setError('');
    } catch (error) {
      setError(error.response?.data?.message || 'Could not load messages.');
    }
  }, [accessToken]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handlePost = async (event) => {
    event.preventDefault();
    if (!text.trim() || posting) return;
    setPosting(true);
    setError('');
    try {
      await axios.post('/messages', { name, text: text.trim() }, {
        headers: { Authorization: 'Bearer ' + accessToken }
      });
      setText('');
      await loadMessages();
    } catch (error) {
      setError(error.response?.data?.message || 'Could not post message.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="dashboard">
      <h2>Welcome to Your Dashboard</h2>
      <div className="user-greeting">
        <h3>Hello, {name}!</h3>
        <p>You've successfully logged in with: {email}</p>
      </div>
      <section className="dashboard-content">
        <h2>Message Board</h2>
        <form onSubmit={handlePost}>
          <label htmlFor="message-text">Write a message</label>
          <textarea id="message-text" value={text} maxLength={500} rows={3}
            onChange={(event) => setText(event.target.value)}
            placeholder="Share something with the community" required />
          <button type="submit" disabled={!text.trim() || posting}>
            {posting ? 'Posting...' : 'Post'}
          </button>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
        <h3>Latest messages</h3>
        <button type="button" className="refresh-btn" onClick={loadMessages}>Refresh</button>
        {messages.length === 0 && <p>No messages yet. Be the first to post!</p>}
        <ul className="message-list">
          {messages.map((message) => (
            <li key={message.id}>
              <strong>{message.name}</strong>
              <small>{new Date(message.created_at).toLocaleString()}</small>
              <p>{message.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <button className="logout-btn" onClick={onLogout}>Log Out</button>
    </div>
  );
}

export default Dashboard;
