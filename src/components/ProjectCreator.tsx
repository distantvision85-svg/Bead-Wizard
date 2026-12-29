import React, { useEffect, useMemo, useState } from 'react';
import { BeadMaterial, BeadingStyle, BEAD_SPECS, SimulationGeometryMode, MIN_GRID_DIM, MAX_GRID_DIM } from '../types';
import { EMPTY_BEAD_COLOR } from '../utils/colorContrast';
import { checkMaterialCompatibility } from '../beadHandbook';
import {
  calculateCabochonBezel,
  calculateChokerOrBraceletWrap,
  calculateLighterCaseWrap,
  calculateRingWrap,
  WrappedFormResult,
  getStitchLattice,
} from '../utils/wrappingEngine';
import { Sparkles, Check, AlertTriangle, Layers, Compass, Flame, Circle, Gem } from 'lucide-react';

interface ProjectCreatorProps {
  onCreate: (config: {
    name: string;
    style: BeadingStyle;
    material: BeadMaterial;
    cols: number;
    rows: number;
    bgColor: string;
    seedWithPattern: 'blank' | 'checkers' | 'stripes' | 'center-diamond';
    isCrochet: boolean;
    simulationGeometry?: SimulationGeometryMode;
    targetFormLabel?: string;
    closureInstructions?: string[];
  }) => void;
  dashboardTheme?: string;
  activeColors?: [string, string];
  hasUnsavedEdits?: boolean;
}

type TargetFormTab = 'lighter' | 'ring' | 'choker' | 'crochet' | 'bezel' | 'custom';

const ALL_STYLES: BeadingStyle[] = [
  'Tubular Peyote (Even-Count)',
  'Tubular Peyote (Odd Spiral)',
  'Peyote Stitch (Flat)',
  'Peyote Stitch (Odd-Count Flat)',
  'Peyote Stitch (Two-Drop)',
  'Circular Peyote',
  'Cellini Spiral',
  'Bead Crochet',
  'Crochet Tube (6-around)',
  'Tubular Crochet (Cobra Stitch)',
  'Bead Crochet (Single Crochet Flat/Tube)',
  'Brick Stitch',
  'Tubular Brick Stitch',
  'Shaped Brick Stitch',
  'Herringbone',
  'Tubular Herringbone',
  'Twisted Herringbone',
  'Right-Angle Weave (RAW)',
  'Cubic RAW (CRAW)',
  'Prismatic RAW (PRAW)',
  'Square Stitch',
  'Ladder Stitch',
  'Loom Weaving',
  'No-Warp-Ends Loom (Mirrix)',
  'Netting (Flat & Tubular)',
  'Huichol Netting',
  'Spiral Rope',
  'Russian Spiral',
  'Dutch Spiral',
  'St. Petersburg Chain',
  'Daisy Chain',
  'Kumihimo (8/16-Warp)',
  'Bead Embroidery & Peyote Bezel',
  'Stringing & Wirework',
];

const ALL_MATERIALS = Object.keys(BEAD_SPECS) as BeadMaterial[];

