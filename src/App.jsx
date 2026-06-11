import React, { useState, useEffect } from 'react';
import { JarvisProvider } from './context/JarvisContext.jsx';
import Dashboard from './components/Dashboard/index.jsx';
import { motion, AnimatePresence } from 'framer-motion';

const BOOT_LINES = [
  'INITIALIZING JARVIS v4.0.0 ...',
  'LOADING NEURAL NETWORK MODULES ...',
  'CONNECTING TO ANTHROPIC CLAUDE ...',
  'CALIBRATING VOICE RECOGNITION ...',
  'SCANNING SYSTEM HARDWARE ...',
  'ESTABLISHING SECURE CHANNELS ...',
  'LOADING HUD INTERFACE ...',
  'STARK INDUSTRIES — ALL SYSTEMS NOMINAL',
  'GOOD MORNING. JARVIS ONLINE.',
];

function BootScreen({ onComplete }) {
  const [lines, setLines] = useState([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      if (i < BOOT_LINES.length) {
        setLines((prev) => [...prev, BOOT_LINES[i]]);
        i++;
      } else {
        clearInterval(interval);
        setTimeout(() => { setDone(true); setTimeout(onComplete, 800); }, 600);
      }
    }, 300);
    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <motion.div
      className="boot-screen"
      animate={done ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.8 }}
    >
      <div className="boot-arc">
        <div className="boot-arc-ring ring1" />
        <div className="boot-arc-ring ring2" />
        <div className="boot-arc-ring ring3" />
        <div className="boot-core" />
      </div>
      <div className="boot-log">
        {lines.map((line, idx) => (
          <motion.div
            key={idx}
            className="boot-line"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
          >
            <span className="boot-prompt">&gt;&gt;</span> {line}
          </motion.div>
        ))}
        <span className="boot-cursor">_</span>
      </div>
    </motion.div>
  );
}

export default function App() {
  const [booted, setBooted] = useState(false);

  return (
    <JarvisProvider>
      <div className="app-root">
        <AnimatePresence>
          {!booted && (
            <motion.div
              key="boot"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              style={{ position: 'fixed', inset: 0, zIndex: 9999 }}
            >
              <BootScreen onComplete={() => setBooted(true)} />
            </motion.div>
          )}
        </AnimatePresence>
        {booted && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            style={{ width: '100%', height: '100%' }}
          >
            <Dashboard />
          </motion.div>
        )}
      </div>
    </JarvisProvider>
  );
}
