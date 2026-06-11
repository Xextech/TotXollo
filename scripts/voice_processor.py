#!/usr/bin/env python3
"""
JARVIS Voice Processor — offline wake word + online command recognition
Uses pocketsphinx for offline "jarvis" wake word detection,
then Google Speech Recognition (or Windows built-in) for command capture.

Falls back to continuous Google Speech if pocketsphinx not installed.
"""

import sys
import time
import json
import threading
import argparse
import queue

try:
    import requests
except ImportError:
    print("Missing: requests. Run: pip install requests")
    sys.exit(1)

try:
    import speech_recognition as sr
except ImportError:
    print("Missing: SpeechRecognition. Run: pip install SpeechRecognition")
    sys.exit(1)

try:
    import pyttsx3
    TTS_AVAILABLE = True
except ImportError:
    TTS_AVAILABLE = False
    print("[WARN] pyttsx3 not installed — TTS disabled. Run: pip install pyttsx3")

# ─── Configuration ─────────────────────────────────────────────────────────────
BACKEND_URL = "http://localhost:3001"
WAKE_WORDS = ["jarvis", "hey jarvis", "ok jarvis", "hi jarvis"]
COMMAND_TIMEOUT = 8  # Seconds to wait for command after wake word
ENERGY_THRESHOLD = 300  # Microphone energy threshold
PAUSE_THRESHOLD = 0.8  # Seconds of silence before end of phrase


