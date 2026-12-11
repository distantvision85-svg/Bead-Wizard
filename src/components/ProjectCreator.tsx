import React, { useState } from 'react';
import { AppState, BeadingStyle, BeadMaterial, BEAD_SPECS } from '../types';
import { 
  Sparkles, 
  FolderPlus, 
  Grid, 
  Eye, 
  Compass, 
  Check, 
  Image as ImageIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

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
  }) => void;
  dashboardTheme?: string;
}

const PRESET_CATEGORIES = [
  {
    category: "Bracelets & Cuffs",
    items: [
      { name: 'Slender Ring Band', cols: 6, rows: 22, desc: 'Ultra-slender grid for rapid custom ring wraps.' },
      { name: 'Artisan Wrist Bracelet', cols: 14, rows: 80, desc: 'Proportional aspect-ratio optimized for standard bracelets.' },
      { name: 'Thick Loom Cuff', cols: 32, rows: 45, desc: 'Wide parallel warp canvas for intricate graphic weaving.' },
    ]
  },
  {
    category: "Lighter Cases",
    items: [
      { name: 'Mini Lighter Case', cols: 40, rows: 60, desc: 'Wrap for a standard mini lighter in peyote. Fits right around the barrel.' },
      { name: 'Classic Lighter Case', cols: 60, rows: 85, desc: 'Full case design for a standard classic lighter (e.g. BIC).' },
      { name: 'Round Lighter Case', cols: 48, rows: 72, desc: 'Tubular peyote case dimensions for round lighters (e.g. Clipper).' }
    ]
  },
  {
    category: "Amulets & Tapestries",
    items: [
      { name: 'Woodland Amulet Purse', cols: 45, rows: 55, desc: 'Rich high-resolution grid perfect for mini tapestries or amulet bags.' },
      { name: 'Custom Square Coaster', cols: 30, rows: 30, desc: 'Symmetric vertical and horizontal coordinates for point-to-point flat squares.' },
    ]
  },
  {
    category: "Earrings & Pendants",
    items: [
      { name: 'Fringe Diamond Earring', cols: 11, rows: 22, desc: 'Diamond point start with wide fringe cascade base.' },
      { name: 'Brick Stitch Triangle', cols: 15, rows: 15, desc: 'Decreasing brick stitch ideal for small geometric earrings.' },
    ]
  },
  {
    category: "Tubular & Ropes",
    items: [
      { name: 'Slender Crochet Rope', cols: 6, rows: 100, desc: '6-around continuous spiral rope.' },
      { name: 'Medium Bangle', cols: 12, rows: 150, desc: 'Thicker tubular bangle circumference.' },
    ]
  }
];

