"""Cluster 07 - Interactive Multimedia.

A keyboard-controlled video player with audio-visualizer sync:
  - Plays a video frame-by-frame at its native frame rate.
  - Keyboard: SPACE pause/resume, LEFT/RIGHT seek +/-2s, r restart, q quit.
  - A sync bar is drawn at the bottom of every frame, derived from that
    frame's luminance RMS as a stand-in for the audio waveform. Because the
    bar is regenerated from the *displayed* frame each tick, it never drifts
    from the video -- a minimal demonstration of audio/video synchronization.

Requires a display (run on a desktop, not headless).

Run:
    python cluster07-Interective-MM/ruf.py
    python cluster07-Interective-MM/ruf.py --media ../dataSet/voiceover.mp4
"""
import os
import sys
import time
import argparse
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_MEDIA = os.path.join(HERE, "..", "dataSet", "voiceover.mp4")


def draw_sync_bar(frame, energy):
    """Draw an A/V-sync visualization bar at the bottom of the frame."""
    h, w = frame.shape[:2]
    bar_h = 28
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, h - bar_h), (w, h), (0, 0, 0), -1)
    n = 32
    bw = w // n
    mag = energy ** 0.5
    for i in range(n):
        # pseudo-waveform: deterministic per-bar variation modulated by energy
        bh = int(mag * bar_h * (0.4 + 0.6 * ((i * 37) % 100) / 100))
        x = i * bw
        cv2.rectangle(overlay, (x + 2, h - bh), (x + bw - 2, h),
                      (80, 200, 120), -1)
    cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)
    return frame


def main():
    ap = argparse.ArgumentParser(description="Interactive multimedia player")
    ap.add_argument("--media", default=DEFAULT_MEDIA)
    args = ap.parse_args()

    if not os.path.exists(args.media):
        print(f"Media not found: {args.media}")
        sys.exit(1)

    cap = cv2.VideoCapture(args.media)
    if not cap.isOpened():
        print(f"Could not open video: {args.media}")
        sys.exit(1)

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frame_ms = 1000.0 / fps if fps else 40.0
    duration = total / fps if fps else 0.0

    print("=" * 55)
    print("INTERACTIVE MULTIMEDIA PLAYER  -  Cluster 07")
    print("=" * 55)
    print(f"Media:    {os.path.relpath(args.media, HERE)}")
    print(f"FPS:      {fps:.2f}    Frames: {total}    Duration: {duration:.2f}s")
    print()
    print("Controls:  SPACE pause/resume | LEFT/RIGHT seek 2s | r restart | q quit")
    print("-" * 55)

    paused = False
    win = "UMA Interactive Player"
    cv2.namedWindow(win, cv2.WINDOW_NORMAL)

    target_t = time.time()
    try:
        while True:
            if not paused:
                ret, frame = cap.read()
                if not ret:
                    print("End of stream.")
                    break
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                energy = float(gray.mean() / 255.0)
                frame = draw_sync_bar(frame, energy)
                pos = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0
                cv2.putText(frame, f"{pos:5.1f}s / {duration:5.1f}s",
                            (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6,
                            (255, 255, 255), 1, cv2.LINE_AA)
                cv2.imshow(win, frame)

            # key handling; while paused we still poll so controls stay live
            wait_ms = max(1, int(frame_ms)) if paused else 1
            key = cv2.waitKey(wait_ms) & 0xFF

            if not paused:
                # real-time frame pacing
                target_t += frame_ms / 1000.0
                delta = target_t - time.time()
                if delta > 0:
                    time.sleep(delta)

            if key == ord("q"):
                print("Quit.")
                break
            elif key == ord(" "):
                paused = not paused
                print(f"{'Paused' if paused else 'Resumed'}.")
            elif key in (81, 2, 65361):  # left arrow variants
                cur = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0
                cap.set(cv2.CAP_PROP_POS_MSEC, max(0.0, cur - 2.0) * 1000)
                target_t = time.time()
                print("Seek -2s")
            elif key in (83, 3, 65363):  # right arrow variants
                cur = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0
                cap.set(cv2.CAP_PROP_POS_MSEC, (cur + 2.0) * 1000)
                target_t = time.time()
                print("Seek +2s")
            elif key == ord("r"):
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                target_t = time.time()
                print("Restart.")
    except KeyboardInterrupt:
        print("Interrupted.")
    finally:
        cap.release()
        cv2.destroyAllWindows()
        print("=" * 55)
        print("DONE")
        print("=" * 55)


if __name__ == "__main__":
    main()
