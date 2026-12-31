import { MIN_GRID_DIM, MAX_GRID_DIM } from '../types';
import { resizeGridPreservingBeads } from '../utils/patternTools';
import { EMPTY_BEAD_COLOR } from '../utils/colorContrast';
import { getStitchLattice } from '../utils/wrappingEngine';
import { OFFLINE_SAMPLE_IMAGE } from '../utils/sampleImage';
import React, { useEffect, useState } from 'react';
import { AppState, BeadingStyle, LogicEngine } from '../types';
import { BEADING_HANDBOOK } from '../beadHandbook';
import { 
  BookOpen, 
  Image as ImageIcon, 
  Sliders, 
  RotateCw, 
  RefreshCw, 
  Sparkles,
  Award,
  CircleDot,
  Layers,
  Ruler,
  Scale,
  Flame,
  Check,
  Lock,
  ChevronDown,
  ChevronRight
} from 'lucide-react';

interface LighterPreset {
  brand: string;
  name: string;
  diameter: number; // mm
  height: number; // mm
  type: 'flat' | 'cylinder';
  description: string;
}

const LIGHTER_PRESETS: LighterPreset[] = [
  { brand: 'Bic', name: 'Standard Classic Lighter', diameter: 22.0, height: 60.0, type: 'flat', description: 'Standard full-size Bic lighter wraps.' },
  { brand: 'Bic', name: 'Mini Lighter Pocket Size', diameter: 16.0, height: 44.0, type: 'flat', description: 'Compact mini Bic sleeve.' },
  { brand: 'Clipper', name: 'Classic Large Cylinder', diameter: 16.5, height: 62.0, type: 'cylinder', description: 'Cylindrical Clipper sleeve.' },
  { brand: 'Clipper', name: 'Pocket Micro Cylinder', diameter: 14.5, height: 48.0, type: 'cylinder', description: 'Pocket cylinder Clipper sleeve.' },
  { brand: 'Zippo', name: 'Classic Bottom Sleeve', diameter: 31.8, height: 36.5, type: 'flat', description: 'Classic bottom-half Zippo cover.' },
  { brand: 'Zippo', name: 'Classic Full Case Wrap', diameter: 31.8, height: 52.0, type: 'flat', description: 'Full tall height Zippo jacket.' },
];

interface SidebarLeftProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  pushToUndo?: (snapshot: string[]) => void;
}


