import { idbDelete, idbGet, idbKeys, idbSet } from '../utils/offlineDb';
import type { BeadMaterial, FinishFilterMode } from '../types';

export type BeadFinish =
  | 'opaque'
  | 'transparent'
  | 'matte'
  | 'ab'
  | 'luster'
  | 'silver_lined'
  | 'color_lined'
  | 'dyed'
  | 'galvanized'
  | 'duracoat'
  | 'metallic'
  | 'picasso'
  | 'silk';

export interface CatalogBead {
  id: string;
  brand: string;
  line: string;
  size: string;
  code: string;
  name: string;
  hex: string;
  lab: [number, number, number];
  finish: BeadFinish;
  odMm: number;
  lenMm: number;
  holeMm: number;
  holes: number;
  bpg: number;
  /** Miyuki 1-4 scale: [fading, rubbing, dryClean], 1=Very High, 4=Low */
  durability: [number, number, number];
  discontinued: boolean;
}

interface RawColumnarCatalog {
  schemaVersion: string;
  generatedAt: string;
  attribution: string;
  count: number;
  tables: {
    brands: string[];
    lines: string[];
    sizes: string[];
    finishes: BeadFinish[];
  };
  items: Array<[
    string, number, number, number, string, string, string,
    number, number, number, number, number, number, number,
    number, number, number, number, number, number
  ]>;
}

const CATALOG_CACHE_KEY = 'bead-catalog-v1.5.0';
let cachedCatalog: CatalogBead[] | null = null;
let cachedMeta: { schemaVersion: string; attribution: string; count: number } | null = null;
let loadPromise: Promise<CatalogBead[]> | null = null;

function unpackColumnar(raw: RawColumnarCatalog): CatalogBead[] {
  const { brands, lines, sizes, finishes } = raw.tables;
  cachedMeta = {
    schemaVersion: raw.schemaVersion,
    attribution: raw.attribution,
    count: raw.count,
  };
  return raw.items.map((row) => ({
    id: row[0],
    brand: brands[row[1]] || 'Miyuki',
    line: lines[row[2]] || 'Delica',
    size: sizes[row[3]] || '11/0',
    code: row[4],
    name: row[5],
    hex: row[6],
    lab: [row[7], row[8], row[9]],
    finish: finishes[row[10]] || 'opaque',
    odMm: row[11],
    lenMm: row[12],
    holeMm: row[13],
    holes: row[14],
    bpg: row[15],
    durability: [row[16], row[17], row[18]],
    discontinued: row[19] === 1,
  }));
}

async function evictStaleCatalogCaches(): Promise<void> {
  try {
    const keys = await idbKeys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('bead-catalog-v') && k !== CATALOG_CACHE_KEY)
        .map((k) => idbDelete(k))
    );
  } catch {
    // Best-effort cleanup
  }
}

export async function loadBeadCatalog(): Promise<CatalogBead[]> {
  if (cachedCatalog && cachedCatalog.length > 0) return cachedCatalog;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const cachedRaw = await idbGet<RawColumnarCatalog>(CATALOG_CACHE_KEY);
    if (cachedRaw && Array.isArray(cachedRaw.items) && cachedRaw.items.length > 0) {
      cachedCatalog = unpackColumnar(cachedRaw);
      return cachedCatalog;
    }

    try {
      const resp = await fetch('./data/bead-catalog.json');
      if (resp.ok) {
        const raw = (await resp.json()) as RawColumnarCatalog;
        const unpacked = unpackColumnar(raw);
        if (unpacked.length > 0) {
          cachedCatalog = unpacked;
          void idbSet(CATALOG_CACHE_KEY, raw).then(() => evictStaleCatalogCaches());
          return cachedCatalog;
        }
      }
    } catch (err) {
      console.warn('Could not load bead-catalog.json:', err);
    }

    loadPromise = null;
    return [];
  })();

  return loadPromise;
}

export function getCatalogSync(): CatalogBead[] {
  return cachedCatalog || [];
}

export function getCatalogMeta() {
  return cachedMeta;
}

