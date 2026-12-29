import { EMPTY_BEAD_COLOR } from './colorContrast';
import type { BeadMaterial, SavedMotif } from '../types';
import type { CatalogBead } from '../data/beadCatalog';
import { matchHexToCatalogBead } from '../data/beadCatalog';
import { isEmptyBead } from './colorContrast';

export type ShapeToolType = 'line' | 'rect' | 'oval' | 'diamond' | 'triangle';

export interface SelectionRect {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export function normalizeSelectionRect(rect: SelectionRect): { minR: number; maxR: number; minC: number; maxC: number } {
  return {
    minR: Math.min(rect.r1, rect.r2),
    maxR: Math.max(rect.r1, rect.r2),
    minC: Math.min(rect.c1, rect.c2),
    maxC: Math.max(rect.c1, rect.c2),
  };
}

/**
 * Pure Bresenham / geometric rasterizer for shape stamping on bead grids.
 */
export function computeShapeCells(
  tool: ShapeToolType,
  startR: number,
  startC: number,
  endR: number,
  endC: number,
  filled: boolean,
  cols: number,
  rows: number
): number[] {
  const indices = new Set<number>();
  const add = (r: number, c: number) => {
    if (r >= 0 && r < rows && c >= 0 && c < cols) {
      indices.add(r * cols + c);
    }
  };

  const plotLine = (r0: number, c0: number, r1: number, c1: number) => {
    let x0 = c0;
    let y0 = r0;
    const x1 = c1;
    const y1 = r1;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      add(y0, x0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  };

  if (tool === 'line') {
    plotLine(startR, startC, endR, endC);
    return Array.from(indices);
  }

  const minR = Math.min(startR, endR);
  const maxR = Math.max(startR, endR);
  const minC = Math.min(startC, endC);
  const maxC = Math.max(startC, endC);

  if (tool === 'rect') {
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (filled || r === minR || r === maxR || c === minC || c === maxC) {
          add(r, c);
        }
      }
    }
    return Array.from(indices);
  }

  const midR = (minR + maxR) / 2;
  const midC = (minC + maxC) / 2;
  const radR = Math.max(0.5, (maxR - minR) / 2);
  const radC = Math.max(0.5, (maxC - minC) / 2);

  if (tool === 'oval') {
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const nr = (r - midR) / radR;
        const nc = (c - midC) / radC;
        const dist = nr * nr + nc * nc;
        if (filled) {
          if (dist <= 1.05) add(r, c);
        } else {
          // Thin ellipse border
          const innerR = Math.max(0.1, radR - 0.9);
          const innerC = Math.max(0.1, radC - 0.9);
          const innerDist = Math.pow((r - midR) / innerR, 2) + Math.pow((c - midC) / innerC, 2);
          if (dist <= 1.08 && (innerDist >= 0.85 || radR <= 1 || radC <= 1)) {
            add(r, c);
          }
        }
      }
    }
    return Array.from(indices);
  }

  if (tool === 'diamond') {
    const topC = Math.round(midC);
    const midRi = Math.round(midR);
    if (!filled) {
      plotLine(minR, topC, midRi, maxC);
      plotLine(midRi, maxC, maxR, topC);
      plotLine(maxR, topC, midRi, minC);
      plotLine(midRi, minC, minR, topC);
    } else {
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const d = Math.abs(r - midR) / radR + Math.abs(c - midC) / radC;
          if (d <= 1.05) add(r, c);
        }
      }
    }
    return Array.from(indices);
  }

  // Triangle (apex at top-center, base at bottom)
  const apexC = Math.round(midC);
  if (!filled) {
    plotLine(minR, apexC, maxR, minC);
    plotLine(minR, apexC, maxR, maxC);
    plotLine(maxR, minC, maxR, maxC);
  } else {
    const height = Math.max(1, maxR - minR);
    for (let r = minR; r <= maxR; r++) {
      const t = (r - minR) / height;
      const halfSpan = t * ((maxC - minC) / 2);
      const cStart = Math.round(midC - halfSpan);
      const cEnd = Math.round(midC + halfSpan);
      for (let c = cStart; c <= cEnd; c++) {
        add(r, c);
      }
    }
  }
  return Array.from(indices);
}

