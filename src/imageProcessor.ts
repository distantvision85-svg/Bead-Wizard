import { EMPTY_BEAD_COLOR } from './utils/colorContrast';
import { deltaE2000, srgbToLab, getCatalogSync, matchHexToCatalogBead, beadMatchesFinishFilter } from './data/beadCatalog';
import { BeadMaterial, BeadingStyle, FinishFilterMode } from './types';
import { getStitchLattice } from './utils/wrappingEngine';

export function hexToRgb(hex: string) {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[a-f\d]{3}$/i.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  const result = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(clean);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 0, g: 0, b: 0 };
}

export function colorDistance(
  c1: { r: number; g: number; b: number },
  c2: { r: number; g: number; b: number }
) {
  return Math.sqrt(
    Math.pow(c1.r - c2.r, 2) + Math.pow(c1.g - c2.g, 2) + Math.pow(c1.b - c2.b, 2)
  );
}

interface PaletteEntry {
  hex: string;
  rgb: { r: number; g: number; b: number };
  lab: [number, number, number];
}

function preparePalette(
  palette: string[],
  material?: BeadMaterial,
  finishFilter?: FinishFilterMode
): PaletteEntry[] {
  let effectivePalette = palette;
  if (finishFilter && finishFilter !== 'all') {
    const catalog = getCatalogSync();
    if (catalog.length > 0) {
      const filtered: string[] = [];
      for (const hex of palette) {
        const match = matchHexToCatalogBead(hex, catalog, {
          material,
          excludeDiscontinued: true,
          finishFilter,
        });
        if (match && beadMatchesFinishFilter(match.bead, finishFilter)) {
          if (!filtered.includes(match.bead.hex)) filtered.push(match.bead.hex);
        }
      }
      if (filtered.length >= 2) {
        effectivePalette = filtered;
      }
    }
  }
  return effectivePalette.map((hex) => {
    const rgb = hexToRgb(hex);
    return { hex, rgb, lab: srgbToLab(rgb.r, rgb.g, rgb.b) };
  });
}

function weightedLabDistance(lab1: [number, number, number], lab2: [number, number, number]): number {
  const dL = lab1[0] - lab2[0];
  const da = lab1[1] - lab2[1];
  const db = lab1[2] - lab2[2];
  return Math.sqrt(1.25 * dL * dL + da * da + db * db);
}

function findClosestInPrepared(
  r: number,
  g: number,
  b: number,
  pColors: PaletteEntry[],
  engine: string
): PaletteEntry {
  const useDeltaE2000 =
    engine === 'CIEDE2000 Perceptual (Catalog)' ||
    engine === 'K-Means Clustering (Precise)' ||
    engine === 'Edge Awareness';
  const useWeightedLab = engine === 'Perceptual Mapping';
  const targetLab = useDeltaE2000 || useWeightedLab ? srgbToLab(r, g, b) : null;

  let best = pColors[0];
  let minDiff = Infinity;

  for (const p of pColors) {
    let diff: number;
    if (useDeltaE2000 && targetLab) {
      diff = deltaE2000(targetLab, p.lab);
    } else if (useWeightedLab && targetLab) {
      diff = weightedLabDistance(targetLab, p.lab);
    } else {
      diff = colorDistance({ r, g, b }, p.rgb);
    }
    if (diff < minDiff) {
      minDiff = diff;
      best = p;
    }
  }
  return best;
}

export function getClosestColor(
  r: number,
  g: number,
  b: number,
  palette: string[],
  engine: string = 'CIEDE2000 Perceptual (Catalog)'
) {
  if (!palette.length) return EMPTY_BEAD_COLOR;
  const pColors = preparePalette(palette);
  return findClosestInPrepared(r, g, b, pColors, engine).hex;
}

/**
 * Lab-space K-Means clustering:
 * Groups sampled cell colors into K perceptual clusters, then maps each cluster
 * centroid to its nearest CIEDE2000 palette bead. Returns both direct cell assignments
 * and the deduplicated reduced palette (so Floyd-Steinberg dithering can also run on top).
 */
