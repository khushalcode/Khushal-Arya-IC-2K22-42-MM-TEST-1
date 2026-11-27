"""Cluster 08 - Advanced Multimedia AI.

Demonstrates AI / ML applied to multimedia with classic computer-vision
techniques (no deep-learning framework required):
  1. Dominant-color extraction via k-means clustering (unsupervised ML) on
     the image pixels.
  2. Face detection via the OpenCV Haar cascade (Viola-Jones, supervised).
  3. Structural object count via Canny edges + contour analysis.

Saves an annotated output image (faces boxed + dominant-color palette strip)
next to this script.

Run:
    python Cluster08-Advance-Multimedia-AI/adv.py
"""
import os
import sys
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "dataSet", "flower.jpg")


# ---------------------------------------------------------------------------
# k-means dominant colors (unsupervised)
# ---------------------------------------------------------------------------
def kmeans_colors(img, k=5):
    """Return (centers_sorted, counts_sorted) by descending frequency."""
    data = img.reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(data, k, None, criteria, 3,
                                    cv2.KMEANS_PP_CENTERS)
    centers = np.uint8(centers)
    counts = np.bincount(labels.flatten())
    order = np.argsort(-counts)
    return centers[order], counts[order]


# ---------------------------------------------------------------------------
# Haar cascade face detection (supervised)
# ---------------------------------------------------------------------------
def detect_faces(gray):
    cascade_path = os.path.join(cv2.data.haarcascades,
                                "haarcascade_frontalface_default.xml")
    if not os.path.exists(cascade_path):
        return None
    clf = cv2.CascadeClassifier(cascade_path)
    return clf.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5,
                                minSize=(30, 30))


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------
def draw_palette_strip(img, centers):
    h, w = img.shape[:2]
    strip_h = 30
    strip = np.zeros((strip_h, w, 3), np.uint8)
    seg = max(1, w // len(centers))
    for i, c in enumerate(centers):
        cv2.rectangle(strip, (i * seg, 0), ((i + 1) * seg, strip_h),
                      (int(c[0]), int(c[1]), int(c[2])), -1)
    return np.vstack([img, strip])


def main():
    if not os.path.exists(SRC):
        print(f"Source image not found: {SRC}")
        sys.exit(1)
    img = cv2.imread(SRC)
    if img is None:
        print(f"Could not read image: {SRC}")
        sys.exit(1)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = img.shape[:2]

    print("=" * 55)
    print("ADVANCED MULTIMEDIA AI  -  Cluster 08")
    print("=" * 55)
    print(f"Image: {os.path.relpath(SRC, HERE)}   ({w}x{h})")
    print()

    # 1) k-means dominant colors
    centers, counts = kmeans_colors(img, k=5)
    total = int(counts.sum())
    print("--- k-means dominant colors  (unsupervised ML) ---")
    for i, (c, n) in enumerate(zip(centers, counts)):
        b, g, r = int(c[0]), int(c[1]), int(c[2])
        print(f"  #{i + 1}  RGB({r:3}, {g:3}, {b:3})   "
              f"{100 * n / total:5.1f}%   ({n:,} px)")
    print()

    # 2) face detection
    print("--- Haar cascade face detection  (supervised ML) ---")
    faces = detect_faces(gray)
    if faces is None:
        print("  (Haar cascade XML not bundled with this OpenCV build; skipping.)")
        faces = []
    else:
        print(f"  Detected {len(faces)} face(s).")
        for (x, y, fw, fh) in faces:
            cv2.rectangle(img, (x, y), (x + fw, y + fh), (0, 200, 255), 2)
    print()

    # 3) contour-based object count
    print("--- Canny edges + contour analysis  (structural) ---")
    edges = cv2.Canny(gray, 100, 200)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL,
                                   cv2.CHAIN_APPROX_SIMPLE)
    big = [c for c in contours if cv2.contourArea(c) > 50]
    print(f"  {len(contours)} contours total, {len(big)} above 50px area.")
    print()

    out = draw_palette_strip(img, centers)
    out_path = os.path.join(HERE, "adv_output.png")
    cv2.imwrite(out_path, out)
    print(f"Saved annotated output -> {os.path.relpath(out_path, HERE)}")
    print("=" * 55)
    print("DONE")
    print("=" * 55)


if __name__ == "__main__":
    main()
