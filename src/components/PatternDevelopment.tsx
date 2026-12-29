import { EMPTY_BEAD_COLOR } from '../utils/colorContrast';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, BeadingStyle, BeadMaterial } from '../types';
import { 
  Sparkles, 
  Cpu, 
  Palette, 
  Check, 
  ArrowRight, 
  Compass, 
  HelpCircle,
  HelpCircle as QuestionIcon,
  Layers
} from 'lucide-react';

interface PatternDevelopmentProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  pushToUndo: (snapshot: string[]) => void;
  onNavigateToEditor: () => void;
}

const PALETTE_TEMPLATES = [
  {
    name: 'Wixárika Solar Energy',
    description: 'High frequency Mexican Huichol ceremonial array.',
    colors: ['#ea580c', '#eab308', '#06b6d4', '#1e3a8a', '#ffffff', '#db2777']
  },
  {
    name: 'Sonoran Autumn Forest',
    description: 'Cohesive rust, ochre, terracotta, and cedarwood colors.',
    colors: ['#78350f', '#9a3412', '#b45309', '#d97706', '#f59e0b', '#14532d']
  },
  {
    name: 'Pacific Turquoise Tide',
    description: 'Cool calming ocean currents and coastal shoreline sands.',
    colors: ['#0f766e', '#06b6d4', '#4d7c0f', '#86efac', '#ffffdd', '#1e3a8a']
  },
  {
    name: 'Sovereign Royal Orchid',
    description: 'Elegant amethyst violet mixed with luxury metallic golds.',
    colors: ['#4c1d95', '#6d28d9', '#a78bfa', '#ffd700', '#aa7c11', '#ffffff']
  },
  {
    name: 'Anishinaabe Berry Harvest',
    description: 'Deep crimson rose, summer berries, and sweetgrass green.',
    colors: ['#b91c1c', '#db2777', '#f472b6', '#16a34a', '#bef264', '#ffffff']
  },
  {
    name: 'Obsidian Nocturne Shield',
    description: 'Crisp monochrome tones with high contrast moon silver.',
    colors: ['#030712', '#111827', '#4b5563', '#9ca3af', '#e5e7eb', '#ffffff']
  }
];

