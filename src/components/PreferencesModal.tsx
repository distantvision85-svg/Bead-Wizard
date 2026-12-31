import { detectColorVisionConflicts } from '../utils/colorVision';
import { saveOrShareFile, isNativeAndroid } from '../utils/nativeBridge';
import { checkForAppUpdate, GITHUB_RELEASES_PAGE, UpdateCheckResult } from '../utils/updateChecker';
import { MIN_GRID_DIM, MAX_GRID_DIM } from '../types';
import { resizeGridPreservingBeads } from '../utils/patternTools';
import React, { useState, useEffect, useRef } from 'react';
import { AppState } from '../types';
import { clearOfflineDb, getAllStash, listProjectsFromDb, saveProjectToDb, setStashEntry, SavedProjectRecord, StashEntry } from '../utils/offlineDb';
import { getStitchLattice } from '../utils/wrappingEngine';
import { Settings, X, Check } from 'lucide-react';

interface PreferencesModalProps {
  open: boolean;
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onClose: () => void;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  onRestoreState?: (restored: Partial<AppState>) => void;
  onProjectsRestored?: () => void;
}

const AUTO_SAVE_OPTIONS: ReadonlyArray<'30s' | '1m' | '5m' | 'manual'> = ['30s', '1m', '5m', 'manual'];

