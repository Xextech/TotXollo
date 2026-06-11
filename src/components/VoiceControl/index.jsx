import React, { useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';
import { useVoice } from '../../hooks/useVoice.js';
import { sendMessage } from '../../services/claude.js';
import { processCommand } from '../JarvisAI/CommandProcessor.jsx';

export default function VoiceControl() {
  const {
    voiceActive, setVoiceActive,
    listening, setListening,
    currentCommand, setCurrentCommand,
    aiResponse, setAiResponse,
    aiThinking, setAiThinking,
    conversationHistory, addMessage,
    addAlert,
  } = useJarvis();

  const speakRef = useRef(null);

  const handleWakeWord = useCallback(() => {
    setListening(true);
    addAlert('Wake word detected — listening for command', 'info');
  }, [setListening, addAlert]);

  const handleCommand = useCallback(async (command) => {
    if (!command || command.trim().length < 2) return;

    setCurrentCommand(command);
    setListening(false);
    setAiThinking(true);
    addMessage('user', command);

    try {
      // Try to handle as a system command first
      const handled = await processCommand(command);
      if (handled) {
        const response = handled.response || `Executing: ${command}`;
        setAiResponse(response);
        addMessage('assistant', response);
        speakRef.current?.(response);
      } else {
        // Fall back to Claude AI
        const response = await sendMessage(command, conversationHistory);
        setAiResponse(response);
        addMessage('assistant', response);
        speakRef.current?.(response);
      }
    } catch (err) {
      const errMsg = 'I encountered an error processing that request, sir.';
      setAiResponse(errMsg);
      addMessage('assistant', errMsg);
    } finally {
      setAiThinking(false);
    }
  }, [setCurrentCommand, setListening, setAiThinking, setAiResponse, addMessage, conversationHistory, addAlert]);

  const { isListening, transcript, isSpeaking, error, wakeWordDetected, supported, startListening, stopListening, speak } = useVoice({
    onWakeWord: handleWakeWord,
    onCommand: handleCommand,
  });

  // Store speak ref for use in callbacks
  useEffect(() => {
    speakRef.current = speak;
  }, [speak]);

  // Sync voice active state
  useEffect(() => {
    if (voiceActive && !isListening) {
      startListening();
    } else if (!voiceActive && isListening) {
      stopListening();
    }
  }, [voiceActive, isListening, startListening, stopListening]);

  const toggleVoice = useCallback(() => {
    setVoiceActive(v => !v);
  }, [setVoiceActive]);

  // Waveform bars
  const bars = Array(20).fill(0);

  return (
    <div className="voice-control hud-panel" style={{ padding: '12px 16px' }}>
      <div className="hud-header">
        <span className="panel-label">VOICE INTERFACE</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isSpeaking && (
            <motion.div
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 0.6, repeat: Infinity }}
              style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--jarvis-green)' }}
            >
              <Volume2 size={12} /> SPEAKING
            </motion.div>
          )}
          <div
            className={`status-indicator ${voiceActive ? 'active' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={toggleVoice}
            title={voiceActive ? 'Disable voice' : 'Enable voice'}
          />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Mic button */}
        <motion.button
          className={`mic-btn ${voiceActive ? 'active' : ''} ${isListening ? 'listening' : ''}`}
          onClick={toggleVoice}
          whileTap={{ scale: 0.9 }}
          style={{
            background: voiceActive
              ? wakeWordDetected
                ? 'rgba(0, 255, 136, 0.2)'
                : 'rgba(0, 212, 255, 0.15)'
              : 'rgba(255,255,255,0.05)',
            border: `1px solid ${voiceActive ? 'var(--jarvis-cyan)' : 'rgba(255,255,255,0.2)'}`,
            borderRadius: '50%',
            width: 44,
            height: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: voiceActive ? '0 0 12px var(--jarvis-glow)' : 'none',
            transition: 'all 0.3s',
          }}
        >
          {voiceActive ? (
            <Mic size={18} color={wakeWordDetected ? 'var(--jarvis-green)' : 'var(--jarvis-cyan)'} />
          ) : (
            <MicOff size={18} color="rgba(255,255,255,0.4)" />
          )}
        </motion.button>

        {/* Waveform / status */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <AnimatePresence mode="wait">
            {isListening ? (
              <motion.div
                key="waveform"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="voice-waveform"
                style={{ display: 'flex', alignItems: 'center', gap: 2, height: 28 }}
              >
                {bars.map((_, i) => (
                  <motion.div
                    key={i}
                    className="voice-bar"
                    animate={{
                      height: wakeWordDetected
                        ? [8, Math.random() * 20 + 8, 8]
                        : [3, Math.random() * 10 + 3, 3],
                    }}
                    transition={{
                      duration: 0.4 + Math.random() * 0.4,
                      repeat: Infinity,
                      delay: i * 0.05,
                    }}
                    style={{
                      width: 3,
                      background: wakeWordDetected ? 'var(--jarvis-green)' : 'var(--jarvis-cyan)',
                      borderRadius: 2,
                      minHeight: 3,
                    }}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="status"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}
              >
                {voiceActive ? (
                  <span style={{ color: 'var(--jarvis-cyan)' }}>Say "Hey Jarvis" to activate</span>
                ) : (
                  <span>Voice control disabled</span>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Transcript display */}
          {transcript && (
            <div style={{
              fontSize: 10,
              color: 'rgba(0,212,255,0.7)',
              marginTop: 2,
              fontFamily: 'var(--font-mono)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              "{transcript}"
            </div>
          )}
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div style={{ fontSize: 10, color: 'var(--jarvis-red)', marginTop: 6 }}>
          {error}
        </div>
      )}

      {!supported && (
        <div style={{ fontSize: 10, color: 'var(--jarvis-orange)', marginTop: 6 }}>
          Speech API not supported in this browser.
        </div>
      )}
    </div>
  );
}
