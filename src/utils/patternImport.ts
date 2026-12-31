import { AppState, BEAD_SPECS, BeadMaterial, BeadingStyle, MAX_GRID_DIM, MIN_GRID_DIM } from '../types';
import { EMPTY_BEAD_COLOR } from './colorContrast';

export interface ImportedPatternPatch {
  cols: number;
  rows: number;
  gridData: string[];
  palette: string[];
  activeColor: string;
  style?: BeadingStyle;
  material?: BeadMaterial;
  rowOffsets?: Record<number, number>;
  targetFormLabel?: string;
  closureInstructions?: string[];
  projectName?: string;
}

export type PatternImportResult =
  | { ok: true; patch: ImportedPatternPatch }
  | { ok: false; error: string };

/**
 * Validates and parses an exported `.beadwizard.json` (or backup state JSON)
 * into a clean, safe partial AppState patch.
 */
export function parseBeadWizardPatternJson(rawText: string): PatternImportResult {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'File is not a valid JSON object.' };
    }

    // Support both standalone `.beadwizard.json` and studio backup `{ state: {...} }`
    const source =
      parsed.state && typeof parsed.state === 'object' && Array.isArray((parsed.state as Record<string, unknown>).gridData)
        ? (parsed.state as Record<string, unknown>)
        : parsed;

    const cols = Number(source.cols);
    const rows = Number(source.rows);
    if (
      !Number.isInteger(cols) ||
      !Number.isInteger(rows) ||
      cols < MIN_GRID_DIM ||
      cols > MAX_GRID_DIM ||
      rows < MIN_GRID_DIM ||
      rows > MAX_GRID_DIM
    ) {
      return {
        ok: false,
        error: `Grid dimensions must be integers between ${MIN_GRID_DIM} and ${MAX_GRID_DIM}.`,
      };
    }

    if (!Array.isArray(source.gridData) || source.gridData.length !== cols * rows) {
      return {
        ok: false,
        error: 'Grid bead data does not match the declared columns and rows.',
      };
    }

    const cleanGrid = source.gridData.map((cell) =>
      typeof cell === 'string' && cell.trim().length > 0 ? cell : EMPTY_BEAD_COLOR
    );

    const extractedColors = Array.from(
      new Set(cleanGrid.filter((c) => c !== EMPTY_BEAD_COLOR && c.startsWith('#')))
    );
    const declaredPalette = Array.isArray(source.palette)
      ? source.palette.filter((c): c is string => typeof c === 'string' && c.startsWith('#'))
      : [];
    const mergedPalette = Array.from(new Set([...declaredPalette, ...extractedColors])).slice(0, 50);
    const finalPalette = mergedPalette.length > 0 ? mergedPalette : ['#ef4444', '#facc15', '#3b82f6', '#ffffff', '#111827'];

    const material =
      typeof source.material === 'string' && source.material in BEAD_SPECS
        ? (source.material as BeadMaterial)
        : undefined;

    const VALID_STYLES = new Set<BeadingStyle>([
      'Peyote Stitch (Flat)',
      'Peyote Stitch (Odd-Count Flat)',
      'Peyote Stitch (Two-Drop)',
      'Tubular Peyote (Even-Count)',
      'Tubular Peyote (Odd Spiral)',
      'Circular Peyote',
      'Cellini Spiral',
      'Brick Stitch',
      'Tubular Brick Stitch',
      'Shaped Brick Stitch',
      'Herringbone',
      'Tubular Herringbone',
      'Twisted Herringbone',
      'Right-Angle Weave (RAW)',
      'Cubic RAW (CRAW)',
      'Prismatic RAW (PRAW)',
      'Square Stitch',
      'Ladder Stitch',
      'Loom Weaving',
      'No-Warp-Ends Loom (Mirrix)',
      'Netting (Flat & Tubular)',
      'Huichol Netting',
      'Spiral Rope',
      'Russian Spiral',
      'Dutch Spiral',
      'St. Petersburg Chain',
      'Daisy Chain',
      'Bead Crochet',
      'Crochet Tube (6-around)',
      'Tubular Crochet (Cobra Stitch)',
      'Bead Crochet (Single Crochet Flat/Tube)',
      'Kumihimo (8/16-Warp)',
      'Bead Embroidery & Peyote Bezel',
      'Stringing & Wirework',
    ]);

    const style =
      typeof source.style === 'string' && VALID_STYLES.has(source.style as BeadingStyle)
        ? (source.style as BeadingStyle)
        : undefined;

    let rowOffsets: Record<number, number> | undefined;
    if (source.rowOffsets && typeof source.rowOffsets === 'object' && !Array.isArray(source.rowOffsets)) {
      const sanitized: Record<number, number> = {};
      for (const [k, v] of Object.entries(source.rowOffsets as Record<string, unknown>)) {
        const rowNum = Number(k);
        const offsetNum = Number(v);
        if (Number.isInteger(rowNum) && rowNum >= 0 && rowNum < rows && Number.isFinite(offsetNum)) {
          sanitized[rowNum] = Math.max(-cols, Math.min(cols, offsetNum));
        }
      }
      if (Object.keys(sanitized).length > 0) {
        rowOffsets = sanitized;
      }
    }

    return {
      ok: true,
      patch: {
        cols,
        rows,
        gridData: cleanGrid,
        palette: finalPalette,
        activeColor: finalPalette[0],
        style,
        material,
        rowOffsets,
        targetFormLabel: typeof source.targetFormLabel === 'string' ? source.targetFormLabel : undefined,
        closureInstructions: Array.isArray(source.closureInstructions)
          ? source.closureInstructions.filter((x): x is string => typeof x === 'string')
          : undefined,
        projectName: typeof source.projectName === 'string' ? source.projectName : undefined,
      },
    };
  } catch {
    return { ok: false, error: 'Could not parse JSON pattern file.' };
  }
}

export function applyImportedPatternToState(prev: AppState, patch: ImportedPatternPatch): AppState {
  return {
    ...prev,
    cols: patch.cols,
    rows: patch.rows,
    gridData: patch.gridData,
    palette: patch.palette,
    activeColor: patch.activeColor,
    sourceImage: null,
    style: patch.style || prev.style,
    material: patch.material || prev.material,
    rowOffsets: patch.rowOffsets,
    highlightedColor: null,
    targetFormLabel: patch.targetFormLabel,
    closureInstructions: patch.closureInstructions,
    projectName: patch.projectName || patch.targetFormLabel || `Imported Pattern (${patch.cols}×${patch.rows})`,
  };
}
