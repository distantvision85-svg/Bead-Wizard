import { simulateColorVision, detectColorVisionConflicts } from '../src/utils/colorVision';
import { applyImportedPatternToState, parseBeadWizardPatternJson } from '../src/utils/patternImport';
import { isNewerVersion } from '../src/utils/updateChecker';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getStitchLattice,
  calculateLighterCaseWrap,
  calculateRingWrap,
  generateBeadCrochetStringingList,
  generateCraftWordChart,
  exportPatternToSvg,
  indexToSymbol,
} from '../src/utils/wrappingEngine';
import {
  srgbToLab,
  deltaE2000,
  hexToRgbTuple,
  materialToCatalogFilter,
  getFinishBadge,
  matchHexToCatalogBead,
  CatalogBead,
} from '../src/data/beadCatalog';
import {
  computeShapeCells,
  extractSelectionMotif,
  rotateMotif90,
  flipMotifH,
  flipMotifV,
  stampMotifOntoGrid,
  splitColumnsIntoPanels,
  resizeGridPreservingBeads,
} from '../src/utils/patternTools';
import { stampTextOntoGrid, shiftGridWrap } from '../src/utils/pixelFont';
import { getClosestColor } from '../src/imageProcessor';
import { EMPTY_BEAD_COLOR, getContrastTextColor, isEmptyBead, countPaintedBeads } from '../src/utils/colorContrast';

test('indexToSymbol generates unique colorblind-safe symbols beyond Z', () => {
  assert.equal(indexToSymbol(0), 'A');
  assert.equal(indexToSymbol(25), 'Z');
  assert.equal(indexToSymbol(26), 'AA');
  assert.equal(indexToSymbol(27), 'AB');
});

test('getStitchLattice returns physically accurate lattice for Peyote, Brick, and Bead Crochet', () => {
  const peyote = getStitchLattice('Peyote Stitch (Flat)', 'Miyuki Delica 11/0');
  assert.equal(peyote.offsetAxis, 'col-half-drop');
  assert.equal(peyote.requiresEvenCols, true);
  assert.ok(peyote.cellWidthMm > 1.0 && peyote.cellHeightMm > 1.0);

  const brick = getStitchLattice('Brick Stitch', 'Miyuki Delica 11/0');
  assert.equal(brick.offsetAxis, 'row-half-drop');

  const crochet = getStitchLattice('Bead Crochet', 'Miyuki Round Seed 11/0');
  assert.equal(crochet.offsetAxis, 'helical');
  assert.equal(crochet.isCrochet, true);
  assert.equal(crochet.isTubular, true);
});

test('calculateLighterCaseWrap computes seamless even-count BIC J6 sleeve', () => {
  const bicResult = calculateLighterCaseWrap({
    model: 'bic-j6',
    material: 'Miyuki Delica 11/0',
    style: 'Tubular Peyote (Even-Count)',
  });
  assert.equal(bicResult.cols % 2, 0, 'Even tubular peyote must enforce even column count');
  assert.equal(bicResult.recommended3DGeometry, 'Stadium (Lighter)');
  assert.ok(bicResult.rows >= 20, 'Lighter height should produce >= 20 rows');
  assert.ok(bicResult.closureInstructions.length > 0);
});

test('calculateRingWrap computes US size 7 peyote ring band', () => {
  const ring = calculateRingWrap({
    sizeStandard: 'US',
    sizeValue: 7,
    bandWidthRows: 6,
    material: 'Miyuki Delica 11/0',
    style: 'Peyote Stitch (Flat)',
  });
  assert.equal(ring.rows, 6);
  assert.equal(ring.recommended3DGeometry, 'Ring / Band');
  assert.ok(ring.cols >= 30 && ring.cols <= 60);
});

test('generateBeadCrochetStringingList computes bead sequence and runs', () => {
  const grid = ['#111111', '#222222', '#333333', '#444444'];
  const seq = generateBeadCrochetStringingList(grid, 2, 2, {
    '#111111': 'A',
    '#222222': 'B',
    '#333333': 'C',
    '#444444': 'D',
  });
  assert.equal(seq.totalBeads, 4);
  assert.equal(seq.sequence.length, 4);
  assert.ok(seq.runs.length >= 1);
});