function quantizeWithKMeans(
  bufR: Float32Array,
  bufG: Float32Array,
  bufB: Float32Array,
  bufA: Uint8Array,
  pColors: PaletteEntry[],
  maxColors = 16,
  maxIterations = 8
): { reducedPalette: PaletteEntry[]; cellAssignments: PaletteEntry[] } | null {
  const activeIndices: number[] = [];
  const labs: Array<[number, number, number]> = [];
  for (let i = 0; i < bufA.length; i++) {
    if (bufA[i] >= 10) {
      activeIndices.push(i);
      labs.push(srgbToLab(bufR[i], bufG[i], bufB[i]));
    }
  }
  if (activeIndices.length === 0) return null;

  const clampedMax = Math.max(2, Math.min(32, Math.round(maxColors)));
  const k = Math.min(pColors.length, Math.max(2, Math.min(clampedMax, activeIndices.length)));
  const centroids: Array<[number, number, number]> = [];
  for (let c = 0; c < k; c++) {
    const sampleIdx = Math.floor((c * labs.length) / k);
    centroids.push([...labs[sampleIdx]] as [number, number, number]);
  }

  const assignments = new Int32Array(labs.length);
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;
    for (let i = 0; i < labs.length; i++) {
      const lab = labs[i];
      let bestC = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const cent = centroids[c];
        const dL = lab[0] - cent[0];
        const da = lab[1] - cent[1];
        const db = lab[2] - cent[2];
        const dist = dL * dL + da * da + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }
    if (!changed && iter > 0) break;

    const sumL = new Float64Array(k);
    const sumA = new Float64Array(k);
    const sumB = new Float64Array(k);
    const counts = new Int32Array(k);
    for (let i = 0; i < labs.length; i++) {
      const c = assignments[i];
      sumL[c] += labs[i][0];
      sumA[c] += labs[i][1];
      sumB[c] += labs[i][2];
      counts[c] += 1;
    }
    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        centroids[c] = [sumL[c] / counts[c], sumA[c] / counts[c], sumB[c] / counts[c]];
      }
    }
  }

  const centroidPalette: PaletteEntry[] = centroids.map((cent) => {
    let best = pColors[0];
    let bestDe = Infinity;
    for (const p of pColors) {
      const de = deltaE2000(cent, p.lab);
      if (de < bestDe) {
        bestDe = de;
        best = p;
      }
    }
    return best;
  });

  const seenHex = new Set<string>();
  const reducedPalette: PaletteEntry[] = [];
  for (const entry of centroidPalette) {
    if (!seenHex.has(entry.hex)) {
      seenHex.add(entry.hex);
      reducedPalette.push(entry);
    }
  }

  const cellAssignments = new Array<PaletteEntry>(bufA.length);
  for (let i = 0; i < activeIndices.length; i++) {
    cellAssignments[activeIndices[i]] = centroidPalette[assignments[i]];
  }
  return {
    reducedPalette: reducedPalette.length > 0 ? reducedPalette : pColors,
    cellAssignments,
  };
}

function applySobelEdgeBoost(
  bufR: Float32Array,
  bufG: Float32Array,
  bufB: Float32Array,
  bufA: Uint8Array,
  cols: number,
  rows: number
): void {
  const lum = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    lum[i] = 0.299 * bufR[i] + 0.587 * bufG[i] + 0.114 * bufB[i];
  }
  const origR = new Float32Array(bufR);
  const origG = new Float32Array(bufG);
  const origB = new Float32Array(bufB);

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const idx = r * cols + c;
      if (bufA[idx] < 10) continue;

      const gx =
        -lum[(r - 1) * cols + (c - 1)] + lum[(r - 1) * cols + (c + 1)] -
        2 * lum[r * cols + (c - 1)] + 2 * lum[r * cols + (c + 1)] -
        lum[(r + 1) * cols + (c - 1)] + lum[(r + 1) * cols + (c + 1)];
      const gy =
        -lum[(r - 1) * cols + (c - 1)] - 2 * lum[(r - 1) * cols + c] - lum[(r - 1) * cols + (c + 1)] +
        lum[(r + 1) * cols + (c - 1)] + 2 * lum[(r + 1) * cols + c] + lum[(r + 1) * cols + (c + 1)];

      const edgeStrength = Math.min(1, Math.hypot(gx, gy) / 255);
      if (edgeStrength > 0.12) {
        const boost = 1 + edgeStrength * 0.55;
        bufR[idx] = Math.max(0, Math.min(255, 128 + (origR[idx] - 128) * boost));
        bufG[idx] = Math.max(0, Math.min(255, 128 + (origG[idx] - 128) * boost));
        bufB[idx] = Math.max(0, Math.min(255, 128 + (origB[idx] - 128) * boost));
      }
    }
  }
}

