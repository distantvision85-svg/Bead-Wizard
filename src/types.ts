export type BeadingStyle =
  // Core Off-Loom Peyote Family
  | 'Peyote Stitch (Flat)'
  | 'Peyote Stitch (Odd-Count Flat)'
  | 'Peyote Stitch (Two-Drop)'
  | 'Tubular Peyote (Even-Count)'
  | 'Tubular Peyote (Odd Spiral)'
  | 'Circular Peyote'
  | 'Cellini Spiral'
  // Brick / Comanche Family
  | 'Brick Stitch'
  | 'Tubular Brick Stitch'
  | 'Shaped Brick Stitch'
  // Herringbone / Ndebele Family
  | 'Herringbone'
  | 'Tubular Herringbone'
  | 'Twisted Herringbone'
  // Right-Angle Weave Family
  | 'Right-Angle Weave (RAW)'
  | 'Cubic RAW (CRAW)'
  | 'Prismatic RAW (PRAW)'
  // Orthogonal & Foundation Stitches
  | 'Square Stitch'
  | 'Ladder Stitch'
  | 'Loom Weaving'
  | 'No-Warp-Ends Loom (Mirrix)'
  // Netting & Spiral Ropes
  | 'Netting (Flat & Tubular)'
  | 'Huichol Netting'
  | 'Spiral Rope'
  | 'Russian Spiral'
  | 'Dutch Spiral'
  | 'St. Petersburg Chain'
  | 'Daisy Chain'
  // Fiber-Bead Hybrids
  | 'Bead Crochet'
  | 'Crochet Tube (6-around)'
  | 'Tubular Crochet (Cobra Stitch)'
  | 'Bead Crochet (Single Crochet Flat/Tube)'
  | 'Kumihimo (8/16-Warp)'
  // Bead Embroidery & Stringing
  | 'Bead Embroidery & Peyote Bezel'
  | 'Stringing & Wirework';

export type LogicEngine =
  | 'CIEDE2000 Perceptual (Catalog)'
  | 'K-Means Clustering (Precise)'
  | 'Edge Awareness'
  | 'Perceptual Mapping';

export type BeadMaterial =
  | 'Miyuki Delica 15/0'
  | 'Miyuki Delica 11/0'
  | 'Miyuki Delica 10/0'
  | 'Miyuki Delica 8/0'
  | 'Miyuki Round Seed 15/0'
  | 'Miyuki Round Seed 11/0'
  | 'Miyuki Round Seed 8/0'
  | 'Miyuki Round Seed 6/0'
  | 'Toho Treasures 11/0'
  | 'Toho Aiko 11/0'
  | 'Toho Demi-Round 11/0'
  | 'Toho Round Seed 15/0'
  | 'Toho Round Seed 11/0'
  | 'Toho Round Seed 8/0'
  | 'Toho Round Seed 6/0'
  | 'Preciosa Ornela 15/0'
  | 'Preciosa Ornela 11/0'
  | 'Preciosa Ornela 10/0'
  | 'Preciosa Ornela 8/0'
  | 'Preciosa Ornela 6/0'
  | 'Miyuki Tila 5x5mm'
  | 'Miyuki Half Tila'
  | 'Miyuki Quarter Tila'
  | 'Miyuki Bugle 3mm'
  | 'Miyuki Bugle 6mm'
  | 'Matubo SuperDuo 2.5x5mm'
  | 'Matubo MiniDuo 2x4mm'
  | 'Matubo GemDuo 8x5mm'
  | 'CzechMates Tile 6x6mm'
  | 'Preciosa Bicone 4mm'
  | 'Charlotte Cut 13/0'
  | 'Charlotte Cut 15/0';

export type StitchType = 'Full Wrap' | 'Half Stitch' | 'Picot Edge' | 'Zip-Up Seam' | 'Continuous Spiral';

export type SimulationGeometryMode =
  | 'Cylinder'
  | 'Stadium (Lighter)'
  | 'Ring / Band'
  | 'Crochet Rope (Helical)'
  | 'Flat Roll'
  | 'Board';

export type FinishFilterMode = 'all' | 'no-metallic' | 'opaque-only';

