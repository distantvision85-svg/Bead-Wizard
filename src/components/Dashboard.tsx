import React, { useState } from 'react';
import { AppState } from '../types';
import { 
  FolderPlus, 
  Grid, 
  Cpu, 
  FolderOpen, 
  BookOpen, 
  Settings, 
  Sparkles,
  Award,
  CircleDot,
  Compass,
  LayoutGrid
} from 'lucide-react';

interface DashboardProps {
  state: AppState;
  onNavigate: (view: 'editor' | 'create' | 'develop' | 'library' | 'handbook') => void;
  onOpenSettings: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ state, onNavigate, onOpenSettings }) => {
  return (
    <div className="space-y-6 text-white select-none max-w-5xl mx-auto py-4">
      
      {/* Visual Header Block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0b1c1e]/65 border border-white/10 p-6 rounded-2xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-widest bg-teal-500/20 text-teal-300 border border-teal-500/20 uppercase">
              Main Dashboard Hub
            </span>
            <span className="text-[10px] font-mono text-slate-500">• Ready to draft</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-teal-300 bg-clip-text text-transparent">
            Bead Wizard AI Studio
          </h1>
          <p className="text-xs text-slate-350 leading-relaxed max-w-xl">
            Welcome to the ultimate digital environment for traditional bead weaving. Design geometric layouts, calibrate warp spacing, and preview in real-time.
          </p>
        </div>

        {/* Dashboard Quick Status readout */}
        <div className="bg-black/35 p-4 rounded-xl border border-white/5 space-y-1.5 shrink-0 min-w-[210px] text-xs font-mono">
          <div className="text-[10px] text-teal-400 font-extrabold uppercase tracking-widest flex items-center gap-1.5 mb-1">
            <Sparkles size={11} className="animate-pulse" />
            <span>Active Project Status</span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>Style:</span>
            <strong className="text-white font-semibold">{state.style.split(' ')[0]}</strong>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>Standard:</span>
            <strong className="text-white font-semibold">{state.material.split(' ')[2] || 'Seed'}</strong>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>Grid Count:</span>
            <strong className="text-teal-350 font-bold">{state.cols}x{state.rows} beads</strong>
          </div>
        </div>
      </div>

      {/* Main Grid Navigation Menu (2x3 tile/button arrangement) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        
        {/* Card 1: Project Creator */}
        <div 
          onClick={() => onNavigate('create')}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all">
              <FolderPlus size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Create New Project
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Blank drafts or calibrated grids. Match column aspect ratios to physical project specifications.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Configure Canvas</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Card 2: Project Editor */}
        <div 
          onClick={() => onNavigate('editor')}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all">
              <Grid size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Project Design Editor
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Interactive 2D multi-brush stitch painting or photorealistic 3D warp simulations with rotation controls.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Launch Active Studio</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Card 3: Pattern Development */}
        <div 
          onClick={() => onNavigate('develop')}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all">
              <Cpu size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Pattern Development
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Test math motif generation rules (Checkers, Zebra Stripes, concentric diamond cores) and palette synergies.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Harmonize motif</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Card 4: Pattern Library */}
        <div 
          onClick={() => onNavigate('library')}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all">
              <FolderOpen size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Pattern Library
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              An extensive catalog of curated historical and modern patterns, carefully recreated point-to-point.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Explore Library</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Card 5: Beading Handbook */}
        <div 
          onClick={() => onNavigate('handbook')}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all">
              <BookOpen size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Stitching Techniques Handbook
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Step-by-step masterclass thread path lists, starting anchors, and recommended thread/needle ratings.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Open Handbook</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Card 6: Settings Option */}
        <div 
          onClick={onOpenSettings}
          className="group relative bg-[#0d1e21]/70 hover:bg-[#0f2a2e]/90 border border-white/10 hover:border-teal-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between aspect-square shadow-sm hover:shadow-[0_4px_25px_rgba(20,184,166,0.1)]"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20 flex items-center justify-center group-hover:bg-teal-500/20 transition-all/30">
              <Settings className="text-teal-300 animate-spin-slow" size={18} />
            </div>
            <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors tracking-tight">
              Configure Settings & Calibration
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Tune calibration offset values, physical metric vs imperial bounds, auto-save, and PDF quality parameters.
            </p>
          </div>
          <div className="flex items-center text-[10px] font-mono font-extrabold text-teal-400 group-hover:text-teal-300 gap-1 uppercase tracking-wider">
            <span>Calibrate workspace</span>
            <Compass size={11} className="transition-transform group-hover:translate-x-1" />
          </div>
        </div>

      </div>

      <div className="bg-gradient-to-r from-teal-950/20 to-teal-900/10 border border-white/5 p-4 rounded-xl text-center text-xs text-slate-450 leading-relaxed">
        Bead Wizard Draft calibration utilizes active cylinder dimensions mapping. Verify seed bead manufacturers (Miyuki/Toho) before committing warp tension locks.
      </div>

    </div>
  );
};
