import { useState, useCallback, useRef, useEffect } from 'react';

const WAKE_WORDS = ['jarvis', 'hey jarvis', 'ok jarvis', 'hi jarvis'];

/**
 * Custom hook for voice recognition and speech synthesis
 */
export function useVoice({ onWakeWord, onCommand } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [wakeWordDetected, setWakeWordDetected] = useState(false);
  const [supported, setSupported] = useState(false);

  const recognitionRef = useRef(null);
  const wakeModeRef = useRef(true); // true = listening for wake word, false = listening for command
  const speechSynthRef = useRef(window.speechSynthesis);
  const commandTimeoutRef = useRef(null);

  // Check browser support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(!!SpeechRecognition && !!window.speechSynthesis);
  }, []);

  // Initialize speech recognition
  const initRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech Recognition not supported in this browser.');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onend = () => {
      setIsListening(false);
      // Auto-restart if we were listening
      if (recognitionRef.current && !wakeModeRef.current) {
        // Don't restart if we stopped command listening
      } else if (recognitionRef.current) {
        try {
          recognition.start();
        } catch (e) {
          // Already started
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech') return; // Ignore no-speech errors
      if (event.error === 'aborted') return;
      setError(`Speech recognition error: ${event.error}`);
      setIsListening(false);
    };

    recognition.onresult = (event) => {
      const results = Array.from(event.results);
      const lastResult = results[results.length - 1];

      if (!lastResult) return;

      const transcript = lastResult[0].transcript.toLowerCase().trim();
      const isFinal = lastResult.isFinal;

      setTranscript(lastResult[0].transcript);

      if (wakeModeRef.current) {
        // Looking for wake word
        const hasWakeWord = WAKE_WORDS.some(word => transcript.includes(word));
        if (hasWakeWord && isFinal) {
          setWakeWordDetected(true);
          wakeModeRef.current = false;
          onWakeWord?.();

          // Extract command after wake word if present
          let command = transcript;
          for (const word of WAKE_WORDS) {
            command = command.replace(word, '').trim();
          }

          if (command.length > 2) {
            // Command was in same utterance as wake word
            handleCommand(command);
          } else {
            // Wait for next utterance as command
            commandTimeoutRef.current = setTimeout(() => {
              wakeModeRef.current = true;
              setWakeWordDetected(false);
            }, 8000); // 8 second window to speak command
          }
        }
      } else {
        // Listening for command after wake word
        if (isFinal && lastResult[0].transcript.trim().length > 0) {
          const command = lastResult[0].transcript.trim();
          clearTimeout(commandTimeoutRef.current);
          handleCommand(command);
          wakeModeRef.current = true;
          setWakeWordDetected(false);
        }
      }
    };

    return recognition;
  }, [onWakeWord]);

  const handleCommand = useCallback((command) => {
    setTranscript(command);
    onCommand?.(command);
  }, [onCommand]);

  // Start continuous listening (for wake word)
  const startListening = useCallback(() => {
    if (!supported) {
      setError('Speech recognition not supported');
      return;
    }

    if (recognitionRef.current) {
      stopListening();
    }

    wakeModeRef.current = true;
    const recognition = initRecognition();
    if (!recognition) return;

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {
      setError(`Failed to start recognition: ${e.message}`);
    }
  }, [supported, initRecognition]);

  const stopListening = useCallback(() => {
    clearTimeout(commandTimeoutRef.current);
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setWakeWordDetected(false);
    wakeModeRef.current = true;
  }, []);

  // Text-to-speech
  const speak = useCallback((text, options = {}) => {
    if (!window.speechSynthesis) return Promise.resolve();

    return new Promise((resolve) => {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);

      // Find a good voice (prefer British English for JARVIS feel)
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find(v => v.lang === 'en-GB' && v.name.includes('Male')) ||
        voices.find(v => v.lang === 'en-GB') ||
        voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('george')) ||
        voices.find(v => v.lang.startsWith('en')) ||
        voices[0];

      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.rate = options.rate || 1.0;
      utterance.pitch = options.pitch || 0.9;
      utterance.volume = options.volume || 1.0;
      utterance.lang = options.lang || 'en-GB';

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => { setIsSpeaking(false); resolve(); };
      utterance.onerror = () => { setIsSpeaking(false); resolve(); };

      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const cancelSpeech = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
      cancelSpeech();
    };
  }, [stopListening, cancelSpeech]);

  return {
    isListening,
    transcript,
    isSpeaking,
    error,
    wakeWordDetected,
    supported,
    startListening,
    stopListening,
    speak,
    cancelSpeech,
  };
}