export interface SavedMotif {
  id: string;
  name: string;
  cols: number;
  rows: number;
  cells: string[];
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  style: BeadingStyle;
  beadCount: number;
  color: string;
}

export type AppScreen = 'splash' | 'dashboard' | 'editor' | 'create' | 'develop' | 'library' | 'handbook' | 'make';

export interface AppState {
  style: BeadingStyle;
  logicEngine: LogicEngine;
  spacing: number;
  sourceImage: string | null;
  /** Optional photo underlay kept after freezing pattern for manual cleanup tracing */
  traceOverlayImage?: string | null;
  activeColor: string;
  palette: string[];
  gridVisible: boolean;
  overlayOpacity: number;
  stitchType: StitchType;
  material: BeadMaterial;
  cols: number;
  rows: number;
  gridData: string[];
  // Image Editor and Crop Settings
  zoom: number;
  panX: number;
  panY: number;
  brightness: number;
  contrast: number;
  saturation: number;
  rotation: number; // 0, 90, 180, 270
  ditherMode?: 'none' | 'floyd-steinberg';
  despeckle?: boolean;
  maxColors?: number; // 2..32 for K-Means & quantization
  finishFilter?: FinishFilterMode;
  // Interactive Canvas & Layout Enhancements (v1.5.0)
  /** Per-row horizontal shift in bead widths (e.g. 0.5 for half-drop, -0.5, 1 for fringe stagger) */
  rowOffsets?: Record<number, number>;
  /** Currently spotlighted bead hex color ("Find / Highlight Bead") */
  highlightedColor?: string | null;
  /** Hide empty grid cells to preview shaped silhouettes */
  freeformMode?: boolean;
  /** Show subtle finish symbols (+ shiny/metallic, - luster, / transparent) on beads */
  showFinishBadges?: boolean;
  // 3D Simulation & Wrapping Mode
  viewMode?: '2d' | '3d';
  simulationGeometry?: SimulationGeometryMode;
  projectName?: string;
  targetFormLabel?: string;
  closureInstructions?: string[];
  // Global Settings and Unit System
  unitSystem?: 'metric' | 'imperial';
  tubularSpecMode?: 'dimensions' | 'coordinates';
  tubularTargetType?: 'inner' | 'outer';
  tubularTargetDiameter?: number; // stored in mm
  tubularTargetLength?: number; // stored in mm
  flatTargetWidth?: number; // target flat width in mm
  flatTargetLength?: number; // target flat height in mm
  autoSaveInterval?: '30s' | '1m' | '5m' | 'manual';
  themePreference?: string;
  exportDpi?: '150' | '300';
  exportFormat?: 'pdf' | 'png' | 'svg';
  exportIncludeSummary?: boolean;
  showArtisanTooltips?: boolean;
  calibrationOffset?: number; // stored in mm
  minSpacingBound?: number; // minimum range for the spacing slider (stored in mm)
  maxSpacingBound?: number; // maximum range for the spacing slider (stored in mm)
  presetSpacingPreference?: 'tight' | 'medium' | 'loose' | 'custom';
  fitMode?: 'cover' | 'contain' | 'stretch';
  highContrastMode?: boolean;
  uiDensity?: 'compact' | 'comfortable' | 'spacious';
  colorblindMode?: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  enableHaptics?: boolean;
  enableAudio?: boolean;
  snapTolerance?: 'off' | 'low' | 'medium' | 'high';
}

export interface BeadPhysicalSpec {
  /** Nominal outer diameter (mm) — preserved as `size` for backward compatibility */
  size: number;
  /** Outer diameter perpendicular to hole axis (mm) */
  widthMm: number;
  /** Length along hole axis (mm) */
  heightMm: number;
  /** Inner hole diameter (mm) */
  holeMm: number;
  /** Approximate beads per gram */
  beadsPerGram: number;
  defaultCols: number;
  defaultRows: number;
  brand: string;
  shape: 'cylinder' | 'round' | 'demi' | 'two-hole' | 'bugle' | 'crystal';
}