/** Convert sRGB (0-255) to CIE L*a*b* (D65 illuminant) */
export function srgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = lin(r);
  const gl = lin(g);
  const bl = lin(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Supports both 6-digit (#rrggbb) and 3-digit (#rgb) hex strings */
export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[a-f\d]{3}$/i.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  const m = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(clean);
  if (!m) return [0, 0, 0];
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

/**
 * Exact CIEDE2000 perceptual color difference (Sharma, Wu & Dalal 2005).
 */
export function deltaE2000(lab1: [number, number, number], lab2: [number, number, number]): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;
  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625))); // 25^7

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const h1p = C1p === 0 ? 0 : (Math.atan2(b1, a1p) * rad2deg + 360) % 360;
  const h2p = C2p === 0 ? 0 : (Math.atan2(b2, a2p) * rad2deg + 360) % 360;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * deg2rad);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;

  let Hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) Hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) Hbarp = (h1p + h2p + 360) / 2;
    else Hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((Hbarp - 30) * deg2rad) +
    0.24 * Math.cos(2 * Hbarp * deg2rad) +
    0.32 * Math.cos((3 * Hbarp + 6) * deg2rad) -
    0.2 * Math.cos((4 * Hbarp - 63) * deg2rad);

  const dTheta = 30 * Math.exp(-Math.pow((Hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 6103515625));
  const L50sq = Math.pow(Lbarp - 50, 2);
  const SL = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * deg2rad) * RC;

  return Math.sqrt(
    Math.pow(dLp / SL, 2) +
    Math.pow(dCp / SC, 2) +
    Math.pow(dHp / SH, 2) +
    RT * (dCp / SC) * (dHp / SH)
  );
}

/** Map an AppState BeadMaterial to exact catalog { brand, line, size } filters */
export function materialToCatalogFilter(material?: BeadMaterial | string): { brand?: string; line?: string; size?: string } {
  if (!material) return {};
  const m = material.trim();
  const sizeMatch = m.match(/(\d+\/0|\d+(?:\.\d+)?x\d+(?:\.\d+)?mm|\d+mm)/i);
  const size = sizeMatch ? sizeMatch[1] : undefined;

  if (m.startsWith('Miyuki Delica')) return { brand: 'Miyuki', line: 'Delica', size };
  if (m.startsWith('Miyuki Round Seed')) return { brand: 'Miyuki', line: 'Round', size };
  if (m.startsWith('Miyuki Half Tila')) return { brand: 'Miyuki', line: 'Half-Tila', size: '5x2.3mm' };
  if (m.startsWith('Miyuki Quarter Tila')) return { brand: 'Miyuki', line: 'Quarter-Tila', size: '5x1.2mm' };
  if (m.startsWith('Miyuki Tila')) return { brand: 'Miyuki', line: 'Tila', size: '5x5mm' };
  if (m.startsWith('Miyuki Bugle')) return { brand: 'Miyuki', line: 'Bugle', size };
  if (m.startsWith('Toho Treasures')) return { brand: 'Toho', line: 'Treasure', size };
  if (m.startsWith('Toho Aiko')) return { brand: 'Toho', line: 'Aiko', size };
  if (m.startsWith('Toho Demi-Round')) return { brand: 'Toho', line: 'Demi-Round', size };
  if (m.startsWith('Toho Round Seed')) return { brand: 'Toho', line: 'Round', size };
  if (m.startsWith('Preciosa Ornela')) return { brand: 'Preciosa', line: 'Rocaille', size };
  if (m.startsWith('Preciosa Bicone')) return { brand: 'Preciosa Maxima', line: 'Bicone 5328', size };
  if (m.startsWith('Charlotte Cut')) return { brand: 'Preciosa', line: 'Charlotte', size };
  if (m.startsWith('Matubo SuperDuo')) return { brand: 'Matubo', line: 'SuperDuo', size: '2.5x5mm' };
  if (m.startsWith('Matubo MiniDuo')) return { brand: 'Matubo', line: 'MiniDuo', size: '2x4mm' };
  if (m.startsWith('Matubo GemDuo')) return { brand: 'Matubo', line: 'GemDuo', size: '8x5mm' };
  if (m.startsWith('CzechMates Tile')) return { brand: 'CzechMates', line: 'Tile', size: '6x6mm' };
  return {};
}

export function beadMatchesFinishFilter(bead: CatalogBead, filter?: FinishFilterMode): boolean {
  if (!filter || filter === 'all') return true;
  if (filter === 'no-metallic') {
    return bead.finish !== 'metallic' && bead.finish !== 'galvanized' && bead.finish !== 'duracoat' && bead.finish !== 'ab';
  }
  if (filter === 'opaque-only') {
    return bead.finish === 'opaque' || bead.finish === 'matte' || bead.finish === 'picasso';
  }
  return true;
}

/** Compact appearance symbol for bead finish overlays (+ metallic/AB/shiny, - luster/silk, / translucent) */
export function getFinishBadge(finish: BeadFinish): '+' | '-' | '/' | '' {
  switch (finish) {
    case 'metallic':
    case 'galvanized':
    case 'duracoat':
    case 'ab':
    case 'silver_lined':
      return '+';
    case 'luster':
    case 'silk':
      return '-';
    case 'transparent':
      return '/';
    default:
      return '';
  }
}

