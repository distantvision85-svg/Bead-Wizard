import { EMPTY_BEAD_COLOR } from './colorContrast';
import { BeadMaterial, BeadingStyle, BEAD_SPECS } from '../types';

export type OffsetAxis = 'none' | 'col-half-drop' | 'row-half-drop' | 'helical' | 'paired-tilt' | 'raw-unit';

export interface StitchLatticeSpec {
  cellWidthMm: number;
  cellHeightMm: number;
  aspectRatio: number; // width / height
  offsetAxis: OffsetAxis;
  offsetFraction: number;
  requiresEvenCols?: boolean;
  requiresEvenRows?: boolean;
  isTubular: boolean;
  isCrochet: boolean;
}

export interface WrappedFormResult {
  formId: string;
  label: string;
  cols: number;
  rows: number;
  physicalWidthMm: number;
  physicalHeightMm: number;
  innerPerimeterMm: number;
  neutralPerimeterMm: number;
  seamStatus: 'seamless-even' | 'continuous-odd-spiral' | 'parity-warning' | 'flat-open';
  seamNote: string;
  closureInstructions: string[];
  recommended3DGeometry: 'Cylinder' | 'Stadium (Lighter)' | 'Ring / Band' | 'Crochet Rope (Helical)' | 'Flat Roll' | 'Board';
}

export interface CrochetStringingResult {
  sequence: string[]; // Reversed 1D sequence (last strung = first crocheted)
  repeatLength: number;
  repeatCount: number;
  runs: Array<{ color: string; symbol: string; count: number }>;
  summaryLine: string;
  totalBeads: number;
}

export interface WordChartResult {
  mode: 'peyote' | 'brick' | 'crochet' | 'loom-square' | 'raw';
  lines: string[];
  legend: Array<{ color: string; symbol: string; count: number; grams: number; gramsWithSpare: number; tubes: number }>;
}

/** Generate multi-character colorblind-safe symbol codes (A..Z, AA..ZZ) */
export function indexToSymbol(idx: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (idx < 26) return letters[idx];
  const first = Math.floor(idx / 26) - 1;
  const second = idx % 26;
  return `${letters[first % 26]}${letters[second]}`;
}

/**
 * Compute exact physical lattice geometry for any (BeadingStyle, BeadMaterial).
 * Uses OD (widthMm) and hole-axis length (heightMm) from BEAD_SPECS.
 */
