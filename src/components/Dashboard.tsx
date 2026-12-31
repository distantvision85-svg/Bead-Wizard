import { ImportedPatternPatch, parseBeadWizardPatternJson } from '../utils/patternImport';
import React, { useEffect, useState } from 'react';
import { AppState } from '../types';
import { SavedProjectRecord } from '../utils/offlineDb';
import {
  FolderPlus,
  Grid,
  Cpu,
  FolderOpen,
  BookOpen,
  Settings,
  Sparkles,
  Compass,
  Headphones,
  Save,
  Trash2,
  Copy,
  Clock,
} from 'lucide-react';

interface DashboardProps {
  state: AppState;
  savedProjects?: SavedProjectRecord[];
  onNavigate: (view: 'editor' | 'create' | 'develop' | 'library' | 'handbook' | 'make') => void;
  onOpenSettings: () => void;
  onSaveProjectSnapshot?: (name: string) => void;
  onLoadSavedProject?: (record: SavedProjectRecord) => void;
  onDuplicateSavedProject?: (record: SavedProjectRecord) => void;
  onDeleteSavedProject?: (id: string) => void;
  onImportPattern?: (patch: ImportedPatternPatch) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  state,
  savedProjects = [],
  onNavigate,
  onOpenSettings,
  onSaveProjectSnapshot,
  onLoadSavedProject,
  onDuplicateSavedProject,
  onDeleteSavedProject,
  onImportPattern,
}) => {
  const [importError, setImportError] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = window.setTimeout(() => setConfirmDeleteId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmDeleteId]);

  const handleQuickSave = () => {
    if (!onSaveProjectSnapshot) return;
    const fallbackName = `${state.targetFormLabel || state.style.split(' ')[0]} (${state.cols}×${state.rows})`;
    onSaveProjectSnapshot(newProjectName.trim() || fallbackName);
    setNewProjectName('');
  };

  return (
    <div className="space-y-4 sm:space-y-5 text-white select-none max-w-6xl mx-auto pt-2 pb-24 lg:py-3 lg:pb-6">
      {/* Visual Header Block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0b1c1e]/70 border border-white/10 p-5 sm:p-6 rounded-2xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-widest bg-teal-500/20 text-teal-300 border border-teal-500/20 uppercase">
              Offline Studio v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.3'}
            </span>
            <span className="text-[11px] font-mono text-slate-400">• 4,597 Bead SKUs Cached</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-teal-300 bg-clip-text text-transparent">
            Bead Wizard Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
            Design calibrated flat & wrapped beadwork patterns, match real Miyuki/TOHO/Preciosa/Matubo SKUs, preview in 3D, and weave hands-free in Bench Make Mode.
          </p>
        </div>

        {/* Active Project Status (Clickable Resume CTA) */}
        <button
          type="button"
          onClick={() => onNavigate('editor')}
          className="text-left bg-black/35 hover:bg-black/50 p-4 rounded-xl border border-white/10 hover:border-teal-400/40 space-y-1.5 shrink-0 w-full md:w-auto md:min-w-[230px] text-xs font-mono transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-teal-400 font-extrabold uppercase tracking-widest flex items-center justify-between gap-2 mb-1">
            <span className="flex items-center gap-1.5">
              <Sparkles size={11} className="animate-pulse" />
              <span>Active Workspace</span>
            </span>
            <span className="text-[10px] text-teal-200 bg-teal-500/20 px-2 py-0.5 rounded-full">Resume →</span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 gap-3">
            <span>Style:</span>
            <strong className="text-white font-semibold truncate max-w-[140px]">{state.style}</strong>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 gap-3">
            <span>Bead:</span>
            <strong className="text-white font-semibold truncate max-w-[140px]">{state.material}</strong>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 gap-3">
            <span>Grid:</span>
            <strong className="text-teal-300 font-bold">{state.cols} × {state.rows} ({(state.cols * state.rows).toLocaleString()})</strong>
          </div>
        </button>
      </div>

      {/* Quick Action Bar — Immediate One-Tap Access Above the Fold */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => onNavigate('editor')}
          className="py-2.5 px-3 rounded-xl bg-teal-600/30 hover:bg-teal-600/45 border border-teal-500/40 text-teal-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Grid size={14} />
          <span>Continue Editing</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <FolderPlus size={14} className="text-teal-300" />
          <span>New Project</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('make')}
          className="py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Headphones size={14} />
          <span>Bench Make</span>
        </button>
        {onImportPattern && (
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = '.json,.beadwizard.json,application/json';
              input.onchange = (e: Event) => {
                const file = (e.target as HTMLInputElement | null)?.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                  const res = parseBeadWizardPatternJson(String(ev.target?.result || ''));
                  if (res.ok) {
                    onImportPattern(res.patch);
                  } else {
                    setImportError(res.error);
                  }
                };
                reader.onerror = () => setImportError('Could not read the selected file.');
                reader.readAsText(file);
              };
              input.click();
            }}
            className="py-2.5 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/35 text-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <FolderOpen size={14} />
            <span>Import Pattern</span>
          </button>
        )}
      </div>
      {importError && (
        <div className="px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs font-medium">
          Import failed: {importError}
        </div>
      )}

      {/* Saved Projects Multi-Project Shelf */}
      {onSaveProjectSnapshot && (
        <div className="bg-[#0b1c1e]/55 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-2">
                  <FolderOpen size={15} className="text-teal-400 shrink-0" />
                  <span>Saved Projects</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400 font-normal whitespace-nowrap">
                  ({savedProjects.length} offline)
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleQuickSave(); }}
                placeholder="Name current draft..."
                aria-label="New saved project name"
                className="bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-400 flex-1 min-w-0 sm:w-52"
              />
              <button
                type="button"
                onClick={handleQuickSave}
                className="px-3 py-1.5 rounded-lg bg-teal-600/30 hover:bg-teal-600/50 border border-teal-500/40 text-teal-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
              >
                <Save size={13} />
                <span>Save<span className="hidden sm:inline"> Snapshot</span></span>
              </button>
            </div>
          </div>

          {savedProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {savedProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="bg-black/30 border border-white/10 hover:border-teal-500/35 rounded-xl p-3 flex flex-col justify-between gap-2 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-white truncate">{proj.name}</h3>
                      <span className="text-[10px] font-mono text-teal-300 shrink-0">{proj.cols}×{proj.rows}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{proj.style} • {proj.material}</p>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 font-mono">
                      <Clock size={10} />
                      <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => onLoadSavedProject?.(proj)}
                      className="flex-1 py-1 px-2 rounded bg-teal-500/20 hover:bg-teal-500/35 text-teal-200 text-[11px] font-bold cursor-pointer transition-colors"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSavedProject?.(proj)}
                      aria-label={`Duplicate ${proj.name}`}
                      title="Duplicate project"
                      className="p-1.5 rounded bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer transition-colors"
                    >
                      <Copy size={12} />
                    </button>
                    {confirmDeleteId === proj.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSavedProject?.(proj.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded bg-red-600/85 hover:bg-red-500 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        aria-label={`Delete ${proj.name}`}
                        title="Delete project"
                        className="p-1.5 rounded bg-red-950/30 hover:bg-red-900/50 text-red-300 cursor-pointer transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No saved snapshots yet. Click <strong className="text-slate-200">Save Snapshot</strong> above to store your current design in offline storage.
            </p>
          )}
        </div>
      )}

      {/* Main Navigation Grid — Compact, Auto-Height Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {[
          {
            key: 'create',
            icon: FolderPlus,
            title: 'Create New Project',
            desc: 'Calibrated flat grids or wrapped 3D forms (BIC/Clipper/Zippo sleeves, rings, chokers, bezels).',
            cta: 'Configure Canvas',
            onClick: () => onNavigate('create'),
          },
          {
            key: 'editor',
            icon: Grid,
            title: 'Drafting Studio & 3D',
            desc: '2D stitch-accurate painting, 4-way symmetry, text stamper, seam shift, and 3D wrap preview.',
            cta: 'Launch Studio',
            onClick: () => onNavigate('editor'),
          },
          {
            key: 'make',
            icon: Headphones,
            title: 'Hands-Free Bench Make',
            desc: 'Step-by-step word-chart chips with offline voice read-aloud, auto-advance timer, and saved progress.',
            cta: 'Start Weaving',
            onClick: () => onNavigate('make'),
          },
          {
            key: 'develop',
            icon: Cpu,
            title: 'Motif Lab',
            desc: 'Generate geometric motifs, stripes, and diamond repeats synced to your active palette.',
            cta: 'Harmonize Motif',
            onClick: () => onNavigate('develop'),
          },
          {
            key: 'library',
            icon: FolderOpen,
            title: 'Pattern Catalog',
            desc: 'Curated heritage and modern patterns ready to load directly into the grid editor.',
            cta: 'Explore Library',
            onClick: () => onNavigate('library'),
          },
          {
            key: 'handbook',
            icon: BookOpen,
            title: 'Artisan Handbook & SKUs',
            desc: '33 stitch methods, thread & needle matrices, durability ratings, and 4,597 offline bead SKUs.',
            cta: 'Open Handbook',
            onClick: () => onNavigate('handbook'),
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className="group text-left bg-[#0d1e21]/75 hover:bg-[#0f2a2e]/95 border border-white/10 hover:border-teal-500/45 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between min-h-[155px] shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.12)]"
            >
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-colors">
                  <Icon size={17} />
                </div>
                <h3 className="font-bold text-sm sm:text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
                  {card.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed font-normal">
                  {card.desc}
                </p>
              </div>
              <div className="flex items-center text-[11px] font-mono font-bold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider pt-3">
                <span>{card.cta}</span>
                <Compass size={11} className="transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer Settings Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-gradient-to-r from-teal-950/30 to-teal-900/15 border border-white/10 p-4 rounded-xl text-xs text-slate-300">
        <span>
          All patterns, 4,597 bead SKUs, and stitch guides run 100% offline in your browser.
        </span>
        <button
          type="button"
          onClick={onOpenSettings}
          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-teal-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <Settings size={13} />
          <span>Preferences & Calibration</span>
        </button>
      </div>
    </div>
  );
};