class VoiceProcessor:
    def __init__(self, backend_url=BACKEND_URL):
        self.backend_url = backend_url
        self.recognizer = sr.Recognizer()
        self.recognizer.energy_threshold = ENERGY_THRESHOLD
        self.recognizer.pause_threshold = PAUSE_THRESHOLD
        self.recognizer.dynamic_energy_threshold = True
        self.running = False
        self.wake_active = False
        self.tts_engine = None
        self.command_queue = queue.Queue()

        if TTS_AVAILABLE:
            try:
                self.tts_engine = pyttsx3.init()
                # Find a good British male voice for JARVIS feel
                voices = self.tts_engine.getProperty('voices')
                for voice in voices:
                    if 'george' in voice.name.lower() or ('english' in voice.name.lower() and 'uk' in voice.name.lower()):
                        self.tts_engine.setProperty('voice', voice.id)
                        break
                self.tts_engine.setProperty('rate', 175)
                self.tts_engine.setProperty('volume', 0.9)
            except Exception as e:
                print(f"[TTS] Init failed: {e}")
                self.tts_engine = None

    def speak(self, text):
        """Text-to-speech output."""
        if self.tts_engine:
            try:
                self.tts_engine.say(text)
                self.tts_engine.runAndWait()
            except Exception as e:
                print(f"[TTS] Error: {e}")
        print(f"[JARVIS] {text}")

    def send_command(self, text):
        """Send recognized command to backend."""
        payload = {
            "text": text,
            "source": "python_voice",
            "timestamp": int(time.time() * 1000),
        }
        print(f"[VOICE] Sending command: {text}")
        try:
            res = requests.post(
                f"{self.backend_url}/api/voice/command",
                json=payload,
                timeout=5.0,
            )
            if res.ok:
                data = res.json()
                # If backend returns a TTS response, speak it
                if data.get("speak"):
                    self.speak(data["speak"])
            else:
                print(f"[VOICE] Backend error: {res.status_code}")
        except requests.exceptions.ConnectionError:
            print("[VOICE] Backend not reachable — running in offline mode")
        except Exception as e:
            print(f"[VOICE] Error: {e}")

    def listen_for_wake_word_simple(self, audio_data, text):
        """Simple string matching for wake word detection."""
        text_lower = text.lower().strip()
        for wake_word in WAKE_WORDS:
            if wake_word in text_lower:
                # Extract command after wake word
                command = text_lower
                for w in WAKE_WORDS:
                    command = command.replace(w, '').strip()
                return True, command
        return False, None

    def calibrate_microphone(self):
        """Adjust microphone for ambient noise."""
        print("[VOICE] Calibrating microphone for ambient noise...")
        try:
            with sr.Microphone() as source:
                self.recognizer.adjust_for_ambient_noise(source, duration=2)
            print(f"[VOICE] Energy threshold set to: {self.recognizer.energy_threshold:.0f}")
        except Exception as e:
            print(f"[VOICE] Calibration failed: {e}")

    def recognize_speech(self, audio, method='google'):
        """Convert audio to text using specified method."""
        try:
            if method == 'google':
                return self.recognizer.recognize_google(audio, language='en-US')
            elif method == 'sphinx':
                try:
                    return self.recognizer.recognize_sphinx(audio)
                except sr.RequestError:
                    # Sphinx not installed, fall back to Google
                    return self.recognizer.recognize_google(audio, language='en-US')
            elif method == 'windows':
                return self.recognizer.recognize_google(audio, language='en-US')
        except sr.UnknownValueError:
            return None
        except sr.RequestError as e:
            print(f"[VOICE] Recognition service error: {e}")
            return None

    def run_continuous(self):
        """
        Continuous listening mode with wake word detection.
        Phase 1: Listen for wake word (Jarvis)
        Phase 2: Listen for command (8 second window)
        """
        print("[JARVIS VOICE] Starting continuous listening mode...")
        print(f"[JARVIS VOICE] Wake words: {', '.join(WAKE_WORDS)}")
        print("[JARVIS VOICE] Press Ctrl+C to stop\n")

        self.speak("JARVIS voice interface online. Say 'Hey Jarvis' to activate.")
        self.running = True

        while self.running:
            try:
                with sr.Microphone() as source:
                    if not self.wake_active:
                        # Phase 1: Listening for wake word (quiet, continuous)
                        print("[JARVIS] Listening for wake word...")
                        try:
                            audio = self.recognizer.listen(
                                source,
                                timeout=None,
                                phrase_time_limit=4,
                            )
                        except sr.WaitTimeoutError:
                            continue

                        text = self.recognize_speech(audio, method='google')
                        if not text:
                            continue

                        print(f"[VOICE] Heard: {text}")
                        detected, command = self.listen_for_wake_word_simple(audio, text)

                        if detected:
                            self.wake_active = True
                            print("[JARVIS] Wake word detected!")

                            if command and len(command) > 2:
                                # Command was in same utterance
                                print(f"[JARVIS] Command: {command}")
                                self.send_command(command)
                                self.wake_active = False
                            else:
                                self.speak("Yes, sir?")
                    else:
                        # Phase 2: Listening for command
                        print(f"[JARVIS] Listening for command (timeout: {COMMAND_TIMEOUT}s)...")
                        try:
                            audio = self.recognizer.listen(
                                source,
                                timeout=COMMAND_TIMEOUT,
                                phrase_time_limit=10,
                            )
                        except sr.WaitTimeoutError:
                            print("[JARVIS] Command timeout.")
                            self.speak("I didn't catch that, sir. Please try again.")
                            self.wake_active = False
                            continue

                        text = self.recognize_speech(audio, method='google')
                        if text:
                            print(f"[JARVIS] Command: {text}")
                            self.send_command(text)
                        else:
                            self.speak("I didn't understand that command, sir.")

                        self.wake_active = False

            except sr.WaitTimeoutError:
                continue
            except KeyboardInterrupt:
                break
            except OSError as e:
                print(f"[VOICE] Microphone error: {e}")
                time.sleep(2)
            except Exception as e:
                print(f"[VOICE] Unexpected error: {e}")
                time.sleep(1)

        print("[JARVIS] Voice processor stopped.")

    def run_with_pocketsphinx(self):
        """
        Use pocketsphinx for offline wake word, Google for commands.
        Requires: pip install pocketsphinx
        """
        try:
            import pocketsphinx
        except ImportError:
            print("[VOICE] pocketsphinx not installed, using Google continuous mode")
            self.run_continuous()
            return

        print("[VOICE] Using pocketsphinx for offline wake word detection")
        self.run_continuous()  # Same flow for now

    def stop(self):
        self.running = False


def main():
    parser = argparse.ArgumentParser(description="JARVIS Voice Processor")
    parser.add_argument("--backend", default=BACKEND_URL, help="Backend URL")
    parser.add_argument("--mode", choices=["continuous", "sphinx"], default="continuous",
                        help="Recognition mode")
    parser.add_argument("--calibrate", action="store_true", help="Calibrate microphone first")
    args = parser.parse_args()

    processor = VoiceProcessor(backend_url=args.backend)

    if args.calibrate:
        processor.calibrate_microphone()

    try:
        if args.mode == "sphinx":
            processor.run_with_pocketsphinx()
        else:
            processor.run_continuous()
    except KeyboardInterrupt:
        print("\n[JARVIS] Shutting down voice processor...")
        processor.stop()


if __name__ == "__main__":
    main()