export function getStitchLattice(style: BeadingStyle, material: BeadMaterial): StitchLatticeSpec {
  const spec = BEAD_SPECS[material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const D = spec.widthMm; // outer diameter
  const L = spec.heightMm; // length along hole axis

  const s = style.toLowerCase();
  if (s.includes('crochet') || s.includes('cobra')) {
    return {
      cellWidthMm: D,
      cellHeightMm: L,
      aspectRatio: D / L,
      offsetAxis: 'helical',
      offsetFraction: 0.5,
      isTubular: true,
      isCrochet: true,
    };
  }
  if (s.includes('peyote') || s.includes('cellini') || s.includes('bezel')) {
    const isTubular = s.includes('tubular') || s.includes('cellini') || s.includes('bezel');
    const isOdd = s.includes('odd');
    return {
      cellWidthMm: L,
      cellHeightMm: D * 0.85, // staggered packing compression (~0.75D - 0.866D)
      aspectRatio: L / (D * 0.85),
      offsetAxis: 'col-half-drop',
      offsetFraction: 0.5,
      requiresEvenCols: !isOdd,
      requiresEvenRows: !isTubular && !isOdd,
      isTubular,
      isCrochet: false,
    };
  }
  if (s.includes('brick')) {
    return {
      cellWidthMm: D,
      cellHeightMm: L,
      aspectRatio: D / L,
      offsetAxis: 'row-half-drop',
      offsetFraction: 0.5,
      isTubular: s.includes('tubular'),
      isCrochet: false,
    };
  }
  if (s.includes('herringbone')) {
    // Paired tilted columns (~18 deg tilt -> cos 18 ≈ 0.95)
    return {
      cellWidthMm: D * 0.95,
      cellHeightMm: L,
      aspectRatio: (D * 0.95) / L,
      offsetAxis: 'paired-tilt',
      offsetFraction: 0,
      requiresEvenCols: true,
      isTubular: s.includes('tubular') || s.includes('twisted'),
      isCrochet: false,
    };
  }
  if (s.includes('raw') || s.includes('right-angle')) {
    const unit = D + L;
    return {
      cellWidthMm: unit * 0.5,
      cellHeightMm: unit * 0.5,
      aspectRatio: 1.0,
      offsetAxis: 'raw-unit',
      offsetFraction: 0,
      isTubular: s.includes('craw') || s.includes('praw'),
      isCrochet: false,
    };
  }
  // Loom, Square, Ladder, Netting, Embroidery, Kumihimo, Stringing
  return {
    cellWidthMm: L,
    cellHeightMm: D,
    aspectRatio: L / D,
    offsetAxis: 'none',
    offsetFraction: 0,
    isTubular: s.includes('tubular') || s.includes('spiral') || s.includes('kumihimo'),
    isCrochet: false,
  };
}

/**
 * Parametric calculator for BIC J6 Maxi, BIC J5 Mini, Clipper Round, or custom oval/stadium lighter cases.
 * Uses stadium perimeter with radial thickness compensation:
 *   P_outer = 2 * (W - T) + pi * (T + t_bead)
 */
export function calculateLighterCaseWrap(params: {
  model: 'bic-j6' | 'bic-j5' | 'clipper' | 'custom';
  customWidthMm?: number;
  customThicknessMm?: number;
  customHeightMm?: number;
  material: BeadMaterial;
  style: BeadingStyle;
  snugFitOffsetBeads?: number;
}): WrappedFormResult {
  const presets = {
    'bic-j6': { label: 'BIC J6 Maxi Lighter', W: 25, T: 14, H: 60 }, // 60mm sleeved height (body ~81mm)
    'bic-j5': { label: 'BIC J5 Mini Lighter', W: 22, T: 11, H: 48 }, // 48mm sleeved height (body ~68mm)
    'clipper': { label: 'Clipper Round Lighter', W: 16.5, T: 16.5, H: 58 },
    'custom': {
      label: 'Custom Lighter Case',
      W: params.customWidthMm ?? 25,
      T: params.customThicknessMm ?? 14,
      H: params.customHeightMm ?? 60,
    },
  };
  const { label, W, T, H } = presets[params.model];
  const spec = BEAD_SPECS[params.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const lattice = getStitchLattice(params.style, params.material);
  const tBead = spec.widthMm; // radial thickness of 1 bead wall

  const innerPerimeterMm = 2 * Math.max(0, W - T) + Math.PI * T;
  const neutralPerimeterMm = 2 * Math.max(0, W - T) + Math.PI * (T + tBead);

  // Use outer diameter along circumference for tubular sleeves, snapping to even parity for seamless zip-up/step-up
  const rawCols = neutralPerimeterMm / Math.max(1.0, spec.widthMm) + (params.snugFitOffsetBeads ?? 0);
  const isOddSpiral = params.style.toLowerCase().includes('odd');
  let cols = Math.max(12, Math.round(rawCols));
  if (!isOddSpiral && cols % 2 !== 0) cols += 1;
  if (isOddSpiral && cols % 2 === 0) cols += 1;

  // Circumference uses outer diameter (spec.widthMm); vertical sleeve height uses stitch-compressed lattice.cellHeightMm
  const rowStepMm = Math.max(0.8, lattice.cellHeightMm);
  let rows = Math.max(12, Math.round(H / rowStepMm));
  if (rows % 2 !== 0 && !isOddSpiral) rows += 1;

  return {
    formId: `lighter-${params.model}`,
    label,
    cols,
    rows,
    physicalWidthMm: parseFloat((cols * spec.widthMm).toFixed(1)),
    physicalHeightMm: parseFloat((rows * rowStepMm).toFixed(1)),
    innerPerimeterMm: parseFloat(innerPerimeterMm.toFixed(1)),
    neutralPerimeterMm: parseFloat(neutralPerimeterMm.toFixed(1)),
    seamStatus: isOddSpiral ? 'continuous-odd-spiral' : 'seamless-even',
    seamNote: isOddSpiral
      ? `Odd-count tubular spiral (${cols} around): continuous helix with zero step-up seam.`
      : `Even-count (${cols} around × ${rows} rows): flat strip zips up 1-to-1 cleanly, or weave in even tubular rounds with a step-up.`,
    closureInstructions: [
      `Sleeve body: weave ${cols} beads around × ${rows} rows in ${params.material}.`,
      `Bottom cap (Round 1): switch to 15/0 round seed beads; work 1 full round to pull the perimeter inward.`,
      `Bottom cap (Round 2): skip 1 bead (thread-bridge decrease) at each tight oval end (${params.model === 'clipper' ? 'evenly spaced every 6 beads' : '2 decreases at left & right apexes'}).`,
      `Bottom cap (Round 3): cinch remaining 15/0 beads tight, weave back through 3–4 body rows to lock, and reinforce top rim with a 15/0 picot or tension pass.`,
    ],
    recommended3DGeometry: params.model === 'clipper' ? 'Cylinder' : 'Stadium (Lighter)',
  };
}

/**
 * Parametric Ring calculator (US/Canada size 4-13 or EU ISO 8653 inner circumference).
 * D_inner = 11.63 + 0.8128 * US_size (mm)
 * C_mid = pi * (D_inner + t_bead)
 */
export function calculateRingWrap(params: {
  sizeStandard: 'US' | 'EU';
  sizeValue: number; // e.g., US 7 or EU 54
  bandWidthRows: number;
  material: BeadMaterial;
  style: BeadingStyle;
}): WrappedFormResult {
  const spec = BEAD_SPECS[params.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const lattice = getStitchLattice(params.style, params.material);

  const innerDiameterMm =
    params.sizeStandard === 'US'
      ? 11.63 + 0.8128 * params.sizeValue
      : params.sizeValue / Math.PI;
  const innerPerimeterMm = Math.PI * innerDiameterMm;
  const neutralPerimeterMm = Math.PI * (innerDiameterMm + spec.widthMm);

  const isOdd = params.style.toLowerCase().includes('odd');
  let cols = Math.max(20, Math.round(neutralPerimeterMm / lattice.cellWidthMm));
  if (!isOdd && cols % 2 !== 0) cols += 1;

  const rows = Math.max(4, Math.min(24, Math.round(params.bandWidthRows)));

  return {
    formId: `ring-${params.sizeStandard}-${params.sizeValue}`,
    label: `Ring (${params.sizeStandard} ${params.sizeValue})`,
    cols,
    rows,
    physicalWidthMm: parseFloat((cols * lattice.cellWidthMm).toFixed(1)),
    physicalHeightMm: parseFloat((rows * lattice.cellHeightMm).toFixed(1)),
    innerPerimeterMm: parseFloat(innerPerimeterMm.toFixed(1)),
    neutralPerimeterMm: parseFloat(neutralPerimeterMm.toFixed(1)),
    seamStatus: isOdd ? 'continuous-odd-spiral' : 'seamless-even',
    seamNote: `Inner Ø ${innerDiameterMm.toFixed(2)} mm + ${spec.widthMm} mm radial bead thickness → ${neutralPerimeterMm.toFixed(1)} mm neutral circumference (${cols} beads).`,
    closureInstructions: [
      `Weave flat band (${cols} × ${rows}) or tubular ring directly.`,
      `For wide bands (>8 rows), size up +0.5 US size (add 2 circumference beads) to account for finger knuckle drag.`,
      `Zip ends together in a figure-eight pass through alternating up-beads and reinforce both rims.`,
    ],
    recommended3DGeometry: 'Ring / Band',
  };
}

/**
 * Parametric Choker / Bracelet calculator with clasp allowance & inside-fit curvature ease.
 */
export function calculateChokerOrBraceletWrap(params: {
  preset: 'collar' | 'choker' | 'princess' | 'bracelet' | 'custom';
  totalLengthMm?: number;
  claspAllowanceMm: number;
  bandWidthBeads: number;
  material: BeadMaterial;
  style: BeadingStyle;
}): WrappedFormResult {
  const defaultLengths: Record<string, { label: string; mm: number }> = {
    collar: { label: 'Collar (13 in / 33 cm)', mm: 330 },
    choker: { label: 'Choker (15 in / 38 cm)', mm: 380 },
    princess: { label: 'Princess Necklace (18 in / 45.7 cm)', mm: 457 },
    bracelet: { label: 'Wrist Bracelet (7.25 in / 18.4 cm)', mm: 184 },
    custom: { label: 'Custom Band', mm: params.totalLengthMm ?? 380 },
  };
  const info = defaultLengths[params.preset];
  const targetMm = params.totalLengthMm ?? info.mm;
  const spec = BEAD_SPECS[params.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const lattice = getStitchLattice(params.style, params.material);

  // Inside curvature compensation: +pi * bead thickness for snug chokers/bracelets, minus clasp hardware
  const curvatureCompMm = Math.PI * spec.widthMm;
  const beadedLengthMm = Math.max(40, targetMm - params.claspAllowanceMm + curvatureCompMm);

  const isCrochet = lattice.isCrochet;
  let cols = isCrochet ? Math.max(6, params.bandWidthBeads) : Math.max(4, params.bandWidthBeads);
  let rows = Math.max(20, Math.round(beadedLengthMm / lattice.cellHeightMm));

  if (lattice.requiresEvenRows && rows % 2 !== 0) rows += 1;

  return {
    formId: `band-${params.preset}`,
    label: info.label,
    cols,
    rows,
    physicalWidthMm: parseFloat((cols * lattice.cellWidthMm).toFixed(1)),
    physicalHeightMm: parseFloat((rows * lattice.cellHeightMm).toFixed(1)),
    innerPerimeterMm: parseFloat(targetMm.toFixed(1)),
    neutralPerimeterMm: parseFloat(beadedLengthMm.toFixed(1)),
    seamStatus: isCrochet ? 'continuous-odd-spiral' : 'flat-open',
    seamNote: `Target ${targetMm} mm − ${params.claspAllowanceMm} mm clasp + ${curvatureCompMm.toFixed(1)} mm curvature ease = ${beadedLengthMm.toFixed(1)} mm beaded body.`,
    closureInstructions: isCrochet
      ? [
          `Pre-string all ${(cols * rows).toLocaleString()} beads in reverse order (see 1D Bead-Crochet Stringing List).`,
          `Finish both rope ends with 2 rounds of beadless slip-stitch decreases and glue into end caps / cones.`,
        ]
      : [
          `Attach slide-on end tubes, ribbon clamps, or beaded toggle loops sized for ${params.claspAllowanceMm} mm total hardware.`,
          `Reinforce the first and last 3 rows with an extra pass of thread before attaching jump rings.`,
        ],
    recommended3DGeometry: isCrochet ? 'Crochet Rope (Helical)' : 'Ring / Band',
  };
}

/**
 * Cabochon / Rivoli Peyote Bezel calculator.
 * Verified formula: N_start = even_floor(pi * (D_cab + 1.3) / 1.3) for 11/0 Delicas.
 */
export function calculateCabochonBezel(params: {
  diameterMm: number;
  material: BeadMaterial;
}): WrappedFormResult {
  const spec = BEAD_SPECS[params.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const pitch = spec.heightMm || 1.3;
  let startCount = Math.floor((Math.PI * (params.diameterMm + pitch)) / pitch);
  if (startCount % 2 !== 0) startCount -= 1;
  startCount = Math.max(16, startCount);

  return {
    formId: `bezel-${params.diameterMm}mm`,
    label: `${params.diameterMm} mm Cabochon / Rivoli Bezel`,
    cols: startCount,
    rows: 8,
    physicalWidthMm: parseFloat((startCount * pitch).toFixed(1)),
    physicalHeightMm: parseFloat((8 * spec.widthMm * 0.85).toFixed(1)),
    innerPerimeterMm: parseFloat((Math.PI * params.diameterMm).toFixed(1)),
    neutralPerimeterMm: parseFloat((Math.PI * (params.diameterMm + pitch)).toFixed(1)),
    seamStatus: 'seamless-even',
    seamNote: `Start ring of ${startCount} beads (rows 1 & 2 combined) for a ${params.diameterMm} mm round stone.`,
    closureInstructions: [
      `String ${startCount} ${params.material} beads and join into a ring.`,
      `Weave 2 rounds of even-count tubular peyote (with step-up) in ${params.material}.`,
      `Front & Back cinch: add 2 rounds of 15/0 round seed beads on the back, insert the ${params.diameterMm} mm cabochon/rivoli, then add 2 rounds of 15/0s on the front pulling snug.`,
    ],
    recommended3DGeometry: 'Ring / Band',
  };
}

/**
 * JBead-style Bead Crochet Engine:
 * Converts a 2D flat draft (cols = circumference C, rows = height H) into:
 *  - Reversed 1D linear stringing sequence (last strung = first crocheted)
 *  - Minimal-period repeat detection
 *  - Run-length encoded color-run stringing list (e.g., "3A, 2B, 1C")
 */
export function generateBeadCrochetStringingList(
  gridData: string[],
  cols: number,
  rows: number,
  colorToSymbol: Record<string, string>
): CrochetStringingResult {
  const EMPTY = EMPTY_BEAD_COLOR;
  const seq: string[] = [];

  // Draft row 0 is top of canvas; crocheting works bottom-up, so stringing is top-down (reversed crochet order)
  for (let r = 0; r < rows; r++) {
    for (let c = cols - 1; c >= 0; c--) {
      const col = gridData[r * cols + c];
      if (col && col !== EMPTY) {
        seq.push(col);
      }
    }
  }

  const total = seq.length;
  if (total === 0) {
    return {
      sequence: [],
      repeatLength: 0,
      repeatCount: 0,
      runs: [],
      summaryLine: 'Empty pattern — paint beads to generate stringing sequence.',
      totalBeads: 0,
    };
  }

  // Minimal-period repeat detection: prefer exact divisors, then allow partial final repeat
  let period = total;
  const checkPeriod = (p: number) => {
    for (let i = p; i < total; i++) {
      if (seq[i] !== seq[i % p]) return false;
    }
    return true;
  };
  for (let p = 1; p <= Math.floor(total / 2); p++) {
    if (total % p === 0 && checkPeriod(p)) {
      period = p;
      break;
    }
  }
  if (period === total) {
    for (let p = 1; p <= Math.floor(total / 2); p++) {
      if (total % p !== 0 && checkPeriod(p)) {
        period = p;
        break;
      }
    }
  }

  const repeatCount = Math.floor(total / period);
  const remainder = total % period;
  const unitSeq = seq.slice(0, period);

  // Run-length encode the unit repeat
  const runs: Array<{ color: string; symbol: string; count: number }> = [];
  for (const color of unitSeq) {
    const sym = colorToSymbol[color] || '?';
    if (runs.length > 0 && runs[runs.length - 1].color === color) {
      runs[runs.length - 1].count += 1;
    } else {
      runs.push({ color, symbol: sym, count: 1 });
    }
  }

  const runText = runs.map((r) => `${r.count}${r.symbol}`).join(', ');
  const summaryLine =
    repeatCount > 1 || (period < total && remainder > 0)
      ? remainder === 0
        ? `Repeat (${period} beads) × ${repeatCount} times: ${runText}`
        : `Repeat (${period} beads) × ${(total / period).toFixed(2)} cycles (${repeatCount} full + ${remainder} beads): ${runText}`
      : `Full sequence (${total} beads): ${runText}`;

  return {
    sequence: seq,
    repeatLength: period,
    repeatCount,
    runs,
    summaryLine,
    totalBeads: total,
  };
}

/**
 * Craft-accurate Word Chart generator:
 * - Peyote: combines Rows 1 & 2 into alternating foundation pass, then snakes boustrophedon.
 * - Bead Crochet: delegates to reversed 1D stringing list + repeat notation.
 * - Brick / Loom / Square / RAW: row-by-row with proper direction arrows & multi-char symbols.
 */
export function generateCraftWordChart(
  gridData: string[],
  cols: number,
  rows: number,
  style: BeadingStyle,
  material: BeadMaterial
): WordChartResult {
  const EMPTY = EMPTY_BEAD_COLOR;
  const spec = BEAD_SPECS[material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const bpg = spec.beadsPerGram || 200;

  // Build color legend with multi-char symbols (A..Z, AA..ZZ)
  const countsMap = new Map<string, number>();
  for (const c of gridData) {
    if (c && c !== EMPTY) {
      countsMap.set(c, (countsMap.get(c) || 0) + 1);
    }
  }

  const colorToSymbol: Record<string, string> = {};
  const legend = Array.from(countsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([color, count], idx) => {
      const symbol = indexToSymbol(idx);
      colorToSymbol[color] = symbol;
      const grams = count / bpg;
      const gramsWithSpare = grams * 1.1; // +10% spare allowance
      const tubes = Math.max(1, Math.ceil(gramsWithSpare / 7.2));
      return {
        color,
        symbol,
        count,
        grams: parseFloat(grams.toFixed(2)),
        gramsWithSpare: parseFloat(gramsWithSpare.toFixed(2)),
        tubes,
      };
    });

  const s = style.toLowerCase();
  const rle = (arr: string[]) => {
    let first = -1;
    let last = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i] !== EMPTY) {
        if (first === -1) first = i;
        last = i;
      }
    }
    if (first === -1) return '';
    const segs: Array<{ sym: string; count: number; isGap?: boolean }> = [];
    for (let i = first; i <= last; i++) {
      const c = arr[i];
      if (!c || c === EMPTY) {
        if (segs.length && segs[segs.length - 1].isGap) {
          segs[segs.length - 1].count += 1;
        } else {
          segs.push({ sym: 'Skip', count: 1, isGap: true });
        }
        continue;
      }
      const sym = colorToSymbol[c];
      if (segs.length && !segs[segs.length - 1].isGap && segs[segs.length - 1].sym === sym) {
        segs[segs.length - 1].count += 1;
      } else {
        segs.push({ sym, count: 1 });
      }
    }
    return segs.map((x) => (x.isGap ? `(Skip ${x.count})` : `${x.count}${x.sym}`)).join(', ');
  };

  if (s.includes('crochet') || s.includes('cobra')) {
    const crochet = generateBeadCrochetStringingList(gridData, cols, rows, colorToSymbol);
    const lines: string[] = [
      `Circumference: ${cols} beads around | Total Rounds: ${rows} | Total Beads: ${crochet.totalBeads}`,
      `Stringing Order (Top-Down / Reverse of Crochet Order):`,
      crochet.summaryLine,
    ];
    return { mode: 'crochet', lines, legend };
  }

  if (s.includes('peyote') || s.includes('cellini') || s.includes('bezel')) {
    const isTubularPeyote = s.includes('tubular') || s.includes('cellini') || s.includes('bezel');
    const lines: string[] = [];
    if (rows === 1) {
      const rowColors: string[] = [];
      for (let c = 0; c < cols; c++) rowColors.push(gridData[c]);
      const txt = rle(rowColors);
      if (txt) lines.push(`Row 1 (${isTubularPeyote ? 'Round 1 ↻' : '→'}): ${txt}`);
    } else if (rows >= 2) {
      // Combine Rows 1 & 2 (alternating foundation pass)
      const combined: string[] = [];
      for (let c = 0; c < cols; c++) {
        combined.push(gridData[0 * cols + c]);
        combined.push(gridData[1 * cols + c]);
      }
      const txt = rle(combined);
      if (txt) lines.push(`Row 1 & 2 (Foundation Stringing ${isTubularPeyote ? '↻' : '→'}): ${txt}`);
    }
    for (let r = 2; r < rows; r++) {
      const rowColors: string[] = [];
      for (let c = 0; c < cols; c++) rowColors.push(gridData[r * cols + c]);
      // Tubular rounds always travel in one continuous direction; only flat peyote reverses alternate rows
      const rev = !isTubularPeyote && r % 2 === 0;
      if (rev) rowColors.reverse();
      const txt = rle(rowColors);
      if (txt) {
        const dirLabel = isTubularPeyote ? '↻' : rev ? '←' : '→';
        lines.push(`${isTubularPeyote ? 'Round' : 'Row'} ${r + 1} (${dirLabel}): ${txt}`);
      }
    }
    return { mode: 'peyote', lines, legend };
  }

  const isBrick = s.includes('brick');
  const isRaw = s.includes('raw') || s.includes('right-angle');
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    const rowColors: string[] = [];
    for (let c = 0; c < cols; c++) rowColors.push(gridData[r * cols + c]);
    const rev = (isBrick || isRaw) && r % 2 === 1;
    if (rev) rowColors.reverse();
    const txt = rle(rowColors);
    if (txt) {
      const prefix = isBrick && r === 0 ? 'Row 1 (Ladder Base →)' : `Row ${r + 1} (${rev ? '←' : '→'})`;
      lines.push(`${prefix}: ${txt}`);
    }
  }
  return { mode: isBrick ? 'brick' : isRaw ? 'raw' : 'loom-square', lines, legend };
}

/** Generate lossless vector SVG of the flat bead pattern with physical aspect ratio & stagger */
const SAFE_SVG_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;

function sanitizeSvgColor(color: string): string {
  return SAFE_SVG_COLOR_RE.test(color.trim()) ? color.trim() : '#94a3b8';
}

export interface SvgExportOptions {
  background?: 'light' | 'dark' | 'transparent';
  showCenterCrosshairs?: boolean;
  showSymbols?: boolean;
  rowOffsets?: Record<number, number>;
  colStart?: number;
  colEnd?: number;
}

export function exportPatternToSvg(
  gridData: string[],
  cols: number,
  rows: number,
  style: BeadingStyle,
  material: BeadMaterial,
  options?: SvgExportOptions
): string {
  const EMPTY = EMPTY_BEAD_COLOR;
  const lattice = getStitchLattice(style, material);
  const spec = BEAD_SPECS[material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const scale = 12; // px per mm
  const bw = lattice.cellWidthMm * scale;
  const bh = lattice.cellHeightMm * scale;
  const pad = 20;
  const colStart = Math.max(0, options?.colStart ?? 0);
  const colEnd = Math.min(cols, options?.colEnd ?? cols);
  const sliceCols = Math.max(1, colEnd - colStart);
  const width = Math.ceil(sliceCols * bw + bw + pad * 2);
  const height = Math.ceil(rows * bh + bh + pad * 2);
  const bgMode = options?.background ?? 'light';
  const strokeColor = bgMode === 'dark' ? '#1e293b' : '#475569';
  const shapeRx =
    spec.shape === 'round'
      ? Math.min(bw, bh) * 0.42
      : spec.shape === 'two-hole' || spec.shape === 'crystal'
      ? 1.2
      : 2.2;

  const colorToSym = new Map<string, string>();
  if (options?.showSymbols) {
    let idx = 0;
    for (const c of gridData) {
      if (c && c !== EMPTY && !colorToSym.has(c)) {
        colorToSym.set(c, indexToSymbol(idx++));
      }
    }
  }

  const rects: string[] = [];
  const symbols: string[] = [];
  for (let r = 0; r < rows; r++) {
    const customRowShift = options?.rowOffsets?.[r] ?? 0;
    for (let c = colStart; c < colEnd; c++) {
      const rawColor = gridData[r * cols + c];
      if (!rawColor || rawColor === EMPTY) continue;
      const color = sanitizeSvgColor(rawColor);
      const localC = c - colStart;
      let x = pad + localC * bw + customRowShift * bw;
      let y = pad + r * bh;
      let w = Math.max(1, bw - 1);
      let h = Math.max(1, bh - 1);
      let transform = '';

      if (lattice.offsetAxis === 'col-half-drop' && c % 2 === 1) {
        y += bh * 0.5;
      } else if (lattice.offsetAxis === 'row-half-drop' && r % 2 === 1) {
        x += bw * 0.5;
      } else if (lattice.offsetAxis === 'helical') {
        x += ((r * 0.5) % 1) * bw;
      } else if (lattice.offsetAxis === 'paired-tilt') {
        const angle = c % 2 === 0 ? -14 : 14;
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        transform = ` transform="rotate(${angle} ${cx.toFixed(1)} ${cy.toFixed(1)})"`;
      } else if (lattice.offsetAxis === 'raw-unit') {
        const isHorizontal = (r + c) % 2 === 0;
        if (isHorizontal) {
          h = Math.max(1, h * 0.72);
          y += (bh - 1 - h) * 0.5;
        } else {
          w = Math.max(1, w * 0.72);
          x += (bw - 1 - w) * 0.5;
        }
      }

      rects.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${shapeRx.toFixed(1)}" fill="${color}" stroke="${strokeColor}" stroke-width="0.6"${transform}/>`
      );

      if (options?.showSymbols) {
        const sym = colorToSym.get(rawColor);
        if (sym) {
          const cx = x + w * 0.5;
          const cy = y + h * 0.55;
          const fontSize = Math.max(6, Math.min(10, Math.min(w, h) * 0.55));
          symbols.push(
            `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-weight="700" font-size="${fontSize.toFixed(1)}" fill="#0f172a" stroke="#ffffff" stroke-width="0.35" paint-order="stroke">${sym}</text>`
          );
        }
      }
    }
  }

  const bgRect =
    bgMode === 'transparent'
      ? ''
      : `
  <rect width="100%" height="100%" fill="${bgMode === 'dark' ? '#0f172a' : '#ffffff'}"/>`;

  let crosshairs = '';
  if (options?.showCenterCrosshairs) {
    const midX = pad + (sliceCols * bw) / 2;
    const midY = pad + (rows * bh) / 2;
    crosshairs = `
  <g stroke="#ef4444" stroke-width="1" stroke-dasharray="4 3" opacity="0.75">
    <line x1="${midX.toFixed(1)}" y1="${pad - 6}" x2="${midX.toFixed(1)}" y2="${(height - pad + 6).toFixed(1)}"/>
    <line x1="${pad - 6}" y1="${midY.toFixed(1)}" x2="${(width - pad + 6).toFixed(1)}" y2="${midY.toFixed(1)}"/>
  </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${bgRect}
  <g>${rects.join('')}</g>${symbols.length ? `
  <g>${symbols.join('')}</g>` : ''}${crosshairs}
</svg>`;
}
