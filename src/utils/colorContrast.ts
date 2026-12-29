export const EMPTY_BEAD_COLOR = 'rgba(255,255,255,0.05)';

/**
 * Returns a WCAG-readable foreground color ('#0f172a' dark slate or '#ffffff' white)
 * for text or symbols rendered on top of a hex bead color.
 */
export function getContrastTextColor(hex: string): '#0f172a' | '#ffffff' {
  if (!hex || !hex.startsWith('#')) return '#ffffff';
  const clean = hex.slice(1);
  let r: number;
  let g: number;
  let b: number;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return '#ffffff';
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma > 150 ? '#0f172a' : '#ffffff';
}

export function isEmptyBead(color: string | undefined | null): boolean {
  return !color || color === EMPTY_BEAD_COLOR;
}

export function countPaintedBeads(gridData: readonly string[]): number {
  let count = 0;
  for (let i = 0; i < gridData.length; i++) {
    if (!isEmptyBead(gridData[i])) count++;
  }
  return count;
}
