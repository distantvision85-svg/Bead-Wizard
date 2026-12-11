export type BeadingStyle = 'Peyote Stitch (Flat)' | 'Brick Stitch' | 'Square Stitch' | 'Herringbone' | 'Crochet Tube (6-around)' | 'Tubular Crochet (Cobra Stitch)' | 'Loom Weaving' | 'Bead Crochet';
export type LogicEngine = 'K-Means Clustering (Precise)' | 'Edge Awareness' | 'Perceptual Mapping';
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
  | 'Miyuki Bugle 3mm'
  | 'Miyuki Bugle 6mm'
  | 'Charlotte Cut 13/0'
  | 'Charlotte Cut 15/0';
export type StitchType = 'Full Wrap' | 'Half Stitch' | 'Picot Edge';

export interface Project {
  id: string;
  name: string;
  style: BeadingStyle;
  beadCount: number;
  color: string;
}

export interface AppState {
  style: BeadingStyle;
  logicEngine: LogicEngine;
  spacing: number;
  sourceImage: string | null;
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
  // 3D Simulation Mode
  viewMode?: '2d' | '3d';
  simulationGeometry?: 'Cylinder' | 'Flat Roll' | 'Board';
  // Global Settings and Unit System
  unitSystem?: 'metric' | 'imperial';
  tubularSpecMode?: 'dimensions' | 'coordinates';
  tubularTargetType?: 'inner' | 'outer';
  tubularTargetDiameter?: number; // stored in mm
  tubularTargetLength?: number; // stored in mm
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

export const BEAD_SPECS: Record<BeadMaterial, { size: number; defaultCols: number; defaultRows: number }> = {
  'Miyuki Delica 15/0': { size: 1.3, defaultCols: 45, defaultRows: 30 },
  'Miyuki Delica 11/0': { size: 1.6, defaultCols: 30, defaultRows: 20 },
  'Miyuki Delica 10/0': { size: 2.2, defaultCols: 24, defaultRows: 16 },
  'Miyuki Delica 8/0': { size: 2.8, defaultCols: 18, defaultRows: 12 },
  'Miyuki Round Seed 15/0': { size: 1.5, defaultCols: 40, defaultRows: 27 },
  'Miyuki Round Seed 11/0': { size: 2.0, defaultCols: 28, defaultRows: 18 },
  'Miyuki Round Seed 8/0': { size: 3.0, defaultCols: 18, defaultRows: 12 },
  'Miyuki Round Seed 6/0': { size: 4.0, defaultCols: 14, defaultRows: 9 },
  'Toho Treasures 11/0': { size: 1.6, defaultCols: 30, defaultRows: 20 },
  'Toho Aiko 11/0': { size: 1.6, defaultCols: 30, defaultRows: 20 },
  'Toho Round Seed 15/0': { size: 1.5, defaultCols: 40, defaultRows: 27 },
  'Toho Round Seed 11/0': { size: 2.2, defaultCols: 24, defaultRows: 16 },
  'Toho Round Seed 8/0': { size: 3.0, defaultCols: 18, defaultRows: 12 },
  'Toho Round Seed 6/0': { size: 4.0, defaultCols: 14, defaultRows: 9 },
  'Preciosa Ornela 15/0': { size: 1.5, defaultCols: 40, defaultRows: 27 },
  'Preciosa Ornela 11/0': { size: 2.1, defaultCols: 26, defaultRows: 17 },
  'Preciosa Ornela 10/0': { size: 2.3, defaultCols: 24, defaultRows: 16 },
  'Preciosa Ornela 8/0': { size: 2.9, defaultCols: 18, defaultRows: 12 },
  'Preciosa Ornela 6/0': { size: 4.1, defaultCols: 14, defaultRows: 9 },
  'Miyuki Tila 5x5mm': { size: 5.0, defaultCols: 12, defaultRows: 8 },
  'Miyuki Half Tila': { size: 2.5, defaultCols: 22, defaultRows: 14 },
  'Miyuki Bugle 3mm': { size: 3.0, defaultCols: 18, defaultRows: 12 },
  'Miyuki Bugle 6mm': { size: 6.0, defaultCols: 10, defaultRows: 6 },
  'Charlotte Cut 13/0': { size: 1.7, defaultCols: 30, defaultRows: 20 },
  'Charlotte Cut 15/0': { size: 1.4, defaultCols: 40, defaultRows: 27 },
};