export const SidebarLeft: React.FC<SidebarLeftProps> = ({ state, setState, pushToUndo }) => {
  const [activeTab, setActiveTab] = useState<'plan' | 'handbook'>('plan');
  const [colsDraft, setColsDraft] = useState<string>(String(state.cols));
  const [rowsDraft, setRowsDraft] = useState<string>(String(state.rows));

  useEffect(() => {
    setColsDraft(String(state.cols));
  }, [state.cols]);

  useEffect(() => {
    setRowsDraft(String(state.rows));
  }, [state.rows]);

  const commitColsDraft = () => {
    const parsed = parseInt(colsDraft, 10);
    const val = Number.isFinite(parsed)
      ? Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, parsed))
      : state.cols;
    setColsDraft(String(val));
    if (val === state.cols) return;
    pushToUndo?.(state.gridData);
    setState(s => ({
      ...s,
      cols: val,
      gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, val, s.rows),
    }));
  };

  const commitRowsDraft = () => {
    const parsed = parseInt(rowsDraft, 10);
    const val = Number.isFinite(parsed)
      ? Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, parsed))
      : state.rows;
    setRowsDraft(String(val));
    if (val === state.rows) return;
    pushToUndo?.(state.gridData);
    setState(s => ({
      ...s,
      rows: val,
      gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, s.cols, val),
    }));
  };
  const [openSections, setOpenSections] = useState<{ workflow: boolean; blueprint: boolean; image: boolean }>({
    workflow: true,
    blueprint: true,
    image: false,
  });
  const toggleSection = (key: 'workflow' | 'blueprint' | 'image') =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const focusSection = (key: 'workflow' | 'blueprint' | 'image') =>
    setOpenSections({ workflow: key === 'workflow', blueprint: key === 'blueprint', image: key === 'image' });

  const activeHandbook = BEADING_HANDBOOK[state.style] || BEADING_HANDBOOK['Peyote Stitch (Flat)'];

  // Safe configs & fallback values
  const unitSystem = state.unitSystem || 'metric';
  const tubularSpecMode = state.tubularSpecMode || 'coordinates';
  const tubularTargetType = state.tubularTargetType || 'outer';
  
  // Stored in mm
  const tubularTargetDiameter = state.tubularTargetDiameter !== undefined ? state.tubularTargetDiameter : 15.0; 
  const tubularTargetLength = state.tubularTargetLength !== undefined ? state.tubularTargetLength : 100.0;
  
  // Stored in mm
  const flatTargetWidth = state.flatTargetWidth !== undefined ? state.flatTargetWidth : 50.0;
  const flatTargetLength = state.flatTargetLength !== undefined ? state.flatTargetLength : 50.0;

  const minSpacingBound = state.minSpacingBound !== undefined ? state.minSpacingBound : 0.2;
  const maxSpacingBound = state.maxSpacingBound !== undefined ? state.maxSpacingBound : 3.0;

  const beadSize = Math.max(0.4, (state.spacing || 1.6) + (state.calibrationOffset || 0));

  // Conversion rates
  const INCH_TO_MM = 25.4;

  // Physical specs display values based on unit preference (cm for metric, inches for imperial)
  const isImperial = unitSystem === 'imperial';

  // Toggle unit system
  const handleUnitToggle = (sys: 'metric' | 'imperial') => {
    setState(s => ({ ...s, unitSystem: sys }));
  };

  // Toggle spec definition mode (bead count vs physical specs)
  const handleSpecModeToggle = (mode: 'dimensions' | 'coordinates') => {
    setState(s => {
      const nextState = { ...s, tubularSpecMode: mode };
      
      // If switching to physical specs, trigger initial math calculations
      if (mode === 'dimensions') {
        const lattice = getStitchLattice(s.style, s.material);
        const isTubular = lattice.isTubular;
        if (isTubular) {
          // Calculate cols based on diameter config
          let calcCols = s.cols;
          if (tubularTargetType === 'outer') {
            const circ = Math.PI * tubularTargetDiameter;
            calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
          } else {
            const circ = Math.PI * (tubularTargetDiameter + beadSize);
            calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
          }
          // Calculate rows based on target length
          const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(tubularTargetLength / beadSize)));
          return {
            ...nextState,
            cols: calcCols,
            rows: calcRows,
            gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, calcCols, calcRows)
          };
        } else {
          // Flat specs
          const calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetWidth / beadSize)));
          const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetLength / beadSize)));
          return {
            ...nextState,
            cols: calcCols,
            rows: calcRows,
            gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, calcCols, calcRows)
          };
        }
      }
      return nextState;
    });
  };

  // Tubular diameter slider/input update routine
  const handleTubularDiameterChange = (diamMm: number) => {
    const safeDiam = Math.max(2, Math.min(120, diamMm));
    setState(s => {
      let calcCols = s.cols;
      if (tubularTargetType === 'outer') {
        const circ = Math.PI * safeDiam;
        calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
      } else {
        const circ = Math.PI * (safeDiam + beadSize);
        calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
      }
      return {
        ...s,
        tubularTargetDiameter: safeDiam,
        cols: calcCols,
        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, calcCols, s.rows)
      };
    });
  };

  // Tubular length slider/input update routine
  const handleTubularLengthChange = (lengthMm: number) => {
    const safeLength = Math.max(5, Math.min(1000, lengthMm));
    setState(s => {
      const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(safeLength / beadSize)));
      return {
        ...s,
        tubularTargetLength: safeLength,
        rows: calcRows,
        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, s.cols, calcRows)
      };
    });
  };

  // Tubular target type toggle (ID vs OD)
  const handleTubularTypeChange = (type: 'inner' | 'outer') => {
    setState(s => {
      let calcCols = s.cols;
      if (type === 'outer') {
        const circ = Math.PI * tubularTargetDiameter;
        calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
      } else {
        const circ = Math.PI * (tubularTargetDiameter + beadSize);
        calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / beadSize)));
      }
      return {
        ...s,
        tubularTargetType: type,
        cols: calcCols,
        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, calcCols, s.rows)
      };
    });
  };

  // Flat pattern dimensions update routines
  const handleFlatWidthChange = (widthMm: number) => {
    const safeWidth = Math.max(5, Math.min(1000, widthMm));
    setState(s => {
      const calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(safeWidth / beadSize)));
      return {
        ...s,
        flatTargetWidth: safeWidth,
        cols: calcCols,
        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, calcCols, s.rows)
      };
    });
  };

  const handleFlatLengthChange = (lengthMm: number) => {
    const safeLength = Math.max(5, Math.min(1000, lengthMm));
    setState(s => {
      const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(safeLength / beadSize)));
      return {
        ...s,
        flatTargetLength: safeLength,
        rows: calcRows,
        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, s.cols, calcRows)
      };
    });
  };

  // Calculate physical sizes derived from current cols and rows (for display readouts)
  const currentPhysicalWidth = state.cols * beadSize;
  const currentPhysicalHeight = state.rows * beadSize;

  const getWidthText = () => {
    if (isImperial) {
      return `${(currentPhysicalWidth / INCH_TO_MM).toFixed(2)}″`;
    }
    return `${(currentPhysicalWidth / 10).toFixed(1)} cm`;
  };

  const getHeightText = () => {
    if (isImperial) {
      return `${(currentPhysicalHeight / INCH_TO_MM).toFixed(2)}″`;
    }
    return `${(currentPhysicalHeight / 10).toFixed(1)} cm`;
  };

  const getTubularDiameterText = (diamMm: number) => {
    if (isImperial) {
      return `${(diamMm / INCH_TO_MM).toFixed(2)}″`;
    }
    return `${(diamMm / 10).toFixed(1)} cm`;
  };

  // Determine if active style is tubular
  const isStyleTubular = state.style.includes('Crochet') || state.style.includes('Tube') || state.style.includes('Tubular') || state.style.includes('Cellini') || state.style.includes('Bezel');

  // Rotate helper
  const handleRotate = () => {
    setState(s => ({ ...s, rotation: (s.rotation + 90) % 360 }));
  };

  // Reset editor helper
  const handleResetEditor = () => {
    setState(s => ({
      ...s,
      zoom: 1.0,
      panX: 0,
      panY: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      rotation: 0
    }));
  };

  // Match Pattern to Reference Image Aspect Ratio
  const matchPatternToImageRatio = () => {
    if (!state.sourceImage) return;
    const img = new Image();
    img.onload = () => {
      const imgRatio = img.width / img.height;
      if (tubularSpecMode === 'dimensions') {
        if (isStyleTubular) {
          // Circumference = tubularTargetLength * imgRatio
          // Circumference = Math.PI * tubularTargetDiameter
          // So tubularTargetDiameter = (tubularTargetLength * imgRatio) / Math.PI
          const newDiam = (tubularTargetLength * imgRatio) / Math.PI;
          setState(s => {
            const clampedDiam = Math.max(4, Math.min(75, newDiam));
            const newCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round((Math.PI * clampedDiam) / beadSize)));
            return {
              ...s,
              tubularTargetDiameter: clampedDiam,
              cols: newCols,
              gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, newCols, s.rows)
            };
          });
        } else {
          // Flat pattern target size is modulated based on the image's ratio
          setState(s => {
            const nextWidth = Math.max(10, Math.min(350, flatTargetLength * imgRatio));
            const nextCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(nextWidth / beadSize)));
            return {
              ...s,
              flatTargetWidth: nextWidth,
              cols: nextCols,
              gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, nextCols, s.rows)
            };
          });
        }
      } else {
        // Direct Coordinate Mode (cols = rows * imgRatio)
        setState(s => {
          const nextCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(s.rows * imgRatio)));
          return {
            ...s,
            cols: nextCols,
            gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, nextCols, s.rows)
          };
        });
      }
    };
    img.src = state.sourceImage;
  };

  return (
    <aside className="flex flex-col gap-4 flex-1 h-full w-full min-h-0">
      {/* Tab Switcher */}
      <div className="flex bg-black/30 p-1 rounded-lg border border-white/10 shrink-0">
        <button
          onClick={() => setActiveTab('plan')}
          className={`flex-1 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'plan' 
              ? 'bg-teal-500/20 text-teal-200 border border-teal-500/30' 
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <ImageIcon size={13} />
          <span>Plan & Crop</span>
        </button>
        <button
          onClick={() => setActiveTab('handbook')}
          className={`flex-1 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'handbook' 
              ? 'bg-teal-500/20 text-teal-200 border border-teal-500/30' 
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <BookOpen size={13} />
          <span>Beading Handbook</span>
        </button>
      </div>

      {activeTab === 'plan' ? (
        <div className="flex flex-col gap-3 flex-1 overflow-y-auto pr-1 select-none">
          {/* Quick Section Switcher */}
          <div className="grid grid-cols-3 gap-1 bg-black/30 p-1 rounded-lg border border-white/10 shrink-0">
            {([
              { key: 'workflow', label: 'Mode' },
              { key: 'blueprint', label: 'Blueprint' },
              { key: 'image', label: 'Image' },
            ] as const).map((sec) => {
              const onlyOpen =
                openSections[sec.key] &&
                !openSections[sec.key === 'workflow' ? 'blueprint' : 'workflow'] &&
                !openSections[sec.key === 'image' ? 'blueprint' : 'image'];
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => focusSection(sec.key)}
                  className={`py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    onlyOpen || openSections[sec.key]
                      ? 'bg-teal-600/25 text-teal-200 border border-teal-500/30'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
          {/* Design Workflow Selector */}
          <div className="glass-panel p-3.5 shrink-0 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => toggleSection('workflow')}
              className="w-full flex items-center justify-between text-[11px] uppercase font-bold tracking-wider text-teal-300 cursor-pointer"
              aria-expanded={openSections.workflow}
            >
              <span>Design Workflow Mode</span>
              {openSections.workflow ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {openSections.workflow && (<>
            <div className="grid grid-cols-2 gap-2 bg-black/40 p-1 rounded-lg border border-white/5">
              <button
                type="button"
                onClick={() => {
                  if (pushToUndo) pushToUndo(state.gridData);
                  setState(s => ({ 
                    ...s, 
                    sourceImage: null,
                    gridData: Array(s.cols * s.rows).fill(EMPTY_BEAD_COLOR)
                  }));
                }}
                className={`py-2 rounded px-1 text-[11px] font-bold tracking-wide transition-all cursor-pointer flex flex-col items-center justify-center gap-1 border ${
                  !state.sourceImage
                    ? 'bg-teal-600/30 text-teal-200 border-teal-500/40 font-extrabold shadow-sm'
                    : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <Ruler size={13} />
                <span>Manual Blank Grid</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setState(s => ({ 
                    ...s, 
                    sourceImage: s.sourceImage || OFFLINE_SAMPLE_IMAGE
                  }));
                }}
                className={`py-2 rounded px-1 text-[11px] font-bold tracking-wide transition-all cursor-pointer flex flex-col items-center justify-center gap-1 border ${
                  state.sourceImage
                    ? 'bg-teal-600/30 text-teal-200 border-teal-500/40 font-extrabold shadow-sm'
                    : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <ImageIcon size={13} />
                <span>Image-to-Beads</span>
              </button>
            </div>
            <div className="flex flex-col gap-1.5 mt-0.5">
              <p className="text-[10px] text-slate-400 leading-tight">
                {!state.sourceImage 
                  ? 'Currently in Blank Canvas mode. You have a clean template to paint freely pixel-by-pixel. Click Manual Blank Grid again to clear.'
                  : 'Currently in Generator mode. A reference image is dynamically mapped to beads.'}
              </p>
              {state.sourceImage && (
                <button
                  type="button"
                  onClick={() => {
                    setState(s => ({ ...s, traceOverlayImage: s.sourceImage, sourceImage: null }));
                  }}
                  className="w-full text-[10px] py-1 bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/20 hover:border-teal-500/40 text-teal-300 font-semibold rounded transition-all cursor-pointer flex items-center justify-center gap-1 select-none"
                  title="Locks generated beads so you can hand-paint cleanup while keeping a toggleable photo tracing underlay"
                >
                  <Lock size={10} />
                  <span>Freeze Pattern (Keep Photo Trace)</span>
                </button>
              )}
              {!state.sourceImage && state.traceOverlayImage && (
                <div className="flex items-center justify-between gap-2 bg-black/30 px-2 py-1.5 rounded border border-teal-500/25">
                  <span className="text-[10px] text-teal-200 font-semibold">Trace Overlay: {state.overlayOpacity}%</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={state.overlayOpacity}
                    onChange={(e) => setState(s => ({ ...s, overlayOpacity: parseInt(e.target.value, 10) }))}
                    className="w-16 h-1 accent-teal-400"
                    aria-label="Tracing overlay opacity"
                  />
                  <button
                    type="button"
                    onClick={() => setState(s => ({ ...s, traceOverlayImage: null }))}
                    className="text-[10px] text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            </>)}
          </div>

          {/* Section 1: Dimensions & Style */}
          <div className="glass-panel p-3.5 shrink-0 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => toggleSection('blueprint')}
              className="w-full flex items-center justify-between cursor-pointer"
              aria-expanded={openSections.blueprint}
            >
              <h3 className="text-xs uppercase tracking-wider text-teal-300 font-bold flex items-center gap-1.5">
                <Layers size={13} className="text-teal-400" />
                Project Blueprint
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono text-teal-400 font-semibold bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">
                  {unitSystem.toUpperCase()}
                </span>
                {openSections.blueprint ? <ChevronDown size={14} className="text-teal-300" /> : <ChevronRight size={14} className="text-teal-300" />}
              </div>
            </button>
            {openSections.blueprint && (<>

            {/* Flat / Imperial Toggle Button Row */}
            <div className="grid grid-cols-2 gap-1.5 bg-black/40 p-1 rounded-lg border border-white/5">
              <button
                type="button"
                onClick={() => handleUnitToggle('metric')}
                className={`py-1 rounded text-[10px] font-bold uppercase transition-all tracking-wide cursor-pointer text-center ${
                  unitSystem === 'metric'
                    ? 'bg-teal-600/30 text-teal-200 border border-teal-500/25 font-extrabold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Metric Units
              </button>
              <button
                type="button"
                onClick={() => handleUnitToggle('imperial')}
                className={`py-1 rounded text-[10px] font-bold uppercase transition-all tracking-wide cursor-pointer text-center ${
                  unitSystem === 'imperial'
                    ? 'bg-teal-600/30 text-teal-200 border border-teal-500/25 font-extrabold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Imperial Units
              </button>
            </div>

            {/* Lighter Case Presets */}
            <div className="bg-black/35 p-3 rounded-lg border border-white/5 space-y-2 mt-0.5">
              <div className="flex items-center gap-1.5 justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-teal-300 flex items-center gap-1">
                  <Flame size={12} className="text-orange-400" />
                  Lighter Sleeve Presets
                </span>
                <span className="text-[11px] text-slate-400 italic">Fitted Forms</span>
              </div>
              <select
                className="w-full bg-[#042023]/90 border border-teal-500/20 p-2 rounded-md text-white text-xs outline-none focus:border-teal-400 cursor-pointer"
                onChange={(e) => {
                  const idx = parseInt(e.target.value);
                  if (isNaN(idx)) return;
                  const preset = LIGHTER_PRESETS[idx];
                  
                  let targetStyle = state.style;
                  if (preset.type === 'cylinder') {
                    if (!getStitchLattice(state.style, state.material).isTubular) {
                      targetStyle = 'Crochet Tube (6-around)';
                    }
                  } else {
                    if (getStitchLattice(state.style, state.material).isTubular) {
                      targetStyle = 'Peyote Stitch (Flat)';
                    }
                  }
                  
                  setState(s => {
                    const nextState = {
                      ...s,
                      style: targetStyle,
                      tubularSpecMode: 'dimensions' as const,
                      tubularTargetDiameter: preset.diameter,
                      tubularTargetLength: preset.height,
                      flatTargetWidth: Math.round(preset.diameter * Math.PI),
                      flatTargetLength: preset.height,
                    };
                    
                    const specBead = nextState.spacing || 1.6;
                    let nextCols = s.cols;
                    let nextRows = s.rows;
                    
                    if (getStitchLattice(targetStyle, s.material).isTubular) {
                      const circ = Math.PI * preset.diameter;
                      nextCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / specBead)));
                      nextRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(preset.height / specBead)));
                    } else {
                      const perimeterFlat = Math.round(preset.diameter * Math.PI);
                      nextCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(perimeterFlat / specBead)));
                      nextRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(preset.height / specBead)));
                    }
                    
                    const nextSize = nextCols * nextRows;
                    return {
                      ...nextState,
                      cols: nextCols,
                      rows: nextRows,
                      gridData: s.sourceImage ? s.gridData : Array(nextSize).fill(EMPTY_BEAD_COLOR)
                    };
                  });
                }}
                defaultValue=""
              >
                <option value="" disabled>-- Select Fitted Lighter (Bic/Clipper/Zippo) --</option>
                {LIGHTER_PRESETS.map((p, i) => (
                  <option key={i} value={i}>
                    {p.brand} {p.name} ({p.diameter}x{p.height}mm)
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 leading-tight">
                Instantly adjusts wraps, diameter cylinder nodes, and stitch rows to fit popular lighter sleeves perfectly.
              </p>
            </div>
            
            <div>
              <label className="block text-[11px] mb-1 text-slate-300 font-medium">Beading Style / Method</label>
              <select 
                className="w-full bg-black/20 border border-white/15 p-2 rounded-md text-white text-xs outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-all cursor-pointer"
                value={state.style}
                onChange={(e) => {
                  const sType = e.target.value as BeadingStyle;
                  setState(s => ({ ...s, style: sType }));
                }}
              >
                {(Object.keys(BEADING_HANDBOOK) as BeadingStyle[]).map((styleName) => (
                  <option key={styleName} value={styleName} className="bg-[#052326] text-white">
                    {styleName}
                  </option>
                ))}
              </select>
            </div>

            {/* Spec Mode Option Selector (Bead Count Grid vs. Physical dimensions) */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Sizing Driver</label>
              <div className="grid grid-cols-2 gap-1 bg-black/40 p-0.5 rounded-md border border-white/5">
                <button
                  type="button"
                  onClick={() => handleSpecModeToggle('coordinates')}
                  className={`py-1 text-[10px] font-bold rounded transition-all cursor-pointer ${
                    tubularSpecMode === 'coordinates'
                      ? 'bg-teal-600/45 text-teal-200 font-extrabold'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Bead Count Grid
                </button>
                <button
                  type="button"
                  onClick={() => handleSpecModeToggle('dimensions')}
                  className={`py-1 text-[10px] font-bold rounded transition-all cursor-pointer ${
                    tubularSpecMode === 'dimensions'
                      ? 'bg-teal-600/45 text-teal-200 font-extrabold'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Physical Dimensions
                </button>
              </div>
            </div>

            {/* Panel Conditional Render based on Sizing Driver mode */}
            {tubularSpecMode === 'coordinates' ? (
              /* Bead Count Direct Input Coordinates */
              <div className="space-y-3 bg-white/[0.02] p-2.5 rounded-lg border border-white/5 animate-fade-in">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] mb-1 text-slate-400 font-medium">Bead Columns (W)</label>
                    <input 
                      type="number"
                      inputMode="numeric"
                      min={MIN_GRID_DIM} max={MAX_GRID_DIM}
                      value={colsDraft}
                      onChange={(e) => setColsDraft(e.target.value)}
                      onBlur={commitColsDraft}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitColsDraft();
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      className="w-full bg-black/20 border border-white/15 p-2 rounded-md text-white text-sm outline-none focus:border-teal-400 text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1 text-slate-400 font-medium">Bead Rows (H)</label>
                    <input 
                      type="number"
                      inputMode="numeric"
                      min={MIN_GRID_DIM} max={MAX_GRID_DIM}
                      value={rowsDraft}
                      onChange={(e) => setRowsDraft(e.target.value)}
                      onBlur={commitRowsDraft}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitRowsDraft();
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      className="w-full bg-black/20 border border-white/15 p-2 rounded-md text-white text-sm outline-none focus:border-teal-400 text-center"
                    />
                  </div>
                </div>

                {/* Popular Grid Dropdown selection menu */}
                <div>
                  <label className="block text-[10px] mb-1 text-slate-400 font-medium">Standard Grid Sizes</label>
                  <select 
                    className="w-full bg-[#042023]/90 border border-white/10 p-1.5 rounded text-white text-xs outline-none cursor-pointer"
                    value={['15x15', '30x20', '40x30', '50x50', '60x40', '80x60', '100x80'].includes(`${state.cols}x${state.rows}`) ? `${state.cols}x${state.rows}` : 'custom'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'custom') return;
                      const [c, r] = val.split('x').map(Number);
                      if (c === state.cols && r === state.rows) return;
                      pushToUndo?.(state.gridData);
                      setState(s => ({
                        ...s,
                        cols: c,
                        rows: r,
                        gridData: s.sourceImage ? s.gridData : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, c, r)
                      }));
                    }}
                  >
                    <option value="custom">-- Custom Grid Size --</option>
                    <option value="15x15">15 cols × 15 rows</option>
                    <option value="30x20">30 cols × 20 rows (Classic)</option>
                    <option value="40x30">40 cols × 30 rows (Tapestry)</option>
                    <option value="50x50">50 cols × 50 rows (Large Banner)</option>
                    <option value="60x40">60 cols × 40 rows (HD Showcase)</option>
                    <option value="80x60">80 cols × 60 rows</option>
                    <option value="100x80">100 cols × 80 rows (Large)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono mt-1 pt-1 border-t border-white/5">
                  <span className="flex items-center gap-1"><Ruler size={10} /> Calculated Size:</span>
                  <span className="text-teal-300 font-extrabold">{getWidthText()} W × {getHeightText()} H</span>
                </div>
              </div>
            ) : (
              /* Physical Specs Mode */
              <div className="space-y-3 bg-teal-500/[0.02] p-3 rounded-lg border border-teal-500/10 animate-fade-in">
                {isStyleTubular ? (
                  /* TUBULAR Specific physical inputs */
                  <div className="space-y-2.5">
                    {/* Circle target toggle */}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] text-slate-400 font-medium">Target Circular Cylinder Axis</label>
                      <div className="grid grid-cols-2 gap-1 bg-black/50 p-0.5 rounded border border-white/5">
                        <button
                          type="button"
                          onClick={() => handleTubularTypeChange('inner')}
                          className={`py-0.5 text-[11px] font-bold uppercase rounded cursor-pointer ${
                            tubularTargetType === 'inner'
                              ? 'bg-teal-700/30 text-teal-200 border border-teal-500/20 font-extrabold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Inner Core Diam (Mandrel)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTubularTypeChange('outer')}
                          className={`py-0.5 text-[11px] font-bold uppercase rounded cursor-pointer ${
                            tubularTargetType === 'outer'
                              ? 'bg-teal-700/30 text-teal-200 border border-teal-500/20 font-extrabold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Outer Tube Diam (Finis)
                        </button>
                      </div>
                    </div>

                    {/* Target diameter slider with Custom Dropdown & Numerical input box */}
                    <div>
                      <div className="flex justify-between text-[10px] mb-1 text-slate-300">
                        <span className="font-medium">Target {tubularTargetType === 'inner' ? 'Inner' : 'Outer'} Diam</span>
                        <span className="text-teal-300 font-bold font-mono">
                          {getTubularDiameterText(tubularTargetDiameter)}
                        </span>
                      </div>
                      
                      <input 
                        type="range"
                        min={isImperial ? "0.15" : "4"}
                        max={isImperial ? "3.0" : "75"}
                        step={isImperial ? "0.05" : "1"}
                        value={isImperial ? tubularTargetDiameter / INCH_TO_MM : tubularTargetDiameter}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleTubularDiameterChange(isImperial ? val * INCH_TO_MM : val);
                        }}
                        className="w-full h-1 bg-black/45 rounded appearance-none cursor-pointer accent-teal-500 touch-none mb-2"
                      />

                      {/* Dropdown & Numeric Inputs combo for Lighter/Tube diameters */}
                      <div className="flex gap-2 items-center">
                        <select
                          className="flex-1 bg-black/40 border border-white/10 p-1 rounded text-slate-300 text-[11px] outline-none cursor-pointer"
                          value={[6, 10, 15, 16.5, 20, 22, 25, 31.8].includes(tubularTargetDiameter) ? tubularTargetDiameter.toString() : 'custom'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== 'custom') {
                              handleTubularDiameterChange(parseFloat(val));
                            }
                          }}
                        >
                          <option value="custom">-- Choose Diameter --</option>
                          <option value="6">0.6 cm / 6mm (Micro Rope)</option>
                          <option value="10">1.0 cm / 10mm (Slim Pen Sleeve)</option>
                          <option value="15">1.5 cm / 15mm (Pencil Holder)</option>
                          <option value="16.5">1.65 cm / 16.5mm (Clipper)</option>
                          <option value="20">2.0 cm / 20mm (Midi Tube)</option>
                          <option value="22">2.2 cm / 22mm (Bic Standard Size)</option>
                          <option value="25">2.5 cm / 25mm (Fancy Cuff)</option>
                          <option value="31.8">3.18 cm / 31.8mm (Zippo Perimeter)</option>
                        </select>

                        <div className="w-[85px] relative flex items-center shrink-0">
                          <input 
                            type="number"
                            step="0.1"
                            min="2"
                            max="120"
                            value={parseFloat(tubularTargetDiameter.toFixed(1))}
                            onChange={(e) => handleTubularDiameterChange(parseFloat(e.target.value) || 2)}
                            className="w-full bg-[#052326]/60 border border-white/15 p-1 px-1.5 rounded text-white text-xs outline-none text-center focus:border-teal-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-mono"
                          />
                          <span className="absolute right-1 text-[11px] text-slate-500 font-mono pointer-events-none">mm</span>
                        </div>
                      </div>
                    </div>

                    {/* Target length slider with Custom Dropdown & Numeric typing input */}
                    <div>
                      <div className="flex justify-between text-[10px] mb-1 text-slate-300">
                        <span className="font-medium">Desired Tube Length</span>
                        <span className="text-teal-300 font-bold font-mono">
                          {isImperial 
                            ? `${(tubularTargetLength / INCH_TO_MM).toFixed(2)}″` 
                            : `${(tubularTargetLength / 10).toFixed(1)} cm`
                          }
                        </span>
                      </div>
                      
                      <input 
                        type="range"
                        min={isImperial ? "1" : "20"}
                        max={isImperial ? "15" : "380"}
                        step={isImperial ? "0.1" : "2"}
                        value={isImperial ? tubularTargetLength / INCH_TO_MM : tubularTargetLength}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleTubularLengthChange(isImperial ? val * INCH_TO_MM : val);
                        }}
                        className="w-full h-1 bg-black/45 rounded appearance-none cursor-pointer accent-teal-500 touch-none mb-2"
                      />

                      <div className="flex gap-2 items-center">
                        <select
                          className="flex-1 bg-black/40 border border-white/10 p-1 rounded text-slate-300 text-[11px] outline-none cursor-pointer"
                          value={[36.5, 44, 48, 52, 60, 62, 100, 150, 200].includes(tubularTargetLength) ? tubularTargetLength.toString() : 'custom'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== 'custom') {
                              handleTubularLengthChange(parseFloat(val));
                            }
                          }}
                        >
                          <option value="custom">-- Choose Length --</option>
                          <option value="36.5">3.65 cm / 36.5mm (Zippo Bottom)</option>
                          <option value="44">4.40 cm / 44.0mm (Bic Mini Height)</option>
                          <option value="48">4.80 cm / 48.0mm (Clipper Pocket)</option>
                          <option value="52">5.20 cm / 52.0mm (Zippo Full)</option>
                          <option value="60">6.00 cm / 60.0mm (Bic Classic Size)</option>
                          <option value="62">6.20 cm / 62.0mm (Clipper Standard)</option>
                          <option value="100">10.0 cm / 100mm (Bracelet Wrap)</option>
                          <option value="150">15.0 cm / 150mm (Amulet Wand)</option>
                          <option value="200">20.0 cm / 200mm (Collector Staff)</option>
                        </select>

                        <div className="w-[85px] relative flex items-center shrink-0">
                          <input 
                            type="number"
                            step="1"
                            min="5"
                            max="1000"
                            value={Math.round(tubularTargetLength)}
                            onChange={(e) => handleTubularLengthChange(parseFloat(e.target.value) || 5)}
                            className="w-full bg-[#052326]/60 border border-white/15 p-1 px-1.5 rounded text-white text-xs outline-none text-center focus:border-teal-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-mono"
                          />
                          <span className="absolute right-1 text-[11px] text-slate-500 font-mono pointer-events-none">mm</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* FLAT physical inputs */
                  <div className="space-y-2.5">
                    {/* Desired width with Dropdown & Numeric textbox inputs */}
                    <div>
                      <div className="flex justify-between text-[10px] mb-1 text-slate-300">
                        <span className="font-medium">Desired Pattern Width</span>
                        <span className="text-teal-300 font-bold font-mono">
                          {isImperial 
                            ? `${(flatTargetWidth / INCH_TO_MM).toFixed(2)}″` 
                            : `${(flatTargetWidth / 10).toFixed(1)} cm`
                          }
                        </span>
                      </div>
                      
                      <input 
                        type="range"
                        min={isImperial ? "0.5" : "10"}
                        max={isImperial ? "14" : "350"}
                        step={isImperial ? "0.1" : "2"}
                        value={isImperial ? flatTargetWidth / INCH_TO_MM : flatTargetWidth}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleFlatWidthChange(isImperial ? val * INCH_TO_MM : val);
                        }}
                        className="w-full h-1 bg-black/45 rounded appearance-none cursor-pointer accent-teal-500 touch-none mb-2"
                      />

                      <div className="flex gap-2 items-center">
                        <select
                          className="flex-1 bg-black/40 border border-white/10 p-1 rounded text-slate-300 text-[11px] outline-none cursor-pointer"
                          value={[10, 25, 40, 50, 75, 100, 150].includes(flatTargetWidth) ? flatTargetWidth.toString() : 'custom'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== 'custom') {
                              handleFlatWidthChange(parseFloat(val));
                            }
                          }}
                        >
                          <option value="custom">-- Choose Width --</option>
                          <option value="10">1.0 cm / 10mm (Slim Band)</option>
                          <option value="25">2.5 cm / 25mm (1.0″ Cuff)</option>
                          <option value="40">4.0 cm / 40mm (1.6″ Bold Cuff)</option>
                          <option value="50">5.0 cm / 50mm (2.0″ statement)</option>
                          <option value="75">7.5 cm / 75mm (3.0″ Tapestry)</option>
                          <option value="100">10.0 cm / 100mm (4.0″ Hanging)</option>
                          <option value="150">15.0 cm / 150mm (6.0″ Master Banner)</option>
                        </select>

                        <div className="w-[85px] relative flex items-center shrink-0">
                          <input 
                            type="number"
                            step="1"
                            min="5"
                            max="1000"
                            value={Math.round(flatTargetWidth)}
                            onChange={(e) => handleFlatWidthChange(parseFloat(e.target.value) || 5)}
                            className="w-full bg-[#052326]/60 border border-white/15 p-1 px-1.5 rounded text-white text-xs outline-none text-center focus:border-teal-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-mono"
                          />
                          <span className="absolute right-1 text-[11px] text-slate-500 font-mono pointer-events-none">mm</span>
                        </div>
                      </div>
                    </div>

                    {/* Desired length with Dropdown & Numeric textbox inputs */}
                    <div>
                      <div className="flex justify-between text-[10px] mb-1 text-slate-300">
                        <span className="font-medium">Desired Pattern Height</span>
                        <span className="text-teal-300 font-bold font-mono">
                          {isImperial 
                            ? `${(flatTargetLength / INCH_TO_MM).toFixed(2)}″` 
                            : `${(flatTargetLength / 10).toFixed(1)} cm`
                          }
                        </span>
                      </div>
                      
                      <input 
                        type="range"
                        min={isImperial ? "0.5" : "10"}
                        max={isImperial ? "14" : "350"}
                        step={isImperial ? "0.1" : "2"}
                        value={isImperial ? flatTargetLength / INCH_TO_MM : flatTargetLength}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleFlatLengthChange(isImperial ? val * INCH_TO_MM : val);
                        }}
                        className="w-full h-1 bg-black/45 rounded appearance-none cursor-pointer accent-teal-500 touch-none mb-2"
                      />

                      <div className="flex gap-2 items-center">
                        <select
                          className="flex-1 bg-black/40 border border-white/10 p-1 rounded text-slate-300 text-[11px] outline-none cursor-pointer"
                          value={[25, 50, 75, 100, 150, 200].includes(flatTargetLength) ? flatTargetLength.toString() : 'custom'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== 'custom') {
                              handleFlatLengthChange(parseFloat(val));
                            }
                          }}
                        >
                          <option value="custom">-- Choose Height --</option>
                          <option value="25">2.5 cm / 25mm (Square Small)</option>
                          <option value="50">5.0 cm / 50mm (2.0″ Standard)</option>
                          <option value="75">7.5 cm / 75mm (3.0″ Medium)</option>
                          <option value="100">10.0 cm / 100mm (4.0″ Long Wrap)</option>
                          <option value="150">15.0 cm / 150mm (6.0″ Tall Tapestry)</option>
                          <option value="200">20.0 cm / 200mm (8.0″ Tall Banner)</option>
                        </select>

                        <div className="w-[85px] relative flex items-center shrink-0">
                          <input 
                            type="number"
                            step="1"
                            min="5"
                            max="1000"
                            value={Math.round(flatTargetLength)}
                            onChange={(e) => handleFlatLengthChange(parseFloat(e.target.value) || 5)}
                            className="w-full bg-[#052326]/60 border border-white/15 p-1 px-1.5 rounded text-white text-xs outline-none text-center focus:border-teal-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-mono"
                          />
                          <span className="absolute right-1 text-[11px] text-slate-500 font-mono pointer-events-none">mm</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Info block displaying derived mathematical coordinates */}
                <div className="mt-1 pt-2 border-t border-white/5 flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between text-slate-400">
                    <span>Selected Bead Size:</span>
                    <span className="font-bold text-slate-300 font-mono font-mono">{beadSize} mm</span>
                  </div>
                  <div className="flex justify-between font-mono bg-black/30 p-1.5 rounded text-[11px] text-teal-300">
                    <span>Derived Bead Grid:</span>
                    <span>{state.cols} Cols × {state.rows} Rows</span>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-2 text-xs flex flex-col gap-3 pt-2 border-t border-white/5">
              <div>
                <div className="flex justify-between text-[11px] mb-1.5 text-slate-300 font-semibold items-center">
                  <span className="flex items-center gap-1">
                    <Scale size={13} className="text-teal-400" />
                    Spacing Spectrum
                  </span>
                  <span className="text-teal-300 font-bold font-mono bg-teal-500/10 px-2 py-0.5 rounded text-[11px] border border-teal-500/15">
                    {state.spacing.toFixed(2)} mm
                  </span>
                </div>

                {/* Sizing presets button line */}
                <div className="grid grid-cols-3 gap-1.5 mb-2.5 p-1 bg-black/40 rounded-lg border border-white/5">
                  {[
                    { key: 'tight', label: 'Tight', value: minSpacingBound },
                    { key: 'medium', label: 'Medium', value: parseFloat(((minSpacingBound + maxSpacingBound) / 2).toFixed(2)) },
                    { key: 'loose', label: 'Loose', value: maxSpacingBound }
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      onClick={() => {
                        const newSpacing = preset.value;
                        setState(s => {
                          const nextState = { ...s, spacing: newSpacing, presetSpacingPreference: preset.key as 'tight' | 'medium' | 'loose' | 'custom' };
                          // If specMode is physical dimensions, recalculate grid sizing
                          if (tubularSpecMode === 'dimensions') {
                            if (isStyleTubular) {
                              let calcCols = s.cols;
                              if (tubularTargetType === 'outer') {
                                const circ = Math.PI * tubularTargetDiameter;
                                const effSpacing = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                                calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / effSpacing)));
                              } else {
                                const circ = Math.PI * (tubularTargetDiameter + newSpacing);
                                const effSpacing = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                                calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / effSpacing)));
                              }
                              const effRowStep = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                              const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(tubularTargetLength / effRowStep)));
                              return { ...nextState, cols: calcCols, rows: calcRows };
                            } else {
                              const effFlat = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                              const calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetWidth / effFlat)));
                              const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetLength / effFlat)));
                              return { ...nextState, cols: calcCols, rows: calcRows };
                            }
                          }
                          return nextState;
                        });
                      }}
                      className={`py-1.5 px-2 text-[10px] font-bold rounded transition-all flex flex-col items-center justify-center cursor-pointer border ${
                        state.spacing === preset.value || state.presetSpacingPreference === preset.key
                          ? 'bg-teal-600/30 text-teal-200 border-teal-500/55 shadow-sm font-extrabold'
                          : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      <span>{preset.label}</span>
                      <span className="text-[10px] font-mono opacity-65">{preset.value.toFixed(1)} mm</span>
                    </button>
                  ))}
                </div>

                {/* Continuous Slider Spectrum */}
                <input 
                  type="range" 
                  min={minSpacingBound} 
                  max={maxSpacingBound} 
                  step="0.05"
                  className="w-full h-1 bg-black/45 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                  value={state.spacing}
                  onChange={(e) => {
                    const newSpacing = parseFloat(e.target.value);
                    setState(s => {
                      const nextState = { 
                        ...s, 
                        spacing: newSpacing, 
                        presetSpacingPreference: 'custom' as 'custom' 
                      };
                      // If specMode is physical dimensions, re-resolve cols & rows based on new spacing
                      if (tubularSpecMode === 'dimensions') {
                        if (isStyleTubular) {
                          let calcCols = s.cols;
                          if (tubularTargetType === 'outer') {
                            const circ = Math.PI * tubularTargetDiameter;
                            const effSpacing = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                                calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / effSpacing)));
                          } else {
                            const circ = Math.PI * (tubularTargetDiameter + newSpacing);
                            const effSpacing = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                                calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(circ / effSpacing)));
                          }
                          const effRowStep = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                              const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(tubularTargetLength / effRowStep)));
                          return { ...nextState, cols: calcCols, rows: calcRows };
                        } else {
                          const effFlat = Math.max(0.2, newSpacing + (s.calibrationOffset || 0));
                          const calcCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetWidth / effFlat)));
                          const calcRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(flatTargetLength / effFlat)));
                          return { ...nextState, cols: calcCols, rows: calcRows };
                        }
                      }
                      return nextState;
                    });
                  }}
                />
                <div className="flex justify-between items-center text-[11px] text-slate-500 font-mono mt-1">
                  <span>Tight (Min: {minSpacingBound.toFixed(1)}mm)</span>
                  <span>Loose (Max: {maxSpacingBound.toFixed(1)}mm)</span>
                </div>

                {/* Dynamic spacing physical indicator */}
                <div className="flex flex-col gap-1.5 p-2 bg-black/25 rounded-lg border border-white/5 mt-2.5">
                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span>Stitch Physics Indicator:</span>
                    <span className="font-semibold text-teal-300">
                      {state.spacing <= minSpacingBound + 0.1 ? 'High Tension (Lock-fit)' :
                       state.spacing >= maxSpacingBound - 0.1 ? 'Low Tension (Slack)' : 'Standard Drape'}
                    </span>
                  </div>
                  <div className="h-10 w-full bg-indigo-950/20 rounded-md border border-white/5 relative flex items-center justify-center overflow-hidden">
                    {/* Filament thread line */}
                    <div className="absolute left-2 right-2 h-[1px] bg-teal-500/35 top-1/2 -translate-y-1/2 border-dashed" />
                    
                    {/* Interactive Bead Row */}
                    <div className="flex items-center relative z-10 transition-all duration-155" style={{ gap: `${Math.min(32, Math.max(1, state.spacing * 12))}px` }}>
                      {[0, 1, 2].map((i) => (
                        <div 
                          key={i} 
                          className="w-4 h-4 rounded-full bg-gradient-to-br from-teal-400 via-teal-500 to-teal-700 border border-teal-300 shadow-[0_0_8px_rgba(20, 184, 166, 0.45)] shrink-0 flex items-center justify-center text-[10px] font-mono text-white select-none"
                        >
                          ●
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </>)}
          </div>

          {/* Section 2: Image Input & Crop customization engine */}
          <div className="glass-panel p-3.5 shrink-0">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => toggleSection('image')}
                className="flex-1 flex items-center justify-between text-left cursor-pointer"
                aria-expanded={openSections.image}
              >
                <h3 className="text-xs uppercase tracking-wider text-teal-300 font-bold flex items-center gap-1.5">
                  <Sliders size={13} className="text-teal-400" />
                  Image Import & Color Engine
                </h3>
                {openSections.image ? <ChevronDown size={14} className="text-teal-300" /> : <ChevronRight size={14} className="text-teal-300" />}
              </button>
              {openSections.image && state.sourceImage && (
                <button 
                  onClick={handleResetEditor}
                  className="ml-2 text-[10px] text-slate-400 hover:text-white flex items-center gap-1 bg-white/5 px-2 py-0.5 rounded border border-white/10 hover:bg-white/10 transition-colors cursor-pointer"
                  title="Reset modifications"
                >
                  <RefreshCw size={10} />
                  <span>Reset</span>
                </button>
              )}
            </div>
            {openSections.image && (<div className="mt-3">

            {/* Custom File Upload block */}
            <div className="mb-4">
              <input 
                type="file" 
                accept="image/*" 
                id="source-image-upload" 
                className="hidden" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      if (event.target?.result) {
                        const imgSrc = event.target.result as string;
                        setState(s => ({ ...s, sourceImage: imgSrc }));
                      }
                    };
                    reader.onerror = () => {
                      // Ignore unreadable local image without crashing
                    };
                    reader.readAsDataURL(file);
                  }
                  e.target.value = '';
                }} 
              />
              <button 
                onClick={() => document.getElementById('source-image-upload')?.click()}
                className="w-full py-2.5 px-3 rounded-lg text-xs font-semibold transition-all bg-teal-500/10 text-teal-200 border border-teal-500/20 hover:bg-teal-500/20 text-center cursor-pointer flex items-center justify-center gap-2 shadow-[0_2px_10px_rgba(0,0,0,0.1)]"
              >
                <ImageIcon size={14} />
                <span>Upload Custom Image</span>
              </button>
            </div>

            {state.sourceImage ? (
              <div className="flex flex-col gap-4">
                {/* Large Crop Preview */}
                <div className="relative h-48 sm:h-56 bg-black/60 rounded-lg border border-white/10 overflow-hidden flex items-center justify-center">
                  <div 
                    className="absolute inset-0 transition-transform"
                    style={{
                      backgroundImage: `url(${state.sourceImage})`,
                      backgroundSize: state.fitMode === 'stretch' ? '100% 100%' : (state.fitMode || 'contain'),
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'center',
                      filter: `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturation}%)`,
                      transform: `scale(${state.zoom}) translate(${state.panX}%, ${state.panY}%) rotate(${state.rotation}deg)`,
                    }}
                  />
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/60 rounded text-[11px] font-mono text-slate-300">
                    Live Crop Preview
                  </span>
                </div>

                {/* Cropping Controls */}
                <div className="space-y-3 p-3 bg-black/15 rounded-lg border border-white/5">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1 text-slate-400 font-medium">
                      <span>Crop Zoom</span>
                      <span className="text-white font-mono">{state.zoom.toFixed(1)}x</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.5" max="4" step="0.1"
                      className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                      value={state.zoom}
                      onChange={(e) => setState(s => ({ ...s, zoom: parseFloat(e.target.value) }))}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[10px] mb-0.5 text-slate-400">
                        <span>Pan X</span>
                        <span className="text-white font-mono">{state.panX}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="-100" max="100" step="1"
                        className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                        value={state.panX}
                        onChange={(e) => setState(s => ({ ...s, panX: parseInt(e.target.value) }))}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] mb-0.5 text-slate-400">
                        <span>Pan Y</span>
                        <span className="text-white font-mono">{state.panY}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="-100" max="100" step="1"
                        className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                        value={state.panY}
                        onChange={(e) => setState(s => ({ ...s, panY: parseInt(e.target.value) }))}
                      />
                    </div>
                  </div>

                  {/* Rotation and Filters */}
                  <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 font-medium">Rotate Image:</span>
                    <button 
                      onClick={handleRotate}
                      className="p-1 px-2.5 bg-white/5 hover:bg-white/10 rounded border border-white/10 hover:border-white/20 text-xs text-white flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95"
                    >
                      <RotateCw size={11} />
                      <span className="font-mono">{state.rotation}°</span>
                    </button>
                  </div>
                </div>

                {/* Scaling & Aspect Alignment Sections */}
                <div className="space-y-3.5 p-3 bg-black/15 rounded-lg border border-white/5 flex flex-col">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] text-teal-300 font-bold uppercase tracking-wider block">
                        Scaling Fit Modes
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium bg-black/30 px-1 py-0.5 rounded">
                        Bead Mapping
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1 p-0.5 bg-black/40 rounded-lg border border-white/5">
                      {(['cover', 'contain', 'stretch'] as const).map((fit) => (
                        <button
                          key={fit}
                          onClick={() => setState(s => ({ ...s, fitMode: fit }))}
                          className={`py-1 text-[10px] font-bold rounded capitalize transition-all cursor-pointer border ${
                            (state.fitMode || 'cover') === fit
                              ? 'bg-teal-600/45 text-teal-200 border-teal-500/35 font-extrabold shadow-sm shadow-teal-500/5'
                              : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/5'
                          }`}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>

                    <p className="text-[10px] text-slate-400 leading-relaxed mt-1.5">
                      {(state.fitMode || 'cover') === 'cover' && "• Cover (Proportional): Default. Keeps original aspect ratio, slicing excess bounds outside layout grid."}
                      {state.fitMode === 'contain' && "• Contain (Auto Letterbox): Keeps aspect ratio intact. Fits entire reference inside grid with transparent margins."}
                      {state.fitMode === 'stretch' && "• Stretch Fit: Distorts and forces reference image boundaries to match exact columns × rows."}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] text-teal-200 font-bold uppercase tracking-wider">
                        Dimension Harmonization
                      </span>
                      <span className="text-[11px] text-teal-400 font-semibold font-mono">
                        Grid Aspect Match
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-400 leading-relaxed mb-2.5">
                      Automatically adjust pattern coordinates (cols/rows size) to perfectly replicate the reference image aspect ratio, preventing stretch distortion.
                    </p>

                    <button
                      onClick={matchPatternToImageRatio}
                      className="w-full py-2 px-3 rounded text-[11px] font-bold bg-teal-500/10 text-teal-200 border border-teal-500/20 hover:border-teal-400 hover:bg-teal-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.98]"
                    >
                      <Scale size={12} className="text-teal-300" />
                      <span>Adjust Pattern to Image Ratio</span>
                    </button>
                  </div>
                </div>

                {/* Color Filters Section */}
                <div className="space-y-3 p-3 bg-black/15 rounded-lg border border-white/5">
                  <span className="text-[10px] text-teal-300 font-bold uppercase tracking-wider block">
                    Advanced Color Prepping
                  </span>

                  <div>
                    <div className="flex justify-between text-[10px] mb-0.5 text-slate-400">
                      <span>Brightness</span>
                      <span className="text-white font-mono">{state.brightness}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="50" max="180" step="5"
                      className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                      value={state.brightness}
                      onChange={(e) => setState(s => ({ ...s, brightness: parseInt(e.target.value) }))}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-0.5 text-slate-400">
                      <span>Contrast</span>
                      <span className="text-white font-mono">{state.contrast}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="50" max="200" step="5"
                      className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                      value={state.contrast}
                      onChange={(e) => setState(s => ({ ...s, contrast: parseInt(e.target.value) }))}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-0.5 text-slate-400">
                      <span>Saturation</span>
                      <span className="text-white font-mono">{state.saturation}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="250" step="10"
                      className="w-full h-1 bg-black/30 rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
                      value={state.saturation}
                      onChange={(e) => setState(s => ({ ...s, saturation: parseInt(e.target.value) }))}
                    />
                  </div>

                  <div className="pt-1.5 flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Algorithm Engine:</span>
                    <select 
                      className="flex-1 bg-black/20 border border-white/15 p-1 px-1.5 rounded text-white text-[11px] outline-none cursor-pointer"
                      value={state.logicEngine}
                      onChange={(e) => setState(s => ({ ...s, logicEngine: e.target.value as LogicEngine }))}
                    >
                      <option value="CIEDE2000 Perceptual (Catalog)">CIEDE2000 Perceptual (Catalog)</option>
                      <option value="K-Means Clustering (Precise)">K-Means Clustering (Precise)</option>
                      <option value="Edge Awareness">Edge Awareness</option>
                      <option value="Perceptual Mapping">Perceptual Mapping</option>
                    </select>
                  </div>

                  <div className="pt-2 border-t border-white/5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setState(s => ({ ...s, ditherMode: s.ditherMode === 'floyd-steinberg' ? 'none' : 'floyd-steinberg' }))}
                      className={`py-1.5 px-2 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                        state.ditherMode === 'floyd-steinberg'
                          ? 'bg-teal-600/35 text-teal-200 border-teal-500/40'
                          : 'bg-black/30 text-slate-400 border-white/10 hover:text-white'
                      }`}
                      title="Floyd-Steinberg error diffusion dithering for smooth photo gradients"
                    >
                      Dither: {state.ditherMode === 'floyd-steinberg' ? 'F-S On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setState(s => ({ ...s, despeckle: !s.despeckle }))}
                      className={`py-1.5 px-2 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                        state.despeckle
                          ? 'bg-teal-600/35 text-teal-200 border-teal-500/40'
                          : 'bg-black/30 text-slate-400 border-white/10 hover:text-white'
                      }`}
                      title="Remove isolated single-bead noise pixels after quantization"
                    >
                      Despeckle: {state.despeckle ? 'On' : 'Off'}
                    </button>
                  </div>

                  {/* Max Colors & Finish Filter */}
                  <div className="pt-2 border-t border-white/5 space-y-2">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                        <span>Max Bead Colors</span>
                        <span className="font-mono text-teal-300 font-bold">{state.maxColors ?? 16} colors</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={32}
                        step={1}
                        value={state.maxColors ?? 16}
                        onChange={(e) => setState(s => ({ ...s, maxColors: parseInt(e.target.value, 10) }))}
                        className="w-full h-1.5 bg-black/40 rounded-lg appearance-none cursor-pointer accent-teal-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-300 mb-1">Bead Finish Filter</label>
                      <select
                        value={state.finishFilter || 'all'}
                        onChange={(e) => setState(s => ({ ...s, finishFilter: e.target.value as 'all' | 'no-metallic' | 'opaque-only' }))}
                        className="w-full bg-black/30 border border-white/15 rounded px-2 py-1 text-[11px] text-white outline-none focus:border-teal-400 cursor-pointer"
                      >
                        <option value="all" className="bg-[#052326]">All Finishes</option>
                        <option value="no-metallic" className="bg-[#052326]">Exclude Metallic / Galvanized / AB</option>
                        <option value="opaque-only" className="bg-[#052326]">Opaque &amp; Matte Only</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center p-6 border border-dashed border-white/10 rounded-lg mt-2 bg-black/15 text-slate-400 text-xs">
                Upload a custom reference image to open the Crop and Advanced Prepping Slider Engine!
              </div>
            )}
            </div>)}
          </div>
        </div>
      ) : (
        /* Beader's Handbook Tab */
        <div className="flex flex-col gap-4 flex-1 overflow-y-auto pr-1 select-none">
          <div className="glass-panel p-4 flex flex-col gap-4">
            {/* Header style information */}
            <div className="flex items-start gap-3">
              <div className="p-2 bg-teal-500/10 rounded-lg border border-teal-500/20 text-teal-300">
                <Award size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white mb-0.5">{activeHandbook.style}</h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-medium">Level:</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded leading-none ${
                    activeHandbook.difficulty === 'Beginner' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                    activeHandbook.difficulty === 'Intermediate' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  }`}>
                    {activeHandbook.difficulty}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed border-t border-white/5 pt-3">
              {activeHandbook.description}
            </p>

            {/* Quick Specs Guidelines */}
            <div className="space-y-2.5 p-3 bg-black/15 rounded-lg border border-white/5">
              <h4 className="text-[11px] font-bold text-teal-200 uppercase tracking-wider flex items-center gap-1">
                <CircleDot size={10} className="text-teal-400" />
                Material Guidelines
              </h4>
              <div className="text-xs space-y-2 leading-relaxed">
                <div>
                  <span className="text-slate-400 font-medium block">Best Thread choice</span>
                  <p className="text-slate-200">{activeHandbook.bestThread}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Best Needle size</span>
                  <p className="text-slate-200">{activeHandbook.bestNeedle}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Starting Tension Custom</span>
                  <p className="text-slate-200">{activeHandbook.tensionCustom}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Row Joining & Locking</span>
                  <p className="text-slate-200">{activeHandbook.rowLockingMethod}</p>
                </div>
              </div>
            </div>

            {/* Procedure guide steps */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold text-teal-200 uppercase tracking-wider flex items-center gap-1">
                <Layers size={11} className="text-teal-400" />
                Physical Stitch Procedure
              </h4>
              <p className="text-[11px] text-slate-400 italic">
                {activeHandbook.startingProcedure}
              </p>
              <div className="space-y-2.5">
                {activeHandbook.steps.map((step, idx) => (
                  <div key={idx} className="flex gap-2.5 text-xs text-slate-300 leading-relaxed items-start">
                    <span className="w-5 h-5 rounded-full bg-teal-500/10 border border-teal-500/15 text-teal-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="flex-1">{step}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Tips section */}
            <div className="space-y-2 border-t border-white/5 pt-3">
              <h4 className="text-[11px] font-bold text-teal-200 uppercase tracking-wider flex items-center gap-1">
                <Sparkles size={11} className="text-teal-400" />
                Master Artisan Tips
              </h4>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300 leading-relaxed">
                {activeHandbook.tips.map((tip, idx) => (
                  <li key={idx} className="marker:text-teal-400">{tip}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

