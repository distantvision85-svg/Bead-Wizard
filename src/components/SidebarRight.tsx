import React, { useMemo } from 'react';
import { AppState, BeadMaterial, BEAD_SPECS } from '../types';
import { BEADING_HANDBOOK, checkMaterialCompatibility } from '../beadHandbook';
import { countPaintedBeads, isEmptyBead } from '../utils/colorContrast';
import { Lightbulb, AlertTriangle } from 'lucide-react';

interface SidebarRightProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
}

export const SidebarRight: React.FC<SidebarRightProps> = ({ state, setState }) => {
  const activeHandbook = BEADING_HANDBOOK[state.style] || BEADING_HANDBOOK['Peyote Stitch (Flat)'];

  const { paintedCount, uniqueShades } = useMemo(() => {
    const painted = countPaintedBeads(state.gridData);
    const shades = new Set<string>();
    for (const c of state.gridData) {
      if (!isEmptyBead(c)) shades.add(c);
    }
    return { paintedCount: painted, uniqueShades: shades.size };
  }, [state.gridData]);

  const totalCells = state.cols * state.rows;
  const fillPct = totalCells > 0 ? Math.round((paintedCount / totalCells) * 100) : 0;
  const estHours = paintedCount === 0 ? 0 : Math.max(0.1, parseFloat((paintedCount / 120).toFixed(1)));

  // Pick a dynamic tip based on selected material or style
  const getDynamicSuggestion = () => {
    if (state.style === 'Loom Weaving') {
      return `For Loom Weaving, warp ${state.cols + 1} parallel lines of thread (Columns + 1). Keep them gut-string tight!`;
    }
    if (state.style === 'Crochet Tube (6-around)') {
      return `Crochet requires pre-stringing all beads. For ${state.cols}×${state.rows}, string all ${totalCells.toLocaleString()} beads onto your spool first!`;
    }
    if (state.style === 'Tubular Crochet (Cobra Stitch)') {
      return `Cobra Tubular Stitch is optimized for Miyuki Delicas! Tension must be firm to align the diagonal spiral scales cleanly.`;
    }
    if (state.material.includes('Delica')) {
      return `Miyuki Delicas are precision cylinders—keep tension moderate to let them lock into a perfectly flat mosaic.`;
    }
    if (state.material.includes('Round Seed')) {
      return `Round seed beads have gentle size variance. Pull slightly firmer to keep the rows securely columned.`;
    }
    return activeHandbook.tips[1] || activeHandbook.tips[0];
  };

  const suggestion = getDynamicSuggestion();
  const compatibilityWarnings = checkMaterialCompatibility(state.material, state.style);

  return (
    <aside className="flex flex-col gap-4 flex-1 h-full w-full">
      <div className="glass-panel p-4 flex-1 flex flex-col">
        <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-3 font-semibold">Bead Editor</h3>

        <div className="mb-4">
          <label htmlFor="sidebar-right-material" className="block text-[13px] mb-1.5 text-slate-300">
            Bead Material
          </label>
          <select
            id="sidebar-right-material"
            className="w-full bg-black/20 border border-white/15 p-2 rounded-md text-white text-sm outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-all cursor-pointer"
            value={state.material}
            onChange={(e) => {
              const selectedMaterial = e.target.value as BeadMaterial;
              setState(s => {
                const spec = BEAD_SPECS[selectedMaterial];
                if (spec) {
                  return {
                    ...s,
                    material: selectedMaterial,
                    spacing: spec.size
                  };
                }
                return { ...s, material: selectedMaterial };
              });
            }}
          >
            <optgroup label="Miyuki Delica (Cylinder)" className="bg-[#052326] text-slate-300">
              <option value="Miyuki Delica 15/0">Miyuki Delica 15/0</option>
              <option value="Miyuki Delica 11/0">Miyuki Delica 11/0</option>
              <option value="Miyuki Delica 10/0">Miyuki Delica 10/0</option>
              <option value="Miyuki Delica 8/0">Miyuki Delica 8/0</option>
            </optgroup>
            <optgroup label="Miyuki Round (Seed)" className="bg-[#052326] text-slate-300">
              <option value="Miyuki Round Seed 15/0">Miyuki Round Seed 15/0</option>
              <option value="Miyuki Round Seed 11/0">Miyuki Round Seed 11/0</option>
              <option value="Miyuki Round Seed 8/0">Miyuki Round Seed 8/0</option>
              <option value="Miyuki Round Seed 6/0">Miyuki Round Seed 6/0</option>
            </optgroup>
            <optgroup label="Toho Cylinder & Demi-Round" className="bg-[#052326] text-slate-300">
              <option value="Toho Aiko 11/0">Toho Aiko 11/0 (Precision)</option>
              <option value="Toho Treasures 11/0">Toho Treasures 11/0</option>
              <option value="Toho Demi-Round 11/0">Toho Demi-Round 11/0</option>
            </optgroup>
            <optgroup label="Toho Round (Seed)" className="bg-[#052326] text-slate-300">
              <option value="Toho Round Seed 15/0">Toho Round Seed 15/0</option>
              <option value="Toho Round Seed 11/0">Toho Round Seed 11/0</option>
              <option value="Toho Round Seed 8/0">Toho Round Seed 8/0</option>
              <option value="Toho Round Seed 6/0">Toho Round Seed 6/0</option>
            </optgroup>
            <optgroup label="Preciosa Ornela (Rocaille)" className="bg-[#052326] text-slate-300">
              <option value="Preciosa Ornela 15/0">Preciosa Ornela 15/0</option>
              <option value="Preciosa Ornela 11/0">Preciosa Ornela 11/0</option>
              <option value="Preciosa Ornela 10/0">Preciosa Ornela 10/0</option>
              <option value="Preciosa Ornela 8/0">Preciosa Ornela 8/0</option>
              <option value="Preciosa Ornela 6/0">Preciosa Ornela 6/0</option>
            </optgroup>
            <optgroup label="Specialty, Two-Hole & Crystal" className="bg-[#052326] text-slate-300">
              <option value="Miyuki Tila 5x5mm">Miyuki Tila 5x5mm (Square)</option>
              <option value="Miyuki Half Tila">Miyuki Half Tila (Rect.)</option>
              <option value="Miyuki Quarter Tila">Miyuki Quarter Tila (5×1.2mm)</option>
              <option value="Miyuki Bugle 3mm">Miyuki Bugle 3mm</option>
              <option value="Miyuki Bugle 6mm">Miyuki Bugle 6mm</option>
              <option value="Matubo SuperDuo 2.5x5mm">Matubo SuperDuo 2.5×5mm</option>
              <option value="Matubo MiniDuo 2x4mm">Matubo MiniDuo 2×4mm</option>
              <option value="Matubo GemDuo 8x5mm">Matubo GemDuo 8×5mm</option>
              <option value="CzechMates Tile 6x6mm">CzechMates Tile 6×6mm</option>
              <option value="Preciosa Bicone 4mm">Preciosa Bicone 4mm</option>
              <option value="Charlotte Cut 13/0">Charlotte Cut 13/0 (Cut)</option>
              <option value="Charlotte Cut 15/0">Charlotte Cut 15/0 (Cut)</option>
            </optgroup>
          </select>
          {compatibilityWarnings.length > 0 && (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-300 text-[10px] uppercase tracking-wider">
                <AlertTriangle size={12} />
                <span>Material × Stitch Notice</span>
              </div>
              {compatibilityWarnings.map((w, idx) => (
                <p key={idx} className="leading-snug text-amber-100/90">{w}</p>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 p-3 border border-dashed border-white/15 rounded-lg bg-black/10 space-y-1.5">
          <h4 className="text-[13px] font-medium mb-2 text-teal-200">Pattern Stats</h4>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Active Style</span>
            <span className="font-medium text-teal-200 truncate max-w-[140px]" title={state.style}>{state.style}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Dimensions</span>
            <span className="font-medium text-white">{state.cols} × {state.rows}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Painted Beads</span>
            <span className="font-medium text-white">
              {paintedCount.toLocaleString()} / {totalCells.toLocaleString()} ({fillPct}%)
            </span>
          </div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Estimated Time</span>
            <span className="font-medium text-white">
              {estHours === 0 ? '0 hrs' : `${estHours} hrs`}
            </span>
          </div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Color Count</span>
            <span className="font-medium text-white">
              {uniqueShades} {uniqueShades === 1 ? 'Shade' : 'Shades'}
            </span>
          </div>
        </div>
      </div>

      {state.showArtisanTooltips !== false && (
      <div className="glass-panel p-4 min-h-[140px] flex flex-col justify-center items-center text-center">
        <div className="text-xs text-slate-400 mb-2 uppercase tracking-wide font-semibold flex items-center gap-1">
          <Lightbulb size={12} className="text-yellow-400" />
          <span>Artisan Suggestion</span>
        </div>
        <p className="text-[13px] italic text-slate-200 leading-relaxed mb-3">
          "{suggestion}"
        </p>
        <div className="text-[11px] text-slate-400 font-mono">
          Needle Choice: <span className="text-teal-300">{activeHandbook.bestNeedle.split(' ')[0]}</span>
        </div>
      </div>
      )}
    </aside>
  );
};