test('generateCraftWordChart computes RLE lines and +10% spare grams', () => {
  const grid = [...Array(100).fill('#ef4444'), ...Array(100).fill('#3b82f6')];
  const chart = generateCraftWordChart(grid, 20, 10, 'Peyote Stitch (Flat)', 'Miyuki Delica 11/0');
  assert.equal(chart.legend.length, 2);
  assert.ok(chart.legend[0].gramsWithSpare > chart.legend[0].grams);
  assert.ok(chart.lines.length >= 2);
});

test('exportPatternToSvg emits valid standalone SVG markup', () => {
  const svg = exportPatternToSvg(['#ef4444', '#3b82f6', '#ffffff', '#111827'], 2, 2, 'Loom Weaving', 'Miyuki Delica 11/0');
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('</svg>'));
});

test('CIEDE2000 deltaE2000 and catalog matching rank exact matches at deltaE ~ 0', () => {
  const labBlack = srgbToLab(17, 17, 17);
  const labWhite = srgbToLab(255, 255, 255);
  assert.equal(deltaE2000(labBlack, labBlack), 0);
  assert.ok(deltaE2000(labBlack, labWhite) > 50);

  const mockCatalog: CatalogBead[] = [
    {
      id: 'miyuki-delica-11-0-DB0010',
      brand: 'Miyuki',
      line: 'Delica',
      size: '11/0',
      code: 'DB-0010',
      name: 'Opaque Black',
      hex: '#111111',
      lab: labBlack,
      finish: 'opaque',
      odMm: 1.6,
      lenMm: 1.3,
      holeMm: 0.8,
      holes: 1,
      bpg: 200,
      durability: [1, 1, 1],
      discontinued: false,
    },
    {
      id: 'miyuki-delica-11-0-DB0200',
      brand: 'Miyuki',
      line: 'Delica',
      size: '11/0',
      code: 'DB-0200',
      name: 'Opaque White',
      hex: '#ffffff',
      lab: labWhite,
      finish: 'opaque',
      odMm: 1.6,
      lenMm: 1.3,
      holeMm: 0.8,
      holes: 1,
      bpg: 200,
      durability: [1, 1, 1],
      discontinued: false,
    },
  ];

  const match = matchHexToCatalogBead('#121212', mockCatalog);
  assert.ok(match);
  assert.equal(match.bead.code, 'DB-0010');
  assert.ok(match.deltaE < 2.0);
});

test('pixelFont stampTextOntoGrid stamps glyphs and shiftGridWrap is lossless', () => {
  const empty = Array(20 * 10).fill('rgba(255,255,255,0.05)');
  const stamped = stampTextOntoGrid(empty, 20, 10, 'HI', '#ff0000');
  const paintedCount = stamped.filter((c) => c === '#ff0000').length;
  assert.ok(paintedCount > 10, 'Stamping HI should paint glyph pixels');

  const shiftedRight = shiftGridWrap(stamped, 20, 10, 3, -2);
  const restored = shiftGridWrap(shiftedRight, 20, 10, -3, 2);
  assert.deepEqual(restored, stamped, 'Wrap-around shift and inverse shift must be lossless');
});

test('Tubular Peyote word chart never reverses rounds and 1-row Peyote emits 1 line', () => {
  const flatOneRow = generateCraftWordChart(
    ['#ef4444', '#3b82f6', '#22c55e', '#facc15'],
    4,
    1,
    'Peyote Stitch (Flat)',
    'Miyuki Delica 11/0'
  );
  assert.equal(flatOneRow.lines.length, 1);

  const grid = [
    '#ef4444', '#3b82f6',
    '#ef4444', '#3b82f6',
    '#ef4444', '#3b82f6',
    '#ef4444', '#3b82f6',
  ];
  const tubular = generateCraftWordChart(grid, 2, 4, 'Tubular Peyote (Even-Count)', 'Miyuki Delica 11/0');
  // Row 3 (index 2) and Row 4 (index 3) must both stay in forward order (1A, 1B) in tubular mode
  assert.ok(tubular.lines[1].includes('↻') && tubular.lines[1].endsWith('1A, 1B'));
  assert.ok(tubular.lines[2].includes('↻') && tubular.lines[2].endsWith('1A, 1B'));
});

