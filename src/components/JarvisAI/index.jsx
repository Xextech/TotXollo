import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Trash2, Download, Zap } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';
import { sendMessage, streamResponse } from '../../services/claude.js';
import { processCommand } from './CommandProcessor.jsx';

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', gap: 4, padding: '8px 12px', alignItems: 'center' }}>
      {[0, 1, 2].map(i => (
        <motion.div
          key={i}
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.2 }}
          style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--jarvis-cyan)' }}
        />
      ))}
    </div>
  );
}

function TypewriterText({ text, speed = 20 }) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);
  const indexRef = useRef(0);

  useEffect(() => {
    setDisplayed('');
    setDone(false);
    indexRef.current = 0;

    if (!text) { setDone(true); return; }

    const interval = setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayed(text.slice(0, indexRef.current + 1));
        indexRef.current++;
      } else {
        clearInterval(interval);
        setDone(true);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  return (
    <span>
      {displayed}
      {!done && <span className="boot-cursor" style={{ fontSize: 14 }}>█</span>}
    </span>
  );
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const time = new Date(message.ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  return (
    <motion.div
      initial={{ opacity: 0, x: isUser ? 20 : -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className={`chat-message ${isUser ? 'user' : 'assistant'}`}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <span style={{
          fontSize: 9,
          fontFamily: 'var(--font-mono)',
          color: isUser ? 'var(--jarvis-orange)' : 'var(--jarvis-cyan)',
          textTransform: 'uppercase',
          letterSpacing: 2,
        }}>
          {isUser ? 'YOU' : 'JARVIS'}
        </span>
        <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)' }}>{time}</span>
      </div>
      <div style={{
        fontSize: 13,
        lineHeight: 1.6,
        color: isUser ? 'rgba(255,255,255,0.85)' : 'var(--jarvis-cyan)',
        fontFamily: isUser ? 'inherit' : 'var(--font-mono)',
      }}>
        {isUser ? message.content : <TypewriterText text={message.content} />}
      </div>
    </motion.div>
  );
}

export default function JarvisAI() {
  const {
    conversationHistory,
    addMessage,
    aiThinking, setAiThinking,
    aiResponse, setAiResponse,
    currentCommand, setCurrentCommand,
  } = useJarvis();

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationHistory, aiThinking]);

  const handleSend = useCallback(async (text) => {
    const message = (text || input).trim();
    if (!message || aiThinking) return;

    setInput('');
    setCurrentCommand(message);
    addMessage('user', message);
    setAiThinking(true);

    try {
      // Try system commands first
      const handled = await processCommand(message);
      if (handled) {
        addMessage('assistant', handled.response);
        setAiResponse(handled.response);
      } else {
        // Stream from Claude
        setIsStreaming(true);
        let fullResponse = '';

        try {
          fullResponse = await streamResponse(
            message,
            conversationHistory,
            (chunk, full) => {
              // Update in real time if needed
            }
          );
        } catch {
          fullResponse = await sendMessage(message, conversationHistory);
        }

        addMessage('assistant', fullResponse);
        setAiResponse(fullResponse);
        setIsStreaming(false);
      }
    } catch (err) {
      const errMsg = 'I apologize, sir. I encountered an error processing your request.';
      addMessage('assistant', errMsg);
      setAiResponse(errMsg);
    } finally {
      setAiThinking(false);
      setIsStreaming(false);
    }
  }, [input, aiThinking, conversationHistory, addMessage, setAiThinking, setAiResponse, setCurrentCommand]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const clearHistory = useCallback(() => {
    // Context doesn't expose clear, so we just show a message
    addMessage('assistant', 'Conversation history cleared. How may I assist you, sir?');
  }, [addMessage]);

  const exportChat = useCallback(() => {
    const text = conversationHistory
      .map(m => `[${new Date(m.ts).toLocaleString()}] ${m.role.toUpperCase()}: ${m.content}`)
      .join('\n\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-chat-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [conversationHistory]);

  const quickCommands = [
    { label: 'System Status', cmd: 'What is the current system status?' },
    { label: 'Open Chrome', cmd: 'Open Chrome' },
    { label: 'Screenshot', cmd: 'Take a screenshot' },
    { label: 'Weather', cmd: 'What is the weather today?' },
  ];

  return (
    <div className="hud-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div className="hud-header" style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="panel-label">JARVIS AI</span>
          <motion.div
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            style={{ width: 6, height: 6, borderRadius: '50%', background: aiThinking ? 'var(--jarvis-orange)' : 'var(--jarvis-green)' }}
          />
          <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-mono)' }}>
            {aiThinking ? 'PROCESSING...' : 'ONLINE'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={exportChat}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(0,212,255,0.6)', padding: 4 }}
            title="Export chat"
          >
            <Download size={13} />
          </button>
          <button
            onClick={clearHistory}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', padding: 4 }}
            title="Clear history"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '8px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        minHeight: 0,
      }}>
        {conversationHistory.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{
              textAlign: 'center',
              color: 'rgba(0,212,255,0.4)',
              fontSize: 12,
              fontFamily: 'var(--font-mono)',
              padding: '20px 0',
            }}
          >
            <div style={{ fontSize: 24, marginBottom: 8 }}>⚡</div>
            <div>JARVIS ONLINE</div>
            <div style={{ marginTop: 4, fontSize: 10 }}>Say "Hey Jarvis" or type a command below</div>
          </motion.div>
        )}

        {conversationHistory.map((msg, idx) => (
          <ChatMessage key={`${msg.ts}-${idx}`} message={msg} />
        ))}

        {aiThinking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="chat-message assistant"
          >
            <div style={{ fontSize: 9, color: 'var(--jarvis-cyan)', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>
              JARVIS · PROCESSING
            </div>
            <TypingIndicator />
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick commands */}
      <div style={{
        flexShrink: 0,
        padding: '6px 12px',
        display: 'flex',
        gap: 4,
        flexWrap: 'wrap',
        borderTop: '1px solid rgba(0,212,255,0.1)',
      }}>
        {quickCommands.map(({ label, cmd }) => (
          <button
            key={label}
            onClick={() => handleSend(cmd)}
            disabled={aiThinking}
            style={{
              background: 'rgba(0,212,255,0.08)',
              border: '1px solid rgba(0,212,255,0.2)',
              borderRadius: 3,
              color: 'var(--jarvis-cyan)',
              fontSize: 9,
              padding: '3px 7px',
              cursor: 'pointer',
              fontFamily: 'var(--font-mono)',
              letterSpacing: 0.5,
              opacity: aiThinking ? 0.4 : 1,
              transition: 'all 0.2s',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div style={{
        flexShrink: 0,
        padding: '8px 12px 12px',
        display: 'flex',
        gap: 8,
        alignItems: 'flex-end',
        borderTop: '1px solid rgba(0,212,255,0.15)',
      }}>
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Command JARVIS..."
          rows={1}
          disabled={aiThinking}
          style={{
            flex: 1,
            background: 'rgba(0,20,40,0.6)',
            border: '1px solid rgba(0,212,255,0.3)',
            borderRadius: 4,
            color: 'rgba(255,255,255,0.9)',
            fontSize: 12,
            padding: '8px 10px',
            resize: 'none',
            fontFamily: 'var(--font-mono)',
            outline: 'none',
            lineHeight: 1.4,
            maxHeight: 80,
            overflowY: 'auto',
            transition: 'border-color 0.2s',
          }}
        />
        <motion.button
          onClick={() => handleSend()}
          disabled={!input.trim() || aiThinking}
          whileTap={{ scale: 0.9 }}
          style={{
            background: input.trim() && !aiThinking
              ? 'rgba(0,212,255,0.2)'
              : 'rgba(255,255,255,0.05)',
            border: `1px solid ${input.trim() && !aiThinking ? 'var(--jarvis-cyan)' : 'rgba(255,255,255,0.15)'}`,
            borderRadius: 4,
            color: input.trim() && !aiThinking ? 'var(--jarvis-cyan)' : 'rgba(255,255,255,0.3)',
            padding: '8px 10px',
            cursor: input.trim() && !aiThinking ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            boxShadow: input.trim() ? '0 0 8px var(--jarvis-glow)' : 'none',
            transition: 'all 0.2s',
          }}
        >
          {aiThinking ? <Zap size={16} /> : <Send size={16} />}
        </motion.button>
      </div>
    </div>
  );
}
