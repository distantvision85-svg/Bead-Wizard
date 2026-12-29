import React, { useRef, useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { AppState } from '../types';
import { detectPlatform } from '../utils/platform';
import { useHaptics } from '../utils/haptics';
import { 
  ChevronLeft, 
  ChevronRight, 
  Settings2, 
  Grid, 
  Rotate3d, 
  Undo, 
  Redo, 
  Paintbrush, 
  Eraser, 
  PaintBucket, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Compass, 
  Palette, 
  Trash2,
  Check,
  Plus,
  ArrowRightLeft,
  Wand2,
  Pipette,
  Move,
  Type,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Sparkles,
  X
} from 'lucide-react';
import { FastGridCanvas } from './FastGridCanvas';
const Simulation3D = lazy(() => import('./Simulation3D').then((m) => ({ default: m.Simulation3D })));
import { getStitchLattice, indexToSymbol } from '../utils/wrappingEngine';
import { CatalogBead, loadBeadCatalog, matchHexToCatalogBead } from '../data/beadCatalog';
import { stampTextOntoGrid, shiftGridWrap } from '../utils/pixelFont';
import { getContrastTextColor } from '../utils/colorContrast';

interface CanvasAreaProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  undoStackLength: number;
  redoStackLength: number;
  handleUndo: () => void;
  handleRedo: () => void;
  pushToUndo: (snapshot: string[]) => void;
  isModalOpen?: boolean;
}

const STAGE_THEMES = {
  slate: { name: 'Cosmic Slate', bg: 'bg-slate-900/90', border: 'border-slate-800', accent: 'rgba(255,255,255,0.06)', dot: '#334155' },
  amber: { name: 'Amber Artisan', bg: 'bg-[#18120e]/95', border: 'border-[#302115]', accent: 'rgba(217,119,6,0.07)', dot: '#452b1a' },
  emerald: { name: 'Jade Forge', bg: 'bg-[#091510]/95', border: 'border-[#123020]', accent: 'rgba(16,185,129,0.05)', dot: '#132f21' },
  cobalt: { name: 'Indigo Aura', bg: 'bg-[#0b0c1b]/95', border: 'border-[#1b1c3c]', accent: 'rgba(99,102,241,0.07)', dot: '#222554' },
  ebony: { name: 'Obsidian Noir', bg: 'bg-[#030305]/98', border: 'border-[#15151b]', accent: 'rgba(255,255,255,0.03)', dot: '#1e1e24' },
};

