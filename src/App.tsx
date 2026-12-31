import { applyImportedPatternToState, ImportedPatternPatch } from './utils/patternImport';
import { registerAndroidBackHandler } from './utils/nativeBridge';
import { EMPTY_BEAD_COLOR } from './utils/colorContrast';
import { resizeGridPreservingBeads } from './utils/patternTools';
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SidebarLeft } from './components/SidebarLeft';
import { SidebarRight } from './components/SidebarRight';
import { CanvasArea } from './components/CanvasArea';
import { AppState, AppScreen } from './types';
import { Menu, SlidersHorizontal, X, Settings, Check, LayoutGrid, PlusCircle, PenTool, Library, BookOpen, Sliders, Cpu, Save, Printer, Bell, Info, Headphones } from 'lucide-react';
import { processImageToGrid } from './imageProcessor';
import { OFFLINE_SAMPLE_IMAGE } from './utils/sampleImage';
import { loadBeadCatalog } from './data/beadCatalog';
import { countPaintedBeads } from './utils/colorContrast';
import { idbGet, idbSet, listProjectsFromDb, saveProjectToDb, deleteProjectFromDb, SavedProjectRecord } from './utils/offlineDb';

// Core eagerly loaded modules + route-level lazy screens for fast initial load
import { SplashScreen } from './components/SplashScreen';
import { Dashboard } from './components/Dashboard';
import { MobileNavBar } from './components/MobileNavBar';
import { PreferencesModal } from './components/PreferencesModal';

const ProjectCreator = lazy(() => import('./components/ProjectCreator').then((m) => ({ default: m.ProjectCreator })));
const PatternDevelopment = lazy(() => import('./components/PatternDevelopment').then((m) => ({ default: m.PatternDevelopment })));
const PatternLibrary = lazy(() => import('./components/PatternLibrary').then((m) => ({ default: m.PatternLibrary })));
const HandbookView = lazy(() => import('./components/HandbookView').then((m) => ({ default: m.HandbookView })));
const PatternPrintView = lazy(() => import('./components/PatternPrintView').then((m) => ({ default: m.PatternPrintView })));
const MakeMode = lazy(() => import('./components/MakeMode').then((m) => ({ default: m.MakeMode })));

