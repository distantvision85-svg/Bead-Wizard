import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from '../types';
import { generateCraftWordChart } from '../utils/wrappingEngine';
import { idbGet, idbSet } from '../utils/offlineDb';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface MakeModeProps {
  state: AppState;
  onExit?: () => void;
}

interface ParsedRun {
  raw: string;
  count: number;
  symbol: string;
  color: string;
}

export const MakeMode: React.FC<MakeModeProps> = ({ state, onExit }) => {
  const chart = useMemo(
    () => generateCraftWordChart(state.gridData, state.cols, state.rows, state.style, state.material),
    [state.gridData, state.cols, state.rows, state.style, state.material]
  );

  const symbolToColor = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of chart.legend) {
      map[item.symbol] = item.color;
    }
    return map;
  }, [chart.legend]);

  // Parse each actionable word-chart line into individual color-run chips
  const parsedRows = useMemo(() => {
    const actionableLines =
      chart.mode === 'crochet' && chart.lines.length > 2
        ? chart.lines.slice(2).map((line) => (line.includes(':') ? line : `Stringing Sequence: ${line}`))
        : chart.lines;

    return actionableLines.map((line) => {
      const colonIdx = line.indexOf(':');
      const header = colonIdx >= 0 ? line.slice(0, colonIdx).trim() : line;
      const body = colonIdx >= 0 ? line.slice(colonIdx + 1).trim() : '';
      const runs: ParsedRun[] = [];
      if (body) {
        for (const token of body.split(',')) {
          const t = token.trim();
          const m = /^(\d+)([A-Z]+)$/.exec(t);
          if (m) {
            const count = parseInt(m[1], 10);
            const symbol = m[2];
            runs.push({
              raw: t,
              count,
              symbol,
              color: symbolToColor[symbol] || '#94a3b8',
            });
          }
        }
      }
      return { header, body, runs, fullLine: line };
    });
  }, [chart.lines, chart.mode, symbolToColor]);

  // Deterministic lightweight hash of gridData so distinct patterns of the same size never collide
  const gridFingerprint = useMemo(() => {
    let hash = 2166136261;
    const step = Math.max(1, Math.floor(state.gridData.length / 256));
    for (let i = 0; i < state.gridData.length; i += step) {
      const s = state.gridData[i] || '';
      for (let j = 0; j < s.length; j++) {
        hash ^= s.charCodeAt(j);
        hash = Math.imul(hash, 16777619);
      }
    }
    return (hash >>> 0).toString(36);
  }, [state.gridData]);

  const progressKey = `make-progress-${state.style}-${state.cols}x${state.rows}-${gridFingerprint}`;
  const [rowIdx, setRowIdx] = useState(0);
  const [runIdx, setRunIdx] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(0.95);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState(0); // 0 = manual
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);
  const hydratedKeyRef = useRef<string | null>(null);

  // Restore saved bench progress from IndexedDB before allowing writes for this key
  useEffect(() => {
    let active = true;
    hydratedKeyRef.current = null;
    idbGet<{ rowIdx: number; runIdx: number }>(progressKey).then((saved) => {
      if (!active) return;
      if (saved && saved.rowIdx >= 0 && saved.rowIdx < parsedRows.length) {
        setRowIdx(saved.rowIdx);
        setRunIdx(saved.runIdx || 0);
      } else {
        setRowIdx(0);
        setRunIdx(0);
      }
      hydratedKeyRef.current = progressKey;
    });
    return () => {
      active = false;
    };
  }, [progressKey, parsedRows.length]);

  // Persist progress only after hydration completes for the active progressKey
  useEffect(() => {
    if (hydratedKeyRef.current !== progressKey) return;
    void idbSet(progressKey, { rowIdx, runIdx });
  }, [progressKey, rowIdx, runIdx]);

  const activeRow = parsedRows[rowIdx] || parsedRows[0];
  const activeRun = activeRow?.runs[runIdx] || null;

  const speakText = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = speechRate;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported engines
    }
  };

  const announceStep = (rI: number, uI: number) => {
    const row = parsedRows[rI];
    if (!row) return;
    const run = row.runs[uI];
    if (run) {
      speakText(`${run.count} ${run.symbol}`);
    } else {
      speakText(row.fullLine);
    }
  };

  const stepForward = () => {
    if (!activeRow) return;
    if (activeRow.runs.length > 0 && runIdx + 1 < activeRow.runs.length) {
      const nextU = runIdx + 1;
      setRunIdx(nextU);
      announceStep(rowIdx, nextU);
    } else if (rowIdx + 1 < parsedRows.length) {
      const nextR = rowIdx + 1;
      setRowIdx(nextR);
      setRunIdx(0);
      const nextRow = parsedRows[nextR];
      if (nextRow?.runs[0]) {
        speakText(`${nextRow.header}. ${nextRow.runs[0].count} ${nextRow.runs[0].symbol}`);
      } else if (nextRow) {
        speakText(nextRow.fullLine);
      }
    } else {
      setIsPlaying(false);
      speakText('Pattern complete!');
    }
  };

  const stepBackward = () => {
    if (runIdx > 0) {
      const prevU = runIdx - 1;
      setRunIdx(prevU);
      announceStep(rowIdx, prevU);
    } else if (rowIdx > 0) {
      const prevR = rowIdx - 1;
      const prevLen = Math.max(0, (parsedRows[prevR]?.runs.length || 1) - 1);
      setRowIdx(prevR);
      setRunIdx(prevLen);
      announceStep(prevR, prevLen);
    }
  };

  // Ensure offline speech synthesis stops cleanly when leaving Bench Make Mode
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Auto-advance timer for hands-free bench beading
  useEffect(() => {
    if (!isPlaying || autoAdvanceSec <= 0) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(() => {
      stepForward();
    }, autoAdvanceSec * 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [isPlaying, autoAdvanceSec, rowIdx, runIdx, parsedRows.length]);

  const pct = parsedRows.length > 0 ? Math.round(((rowIdx + 1) / parsedRows.length) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-5 text-white pb-10">
      {/* Header */}
      <div className="bg-[#0b1c1e]/85 border border-teal-500/25 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider font-bold text-teal-400 flex items-center gap-1.5">
            <Sparkles size={12} /> Offline Bench Make Mode
          </div>
          <h2 className="text-lg font-bold text-white mt-0.5">
            {state.targetFormLabel || state.style} ({state.cols} × {state.rows})
          </h2>
          <p className="text-xs text-slate-400">
            Row {Math.min(rowIdx + 1, parsedRows.length)} of {parsedRows.length} ({pct}%) — Progress auto-saved offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setVoiceEnabled((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
              voiceEnabled
                ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                : 'bg-black/30 border-white/10 text-slate-400'
            }`}
          >
            {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {voiceEnabled ? 'Voice On' : 'Voice Off'}
          </button>
          <select
            value={autoAdvanceSec}
            onChange={(e) => {
              const sec = Number(e.target.value);
              setAutoAdvanceSec(sec);
              if (sec === 0) setIsPlaying(false);
            }}
            className="bg-black/30 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
            title="Hands-free auto-advance interval"
          >
            <option value={0} className="bg-[#052326]">Manual Tap</option>
            <option value={3} className="bg-[#052326]">Auto: 3s</option>
            <option value={5} className="bg-[#052326]">Auto: 5s</option>
            <option value={8} className="bg-[#052326]">Auto: 8s</option>
          </select>
          {onExit && (
            <button
              onClick={onExit}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
            >
              Back to Editor
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden border border-white/10">
        <div
          className="h-full bg-gradient-to-r from-teal-500 to-cyan-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Main Active Step Card */}
      {activeRow ? (
        <div className="bg-[#0b1c1e]/90 border border-white/15 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <span className="text-sm font-mono font-bold text-teal-300">{activeRow.header}</span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  if (rowIdx > 0) {
                    setRowIdx((r) => r - 1);
                    setRunIdx(0);
                  }
                }}
                disabled={rowIdx === 0}
                className="p-1.5 rounded-lg bg-black/30 border border-white/10 disabled:opacity-30 cursor-pointer"
                title="Previous Row"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                onClick={() => {
                  if (rowIdx + 1 < parsedRows.length) {
                    setRowIdx((r) => r + 1);
                    setRunIdx(0);
                  }
                }}
                disabled={rowIdx + 1 >= parsedRows.length}
                className="p-1.5 rounded-lg bg-black/30 border border-white/10 disabled:opacity-30 cursor-pointer"
                title="Next Row"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Big Current Bead Run Callout */}
          {activeRun ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-4 bg-black/30 rounded-2xl border border-white/10">
              <div
                className="w-20 h-20 rounded-2xl border-2 border-white/30 shadow-lg flex items-center justify-center text-2xl font-black text-white drop-shadow"
                style={{ backgroundColor: activeRun.color }}
              >
                {activeRun.symbol}
              </div>
              <div className="text-center sm:text-left">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                  Pick Up / String Next
                </div>
                <div className="text-4xl font-extrabold font-mono text-white mt-1">
                  {activeRun.count} × <span className="text-teal-300">{activeRun.symbol}</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Segment {runIdx + 1} of {activeRow.runs.length} in this pass
                </div>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center font-mono text-sm text-teal-200 bg-black/25 rounded-xl border border-white/10 px-4">
              {activeRow.fullLine}
            </div>
          )}

          {/* Tappable Bead-Run Sequence Chips */}
          {activeRow.runs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {activeRow.runs.map((run, idx) => {
                const isDone = idx < runIdx;
                const isCurrent = idx === runIdx;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setRunIdx(idx);
                      announceStep(rowIdx, idx);
                    }}
                    className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-all ${
                      isCurrent
                        ? 'bg-teal-500/30 border-teal-300 text-white scale-105 shadow-md'
                        : isDone
                        ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300/70 line-through'
                        : 'bg-black/30 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/40 inline-block"
                      style={{ backgroundColor: run.color }}
                    />
                    {run.raw}
                    {isDone && <CheckCircle2 size={11} className="text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Thumb-Friendly Bench Controls */}
          <div className="grid grid-cols-4 gap-3 pt-2">
            <button
              onClick={stepBackward}
              className="py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SkipBack size={16} /> Prev
            </button>
            <button
              onClick={() => announceStep(rowIdx, runIdx)}
              className="py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 size={16} /> Speak
            </button>
            {autoAdvanceSec > 0 ? (
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="py-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                {isPlaying ? 'Pause' : 'Auto'}
              </button>
            ) : (
              <button
                onClick={() => {
                  setRowIdx(0);
                  setRunIdx(0);
                }}
                className="py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={15} /> Reset
              </button>
            )}
            <button
              onClick={stepForward}
              className="py-3.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
            >
              Next <SkipForward size={16} />
            </button>
          </div>

          {voiceEnabled && (
            <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400 pt-1">
              <span>Voice Speed: {speechRate.toFixed(2)}×</span>
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="w-28 accent-teal-400"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-10 text-center text-slate-400 text-sm">
          Paint beads on the grid or load a pattern to start Bench Make Mode.
        </div>
      )}

      {/* Color Key Strip */}
      {chart.legend.length > 0 && (
        <div className="bg-[#0b1c1e]/75 border border-white/10 rounded-2xl p-4">
          <div className="text-[11px] uppercase font-bold text-slate-400 mb-2.5">Active Symbol Key</div>
          <div className="flex flex-wrap gap-2">
            {chart.legend.map((item) => (
              <div
                key={item.symbol}
                className="flex items-center gap-2 bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono"
              >
                <span className="w-4 h-4 rounded border border-white/30" style={{ backgroundColor: item.color }} />
                <span className="font-bold text-teal-300">{item.symbol}</span>
                <span className="text-slate-400">{item.count} pcs</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