test('shiftGridWrap handles negative offsets exceeding grid dimensions', () => {
  const grid = ['A', 'B', 'C', 'D', 'E', 'F'];
  const shifted = shiftGridWrap(grid, 3, 2, -10, -7);
  assert.equal(shifted.length, 6);
  assert.ok(shifted.every((cell) => cell !== undefined && cell !== 'rgba(255,255,255,0.05)'));
  const restored = shiftGridWrap(shifted, 3, 2, 10, 7);
  assert.deepEqual(restored, grid);
});

test('exportPatternToSvg supports Herringbone tilt, RAW orientation, and sanitizes colors', () => {
  const hbSvg = exportPatternToSvg(['#ef4444', '#3b82f6'], 2, 1, 'Herringbone', 'Miyuki Delica 11/0');
  assert.ok(hbSvg.includes('rotate(-14'), 'Herringbone SVG should tilt paired columns');

  const rawSvg = exportPatternToSvg(['#ef4444', '#3b82f6'], 2, 1, 'Right-Angle Weave (RAW)', 'Miyuki Delica 11/0');
  assert.ok(rawSvg.includes('<rect '), 'RAW SVG should emit valid bead rectangles');

  const unsafeSvg = exportPatternToSvg(['" onload="alert(1)'], 1, 1, 'Loom Weaving', 'Miyuki Delica 11/0');
  assert.ok(!unsafeSvg.includes('onload'), 'SVG color sanitization must reject attribute injection');
});

test('getClosestColor maps exact palette entries across all quantization engines', () => {
  const palette = ['#ef4444', '#3b82f6', '#22c55e'];
  for (const engine of [
    'CIEDE2000 Perceptual (Catalog)',
    'Perceptual Mapping',
    'K-Means Clustering (Precise)',
    'Edge Awareness',
    'Standard Euclidean',
  ]) {
    assert.equal(getClosestColor(239, 68, 68, palette, engine), '#ef4444');
  }
});

test('getContrastTextColor returns dark text on light beads and white text on dark beads', () => {
  assert.equal(getContrastTextColor('#ffffff'), '#0f172a');
  assert.equal(getContrastTextColor('#facc15'), '#0f172a');
  assert.equal(getContrastTextColor('#fff'), '#0f172a');
  assert.equal(getContrastTextColor('#030712'), '#ffffff');
  assert.equal(getContrastTextColor('#1e3a8a'), '#ffffff');
  assert.equal(getContrastTextColor('invalid'), '#ffffff');
});

test('countPaintedBeads excludes empty cells and counts painted beads accurately', () => {
  assert.equal(isEmptyBead(EMPTY_BEAD_COLOR), true);
  assert.equal(isEmptyBead(''), true);
  assert.equal(isEmptyBead('#ef4444'), false);
  const grid = [EMPTY_BEAD_COLOR, '#ef4444', '#ffffff', EMPTY_BEAD_COLOR, '#3b82f6'];
  assert.equal(countPaintedBeads(grid), 3);
});

test('hexToRgbTuple expands 3-digit hex and materialToCatalogFilter scopes SKU matching', () => {
  assert.deepEqual(hexToRgbTuple('#fff'), [255, 255, 255]);
  assert.deepEqual(hexToRgbTuple('#f0a'), [255, 0, 170]);
  assert.deepEqual(materialToCatalogFilter('Miyuki Delica 11/0'), { brand: 'Miyuki', line: 'Delica', size: '11/0' });
  assert.deepEqual(materialToCatalogFilter('Preciosa Bicone 4mm'), { brand: 'Preciosa Maxima', line: 'Bicone 5328', size: '4mm' });
  assert.equal(getFinishBadge('metallic'), '+');
  assert.equal(getFinishBadge('luster'), '-');
  assert.equal(getFinishBadge('transparent'), '/');
  assert.equal(getFinishBadge('opaque'), '');

  const labRed = srgbToLab(239, 68, 68);
  const catalog: CatalogBead[] = [
    {
      id: 'preciosa-bicone-red',
      brand: 'Preciosa Maxima',
      line: 'Bicone 5328',
      size: '4mm',
      code: 'BIC-RED',
      name: 'Siam Bicone',
      hex: '#ef4444',
      lab: labRed,
      finish: 'transparent',
      odMm: 4, lenMm: 4, holeMm: 0.9, holes: 1, bpg: 14, durability: [1, 1, 1], discontinued: false,
    },
    {
      id: 'miyuki-delica-red',
      brand: 'Miyuki',
      line: 'Delica',
      size: '11/0',
      code: 'DB-0723',
      name: 'Opaque Red',
      hex: '#e03c3c',
      lab: srgbToLab(224, 60, 60),
      finish: 'opaque',
      odMm: 1.6, lenMm: 1.3, holeMm: 0.8, holes: 1, bpg: 200, durability: [1, 1, 1], discontinued: false,
    },
  ];
  const matched = matchHexToCatalogBead('#ef4444', catalog, { material: 'Miyuki Delica 11/0', excludeDiscontinued: true });
  assert.ok(matched);
  assert.equal(matched.bead.code, 'DB-0723', 'Material filter must select Miyuki Delica over closer Preciosa Bicone');
});

