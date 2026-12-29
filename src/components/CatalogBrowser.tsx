import React, { useEffect, useMemo, useState } from 'react';
import {
  CatalogBead,
  getBeadSwatchBackground,
  getCatalogMeta,
  getDurabilityWarning,
  loadBeadCatalog,
} from '../data/beadCatalog';
import { getAllStash, setStashEntry, StashEntry } from '../utils/offlineDb';
import { Search, Plus, Check, AlertTriangle, Package, Sparkles, Database } from 'lucide-react';

interface CatalogBrowserProps {
  activePalette: string[];
  onAddColorToPalette: (hex: string, label?: string) => void;
  highWearProject?: boolean;
}

export const CatalogBrowser: React.FC<CatalogBrowserProps> = ({
  activePalette,
  onAddColorToPalette,
  highWearProject = true,
}) => {
  const [beads, setBeads] = useState<CatalogBead[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('All');
  const [finishFilter, setFinishFilter] = useState('All');
  const [stashOnly, setStashOnly] = useState(false);
  const [hideDiscontinued, setHideDiscontinued] = useState(true);
  const [stash, setStash] = useState<Record<string, StashEntry>>({});
  const [pageLimit, setPageLimit] = useState(80);

  useEffect(() => {
    let active = true;
    Promise.all([loadBeadCatalog(), getAllStash()]).then(([cat, st]) => {
      if (!active) return;
      setBeads(cat);
      setStash(st);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const brands = useMemo(
    () => ['All', ...Array.from(new Set(beads.map((b) => b.brand))).sort()],
    [beads]
  );
  const finishes = useMemo(
    () => ['All', ...Array.from(new Set(beads.map((b) => b.finish))).sort()],
    [beads]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return beads.filter((b) => {
      if (hideDiscontinued && b.discontinued) return false;
      if (brandFilter !== 'All' && b.brand !== brandFilter) return false;
      if (finishFilter !== 'All' && b.finish !== finishFilter) return false;
      if (stashOnly && !stash[b.id]) return false;
      if (q) {
        return (
          b.code.toLowerCase().includes(q) ||
          b.name.toLowerCase().includes(q) ||
          b.brand.toLowerCase().includes(q) ||
          b.line.toLowerCase().includes(q) ||
          b.size.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [beads, query, brandFilter, finishFilter, stashOnly, hideDiscontinued, stash]);

  const toggleStash = async (bead: CatalogBead) => {
    const existing = stash[bead.id];
    if (existing) {
      await setStashEntry(null, bead.id);
      setStash((prev) => {
        const next = { ...prev };
        delete next[bead.id];
        return next;
      });
    } else {
      const entry: StashEntry = { skuId: bead.id, grams: 7.2, updatedAt: Date.now() };
      await setStashEntry(entry, bead.id);
      setStash((prev) => ({ ...prev, [bead.id]: entry }));
    }
  };

  const adjustStashGrams = async (bead: CatalogBead, deltaGrams: number) => {
    const existing = stash[bead.id];
    if (!existing) return;
    const nextGrams = parseFloat((existing.grams + deltaGrams).toFixed(1));
    if (nextGrams <= 0) {
      await setStashEntry(null, bead.id);
      setStash((prev) => {
        const next = { ...prev };
        delete next[bead.id];
        return next;
      });
      return;
    }
    const entry: StashEntry = { ...existing, grams: Math.min(500, nextGrams), updatedAt: Date.now() };
    await setStashEntry(entry, bead.id);
    setStash((prev) => ({ ...prev, [bead.id]: entry }));
  };

  const meta = getCatalogMeta();

  return (
    <div className="space-y-4 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b1c1e]/80 border border-white/10 p-4 rounded-2xl">
        <div className="flex items-center gap-2.5">
          <Database className="text-teal-400" size={20} />
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              Offline Bead Catalog
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                {beads.length.toLocaleString()} SKUs Cached
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Miyuki Delica (1,288 DB codes), Toho, Preciosa Ornela, Matubo, CzechMates & Crystals — 100% offline.
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
            <Package size={14} /> Stash: {Object.keys(stash).length} SKUs
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPageLimit(80);
            }}
            placeholder="Search SKU (DB0010, PF557, Turquoise, SuperDuo...)"
            className="w-full pl-9 pr-3 py-2 bg-black/30 border border-white/15 rounded-xl text-sm text-white placeholder-slate-500 focus:border-teal-400 outline-none"
          />
        </div>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
        >
          {brands.map((b) => (
            <option key={b} value={b} className="bg-[#052326]">
              Brand: {b}
            </option>
          ))}
        </select>
        <select
          value={finishFilter}
          onChange={(e) => setFinishFilter(e.target.value)}
          className="bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
        >
          {finishes.map((f) => (
            <option key={f} value={f} className="bg-[#052326]">
              Finish: {f.replace('_', ' ')}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStashOnly((s) => !s)}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              stashOnly
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/5'
            }`}
          >
            My Stash
          </button>
          <button
            onClick={() => setHideDiscontinued((d) => !d)}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              hideDiscontinued
                ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/5'
            }`}
          >
            Active Only
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400 text-sm">Hydrating offline bead catalog from IndexedDB...</div>
      ) : (
        <>
          <div className="text-xs text-slate-400">
            Showing {Math.min(pageLimit, filtered.length).toLocaleString()} of {filtered.length.toLocaleString()} matching SKUs
          </div>
          {filtered.length === 0 ? (
            <div className="bg-[#0b1c1e]/70 border border-dashed border-white/15 rounded-2xl p-10 text-center space-y-2">
              <Package size={28} className="mx-auto text-slate-500" />
              <p className="text-sm font-semibold text-slate-300">
                {stashOnly && Object.keys(stash).length === 0
                  ? 'Your bead stash is empty.'
                  : 'No matching bead SKUs found.'}
              </p>
              <p className="text-xs text-slate-400">
                {stashOnly && Object.keys(stash).length === 0
                  ? 'Tap the package icon on any bead card to track owned grams in your offline stash.'
                  : 'Try clearing your search or switching brand/finish filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setBrandFilter('All');
                  setFinishFilter('All');
                  setStashOnly(false);
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/35 border border-teal-400/40 text-teal-200 text-xs font-bold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.slice(0, pageLimit).map((bead) => {
              const inPalette = activePalette.some((p) => p.toLowerCase() === bead.hex.toLowerCase());
              const inStash = Boolean(stash[bead.id]);
              const warning = getDurabilityWarning(bead, highWearProject);

              return (
                <div
                  key={bead.id}
                  className="bg-[#0b1c1e]/75 border border-white/10 rounded-xl p-3 flex flex-col gap-2 hover:border-teal-400/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-11 h-11 rounded-lg border border-white/20 shrink-0 shadow-inner"
                      style={{ background: getBeadSwatchBackground(bead.hex, bead.finish) }}
                      title={`${bead.code} (${bead.hex})`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-teal-300 truncate">{bead.code}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 uppercase">
                          {bead.finish.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white truncate" title={bead.name}>
                        {bead.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {bead.brand} {bead.line} {bead.size}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[10px] font-mono bg-black/25 rounded-lg p-1.5 text-slate-300">
                    <div>
                      <span className="text-slate-500 block">OD×Len</span>
                      {bead.odMm}×{bead.lenMm}mm
                    </div>
                    <div>
                      <span className="text-slate-500 block">Hole/BPG</span>
                      {bead.holeMm}mm / {bead.bpg}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Durab.</span>
                      {bead.durability.join('/')}
                    </div>
                  </div>

                  {warning && (
                    <div className="text-[10px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2 py-1 flex items-start gap-1.5">
                      <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                      <span className="leading-snug">{warning}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 mt-auto pt-1">
                    <button
                      onClick={() => onAddColorToPalette(bead.hex, `${bead.code} ${bead.name}`)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        inPalette
                          ? 'bg-teal-500/25 text-teal-200 border border-teal-400/40'
                          : 'bg-teal-600 hover:bg-teal-500 text-white'
                      }`}
                    >
                      {inPalette ? <Check size={13} /> : <Plus size={13} />}
                      {inPalette ? 'In Palette' : 'Add to Palette'}
                    </button>
                    {inStash ? (
                      <div className="flex items-center gap-1 bg-emerald-500/15 border border-emerald-400/40 rounded-lg px-1 py-0.5 text-[11px] font-mono text-emerald-200">
                        <button
                          type="button"
                          onClick={() => void adjustStashGrams(bead, -7.2)}
                          aria-label={`Decrease ${bead.code} stash grams`}
                          className="px-1.5 py-0.5 hover:bg-emerald-500/25 rounded cursor-pointer font-bold"
                        >
                          −
                        </button>
                        <span className="px-0.5">{stash[bead.id].grams.toFixed(1)}g</span>
                        <button
                          type="button"
                          onClick={() => void adjustStashGrams(bead, 7.2)}
                          aria-label={`Increase ${bead.code} stash grams`}
                          className="px-1.5 py-0.5 hover:bg-emerald-500/25 rounded cursor-pointer font-bold"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void toggleStash(bead)}
                        aria-label={`Add ${bead.code} to owned stash`}
                        className="py-1.5 px-2.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors bg-black/30 border-white/10 text-slate-300 hover:bg-white/10"
                        title="Add 1 Tube (7.2g) to Owned Stash"
                      >
                        <Package size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
          {filtered.length > pageLimit && (
            <button
              onClick={() => setPageLimit((n) => n + 80)}
              className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-teal-300 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles size={14} /> Load More SKUs ({filtered.length - pageLimit} remaining)
            </button>
          )}
          {meta && (
            <p className="text-[10px] text-slate-500 leading-relaxed pt-2 border-t border-white/5">
              {meta.attribution}
            </p>
          )}
        </>
      )}
    </div>
  );
};
