import { deltaE2000, srgbToLab } from './data/beadCatalog';
import { BeadMaterial, BeadingStyle } from './types';
import { getStitchLattice } from './utils/wrappingEngine';

export function hexToRgb(hex: string) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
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

function preparePalette(palette: string[]): PaletteEntry[] {
  return palette.map((hex) => {
    const rgb = hexToRgb(hex);
    return { hex, rgb, lab: srgbToLab(rgb.r, rgb.g, rgb.b) };
  });
}

function findClosestInPrepared(
  r: number,
  g: number,
  b: number,
  pColors: PaletteEntry[],
  engine: string
): PaletteEntry {
  let cr = r;
  let cg = g;
  let cb = b;
  if (engine === 'Edge Awareness') {
    const contrast = 1.45;
    cr = Math.max(0, Math.min(255, 128 + (r - 128) * contrast));
    cg = Math.max(0, Math.min(255, 128 + (g - 128) * contrast));
    cb = Math.max(0, Math.min(255, 128 + (b - 128) * contrast));
  }

  const useLab =
    engine === 'CIEDE2000 Perceptual (Catalog)' ||
    engine === 'Perceptual Mapping' ||
    engine === 'K-Means Clustering (Precise)';
  const targetLab = useLab ? srgbToLab(cr, cg, cb) : null;

  let best = pColors[0];
  let minDiff = Infinity;

  for (const p of pColors) {
    let diff: number;
    if (targetLab) {
      diff = deltaE2000(targetLab, p.lab);
    } else {
      diff = colorDistance({ r: cr, g: cg, b: cb }, p.rgb);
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
  if (!palette.length) return 'rgba(255,255,255,0.05)';
  const pColors = preparePalette(palette);
  return findClosestInPrepared(r, g, b, pColors, engine).hex;
}

/**
 * Isolated single-bead despeckle pass:
 * Replaces a single isolated bead whose 4 cardinal neighbors all share a different color
 * so small beadwork avoids tedious single-bead speckles.
 */
function despeckleGrid(grid: string[], cols: number, rows: number): string[] {
  const out = [...grid];
  const EMPTY = 'rgba(255,255,255,0.05)';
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
  },
  callback: (gridData: string[]) => void
) {
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = () => {
    // Supersample at 4x physical aspect ratio so staggered half-drop beads sample their true offset centers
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
      callback(Array(cols * rows).fill('rgba(255,255,255,0.05)'));
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    try {
      ctx.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
    } catch {
      // Fallback for older browsers
    }

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);

    const imgRatio = img.width / img.height;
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

    drawWidth *= settings.zoom;
    drawHeight *= settings.zoom;

    const x = (canvas.width - drawWidth) / 2 + (settings.panX * canvas.width) / 100;
    const y = (canvas.height - drawHeight) / 2 + (settings.panY * canvas.height) / 100;

    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    ctx.restore();

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const pColors = preparePalette(palette);
    if (!pColors.length) {
      callback(Array(cols * rows).fill('rgba(255,255,255,0.05)'));
      return;
    }

    // Build floating-point RGB buffer sampled at each bead's actual physical staggered center
    const bufR = new Float32Array(cols * rows);
    const bufG = new Float32Array(cols * rows);
    const bufB = new Float32Array(cols * rows);
    const bufA = new Uint8Array(cols * rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let sx = (c + 0.5) * cellPxW;
        let sy = (r + 0.5) * cellPxH;
        if (lattice.offsetAxis === 'col-half-drop' && c % 2 === 1) {
          sy = Math.min(canvas.height - 1, sy + cellPxH * 0.5);
        } else if (lattice.offsetAxis === 'row-half-drop' && r % 2 === 1) {
          sx = Math.min(canvas.width - 1, sx + cellPxW * 0.5);
        } else if (lattice.offsetAxis === 'helical') {
          sx = (sx + ((r * 0.5) % 1) * cellPxW) % canvas.width;
        }
        const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(sx)));
        const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(sy)));
        const offset = (py * canvas.width + px) * 4;
        const idx = r * cols + c;
        bufR[idx] = imageData[offset];
        bufG[idx] = imageData[offset + 1];
        bufB[idx] = imageData[offset + 2];
        bufA[idx] = imageData[offset + 3];
      }
    }

    const useDither = settings.ditherMode === 'floyd-steinberg';
    const newGrid: string[] = new Array(cols * rows).fill('rgba(255,255,255,0.05)');

    for (let r = 0; r < rows; r++) {
      // Serpentine (boustrophedon) scan suppresses directional dithering artifacts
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

        const match = findClosestInPrepared(rVal, gVal, bVal, pColors, engine);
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

    callback(settings.despeckle ? despeckleGrid(newGrid, cols, rows) : newGrid);
  };

  img.onerror = () => {
    callback(Array(cols * rows).fill('rgba(255,255,255,0.05)'));
  };
  img.src = imgSrc;
}