export default function App() {
  const [currScreen, setCurrScreen] = useState<AppScreen>('dashboard');
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [settingsPageOpen, setSettingsPageOpen] = useState(false);
  const [printModeActive, setPrintModeActive] = useState(false);
  const [activeLibraryPatternId, setActiveLibraryPatternId] = useState<string | undefined>(undefined);
  
  // Global Toast Notification System
  const [toast, setToast] = useState<{message: string, type: 'success' | 'info' | 'error'} | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [pwaUpdateAvailable, setPwaUpdateAvailable] = useState(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auto-open both panels on desktop viewports for beautiful spatial experience
  useEffect(() => {
    if (window.innerWidth >= 1024) {
      setLeftOpen(true);
      setRightOpen(true);
    }
  }, []);

  const [state, setState] = useState<AppState>(() => {
    const defaultState: AppState = {
      style: 'Peyote Stitch (Flat)',
      logicEngine: 'CIEDE2000 Perceptual (Catalog)',
      spacing: 1.6,
      sourceImage: OFFLINE_SAMPLE_IMAGE,
      activeColor: '#f87171',
      palette: [
        '#ef4444', '#b91c1c', '#7f1d1d', '#fca5a5', '#f87171',
        '#f472b6', '#db2777', '#be185d', '#831843', '#fbcfe8',
        '#f97316', '#ea580c', '#c2410c', '#ffedd5', '#fed7aa',
        '#facc15', '#eab308', '#ca8a04', '#bef264', '#fef08a',
        '#22c55e', '#16a34a', '#15803d', '#14532d', '#86efac', '#a3e635', '#4d7c0f',
        '#3b82f6', '#1d4ed8', '#1e3a8a', '#93c5fd', '#14b8a6', '#0f766e', '#06b6d4', '#0369a1',
        '#a78bfa', '#8b5cf6', '#6d28d9', '#4c1d95', '#ddd6fe',
        '#78350f', '#9a3412', '#b45309', '#d97706', '#f59e0b', '#8b4513',
        '#ffffff', '#f3f4f6', '#e5e7eb', '#9ca3af', '#4b5563', '#111827', '#030712',
        '#d4af37', '#aa7c11', '#c0c0c0', '#ffd700', '#cd7f32'
      ],
      gridVisible: true,
      overlayOpacity: 40,
      material: 'Miyuki Delica 11/0',
      cols: 30,
      rows: 20,
      gridData: Array(30 * 20).fill(EMPTY_BEAD_COLOR),
      zoom: 1.0,
      panX: 0,
      panY: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      rotation: 0,
      unitSystem: 'metric',
      tubularSpecMode: 'coordinates',
      tubularTargetType: 'outer',
      tubularTargetDiameter: 15.0,
      tubularTargetLength: 100.0,
      autoSaveInterval: '1m',
      themePreference: '#023c40',
      exportDpi: '300',
      showArtisanTooltips: true,
      calibrationOffset: 0.0,
      minSpacingBound: 0.2,
      maxSpacingBound: 3.0,
      presetSpacingPreference: 'medium',
      fitMode: 'cover'
    };

    try {
      const saved = localStorage.getItem('bead-wizard-project-draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Auto-upgrade from the old Indigo Violet #052326 default to the new turquoise slate default
        if (parsed && parsed.themePreference === '#052326') {
          parsed.themePreference = '#023c40';
        }
        return { ...defaultState, ...parsed };
      }
    } catch (e) {
      console.warn("Failed to load saved project", e);
    }
    return defaultState;
  });

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const skipImageReprocessOnceRef = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Pre-warm offline 4,597 SKU bead catalog & hydrate active draft from IndexedDB (primary store)
  useEffect(() => {
    let active = true;
    void loadBeadCatalog();
    void listProjectsFromDb().then((list) => {
      if (active) setSavedProjects(list);
    });
    void idbGet<AppState>('active-draft')
      .then((saved) => {
        if (!active) return;
        if (saved && Array.isArray(saved.gridData) && saved.gridData.length > 0) {
          if (saved.themePreference === '#052326') {
            saved.themePreference = '#023c40';
          }
          skipImageReprocessOnceRef.current = true;
          if (typeof saved.cols === 'number' && typeof saved.rows === 'number') {
            prevDimsRef.current = { cols: saved.cols, rows: saved.rows };
          }
          setState((prev) => ({ ...prev, ...saved }));
          // Clear legacy localStorage draft so stale small drafts never conflict with IndexedDB
          try { localStorage.removeItem('bead-wizard-project-draft'); } catch { /* ignore */ }
        }
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    const onOfflineReady = () => showToast('Offline mode ready — 4,597 bead SKUs cached', 'success');
    const onUpdateReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ updateSW?: (reloadPage?: boolean) => Promise<void> }>).detail;
      if (detail?.updateSW) {
        updateSwRef.current = detail.updateSW;
      }
      setPwaUpdateAvailable(true);
    };
    window.addEventListener('bead-wizard-offline-ready', onOfflineReady);
    window.addEventListener('bead-wizard-update-ready', onUpdateReady);
    return () => {
      active = false;
      window.removeEventListener('bead-wizard-offline-ready', onOfflineReady);
      window.removeEventListener('bead-wizard-update-ready', onUpdateReady);
    };
  }, []);

  const saveProject = async () => {
    const ok = await idbSet('active-draft', stateRef.current);
    if (ok) {
      try { localStorage.removeItem('bead-wizard-project-draft'); } catch { /* ignore */ }
      showToast('Project Draft Saved!', 'success');
    } else {
      showToast('Offline storage unavailable — could not save draft', 'error');
    }
  };

  useEffect(() => {
    if (!isHydrated || state.autoSaveInterval === 'manual') return;

    let timeMs = 60000;
    if (state.autoSaveInterval === '30s') timeMs = 30000;
    if (state.autoSaveInterval === '5m') timeMs = 300000;

    const interval = setInterval(() => {
      void idbSet('active-draft', stateRef.current);
    }, timeMs);

    return () => clearInterval(interval);
  }, [isHydrated, state.autoSaveInterval]);

  // Apply UI Density & High Contrast Mode globally to document.body
  useEffect(() => {
    document.body.dataset.density = state.uiDensity || 'comfortable';
    document.body.dataset.highContrast = state.highContrastMode ? 'true' : 'false';
  }, [state.uiDensity, state.highContrastMode]);

  const handleSaveProjectSnapshot = async (name: string) => {
    const record: SavedProjectRecord = {
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      updatedAt: Date.now(),
      style: stateRef.current.style,
      material: stateRef.current.material,
      cols: stateRef.current.cols,
      rows: stateRef.current.rows,
      targetForm: stateRef.current.targetFormLabel,
      state: stateRef.current,
    };
    const ok = await saveProjectToDb(record);
    if (ok) {
      const updated = await listProjectsFromDb();
      setSavedProjects(updated);
      showToast(`Saved "${name}" to offline library`, 'success');
    } else {
      showToast('Could not save project snapshot', 'error');
    }
  };

  const handleLoadSavedProject = (record: SavedProjectRecord) => {
    if (record.state && typeof record.state === 'object') {
      const saved = record.state as Partial<AppState>;
      skipImageReprocessOnceRef.current = true;
      if (typeof saved.cols === 'number' && typeof saved.rows === 'number') {
        prevDimsRef.current = { cols: saved.cols, rows: saved.rows };
      }
      setState((prev) => ({ ...prev, ...saved, highlightedColor: null, projectName: record.name }));
      setCurrScreen('editor');
      showToast(`Opened "${record.name}"`, 'success');
    }
  };

  const handleDuplicateSavedProject = async (record: SavedProjectRecord) => {
    const copy: SavedProjectRecord = {
      ...record,
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: `${record.name} (Copy)`,
      updatedAt: Date.now(),
    };
    if (await saveProjectToDb(copy)) {
      setSavedProjects(await listProjectsFromDb());
      showToast(`Duplicated "${record.name}"`, 'info');
    }
  };

  const handleDeleteSavedProject = async (id: string) => {
    if (await deleteProjectFromDb(id)) {
      setSavedProjects(await listProjectsFromDb());
      showToast('Deleted project snapshot', 'info');
    }
  };

  type GridSnapshot = { cols: number; rows: number; gridData: string[] };
  const MAX_UNDO_HISTORY = 40;
  const [undoStack, setUndoStack] = useState<GridSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<GridSnapshot[]>([]);
  const undoStackRef = useRef<GridSnapshot[]>([]);
  const redoStackRef = useRef<GridSnapshot[]>([]);
  undoStackRef.current = undoStack;
  redoStackRef.current = redoStack;
  const modalOpenRef = useRef(false);
  modalOpenRef.current = settingsPageOpen || printModeActive;
  const prevDimsRef = useRef({ cols: state.cols, rows: state.rows });

  // Push current gridData + dimensions snapshot to bounded undo stack
  const pushToUndo = (gridSnapshot: string[]) => {
    const snap: GridSnapshot = {
      cols: stateRef.current.cols,
      rows: stateRef.current.rows,
      gridData: [...gridSnapshot],
    };
    const nextUndo = [...undoStackRef.current, snap];
    const boundedUndo = nextUndo.length > MAX_UNDO_HISTORY ? nextUndo.slice(nextUndo.length - MAX_UNDO_HISTORY) : nextUndo;
    undoStackRef.current = boundedUndo;
    redoStackRef.current = [];
    setUndoStack(boundedUndo);
    setRedoStack([]);
  };

  const handleUndo = () => {
    const currentUndo = undoStackRef.current;
    if (currentUndo.length === 0) return;
    const previous = currentUndo[currentUndo.length - 1];
    const nextUndo = currentUndo.slice(0, -1);
    const currentSnap: GridSnapshot = {
      cols: stateRef.current.cols,
      rows: stateRef.current.rows,
      gridData: [...stateRef.current.gridData],
    };
    const nextRedoRaw = [...redoStackRef.current, currentSnap];
    const nextRedo = nextRedoRaw.length > MAX_UNDO_HISTORY ? nextRedoRaw.slice(nextRedoRaw.length - MAX_UNDO_HISTORY) : nextRedoRaw;

    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    prevDimsRef.current = { cols: previous.cols, rows: previous.rows };
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setState(s => ({ ...s, cols: previous.cols, rows: previous.rows, gridData: previous.gridData }));
  };

  const handleRedo = () => {
    const currentRedo = redoStackRef.current;
    if (currentRedo.length === 0) return;
    const nextSnap = currentRedo[currentRedo.length - 1];
    const nextRedo = currentRedo.slice(0, -1);
    const currentSnap: GridSnapshot = {
      cols: stateRef.current.cols,
      rows: stateRef.current.rows,
      gridData: [...stateRef.current.gridData],
    };
    const nextUndoRaw = [...undoStackRef.current, currentSnap];
    const nextUndo = nextUndoRaw.length > MAX_UNDO_HISTORY ? nextUndoRaw.slice(nextUndoRaw.length - MAX_UNDO_HISTORY) : nextUndoRaw;

    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    prevDimsRef.current = { cols: nextSnap.cols, rows: nextSnap.rows };
    setRedoStack(nextRedo);
    setUndoStack(nextUndo);
    setState(s => ({ ...s, cols: nextSnap.cols, rows: nextSnap.rows, gridData: nextSnap.gridData }));
  };

  const backStateRef = useRef({ settingsPageOpen, printModeActive, currScreen, leftOpen, rightOpen });
  backStateRef.current = { settingsPageOpen, printModeActive, currScreen, leftOpen, rightOpen };

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      const {
        settingsPageOpen: prefsOpen,
        printModeActive: printOpen,
        currScreen: screen,
        leftOpen: isLeftOpen,
        rightOpen: isRightOpen,
      } = backStateRef.current;
      if (prefsOpen) {
        setSettingsPageOpen(false);
        return true;
      }
      if (printOpen) {
        setPrintModeActive(false);
        return true;
      }
      if (screen === 'editor' && window.innerWidth < 1024) {
        if (isLeftOpen) {
          setLeftOpen(false);
          return true;
        }
        if (isRightOpen) {
          setRightOpen(false);
          return true;
        }
      }
      if (screen !== 'dashboard') {
        setCurrScreen('dashboard');
        return true;
      }
      return false;
    });
  }, []);

  const undoRedoRef = useRef({ handleUndo, handleRedo });
  undoRedoRef.current = { handleUndo, handleRedo };

  // Keyboard Shortcuts (Ctrl+Z, Ctrl+Y, Command+Shift+Z) — guarded when modals are open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        !target ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return;
      }

      const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (isCmdOrCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          undoRedoRef.current.handleRedo();
        } else {
          undoRedoRef.current.handleUndo();
        }
      } else if (isCmdOrCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        undoRedoRef.current.handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (skipImageReprocessOnceRef.current) {
      skipImageReprocessOnceRef.current = false;
      prevDimsRef.current = { cols: state.cols, rows: state.rows };
      return;
    }
    if (state.sourceImage) {
      const cancel = processImageToGrid(
        state.sourceImage,
        state.cols,
        state.rows,
        state.palette,
        state.logicEngine,
        {
          zoom: state.zoom,
          panX: state.panX,
          panY: state.panY,
          brightness: state.brightness,
          contrast: state.contrast,
          saturation: state.saturation,
          rotation: state.rotation,
          fitMode: state.fitMode,
          style: state.style,
          material: state.material,
          ditherMode: state.ditherMode,
          despeckle: state.despeckle,
          maxColors: state.maxColors,
          finishFilter: state.finishFilter
        },
        (newGrid) => {
          const prevGrid = stateRef.current.gridData;
          if (
            prevGrid.length === newGrid.length &&
            prevGrid.some((c) => c !== EMPTY_BEAD_COLOR)
          ) {
            pushToUndo(prevGrid);
          }
          setState(s => ({ ...s, gridData: newGrid }));
        }
      );
      return cancel;
    } else {
      const expectedSize = state.cols * state.rows;
      if (state.gridData.length !== expectedSize) {
        const prevCols = prevDimsRef.current.cols;
        const prevRows = prevDimsRef.current.rows;
        setState(s => ({
          ...s,
          gridData:
            s.gridData.length === prevCols * prevRows
              ? resizeGridPreservingBeads(s.gridData, prevCols, prevRows, s.cols, s.rows)
              : resizeGridPreservingBeads(s.gridData, s.cols, Math.ceil(s.gridData.length / Math.max(1, s.cols)), s.cols, s.rows)
        }));
      }
      prevDimsRef.current = { cols: state.cols, rows: state.rows };
    }
  }, [
    state.sourceImage,
    state.cols,
    state.rows,
    state.palette,
    state.logicEngine,
    state.zoom,
    state.panX,
    state.panY,
    state.brightness,
    state.contrast,
    state.saturation,
    state.rotation,
    state.fitMode,
    state.style,
    state.material,
    state.ditherMode,
    state.despeckle,
    state.maxColors,
    state.finishFilter,
    isHydrated
  ]);

  if (currScreen === 'splash') {
    return <SplashScreen onComplete={() => setCurrScreen('dashboard')} />;
  }

  return (
    <div 
      className="flex flex-col h-dvh w-full max-w-none px-0 pb-0 lg:p-3 safe-top overflow-hidden relative transition-all duration-500 ease-in-out select-none"
      style={{
        background: state.themePreference 
          ? `linear-gradient(135deg, ${state.themePreference} 0%, #030114 100%)` 
          : undefined
      }}
    >
      {/* Interactive PWA Update Banner (calls updateSW(true) to activate waiting SW) */}
      <AnimatePresence>
        {pwaUpdateAvailable && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="print:hidden fixed top-4 right-4 z-[998] px-4 py-2.5 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex items-center gap-3 border bg-teal-950/95 border-teal-400/50 text-teal-100 text-xs font-semibold"
          >
            <Info size={16} className="text-teal-300 shrink-0" />
            <span>New Bead Wizard version ready</span>
            <button
              type="button"
              onClick={() => {
                if (updateSwRef.current) {
                  void updateSwRef.current(true);
                } else {
                  window.location.reload();
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold cursor-pointer transition-colors"
            >
              Reload to Update
            </button>
            <button
              type="button"
              aria-label="Dismiss update notification"
              onClick={() => setPwaUpdateAvailable(false)}
              className="p-1 text-teal-300 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`print:hidden fixed top-4 left-1/2 -translate-x-1/2 z-[999] px-4 py-2.5 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.4)] flex items-center gap-2 border font-bold text-sm tracking-wide ${
              toast.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' :
              toast.type === 'error' ? 'bg-red-950/90 border-red-500/50 text-red-200' :
              'bg-slate-900/90 border-slate-600/50 text-slate-200'
            }`}
          >
            {toast.type === 'success' ? <Check size={16} /> : toast.type === 'error' ? <X size={16} /> : <Info size={16} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <header className="print:hidden h-12 sm:h-[56px] flex items-center justify-between px-3 sm:px-5 mb-2 lg:mb-3 shrink-0 bg-[#03171a]/80 backdrop-blur-md border-b border-white/10 lg:glass-panel lg:border lg:rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.2)] relative z-[110]">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {currScreen === 'editor' && (
            <button 
              className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
              onClick={() => {
                const target = !leftOpen;
                setLeftOpen(target);
                if (target && window.innerWidth < 1024) setRightOpen(false);
              }}
              type="button"
              aria-label="Toggle Left Menu"
              title="Toggle Left Menu"
            >
              {leftOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCurrScreen('dashboard')}
            aria-label="Bead Wizard Dashboard"
            className="flex items-center gap-2 font-bold text-sm sm:text-lg tracking-tight text-white cursor-pointer hover:opacity-85 bg-transparent border-0 py-1 px-0.5 rounded-lg min-w-0"
          >
            <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border-[2.5px] border-teal-400 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(45,212,191,0.45)]">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
            </span>
            <span className="truncate">Bead Wizard</span>
            {currScreen !== 'dashboard' && (
              <span className="lg:hidden text-[11px] font-semibold text-teal-300/90 border-l border-white/15 pl-2 truncate">
                {currScreen === 'editor' ? 'Editor'
                  : currScreen === 'create' ? 'New'
                  : currScreen === 'develop' ? 'Motif Lab'
                  : currScreen === 'library' ? 'Catalog'
                  : currScreen === 'make' ? 'Make'
                  : 'Handbook'}
              </span>
            )}
          </button>
        </div>

        {/* Global Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/5 mx-2">
          {([
            { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
            { id: 'editor', label: 'Drafting Editor', icon: PenTool },
            { id: 'create', label: 'New Project', icon: PlusCircle },
            { id: 'develop', label: 'Motif Lab', icon: Cpu },
            { id: 'library', label: 'Pattern Catalog', icon: Library },
            { id: 'make', label: 'Bench Make', icon: Headphones },
            { id: 'handbook', label: 'Artisan Handbook', icon: BookOpen },
          ] as Array<{ id: AppScreen; label: string; icon: React.ComponentType<{ size?: number }> }>).map(tab => {
            const TabIcon = tab.icon;
            const isTabActive = currScreen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrScreen(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer ${
                  isTabActive
                    ? 'bg-teal-600/25 text-teal-200 border border-teal-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <TabIcon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>


        
        <div className="flex items-center gap-1.5 sm:gap-2">
          {currScreen === 'editor' && (
            <>
              <button 
                onClick={saveProject}
                aria-label="Save Project Draft"
                className="flex px-2 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-500/30 cursor-pointer items-center gap-1.5"
                title="Save Project Draft Offline"
              >
                <Save size={14} />
                <span className="hidden sm:inline">Save</span>
              </button>
              <button 
                onClick={() => setPrintModeActive(true)}
                aria-label="Export or Print Pattern"
                className="flex px-2 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 border border-blue-500/30 cursor-pointer items-center gap-1.5"
                title="Export SVG/PNG/PDF & Word Chart"
              >
                <Printer size={14} />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button 
                onClick={() => setCurrScreen('make')}
                className="flex px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/30 cursor-pointer items-center gap-1.5"
                type="button"
                aria-label="Open Hands-Free Bench Make Mode"
                title="Open Hands-Free Bench Make Mode"
              >
                <Headphones size={14} />
                <span className="hidden sm:inline">Make</span>
              </button>
            </>
          )}
          
          <button 
            onClick={() => setSettingsPageOpen(true)}
            className="hidden sm:flex px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 hover:border-white/20 cursor-pointer items-center gap-1.5"
            title="Open Preferences Modal"
          >
            <Settings size={14} className="animate-spin-slow text-teal-400" />
            <span>Preferences</span>
          </button>
          
          <button 
            onClick={() => setSettingsPageOpen(true)}
            className="sm:hidden p-1.5 text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
            type="button"
            aria-label="Open Global Preferences"
            title="Global Preferences"
          >
            <Settings size={20} />
          </button>
          {currScreen === 'editor' && (
            <button 
              className="p-1.5 sm:p-2 text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer ml-1"
              onClick={() => {
                const target = !rightOpen;
                setRightOpen(target);
                if (target && window.innerWidth < 1024) setLeftOpen(false);
              }}
              type="button"
              aria-label="Toggle Bead Editor Tools"
              title="Toggle Bead Editor Tools"
            >
              {rightOpen ? <X size={20} /> : <SlidersHorizontal size={20} />}
            </button>
          )}
        </div>
      </header>

      <main className="print:hidden flex-1 flex gap-3 min-h-0 relative overflow-hidden px-2 lg:px-0">
        <AnimatePresence mode="popLayout" initial={false}>
        {currScreen === 'editor' ? (
          <motion.div 
            key="editor"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex gap-3 h-full min-h-0 min-w-0"
          >
            {/* Backdrop (Only visible on mobile views: lg:hidden) */}
            {(leftOpen || rightOpen) && (
              <div 
                className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-sm z-[120] transition-opacity animate-in fade-in duration-300 lg:hidden"
                onClick={() => { setLeftOpen(false); setRightOpen(false); }}
              />
            )}

            {/* Left Side Panel - Collapsible / Inline on Desktop */}
            <div className={`fixed lg:relative top-0 bottom-0 left-0 z-[130] lg:z-10 transform ${leftOpen ? 'translate-x-0' : '-translate-x-[100%] lg:hidden'} transition-all duration-300 ease-out shrink-0 flex flex-col h-full bg-[#03171a]/95 lg:bg-white/[0.03] border-r border-white/10 lg:border border-white/5 shadow-[20px_0_40px_rgba(0,0,0,0.5)] lg:shadow-none w-[300px] rounded-r-2xl lg:rounded-2xl overflow-hidden`}>
              <div className="flex-1 p-4 pointer-events-auto overflow-y-auto hide-scrollbar flex flex-col h-full">
                <div className="flex justify-between items-center mb-4 lg:hidden">
                  <div className="font-bold text-lg tracking-tight text-white flex items-center gap-2">
                    <div className="w-5 h-5 bg-teal-400 rounded-full shadow-[0_0_15px_rgba(20,184,166,1)]" />
                    Menu
                  </div>
                  <button 
                    className="p-2 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                    type="button"
                    aria-label="Close Left Menu"
                    onClick={() => setLeftOpen(false)}
                  >
                    <X size={20} />
                  </button>
                </div>
                <SidebarLeft state={state} setState={setState} pushToUndo={pushToUndo} />
              </div>
            </div>

            <CanvasArea 
              state={state} 
              setState={setState} 
              undoStackLength={undoStack.length} 
              redoStackLength={redoStack.length} 
              handleUndo={handleUndo} 
              handleRedo={handleRedo} 
              pushToUndo={pushToUndo}
              isModalOpen={settingsPageOpen || printModeActive}
            />

            {/* Right Side Panel - Collapsible / Inline on Desktop */}
            <div className={`fixed lg:relative top-0 bottom-0 right-0 z-[130] lg:z-10 transform ${rightOpen ? 'translate-x-0' : 'translate-x-[100%] lg:hidden'} transition-all duration-300 ease-out shrink-0 flex flex-col h-full bg-[#03171a]/95 lg:bg-white/[0.03] border-l border-white/10 lg:border border-white/5 shadow-[-20px_0_40px_rgba(0,0,0,0.5)] lg:shadow-none w-[300px] rounded-l-2xl lg:rounded-2xl overflow-hidden`}>
              <div className="flex-1 p-4 pointer-events-auto overflow-y-auto hide-scrollbar flex flex-col h-full">
                <div className="flex justify-between items-center mb-4 lg:hidden">
                  <div className="font-bold text-lg tracking-tight text-white flex items-center gap-2">
                    <SlidersHorizontal size={20} className="text-teal-400" />
                    Tools
                  </div>
                  <button 
                    className="p-2 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                    type="button"
                    aria-label="Close Right Tools Panel"
                    onClick={() => setRightOpen(false)}
                  >
                    <X size={20} />
                  </button>
                </div>
                <SidebarRight state={state} setState={setState} pushToUndo={pushToUndo} showToast={showToast} />
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key={currScreen}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 overflow-y-auto hide-scrollbar p-1 px-2 max-w-7xl mx-auto w-full"
          >
            {currScreen === 'dashboard' && (
              <Dashboard 
                state={state} 
                savedProjects={savedProjects}
                onNavigate={(v) => setCurrScreen(v)} 
                onOpenSettings={() => setSettingsPageOpen(true)} 
                onSaveProjectSnapshot={handleSaveProjectSnapshot}
                onLoadSavedProject={handleLoadSavedProject}
                onDuplicateSavedProject={handleDuplicateSavedProject}
                onDeleteSavedProject={handleDeleteSavedProject}
                onImportPattern={(patch: ImportedPatternPatch) => {
                  skipImageReprocessOnceRef.current = true;
                  prevDimsRef.current = { cols: patch.cols, rows: patch.rows };
                  pushToUndo(stateRef.current.gridData);
                  setState((prev) => applyImportedPatternToState(prev, patch));
                  setCurrScreen('editor');
                  showToast(`Imported pattern (${patch.cols}×${patch.rows})`, 'success');
                }}
              />
            )}
            <Suspense fallback={<div className="p-8 text-center text-xs font-mono text-teal-300">Loading module...</div>}>
            {currScreen === 'create' && (
              <ProjectCreator
                activeColors={[state.activeColor, state.palette[1] || '#ffffff']}
                hasUnsavedEdits={!state.sourceImage && countPaintedBeads(state.gridData) > 0}
                onCreate={(config) => {
                  let initialData = Array(config.cols * config.rows).fill(EMPTY_BEAD_COLOR);
                  const cCount = config.cols;
                  const rCount = config.rows;
                  const primaryColor = state.activeColor;
                  const secondaryColor = state.palette[1] || '#ffffff';

                  if (config.seedWithPattern === 'checkers') {
                    for (let r = 0; r < rCount; r++) {
                      for (let c = 0; c < cCount; c++) {
                        initialData[r * cCount + c] = (r + c) % 2 === 0 ? primaryColor : secondaryColor;
                      }
                    }
                  } else if (config.seedWithPattern === 'stripes') {
                    for (let r = 0; r < rCount; r++) {
                      for (let c = 0; c < cCount; c++) {
                        initialData[r * cCount + c] = (r + c) % 4 < 2 ? primaryColor : secondaryColor;
                      }
                    }
                  } else if (config.seedWithPattern === 'center-diamond') {
                    const cx = cCount / 2;
                    const cy = rCount / 2;
                    for (let r = 0; r < rCount; r++) {
                      for (let c = 0; c < cCount; c++) {
                        const dist = Math.abs(c - cx) + Math.abs(r - cy);
                        if (dist < 4) {
                          initialData[r * cCount + c] = primaryColor;
                        } else if (dist < 8) {
                          initialData[r * cCount + c] = secondaryColor;
                        }
                      }
                    }
                  }

                  prevDimsRef.current = { cols: config.cols, rows: config.rows };
                  setState(s => ({
                    ...s,
                    projectName: config.name || s.projectName,
                    style: config.style,
                    material: config.material,
                    cols: config.cols,
                    rows: config.rows,
                    gridData: initialData,
                    sourceImage: null,
                    rowOffsets: undefined,
                    highlightedColor: null,
                    simulationGeometry: config.simulationGeometry || s.simulationGeometry,
                    targetFormLabel: config.targetFormLabel || config.name,
                    closureInstructions: config.closureInstructions
                  }));

                  setCurrScreen('editor');
                }} 
              />
            )}
            {currScreen === 'develop' && (
              <PatternDevelopment 
                state={state} 
                setState={setState} 
                pushToUndo={pushToUndo}
                onNavigateToEditor={() => setCurrScreen('editor')}
              />
            )}
            {currScreen === 'library' && (
              <PatternLibrary
                activeStatusId={activeLibraryPatternId}
                hasUnsavedEdits={!state.sourceImage && countPaintedBeads(state.gridData) > 0}
                onLoadPattern={(pat) => {
                  const mergedPalette = Array.from(
                    new Set([...pat.featuredColors, ...state.palette])
                  ).slice(0, 64);
                  const generatedGrid = pat.generateGrid(pat.cols, pat.rows, mergedPalette);
                  setActiveLibraryPatternId(pat.id);
                  prevDimsRef.current = { cols: pat.cols, rows: pat.rows };
                  setState(s => ({
                    ...s,
                    projectName: pat.name,
                    style: pat.style,
                    material: pat.beadMaterial,
                    cols: pat.cols,
                    rows: pat.rows,
                    gridData: generatedGrid,
                    palette: mergedPalette,
                    sourceImage: null,
                    rowOffsets: undefined,
                    highlightedColor: null,
                    targetFormLabel: pat.name,
                    closureInstructions: undefined,
                    activeColor: pat.featuredColors[0] || s.activeColor
                  }));
                  setCurrScreen('editor');
                }}
              />
            )}
            {currScreen === 'make' && (
              <MakeMode
                state={state}
                onExit={() => setCurrScreen('editor')}
              />
            )}
            {currScreen === 'handbook' && (
              <HandbookView
                activePalette={state.palette}
                onAddColorToPalette={(hex, label) => {
                  skipImageReprocessOnceRef.current = true;
                  setState((s) => ({
                    ...s,
                    activeColor: hex,
                    palette: s.palette.some((p) => p.toLowerCase() === hex.toLowerCase())
                      ? s.palette
                      : [...s.palette, hex],
                  }));
                  showToast(`Added ${label || hex} to active palette`, 'success');
                }}
              />
            )}
            </Suspense>
          </motion.div>
        )}
        </AnimatePresence>
      </main>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <MobileNavBar currScreen={currScreen} onNavigate={setCurrScreen} />

      {/* Preferences Settings Modal */}
      <PreferencesModal
        open={settingsPageOpen}
        state={state}
        setState={setState}
        onClose={() => setSettingsPageOpen(false)}
        showToast={showToast}
        onRestoreState={(restored) => {
          skipImageReprocessOnceRef.current = true;
          if (typeof restored.cols === 'number' && typeof restored.rows === 'number') {
            prevDimsRef.current = { cols: restored.cols, rows: restored.rows };
          }
          setState((s) => ({ ...s, ...restored, highlightedColor: null }));
        }}
        onProjectsRestored={() => {
          void listProjectsFromDb().then(setSavedProjects);
        }}
      />

      {/* Print & Export Overlay */}
      {printModeActive && (
        <Suspense fallback={null}>
          <PatternPrintView state={state} onClose={() => setPrintModeActive(false)} />
        </Suspense>
      )}
    </div>
  );
}