const BACKDROP_THEMES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#023c40', label: 'Turquoise Slate' },
  { hex: '#0f172a', label: 'Cosmic Slate' },
  { hex: '#1e1b4b', label: 'Indigo Violet' },
  { hex: '#0b0b0f', label: 'Abyssal Black' },
];

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  open,
  state,
  setState,
  onClose,
  showToast,
  onRestoreState,
  onProjectsRestored,
}) => {
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const installedVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.5';

  const handleCheckForUpdates = async () => {
    setCheckingUpdate(true);
    try {
      if (!isNativeAndroid() && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update().catch(() => {});
      }
      const res = await checkForAppUpdate(installedVersion);
      setUpdateResult(res);
      if (res.status === 'update-available') {
        showToast(`Update v${res.latestVersion} available!`, 'info');
      } else if (res.status === 'up-to-date') {
        showToast(`Bead Wizard v${installedVersion} is up to date.`, 'success');
      } else if (res.status === 'offline') {
        showToast('Offline — connect to check for updates.', 'info');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmFactoryReset(false);
      return;
    }
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Artisan Preferences"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
    >
      <div ref={dialogRef} className="bg-[#031d20] border border-white/10 rounded-2xl w-full max-w-[550px] overflow-hidden shadow-2xl shrink-0">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-teal-950/25 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings size={20} className="text-teal-400 animate-spin-slow" />
            <h2 className="text-base font-bold text-white tracking-tight">Global Artisan Preferences</h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Preferences"
            className="p-1 px-2.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg transition-colors border border-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-5 max-h-[82dvh] sm:max-h-[75vh] overflow-y-auto hide-scrollbar">
          {/* Measurement Unit Standard */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Artisan Sizing Standard
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, unitSystem: 'metric' }))}
                className={`py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  (state.unitSystem || 'metric') === 'metric'
                    ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Metric System (cm, mm)
              </button>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, unitSystem: 'imperial' }))}
                className={`py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  state.unitSystem === 'imperial'
                    ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Imperial System (inches)
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Controls structural blueprint sizing readout calculations and export templates.
            </p>
          </div>

          {/* Pattern Spacing Calibration Offset */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
                Drafting Calibration Offset
              </label>
              <span className="text-xs font-mono text-teal-300">
                {(state.calibrationOffset || 0.0).toFixed(2)} mm
              </span>
            </div>
            <input
              type="range"
              min="-0.5"
              max="1.5"
              step="0.05"
              value={state.calibrationOffset !== undefined ? state.calibrationOffset : 0.0}
              onChange={(e) => setState((s) => ({ ...s, calibrationOffset: parseFloat(e.target.value) }))}
              className="w-full h-1 bg-black/40 rounded accent-teal-500 cursor-pointer"
            />
            <p className="text-[10px] text-slate-400">
              Compensates virtual spacing for stitch needle size, thread tension, and draw friction.
            </p>
          </div>

          {/* Interactive Spacing Bounds */}
          <div className="space-y-2 bg-black/20 p-3.5 rounded-xl border border-white/5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Interactive Spacing Bounds
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>Tight Bounds (Min)</span>
                  <span className="font-mono text-white">{(state.minSpacingBound ?? 0.2).toFixed(1)} mm</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.5"
                  step="0.1"
                  value={state.minSpacingBound ?? 0.2}
                  onChange={(e) => {
                    const nextMin = parseFloat(e.target.value);
                    setState((s) => {
                      const nextMax = Math.max(nextMin + 0.5, s.maxSpacingBound ?? 3.0);
                      const nextSpacing = Math.max(nextMin, s.spacing);
                      return {
                        ...s,
                        minSpacingBound: nextMin,
                        maxSpacingBound: nextMax,
                        spacing: nextSpacing,
                        ...(s.tubularSpecMode === 'dimensions'
                          ? (() => {
                              const isTubular =
                                s.style.includes('Tubular') ||
                                s.style.includes('Rope') ||
                                s.style.includes('Spiral') ||
                                s.style.includes('Crochet') ||
                                s.style.includes('Pouch') ||
                                s.style.includes('Bottle');
                              const lattice = getStitchLattice(s.style, s.material);
                              const effectiveStep = Math.max(0.2, nextSpacing || lattice.cellWidthMm);
                              const nextCols = isTubular
                                ? Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round((Math.PI * (s.tubularTargetDiameter ?? 15)) / effectiveStep)))
                                : Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round((s.flatTargetWidth ?? 50) / effectiveStep)));
                              return {
                                cols: nextCols,
                                gridData: s.sourceImage
                                  ? s.gridData
                                  : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, nextCols, s.rows),
                              };
                            })()
                          : {}),
                      };
                    });
                  }}
                  className="w-full h-1 bg-black/40 rounded accent-teal-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>Loose Bounds (Max)</span>
                  <span className="font-mono text-white">{(state.maxSpacingBound ?? 3.0).toFixed(1)} mm</span>
                </div>
                <input
                  type="range"
                  min="1.6"
                  max="6.0"
                  step="0.1"
                  value={state.maxSpacingBound ?? 3.0}
                  onChange={(e) => {
                    const nextMax = parseFloat(e.target.value);
                    setState((s) => {
                      const nextMin = Math.min(nextMax - 0.5, s.minSpacingBound ?? 0.2);
                      const nextSpacing = Math.min(nextMax, s.spacing);
                      return {
                        ...s,
                        minSpacingBound: nextMin,
                        maxSpacingBound: nextMax,
                        spacing: nextSpacing,
                        ...(s.tubularSpecMode === 'dimensions'
                          ? (() => {
                              const isTubular =
                                s.style.includes('Tubular') ||
                                s.style.includes('Rope') ||
                                s.style.includes('Spiral') ||
                                s.style.includes('Crochet') ||
                                s.style.includes('Pouch') ||
                                s.style.includes('Bottle');
                              const lattice = getStitchLattice(s.style, s.material);
                              const effectiveStep = Math.max(0.2, nextSpacing || lattice.cellWidthMm);
                              const nextCols = isTubular
                                ? Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round((Math.PI * (s.tubularTargetDiameter ?? 15)) / effectiveStep)))
                                : Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round((s.flatTargetWidth ?? 50) / effectiveStep)));
                              return {
                                cols: nextCols,
                                gridData: s.sourceImage
                                  ? s.gridData
                                  : resizeGridPreservingBeads(s.gridData, s.cols, s.rows, nextCols, s.rows),
                              };
                            })()
                          : {}),
                      };
                    });
                  }}
                  className="w-full h-1 bg-black/40 rounded accent-teal-500 cursor-pointer"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed font-normal">
              Modulates the spectrum range and quick-presets (Tight, Medium, Loose) inside the sidebar workspace.
            </p>
          </div>

          {/* Auto Save Draft Interval */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Draft Auto-Save Frequency
            </label>
            <div className="grid grid-cols-4 gap-1 bg-black/40 p-1 rounded-lg border border-white/5 text-[11px] text-slate-300">
              {AUTO_SAVE_OPTIONS.map((interval) => (
                <button
                  key={interval}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, autoSaveInterval: interval }))}
                  className={`py-1.5 rounded-md font-bold transition-all capitalize cursor-pointer ${
                    (state.autoSaveInterval || '1m') === interval
                      ? 'bg-teal-500/20 text-teal-200 font-extrabold border border-teal-500/20'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {interval === 'manual' ? 'Manual' : interval}
                </button>
              ))}
            </div>
          </div>

          {/* Stage Backdrop Theme */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Bead Stage Backdrop Theme
            </label>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {BACKDROP_THEMES.map((t) => (
                <button
                  key={t.hex}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, themePreference: t.hex }))}
                  className={`flex items-center gap-1.5 p-2 rounded-lg border transition-all text-left text-xs text-slate-200 cursor-pointer ${
                    (state.themePreference || '#023c40') === t.hex
                      ? 'bg-teal-600/15 border-teal-500/40 text-teal-200 font-bold'
                      : 'bg-black/20 border-white/5 hover:border-white/10'
                  }`}
                >
                  <div className="w-3.5 h-3.5 rounded-full border border-white/10 shrink-0" style={{ backgroundColor: t.hex }} />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Export Configuration */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Pattern Export Configuration
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-black/40 rounded-xl border border-white/5 mb-2">
              {(['150', '300'] as const).map((dpi) => (
                <button
                  key={dpi}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, exportDpi: dpi }))}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    (state.exportDpi || '300') === dpi
                      ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {dpi} DPI
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
              {(['pdf', 'png', 'svg'] as const).map((format) => (
                <button
                  key={format}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, exportFormat: format }))}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all uppercase cursor-pointer ${
                    (state.exportFormat || 'pdf') === format
                      ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {format}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-2 px-1">
              <input
                type="checkbox"
                id="includeSummary"
                checked={state.exportIncludeSummary ?? true}
                onChange={(e) => setState((s) => ({ ...s, exportIncludeSummary: e.target.checked }))}
                className="accent-teal-500 bg-black/40 cursor-pointer"
              />
              <label htmlFor="includeSummary" className="text-[10px] text-slate-300 cursor-pointer">
                Include bead color inventory & Bill of Materials table
              </label>
            </div>
          </div>

          {/* Interface Scaling & Accessibility */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
              Interface Scaling & Accessibility
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-black/40 rounded-xl border border-white/5 mb-2">
              {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
                <button
                  key={density}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, uiDensity: density }))}
                  className={`py-1.5 rounded-lg text-[10px] font-bold transition-all capitalize cursor-pointer ${
                    (state.uiDensity || 'comfortable') === density
                      ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {density} UI
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5 mb-2">
              <div>
                <label className="text-[11px] font-bold text-slate-200 block">High Contrast Mode</label>
                <p className="text-[10px] text-slate-400 font-medium">Increases panel borders and glass surface contrast.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(state.highContrastMode)}
                aria-label="Toggle High Contrast Mode"
                onClick={() => setState((s) => ({ ...s, highContrastMode: !s.highContrastMode }))}
                className={`w-10 h-5 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                  state.highContrastMode
                    ? 'bg-teal-600 border-teal-400/30 flex justify-end'
                    : 'bg-slate-700/40 border-slate-600 flex justify-start'
                }`}
              >
                <div className="w-3.5 h-3.5 bg-white rounded-full shadow-md" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-black/40 rounded-xl border border-white/5">
              {(['none', 'protanopia', 'deuteranopia', 'tritanopia'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, colorblindMode: mode }))}
                  className={`py-2 rounded-lg text-[11px] font-bold transition-all capitalize cursor-pointer ${
                    (state.colorblindMode || 'none') === mode
                      ? 'bg-cyan-600/25 text-cyan-200 border border-cyan-500/35 font-extrabold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Simulates real color-vision appearance on the 2D canvas, prints high-contrast bead symbols (A, B, C…), and flags low-contrast palette pairs.
            </p>
            {(() => {
              const conflicts = detectColorVisionConflicts(state.palette, state.colorblindMode);
              if (conflicts.length === 0) return null;
              return (
                <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/35 space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-200">
                    Low-Contrast Palette Pairs ({state.colorblindMode})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {conflicts.map((c, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/40 border border-amber-500/25 text-[11px] font-mono text-amber-100">
                        <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: c.hexA }} />
                        <span>≈</span>
                        <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: c.hexB }} />
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Artisan Guidelines Overlay */}
          <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
            <div>
              <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">
                Artisan Guidelines Overlay
              </label>
              <p className="text-[10px] text-slate-400 font-medium">
                Display live stitch tips inside the right editor panel.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.showArtisanTooltips !== false}
              aria-label="Toggle Artisan Guidelines"
              onClick={() => setState((s) => ({ ...s, showArtisanTooltips: s.showArtisanTooltips === false }))}
              className={`w-11 h-6 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                state.showArtisanTooltips !== false
                  ? 'bg-teal-600 border-teal-400/30 flex justify-end'
                  : 'bg-slate-700/40 border-slate-600 flex justify-start'
              }`}
            >
              <div className="w-4 h-4 bg-white rounded-full shadow-md" />
            </button>
          </div>

          {/* Tactile Haptics */}
          <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
            <div>
              <label className="text-[11px] font-bold text-slate-200 block">Tactile Haptic Feedback</label>
              <p className="text-[10px] text-slate-400">Subtle vibration feedback when painting beads on mobile devices.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(state.enableHaptics)}
              aria-label="Toggle Haptic Feedback"
              onClick={() => setState((s) => ({ ...s, enableHaptics: !s.enableHaptics }))}
              className={`w-10 h-5 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                state.enableHaptics
                  ? 'bg-teal-600 border-teal-400/30 flex justify-end'
                  : 'bg-slate-700/40 border-slate-600 flex justify-start'
              }`}
            >
              <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm" />
            </button>
          </div>

          {/* App Updates */}
          <div className="pt-3 border-t border-teal-900/40 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider">
                App Updates
              </label>
              <span className="text-[10px] font-mono text-slate-400">
                v{installedVersion} • {isNativeAndroid() ? 'Android APK' : 'Web PWA'}
              </span>
            </div>

            <div className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-slate-300">
                  {updateResult?.message || 'Check GitHub Releases for a newer version or Android APK.'}
                </p>
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => { void handleCheckForUpdates(); }}
                  className="px-3 py-1.5 rounded-lg bg-teal-600/25 hover:bg-teal-600/45 disabled:opacity-50 border border-teal-500/40 text-teal-200 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  {checkingUpdate ? 'Checking…' : 'Check for Updates'}
                </button>
              </div>

              {updateResult?.status === 'update-available' && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                  {updateResult.apkUrl && (
                    <a
                      href={updateResult.apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                    >
                      Download Android APK (v{updateResult.latestVersion})
                    </a>
                  )}
                  <a
                    href={updateResult.releaseUrl || GITHUB_RELEASES_PAGE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold transition-colors"
                  >
                    Release Notes
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Data Management */}
          <div className="pt-3 border-t border-teal-900/40 space-y-3">
            <label className="text-xs uppercase font-extrabold text-blue-400 tracking-wider block">
              Data Management
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const [projects, stash] = await Promise.all([listProjectsFromDb(), getAllStash()]);
                    const payload = {
                      schemaVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.5',
                      exportedAt: new Date().toISOString(),
                      state,
                      projects,
                      stash,
                    };
                    await saveOrShareFile({
                      filename: `bead-wizard-backup-${new Date().toISOString().slice(0, 10)}.json`,
                      content: JSON.stringify(payload),
                      mimeType: 'application/json',
                    });
                    showToast('Full studio backup exported!', 'success');
                  } catch {
                    showToast('Could not export backup.', 'error');
                  }
                }}
                className="flex-1 py-2 bg-blue-950/40 hover:bg-blue-900/60 border border-blue-900/50 rounded-lg text-xs font-bold text-blue-300 uppercase tracking-wider cursor-pointer transition-all flex justify-center items-center gap-1.5"
              >
                Export Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = '.json';
                  input.onchange = (e: Event) => {
                    const target = e.target as HTMLInputElement | null;
                    const file = target?.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = async (ev) => {
                        try {
                          const raw = JSON.parse(String(ev.target?.result || '')) as {
                            state?: Partial<AppState>;
                            projects?: SavedProjectRecord[];
                            stash?: Record<string, StashEntry>;
                          } & Partial<AppState>;
                          const importedState = raw && typeof raw === 'object' && raw.state && Array.isArray(raw.state.gridData)
                            ? raw.state
                            : raw;
                          const cols = Number(importedState?.cols);
                          const rows = Number(importedState?.rows);
                          const validDims =
                            Number.isInteger(cols) &&
                            Number.isInteger(rows) &&
                            cols >= 4 &&
                            cols <= 200 &&
                            rows >= 4 &&
                            rows <= 200 &&
                            Array.isArray(importedState?.gridData) &&
                            importedState.gridData.length === cols * rows;
                          if (!validDims) {
                            showToast('Invalid backup file: grid dimensions do not match.', 'error');
                            return;
                          }
                          if (Array.isArray(raw.projects)) {
                            await Promise.all(
                              raw.projects
                                .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
                                .map((p) => saveProjectToDb(p))
                            );
                          }
                          if (raw.stash && typeof raw.stash === 'object') {
                            await Promise.all(
                              Object.entries(raw.stash)
                                .filter(([, entry]) => entry && typeof entry.skuId === 'string' && typeof entry.grams === 'number')
                                .map(([skuId, entry]) => setStashEntry(entry, skuId))
                            );
                          }
                          if (onRestoreState) {
                            onRestoreState({ ...importedState, cols, rows });
                          } else {
                            setState((s) => ({ ...s, ...importedState, cols, rows }));
                          }
                          onProjectsRestored?.();
                          showToast('Successfully restored studio backup!', 'success');
                          onClose();
                        } catch {
                          showToast('Error parsing backup file.', 'error');
                        }
                      };
                      reader.onerror = () => showToast('Could not read backup file.', 'error');
                      reader.readAsText(file);
                    }
                  };
                  input.click();
                }}
                className="flex-1 py-2 bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-900/50 rounded-lg text-xs font-bold text-emerald-300 uppercase tracking-wider cursor-pointer transition-all flex justify-center items-center gap-1.5"
              >
                Restore Backup
              </button>
            </div>

            <div className="pt-3 border-t border-red-900/40">
              {confirmFactoryReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await clearOfflineDb();
                      const bwPrefixes = ['bead-wizard', 'beadWizard', 'bw_'];
                      for (let i = localStorage.length - 1; i >= 0; i--) {
                        const k = localStorage.key(i);
                        if (k && bwPrefixes.some((p) => k.startsWith(p))) {
                          localStorage.removeItem(k);
                        }
                      }
                      window.location.reload();
                    }}
                    className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Confirm Erase All Local & IndexedDB Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFactoryReset(false)}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 text-slate-200 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmFactoryReset(true)}
                  className="w-full py-2 bg-red-950/40 hover:bg-red-900/60 border border-red-900/50 rounded-lg text-xs font-bold text-red-300 uppercase tracking-widest cursor-pointer transition-all"
                >
                  Factory Reset Data
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-black/30 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check size={14} />
            <span>Save & Close</span>
          </button>
        </div>
      </div>
    </div>
  );
};