function searchCatalogOnce(
  targetLab: [number, number, number],
  catalog: CatalogBead[],
  options: { brand?: string; line?: string; size?: string; excludeDiscontinued?: boolean; finishFilter?: FinishFilterMode }
): { bead: CatalogBead; deltaE: number } | null {
  let best: CatalogBead | null = null;
  let bestDe = Infinity;

  for (const bead of catalog) {
    if (options.excludeDiscontinued && bead.discontinued) continue;
    if (options.brand && bead.brand !== options.brand) continue;
    if (options.line && bead.line !== options.line) continue;
    if (options.size && bead.size !== options.size) continue;
    if (options.finishFilter && !beadMatchesFinishFilter(bead, options.finishFilter)) continue;

    // Guaranteed lower bound for CIEDE2000: SL <= 1.747, so |dL| / 1.75 <= deltaE2000
    if (best && Math.abs(targetLab[0] - bead.lab[0]) > bestDe * 1.75) continue;

    const de = deltaE2000(targetLab, bead.lab);
    if (de < bestDe) {
      bestDe = de;
      best = bead;
    }
  }
  return best ? { bead: best, deltaE: bestDe } : null;
}

/**
 * Find the closest real manufacturer bead SKU for any hex color using CIEDE2000.
 * When `material` is provided, filters by that material's brand/line/size first,
 * falling back gracefully to brand+line -> brand -> full catalog if a subset has no entries.
 */
export function matchHexToCatalogBead(
  hex: string,
  catalog: CatalogBead[],
  options?: {
    brand?: string;
    line?: string;
    size?: string;
    material?: BeadMaterial | string;
    excludeDiscontinued?: boolean;
    finishFilter?: FinishFilterMode;
  }
): { bead: CatalogBead; deltaE: number } | null {
  if (!catalog.length) return null;
  const [r, g, b] = hexToRgbTuple(hex);
  const targetLab = srgbToLab(r, g, b);

  const matFilter = options?.material ? materialToCatalogFilter(options.material) : {};
  const brand = options?.brand ?? matFilter.brand;
  const line = options?.line ?? matFilter.line;
  const size = options?.size ?? matFilter.size;
  const excludeDiscontinued = options?.excludeDiscontinued;
  const finishFilter = options?.finishFilter;

  // 1. Exact brand + line + size
  if (brand || line || size) {
    const exact = searchCatalogOnce(targetLab, catalog, { brand, line, size, excludeDiscontinued, finishFilter });
    if (exact) return exact;
  }
  // 2. Brand + line (any size)
  if (brand && line && size) {
    const byLine = searchCatalogOnce(targetLab, catalog, { brand, line, excludeDiscontinued, finishFilter });
    if (byLine) return byLine;
  }
  // 3. Brand only
  if (brand && (line || size)) {
    const byBrand = searchCatalogOnce(targetLab, catalog, { brand, excludeDiscontinued, finishFilter });
    if (byBrand) return byBrand;
  }
  // 4. Full catalog fallback
  return searchCatalogOnce(targetLab, catalog, { excludeDiscontinued, finishFilter });
}

/** Procedural CSS swatch styling (zero copyrighted swatch photos needed) */
export function getBeadSwatchBackground(hex: string, finish: BeadFinish): string {
  switch (finish) {
    case 'matte':
      return `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.14), transparent 60%), ${hex}`;
    case 'metallic':
    case 'galvanized':
    case 'duracoat':
      return `linear-gradient(135deg, rgba(255,255,255,0.55) 0%, ${hex} 42%, rgba(0,0,0,0.45) 100%)`;
    case 'ab':
      return `linear-gradient(135deg, rgba(255,100,200,0.35), rgba(100,230,255,0.35) 50%, rgba(255,240,120,0.3)), ${hex}`;
    case 'silver_lined':
      return `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.75) 12%, ${hex} 48%, rgba(0,0,0,0.25) 100%)`;
    case 'transparent':
      return `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.65), ${hex} 65%)`;
    case 'picasso':
      return `radial-gradient(circle at 25% 25%, rgba(60,40,20,0.45) 12%, transparent 25%), radial-gradient(circle at 75% 70%, rgba(45,30,15,0.4) 10%, transparent 22%), ${hex}`;
    case 'silk':
    case 'luster':
      return `linear-gradient(90deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.4) 45%, rgba(0,0,0,0.2) 100%), ${hex}`;
    default:
      return `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.38), transparent 45%), ${hex}`;
  }
}

export function getDurabilityWarning(bead: CatalogBead, highWearProject: boolean): string | null {
  const [fade, rub] = bead.durability;
  if (highWearProject && rub >= 4) {
    return `Low rub resistance (${fade}/${rub}/${bead.durability[2]}) — ${bead.finish.replace('_', ' ')} finish may wear on rings, lighter cases, or chokers. Consider Duracoat / PermaFinish or Opaque.`;
  }
  if (bead.finish === 'silk') {
    return 'Silk/Satin edges can abrade nylon thread — use FireLine or Wildfire.';
  }
  if (bead.discontinued) {
    return 'Discontinued manufacturer code — check stash or match an active substitute.';
  }
  return null;
}