function despeckleGrid(grid: string[], cols: number, rows: number): string[] {
  const out = [...grid];
  const EMPTY = EMPTY_BEAD_COLOR;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const idx = r * cols + c;
      const cur = grid[idx];
      if (!cur || cur === EMPTY) continue;
      const n1 = grid[(r - 1) * cols + c];
      const n2 = grid[(r + 1) * cols + c];
      const n3 = grid[r * cols + (c - 1)];
      const n4 = grid[r * cols + (c + 1)];
      if (n1 === n2 && n2 === n3 && n3 === n4 && n1 !== cur && n1 !== EMPTY) {
        out[idx] = n1;
      }
    }
  }
  return out;
}

export function processImageToGrid(
  imgSrc: string,
  cols: number,
  rows: number,
  palette: string[],
  engine: string,
  settings: {
    zoom: number;
    panX: number;
    panY: number;
    brightness: number;
    contrast: number;
    saturation: number;
    rotation: number;
    fitMode?: 'cover' | 'contain' | 'stretch';
    style?: BeadingStyle;
    material?: BeadMaterial;
    ditherMode?: 'none' | 'floyd-steinberg';
    despeckle?: boolean;
    maxColors?: number;
    finishFilter?: FinishFilterMode;
  },
  callback: (gridData: string[]) => void
): () => void {
  let cancelled = false;
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onerror = () => {
    if (cancelled) return;
    callback(Array(cols * rows).fill(EMPTY_BEAD_COLOR));
  };
  img.onload = () => {
    if (cancelled) return;
    const lattice =
      settings.style && settings.material
        ? getStitchLattice(settings.style, settings.material)
        : { cellWidthMm: 1.3, cellHeightMm: 1.6, aspectRatio: 0.8125, offsetAxis: 'none' as const, offsetFraction: 0 };

    const ss = 4;
    const cellPxW = Math.max(2, Math.round(ss * lattice.aspectRatio));
    const cellPxH = ss;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, cols * cellPxW);
    canvas.height = Math.max(1, rows * cellPxH);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      callback(Array(cols * rows).fill(EMPTY_BEAD_COLOR));
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    try {
      ctx.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
    } catch {
      // Fallback for older browsers
    }

    const naturalW = img.naturalWidth || img.width || 1;
    const naturalH = img.naturalHeight || img.height || 1;
    const imgRatio = naturalW / naturalH;
    const cnvRatio = canvas.width / canvas.height;

    let drawWidth = canvas.width;
    let drawHeight = canvas.height;
    const fit = settings.fitMode || 'cover';

    if (fit === 'stretch') {
      drawWidth = canvas.width;
      drawHeight = canvas.height;
    } else if (fit === 'contain') {
      if (imgRatio > cnvRatio) {
        drawHeight = canvas.width / imgRatio;
      } else {
        drawWidth = canvas.height * imgRatio;
      }
    } else {
      if (imgRatio > cnvRatio) {
        drawWidth = canvas.height * imgRatio;
      } else {
        drawHeight = canvas.width / imgRatio;
      }
    }

    // Match CanvasArea CSS transform order: scale(zoom) translate(panX%, panY%) rotate(rotation)
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(settings.zoom, settings.zoom);
    ctx.translate((settings.panX * canvas.width) / 100, (settings.panY * canvas.height) / 100);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const pColors = preparePalette(palette, settings.material, settings.finishFilter);
    if (!pColors.length) {
      callback(Array(cols * rows).fill(EMPTY_BEAD_COLOR));
      return;
    }

    const bufR = new Float32Array(cols * rows);
    const bufG = new Float32Array(cols * rows);
    const bufB = new Float32Array(cols * rows);
    const bufA = new Uint8Array(cols * rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let startX = c * cellPxW;
        let startY = r * cellPxH;
        if (lattice.offsetAxis === 'col-half-drop' && c % 2 === 1) {
          startY += Math.round(cellPxH * 0.5);
        } else if (lattice.offsetAxis === 'row-half-drop' && r % 2 === 1) {
          startX += Math.round(cellPxW * 0.5);
        } else if (lattice.offsetAxis === 'helical') {
          startX = (startX + Math.round(((r * 0.5) % 1) * cellPxW)) % canvas.width;
        }

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumA = 0;
        let count = 0;

        for (let dy = 0; dy < cellPxH; dy++) {
          const py = Math.max(0, Math.min(canvas.height - 1, startY + dy));
          for (let dx = 0; dx < cellPxW; dx++) {
            const px = Math.max(0, Math.min(canvas.width - 1, startX + dx));
            const offset = (py * canvas.width + px) * 4;
            const a = imageData[offset + 3];
            sumA += a;
            if (a >= 10) {
              sumR += imageData[offset];
              sumG += imageData[offset + 1];
              sumB += imageData[offset + 2];
              count += 1;
            }
          }
        }

        const idx = r * cols + c;
        const avgA = Math.round(sumA / (cellPxW * cellPxH));
        bufA[idx] = avgA;
        if (count > 0) {
          bufR[idx] = sumR / count;
          bufG[idx] = sumG / count;
          bufB[idx] = sumB / count;
        }
      }
    }

    if (engine === 'Edge Awareness') {
      applySobelEdgeBoost(bufR, bufG, bufB, bufA, cols, rows);
    }

    const useDither = settings.ditherMode === 'floyd-steinberg';
    const maxColors = settings.maxColors ?? 16;
    const shouldReducePalette =
      engine === 'K-Means Clustering (Precise)' ||
      (settings.maxColors !== undefined && settings.maxColors < pColors.length);
    const kmeansResult = shouldReducePalette
      ? quantizeWithKMeans(bufR, bufG, bufB, bufA, pColors, maxColors)
      : null;
    const activePalette = kmeansResult ? kmeansResult.reducedPalette : pColors;
    const directAssignments =
      engine === 'K-Means Clustering (Precise)' && !useDither && kmeansResult
        ? kmeansResult.cellAssignments
        : null;

    const newGrid: string[] = new Array(cols * rows).fill(EMPTY_BEAD_COLOR);

    for (let r = 0; r < rows; r++) {
      const leftToRight = !useDither || r % 2 === 0;
      const startC = leftToRight ? 0 : cols - 1;
      const endC = leftToRight ? cols : -1;
      const stepC = leftToRight ? 1 : -1;

      for (let c = startC; c !== endC; c += stepC) {
        const idx = r * cols + c;
        if (bufA[idx] < 10) continue;

        const rVal = Math.max(0, Math.min(255, bufR[idx]));
        const gVal = Math.max(0, Math.min(255, bufG[idx]));
        const bVal = Math.max(0, Math.min(255, bufB[idx]));

        const match = directAssignments?.[idx] ?? findClosestInPrepared(rVal, gVal, bVal, activePalette, engine);
        newGrid[idx] = match.hex;

        if (useDither) {
          const errR = rVal - match.rgb.r;
          const errG = gVal - match.rgb.g;
          const errB = bVal - match.rgb.b;
          const dir = leftToRight ? 1 : -1;

          const diffuse = (nc: number, nr: number, weight: number) => {
            if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return;
            const nIdx = nr * cols + nc;
            if (bufA[nIdx] < 10) return;
            bufR[nIdx] += errR * weight;
            bufG[nIdx] += errG * weight;
            bufB[nIdx] += errB * weight;
          };

          diffuse(c + dir, r, 7 / 16);
          diffuse(c - dir, r + 1, 3 / 16);
          diffuse(c, r + 1, 5 / 16);
          diffuse(c + dir, r + 1, 1 / 16);
        }
      }
    }

    if (cancelled) return;
    callback(settings.despeckle ? despeckleGrid(newGrid, cols, rows) : newGrid);
  };
  img.src = imgSrc;

  return () => {
    cancelled = true;
  };
}
