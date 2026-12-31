import React, { useEffect, useMemo, useState } from 'react';
import { AppState, BeadMaterial, BEAD_SPECS } from '../types';
import { BEADING_HANDBOOK, checkMaterialCompatibility } from '../beadHandbook';
import { countPaintedBeads, isEmptyBead } from '../utils/colorContrast';
import { CatalogBead, loadBeadCatalog, matchHexToCatalogBead } from '../data/beadCatalog';
import { getAllStash, setStashEntry, StashEntry } from '../utils/offlineDb';
import { saveOrShareFile } from '../utils/nativeBridge';
import { transposeGridToMaterial } from '../utils/patternTools';
import {
  Lightbulb,
  AlertTriangle,
  Search,
  ShoppingCart,
  PackageMinus,
  Repeat,
  Check,
  X,
} from 'lucide-react';

interface SidebarRightProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  pushToUndo?: (snapshot: string[]) => void;
  showToast?: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export const SidebarRight: React.FC<SidebarRightProps> = ({
  state,
  setState,
  pushToUndo,
  showToast,
}) => {
  const activeHandbook = BEADING_HANDBOOK[state.style] || BEADING_HANDBOOK['Peyote Stitch (Flat)'];
  const [catalog, setCatalog] = useState<CatalogBead[]>([]);
  const [stash, setStash] = useState<Record<string, StashEntry>>({});
  const [deductConfirm, setDeductConfirm] = useState(false);
  const deductTimerRef = React.useRef<number | null>(null);
  useEffect(() => () => { if (deductTimerRef.current) window.clearTimeout(deductTimerRef.current); }, []);

  useEffect(() => {
    loadBeadCatalog().then(setCatalog);
    getAllStash().then(setStash);
  }, []);

  const { paintedCount, colorCounts } = useMemo(() => {
    const painted = countPaintedBeads(state.gridData);
    const counts = new Map<string, number>();
    for (const c of state.gridData) {
      if (!isEmptyBead(c)) {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    return { paintedCount: painted, colorCounts: counts };
  }, [state.gridData]);

  const spec = BEAD_SPECS[state.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const bpg = spec.beadsPerGram || 200;

  const bomRows = useMemo(() => {
    return Array.from(colorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([hex, count]) => {
        const match = catalog.length
          ? matchHexToCatalogBead(hex, catalog, { material: state.material, excludeDiscontinued: true })
          : null;
        const gramsNeeded = parseFloat(((count / bpg) * 1.1).toFixed(2));
        const skuId = match?.bead.id || '';
        const ownedGrams = skuId && stash[skuId] ? stash[skuId].grams : 0;
        const shortfallGrams = Math.max(0, parseFloat((gramsNeeded - ownedGrams).toFixed(2)));
        return {
          hex,
          count,
          gramsNeeded,
          skuId,
          skuCode: match ? match.bead.code : hex.toUpperCase(),
          skuName: match ? match.bead.name : 'Custom Color',
          ownedGrams,
          shortfallGrams,
        };
      });
  }, [colorCounts, catalog, state.material, bpg, stash]);

  const shortfallItems = useMemo(() => bomRows.filter((r) => r.shortfallGrams > 0), [bomRows]);

  const totalCells = state.cols * state.rows;
  const fillPct = totalCells > 0 ? Math.round((paintedCount / totalCells) * 100) : 0;
  const estHours = paintedCount === 0 ? 0 : Math.max(0.1, parseFloat((paintedCount / 120).toFixed(1)));

  const handleTransposeToMaterial = (targetMaterial: BeadMaterial) => {
    if (!catalog.length) {
      showToast?.('Bead catalog still loading — try again in a moment', 'info');
      return;
    }
    if (pushToUndo) pushToUndo(state.gridData);
    const result = transposeGridToMaterial(
      state.gridData,
      state.palette,
      state.activeColor,
      targetMaterial,
      catalog
    );
    const targetSpec = BEAD_SPECS[targetMaterial];
    setState((s) => ({
      ...s,
      sourceImage: null,
      material: targetMaterial,
      spacing: targetSpec ? targetSpec.size : s.spacing,
      gridData: result.gridData,
      palette: result.palette,
      activeColor: result.activeColor,
      highlightedColor: null,
    }));
    showToast?.(`Transposed ${result.mappedCount} colors to ${targetMaterial} SKUs`, 'success');
  };

  const handleCopyShoppingList = async () => {
    const list = shortfallItems.length > 0 ? shortfallItems : bomRows;
    if (list.length === 0) {
      showToast?.('Paint beads first to generate a shopping list', 'info');
      return;
    }
    const header = `Bead-Wizard Shopping List (${state.material} — ${state.cols}×${state.rows})`;
    const lines = list.map((r) => {
      const needTxt = r.ownedGrams > 0
        ? `Buy ${r.shortfallGrams.toFixed(2)}g (Need ${r.gramsNeeded.toFixed(2)}g, Own ${r.ownedGrams.toFixed(1)}g)`
        : `Buy ${r.gramsNeeded.toFixed(2)}g (${r.count} beads)`;
      return `- ${r.skuCode} ${r.skuName}: ${needTxt}`;
    });
    const text = [header, ...lines].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(`Copied ${list.length} SKU shopping list to clipboard`, 'success');
    } catch {
      try {
        await saveOrShareFile({
          filename: `bead-wizard-shopping-list-${state.cols}x${state.rows}.txt`,
          content: text,
          mimeType: 'text/plain;charset=utf-8',
        });
        showToast?.(`Exported ${list.length} SKU shopping list`, 'success');
      } catch {
        showToast?.('Could not copy or share shopping list', 'error');
      }
    }
  };

  const handleDeductFromStash = async () => {
    if (!deductConfirm) {
      setDeductConfirm(true);
      if (deductTimerRef.current) window.clearTimeout(deductTimerRef.current);
      deductTimerRef.current = window.setTimeout(() => setDeductConfirm(false), 4000);
      return;
    }
    setDeductConfirm(false);
    let updated = 0;
    const nextStash = { ...stash };
    for (const row of bomRows) {
      if (!row.skuId || !nextStash[row.skuId]) continue;
      const remaining = Math.max(0, parseFloat((nextStash[row.skuId].grams - row.gramsNeeded).toFixed(2)));
      if (remaining <= 0) {
        await setStashEntry(null, row.skuId);
        delete nextStash[row.skuId];
      } else {
        const entry: StashEntry = { ...nextStash[row.skuId], grams: remaining, updatedAt: Date.now() };
        await setStashEntry(entry, row.skuId);
        nextStash[row.skuId] = entry;
      }
      updated++;
    }
    setStash(nextStash);
    if (updated > 0) {
      showToast?.(`Deducted pattern beads from ${updated} stash SKU(s)`, 'success');
    } else {
      showToast?.('No matching SKUs found in your Bead Stash to deduct', 'info');
    }
  };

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
    <aside className="flex flex-col gap-3 flex-1 h-full w-full overflow-y-auto pr-0.5">
      <div className="glass-panel p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] uppercase tracking-wider text-teal-300 font-bold">
            BOM &amp; Stash ({bomRows.length})
          </h3>
          {state.highlightedColor && (
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, highlightedColor: null }))}
              className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30 flex items-center gap-1 cursor-pointer"
            >
              <X size={10} /> Clear Find
            </button>
          )}
        </div>

        {bomRows.length === 0 ? (
          <p className="text-[11px] text-slate-400 italic">Paint beads to see SKU counts, Find spotlight, and stash shortfall.</p>
        ) : (
          <>
            <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-0.5">
              {bomRows.map((row) => {
                const isFound = state.highlightedColor === row.hex;
                return (
                  <div
                    key={row.hex}
                    className={`flex items-center justify-between gap-1.5 p-1.5 rounded-md border text-[11px] transition-colors ${
                      isFound
                        ? 'bg-amber-500/20 border-amber-400/60'
                        : 'bg-black/25 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          highlightedColor: s.highlightedColor === row.hex ? null : row.hex,
                        }))
                      }
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                      title={`Click to ${isFound ? 'stop highlighting' : 'find & spotlight'} ${row.skuCode} on canvas`}
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                        style={{ backgroundColor: row.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-white truncate flex items-center gap-1">
                          <span>{row.skuCode}</span>
                          <Search size={10} className={isFound ? 'text-amber-300' : 'text-slate-500'} />
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {row.count} pcs · {row.gramsNeeded}g
                        </div>
                      </div>
                    </button>
                    <div className="shrink-0 text-right">
                      {row.shortfallGrams <= 0 ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          In Stash
                        </span>
                      ) : row.ownedGrams > 0 ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                          +{row.shortfallGrams}g
                        </span>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-400">
                          0g owned
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={handleCopyShoppingList}
                className="py-1.5 px-2 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/30 text-emerald-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                title="Copy shortfall SKUs to clipboard"
              >
                <ShoppingCart size={11} />
                <span>Shop ({shortfallItems.length})</span>
              </button>
              <button
                type="button"
                onClick={handleDeductFromStash}
                className={`py-1.5 px-2 rounded border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  deductConfirm
                    ? 'bg-rose-600/40 border-rose-400 text-white'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                }`}
                title="Subtract this pattern's grams from your saved Bead Stash"
              >
                {deductConfirm ? <Check size={11} /> : <PackageMinus size={11} />}
                <span>{deductConfirm ? 'Confirm?' : 'Deduct Stash'}</span>
              </button>
            </div>
          </>
        )}
      </div>

      <div className="glass-panel p-4 flex flex-col gap-3">
        <h3 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Bead Material &amp; Transpose</h3>

        <div>
          <label htmlFor="sidebar-right-material" className="block text-[12px] mb-1 text-slate-300">
            Active Material
          </label>
          <select
            id="sidebar-right-material"
            className="w-full bg-black/20 border border-white/15 p-2 rounded-md text-white text-xs outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-all cursor-pointer"
            value={state.material}
            onChange={(e) => {
              const selectedMaterial = e.target.value as BeadMaterial;
              setState((s) => {
                const nextSpec = BEAD_SPECS[selectedMaterial];
                return {
                  ...s,
                  material: selectedMaterial,
                  spacing: nextSpec ? nextSpec.size : s.spacing,
                };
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

          <button
            type="button"
            onClick={() => handleTransposeToMaterial(state.material)}
            disabled={catalog.length === 0 || paintedCount === 0}
            className="mt-2 w-full py-1.5 px-2.5 rounded-md bg-teal-500/15 hover:bg-teal-500/25 disabled:opacity-40 border border-teal-500/30 text-teal-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            title="Remaps every painted bead & palette swatch to the closest real SKU in the selected material via CIEDE2000"
          >
            <Repeat size={12} />
            <span>Transpose Colors to {state.material.split(' ').slice(0, 2).join(' ')} SKUs</span>
          </button>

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

        <div className="p-3 border border-dashed border-white/15 rounded-lg bg-black/10 space-y-1">
          <h4 className="text-[12px] font-semibold mb-1.5 text-teal-200">Pattern Stats</h4>
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Style</span>
            <span className="font-medium text-teal-200 truncate max-w-[140px]" title={state.style}>{state.style}</span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Grid</span>
            <span className="font-medium text-white">{state.cols} × {state.rows}</span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Painted</span>
            <span className="font-medium text-white">
              {paintedCount.toLocaleString()} ({fillPct}%)
            </span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Est. Time</span>
            <span className="font-medium text-white">{estHours === 0 ? '0 hrs' : `${estHours} hrs`}</span>
          </div>
        </div>
      </div>

      {/* Artisan Suggestion Tip */}
      {state.showArtisanTooltips !== false && (
        <div className="glass-panel p-3.5 flex flex-col justify-center items-center text-center">
          <div className="text-[11px] text-slate-400 mb-1.5 uppercase tracking-wide font-semibold flex items-center gap-1">
            <Lightbulb size={12} className="text-yellow-400" />
            <span>Artisan Suggestion</span>
          </div>
          <p className="text-[12px] italic text-slate-200 leading-relaxed mb-2">
            &ldquo;{suggestion}&rdquo;
          </p>
          <div className="text-[10px] text-slate-400 font-mono">
            Needle Choice: <span className="text-teal-300">{activeHandbook.bestNeedle.split(' ')[0]}</span>
          </div>
        </div>
      )}
    </aside>
  );
};
