import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SidebarLeft } from './components/SidebarLeft';
import { SidebarRight } from './components/SidebarRight';
import { CanvasArea } from './components/CanvasArea';
import { AppState } from './types';
import { Menu, SlidersHorizontal, X, Settings, Check, LayoutGrid, PlusCircle, PenTool, Library, BookOpen, Sliders, Cpu, Save, Printer, Bell, Info, Headphones } from 'lucide-react';
import { processImageToGrid } from './imageProcessor';
import { OFFLINE_SAMPLE_IMAGE } from './utils/sampleImage';
import { loadBeadCatalog } from './data/beadCatalog';
import { idbGet, idbSet, listProjectsFromDb, saveProjectToDb, deleteProjectFromDb, clearOfflineDb, SavedProjectRecord } from './utils/offlineDb';

// New screen modules
import { SplashScreen } from './components/SplashScreen';
import { Dashboard } from './components/Dashboard';
import { ProjectCreator } from './components/ProjectCreator';
import { PatternDevelopment } from './components/PatternDevelopment';
import { PatternLibrary, CatalogPattern } from './components/PatternLibrary';
import { HandbookView } from './components/HandbookView';
import { PatternPrintView } from './components/PatternPrintView';
import { MakeMode } from './components/MakeMode';

export default function App() {
  const [currScreen, setCurrScreen] = useState<'splash' | 'dashboard' | 'editor' | 'create' | 'develop' | 'library' | 'handbook' | 'make'>('dashboard');
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [settingsPageOpen, setSettingsPageOpen] = useState(false);
  const [printModeActive, setPrintModeActive] = useState(false);
  
  // Global Toast Notification System
  const [toast, setToast] = useState<{message: string, type: 'success' | 'info' | 'error'} | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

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
      stitchType: 'Full Wrap',
      material: 'Miyuki Delica 11/0',
      cols: 30,
      rows: 20,
      gridData: Array(30 * 20).fill('rgba(255,255,255,0.05)'),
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

  // Pre-warm offline 4,597 SKU bead catalog & listen for PWA offline-ready status
  useEffect(() => {
    void loadBeadCatalog();
    void listProjectsFromDb().then(setSavedProjects);
    void idbGet<AppState>('active-draft').then((saved) => {
      if (saved && Array.isArray(saved.gridData) && saved.gridData.length > 0 && !localStorage.getItem('bead-wizard-project-draft')) {
        setState((prev) => ({ ...prev, ...saved }));
      }
    });
    const onOfflineReady = () => showToast('Offline mode ready — 4,597 bead SKUs cached', 'success');
    const onUpdateReady = () => showToast('New Bead Wizard version ready — reload to update', 'info');
    window.addEventListener('bead-wizard-offline-ready', onOfflineReady);
    window.addEventListener('bead-wizard-update-ready', onUpdateReady);
    return () => {
      window.removeEventListener('bead-wizard-offline-ready', onOfflineReady);
      window.removeEventListener('bead-wizard-update-ready', onUpdateReady);
    };
  }, []);

  const saveProject = () => {
    try {
      void idbSet('active-draft', stateRef.current);
      localStorage.setItem('bead-wizard-project-draft', JSON.stringify(stateRef.current));
      showToast('Project Draft Saved!', 'success');
    } catch (e) {
      console.warn('Failed to save project draft:', e);
      showToast('Storage quota exceeded — could not save draft', 'error');
    }
  };

  useEffect(() => {
    if (state.autoSaveInterval === 'manual') return;

    let timeMs = 60000;
    if (state.autoSaveInterval === '30s') timeMs = 30000;
    if (state.autoSaveInterval === '5m') timeMs = 300000;

    const interval = setInterval(() => {
      try {
        void idbSet('active-draft', stateRef.current);
        localStorage.setItem('bead-wizard-project-draft', JSON.stringify(stateRef.current));
      } catch (e) {
        console.warn('Auto-save failed:', e);
      }
    }, timeMs);

    return () => clearInterval(interval);
  }, [state.autoSaveInterval]);

  // Apply UI Density & High Contrast Mode globally to document.body
  useEffect(() => {
    document.body.dataset.density = state.uiDensity || 'comfortable';
    document.body.dataset.highContrast = state.highContrastMode ? 'true' : 'false';
  }, [state.uiDensity, state.highContrastMode]);

  // Close Preferences modal on Escape
  useEffect(() => {
    if (!settingsPageOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsPageOpen(false);
        setConfirmFactoryReset(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [settingsPageOpen]);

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
      setState((prev) => ({ ...prev, ...(record.state as Partial<AppState>) }));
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

  const [undoStack, setUndoStack] = useState<string[][]>([]);
  const [redoStack, setRedoStack] = useState<string[][]>([]);

  // Push current gridData snapshot to undo stack
  const pushToUndo = (gridSnapshot: string[]) => {
    setUndoStack(prev => [...prev, [...gridSnapshot]]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previousGrid = undoStack[undoStack.length - 1];
    setUndoStack(prev => prev.slice(0, -1));
    setRedoStack(prev => [...prev, [...state.gridData]]);
    setState(s => ({
      ...s,
      gridData: previousGrid
    }));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextGrid = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));
    setUndoStack(prev => [...prev, [...state.gridData]]);
    setState(s => ({
      ...s,
      gridData: nextGrid
    }));
  };

  // Keyboard Shortcuts (Ctrl+Z, Ctrl+Y, Command+Shift+Z, etc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' || 
        target.tagName === 'TEXTAREA' || 
        target.tagName === 'SELECT' || 
        target.isContentEditable
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (isCmdOrCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (isCmdOrCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [undoStack, redoStack, state.gridData]);

  // Clear paint history when grid layout changes
  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, [state.cols, state.rows]);

  useEffect(() => {
    if (state.sourceImage) {
      processImageToGrid(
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
          despeckle: state.despeckle
        },
        (newGrid) => {
          setState(s => ({ ...s, gridData: newGrid }));
        }
      );
    } else {
      const expectedSize = state.cols * state.rows;
      if (state.gridData.length !== expectedSize) {
        setState(s => ({
          ...s,
          gridData: Array(expectedSize).fill('rgba(255,255,255,0.05)')
        }));
      }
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
    state.despeckle
  ]);

  if (currScreen === 'splash') {
    return <SplashScreen onComplete={() => setCurrScreen('dashboard')} />;
  }

  return (
    <div 
      className="flex flex-col h-screen w-full max-w-none p-2 lg:p-3 overflow-hidden relative transition-all duration-500 ease-in-out select-none"
      style={{
        background: state.themePreference 
          ? `linear-gradient(135deg, ${state.themePreference} 0%, #030114 100%)` 
          : undefined
      }}
    >
      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-[999] px-4 py-2.5 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.4)] flex items-center gap-2 border font-bold text-sm tracking-wide ${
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

      <header className="h-[64px] flex items-center justify-between px-3 sm:px-6 mb-3 shrink-0 glass-panel border border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.1)] relative z-[110]">
        <div className="flex items-center gap-2 sm:gap-3">
          {currScreen === 'editor' && (
            <button 
              className="p-1.5 sm:p-2 text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              onClick={() => {
                const target = !leftOpen;
                setLeftOpen(target);
                if (target && window.innerWidth < 1024) setRightOpen(false);
              }}
              title="Toggle Left Menu"
            >
              {leftOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}
          <div 
            onClick={() => setCurrScreen('dashboard')}
            className="flex items-center gap-2 sm:gap-3 font-bold text-lg sm:text-xl tracking-tight text-white ml-2 animate-pulse-subtle cursor-pointer hover:opacity-85"
          >
            <div className="w-5 h-5 sm:w-6 sm:h-6 bg-teal-400 rounded-full shadow-[0_0_15px_rgba(20,184,166,1)] shrink-0" />
            <span className="hidden sm:inline">Bead Wizard</span>
          </div>
        </div>

        {/* Global Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/5 mx-2">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
            { id: 'editor', label: 'Drafting Editor', icon: PenTool },
            { id: 'create', label: 'New Project', icon: PlusCircle },
            { id: 'develop', label: 'Motif Lab', icon: Cpu },
            { id: 'library', label: 'Pattern Catalog', icon: Library },
            { id: 'make', label: 'Bench Make', icon: Headphones },
            { id: 'handbook', label: 'Artisan Handbook', icon: BookOpen },
          ].map(tab => {
            const TabIcon = tab.icon;
            const isTabActive = currScreen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrScreen(tab.id as any)}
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

        {/* Mobile Navigation back to Dashboard button */}
        {currScreen !== 'dashboard' && (
          <button
            onClick={() => setCurrScreen('dashboard')}
            className="lg:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 border border-teal-500/20 text-[10px] font-black tracking-widest uppercase cursor-pointer"
          >
            <LayoutGrid size={11} />
            <span>DASHBOARD</span>
          </button>
        )}
        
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
              title="Toggle Bead Editor Tools"
            >
              {rightOpen ? <X size={20} /> : <SlidersHorizontal size={20} />}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex gap-3 min-h-0 relative overflow-hidden">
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
                    onClick={() => setRightOpen(false)}
                  >
                    <X size={20} />
                  </button>
                </div>
                <SidebarRight state={state} setState={setState} />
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
              />
            )}
            {currScreen === 'create' && (
              <ProjectCreator 
                onCreate={(config) => {
                  let initialData = Array(config.cols * config.rows).fill('rgba(255,255,255,0.05)');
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

                  setState(s => ({
                    ...s,
                    style: config.style,
                    material: config.material,
                    cols: config.cols,
                    rows: config.rows,
                    gridData: initialData,
                    sourceImage: null,
                    simulationGeometry: config.simulationGeometry || s.simulationGeometry,
                    targetFormLabel: config.targetFormLabel,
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
                onLoadPattern={(pat) => {
                  const generatedGrid = pat.generateGrid(pat.cols, pat.rows, state.palette);
                  setState(s => ({
                    ...s,
                    style: pat.style,
                    material: pat.beadMaterial,
                    cols: pat.cols,
                    rows: pat.rows,
                    gridData: generatedGrid,
                    sourceImage: null,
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
          </motion.div>
        )}
        </AnimatePresence>
      </main>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden mt-2 shrink-0 glass-panel border border-white/10 px-1.5 py-1 flex items-center justify-around gap-1 z-[105]"
      >
        {[
          { id: 'dashboard', label: 'Home', icon: LayoutGrid },
          { id: 'editor', label: 'Editor', icon: PenTool },
          { id: 'create', label: 'New', icon: PlusCircle },
          { id: 'library', label: 'Catalog', icon: Library },
          { id: 'make', label: 'Make', icon: Headphones },
          { id: 'handbook', label: 'Guide', icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          const active = currScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrScreen(item.id as any)}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`flex-1 flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                active ? 'bg-teal-600/30 text-teal-200 border border-teal-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={15} />
              <span className="mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Preferences Settings Modal */}
      {settingsPageOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Global Artisan Preferences"
          className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-[#031d20] border border-white/10 rounded-2xl w-full max-w-[550px] overflow-hidden shadow-2xl shrink-0">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-teal-950/25 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Settings size={20} className="text-teal-400 animate-spin-slow sr-only-focusable" />
                <h2 className="text-base font-bold text-white tracking-tight">Global Artisan Preferences</h2>
              </div>
              <button
                onClick={() => setSettingsPageOpen(false)}
                className="p-1 px-2.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg transition-colors border border-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto hide-scrollbar">
              {/* Option 1: Measurement Unit Standard */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Artisan Sizing Standard</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
                  <button
                    onClick={() => setState(s => ({ ...s, unitSystem: 'metric' }))}
                    className={`py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      (state.unitSystem || 'metric') === 'metric'
                        ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Metric System (cm, mm)
                  </button>
                  <button
                    onClick={() => setState(s => ({ ...s, unitSystem: 'imperial' }))}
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
                  Controls structural blueprint sizing readout calculations and PDF pattern templates.
                </p>
              </div>

              {/* Option 2: Pattern Spacing Offset/Calibration */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Drafting Calibration Offset</label>
                  <span className="text-xs font-mono text-teal-300">{(state.calibrationOffset || 0.0).toFixed(2)} mm</span>
                </div>
                <input
                  type="range"
                  min="-0.5"
                  max="1.5"
                  step="0.05"
                  value={state.calibrationOffset !== undefined ? state.calibrationOffset : 0.0}
                  onChange={(e) => setState(s => ({ ...s, calibrationOffset: parseFloat(e.target.value) }))}
                  className="w-full h-1 bg-black/40 rounded accent-teal-500 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400">
                  Compensates virtual spacing for stitch needle size, locking wraps, and draw friction.
                </p>
              </div>

              {/* Option 2.5: Dynamic Spacing spectrum limits */}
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
                        setState(s => {
                          const nextMax = Math.max(nextMin + 0.5, s.maxSpacingBound ?? 3.0);
                          let nextSpacing = s.spacing;
                          if (nextSpacing < nextMin) nextSpacing = nextMin;
                          return {
                            ...s,
                            minSpacingBound: nextMin,
                            maxSpacingBound: nextMax,
                            spacing: nextSpacing,
                            // Recalculate physical grid size if specs are physically driven
                            ...(s.tubularSpecMode === 'dimensions' ? {
                              cols: s.style.includes('Crochet') || s.style.includes('Tube')
                                ? Math.max(5, Math.min(100, Math.round((Math.PI * (s.tubularTargetDiameter ?? 15)) / nextSpacing)))
                                : Math.max(5, Math.min(100, Math.round((s as any).flatTargetWidth / nextSpacing)))
                            } : {})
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
                        setState(s => {
                          const nextMin = Math.min(nextMax - 0.5, s.minSpacingBound ?? 0.2);
                          let nextSpacing = s.spacing;
                          if (nextSpacing > nextMax) nextSpacing = nextMax;
                          return {
                            ...s,
                            minSpacingBound: nextMin,
                            maxSpacingBound: nextMax,
                            spacing: nextSpacing,
                            // Recalculate physical grid size if specs are physically driven
                            ...(s.tubularSpecMode === 'dimensions' ? {
                              cols: s.style.includes('Crochet') || s.style.includes('Tube')
                                ? Math.max(5, Math.min(100, Math.round((Math.PI * (s.tubularTargetDiameter ?? 15)) / nextSpacing)))
                                : Math.max(5, Math.min(100, Math.round((s as any).flatTargetWidth / nextSpacing)))
                            } : {})
                          };
                        });
                      }}
                      className="w-full h-1 bg-black/40 rounded accent-teal-500 cursor-pointer"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed font-normal">
                  Modulates the spectrum range and quick-presets (Tight, Medium, Loose) generated inside the sidebar workspace.
                </p>
              </div>

              {/* Option 3: Auto Save Draft Interval */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Draft Auto-Save Frequency</label>
                <div className="grid grid-cols-4 gap-1 bg-black/40 p-1 rounded-lg border border-white/5 text-[11px] text-slate-300">
                  {['30s', '1m', '5m', 'manual'].map((interval) => (
                    <button
                      key={interval}
                      onClick={() => setState(s => ({ ...s, autoSaveInterval: interval as any }))}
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

              {/* Option 4: Canvas workspace background Theme selection */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Bead Stage Backdrop Theme</label>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    { hex: '#023c40', label: 'Turquoise Slate' },
                    { hex: '#0f172a', label: 'Cosmic Slate' },
                    { hex: '#1e1b4b', label: 'Indigo Violet' },
                    { hex: '#0b0b0f', label: 'Abyssal Black' }
                  ].map((t) => (
                    <button
                      key={t.hex}
                      onClick={() => setState(s => ({ ...s, themePreference: t.hex as any }))}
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

              {/* Option 5: DPI Export Resolution & Format */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Pattern Export Configuration</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-black/40 rounded-xl border border-white/5 mb-2">
                  <button
                    onClick={() => setState(s => ({ ...s, exportDpi: '150' }))}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      (state.exportDpi || '300') === '150'
                        ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    150 DPI
                  </button>
                  <button
                    onClick={() => setState(s => ({ ...s, exportDpi: '300' }))}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      (state.exportDpi || '300') === '300'
                        ? 'bg-teal-600/25 text-teal-200 border border-teal-500/35 font-extrabold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    300 DPI
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
                  {(['pdf', 'png', 'svg'] as const).map(format => (
                    <button
                      key={format}
                      onClick={() => setState(s => ({ ...s, exportFormat: format }))}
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
                    onChange={(e) => setState(s => ({ ...s, exportIncludeSummary: e.target.checked }))}
                    className="accent-teal-500 bg-black/40 cursor-pointer"
                  />
                  <label htmlFor="includeSummary" className="text-[10px] text-slate-300 cursor-pointer">Include comprehensive bead color inventory chart</label>
                </div>
              </div>

              {/* Option 6: Interface Accessibilities */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Interface Scaling & Accessibility</label>
                <div className="grid grid-cols-3 gap-2 p-1 bg-black/40 rounded-xl border border-white/5 mb-2">
                  {(['compact', 'comfortable', 'spacious'] as const).map(density => (
                    <button
                      key={density}
                      onClick={() => setState(s => ({ ...s, uiDensity: density }))}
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
                    <p className="text-[9px] text-slate-400 font-medium">Maximizes readability of bead textures.</p>
                  </div>
                  <button
                    onClick={() => setState(s => ({ ...s, highContrastMode: !s.highContrastMode }))}
                    className={`w-10 h-5 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                      state.highContrastMode
                        ? 'bg-teal-600 border-teal-400/30 flex justify-end' 
                        : 'bg-slate-700/40 border-slate-600 flex justify-start'
                    }`}
                  >
                    <div className="w-3.5 h-3.5 bg-white rounded-full shadow-md" />
                  </button>
                </div>
                
                <div className="grid grid-cols-4 gap-1 p-1 bg-black/40 rounded-xl border border-white/5">
                  {(['none', 'protanopia', 'deuteranopia', 'tritanopia'] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setState(s => ({ ...s, colorblindMode: mode }))}
                      className={`py-1.5 rounded-lg text-[9px] font-bold transition-all capitalize cursor-pointer ${
                        (state.colorblindMode || 'none') === mode
                          ? 'bg-cyan-600/25 text-cyan-200 border border-cyan-500/35 font-extrabold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Option 7: Help System Dialog */}
              <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
                <div>
                  <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Artisan Guidelines Overlay</label>
                  <p className="text-[10px] text-slate-400 font-medium">Display active tutor tooltips & live material tips inside panels.</p>
                </div>
                <button
                  onClick={() => setState(s => ({ ...s, showArtisanTooltips: s.showArtisanTooltips !== false ? false : true }))}
                  className={`w-11 h-6 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                    state.showArtisanTooltips !== false 
                      ? 'bg-teal-600 border-teal-400/30 flex justify-end' 
                      : 'bg-slate-700/40 border-slate-600 flex justify-start'
                  }`}
                >
                  <div className="w-4 h-4 bg-white rounded-full shadow-md" />
                </button>
              </div>

              {/* Option 8: Tactile Haptics */}
              <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
                <div>
                  <label className="text-[11px] font-bold text-slate-200 block">Tactile Haptic Feedback</label>
                  <p className="text-[10px] text-slate-400">Subtle vibration feedback when painting beads on mobile devices.</p>
                </div>
                <button
                  type="button"
                  aria-label="Toggle Haptic Feedback"
                  onClick={() => setState(s => ({ ...s, enableHaptics: !s.enableHaptics }))}
                  className={`w-10 h-5 rounded-full p-0.5 transition-all outline-none border cursor-pointer ${
                    state.enableHaptics
                      ? 'bg-teal-600 border-teal-400/30 flex justify-end' 
                      : 'bg-slate-700/40 border-slate-600 flex justify-start'
                  }`}
                >
                  <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm" />
                </button>
              </div>

              {/* Data Management */}
              <div className="pt-3 border-t border-teal-900/40 space-y-3">
                 <label className="text-xs uppercase font-extrabold text-blue-400 tracking-wider block">Data Management</label>

                 <div className="flex gap-2">
                   <button
                     onClick={() => {
                       const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
                       const dlAnchorElem = document.createElement('a');
                       dlAnchorElem.setAttribute("href", dataStr);
                       dlAnchorElem.setAttribute("download", `bead-wizard-backup-${new Date().toISOString().slice(0,10)}.json`);
                       dlAnchorElem.click();
                     }}
                     className="flex-1 py-2 bg-blue-950/40 hover:bg-blue-900/60 border border-blue-900/50 rounded-lg text-xs font-bold text-blue-300 uppercase tracking-wider cursor-pointer transition-all flex justify-center items-center gap-1.5"
                   >
                     Export Backup
                   </button>
                   <button
                     onClick={() => {
                       const input = document.createElement('input');
                       input.type = 'file';
                       input.accept = '.json';
                       input.onchange = (e: any) => {
                         const file = e.target.files[0];
                         if (file) {
                           const reader = new FileReader();
                           reader.onload = (ev) => {
                             try {
                               const imported = JSON.parse(ev.target?.result as string);
                               if (imported && imported.gridData) {
                                  setState(s => ({ ...s, ...imported }));
                                  showToast('Successfully restored project backup!', 'success');
                                  setSettingsPageOpen(false);
                               } else {
                                  showToast('Invalid backup file.', 'error');
                               }
                             } catch (err) {
                               showToast('Error parsing backup file.', 'error');
                             }
                           };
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
                           localStorage.clear();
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
            <div className="px-6 py-4 bg-black/30 border-t border-white/10 flex justify-end items-center gap-2">
              <button
                onClick={() => setSettingsPageOpen(false)}
                className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-[#022a30] rounded-lg text-xs font-extrabold shadow-md cursor-pointer flex items-center gap-1.5 transition-all duration-150 active:scale-95 animate-pulse-subtle"
              >
                <Check size={14} />
                <span>Save & Apply Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print View Layer */}
      {printModeActive && (
        <PatternPrintView state={state} onClose={() => setPrintModeActive(false)} />
      )}
    </div>
  );
}