test('word chart preserves interior empty gaps and crochet detector handles partial repeats', () => {
  const rowWithGap = ['#ef4444', '#ef4444', EMPTY_BEAD_COLOR, EMPTY_BEAD_COLOR, '#ef4444'];
  const chart = generateCraftWordChart(rowWithGap, 5, 1, 'Loom Weaving', 'Miyuki Delica 11/0');
  assert.ok(chart.lines[0].includes('(Skip 2)'), 'Interior empty cells must emit explicit Skip token');

  // 7 beads = repeat unit [A, B, C] x 2.33 cycles (non-divisor length)
  const rope = ['#111111', '#222222', '#333333', '#111111', '#222222', '#333333', '#111111'].reverse();
  const seq = generateBeadCrochetStringingList(rope, 7, 1, { '#111111': 'A', '#222222': 'B', '#333333': 'C' });
  assert.equal(seq.repeatLength, 3);
  assert.ok(seq.summaryLine.includes('cycles'));
});

test('exportPatternToSvg defaults to light ink-safe background and supports crosshairs & panel slices', () => {
  const grid = Array(20).fill('#ef4444');
  const lightSvg = exportPatternToSvg(grid, 10, 2, 'Loom Weaving', 'Miyuki Delica 11/0', {
    background: 'light',
    showCenterCrosshairs: true,
    showSymbols: true,
    colStart: 0,
    colEnd: 5,
  });
  assert.ok(lightSvg.includes('fill="#ffffff"'));
  assert.ok(lightSvg.includes('stroke="#ef4444"'));
  assert.ok(lightSvg.includes('<text '));

  const transparentSvg = exportPatternToSvg(grid, 10, 2, 'Loom Weaving', 'Miyuki Delica 11/0', {
    background: 'transparent',
  });
  assert.ok(!transparentSvg.includes('width="100%"'));
});

test('patternTools shape rasterizer, motif rotation/flip invariants, and loom panel splitting', () => {
  const line = computeShapeCells('line', 0, 0, 0, 4, false, 10, 10);
  assert.equal(line.length, 5);
  const rectOutline = computeShapeCells('rect', 1, 1, 3, 3, false, 10, 10);
  assert.equal(rectOutline.length, 8);
  const rectFilled = computeShapeCells('rect', 1, 1, 3, 3, true, 10, 10);
  assert.equal(rectFilled.length, 9);

  const grid = Array(16).fill(EMPTY_BEAD_COLOR);
  grid[0] = '#ef4444';
  grid[1] = '#3b82f6';
  const motif = extractSelectionMotif(grid, 4, 4, { r1: 0, c1: 0, r2: 1, c2: 1 });
  const rot4 = rotateMotif90(rotateMotif90(rotateMotif90(rotateMotif90(motif))));
  assert.deepEqual(rot4.cells, motif.cells, '4x 90-degree rotations must be identity');
  assert.deepEqual(flipMotifH(flipMotifH(motif)).cells, motif.cells);
  assert.deepEqual(flipMotifV(flipMotifV(motif)).cells, motif.cells);

  const stamped = stampMotifOntoGrid(Array(16).fill(EMPTY_BEAD_COLOR), 4, 4, motif, 2, 2);
  assert.equal(stamped[2 * 4 + 2], '#ef4444');
  assert.equal(stamped[2 * 4 + 3], '#3b82f6');

  const panels = splitColumnsIntoPanels(100, 40);
  assert.equal(panels.length, 3);
  assert.equal(panels[0].colStart, 0);
  assert.equal(panels[panels.length - 1].colEnd, 100);
});

