import { useEffect, useState, useRef } from "react";
import SockJS from "sockjs-client";
import { Client } from '@stomp/stompjs';
import "../styles/Chat.css";

let stompClient = null;

export default function LlmChat() {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (username.trim()) {
      setIsAuthenticated(true);
      connectToWebSocket();
    }
  };

  const connectToWebSocket = () => {
    stompClient = new Client({
      webSocketFactory: () => new SockJS("http://localhost:8080/ws/chats"),
      connectHeaders: {
        username: username
      },
      onConnect: () => {
        setConnected(true);
        // Update the subscription to handle user-specific messages
        stompClient.subscribe(`/user/${username}/queue/chat`, (message) => {
          setLoading(false);
          const response = message.body;
          // Remove the "LLM: " prefix if present
          const text = response.startsWith("LLM: ") ? response.substring(5) : response;
          setMessages((prev) => [...prev, { 
            sender: "Assistant", 
            text: text 
          }]);
        });
      },
      onDisconnect: () => {
        setConnected(false);
      }
    });

    stompClient.activate();
  };

  const sendMessage = (e) => {
    e?.preventDefault();
    const payload = {      
      username: username,
      question: input
    };
    if (input.trim() && stompClient?.connected) {
      setLoading(true);
      stompClient.publish({
        destination: "/app/chat.send",
        body: payload ? JSON.stringify(payload) : "",
      });
      setMessages((prev) => [...prev, { sender: "You", text: input }]);
      setInput("");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="login-container">
        <form onSubmit={handleLogin} className="login-form">
          <h2>Enter Username to Join Chat</h2>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your username..."
            required
          />
          <button type="submit">Join Chat</button>
        </form>
      </div>
    );
  }

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>Bajuni Chat Assistant</h2>
        <span className={`status ${connected ? "online" : "offline"}`}>
          {connected ? "Connected" : "Connecting..."}
        </span>
      </div>

      <div className="chat-messages">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`message ${
              m.sender === "You" ? "message-user" : "message-assistant"
            }`}
          >
            <div className="message-content">
              <span className="sender">{m.sender}</span>
              <p>{m.text}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="message message-assistant">
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="chat-input-container">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message here..."
          disabled={!connected || loading}
        />
        <button type="submit" disabled={!connected || loading}>
          Send
        </button>
      </form>
    </div>
  );
}
