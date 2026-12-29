import React, { useMemo, useState } from 'react';
import {
  BEADING_HANDBOOK,
  BeadingCategory,
  DURABILITY_GUIDE,
  NEEDLE_MATRIX,
  THREAD_MATRIX,
} from '../beadHandbook';
import { CatalogBrowser } from './CatalogBrowser';
import {
  BookOpen,
  Scissors,
  Sparkles,
  Award,
  CircleDot,
  AlertTriangle,
  Database,
  Layers,
  ShieldCheck,
  Search,
} from 'lucide-react';

interface HandbookViewProps {
  activePalette?: string[];
  onAddColorToPalette?: (hex: string, label?: string) => void;
}

type HandbookTab = 'stitches' | 'catalog' | 'materials' | 'durability';

const CATEGORIES: Array<'All' | BeadingCategory> = [
  'All',
  'Off-Loom Weaving',
  'On-Loom Weaving',
  'Fiber-Bead Hybrids',
  'Bead Embroidery',
  'Stringing & Wirework',
];

export const HandbookView: React.FC<HandbookViewProps> = ({
  activePalette = [],
  onAddColorToPalette = () => {},
}) => {
  const [tab, setTab] = useState<HandbookTab>('stitches');
  const [categoryFilter, setCategoryFilter] = useState<'All' | BeadingCategory>('All');
  const [search, setSearch] = useState('');
  const [activeKey, setActiveKey] = useState<string>('Peyote Stitch (Flat)');

  const allEntries = useMemo(() => Object.values(BEADING_HANDBOOK), []);
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (q) {
        return (
          item.style.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.gridGeometry.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allEntries, categoryFilter, search]);

  const activeHandbook = BEADING_HANDBOOK[activeKey] || filteredEntries[0] || allEntries[0];

  const getDifficultyBadgeColor = (diff: string) => {
    switch (diff) {
      case 'Beginner':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'Intermediate':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'Advanced':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      default:
        return 'bg-teal-500/15 text-teal-300 border-teal-500/30';
    }
  };

  return (
    <div className="space-y-5 text-white select-none max-w-6xl mx-auto pb-8">
      {/* Top Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b1c1e]/80 border border-white/10 p-4 rounded-2xl">
        <div className="flex items-center gap-2.5">
          <BookOpen className="text-teal-400" size={20} />
          <div>
            <h2 className="text-lg font-bold tracking-tight">Offline Beading Encyclopedia & Catalog</h2>
            <p className="text-xs text-slate-400">
              {allEntries.length} stitch methods, thread × needle compatibility, durability guide & 4,597 offline bead SKUs.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'stitches', label: `Stitches (${allEntries.length})`, icon: BookOpen },
              { id: 'catalog', label: 'Bead Catalog (4,597)', icon: Database },
              { id: 'materials', label: 'Threads & Needles', icon: Layers },
              { id: 'durability', label: 'Finishes & Durability', icon: ShieldCheck },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                  : 'bg-black/30 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Stitches & Methods */}
      {tab === 'stitches' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter stitches (peyote, CRAW, crochet, kumihimo, bezel...)"
                className="w-full pl-9 pr-3 py-2 bg-black/30 border border-white/15 rounded-xl text-xs text-white placeholder-slate-500 outline-none focus:border-teal-400"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                      : 'bg-black/25 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Technique Picker */}
            <div className="lg:col-span-4 bg-[#0b1c1e]/70 border border-white/10 rounded-2xl p-3 lg:max-h-[68vh] lg:overflow-y-auto space-y-1.5">
              {filteredEntries.map((item) => (
                <button
                  key={item.style}
                  onClick={() => setActiveKey(item.style)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    activeHandbook.style === item.style
                      ? 'bg-teal-500/20 border-teal-400/50 text-white'
                      : 'bg-black/20 border-white/5 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{item.style}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${getDifficultyBadgeColor(item.difficulty)}`}>
                      {item.difficulty}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{item.category}</div>
                </button>
              ))}
            </div>

            {/* Active Technique Deep Dive */}
            {activeHandbook && (
              <div className="lg:col-span-8 bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-teal-400 font-bold">
                      {activeHandbook.category}
                    </span>
                    <h3 className="text-xl font-bold text-white mt-0.5">{activeHandbook.style}</h3>
                    <p className="text-sm text-slate-300 mt-2 leading-relaxed">{activeHandbook.description}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${getDifficultyBadgeColor(activeHandbook.difficulty)}`}>
                    {activeHandbook.difficulty}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-black/25 border border-white/10 rounded-xl p-3">
                    <div className="text-[10px] uppercase text-teal-400 font-bold mb-1">Grid Geometry</div>
                    <div className="text-slate-200">{activeHandbook.gridGeometry}</div>
                  </div>
                  <div className="bg-black/25 border border-white/10 rounded-xl p-3">
                    <div className="text-[10px] uppercase text-teal-400 font-bold mb-1">Drape & Stiffness</div>
                    <div className="text-slate-200">{activeHandbook.drapeStiffness}</div>
                  </div>
                  <div className="bg-black/25 border border-white/10 rounded-xl p-3">
                    <div className="text-[10px] uppercase text-teal-400 font-bold mb-1 flex items-center gap-1">
                      <Scissors size={12} /> Recommended Thread
                    </div>
                    <div className="text-slate-200">{activeHandbook.bestThread}</div>
                  </div>
                  <div className="bg-black/25 border border-white/10 rounded-xl p-3">
                    <div className="text-[10px] uppercase text-teal-400 font-bold mb-1 flex items-center gap-1">
                      <CircleDot size={12} /> Recommended Needle / Hook
                    </div>
                    <div className="text-slate-200">{activeHandbook.bestNeedle}</div>
                  </div>
                </div>

                <div className="bg-black/20 border border-white/10 rounded-xl p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-teal-300 uppercase text-[11px]">Starting Procedure & Tension</div>
                  <p className="text-slate-200">
                    <strong className="text-white">Start:</strong> {activeHandbook.startingProcedure}
                  </p>
                  <p className="text-slate-200">
                    <strong className="text-white">Tension:</strong> {activeHandbook.tensionCustom}
                  </p>
                  <p className="text-slate-200">
                    <strong className="text-white">Row Locking:</strong> {activeHandbook.rowLockingMethod}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-teal-300 mb-2 flex items-center gap-1.5">
                    <Sparkles size={13} /> Step-by-Step Procedure
                  </h4>
                  <ol className="space-y-2 text-xs text-slate-200 list-decimal list-inside">
                    {activeHandbook.steps.map((step, i) => (
                      <li key={i} className="leading-relaxed bg-black/20 px-3 py-2 rounded-lg border border-white/5">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-emerald-950/30 border border-emerald-500/25 rounded-xl p-3.5">
                    <h4 className="text-xs font-bold text-emerald-300 uppercase mb-2 flex items-center gap-1.5">
                      <Award size={13} /> Bench Tips
                    </h4>
                    <ul className="space-y-1.5 text-xs text-emerald-100/90 list-disc list-inside">
                      {activeHandbook.tips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-amber-950/30 border border-amber-500/25 rounded-xl p-3.5">
                    <h4 className="text-xs font-bold text-amber-300 uppercase mb-2 flex items-center gap-1.5">
                      <AlertTriangle size={13} /> Common Failure Modes
                    </h4>
                    <ul className="space-y-1.5 text-xs text-amber-100/90 list-disc list-inside">
                      {activeHandbook.failureModes.map((fm, i) => (
                        <li key={i}>{fm}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Offline Bead Catalog */}
      {tab === 'catalog' && (
        <CatalogBrowser activePalette={activePalette} onAddColorToPalette={onAddColorToPalette} />
      )}

      {/* TAB 3: Threads & Needles Compatibility Matrix */}
      {tab === 'materials' && (
        <div className="space-y-5">
          <div className="bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-4 overflow-x-auto">
            <h3 className="text-sm font-bold text-teal-300 uppercase tracking-wider mb-3">
              Thread, Cord & Beading Wire Matrix
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400">
                  <th className="py-2 pr-3">Thread / Wire</th>
                  <th className="py-2 pr-3">Sizes</th>
                  <th className="py-2 pr-3">Abrasion</th>
                  <th className="py-2 pr-3">Drape</th>
                  <th className="py-2 pr-3">Best For</th>
                  <th className="py-2">Avoid For</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {THREAD_MATRIX.map((t) => (
                  <tr key={t.name}>
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      {t.name}
                      <div className="text-[10px] text-slate-400 font-normal">{t.material}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">{t.sizes}</td>
                    <td className="py-2.5 pr-3">{t.abrasionResistance}</td>
                    <td className="py-2.5 pr-3">{t.drape}</td>
                    <td className="py-2.5 pr-3 text-emerald-200/90">{t.bestFor}</td>
                    <td className="py-2.5 text-amber-200/90">{t.avoidFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-4 overflow-x-auto">
            <h3 className="text-sm font-bold text-teal-300 uppercase tracking-wider mb-3">
              Needles & Steel Crochet Hooks
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400">
                  <th className="py-2 pr-3">Tool</th>
                  <th className="py-2 pr-3">Dimensions</th>
                  <th className="py-2 pr-3">Best Beads</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {NEEDLE_MATRIX.map((n) => (
                  <tr key={n.name}>
                    <td className="py-2.5 pr-3 font-semibold text-white">{n.name}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">{n.sizes}</td>
                    <td className="py-2.5 pr-3">{n.bestBeads}</td>
                    <td className="py-2.5 text-slate-300">{n.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Finishes & Durability */}
      {tab === 'durability' && (
        <div className="bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Miyuki 1–4 Durability Scale (Fading / Rubbing / Dry-Cleaning)</h3>
            <p className="text-xs text-slate-400 mt-1">
              Lower numbers indicate higher durability: <strong>1</strong> = Very High, <strong>2</strong> = High,{' '}
              <strong>3</strong> = Moderate, <strong>4</strong> = Low. High-contact wrapped projects (rings, lighter cases, chokers) should avoid 4-rated rub finishes.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DURABILITY_GUIDE.map((item) => (
              <div key={item.finish} className="bg-black/25 border border-white/10 rounded-xl p-3.5 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">{item.finish}</div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.wearNote}</p>
                </div>
                <span className="font-mono text-xs px-2 py-1 rounded-lg bg-teal-500/20 text-teal-200 border border-teal-500/30 shrink-0">
                  {item.rating}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
