import { EMPTY_BEAD_COLOR } from './colorContrast';

function hexToRgbTuple(hex: string): [number, number, number] | null {
  const raw = hex.trim().replace(/^#/, '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

export type ColorVisionMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

// Linear-RGB 3x3 simulation matrices (Machado et al. 2009 / Viénot 1999)
const MATRICES: Record<Exclude<ColorVisionMode, 'none'>, readonly [number, number, number, number, number, number, number, number, number]> = {
  protanopia: [
    0.152286, 1.052583, -0.204868,
    0.114503, 0.786281,  0.099216,
   -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968,
    0.280085, 0.672501,  0.047413,
   -0.011820, 0.042940,  0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779,
   -0.078411,  0.930809,  0.147602,
    0.004733,  0.691367,  0.303900,
  ],
};

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const clamped = Math.max(0, Math.min(1, v));
  const s = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/**
 * Simulates how a bead hex color appears under protanopia, deuteranopia, or tritanopia.
 * Returns the original color unchanged when `mode === 'none'` or for empty/non-hex cells.
 */
export function simulateColorVision(color: string, mode?: ColorVisionMode): string {
  if (!mode || mode === 'none' || !color || color === EMPTY_BEAD_COLOR) {
    return color;
  }
  const rgb = hexToRgbTuple(color);
  if (!rgb) return color;

  const [r, g, b] = rgb;
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const m = MATRICES[mode];

  const sr = linearToSrgb(m[0] * lr + m[1] * lg + m[2] * lb);
  const sg = linearToSrgb(m[3] * lr + m[4] * lg + m[5] * lb);
  const sb = linearToSrgb(m[6] * lr + m[7] * lg + m[8] * lb);
  return rgbToHex(sr, sg, sb);
}

export interface ColorVisionConflict {
  hexA: string;
  hexB: string;
  simulatedDistance: number;
}

/**
 * Flags pairs of distinct palette colors that collapse to visually indistinguishable
 * tones under the selected color-vision deficiency (Euclidean RGB distance < threshold).
 */
export function detectColorVisionConflicts(
  palette: string[],
  mode?: ColorVisionMode,
  threshold = 38
): ColorVisionConflict[] {
  if (!mode || mode === 'none') return [];
  const unique = Array.from(
    new Set(
      palette
        .filter((c) => typeof c === 'string' && c !== EMPTY_BEAD_COLOR && Boolean(hexToRgbTuple(c)))
        .map((c) => c.toLowerCase())
    )
  );

  const simulated = unique.map((hex) => ({
    hex,
    sim: hexToRgbTuple(simulateColorVision(hex, mode)) || [0, 0, 0],
    orig: hexToRgbTuple(hex) || [0, 0, 0],
  }));

  const conflicts: ColorVisionConflict[] = [];
  for (let i = 0; i < simulated.length; i++) {
    for (let j = i + 1; j < simulated.length; j++) {
      const a = simulated[i];
      const b = simulated[j];
      const origDist = Math.hypot(a.orig[0] - b.orig[0], a.orig[1] - b.orig[1], a.orig[2] - b.orig[2]);
      if (origDist < 24) continue; // Already nearly identical in full vision
      const simDist = Math.hypot(a.sim[0] - b.sim[0], a.sim[1] - b.sim[1], a.sim[2] - b.sim[2]);
      if (simDist < threshold) {
        conflicts.push({
          hexA: a.hex,
          hexB: b.hex,
          simulatedDistance: Math.round(simDist),
        });
      }
    }
  }
  return conflicts.sort((x, y) => x.simulatedDistance - y.simulatedDistance).slice(0, 6);
}