export const PatternDevelopment: React.FC<PatternDevelopmentProps> = ({ 
  state, 
  setState, 
  pushToUndo,
  onNavigateToEditor
}) => {
  const [selectedPalette, setSelectedPalette] = useState(0);
  const [activeMotif, setActiveMotif] = useState<'checkers' | 'stripes' | 'center-diamond'>('checkers');
  const [themeStatus, setThemeStatus] = useState('');
  const themeStatusTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (themeStatusTimerRef.current) window.clearTimeout(themeStatusTimerRef.current); }, []);
  const flashStatus = (msg: string) => {
    setThemeStatus(msg);
    if (themeStatusTimerRef.current) window.clearTimeout(themeStatusTimerRef.current);
    themeStatusTimerRef.current = window.setTimeout(() => setThemeStatus(''), 2500);
  };

  const applyColors = (colors: string[]) => {
    setState(s => ({
      ...s,
      palette: [...colors, ...s.palette.filter(c => !colors.includes(c))].slice(0, 50),
      activeColor: colors[0]
    }));
    flashStatus(`Synergized palette colors into active paint options.`);
  };

  const applyMotifPattern = () => {
    pushToUndo(state.gridData);
    const cols = state.cols;
    const rows = state.rows;
    const colors = state.palette.slice(0, 5);
    
    // Fallbacks if active palette lacks colors
    const activeColors = colors.length >= 3 ? colors : ['#ef4444', '#facc15', '#3b82f6', '#ffffff', '#111827'];
    const retGrid = Array(cols * rows).fill(EMPTY_BEAD_COLOR);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;

        if (activeMotif === 'checkers') {
          retGrid[idx] = (r + c) % 2 === 0 ? activeColors[0] : activeColors[1];
        } else if (activeMotif === 'stripes') {
          retGrid[idx] = (r + c) % 4 < 2 ? activeColors[1] : activeColors[2];
        } else if (activeMotif === 'center-diamond') {
          const cx = cols / 2;
          const cy = rows / 2;
          const dist = Math.abs(c - cx) + Math.abs(r - cy);
          if (dist < 4) {
            retGrid[idx] = activeColors[0];
          } else if (dist < 8) {
            retGrid[idx] = activeColors[1];
          } else if (dist < 12) {
            retGrid[idx] = activeColors[2];
          } else {
            retGrid[idx] = EMPTY_BEAD_COLOR;
          }
        }
      }
    }

    setState(s => ({
      ...s,
      sourceImage: null,
      gridData: retGrid
    }));
    flashStatus(`Injected math motif "${activeMotif}" onto seed grid.`);
  };

  return (
    <div className="space-y-6 text-white select-none">
      
      {/* Title */}
      <div className="flex items-center gap-2.5">
        <Cpu className="text-teal-400" size={20} />
        <div>
          <h2 className="text-lg font-bold tracking-tight">Motif & Color Schema Developer</h2>
          <p className="text-xs text-slate-400">Generate mathematical layouts and test custom palette synergies inside your canvas</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Palette generator (6 columns) */}
        <div className="lg:col-span-6 bg-[#161439]/40 border border-white/10 p-5 rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="text-teal-400" size={16} />
            <h3 className="font-bold text-sm">Bead Color Palette Harmonizer</h3>
          </div>

          <p className="text-xs text-slate-300">
            Select an artisan-crafted color range to inject as your primary paints. Traditional color palettes establish the specific spirit of structural work.
          </p>

          <div className="space-y-3.5 pt-2">
            {PALETTE_TEMPLATES.map((palette, pIdx) => (
              <div 
                key={palette.name}
                onClick={() => setSelectedPalette(pIdx)}
                className={`bg-black/25 hover:bg-teal-950/20 border p-3.5 rounded-xl cursor-pointer transition-all flex flex-col gap-2.5 ${
                  selectedPalette === pIdx 
                    ? 'border-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.1)]' 
                    : 'border-white/5 hover:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white block">{palette.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      applyColors(palette.colors);
                    }}
                    className="p-1 px-2 text-[10px] bg-teal-600/30 hover:bg-teal-600 border border-teal-500/30 rounded text-teal-200 hover:text-white transition-all font-extrabold shadow-sm active:scale-95"
                  >
                    Synergize Palette
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 font-normal leading-relaxed">{palette.description}</p>
                <div className="flex items-center gap-1">
                  {palette.colors.map(col => (
                    <div 
                      key={col} 
                      className="w-5.5 h-5.5 rounded border border-white/10" 
                      style={{ backgroundColor: col }} 
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Math motif generator (6 columns) */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Motifs Engine */}
          <div className="bg-[#0b1c1e]/65 border border-white/10 p-5 rounded-2xl space-y-4">
            <div className="flex items-center gap-1.5">
              <Layers className="text-teal-400" size={16} />
              <h3 className="font-bold text-sm">Seeding Motif Generators</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Inject alternating seed layouts instantly onto your current {state.cols}x{state.rows} grid. This wipes your current grid using your top palette colors in repeating mathematical arrangements.
            </p>

            <div className="grid grid-cols-3 gap-2 py-1">
              {[
                { id: 'checkers', label: 'Checkerboard Grid' },
                { id: 'stripes', label: 'Diagonal Stripes' },
                { id: 'center-diamond', label: 'Nested Diamond' }
              ].map(motif => (
                <button
                  key={motif.id}
                  onClick={() => setActiveMotif(motif.id as 'stripes' | 'checkers' | 'center-diamond')}
                  className={`py-2 px-1 text-[11px] font-bold tracking-wide rounded-lg border text-center transition-all cursor-pointer ${
                    activeMotif === motif.id 
                      ? 'bg-teal-600/20 text-teal-200 border-teal-500/30 font-extrabold'
                      : 'bg-black/25 border-white/5 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {motif.label}
                </button>
              ))}
            </div>

            <button
              onClick={applyMotifPattern}
              className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-[#031d20] text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-[0_4px_10px_rgba(20,184,166,0.25)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={13} />
              <span>Overprint Motif Seed Pattern</span>
            </button>
          </div>

          {/* Quick Guidance Box */}
          <div className="bg-gradient-to-tr from-[#13112d]/75 to-[#1a1744]/75 border border-white/10 p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center gap-2">
              <Compass className="text-teal-400" size={15} />
              <span className="text-[10px] font-extrabold text-[#93c5fd] tracking-widest uppercase">Motif Dev Hub Status</span>
            </div>

            {themeStatus ? (
              <div className="p-3 bg-teal-950/25 border border-teal-500/10 rounded-lg text-xs text-teal-200 font-medium animate-pulse">
                {themeStatus}
              </div>
            ) : (
              <div className="p-3 bg-black/20 rounded-lg text-xs text-slate-400 leading-relaxed font-normal">
                No active development seeds generated in this cycle. Select a motif, click Inject, then jump to the Project Editor to modify thread styles.
              </div>
            )}

            <button
              onClick={onNavigateToEditor}
              className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 hover:text-white rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Back to Stitch Editor</span>
              <ArrowRight size={13} />
            </button>
          </div>

        </div>

      </div>

    </div>
  );
};