/** Extract a rectangular region of the grid as a standalone motif */
export function extractSelectionMotif(
  grid: string[],
  cols: number,
  rows: number,
  rect: SelectionRect,
  name = 'Selection'
): SavedMotif {
  const { minR, maxR, minC, maxC } = normalizeSelectionRect(rect);
  const clampedMinR = Math.max(0, Math.min(rows - 1, minR));
  const clampedMaxR = Math.max(0, Math.min(rows - 1, maxR));
  const clampedMinC = Math.max(0, Math.min(cols - 1, minC));
  const clampedMaxC = Math.max(0, Math.min(cols - 1, maxC));
  const mCols = clampedMaxC - clampedMinC + 1;
  const mRows = clampedMaxR - clampedMinR + 1;
  const cells: string[] = [];
  for (let r = clampedMinR; r <= clampedMaxR; r++) {
    for (let c = clampedMinC; c <= clampedMaxC; c++) {
      cells.push(grid[r * cols + c] || EMPTY_BEAD_COLOR);
    }
  }
  return {
    id: `motif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    cols: mCols,
    rows: mRows,
    cells,
    createdAt: Date.now(),
  };
}

export function rotateMotif90(motif: SavedMotif): SavedMotif {
  const newCols = motif.rows;
  const newRows = motif.cols;
  const cells = new Array<string>(newCols * newRows).fill(EMPTY_BEAD_COLOR);
  for (let r = 0; r < motif.rows; r++) {
    for (let c = 0; c < motif.cols; c++) {
      const nr = c;
      const nc = motif.rows - 1 - r;
      cells[nr * newCols + nc] = motif.cells[r * motif.cols + c];
    }
  }
  return { ...motif, cols: newCols, rows: newRows, cells };
}

export function flipMotifH(motif: SavedMotif): SavedMotif {
  const cells = new Array<string>(motif.cols * motif.rows).fill(EMPTY_BEAD_COLOR);
  for (let r = 0; r < motif.rows; r++) {
    for (let c = 0; c < motif.cols; c++) {
      cells[r * motif.cols + (motif.cols - 1 - c)] = motif.cells[r * motif.cols + c];
    }
  }
  return { ...motif, cells };
}

export function flipMotifV(motif: SavedMotif): SavedMotif {
  const cells = new Array<string>(motif.cols * motif.rows).fill(EMPTY_BEAD_COLOR);
  for (let r = 0; r < motif.rows; r++) {
    for (let c = 0; c < motif.cols; c++) {
      cells[(motif.rows - 1 - r) * motif.cols + c] = motif.cells[r * motif.cols + c];
    }
  }
  return { ...motif, cells };
}

export function stampMotifOntoGrid(
  grid: string[],
  cols: number,
  rows: number,
  motif: SavedMotif,
  targetR: number,
  targetC: number,
  skipEmpty = true
): string[] {
  const next = [...grid];
  for (let r = 0; r < motif.rows; r++) {
    for (let c = 0; c < motif.cols; c++) {
      const cell = motif.cells[r * motif.cols + c];
      if (skipEmpty && isEmptyBead(cell)) continue;
      const gr = targetR + r;
      const gc = targetC + c;
      if (gr >= 0 && gr < rows && gc >= 0 && gc < cols) {
        next[gr * cols + gc] = cell;
      }
    }
  }
  return next;
}

export function clearSelectionRegion(grid: string[], cols: number, rows: number, rect: SelectionRect): string[] {
  const { minR, maxR, minC, maxC } = normalizeSelectionRect(rect);
  const next = [...grid];
  for (let r = Math.max(0, minR); r <= Math.min(rows - 1, maxR); r++) {
    for (let c = Math.max(0, minC); c <= Math.min(cols - 1, maxC); c++) {
      next[r * cols + c] = EMPTY_BEAD_COLOR;
    }
  }
  return next;
}

/**
 * Remap an entire pattern & palette to the closest real SKUs of a target BeadMaterial via CIEDE2000.
 */
export function transposeGridToMaterial(
  grid: string[],
  palette: string[],
  activeColor: string,
  targetMaterial: BeadMaterial,
  catalog: CatalogBead[]
): { gridData: string[]; palette: string[]; activeColor: string; mappedCount: number } {
  if (!catalog.length) {
    return { gridData: grid, palette, activeColor, mappedCount: 0 };
  }
  const remap = new Map<string, string>();
  const uniqueColors = new Set<string>(palette);
  for (const c of grid) {
    if (!isEmptyBead(c)) uniqueColors.add(c);
  }

  let mappedCount = 0;
  uniqueColors.forEach((hex) => {
    const match = matchHexToCatalogBead(hex, catalog, {
      material: targetMaterial,
      excludeDiscontinued: true,
    });
    if (match) {
      remap.set(hex, match.bead.hex);
      mappedCount++;
    }
  });

  const nextPalette: string[] = [];
  for (const hex of palette) {
    const mapped = remap.get(hex) || hex;
    if (!nextPalette.includes(mapped)) nextPalette.push(mapped);
  }
  const nextGrid = grid.map((c) => (isEmptyBead(c) ? c : remap.get(c) || c));
  const nextActive = remap.get(activeColor) || activeColor;

  return {
    gridData: nextGrid,
    palette: nextPalette.length >= 2 ? nextPalette : palette,
    activeColor: nextActive,
    mappedCount,
  };
}

export interface LoomPanelSlice {
  panelIndex: number; // 1-based
  totalPanels: number;
  colStart: number; // 0-based inclusive
  colEnd: number;   // 0-based exclusive
}

/** Split wide tapestries into equal-or-bounded loom panels */
export function splitColumnsIntoPanels(cols: number, maxPanelWidth: number): LoomPanelSlice[] {
  const safeMax = Math.max(5, Math.floor(maxPanelWidth));
  if (cols <= safeMax) {
    return [{ panelIndex: 1, totalPanels: 1, colStart: 0, colEnd: cols }];
  }
  const totalPanels = Math.ceil(cols / safeMax);
  const baseWidth = Math.ceil(cols / totalPanels);
  const panels: LoomPanelSlice[] = [];
  for (let i = 0; i < totalPanels; i++) {
    const colStart = i * baseWidth;
    const colEnd = Math.min(cols, (i + 1) * baseWidth);
    if (colStart < colEnd) {
      panels.push({ panelIndex: i + 1, totalPanels, colStart, colEnd });
    }
  }
  return panels;
}

/**
 * Resize a bead grid while preserving painted beads within the overlapping
 * region and filling any newly added cells with EMPTY_BEAD_COLOR.
 */
export function resizeGridPreservingBeads(
  oldGrid: string[],
  oldCols: number,
  oldRows: number,
  newCols: number,
  newRows: number
): string[] {
  const safeNewCols = Math.max(1, Math.round(newCols));
  const safeNewRows = Math.max(1, Math.round(newRows));
  const next = Array<string>(safeNewCols * safeNewRows).fill(EMPTY_BEAD_COLOR);
  const copyRows = Math.min(Math.max(0, oldRows), safeNewRows);
  const copyCols = Math.min(Math.max(0, oldCols), safeNewCols);
  for (let r = 0; r < copyRows; r++) {
    for (let c = 0; c < copyCols; c++) {
      const val = oldGrid[r * oldCols + c];
      if (val) next[r * safeNewCols + c] = val;
    }
  }
  return next;
}