export const ProjectCreator: React.FC<ProjectCreatorProps> = ({ onCreate }) => {
  const [name, setName] = useState('My Masterpiece');
  const [style, setStyle] = useState<BeadingStyle>('Peyote Stitch (Flat)');
  const [material, setMaterial] = useState<BeadMaterial>('Miyuki Delica 11/0');
  const [cols, setCols] = useState(30);
  const [rows, setRows] = useState(20);
  const [bgColor, setBgColor] = useState('rgba(255,255,255,0.05)');
  const [seedPattern, setSeedPattern] = useState<'blank' | 'checkers' | 'stripes' | 'center-diamond'>('blank');
  const [openPresetCategory, setOpenPresetCategory] = useState<string | null>('Bracelets & Cuffs');

  const beadingStyles: BeadingStyle[] = [
    'Peyote Stitch (Flat)',
    'Brick Stitch',
    'Square Stitch',
    'Herringbone',
    'Crochet Tube (6-around)',
    'Tubular Crochet (Cobra Stitch)',
    'Loom Weaving'
  ];

  const beadMaterials: BeadMaterial[] = [
    'Miyuki Delica 15/0',
    'Miyuki Delica 11/0',
    'Miyuki Delica 10/0',
    'Miyuki Delica 8/0',
    'Miyuki Round Seed 15/0',
    'Miyuki Round Seed 11/0',
    'Miyuki Round Seed 8/0',
    'Miyuki Round Seed 6/0',
    'Toho Treasures 11/0',
    'Toho Aiko 11/0',
    'Toho Round Seed 15/0',
    'Toho Round Seed 11/0',
    'Preciosa Ornela 11/0',
    'Miyuki Tila 5x5mm',
    'Miyuki Bugle 3mm',
    'Charlotte Cut 13/0'
  ];

  // Auto-set optimal columns & rows when selecting material if not custom edited
  const handleMaterialChange = (newMat: BeadMaterial) => {
    setMaterial(newMat);
    const spec = BEAD_SPECS[newMat];
    if (spec) {
      setCols(spec.defaultCols);
      setRows(spec.defaultRows);
    }
  };

  const loadPreset = (presetCols: number, presetRows: number) => {
    setCols(presetCols);
    setRows(presetRows);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      name,
      style,
      material,
      cols,
      rows,
      bgColor,
      seedWithPattern: seedPattern,
      isCrochet: style.includes('Crochet') || style.includes('Tube')
    });
  };

  const totalBeadsCount = cols * rows;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-white select-none">
      
      {/* Title block */}
      <div className="flex items-center gap-2.5">
        <FolderPlus className="text-teal-400" size={20} />
        <div>
          <h2 className="text-lg font-bold tracking-tight">Project Creation</h2>
          <p className="text-xs text-slate-400">Establish your physical stitch characteristics and thread count constraints below</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Essential Configuration Inputs (7 columns) */}
        <div className="lg:col-span-7 bg-[#161439]/40 border border-white/10 p-5 rounded-2xl space-y-5">
          
          {/* Project Name */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Project Narrative Title</label>
            <input 
              type="text" 
              required
              value={name} 
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#052326]lack/40 border border-white/10 focus:border-teal-500/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-all"
              placeholder="e.g. Wixárika Sun Pendant, Sacred Spiral Bangle..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Stitching Method style */}
            <div className="space-y-1.5">
              <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Weaving Stitch Style</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as BeadingStyle)}
                className="w-full bg-[#052326]lack/40 hover:bg-white/5 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none cursor-pointer"
              >
                {beadingStyles.map(st => (
                  <option key={st} value={st} className="bg-[#031d20]">{st}</option>
                ))}
              </select>
            </div>

            {/* Cylinder Bead Material selection */}
            <div className="space-y-1.5">
              <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Bead Material Standard</label>
              <select
                value={material}
                onChange={(e) => handleMaterialChange(e.target.value as BeadMaterial)}
                className="w-full bg-[#052326]lack/40 hover:bg-white/5 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none cursor-pointer"
              >
                {beadMaterials.map(mat => (
                  <option key={mat} value={mat} className="bg-[#031d20]">{mat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Grid Dimension sliders */}
          <div className="p-4 bg-[#052326]lack/20 rounded-xl border border-white/5 space-y-4">
            <div className="text-[11px] font-extrabold text-slate-400 tracking-wider uppercase mb-1">Canvas Resolution Limits</div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-350">
                  <span>Columns (Weft Width)</span>
                  <span className="font-mono text-teal-300 font-bold">{cols} beads</span>
                </div>
                <input 
                  type="range" 
                  min={style.includes('Crochet') || style.includes('Tube') ? "4" : "5"}
                  max="200"
                  value={cols} 
                  onChange={(e) => setCols(parseInt(e.target.value))}
                  className="w-full h-1 bg-[#052326]lack/40 rounded accent-teal-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-350">
                  <span>Rows (Warp Length)</span>
                  <span className="font-mono text-teal-300 font-bold">{rows} beads</span>
                </div>
                <input 
                  type="range" 
                  min="5" 
                  max="400"
                  value={rows} 
                  onChange={(e) => setRows(parseInt(e.target.value))}
                  className="w-full h-1 bg-[#052326]lack/40 rounded accent-teal-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Core Seed Fill pattern choices */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase font-extrabold text-teal-300 tracking-wider block">Initial Canvas Setup</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'blank', label: 'Blank Void' },
                { id: 'checkers', label: 'Checkerboard' },
                { id: 'stripes', label: 'Zebra Stripes' },
                { id: 'center-diamond', label: 'Diamond Motif' },
              ].map(pat => (
                <button
                  type="button"
                  key={pat.id}
                  onClick={() => setSeedPattern(pat.id as any)}
                  className={`py-2 px-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    seedPattern === pat.id
                      ? 'bg-teal-600/20 text-teal-200 border-teal-500/35 font-extrabold'
                      : 'bg-[#052326]lack/20 border-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {pat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Submit bar */}
          <div className="pt-4 border-t border-white/5">
            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-[#031d20] text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-[0_4px_15px_rgba(20, 184, 166, 0.3)] hover:shadow-[0_4px_25px_rgba(20, 184, 166, 0.45)] flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <Sparkles size={14} className="animate-pulse" />
              <span>Instantiate Project in Craft-Studio</span>
            </button>
          </div>

        </div>

        {/* Right Column: Interactive Blueprints Spec (5 columns) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Canvas presets */}
          <div className="bg-[#0b1c1e]/65 border border-white/10 p-5 rounded-2xl space-y-4">
            <div className="flex items-center gap-1.5">
              <Grid className="text-teal-400" size={16} />
              <h3 className="font-bold text-sm text-white">Quick Canvas Presets</h3>
            </div>
            
            <div className="space-y-3">
              {PRESET_CATEGORIES.map(category => (
                <div key={category.category} className="border border-white/5 rounded-xl overflow-hidden bg-[#052326]lack/20">
                  <button 
                    type="button"
                    onClick={() => setOpenPresetCategory(openPresetCategory === category.category ? null : category.category)}
                    className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors text-left"
                  >
                    <span className="text-sm font-bold text-slate-200">{category.category}</span>
                    {openPresetCategory === category.category ? <ChevronUp size={16} className="text-teal-400" /> : <ChevronDown size={16} className="text-slate-500" />}
                  </button>
                  
                  {openPresetCategory === category.category && (
                    <div className="p-2 space-y-2 bg-[#052326]lack/40">
                      {category.items.map(pres => (
                        <div 
                          key={pres.name}
                          onClick={() => loadPreset(pres.cols, pres.rows)}
                          className="bg-[#052326]lack/25 hover:bg-teal-950/30 border border-white/5 hover:border-teal-500/30 p-3 rounded-lg cursor-pointer transition-all flex items-center justify-between gap-3 text-left"
                        >
                          <div className="space-y-1">
                            <strong className="text-xs text-white block font-bold group-hover:text-teal-300">{pres.name}</strong>
                            <span className="text-[10px] text-slate-400 block font-normal leading-relaxed">{pres.desc}</span>
                          </div>
                          <span className="font-mono text-[10px] bg-teal-500/15 py-1 px-2 rounded border border-teal-500/20 text-teal-300 font-bold shrink-0">
                            {pres.cols} x {pres.rows}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Physical specs readout HUD */}
          <div className="bg-gradient-to-tr from-[#13112d]/75 to-[#1a1744]/75 border border-white/10 p-5 rounded-2xl space-y-3.5">
            <div className="text-[10px] font-extrabold text-[#93c5fd] tracking-widest uppercase">Physical Blueprint Summary</div>
            
            <div className="space-y-2 text-xs font-mono text-slate-350">
              <div className="flex justify-between py-1 border-b border-white/[0.03]">
                <span>Total Seed Beads:</span>
                <span className="text-white font-bold">{totalBeadsCount.toLocaleString()} Beads</span>
              </div>
              <div className="flex justify-between py-1 border-b border-white/[0.03]">
                <span>Peyote Alignment Rows:</span>
                <span className="text-white font-bold">{rows} Rows</span>
              </div>
              <div className="flex justify-between py-1 border-b border-white/[0.03]">
                <span>Average Stitch Width:</span>
                <span className="text-white font-bold">{(cols * (BEAD_SPECS[material]?.size || 1.6)).toFixed(1)} mm</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Total Grid Cells:</span>
                <span className="text-white font-bold">{(cols * rows).toLocaleString()} coordinates</span>
              </div>
            </div>

            <div className="text-[10px] text-slate-450 italic leading-relaxed pt-2 border-t border-white/5">
              Note: This workspace models cylindrical weft-lay tolerances. Live thread lengths are calculated and ready for export on project completion.
            </div>
          </div>

        </div>

      </div>

    </form>
  );
};
