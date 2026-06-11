#!/usr/bin/env python3
"""
JARVIS Gesture Control — MediaPipe hand tracking via webcam
Detects hand gestures and sends events to the backend HTTP API.

Gestures:
  Fist            → minimize current window
  Open hand       → maximize window
  Thumbs up       → volume up
  Thumbs down     → volume down
  Two fingers (V) → scroll up
  Index + Middle + Ring (3 fingers) → scroll down
  Swipe left      → previous window / Alt+Left
  Swipe right     → next window / Alt+Right
"""

import sys
import time
import math
import json
import threading
import argparse

try:
    import cv2
    import mediapipe as mp
    import requests
    import numpy as np
except ImportError as e:
    print(f"[JARVIS] Missing dependency: {e}")
    print("Run: pip install mediapipe opencv-python requests numpy")
    sys.exit(1)

# ─── Configuration ─────────────────────────────────────────────────────────────
BACKEND_URL = "http://localhost:3001"
CAMERA_INDEX = 0
SHOW_FEED = True  # Set False for headless
COOLDOWN_SECS = 0.8  # Minimum seconds between gesture events
SWIPE_THRESHOLD = 0.15  # Normalized swipe distance to trigger

# ─── MediaPipe setup ───────────────────────────────────────────────────────────
mp_hands = mp.solutions.hands
mp_drawing = mp.solutions.drawing_utils
mp_drawing_styles = mp.solutions.drawing_styles

# Landmark indices
WRIST = 0
THUMB_TIP = 4
INDEX_TIP = 8
MIDDLE_TIP = 12
RING_TIP = 16
PINKY_TIP = 20
INDEX_MCP = 5
MIDDLE_MCP = 9
RING_MCP = 13
PINKY_MCP = 17


