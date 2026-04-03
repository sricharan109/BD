import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { Send, Sparkles, Lightbulb } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AIPage = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    // Welcome message
    setMessages([{
      role: 'assistant',
      content: "Hi! I'm here to help you stay focused and productive. How can I support you today?"
    }]);
    fetchSuggestions();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchSuggestions = async () => {
    try {
      const response = await axios.get(`${API}/ai/suggestions`);
      setSuggestions(response.data.suggestions || []);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await axios.post(`${API}/ai/chat`, { message: input });
      const aiMessage = { role: 'assistant', content: response.data.response };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment."
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32 relative"
      data-testid="ai-page"
    >
      {/* Background */}
      <div 
        className="absolute inset-0 opacity-20 z-0"
        style={{
          backgroundImage: 'url(https://static.prod-images.emergentagent.com/jobs/b24624fd-e6a8-4d35-a6df-0231b85b2770/images/75df61574b4adbc6732155555dff15ab86cc074d5c55e8365ad4483602beb1fa.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      />

      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-light tracking-tight text-glow mb-4 flex items-center justify-center gap-3">
            <Sparkles className="text-[#D8B4E2]" size={48} strokeWidth={1} />
            AI Assistant
          </h1>
          <p className="text-white/70">Your supportive companion for productivity</p>
        </div>

        {/* Suggestions */}
        {suggestions.length > 0 && messages.length <= 1 && (
          <div className="glass rounded-2xl p-6 mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb className="text-[#FFA3C5]" size={20} />
              <span className="text-sm uppercase tracking-[0.2em] text-white/40">Suggestions</span>
            </div>
            <div className="space-y-2">
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => setInput(suggestion)}
                  className="w-full text-left p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04] transition-all text-sm"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat Messages */}
        <div className="glass rounded-3xl p-6 mb-6 h-[500px] overflow-y-auto" data-testid="chat-messages">
          <AnimatePresence>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className={`mb-4 flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] p-4 rounded-2xl ${
                    message.role === 'user'
                      ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black'
                      : 'bg-white/[0.05] border border-white/[0.08] text-white backdrop-blur-md'
                  }`}
                  data-testid={`message-${message.role}`}
                >
                  <p className="leading-relaxed">{message.content}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {loading && (
            <div className="flex justify-start mb-4">
              <div className="bg-white/[0.05] border border-white/[0.08] p-4 rounded-2xl backdrop-blur-md">
                <div className="flex gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#D8B4E2] animate-bounce" style={{ animationDelay: '0s' }} />
                  <div className="w-2 h-2 rounded-full bg-[#FFA3C5] animate-bounce" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 rounded-full bg-[#B6A1F2] animate-bounce" style={{ animationDelay: '0.4s' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="glass rounded-2xl p-4 flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            data-testid="ai-input"
            placeholder="Ask me anything..."
            className="flex-1 bg-transparent border-none focus:outline-none text-white placeholder-white/40"
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            data-testid="send-message-btn"
            className="px-6 py-2 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default AIPage;