test('resizeGridPreservingBeads preserves painted beads across expansion and contraction', () => {
  const original = Array(4 * 3).fill(EMPTY_BEAD_COLOR);
  original[0] = '#ef4444'; // (r=0, c=0)
  original[1 * 4 + 2] = '#3b82f6'; // (r=1, c=2)
  original[2 * 4 + 3] = '#10b981'; // (r=2, c=3)

  const expanded = resizeGridPreservingBeads(original, 4, 3, 6, 5);
  assert.equal(expanded.length, 30);
  assert.equal(expanded[0], '#ef4444');
  assert.equal(expanded[1 * 6 + 2], '#3b82f6');
  assert.equal(expanded[2 * 6 + 3], '#10b981');
  assert.equal(expanded[4 * 6 + 5], EMPTY_BEAD_COLOR);

  const shrunk = resizeGridPreservingBeads(expanded, 6, 5, 3, 2);
  assert.equal(shrunk.length, 6);
  assert.equal(shrunk[0], '#ef4444');
  assert.equal(shrunk[1 * 3 + 2], '#3b82f6');
});

test('isNewerVersion compares semantic versions accurately', () => {
  assert.equal(isNewerVersion('1.6.4', '1.6.3'), true);
  assert.equal(isNewerVersion('v2.0.0', '1.9.9'), true);
  assert.equal(isNewerVersion('1.6.4', '1.6.4'), false);
  assert.equal(isNewerVersion('1.6.2', '1.6.4'), false);
  assert.equal(isNewerVersion('1.10.0', '1.9.5'), true);
});

test('colorVision simulates protanopia/deuteranopia/tritanopia and flags low-contrast red/green pairs', () => {
  assert.equal(simulateColorVision('#ef4444', 'none'), '#ef4444');
  const simRed = simulateColorVision('#dc2626', 'deuteranopia');
  const simGreen = simulateColorVision('#16a34a', 'deuteranopia');
  assert.notEqual(simRed, '#dc2626');
  assert.notEqual(simGreen, '#16a34a');

  const conflicts = detectColorVisionConflicts(['#b91c1c', '#15803d', '#ffffff'], 'deuteranopia', 80);
  assert.ok(conflicts.length >= 1, 'Expected red/green conflict under deuteranopia');
});

test('parseBeadWizardPatternJson validates dimensions and extracts palette safely', () => {
  const validJson = JSON.stringify({
    cols: 4,
    rows: 4,
    style: 'Peyote Stitch (Flat)',
    material: 'Miyuki Delica 11/0',
    gridData: Array(16).fill('#3b82f6'),
  });
  const ok = parseBeadWizardPatternJson(validJson);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.patch.cols, 4);
    assert.equal(ok.patch.rows, 4);
    assert.ok(ok.patch.palette.includes('#3b82f6'));
  }

  const bad = parseBeadWizardPatternJson(JSON.stringify({ cols: 4, rows: 4, gridData: ['#fff'] }));
  assert.equal(bad.ok, false);
});

test('parseBeadWizardPatternJson sanitizes unknown styles/rowOffsets and clears stale metadata', () => {
  const res = parseBeadWizardPatternJson(JSON.stringify({
    cols: 4,
    rows: 4,
    style: 'Invalid Stitch Name',
    rowOffsets: { 0: 2, 1: 999, 99: 1, bad: 'NaN' },
    gridData: Array(16).fill('#ef4444'),
  }));
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.patch.style, undefined);
    assert.deepEqual(res.patch.rowOffsets, { 0: 2, 1: 4 });
    const next = applyImportedPatternToState(
      {
        style: 'Peyote Stitch (Flat)',
        logicEngine: 'CIEDE2000 Perceptual (Catalog)',
        spacing: 1.6,
        sourceImage: null,
        activeColor: '#ffffff',
        palette: ['#ffffff'],
        gridVisible: true,
        overlayOpacity: 40,
        material: 'Miyuki Delica 11/0',
        cols: 30,
        rows: 20,
        gridData: Array(600).fill('#ffffff'),
        zoom: 1,
        panX: 0,
        panY: 0,
        brightness: 100,
        contrast: 100,
        saturation: 100,
        rotation: 0,
        targetFormLabel: 'Old Lighter Case',
        projectName: 'Old Project',
        highlightedColor: '#ffffff',
      },
      res.patch
    );
    assert.equal(next.targetFormLabel, undefined);
    assert.equal(next.highlightedColor, null);
    assert.equal(next.projectName, 'Imported Pattern (4×4)');
  }
});