class GestureController:
    def __init__(self, backend_url=BACKEND_URL, show_feed=SHOW_FEED):
        self.backend_url = backend_url
        self.show_feed = show_feed
        self.last_gesture_time = 0
        self.last_gesture = None
        self.running = False
        self.prev_hand_x = None
        self.swipe_frames = 0
        self.swipe_start_x = None

    def send_gesture(self, gesture, data=None):
        """Send gesture event to backend."""
        now = time.time()
        if now - self.last_gesture_time < COOLDOWN_SECS:
            return
        if gesture == self.last_gesture and now - self.last_gesture_time < COOLDOWN_SECS * 2:
            return

        self.last_gesture_time = now
        self.last_gesture = gesture

        payload = {"gesture": gesture, "data": data or {}, "timestamp": int(now * 1000)}
        print(f"[GESTURE] {gesture}", data or "")

        try:
            requests.post(
                f"{self.backend_url}/api/gestures",
                json=payload,
                timeout=1.0,
            )
        except requests.exceptions.ConnectionError:
            print("[GESTURE] Backend not reachable — gesture ignored")
        except Exception as e:
            print(f"[GESTURE] Error sending gesture: {e}")

    def get_finger_states(self, landmarks):
        """
        Returns [thumb, index, middle, ring, pinky] booleans — True if finger is extended.
        """
        tips = [THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP]
        mcps = [2, INDEX_MCP, MIDDLE_MCP, RING_MCP, PINKY_MCP]
        states = []

        for i, (tip, mcp) in enumerate(zip(tips, mcps)):
            tip_y = landmarks[tip].y
            mcp_y = landmarks[mcp].y

            if i == 0:  # Thumb — compare x instead
                tip_x = landmarks[tip].x
                base_x = landmarks[2].x
                wrist_x = landmarks[WRIST].x
                # Determine hand orientation
                if landmarks[INDEX_MCP].x < landmarks[PINKY_MCP].x:  # Right hand
                    states.append(tip_x < base_x)
                else:  # Left hand
                    states.append(tip_x > base_x)
            else:
                states.append(tip_y < mcp_y - 0.02)

        return states

    def classify_gesture(self, landmarks):
        """Classify hand gesture from landmarks."""
        fingers = self.get_finger_states(landmarks)
        thumb, index, middle, ring, pinky = fingers
        extended_count = sum(fingers)

        # Fist — all fingers closed
        if extended_count == 0:
            return "FIST"

        # Open hand — all fingers extended
        if extended_count >= 4:
            return "OPEN_HAND"

        # Thumbs up — only thumb extended, others closed
        if thumb and not index and not middle and not ring and not pinky:
            return "THUMBS_UP"

        # Thumbs down — detect thumb pointing down
        # (simplified: thumb extended but below wrist level)
        if thumb and not index and not middle and not ring and not pinky:
            thumb_tip_y = landmarks[THUMB_TIP].y
            wrist_y = landmarks[WRIST].y
            if thumb_tip_y > wrist_y + 0.05:
                return "THUMBS_DOWN"

        # Peace / V sign — index + middle extended only
        if not thumb and index and middle and not ring and not pinky:
            return "PEACE"

        # Three fingers — index + middle + ring
        if not thumb and index and middle and ring and not pinky:
            return "THREE_FINGERS"

        # Point — only index finger
        if not thumb and index and not middle and not ring and not pinky:
            return "POINT"

        # Pinch — thumb and index close together
        thumb_tip = landmarks[THUMB_TIP]
        index_tip = landmarks[INDEX_TIP]
        dist = math.hypot(thumb_tip.x - index_tip.x, thumb_tip.y - index_tip.y)
        if dist < 0.05 and not middle and not ring:
            return "PINCH"

        return "UNKNOWN"

    def detect_swipe(self, landmarks):
        """Detect swipe gestures based on wrist movement."""
        wrist_x = landmarks[WRIST].x

        if self.swipe_start_x is None:
            self.swipe_start_x = wrist_x
            self.swipe_frames = 0
            return None

        self.swipe_frames += 1
        delta = wrist_x - self.swipe_start_x

        if self.swipe_frames > 5:  # Enough frames to determine direction
            if abs(delta) > SWIPE_THRESHOLD:
                self.swipe_start_x = wrist_x
                self.swipe_frames = 0
                return "SWIPE_LEFT" if delta < 0 else "SWIPE_RIGHT"
            elif self.swipe_frames > 15:
                self.swipe_start_x = wrist_x
                self.swipe_frames = 0

        return None

    def draw_landmarks(self, frame, hand_landmarks):
        """Draw hand landmarks on frame."""
        mp_drawing.draw_landmarks(
            frame,
            hand_landmarks,
            mp_hands.HAND_CONNECTIONS,
            mp_drawing_styles.get_default_hand_landmarks_style(),
            mp_drawing_styles.get_default_hand_connections_style(),
        )

    def draw_hud(self, frame, gesture, fingers):
        """Draw JARVIS-style HUD overlay."""
        h, w = frame.shape[:2]

        # Dark overlay strip at top
        cv2.rectangle(frame, (0, 0), (w, 50), (0, 0, 0), -1)
        cv2.rectangle(frame, (0, 0), (w, 50), (0, 212, 255), 1)

        # Title
        cv2.putText(frame, "JARVIS GESTURE CONTROL", (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 212, 255), 1, cv2.LINE_AA)

        # Gesture display
        if gesture and gesture != "UNKNOWN":
            color = (0, 255, 136) if gesture != "FIST" else (0, 100, 255)
            cv2.putText(frame, f"GESTURE: {gesture}", (10, h - 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2, cv2.LINE_AA)

        # Corner brackets
        bracket_len = 20
        bracket_color = (0, 212, 255)
        # Top-left
        cv2.line(frame, (5, 55), (5 + bracket_len, 55), bracket_color, 2)
        cv2.line(frame, (5, 55), (5, 55 + bracket_len), bracket_color, 2)
        # Top-right
        cv2.line(frame, (w - 5, 55), (w - 5 - bracket_len, 55), bracket_color, 2)
        cv2.line(frame, (w - 5, 55), (w - 5, 55 + bracket_len), bracket_color, 2)
        # Bottom-left
        cv2.line(frame, (5, h - 5), (5 + bracket_len, h - 5), bracket_color, 2)
        cv2.line(frame, (5, h - 5), (5, h - 5 - bracket_len), bracket_color, 2)
        # Bottom-right
        cv2.line(frame, (w - 5, h - 5), (w - 5 - bracket_len, h - 5), bracket_color, 2)
        cv2.line(frame, (w - 5, h - 5), (w - 5, h - 5 - bracket_len), bracket_color, 2)

    def run(self):
        """Main gesture control loop."""
        print("[JARVIS] Starting gesture control...")
        print(f"[JARVIS] Backend: {self.backend_url}")
        print("[JARVIS] Press 'q' to quit, 'h' to toggle feed")

        cap = cv2.VideoCapture(CAMERA_INDEX)
        if not cap.isOpened():
            print(f"[ERROR] Cannot open camera {CAMERA_INDEX}")
            return

        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        cap.set(cv2.CAP_PROP_FPS, 30)

        self.running = True

        with mp_hands.Hands(
            model_complexity=0,  # 0=lite, 1=full
            min_detection_confidence=0.65,
            min_tracking_confidence=0.55,
            max_num_hands=1,
        ) as hands:
            while self.running:
                ret, frame = cap.read()
                if not ret:
                    print("[ERROR] Failed to capture frame")
                    break

                # Flip for mirror view
                frame = cv2.flip(frame, 1)
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                results = hands.process(rgb)
                rgb.flags.writeable = True

                gesture = None
                fingers = []

                if results.multi_hand_landmarks:
                    for hand_landmarks in results.multi_hand_landmarks:
                        lm = hand_landmarks.landmark

                        if self.show_feed:
                            self.draw_landmarks(frame, hand_landmarks)

                        # Classify static gesture
                        gesture = self.classify_gesture(lm)

                        # Check for swipe
                        swipe = self.detect_swipe(lm)
                        if swipe:
                            gesture = swipe

                        fingers = self.get_finger_states(lm)

                        # Map gestures to actions
                        if gesture == "FIST":
                            self.send_gesture("minimize_window")
                        elif gesture == "OPEN_HAND":
                            self.send_gesture("maximize_window")
                        elif gesture == "THUMBS_UP":
                            self.send_gesture("volume_up")
                        elif gesture == "THUMBS_DOWN":
                            self.send_gesture("volume_down")
                        elif gesture == "PEACE":
                            self.send_gesture("scroll_up")
                        elif gesture == "THREE_FINGERS":
                            self.send_gesture("scroll_down")
                        elif gesture == "SWIPE_LEFT":
                            self.send_gesture("prev_window")
                        elif gesture == "SWIPE_RIGHT":
                            self.send_gesture("next_window")
                        elif gesture == "PINCH":
                            self.send_gesture("click")
                else:
                    self.swipe_start_x = None
                    self.swipe_frames = 0

                if self.show_feed:
                    self.draw_hud(frame, gesture, fingers)
                    cv2.imshow("JARVIS Gesture Control", frame)

                    key = cv2.waitKey(1) & 0xFF
                    if key == ord('q'):
                        break
                    elif key == ord('h'):
                        self.show_feed = not self.show_feed

        self.running = False
        cap.release()
        if self.show_feed:
            cv2.destroyAllWindows()
        print("[JARVIS] Gesture control stopped.")

    def stop(self):
        self.running = False


def main():
    parser = argparse.ArgumentParser(description="JARVIS Gesture Control")
    parser.add_argument("--backend", default=BACKEND_URL, help="Backend URL")
    parser.add_argument("--camera", type=int, default=CAMERA_INDEX, help="Camera index")
    parser.add_argument("--headless", action="store_true", help="Run without camera feed window")
    args = parser.parse_args()

    controller = GestureController(
        backend_url=args.backend,
        show_feed=not args.headless,
    )

    try:
        controller.run()
    except KeyboardInterrupt:
        print("\n[JARVIS] Shutting down gesture control...")
        controller.stop()


if __name__ == "__main__":
    main()
