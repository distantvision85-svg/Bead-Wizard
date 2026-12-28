import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Loader2, Compass } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Initializing Bead Wizard Canvas...');

  const loadingSteps = [
    { threshold: 15, text: 'Synchronizing warp tension & weft metrics...' },
    { threshold: 40, text: 'Loading Miyuki Delica & Toho Treasures specs...' },
    { threshold: 65, text: 'Calibrating Flat Peyote and Cobra Tube guides...' },
    { threshold: 85, text: 'Initializing 3D simulation lighting parameters...' },
    { threshold: 98, text: 'Weaving standard artisan palettes...' },
  ];

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let finishTimer: number | null = null;
    const interval = window.setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          window.clearInterval(interval);
          if (finishTimer === null) {
            finishTimer = window.setTimeout(() => onCompleteRef.current(), 180);
          }
          return 100;
        }

        const next = Math.min(100, prev + 25);
        const step = loadingSteps.find(s => next < s.threshold);
        if (step) {
          setStatusText(step.text);
        }
        return next;
      });
    }, 80);

    return () => {
      window.clearInterval(interval);
      if (finishTimer !== null) window.clearTimeout(finishTimer);
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-[#041214] flex flex-col items-center justify-center p-6 text-white overflow-hidden select-none z-[1000]">
      {/* Absolute background patterns */}
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div className="absolute top-[10%] left-[20%] w-[300px] h-[300px] rounded-full border border-teal-500 bg-teal-500/10 blur-3xl animate-pulse" />
        <div className="absolute bottom-[20%] right-[10%] w-[400px] h-[400px] rounded-full border border-cyan-500 bg-cyan-500/10 blur-3xl animate-pulse" />
        <div className="w-full h-full bg-[radial-gradient(circle_at_center,_#2b2b3a_1px,_transparent_1px)] bg-[size:24px_24px]" />
      </div>

      <div className="max-w-md w-full text-center space-y-8 relative z-10">
        {/* Animated App Logo Emblem */}
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
          {/* Circular rotating beads */}
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-teal-500/30 animate-spin-slow" />
          <div className="absolute -inset-2 rounded-full border border-cyan-500/20 animate-spin" style={{ animationDirection: 'reverse' }} />
          
          <div className="w-16 h-16 bg-gradient-to-tr from-teal-600 via-cyan-600 to-emerald-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(20,184,166,0.45)] border border-white/20">
            <Sparkles size={32} className="text-white animate-pulse" />
          </div>
        </div>

        {/* Headings */}
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-teal-300 bg-clip-text text-transparent">
            BEAD WIZARD
          </h1>
          <p className="text-xs font-mono tracking-widest text-teal-400 font-extrabold uppercase">
            Artisan AI Design Studio & Simulator
          </p>
        </div>

        {/* Outer Progress bar */}
        <div className="space-y-3 pt-4">
          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5 p-[1px]">
            <div 
              className="h-full bg-gradient-to-r from-teal-500 via-cyan-500 to-emerald-400 rounded-full transition-all duration-100 ease-out"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
          
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1 ">
            <span className="flex items-center gap-1.5 shrink-0">
              <Loader2 className="animate-spin text-teal-400" size={11} />
              {statusText}
            </span>
            <span className="text-teal-300 font-bold">{Math.min(100, progress)}%</span>
          </div>
        </div>
      </div>

      {/* Humble footnote */}
      <div className="absolute bottom-6 left-0 right-0 text-center flex items-center justify-center gap-1 text-[10px] font-mono text-slate-600">
        <Compass size={11} className="text-slate-500" />
        <span>STITCH DRAFT TRADITIONAL • VERSION 1.3.2 • PHYSICAL COMPLIANT</span>
      </div>
    </div>
  );
};
