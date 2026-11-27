"""Cluster 05 - Multimedia Compression.

Demonstrates lossless and lossy compression on an image:
  - Lossless: Run-Length Encoding (RLE) on the grayscale image.
  - Lossy:    8x8 block DCT with uniform quantization (JPEG-style).

Reports original / compressed sizes, compression ratio, and PSNR for the
lossy path. Saves the reconstructed image next to this script.

Run:
    python cluster05-Compression/Compression.py
"""
import os
import sys
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "dataSet", "flower.jpg")
OUT_DIR = HERE


# ---------------------------------------------------------------------------
# Lossless: Run-Length Encoding
# ---------------------------------------------------------------------------
def rle_encode(flat):
    """Run-length encode a 1D uint8 array. Returns list of (value, count)."""
    if len(flat) == 0:
        return []
    runs = []
    prev = int(flat[0])
    count = 1
    for v in flat[1:]:
        v = int(v)
        if v == prev:
            count += 1
        else:
            runs.append((prev, count))
            prev = v
            count = 1
    runs.append((prev, count))
    return runs


def rle_decode(runs, n):
    out = np.empty(n, dtype=np.uint8)
    i = 0
    for val, cnt in runs:
        out[i:i + cnt] = val
        i += cnt
    return out


def rle_size_bytes(runs):
    # 1 byte per value + 2 bytes per run-length (runs capped at 65535).
    total = 0
    for _, cnt in runs:
        while cnt > 65535:
            total += 1 + 2
            cnt -= 65535
        total += 1 + 2
    return total


# ---------------------------------------------------------------------------
# Lossy: 8x8 DCT + uniform quantization
# ---------------------------------------------------------------------------
def dct_quantize(gray, q=20):
    """Apply 8x8 DCT + uniform quantization. Returns (quantized coeffs, reconstructed)."""
    h, w = gray.shape
    ph = (8 - h % 8) % 8
    pw = (8 - w % 8) % 8
    padded = np.pad(gray, ((0, ph), (0, pw)), mode="edge")
    h2, w2 = padded.shape
    quant = np.zeros_like(padded, dtype=np.int16)
    for y in range(0, h2, 8):
        for x in range(0, w2, 8):
            block = padded[y:y + 8, x:x + 8].astype(np.float32) - 128
            dct = cv2.dct(block)
            quant[y:y + 8, x:x + 8] = np.round(dct / q).astype(np.int16)
    # reconstruct
    rec = np.zeros_like(padded, dtype=np.float32)
    for y in range(0, h2, 8):
        for x in range(0, w2, 8):
            qblock = quant[y:y + 8, x:x + 8].astype(np.float32) * q
            rec[y:y + 8, x:x + 8] = cv2.idct(qblock) + 128
    rec = np.clip(rec, 0, 255).astype(np.uint8)[:h, :w]
    return quant[:h, :w], rec


def psnr(orig, rec):
    mse = np.mean((orig.astype(np.float64) - rec.astype(np.float64)) ** 2)
    if mse == 0:
        return float("inf")
    return 10 * np.log10((255.0 ** 2) / mse)


def main():
    if not os.path.exists(SRC):
        print(f"Source image not found: {SRC}")
        sys.exit(1)
    img = cv2.imread(SRC, cv2.IMREAD_GRAYSCALE)
    if img is None:
        print(f"Could not read image: {SRC}")
        sys.exit(1)
    h, w = img.shape
    orig_bytes = h * w

    print("=" * 55)
    print("MULTIMEDIA COMPRESSION  -  Cluster 05")
    print("=" * 55)
    print(f"Image:      {os.path.relpath(SRC, HERE)}")
    print(f"Dimensions: {w}x{h}  =  {orig_bytes:,} bytes (8-bit grayscale)")
    print()

    # ---- Lossless ----
    runs = rle_encode(img.flatten())
    rle_bytes = rle_size_bytes(runs)
    decoded = rle_decode(runs, orig_bytes)
    lossless_ok = np.array_equal(decoded, img.flatten())
    ratio_rle = orig_bytes / rle_bytes if rle_bytes else float("inf")
    print("--- Lossless: Run-Length Encoding (RLE) ---")
    print(f"  Original:      {orig_bytes:,} bytes")
    print(f"  RLE encoded:   {rle_bytes:,} bytes")
    print(f"  Ratio:         {ratio_rle:.2f} : 1")
    print(f"  Reversible:    {lossless_ok}")
    print()

    # ---- Lossy ----
    q = 20
    quant, rec = dct_quantize(img, q=q)
    coeffs = quant.flatten().astype(np.int16)
    raw_coeff_bytes = coeffs.nbytes  # int16 upper bound (no entropy coding)
    nonzero = int(np.count_nonzero(coeffs))
    total = coeffs.size
    ratio_dct = orig_bytes / raw_coeff_bytes if raw_coeff_bytes else float("inf")
    p = psnr(img, rec)
    print("--- Lossy: 8x8 DCT + Uniform Quantization (JPEG-style) ---")
    print(f"  Quantization step: {q}")
    print(f"  Original:         {orig_bytes:,} bytes")
    print(f"  Coeffs (int16):   {raw_coeff_bytes:,} bytes  (raw upper bound)")
    print(f"  Non-zero coeffs:  {nonzero:,} / {total:,}  ({100 * nonzero / total:.1f}%)")
    print(f"  Ratio (raw):      {ratio_dct:.2f} : 1   (entropy coding would improve this)")
    print(f"  PSNR:             {p:.2f} dB")
    print()

    out_path = os.path.join(OUT_DIR, "reconstructed_dct.png")
    cv2.imwrite(out_path, rec)
    print(f"Saved reconstructed image -> {os.path.relpath(out_path, HERE)}")
    print("=" * 55)
    print("DONE")
    print("=" * 55)


if __name__ == "__main__":
    main()