export const BEAD_SPECS: Record<BeadMaterial, BeadPhysicalSpec> = {
  'Miyuki Delica 15/0': { size: 1.3, widthMm: 1.3, heightMm: 1.0, holeMm: 0.65, beadsPerGram: 350, defaultCols: 45, defaultRows: 30, brand: 'Miyuki', shape: 'cylinder' },
  'Miyuki Delica 11/0': { size: 1.6, widthMm: 1.6, heightMm: 1.3, holeMm: 0.8, beadsPerGram: 200, defaultCols: 30, defaultRows: 20, brand: 'Miyuki', shape: 'cylinder' },
  'Miyuki Delica 10/0': { size: 2.2, widthMm: 2.2, heightMm: 1.7, holeMm: 1.0, beadsPerGram: 110, defaultCols: 24, defaultRows: 16, brand: 'Miyuki', shape: 'cylinder' },
  'Miyuki Delica 8/0': { size: 3.0, widthMm: 3.0, heightMm: 2.4, holeMm: 1.5, beadsPerGram: 30, defaultCols: 18, defaultRows: 12, brand: 'Miyuki', shape: 'cylinder' },
  'Miyuki Round Seed 15/0': { size: 1.5, widthMm: 1.5, heightMm: 1.0, holeMm: 0.7, beadsPerGram: 250, defaultCols: 40, defaultRows: 27, brand: 'Miyuki', shape: 'round' },
  'Miyuki Round Seed 11/0': { size: 2.0, widthMm: 2.0, heightMm: 1.3, holeMm: 0.8, beadsPerGram: 110, defaultCols: 28, defaultRows: 18, brand: 'Miyuki', shape: 'round' },
  'Miyuki Round Seed 8/0': { size: 3.0, widthMm: 3.0, heightMm: 2.1, holeMm: 1.1, beadsPerGram: 39, defaultCols: 18, defaultRows: 12, brand: 'Miyuki', shape: 'round' },
  'Miyuki Round Seed 6/0': { size: 4.5, widthMm: 4.5, heightMm: 3.3, holeMm: 1.5, beadsPerGram: 12, defaultCols: 14, defaultRows: 9, brand: 'Miyuki', shape: 'round' },
  'Toho Treasures 11/0': { size: 1.8, widthMm: 1.8, heightMm: 1.3, holeMm: 0.8, beadsPerGram: 186, defaultCols: 30, defaultRows: 20, brand: 'Toho', shape: 'cylinder' },
  'Toho Aiko 11/0': { size: 1.65, widthMm: 1.65, heightMm: 1.05, holeMm: 0.8, beadsPerGram: 186, defaultCols: 30, defaultRows: 20, brand: 'Toho', shape: 'cylinder' },
  'Toho Demi-Round 11/0': { size: 2.2, widthMm: 2.2, heightMm: 1.0, holeMm: 0.8, beadsPerGram: 186, defaultCols: 26, defaultRows: 20, brand: 'Toho', shape: 'demi' },
  'Toho Round Seed 15/0': { size: 1.5, widthMm: 1.5, heightMm: 1.0, holeMm: 0.45, beadsPerGram: 269, defaultCols: 40, defaultRows: 27, brand: 'Toho', shape: 'round' },
  'Toho Round Seed 11/0': { size: 2.2, widthMm: 2.2, heightMm: 1.5, holeMm: 0.8, beadsPerGram: 105, defaultCols: 24, defaultRows: 16, brand: 'Toho', shape: 'round' },
  'Toho Round Seed 8/0': { size: 3.0, widthMm: 3.0, heightMm: 2.2, holeMm: 1.0, beadsPerGram: 42, defaultCols: 18, defaultRows: 12, brand: 'Toho', shape: 'round' },
  'Toho Round Seed 6/0': { size: 4.0, widthMm: 4.0, heightMm: 3.1, holeMm: 1.2, beadsPerGram: 17, defaultCols: 14, defaultRows: 9, brand: 'Toho', shape: 'round' },
  'Preciosa Ornela 15/0': { size: 1.45, widthMm: 1.45, heightMm: 1.0, holeMm: 0.4, beadsPerGram: 625, defaultCols: 40, defaultRows: 27, brand: 'Preciosa', shape: 'round' },
  'Preciosa Ornela 11/0': { size: 2.1, widthMm: 2.1, heightMm: 1.4, holeMm: 0.65, beadsPerGram: 130, defaultCols: 26, defaultRows: 17, brand: 'Preciosa', shape: 'round' },
  'Preciosa Ornela 10/0': { size: 2.3, widthMm: 2.3, heightMm: 1.6, holeMm: 0.75, beadsPerGram: 91, defaultCols: 24, defaultRows: 16, brand: 'Preciosa', shape: 'round' },
  'Preciosa Ornela 8/0': { size: 3.0, widthMm: 3.0, heightMm: 2.1, holeMm: 0.85, beadsPerGram: 42, defaultCols: 18, defaultRows: 12, brand: 'Preciosa', shape: 'round' },
  'Preciosa Ornela 6/0': { size: 4.0, widthMm: 4.0, heightMm: 3.0, holeMm: 1.05, beadsPerGram: 13, defaultCols: 14, defaultRows: 9, brand: 'Preciosa', shape: 'round' },
  'Miyuki Tila 5x5mm': { size: 5.0, widthMm: 5.0, heightMm: 5.0, holeMm: 0.8, beadsPerGram: 12, defaultCols: 12, defaultRows: 8, brand: 'Miyuki', shape: 'two-hole' },
  'Miyuki Half Tila': { size: 2.5, widthMm: 5.0, heightMm: 2.3, holeMm: 0.8, beadsPerGram: 24, defaultCols: 22, defaultRows: 14, brand: 'Miyuki', shape: 'two-hole' },
  'Miyuki Quarter Tila': { size: 1.2, widthMm: 5.0, heightMm: 1.2, holeMm: 0.8, beadsPerGram: 46, defaultCols: 26, defaultRows: 18, brand: 'Miyuki', shape: 'two-hole' },
  'Miyuki Bugle 3mm': { size: 3.0, widthMm: 1.5, heightMm: 3.0, holeMm: 0.7, beadsPerGram: 80, defaultCols: 18, defaultRows: 12, brand: 'Miyuki', shape: 'bugle' },
  'Miyuki Bugle 6mm': { size: 6.0, widthMm: 1.7, heightMm: 6.0, holeMm: 0.8, beadsPerGram: 35, defaultCols: 10, defaultRows: 6, brand: 'Miyuki', shape: 'bugle' },
  'Matubo SuperDuo 2.5x5mm': { size: 5.0, widthMm: 5.0, heightMm: 2.5, holeMm: 0.8, beadsPerGram: 13, defaultCols: 14, defaultRows: 10, brand: 'Matubo', shape: 'two-hole' },
  'Matubo MiniDuo 2x4mm': { size: 4.0, widthMm: 4.0, heightMm: 2.0, holeMm: 0.8, beadsPerGram: 20, defaultCols: 18, defaultRows: 12, brand: 'Matubo', shape: 'two-hole' },
  'Matubo GemDuo 8x5mm': { size: 8.0, widthMm: 8.0, heightMm: 5.0, holeMm: 0.8, beadsPerGram: 5, defaultCols: 10, defaultRows: 8, brand: 'Matubo', shape: 'two-hole' },
  'CzechMates Tile 6x6mm': { size: 6.0, widthMm: 6.0, heightMm: 6.0, holeMm: 0.8, beadsPerGram: 4, defaultCols: 10, defaultRows: 6, brand: 'CzechMates', shape: 'two-hole' },
  'Preciosa Bicone 4mm': { size: 4.0, widthMm: 4.0, heightMm: 4.0, holeMm: 0.9, beadsPerGram: 14, defaultCols: 14, defaultRows: 10, brand: 'Preciosa Maxima', shape: 'crystal' },
  'Charlotte Cut 13/0': { size: 1.7, widthMm: 1.7, heightMm: 1.2, holeMm: 0.5, beadsPerGram: 280, defaultCols: 30, defaultRows: 20, brand: 'Preciosa', shape: 'round' },
  'Charlotte Cut 15/0': { size: 1.4, widthMm: 1.4, heightMm: 1.0, holeMm: 0.4, beadsPerGram: 420, defaultCols: 40, defaultRows: 27, brand: 'Preciosa', shape: 'round' },
};