export const CanvasArea: React.FC<CanvasAreaProps> = ({ 
  state, 
  setState,
  undoStackLength,
  redoStackLength,
  handleUndo,
  handleRedo,
  pushToUndo,
  isModalOpen = false
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stageScrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const draggingCustomColorRef = useRef<string | null>(null);
  
  const [settingsOpen, setSettingsOpen] = useState(false);
  
  // Custom interactive workspace sandbox states
  const [gridZoom, setGridZoom] = useState<number>(1.1); // Dynamic zoom multiplier
  const [brushMode, setBrushMode] = useState<'draw' | 'erase' | 'bucket' | 'replace' | 'pipette' | 'pan'>('draw'); // active paint brush
  const [isPainting, setIsPainting] = useState(false); // click-and-hold drag-paint tracking
  const [gridTheme, setGridTheme] = useState<'slate' | 'amber' | 'emerald' | 'cobalt' | 'ebony'>('slate'); // Backdrop sandbox styling
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number; color: string } | null>(null);
  const [symmetryMode, setSymmetryMode] = useState<'off' | 'horizontal' | 'vertical' | 'quad'>('off');
  const [textStampOpen, setTextStampOpen] = useState(false);
  const [textStampValue, setTextStampValue] = useState('');
  const [showBeadBorders, setShowBeadBorders] = useState(true); // Bead border visibility
  const [showRulers, setShowRulers] = useState(true);
  const [isPanning, setIsPanning] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [catalog, setCatalog] = useState<CatalogBead[]>([]);
  const [activeRowTracker, setActiveRowTracker] = useState<number | null>(null); // Current row highlighter
  const [platform] = useState(detectPlatform());
  const haptics = useHaptics(state.enableHaptics);

  useEffect(() => {
    loadBeadCatalog().then(setCatalog);
  }, []);

  // Memoize bead counts & colorblind symbols to avoid O(N) filtering on every cell hover
  const { colorCounts, colorSymbols } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of state.gridData) {
      if (c && c !== 'rgba(255,255,255,0.05)') {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    const symbols = new Map<string, string>();
    let idx = 0;
    counts.forEach((_, hex) => {
      symbols.set(hex, indexToSymbol(idx++));
    });
    return { colorCounts: counts, colorSymbols: symbols };
  }, [state.gridData]);

  // Memoize nearest catalog SKU for each palette color
  const paletteSkuMap = useMemo(() => {
    const map = new Map<string, { code: string; name: string; hex: string }>();
    if (catalog.length === 0) return map;
    for (const hex of state.palette) {
      const m = matchHexToCatalogBead(hex, catalog, { excludeDiscontinued: true });
      if (m) {
        map.set(hex, { code: m.bead.code, name: m.bead.name, hex: m.bead.hex });
      }
    }
    return map;
  }, [state.palette, catalog]);

  const handleSnapPaletteToSkus = () => {
    if (catalog.length === 0) return;
    pushToUndo(state.gridData);
    const remap = new Map<string, string>();
    const nextPalette: string[] = [];
    for (const hex of state.palette) {
      const m = matchHexToCatalogBead(hex, catalog, { excludeDiscontinued: true });
      const snapped = m ? m.bead.hex : hex;
      remap.set(hex, snapped);
      if (!nextPalette.includes(snapped)) nextPalette.push(snapped);
    }
    setState(s => ({
      ...s,
      sourceImage: null,
      palette: nextPalette,
      activeColor: remap.get(s.activeColor) || s.activeColor,
      gridData: s.gridData.map(c => remap.get(c) || c),
    }));
  };

  const handleRemovePaletteColor = (colorToRemove: string) => {
    if (state.palette.length <= 2) return;
    setState(s => {
      const nextPalette = s.palette.filter(c => c !== colorToRemove);
      return {
        ...s,
        sourceImage: null,
        palette: nextPalette,
        activeColor: s.activeColor === colorToRemove ? nextPalette[0] : s.activeColor,
      };
    });
  };

  // Stop drag-painting & panning when mouse releases anywhere on screen & handle hotkeys
  useEffect(() => {
    const handleMouseUpGlobal = () => {
      setIsPainting(false);
      setIsPanning(false);
      panStartRef.current = null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      // Global Ctrl/Cmd+Z & Ctrl+Y are handled in App.tsx (avoid double-firing)
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Single-letter toggles
      const k = e.key.toLowerCase();
      if (k === 'b') setBrushMode('draw');
      if (k === 'e') setBrushMode('erase');
      if (k === 'f') setBrushMode('bucket');
      if (k === 'w') setBrushMode('replace');
      if (k === 'i') setBrushMode('pipette');
      if (k === 'h' || k === 'v') setBrushMode('pan');
      if (k === 'm') setSymmetryMode(s => s === 'off' ? 'horizontal' : s === 'horizontal' ? 'vertical' : s === 'vertical' ? 'quad' : 'off');
    };

    window.addEventListener('mouseup', handleMouseUpGlobal);
    window.addEventListener('touchend', handleMouseUpGlobal);
    window.addEventListener('pointerup', handleMouseUpGlobal);
    window.addEventListener('touchcancel', handleMouseUpGlobal);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mouseup', handleMouseUpGlobal);
      window.removeEventListener('touchend', handleMouseUpGlobal);
      window.removeEventListener('pointerup', handleMouseUpGlobal);
      window.removeEventListener('touchcancel', handleMouseUpGlobal);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleUndo, handleRedo, isModalOpen]);

  // Non-passive wheel listener so Ctrl/Cmd+Wheel zooms the bead grid without triggering browser zoom
  useEffect(() => {
    const el = stageScrollRef.current;
    if (!el) return;
    const onWheelNative = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        setGridZoom(prev => Math.max(0.4, Math.min(3.0, parseFloat((prev + delta).toFixed(1)))));
      }
    };
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNative);
  }, [state.viewMode]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 150;
      scrollRef.current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  // Safe Paint Engine: handles individual clicking or click-and-drag hover painting
  const handleBeadPaint = (index: number, force = false) => {
    if (!force && !isPainting) return;

    let nextColor = state.activeColor;
    if (brushMode === 'erase') {
      nextColor = 'rgba(255,255,255,0.05)';
    }

    setState(s => {
      const newGrid = [...s.gridData];
      
      // Calculate indices & apply 4-way symmetry (Off / H / V / Quad)
      const cols = s.cols;
      const rows = s.rows;
      const r = Math.floor(index / cols);
      const c = index % cols;
      const targets = new Set<number>([index]);
      if (symmetryMode === 'horizontal' || symmetryMode === 'quad') {
        targets.add(r * cols + (cols - 1 - c));
      }
      if (symmetryMode === 'vertical' || symmetryMode === 'quad') {
        targets.add((rows - 1 - r) * cols + c);
      }
      if (symmetryMode === 'quad') {
        targets.add((rows - 1 - r) * cols + (cols - 1 - c));
      }

      let changed = false;
      targets.forEach((idx) => {
        if (idx >= 0 && idx < newGrid.length && newGrid[idx] !== nextColor) {
          newGrid[idx] = nextColor;
          changed = true;
        }
      });

      if (!changed) return s;
      
      haptics.light();

      return { 
        ...s, 
        sourceImage: null, // Freeze to editable grid
        gridData: newGrid 
      };
    });
  };

  const startPainting = (index: number) => {
    if (brushMode === 'pan') return;
    
    if (brushMode === 'pipette') {
      const color = state.gridData[index];
      if (color !== 'rgba(255,255,255,0.05)') {
        setState(s => ({
          ...s,
          activeColor: color,
          palette: s.palette.includes(color) ? s.palette : [...s.palette, color]
        }));
        setBrushMode('draw');
      }
      return;
    }

    pushToUndo(state.gridData);
    setIsPainting(true);

    if (brushMode === 'bucket') {
      triggerFloodFill(index);
    } else if (brushMode === 'replace') {
      const targetColor = state.gridData[index];
      const nextColor = state.activeColor;
      if (targetColor !== nextColor) {
        setState(s => {
          const newGrid = s.gridData.map(c => c === targetColor ? nextColor : c);
          return { ...s, sourceImage: null, gridData: newGrid };
        });
      }
    } else {
      handleBeadPaint(index, true);
    }
  };

  // Recursive Flood Fill (Bucket Tool) mapping 4-way contiguous cells of matching color
  const triggerFloodFill = (startIndex: number) => {
    const cols = state.cols;
    const rows = state.rows;
    const targetColor = state.gridData[startIndex];
    const replacementColor = state.activeColor;

    if (targetColor === replacementColor) return;

    const gridSnap = [...state.gridData];
    const visited = new Set<number>();
    const queue: number[] = [startIndex];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);

      if (gridSnap[cur] === targetColor) {
        gridSnap[cur] = replacementColor;

        const r = Math.floor(cur / cols);
        const c = cur % cols;

        // Top
        if (r > 0) queue.push((r - 1) * cols + c);
        // Bottom
        if (r < rows - 1) queue.push((r + 1) * cols + c);
        // Left
        if (c > 0) queue.push(r * cols + (c - 1));
        // Right
        if (c < cols - 1) queue.push(r * cols + (c + 1));
      }
    }

    setState(s => ({
      ...s,
      sourceImage: null,
      gridData: gridSnap
    }));
  };

  // Wrap-around shift for centering seams on cylinders, lighter cases, and rings
  const handleShiftGrid = (dc: number, dr: number) => {
    pushToUndo(state.gridData);
    setState(s => ({
      ...s,
      sourceImage: null,
      gridData: shiftGridWrap(s.gridData, s.cols, s.rows, dc, dr)
    }));
  };

  // Stamp pixel-font lettering onto the center of the bead grid
  const handleStampText = () => {
    if (!textStampValue.trim()) return;
    pushToUndo(state.gridData);
    setState(s => ({
      ...s,
      sourceImage: null,
      gridData: stampTextOntoGrid(s.gridData, s.cols, s.rows, textStampValue, s.activeColor)
    }));
    setTextStampOpen(false);
    setTextStampValue('');
  };

  // Clear design workspace (2-click inline confirmation; undo is preserved)
  const handleClearWorkspace = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    pushToUndo(state.gridData);
    setState(s => ({
      ...s,
      sourceImage: null,
      gridData: Array(s.cols * s.rows).fill('rgba(255,255,255,0.05)')
    }));
    setConfirmClear(false);
  };

  const viewMode = state.viewMode || '2d';

  // Sizing parameters derived from physical bead × stitch lattice engine
  const lattice = getStitchLattice(state.style, state.material);
  const isHalfDropRow = lattice.offsetAxis === 'row-half-drop' || lattice.offsetAxis === 'helical';
  const isHalfDropCol = lattice.offsetAxis === 'col-half-drop';

  const baseBeadSize = 21; // base pixel size
  const clampedAspect = Math.max(0.55, Math.min(1.85, lattice.aspectRatio));
  const beadWidth = baseBeadSize * gridZoom;
  const beadHeight = (baseBeadSize / clampedAspect) * gridZoom;

  const isRound = state.material.includes('Round Seed') || state.material.includes('Preciosa');
  const isSpecialty = state.material.includes('Tila') || state.material.includes('Bugle');
  
  // Custom Material Shape styling
  const borderRadiusVal = isRound ? '9999px' : (isSpecialty ? '3px' : '1px');

  return (
    <section className="flex-1 flex flex-col relative h-full min-w-0" ref={containerRef}>
      {/* Dynamic Header Toolbar Row */}
      <div className="flex items-center justify-between mb-2 shrink-0 gap-2 overflow-x-auto sm:overflow-visible flex-nowrap sm:flex-wrap hide-scrollbar bg-white/[0.02] border border-white/5 p-1 px-2 rounded-xl">
        <div className="flex items-center gap-1.5 flex-nowrap sm:flex-wrap shrink-0">
          <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10 shrink-0">
            <button
              onClick={() => setState(s => ({ ...s, viewMode: '2d' }))}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode !== '3d'
                  ? 'bg-teal-600/40 text-teal-200 border border-teal-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Grid size={11} />
              <span>2D STITCH GRID</span>
            </button>
            
            <button
              onClick={() => setState(s => ({ ...s, viewMode: '3d' }))}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-teal-600/40 text-teal-200 border border-teal-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Rotate3d size={11} />
              <span>3D SIMULATION</span>
            </button>
          </div>

          {viewMode !== '3d' && (
          <>
          {/* History Undo/Redo Engine */}
          <div className="flex items-center bg-white/5 p-0.5 rounded-lg border border-white/10 shrink-0">
            <button
              onClick={handleUndo}
              disabled={undoStackLength === 0}
              className={`p-1.5 rounded-md transition-all flex items-center gap-1 justify-center ${
                undoStackLength > 0
                  ? 'text-teal-200 hover:bg-white/10 hover:text-white cursor-pointer active:scale-95'
                  : 'text-slate-600 cursor-not-allowed opacity-35'
              }`}
              title="Undo Last Action (Ctrl+Z)"
            >
              <Undo size={12} />
              <span className="text-[10px] font-extrabold tracking-wider px-0.5">UNDO</span>
            </button>

            <div className="w-[1px] h-3 bg-white/10 mx-0.5" />

            <button
              onClick={handleRedo}
              disabled={redoStackLength === 0}
              className={`p-1.5 rounded-md transition-all flex items-center gap-1 justify-center ${
                redoStackLength > 0
                  ? 'text-teal-200 hover:bg-white/10 hover:text-white cursor-pointer active:scale-95'
                  : 'text-slate-600 cursor-not-allowed opacity-35'
              }`}
              title="Redo Next Action (Ctrl+Y)"
            >
              <Redo size={12} />
              <span className="text-[10px] font-extrabold tracking-wider px-0.5">REDO</span>
            </button>
          </div>

          {/* Core Customize Paint Brushes */}
          <div className="flex items-center bg-white/5 p-0.5 rounded-lg border border-white/10 shrink-0">
            <button
              onClick={() => setSymmetryMode(s => s === 'off' ? 'horizontal' : s === 'horizontal' ? 'vertical' : s === 'vertical' ? 'quad' : 'off')}
              className={`p-1.5 px-2 rounded-md transition-all flex items-center gap-1.5 font-bold text-[10px] cursor-pointer ${
                symmetryMode !== 'off'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Cycle Symmetry: Off → Horizontal → Vertical → 4-Way Quad (M)"
            >
              <ArrowRightLeft size={12} />
              <span className="hidden sm:inline">
                {symmetryMode === 'off' ? 'SYMMETRY' : symmetryMode === 'horizontal' ? 'MIRROR H' : symmetryMode === 'vertical' ? 'MIRROR V' : 'QUAD 4×'}
              </span>
            </button>
            
            <div className="w-[1px] h-3 bg-white/10 mx-0.5" />
            
            <button
              onClick={() => setBrushMode('pan')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'pan'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Pan / Move Grid (H or V)"
            >
              <Move size={12} />
              <span className="hidden sm:inline">PAN</span>
            </button>
            <button
              onClick={() => setBrushMode('draw')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'draw'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Draw Brush"
            >
              <Paintbrush size={12} />
              <span className="hidden sm:inline">BRUSH</span>
            </button>
            <button
              onClick={() => setBrushMode('erase')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'erase'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Erase Mode"
            >
              <Eraser size={12} />
              <span className="hidden sm:inline">ERASER</span>
            </button>
            <button
              onClick={() => setBrushMode('bucket')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'bucket'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Flood Fill Container"
            >
              <PaintBucket size={12} />
              <span className="hidden sm:inline">FLOOD FILL</span>
            </button>
            <button
              onClick={() => setBrushMode('replace')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'replace'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Replace Global Color"
            >
              <Wand2 size={12} />
              <span className="hidden sm:inline">REPLACE ALL</span>
            </button>
            <button
              onClick={() => setBrushMode('pipette')}
              className={`p-1.5 px-2.5 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                brushMode === 'pipette'
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Color Picker (Eyedropper)"
            >
              <Pipette size={12} />
              <span className="hidden sm:inline">PICK COLOR</span>
            </button>
            <div className="w-[1px] h-3 bg-white/10 mx-0.5" />
            <button
              onClick={() => setTextStampOpen(v => !v)}
              className={`p-1.5 px-2 rounded-md transition-all flex items-center gap-1 font-bold text-[10px] cursor-pointer ${
                textStampOpen
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-500/20 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              title="Stamp 5×5 Pixel Text / Initials onto Grid"
            >
              <Type size={12} />
              <span className="hidden md:inline">TEXT</span>
            </button>
          </div>

          {/* Wrap-Around Seam Shift (Cylinders, Lighter Cases, Chokers) */}
          <div className="flex items-center bg-white/5 p-0.5 rounded-lg border border-white/10 shrink-0" title="Wrap-Around Pattern Shift (Seam Alignment)">
            <button type="button" aria-label="Wrap shift left" onClick={() => handleShiftGrid(-1, 0)} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded cursor-pointer" title="Wrap Shift Left"><ArrowLeft size={12} /></button>
            <button type="button" aria-label="Wrap shift right" onClick={() => handleShiftGrid(1, 0)} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded cursor-pointer" title="Wrap Shift Right"><ArrowRight size={12} /></button>
            <button type="button" aria-label="Wrap shift up" onClick={() => handleShiftGrid(0, -1)} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded cursor-pointer" title="Wrap Shift Up"><ArrowUp size={12} /></button>
            <button type="button" aria-label="Wrap shift down" onClick={() => handleShiftGrid(0, 1)} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded cursor-pointer" title="Wrap Shift Down"><ArrowDown size={12} /></button>
          </div>
          </>
          )}
        </div>

        {/* Viewport Zoom & HUD controls (2D mode only) */}
        {viewMode !== '3d' && (
        <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10 shrink-0">
          <button
            onClick={() => setGridZoom(prev => Math.max(0.4, parseFloat((prev - 0.1).toFixed(1))))}
            className="p-1 px-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded transition-all cursor-pointer"
            aria-label="Zoom out 2D grid"
            title="Zoom Out Grid"
          >
            <ZoomOut size={12} />
          </button>
          <span className="text-[10px] font-mono text-teal-300 w-11 text-center font-extrabold">
            {Math.round(gridZoom * 100)}%
          </span>
          <button
            onClick={() => setGridZoom(prev => Math.min(3.0, parseFloat((prev + 0.1).toFixed(1))))}
            className="p-1 px-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded transition-all cursor-pointer"
            aria-label="Zoom in 2D grid"
            title="Zoom In Grid"
          >
            <ZoomIn size={12} />
          </button>
          <div className="w-[1px] h-3 bg-white/10" />
          <button
            onClick={() => setGridZoom(1.1)}
            className="p-1 px-2 text-[9px] font-bold text-slate-400 hover:text-white hover:bg-white/5 rounded transition-all cursor-pointer flex items-center gap-1"
            title="Fit Screen Zoom preset"
          >
            <Maximize2 size={10} />
            <span>RESET</span>
          </button>
        </div>
        )}
      </div>

      {textStampOpen && viewMode !== '3d' && (
        <div className="mb-2 flex items-center gap-2 bg-[#041e21]/95 border border-teal-500/30 rounded-xl px-3 py-2 shrink-0">
          <Type size={14} className="text-teal-300 shrink-0" />
          <input
            type="text"
            value={textStampValue}
            onChange={(e) => setTextStampValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleStampText(); }}
            placeholder="Type lettering (A-Z, 0-9, ♥) to stamp in active color..."
            className="flex-1 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-teal-400"
            maxLength={24}
            autoFocus
          />
          <button
            onClick={handleStampText}
            className="px-3 py-1 rounded-lg bg-teal-600/40 hover:bg-teal-600/60 border border-teal-500/40 text-teal-100 text-xs font-bold cursor-pointer"
          >
            Stamp
          </button>
          <button
            onClick={() => setTextStampOpen(false)}
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {viewMode === '3d' ? (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs font-mono text-teal-300 bg-[#0b0b0f] rounded-xl border border-white/5">Loading 3D Simulation...</div>}>
          <Simulation3D state={state} setState={setState} />
        </Suspense>
      ) : (
        <div 
          ref={stageScrollRef}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              setIsPainting(false);
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom: gridZoom };
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchStartRef.current) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const curDist = Math.hypot(dx, dy);
              if (pinchStartRef.current.dist > 0) {
                const ratio = curDist / pinchStartRef.current.dist;
                const nextZoom = Math.max(0.4, Math.min(3.0, parseFloat((pinchStartRef.current.zoom * ratio).toFixed(2))));
                setGridZoom(nextZoom);
              }
            }
          }}
          onTouchEnd={() => {
            pinchStartRef.current = null;
          }}
          onMouseDown={(e) => {
            if (brushMode === 'pan' && stageScrollRef.current) {
              setIsPanning(true);
              panStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                scrollLeft: stageScrollRef.current.scrollLeft,
                scrollTop: stageScrollRef.current.scrollTop,
              };
            }
          }}
          onMouseMove={(e) => {
            if (isPanning && panStartRef.current && stageScrollRef.current) {
              stageScrollRef.current.scrollLeft = panStartRef.current.scrollLeft - (e.clientX - panStartRef.current.x);
              stageScrollRef.current.scrollTop = panStartRef.current.scrollTop - (e.clientY - panStartRef.current.y);
            }
          }}
          className={`flex-1 ${STAGE_THEMES[gridTheme].bg} rounded-2xl relative overflow-auto shadow-inner border border-white/5 select-none transition-all duration-350 bg-radial ${
            brushMode === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
          style={{
            backgroundImage: state.gridVisible ? `radial-gradient(circle, ${STAGE_THEMES[gridTheme].dot} 1px, transparent 1px)` : 'none',
            backgroundSize: `${baseBeadSize * 1.5}px ${baseBeadSize * 1.5}px`,
          }}
        >
          {/* Main centering flex wrapper inside scroll boundaries */}
          <div className="min-w-full min-h-full w-max h-max flex p-8 relative shrink-0">
            
            {/* Grid + Optional Row/Column Index Rulers */}
            <div className="m-auto flex flex-col items-start">
              {showRulers && (
                <div
                  className="flex items-end mb-1"
                  style={{ paddingLeft: '40px', gap: '1px' }}
                  aria-hidden="true"
                >
                  {Array.from({ length: state.cols }, (_, c) => (
                    <div
                      key={c}
                      style={{ width: `${beadWidth}px` }}
                      className={`text-center font-mono leading-none select-none ${
                        (c + 1) % 5 === 0 || c === 0 ? 'text-[9px] text-teal-300 font-bold' : 'text-[8px] text-slate-500/70'
                      }`}
                    >
                      {(c + 1) % 5 === 0 || c === 0 ? c + 1 : '·'}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-start">
                {showRulers && (
                  <div
                    className="flex flex-col justify-start mr-1 pt-3"
                    style={{ width: '24px', gap: '1px' }}
                    aria-hidden="true"
                  >
                    {Array.from({ length: state.rows }, (_, r) => (
                      <div
                        key={r}
                        style={{ height: `${beadHeight}px` }}
                        className={`flex items-center justify-end pr-1 font-mono leading-none select-none ${
                          (r + 1) % 5 === 0 || r === 0 ? 'text-[9px] text-teal-300 font-bold' : 'text-[8px] text-slate-500/70'
                        }`}
                      >
                        {(r + 1) % 5 === 0 || r === 0 ? r + 1 : '·'}
                      </div>
                    ))}
                  </div>
                )}

            {/* High-DPI Canvas fast-path for >2,500 beads; DOM grid for <=2,500 beads */}
            <div className="relative overflow-hidden rounded-xl">
              {state.sourceImage && (
                <div
                  className="absolute inset-0 pointer-events-none transition-all duration-150 z-0"
                  style={{
                    backgroundImage: `url('${state.sourceImage}')`,
                    backgroundSize: state.fitMode === 'stretch' ? '100% 100%' : (state.fitMode || 'cover'),
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    opacity: state.overlayOpacity / 100,
                    filter: `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturation}%)`,
                    transform: `scale(${state.zoom}) translate(${state.panX}%, ${state.panY}%) rotate(${state.rotation}deg)`
                  }}
                />
              )}
              <div className="relative z-10">
            {state.cols * state.rows > 2500 ? (
              <FastGridCanvas
                cols={state.cols}
                rows={state.rows}
                gridData={state.gridData}
                beadWidth={beadWidth}
                beadHeight={beadHeight}
                isHalfDropRow={isHalfDropRow}
                isHalfDropCol={isHalfDropCol}
                isRound={isRound}
                showBeadBorders={showBeadBorders}
                activeRowTracker={activeRowTracker}
                emptyFill={STAGE_THEMES[gridTheme].accent}
                backgroundFill={gridTheme === 'ebony' ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.45)'}
                colorblindEnabled={Boolean(state.colorblindMode && state.colorblindMode !== 'none')}
                colorSymbols={colorSymbols}
                brushMode={brushMode}
                isPanning={isPanning}
                onStartPaint={startPainting}
                onDragPaint={(idx) => handleBeadPaint(idx)}
                onHoverCell={setHoveredCell}
              />
            ) : (
            <div 
              className="relative select-none shadow-2xl rounded-xl p-3 border border-white/5"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${state.cols}, ${beadWidth}px)`,
                gridTemplateRows: `repeat(${state.rows}, ${beadHeight}px)`,
                gap: '1px',
                paddingRight: `${12 + (isHalfDropRow ? Math.ceil(beadWidth * 0.5) : 0)}px`,
                paddingBottom: `${12 + (isHalfDropCol ? Math.ceil(beadHeight * 0.5) : 0)}px`,
                background: gridTheme === 'ebony' ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.45)',
                touchAction: brushMode === 'pan' ? 'auto' : 'none'
              }}
              onTouchMove={(e) => {
                if (!isPainting || e.touches.length !== 1) return;
                // e.preventDefault() isn't always reliable here without passive: false, but touchAction handles it
                const touch = e.touches[0];
                const target = document.elementFromPoint(touch.clientX, touch.clientY);
                if (target && target.classList.contains('bead')) {
                  const idxStr = target.getAttribute('data-index');
                  if (idxStr) {
                    const index = parseInt(idxStr, 10);
                    handleBeadPaint(index);
                    const rowIndex = Math.floor(index / state.cols);
                    const colIndex = index % state.cols;
                    const prevColor = state.gridData[index];
                    setHoveredCell({ r: rowIndex + 1, c: colIndex + 1, color: prevColor === 'rgba(255,255,255,0.05)' ? 'Empty' : prevColor });
                  }
                }
              }}
            >
              {state.gridData.map((color, i) => {
                const rowIndex = Math.floor(i / state.cols);
                const colIndex = i % state.cols;
                
                let transformStr = '';
                if (isHalfDropRow && rowIndex % 2 === 1) {
                  transformStr = `translateX(${(beadWidth * 0.5)}px)`;
                } else if (isHalfDropCol && colIndex % 2 === 1) {
                  transformStr = `translateY(${(beadHeight * 0.5)}px)`;
                }
                
                const isEmpty = color === 'rgba(255,255,255,0.05)';
                const currentBeadBg = isEmpty ? STAGE_THEMES[gridTheme].accent : color;
                
                // Row Tracking
                const isTrackedRow = activeRowTracker === null || activeRowTracker === rowIndex;
                
                return (
                  <div 
                    key={i}
                    data-index={i}
                    onMouseDown={() => startPainting(i)}
                    onTouchStart={(e) => {
                      // Note: We use touchstart on beads directly for the initial tap
                      if (e.touches.length === 1) startPainting(i);
                    }}
                    onMouseEnter={() => {
                      setHoveredCell({ r: rowIndex + 1, c: colIndex + 1, color: isEmpty ? 'Empty' : color });
                      handleBeadPaint(i);
                    }}
                    onMouseLeave={() => setHoveredCell(null)}
                    className={`bead ${brushMode === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'} pb-[1px] border select-none flex items-center justify-center ${
                      state.cols * state.rows <= 1500 ? 'hover:scale-115 active:scale-90 transition-all duration-75 hover:z-20' : ''
                    } ${
                      !isEmpty 
                        ? 'active shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.45),0_1.5px_2px_rgba(0,0,0,0.35)]' 
                        : ''
                    } ${!isTrackedRow ? 'opacity-20 saturate-50' : 'opacity-100'}`}
                    style={{ 
                      background: currentBeadBg,
                      transform: transformStr || undefined,
                      borderRadius: borderRadiusVal,
                      borderColor: !showBeadBorders ? 'transparent' : (isEmpty ? 'rgba(255,255,255,0.02)' : color + '9d')
                    }}
                  >
                    {!isEmpty && state.colorblindMode && state.colorblindMode !== 'none' && beadWidth >= 14 && (
                      <span
                        className="font-mono font-extrabold leading-none pointer-events-none select-none"
                        style={{
                          fontSize: `${Math.max(7, Math.min(11, Math.floor(beadWidth * 0.45)))}px`,
                          color: getContrastTextColor(color),
                        }}
                      >
                        {colorSymbols.get(color) || ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            )}
              </div>
            </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer control panel and expanded workspace status controls */}
      <div className={`glass-panel mt-2.5 flex flex-col shrink-0 relative w-full transition-all duration-300 ${settingsOpen ? 'max-h-[42vh] overflow-hidden' : 'h-[62px] overflow-hidden'}`}>
        
        {/* Row 1: Active Bead Palette & Sidebar Settings button */}
        <div className="flex items-center px-4 gap-3 h-[60px] shrink-0 w-full">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-extrabold tracking-widest text-[#93c5fd] uppercase">PALETTE</span>
            
            {/* Snap Palette to Real Catalog SKUs */}
            {catalog.length > 0 && (
              <button
                type="button"
                onClick={handleSnapPaletteToSkus}
                aria-label="Snap palette colors to nearest catalog bead SKUs"
                title="Snap all palette colors to nearest real bead catalog SKUs"
                className="px-1.5 py-1 bg-teal-500/15 hover:bg-teal-500/30 border border-teal-500/30 rounded-md text-[9px] font-bold text-teal-200 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Sparkles size={10} />
                <span className="hidden md:inline">SNAP SKUs</span>
              </button>
            )}

            {/* Custom Color Injector (replaces live drag color in-place to avoid palette bloat) */}
            <label 
              className="w-7 h-7 bg-white/5 border border-white/10 hover:border-teal-500/30 hover:bg-teal-500/10 rounded-md flex items-center justify-center cursor-pointer transition-colors relative"
              title="Add Custom Beading Color"
              aria-label="Add Custom Beading Color"
            >
              <Plus size={12} className="text-slate-300 hover:text-teal-300 pointer-events-none" />
              <input 
                type="color" 
                aria-label="Pick custom beading color"
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10" 
                value={state.activeColor.startsWith('#') ? state.activeColor : '#f87171'} 
                onChange={(e) => {
                  const newColor = e.target.value;
                  const prevDrag = draggingCustomColorRef.current;
                  draggingCustomColorRef.current = newColor;
                  setState(s => {
                    const base = prevDrag && prevDrag !== newColor
                      ? s.palette.filter(c => c !== prevDrag)
                      : s.palette;
                    const exists = base.includes(newColor);
                    const nextPalette = exists ? base : [...base, newColor];
                    return {
                      ...s,
                      activeColor: newColor,
                      palette: nextPalette
                    };
                  });
                }}
                onBlur={() => {
                  draggingCustomColorRef.current = null;
                }}
              />
            </label>

            {/* Touch-friendly Remove Active Swatch button */}
            {state.palette.length > 2 && state.palette.includes(state.activeColor) && (
              <button
                type="button"
                onClick={() => handleRemovePaletteColor(state.activeColor)}
                aria-label="Remove active color from palette"
                title="Remove active swatch from palette"
                className="w-7 h-7 bg-white/5 border border-white/10 hover:border-red-500/40 hover:bg-red-950/40 text-slate-400 hover:text-red-300 rounded-md flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
          
          <button 
            type="button"
            aria-label="Scroll palette left"
            onClick={() => scroll('left')}
            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-full transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>

          <div className="flex-1 overflow-hidden relative min-w-0">
            <div 
              ref={scrollRef}
              className="flex gap-1.5 overflow-x-auto hide-scrollbar px-1 py-1 w-full"
            >
              {state.palette.map(color => {
                const sku = paletteSkuMap.get(color);
                const tip = sku ? `${sku.code} • ${sku.name} (${color})` : color;
                const isSelected = state.activeColor === color;
                return (
                  <div key={color} className="relative group shrink-0">
                    <button
                      type="button"
                      onClick={() => setState(s => ({ ...s, activeColor: color }))}
                      aria-label={`Select color ${tip}`}
                      aria-pressed={isSelected}
                      className={`w-7 h-7 rounded-md border-2 cursor-pointer transition-transform block ${
                        isSelected ? 'border-teal-300 scale-110 shadow-md shadow-teal-500/20' : 'border-transparent hover:scale-105'
                      }`}
                      style={{ background: color }}
                      title={tip}
                    />
                    {state.palette.length > 2 && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleRemovePaletteColor(color); }}
                        aria-label={`Remove ${tip} from palette`}
                        title="Remove swatch"
                        className="hidden group-hover:flex focus:flex absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-900 border border-white/30 text-white items-center justify-center cursor-pointer z-20"
                      >
                        <X size={9} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button 
            type="button"
            aria-label="Scroll palette right"
            onClick={() => scroll('right')}
            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-full transition-colors shrink-0 cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>

          <div className="pl-2 flex shrink-0 border-l border-white/10 h-[30px] items-center gap-1.5 ml-1">
            <button 
              type="button"
              aria-label="Toggle Quick Workspace Controls"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen(!settingsOpen)}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${settingsOpen ? 'bg-teal-600/30 text-white border border-teal-500/30' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              title="Quick Workspace Controls"
            >
              <Settings2 size={15} />
            </button>
          </div>
        </div>

        {/* Row 2: Live Space coordinates and Dynamic Palette modifiers (visible when open) */}
        {settingsOpen && (
        <div className="flex-1 border-t border-white/10 bg-[#070617]/50 p-3 sm:p-4 space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between gap-4 flex-wrap text-xs text-slate-300">
            {/* Sandbox Theme Customizer */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider flex items-center gap-1">
                <Palette size={11} className="text-teal-400" />
                <span>Stage Ambient Background:</span>
              </span>
              <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/5">
                {(Object.keys(STAGE_THEMES) as Array<keyof typeof STAGE_THEMES>).map(themeKey => (
                  <button
                    key={themeKey}
                    onClick={() => setGridTheme(themeKey)}
                    className={`px-2 py-0.5 rounded text-[9px] font-bold tracking-wide transition-all ${
                      gridTheme === themeKey
                        ? 'bg-teal-600/40 text-teal-200 border border-teal-500/20'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    {STAGE_THEMES[themeKey].name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions Panel */}
            <div className="flex items-center gap-4">
              {/* Row Tracker */}
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 mr-1">Row Guide:</span>
                <button 
                  disabled={activeRowTracker === null || activeRowTracker <= 0}
                  onClick={() => setActiveRowTracker(prev => (prev ?? 0) - 1)}
                  className="px-2 py-0.5 bg-white/5 border border-white/10 rounded cursor-pointer hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed text-white"
                >
                  -
                </button>
                <span className="text-xs font-mono w-6 text-center font-bold text-teal-300">
                  {activeRowTracker === null ? '-' : activeRowTracker + 1}
                </span>
                <button
                  disabled={activeRowTracker !== null && activeRowTracker >= state.rows - 1} 
                  onClick={() => setActiveRowTracker(prev => prev === null ? 0 : prev + 1)}
                  className="px-2 py-0.5 bg-white/5 border border-white/10 rounded cursor-pointer hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed text-white"
                >
                  +
                </button>
                {activeRowTracker !== null && (
                  <button 
                    onClick={() => setActiveRowTracker(null)}
                    className="px-2 py-0.5 ml-1 bg-white/10 text-slate-300 border border-white/20 rounded cursor-pointer hover:bg-white/20 text-[10px] uppercase font-bold tracking-wider"
                  >
                    Off
                  </button>
                )}
              </div>
              
              <div className="w-[1px] h-4 bg-white/10" />

              <button 
                onClick={() => setShowBeadBorders(!showBeadBorders)}
                className={`px-2.5 py-1 rounded text-[10px] font-medium transition-all cursor-pointer border ${
                  showBeadBorders ? 'bg-teal-500/10 border-teal-500/30 text-teal-200' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                Outlines: {showBeadBorders ? 'Visible' : 'Hidden'}
              </button>

              <button 
                onClick={() => setShowRulers(r => !r)}
                className={`px-2.5 py-1 rounded text-[10px] font-medium transition-all cursor-pointer border ${
                  showRulers ? 'bg-teal-500/10 border-teal-500/30 text-teal-200' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                Rulers: {showRulers ? 'On' : 'Off'}
              </button>

              <button 
                onClick={() => setState(s => ({ ...s, gridVisible: !s.gridVisible }))}
                className={`px-2.5 py-1 rounded text-[10px] font-medium transition-all cursor-pointer border ${
                  state.gridVisible ? 'bg-teal-500/10 border-teal-500/30 text-teal-200' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                Grid lines: {state.gridVisible ? 'Visible' : 'Hidden'}
              </button>

              <button 
                onClick={handleClearWorkspace}
                className={`px-2.5 py-1 rounded text-[10px] font-medium transition-all cursor-pointer flex items-center gap-1 border ${
                  confirmClear
                    ? 'bg-red-600 text-white border-red-400 font-bold'
                    : 'bg-red-950/20 hover:bg-red-900/40 text-red-300 border-red-900/30 hover:border-red-500/40'
                }`}
                title="Wipe entire layout clean (undo available)"
              >
                <Trash2 size={11} />
                <span>{confirmClear ? 'Confirm Clear?' : 'Clear Grid'}</span>
              </button>

              {/* Keyboard Shortcuts Hint */}
              {!platform.isTouch && (
                <div className="hidden lg:flex items-center gap-1.5 ml-2 text-[10px] text-slate-500 font-mono tracking-tighter">
                  <span>[B]rush</span>
                  <span>[E]rase</span>
                  <span>[F]ill</span>
                  <span>[W]Replace</span>
                  <span>[I]Pick</span>
                  <span>[M]irror</span>
                  <span className="ml-2 font-bold text-slate-400">{platform.os === 'Mac' ? 'Cmd+Z' : 'Ctrl+Z'} Undo</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <div>
              <span>Stitch Style: <strong className="text-teal-300 font-semibold">{state.style}</strong></span>
              <span className="text-slate-600 px-2">|</span>
              <span>Weft Spacing: <strong className="text-teal-300 font-semibold">{state.spacing} mm</strong></span>
            </div>
            
            {/* Live-Coordinates Tooltip overlay readout */}
            {hoveredCell ? (
              <span className="bg-teal-950/30 px-3.5 py-0.5 rounded border border-teal-800/20 text-teal-200 animate-pulse-subtle">
                Row <strong className="font-bold text-white">{hoveredCell.r}</strong> Col <strong className="font-bold text-white">{hoveredCell.c}</strong>
                <span className="text-slate-500 px-1.5">•</span>
                Color: <span className="font-bold text-white">{hoveredCell.color.toUpperCase()}</span>
                {hoveredCell.color !== 'Empty' && (
                  <span className="text-[10px] text-teal-300 ml-1 font-normal opacity-90">
                    ({colorCounts.get(hoveredCell.color) || 0} beads{paletteSkuMap.get(hoveredCell.color) ? ` • ${paletteSkuMap.get(hoveredCell.color)!.code}` : ''})
                  </span>
                )}
              </span>
            ) : (
              <span className="text-slate-500 flex items-center gap-1.5 select-none">
                <Compass size={11} className="text-teal-500" />
                Hover cell for coordinate overlay
              </span>
            )}
          </div>
        </div>
        )}
      </div>
    </section>
  );
};
