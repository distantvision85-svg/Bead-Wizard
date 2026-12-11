import React, { useState } from 'react';
import { BEADING_HANDBOOK, BeadingInfo } from '../beadHandbook';
import { 
  BookOpen, 
  HelpCircle, 
  Settings, 
  TrendingUp, 
  Scissors, 
  Sparkles, 
  Award,
  CircleDot,
  ArrowRight
} from 'lucide-react';

export const HandbookView: React.FC = () => {
  const [activeKey, setActiveKey] = useState<string>('Peyote Stitch (Flat)');
  const activeHandbook = BEADING_HANDBOOK[activeKey] || BEADING_HANDBOOK['Peyote Stitch (Flat)'];

  const getDifficultyBadgeColor = (diff: string) => {
    switch (diff) {
      case 'Beginner': return 'bg-[#052326]merald-500/10 text-emerald-300 border-emerald-500/20';
      case 'Intermediate': return 'bg-amber-500/10 text-amber-300 border-amber-500/20';
      case 'Advanced': return 'bg-rose-500/10 text-rose-300 border-rose-500/20';
      default: return 'bg-teal-500/10 text-teal-300 border-teal-500/20';
    }
  };

  return (
    <div className="space-y-6 text-white select-none">
      {/* Interactive Tabs Header Grid */}
      <div className="flex flex-col space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="text-teal-400" size={18} />
          <h2 className="text-lg font-bold tracking-tight">Traditional Masterclass Handbook</h2>
        </div>
        <div className="flex gap-1.5 overflow-x-auto p-1 bg-white/5 rounded-xl border border-white/5 hide-scrollbar">
          {Object.keys(BEADING_HANDBOOK).map((styleName) => (
            <button
              key={styleName}
              onClick={() => setActiveKey(styleName)}
              className={`px-4 py-2 text-xs font-bold tracking-wide rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                activeKey === styleName
                  ? 'bg-teal-600/30 text-teal-200 border border-teal-500/35 font-extrabold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {styleName}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#161439]/40 border border-white/10 p-5 rounded-2xl">
        
        {/* Left Side: Summary and Specs (5 Columns) */}
        <div className="lg:col-span-5 space-y-6 flex flex-col justify-between h-full pr-0 lg:pr-4 lg:border-r border-white/5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2.5">
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-widest border uppercase ${getDifficultyBadgeColor(activeHandbook.difficulty)}`}>
                {activeHandbook.difficulty} Technique
              </span>
              <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                <Award size={12} className="text-teal-400" />
                Physical Native Stitch
              </span>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold text-white tracking-tight">{activeHandbook.style}</h3>
              <p className="text-xs text-slate-300 leading-relaxed font-normal bg-[#052326]lack/20 p-3 rounded-xl border border-white/[0.03]">
                {activeHandbook.description}
              </p>
            </div>

            {/* Sizing, needle, and thread specifications */}
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-2.5 text-xs">
                <CircleDot size={13} className="text-teal-400 mt-1 shrink-0" />
                <div>
                  <strong className="text-slate-200 font-extrabold block text-[10px] uppercase tracking-wider">Perfect Thread Combination:</strong>
                  <span className="text-slate-400 font-medium">{activeHandbook.bestThread}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs">
                <Scissors size={13} className="text-teal-400 mt-1 shrink-0" />
                <div>
                  <strong className="text-slate-200 font-extrabold block text-[10px] uppercase tracking-wider">Ideal Beading Needle Size:</strong>
                  <span className="text-slate-400 font-medium">{activeHandbook.bestNeedle}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs">
                <TrendingUp size={13} className="text-teal-400 mt-1 shrink-0" />
                <div>
                  <strong className="text-slate-200 font-extrabold block text-[10px] uppercase tracking-wider">Draft Tension calibration:</strong>
                  <span className="text-slate-400 font-medium">{activeHandbook.tensionCustom}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-teal-950/15 p-4 rounded-xl border border-teal-900/10 mt-6 lg:mt-0">
            <h4 className="text-[10px] text-teal-300 uppercase tracking-widest font-extrabold mb-1.5 flex items-center gap-1">
              <Sparkles size={11} className="animate-pulse" />
              <span>Starting Procedure Setup:</span>
            </h4>
            <p className="text-xs text-slate-350 leading-relaxed">
              {activeHandbook.startingProcedure}
            </p>
          </div>
        </div>

        {/* Right Side: Step-by-step masterclass (7 Columns) */}
        <div className="lg:col-span-12 xl:col-span-7 space-y-5 lg:pl-2">
          
          <div className="space-y-3.5">
            <h4 className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest font-extrabold">Active Thread Path steps:</h4>
            
            <div className="space-y-3">
              {activeHandbook.steps.map((step, sIdx) => (
                <div key={sIdx} className="flex gap-3 bg-white/[0.02] border border-white/5 p-3 sm:p-4 rounded-xl items-start">
                  <div className="w-5 h-5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/20 text-xs font-bold font-mono flex items-center justify-center shrink-0 mt-0.5">
                    {sIdx + 1}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Row turns locking strategy */}
          <div className="p-4 bg-[#052326]lack/45 rounded-xl border border-white/5 space-y-1.5">
            <h5 className="text-[10px] text-[#93c5fd] font-extrabold uppercase tracking-widest">Row-Locking Method Indicator:</h5>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeHandbook.rowLockingMethod}
            </p>
          </div>

          {/* Expert Tips */}
          <div className="space-y-2.5">
            <h5 className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-widest flex items-center gap-1">
              <HelpCircle size={12} />
              <span>Expert Studio Tips:</span>
            </h5>
            <ul className="space-y-1.5">
              {activeHandbook.tips.map((tip, tIdx) => (
                <li key={tIdx} className="flex items-start gap-2 text-xs text-slate-350 leading-relaxed">
                  <ArrowRight size={11} className="text-emerald-500 mt-1 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>

      </div>
    </div>
  );
};
