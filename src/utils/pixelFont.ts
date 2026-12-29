import { EMPTY_BEAD_COLOR } from './colorContrast';
/**
 * Compact 5x5 bitmap pixel font for stamping lettering, names, initials, and dates
 * directly onto beadwork grids (chokers, rings, bracelets, lighter cases).
 */
export const PIXEL_FONT_5X5: Record<string, string[]> = {
  A: ['01110', '10001', '11111', '10001', '10001'],
  B: ['11110', '10001', '11110', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '11110', '10000', '11111'],
  F: ['11111', '10000', '11110', '10000', '10000'],
  G: ['01111', '10000', '10111', '10001', '01111'],
  H: ['10001', '10001', '11111', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '11100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001'],
  O: ['01110', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '11110', '10000', '10000'],
  Q: ['01110', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '11110', '10010', '10001'],
  S: ['01111', '10000', '01110', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  X: ['10001', '01010', '00100', '01010', '10001'],
  Y: ['10001', '01010', '00100', '00100', '00100'],
  Z: ['11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10011', '10101', '11001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00110', '01000', '11111'],
  '3': ['11110', '00001', '01110', '00001', '11110'],
  '4': ['10010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '11110'],
  '6': ['01110', '10000', '11110', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '00100'],
  '8': ['01110', '10001', '01110', '10001', '01110'],
  '9': ['01110', '10001', '01111', '00001', '01110'],
  '-': ['00000', '00000', '11111', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00000', '00100'],
  '♥': ['01010', '11111', '11111', '01110', '00100'],
  ' ': ['000', '000', '000', '000', '000'],
};

/** Stamp uppercase text centered onto a bead grid */
export function stampTextOntoGrid(
  grid: string[],
  cols: number,
  rows: number,
  text: string,
  color: string
): string[] {
  const clean = text.toUpperCase().trim();
  if (!clean) return grid;

  const glyphs = clean.split('').map((ch) => PIXEL_FONT_5X5[ch] || PIXEL_FONT_5X5[' ']);
  const totalWidth = glyphs.reduce((sum, g) => sum + g[0].length + 1, -1);
  const startC = Math.max(0, Math.floor((cols - totalWidth) / 2));
  const startR = Math.max(0, Math.floor((rows - 5) / 2));

  const next = [...grid];
  let cursorC = startC;
  for (const glyph of glyphs) {
    for (let gr = 0; gr < glyph.length; gr++) {
      for (let gc = 0; gc < glyph[gr].length; gc++) {
        if (glyph[gr][gc] === '1') {
          const r = startR + gr;
          const c = cursorC + gc;
          if (r >= 0 && r < rows && c >= 0 && c < cols) {
            next[r * cols + c] = color;
          }
        }
      }
    }
    cursorC += glyph[0].length + 1;
  }
  return next;
}

/** Wrap-around shift grid by (dc, dr) — essential for centering wrapped cylinder/lighter seams */
export function shiftGridWrap(grid: string[], cols: number, rows: number, dc: number, dr: number): string[] {
  const next = new Array<string>(cols * rows).fill(EMPTY_BEAD_COLOR);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nr = (((r + dr) % rows) + rows) % rows;
      const nc = (((c + dc) % cols) + cols) % cols;
      next[nr * cols + nc] = grid[r * cols + c];
    }
  }
  return next;
}
