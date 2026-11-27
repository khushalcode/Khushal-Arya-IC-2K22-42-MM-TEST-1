"use client";

/**
 * Stacked atmospheric background layers — purely decorative.
 * Rendered once at the page root, sits behind all content (z-0).
 *
 * Layers (back to front):
 *   1. Solid #0a0a0c base (body background)
 *   2. Animated gradient mesh — two drifting radial blobs (cyan + violet)
 *   3. Dot-matrix pattern (very low opacity)
 *   4. Scanline sweep — slow top-to-bottom cyan tint
 *   5. Film grain (SVG noise, ~3.5% opacity)
 */
export function BackgroundFX() {
  return (
    <>
      <div className="bg-mesh" aria-hidden />
      <div className="bg-dots" aria-hidden />
      <div className="bg-scanline" aria-hidden />
      <div className="bg-grain" aria-hidden />
    </>
  );
}