export const ProjectCreator: React.FC<ProjectCreatorProps> = ({ onCreate, activeColors = ['#f87171', '#ffffff'], hasUnsavedEdits = false }) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  useEffect(() => {
    if (!confirmOverwrite) return;
    const t = window.setTimeout(() => setConfirmOverwrite(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmOverwrite]);
  const [name, setName] = useState('Custom Wrapped Project');
  const [formTab, setFormTab] = useState<TargetFormTab>('lighter');
  const [style, setStyle] = useState<BeadingStyle>('Tubular Peyote (Even-Count)');
  const [material, setMaterial] = useState<BeadMaterial>('Miyuki Delica 11/0');
  const [seedPattern, setSeedPattern] = useState<'blank' | 'checkers' | 'stripes' | 'center-diamond'>('stripes');

  // Lighter parameters
  const [lighterModel, setLighterModel] = useState<'bic-j6' | 'bic-j5' | 'clipper' | 'custom'>('bic-j6');
  const [lighterW, setLighterW] = useState(25);
  const [lighterT, setLighterT] = useState(14);
  const [lighterH, setLighterH] = useState(60);

  // Ring parameters
  const [ringStd, setRingStd] = useState<'US' | 'EU'>('US');
  const [ringSize, setRingSize] = useState(7);
  const [ringBandRows, setRingBandRows] = useState(8);

  // Choker / Bracelet parameters
  const [bandPreset, setBandPreset] = useState<'collar' | 'choker' | 'princess' | 'bracelet' | 'custom'>('choker');
  const [bandClaspMm, setBandClaspMm] = useState(18);
  const [bandWidthBeads, setBandWidthBeads] = useState(12);
  const [bandCustomLen, setBandCustomLen] = useState(380);

  // Bead Crochet Rope parameters
  const [crochetAround, setCrochetAround] = useState(8);
  const [crochetLengthMm, setCrochetLengthMm] = useState(190);

  // Cabochon Bezel parameters
  const [cabDiameterMm, setCabDiameterMm] = useState(14);

  // Custom flat parameters
  const [customCols, setCustomCols] = useState(30);
  const [customRows, setCustomRows] = useState(24);

  const computedWrap: WrappedFormResult = useMemo(() => {
    if (formTab === 'lighter') {
      return calculateLighterCaseWrap({
        model: lighterModel,
        customWidthMm: lighterW,
        customThicknessMm: lighterT,
        customHeightMm: lighterH,
        material,
        style,
      });
    }
    if (formTab === 'ring') {
      return calculateRingWrap({
        sizeStandard: ringStd,
        sizeValue: ringSize,
        bandWidthRows: ringBandRows,
        material,
        style,
      });
    }
    if (formTab === 'choker') {
      return calculateChokerOrBraceletWrap({
        preset: bandPreset,
        totalLengthMm: bandPreset === 'custom' ? bandCustomLen : undefined,
        claspAllowanceMm: bandClaspMm,
        bandWidthBeads,
        material,
        style,
      });
    }
    if (formTab === 'crochet') {
      return calculateChokerOrBraceletWrap({
        preset: 'custom',
        totalLengthMm: crochetLengthMm,
        claspAllowanceMm: 20,
        bandWidthBeads: crochetAround,
        material,
        style: style.toLowerCase().includes('crochet') ? style : 'Bead Crochet',
      });
    }
    if (formTab === 'bezel') {
      return calculateCabochonBezel({ diameterMm: cabDiameterMm, material });
    }
    const lattice = getStitchLattice(style, material);
    const safeCols = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Number.isFinite(customCols) ? Math.round(customCols) : 30));
    const safeRows = Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Number.isFinite(customRows) ? Math.round(customRows) : 20));
    return {
      formId: 'custom-flat',
      label: 'Custom Flat Grid',
      cols: safeCols,
      rows: safeRows,
      physicalWidthMm: parseFloat((safeCols * lattice.cellWidthMm).toFixed(1)),
      physicalHeightMm: parseFloat((safeRows * lattice.cellHeightMm).toFixed(1)),
      innerPerimeterMm: 0,
      neutralPerimeterMm: 0,
      seamStatus: 'flat-open',
      seamNote: `Custom ${safeCols} × ${safeRows} flat pattern in ${material}.`,
      closureInstructions: [],
      recommended3DGeometry: 'Flat Roll',
    };
  }, [
    formTab,
    lighterModel,
    lighterW,
    lighterT,
    lighterH,
    ringStd,
    ringSize,
    ringBandRows,
    bandPreset,
    bandClaspMm,
    bandWidthBeads,
    bandCustomLen,
    crochetAround,
    crochetLengthMm,
    cabDiameterMm,
    customCols,
    customRows,
    material,
    style,
  ]);

  const compatWarnings = useMemo(() => checkMaterialCompatibility(material, style), [material, style]);

  const handleTabSwitch = (next: TargetFormTab) => {
    setFormTab(next);
    if (next === 'lighter') setStyle('Tubular Peyote (Even-Count)');
    if (next === 'ring') setStyle('Peyote Stitch (Flat)');
    if (next === 'choker') setStyle('Peyote Stitch (Flat)');
    if (next === 'crochet') setStyle('Bead Crochet');
    if (next === 'bezel') setStyle('Bead Embroidery & Peyote Bezel');
  };

  const handleLaunch = () => {
    const activeStyle =
      formTab === 'crochet' && !style.toLowerCase().includes('crochet') ? 'Bead Crochet' : style;
    onCreate({
      name: name.trim() || computedWrap.label,
      style: activeStyle,
      material,
      cols: computedWrap.cols,
      rows: computedWrap.rows,
      bgColor: EMPTY_BEAD_COLOR,
      seedWithPattern: seedPattern,
      isCrochet: activeStyle.toLowerCase().includes('crochet') || activeStyle.toLowerCase().includes('cobra'),
      simulationGeometry: computedWrap.recommended3DGeometry,
      targetFormLabel: computedWrap.label,
      closureInstructions: computedWrap.closureInstructions,
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 text-white pb-10">
      <div className="bg-[#0b1c1e]/80 border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Compass className="text-teal-400" size={20} />
            Flat-to-3D Parametric Pattern Pipeline
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Calculate exact bead counts with radial thickness compensation, seam parity verification, and 3D wrap geometry.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'lighter', label: 'Lighter Case', icon: Flame },
              { id: 'ring', label: 'Ring', icon: Circle },
              { id: 'choker', label: 'Choker / Bracelet', icon: Layers },
              { id: 'crochet', label: 'Bead Crochet Rope', icon: Sparkles },
              { id: 'bezel', label: 'Cabochon Bezel', icon: Gem },
              { id: 'custom', label: 'Custom Flat', icon: Compass },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => handleTabSwitch(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                formTab === id
                  ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                  : 'bg-black/30 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Controls */}
        <div className="lg:col-span-7 bg-[#0b1c1e]/75 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] uppercase font-bold text-teal-300 block mb-1">Project Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
              />
            </div>
            <div>
              <label className="text-[11px] uppercase font-bold text-teal-300 block mb-1">Bead Material</label>
              <select
                value={material}
                onChange={(e) => setMaterial(e.target.value as BeadMaterial)}
                className="w-full bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
              >
                {ALL_MATERIALS.map((m) => (
                  <option key={m} value={m} className="bg-[#052326]">
                    {m} ({BEAD_SPECS[m].widthMm}×{BEAD_SPECS[m].heightMm}mm)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase font-bold text-teal-300 block mb-1">Stitch / Construction Method</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as BeadingStyle)}
              className="w-full bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            >
              {ALL_STYLES.map((st) => (
                <option key={st} value={st} className="bg-[#052326]">
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Form-Specific Parametric Inputs */}
          {formTab === 'lighter' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-teal-300 uppercase">Lighter Case Cross-Section (Stadium Formula)</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'bic-j6', label: 'BIC J6 Maxi' },
                    { id: 'bic-j5', label: 'BIC J5 Mini' },
                    { id: 'clipper', label: 'Clipper Round' },
                    { id: 'custom', label: 'Custom Oval' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setLighterModel(m.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      lighterModel === m.id
                        ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                        : 'bg-black/30 border-white/10 text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {lighterModel === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <div>
                    <label className="text-[10px] text-slate-400 block">Width W (mm)</label>
                    <input type="number" value={lighterW} min={10} max={80} onChange={(e) => setLighterW(Math.max(10, Math.min(80, Number(e.target.value) || 10)))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block">Thickness T (mm)</label>
                    <input type="number" value={lighterT} min={6} max={50} onChange={(e) => setLighterT(Math.max(6, Math.min(50, Number(e.target.value) || 6)))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block">Sleeve H (mm)</label>
                    <input type="number" value={lighterH} min={15} max={150} onChange={(e) => setLighterH(Math.max(15, Math.min(150, Number(e.target.value) || 15)))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                  </div>
                </div>
              )}
            </div>
          )}

          {formTab === 'ring' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Standard</label>
                <select value={ringStd} onChange={(e) => { const v = e.target.value as 'US' | 'EU'; setRingStd(v); setRingSize(v === 'US' ? 7 : 54); }} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs">
                  <option value="US" className="bg-[#052326]">US / Canada</option>
                  <option value="EU" className="bg-[#052326]">EU (ISO 8653)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Size ({ringStd})</label>
                <input type="number" step="0.5" min={ringStd === 'US' ? 4 : 44} max={ringStd === 'US' ? 14 : 72} value={ringSize} onChange={(e) => setRingSize(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Band Width (rows)</label>
                <input type="number" min={4} max={24} value={ringBandRows} onChange={(e) => setRingBandRows(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
            </div>
          )}

          {formTab === 'choker' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {(['collar', 'choker', 'princess', 'bracelet', 'custom'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setBandPreset(p)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      bandPreset === p
                        ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                        : 'bg-black/30 border-white/10 text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {bandPreset === 'custom' && (
                  <div>
                    <label className="text-[10px] text-slate-400 block">Length (mm)</label>
                    <input type="number" value={bandCustomLen} onChange={(e) => setBandCustomLen(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                  </div>
                )}
                <div>
                  <label className="text-[10px] text-slate-400 block">Clasp Allowance (mm)</label>
                  <input type="number" value={bandClaspMm} onChange={(e) => setBandClaspMm(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block">Band Width (beads)</label>
                  <input type="number" min={4} max={40} value={bandWidthBeads} onChange={(e) => setBandWidthBeads(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded px-2 py-1 text-xs" />
                </div>
              </div>
            </div>
          )}

          {formTab === 'crochet' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Circumference (beads around)</label>
                <input type="number" min={4} max={24} value={crochetAround} onChange={(e) => setCrochetAround(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Rope Length (mm)</label>
                <input type="number" min={60} max={900} value={crochetLengthMm} onChange={(e) => setCrochetLengthMm(Number(e.target.value))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
            </div>
          )}

          {formTab === 'bezel' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4">
              <label className="text-[10px] text-slate-400 uppercase block mb-1">Round Cabochon / Rivoli Diameter (mm)</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {[10, 12, 14, 16, 18, 25, 27, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => setCabDiameterMm(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      cabDiameterMm === d ? 'bg-teal-500/20 border-teal-400 text-teal-200' : 'bg-black/30 border-white/10 text-slate-300'
                    }`}
                  >
                    {d}mm
                  </button>
                ))}
              </div>
            </div>
          )}

          {formTab === 'custom' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Columns (Width)</label>
                <input type="number" min={4} max={200} value={customCols} onChange={(e) => setCustomCols(Math.max(4, Math.min(200, Number(e.target.value) || 4)))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Rows (Height)</label>
                <input type="number" min={4} max={200} value={customRows} onChange={(e) => setCustomRows(Math.max(4, Math.min(200, Number(e.target.value) || 4)))} className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs" />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] uppercase font-bold text-teal-300 block">Starter Seed Pattern</label>
              <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <span>Uses palette:</span>
                <span className="w-3.5 h-3.5 rounded border border-white/25 inline-block" style={{ backgroundColor: activeColors[0] }} title={`Primary: ${activeColors[0]}`} />
                <span className="w-3.5 h-3.5 rounded border border-white/25 inline-block" style={{ backgroundColor: activeColors[1] }} title={`Secondary: ${activeColors[1]}`} />
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['blank', 'stripes', 'checkers', 'center-diamond'] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSeedPattern(sp)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    seedPattern === sp
                      ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                      : 'bg-black/25 border-white/10 text-slate-400'
                  }`}
                >
                  {sp.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          {compatWarnings.length > 0 && (
            <div className="bg-amber-950/35 border border-amber-500/30 rounded-xl p-3 space-y-1">
              {compatWarnings.map((w, i) => (
                <div key={i} className="text-xs text-amber-200 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Computed Blueprint Summary */}
        <div className="lg:col-span-5 bg-[#0b1c1e]/85 border border-teal-500/25 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-teal-400">
                Computed Flat-to-3D Blueprint
              </span>
              <h3 className="text-lg font-bold text-white mt-0.5">{computedWrap.label}</h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-black/30 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] text-slate-400 uppercase">Grid Dimensions</div>
                <div className="text-base font-mono font-bold text-teal-300">
                  {computedWrap.cols} × {computedWrap.rows}
                </div>
                <div className="text-[10px] text-slate-400">
                  {(computedWrap.cols * computedWrap.rows).toLocaleString()} beads total
                </div>
              </div>
              <div className="bg-black/30 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] text-slate-400 uppercase">Physical Size</div>
                <div className="text-base font-mono font-bold text-white">
                  {computedWrap.physicalWidthMm} × {computedWrap.physicalHeightMm} mm
                </div>
                <div className="text-[10px] text-slate-400">
                  3D Mode: {computedWrap.recommended3DGeometry}
                </div>
              </div>
            </div>

            <div className="bg-teal-950/30 border border-teal-500/25 rounded-xl p-3 text-xs text-teal-100">
              <div className="font-bold text-teal-300 uppercase text-[10px] mb-1">Seam & Neutral-Axis Fit</div>
              {computedWrap.seamNote}
            </div>

            {computedWrap.closureInstructions.length > 0 && (
              <div className="bg-black/25 border border-white/10 rounded-xl p-3 space-y-1.5">
                <div className="font-bold text-slate-300 uppercase text-[10px]">
                  3D Shaping & Closure Schedule
                </div>
                <ol className="text-xs text-slate-300 space-y-1 list-decimal list-inside leading-relaxed">
                  {computedWrap.closureInstructions.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (hasUnsavedEdits && !confirmOverwrite) {
                setConfirmOverwrite(true);
                return;
              }
              setConfirmOverwrite(false);
              handleLaunch();
            }}
            className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all ${
              confirmOverwrite
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950'
            }`}
          >
            <Check size={16} />
            {confirmOverwrite
              ? 'Replace Current Canvas & Create?'
              : formTab === 'custom'
              ? 'Create Flat Pattern in Studio'
              : 'Create Wrapped Pattern in Studio'}
          </button>
        </div>
      </div>
    </div>
  );
};
