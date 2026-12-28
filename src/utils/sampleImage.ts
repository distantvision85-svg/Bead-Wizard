/**
 * 100% offline procedural sample image (SVG data URI) replacing external Unsplash URLs.
 * Depicts a vibrant geometric aurora-prism motif ideal for testing image-to-bead quantization.
 */
const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="35%" stop-color="#0d9488"/>
      <stop offset="70%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#be123c"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="50%" r="45%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="55%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#be123c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="400" fill="url(#bg)"/>
  <circle cx="300" cy="200" r="150" fill="url(#sun)"/>
  <polygon points="300,35 455,200 300,365 145,200" fill="none" stroke="#f8fafc" stroke-width="18"/>
  <polygon points="300,90 400,200 300,310 200,200" fill="#134e4a" stroke="#fde047" stroke-width="12"/>
  <polygon points="300,140 355,200 300,260 245,200" fill="#ef4444"/>
  <circle cx="300" cy="200" r="24" fill="#fef9c3"/>
  <path d="M0,60 L120,200 L0,340 Z" fill="#1e3a8a" opacity="0.85"/>
  <path d="M600,60 L480,200 L600,340 Z" fill="#1e3a8a" opacity="0.85"/>
</svg>`;

export const OFFLINE_SAMPLE_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_SVG)}`;
