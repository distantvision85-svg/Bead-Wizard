import { saveOrShareFile, isNativeAndroid } from '../utils/nativeBridge';
import { exportPatternToPdf } from '../utils/pdfExporter';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BEAD_SPECS } from '../types';
import { CatalogBead, loadBeadCatalog, matchHexToCatalogBead } from '../data/beadCatalog';
import { exportPatternToSvg, generateCraftWordChart } from '../utils/wrappingEngine';
import { splitColumnsIntoPanels } from '../utils/patternTools';
import { getAllStash, StashEntry } from '../utils/offlineDb';
import { Download, FileJson, Image as ImageIcon, Printer, SlidersHorizontal, X } from 'lucide-react';

export const PatternPrintView: React.FC<{ state: AppState; onClose: () => void }> = ({ state, onClose }) => {
  const [catalog, setCatalog] = useState<CatalogBead[]>([]);
  const [stash, setStash] = useState<Record<string, StashEntry>>({});
  const doneBtnRef = useRef<HTMLButtonElement | null>(null);

  // Sellable PDF Layout Customizer state
  const [showBuilder, setShowBuilder] = useState(true);
  const [paperSize, setPaperSize] = useState<'letter' | 'a4'>('letter');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [svgBg, setSvgBg] = useState<'light' | 'dark' | 'transparent'>('light');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [includeChart, setIncludeChart] = useState(true);
  const [showCrosshairs, setShowCrosshairs] = useState(true);
  const [showSymbolsOnChart, setShowSymbolsOnChart] = useState(true);
  const [includeBom, setIncludeBom] = useState(state.exportIncludeSummary !== false);
  const [includeWordChart, setIncludeWordChart] = useState(true);
  const [maxPanelWidth, setMaxPanelWidth] = useState<number>(state.cols);
  const [studioFooter, setStudioFooter] = useState<string>('Designed with Bead Wizard · Personal & Commercial Pattern Sheet');

  useEffect(() => {
    doneBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    loadBeadCatalog().then(setCatalog);
    getAllStash().then(setStash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const wordChart = useMemo(
    () => generateCraftWordChart(state.gridData, state.cols, state.rows, state.style, state.material),
    [state.gridData, state.cols, state.rows, state.style, state.material]
  );

  const spec = BEAD_SPECS[state.material] || BEAD_SPECS['Miyuki Delica 11/0'];
  const totalBeads = wordChart.legend.reduce((acc, item) => acc + item.count, 0);

  const panels = useMemo(
    () => splitColumnsIntoPanels(state.cols, maxPanelWidth),
    [state.cols, maxPanelWidth]
  );

  const panelSvgs = useMemo(() => {
    return panels.map((panel) => {
      const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material, {
        background: svgBg,
        showCenterCrosshairs: showCrosshairs,
        showSymbols: showSymbolsOnChart,
        rowOffsets: state.rowOffsets,
        colStart: panel.colStart,
        colEnd: panel.colEnd,
      });
      return {
        ...panel,
        svg,
        dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      };
    });
  }, [panels, state.gridData, state.cols, state.rows, state.style, state.material, svgBg, showCrosshairs, showSymbolsOnChart, state.rowOffsets]);

  const legendWithSkus = useMemo(() => {
    return wordChart.legend.map((entry) => {
      const match = catalog.length
        ? matchHexToCatalogBead(entry.color, catalog, { material: state.material, excludeDiscontinued: true })
        : null;
      const ownedGrams = match && stash[match.bead.id] ? stash[match.bead.id].grams : 0;
      const shortfall = Math.max(0, parseFloat((entry.gramsWithSpare - ownedGrams).toFixed(2)));
      return {
        ...entry,
        skuCode: match ? `${match.bead.code} (${match.bead.name})` : entry.color.toUpperCase(),
        deltaE: match ? match.deltaE.toFixed(1) : null,
        ownedGrams,
        shortfall,
      };
    });
  }, [wordChart.legend, catalog, state.material, stash]);

  const handleDownloadSvg = (panelIdx?: number) => {
    setExportError(null);
    const target = panelIdx !== undefined ? panelSvgs[panelIdx] : null;
    const svg = target
      ? target.svg
      : exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material, {
          background: svgBg,
          showCenterCrosshairs: showCrosshairs,
          showSymbols: showSymbolsOnChart,
          rowOffsets: state.rowOffsets,
        });
    const suffix = target ? `-panel-${target.panelIndex}-of-${target.totalPanels}` : '';
    void saveOrShareFile({
      filename: `bead-wizard-${state.cols}x${state.rows}${suffix}.svg`,
      content: svg,
      mimeType: 'image/svg+xml;charset=utf-8',
    }).catch((err) => {
      setExportError(err instanceof Error ? err.message : 'Could not export SVG.');
    });
  };

  const handleDownloadPng = () => {
    setExportError(null);
    const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material, {
      background: svgBg,
      showCenterCrosshairs: showCrosshairs,
      showSymbols: showSymbolsOnChart,
      rowOffsets: state.rowOffsets,
    });
    const scale = state.exportDpi === '150' ? 2 : 3;
    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(400, (img.naturalWidth || img.width) * scale);
      canvas.height = Math.max(300, (img.naturalHeight || img.height) * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (svgBg !== 'transparent') {
          ctx.fillStyle = svgBg === 'dark' ? '#0f172a' : '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const base64 = pngUrl.replace(/^data:image\/png;base64,/, '');
        void saveOrShareFile({
          filename: `bead-wizard-${state.cols}x${state.rows}-${state.exportDpi || '300'}dpi.png`,
          content: base64,
          mimeType: 'image/png',
          isBase64: true,
        }).catch((err) => {
          setExportError(err instanceof Error ? err.message : 'Could not export PNG.');
        });
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setExportError('Could not render chart image for PNG export.');
    };
    img.src = url;
  };

  const handleExportJson = () => {
    setExportError(null);
    const payload = {
      schema: 'bead-wizard-project-v1.5',
      exportedAt: new Date().toISOString(),
      style: state.style,
      material: state.material,
      cols: state.cols,
      rows: state.rows,
      rowOffsets: state.rowOffsets,
      targetFormLabel: state.targetFormLabel,
      closureInstructions: state.closureInstructions,
      legend: legendWithSkus,
      wordChart: wordChart.lines,
      gridData: state.gridData,
    };
    void saveOrShareFile({
      filename: `bead-wizard-${state.cols}x${state.rows}.beadwizard.json`,
      content: JSON.stringify(payload, null, 2),
      mimeType: 'application/json',
    }).catch((err) => {
      setExportError(err instanceof Error ? err.message : 'Could not export project JSON.');
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pattern Export and Print Sheet"
      className="print-sheet-overlay fixed inset-0 z-[1000] bg-white overflow-auto text-black px-4 pb-6 pt-4 sm:p-8 safe-top font-sans"
    >
      <style>{`@media print { @page { size: ${paperSize === 'a4' ? 'A4' : 'letter'}; margin: 12mm; } }`}</style>
      <div className="max-w-[880px] mx-auto print:w-full print:max-w-none">
        {/* Print & Export Toolbar */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4 border-b pb-4 print:hidden">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">Pattern Export &amp; PDF Builder</h2>
            <button
              type="button"
              onClick={() => setShowBuilder((v) => !v)}
              className="px-2.5 py-1 rounded-md border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal size={12} />
              <span>{showBuilder ? 'Hide Layout Options' : 'Layout Options'}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleDownloadSvg()}
              className={`px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${state.exportFormat === 'svg' ? 'ring-2 ring-offset-2 ring-emerald-500' : ''}`}
            >
              <Download size={14} /> Vector SVG
            </button>
            <button
              onClick={handleDownloadPng}
              className={`px-3 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${state.exportFormat === 'png' ? 'ring-2 ring-offset-2 ring-teal-500' : ''}`}
            >
              <ImageIcon size={14} /> PNG ({state.exportDpi || '300'} DPI)
            </button>
            <button
              onClick={handleExportJson}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <FileJson size={14} /> Project JSON
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={async () => {
                setExportError(null);
                setExportingPdf(true);
                try {
                  await exportPatternToPdf({
                    state,
                    paperSize,
                    includeHeader,
                    includeChart,
                    includeBom,
                    includeWordChart,
                    showSymbols: showSymbolsOnChart,
                    showCrosshairs,
                    legend: legendWithSkus.map((r) => ({
                      symbol: r.symbol,
                      hex: r.color,
                      count: r.count,
                      gramsWithSpare: r.gramsWithSpare,
                      skuCode: r.skuCode,
                    })),
                    wordChart,
                  });
                } catch (err) {
                  setExportError(err instanceof Error ? err.message : 'Could not generate PDF.');
                } finally {
                  setExportingPdf(false);
                }
              }}
              className={`px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${(state.exportFormat || 'pdf') === 'pdf' ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
            >
              <Download size={14} /> {exportingPdf ? 'Generating PDF…' : 'Save PDF'}
            </button>
            {!isNativeAndroid() && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <Printer size={14} /> Print
              </button>
            )}
            <button
              ref={doneBtnRef}
              type="button"
              onClick={onClose}
              className="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-black rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1"
            >
              <X size={14} /> Done
            </button>
          </div>
        </div>

        {exportError && (
          <div className="print:hidden mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
              aria-label="Dismiss export error"
            >
              ×
            </button>
          </div>
        )}

        {/* Modular Sellable PDF Layout Customizer */}
        {showBuilder && (
          <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-3 print:hidden">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={includeHeader} onChange={(e) => setIncludeHeader(e.target.checked)} />
                Header
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={includeChart} onChange={(e) => setIncludeChart(e.target.checked)} />
                Visual Chart
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={showCrosshairs} onChange={(e) => setShowCrosshairs(e.target.checked)} />
                Center Crosshairs
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={showSymbolsOnChart} onChange={(e) => setShowSymbolsOnChart(e.target.checked)} />
                Symbols on Beads
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={includeBom} onChange={(e) => setIncludeBom(e.target.checked)} />
                BOM &amp; Stash
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={includeWordChart} onChange={(e) => setIncludeWordChart(e.target.checked)} />
                Word Chart
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Chart Background</label>
                <select
                  value={svgBg}
                  onChange={(e) => setSvgBg(e.target.value as 'light' | 'dark' | 'transparent')}
                  className="w-full border border-slate-300 rounded px-2 py-1 bg-white text-xs"
                >
                  <option value="light">Ink-Safe White (Print Default)</option>
                  <option value="dark">Dark Studio Slate</option>
                  <option value="transparent">Transparent SVG</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Paper Size</label>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as 'letter' | 'a4')}
                  className="w-full border border-slate-300 rounded px-2 py-1 bg-white text-xs"
                >
                  <option value="letter">US Letter (8.5 × 11 in)</option>
                  <option value="a4">ISO A4 (210 × 297 mm)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Loom Panel Split ({panels.length} {panels.length === 1 ? 'Panel' : 'Panels'})
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={10}
                    max={Math.max(10, state.cols)}
                    value={Math.min(maxPanelWidth, Math.max(10, state.cols))}
                    onChange={(e) => setMaxPanelWidth(parseInt(e.target.value, 10))}
                    className="flex-1 accent-teal-600"
                  />
                  <span className="font-mono font-bold w-14 text-right">
                    {maxPanelWidth >= state.cols ? 'Full' : `${maxPanelWidth} cols`}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Studio / Copyright Footer</label>
              <input
                type="text"
                value={studioFooter}
                onChange={(e) => setStudioFooter(e.target.value)}
                className="w-full border border-slate-300 rounded px-2.5 py-1 bg-white text-xs"
                placeholder="Your studio name, website, or copyright notice..."
              />
            </div>
          </div>
        )}

        {/* Header */}
        {includeHeader && (
          <div className="text-center mb-8">
            <h1 className="text-2xl font-extrabold tracking-tight uppercase">
              {state.projectName || `Bead Wizard — ${state.targetFormLabel || state.style}`}
            </h1>
            <p className="text-xs text-gray-600 font-mono mt-1">
              Style: {state.style} | Material: {state.material} ({spec.widthMm}×{spec.heightMm} mm, ~{spec.beadsPerGram} beads/g)
            </p>
            <p className="text-xs text-gray-600 font-mono">
              Grid: {state.cols} × {state.rows} | Total Active Beads: {totalBeads.toLocaleString()}
              {panels.length > 1 ? ` | Split into ${panels.length} Loom Panels` : ''}
            </p>
          </div>
        )}

        {/* Visual Bead Grid Chart (Single or Multi-Panel Loom Split) */}
        {includeChart && (
          <div className="mb-8 space-y-5">
            {panelSvgs.map((panel, idx) => (
              <div key={panel.panelIndex} className="page-break-inside-avoid">
                <div className="flex items-center justify-between border-b border-gray-300 pb-1 mb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider">
                    {panel.totalPanels > 1
                      ? `Loom Panel ${panel.panelIndex} of ${panel.totalPanels} (Cols ${panel.colStart + 1}–${panel.colEnd})`
                      : `Visual Pattern Chart (${state.cols} × ${state.rows})`}
                  </h2>
                  {panel.totalPanels > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDownloadSvg(idx)}
                      className="text-[11px] text-emerald-700 hover:underline font-semibold print:hidden cursor-pointer"
                    >
                      Download Panel {panel.panelIndex} SVG
                    </button>
                  )}
                </div>
                <div
                  className={`border border-gray-300 rounded-lg p-3 flex justify-center ${
                    svgBg === 'dark' ? 'bg-slate-950' : 'bg-white'
                  } print:bg-white print:border-gray-400`}
                >
                  <img
                    src={panel.dataUrl}
                    alt={`${state.style} bead pattern chart panel ${panel.panelIndex}`}
                    className="max-w-full max-h-[420px] h-auto object-contain"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bill of Materials with Material-Aware CIEDE2000 SKU Match & Stash Shortfall */}
        {includeBom && (
          <div className="mb-8 page-break-inside-avoid">
            <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-wider">
              Bill of Materials ({state.material} · +10% Spare)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="border-b border-gray-300 text-gray-600">
                    <th className="py-1.5 pr-2">Sym</th>
                    <th className="py-1.5 pr-2">Swatch</th>
                    <th className="py-1.5 pr-2">Matched Catalog SKU (CIEDE2000)</th>
                    <th className="py-1.5 pr-2 text-right">Count</th>
                    <th className="py-1.5 pr-2 text-right">Grams (+10%)</th>
                    <th className="py-1.5 pr-2 text-right">Stash</th>
                    <th className="py-1.5 text-right">7.2g Tubes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {legendWithSkus.map((item) => (
                    <tr key={item.color}>
                      <td className="py-1.5 pr-2 font-black text-sm">{item.symbol}</td>
                      <td className="py-1.5 pr-2">
                        <span
                          className="inline-block w-5 h-5 rounded border border-gray-400 align-middle"
                          style={{ backgroundColor: item.color }}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        {item.skuCode}
                        {item.deltaE && <span className="text-[10px] text-gray-400 ml-1">ΔE {item.deltaE}</span>}
                      </td>
                      <td className="py-1.5 pr-2 text-right">{item.count.toLocaleString()}</td>
                      <td className="py-1.5 pr-2 text-right">{item.gramsWithSpare.toFixed(2)} g</td>
                      <td className="py-1.5 pr-2 text-right">
                        {item.shortfall <= 0 ? 'OK' : `Buy ${item.shortfall.toFixed(1)}g`}
                      </td>
                      <td className="py-1.5 text-right">{item.tubes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3D Closure / Finishing Schedule */}
        {state.closureInstructions && state.closureInstructions.length > 0 && (
          <div className="mb-8 page-break-inside-avoid bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-2">
              3D Wrapping &amp; Closure Instructions
            </h2>
            <ol className="text-xs text-gray-800 space-y-1 list-decimal list-inside">
              {state.closureInstructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Craft Word Chart / Bead-Crochet Reversed Stringing Sequence */}
        {includeWordChart && (
          <div className="mb-8">
            <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-wider">
              {wordChart.mode === 'crochet'
                ? '1D Bead-Crochet Stringing Sequence (Reversed / Repeat-Detected)'
                : wordChart.mode === 'peyote'
                ? 'Peyote Word Chart (Rows 1 & 2 Combined Foundation)'
                : 'Row-by-Row Word Chart'}
            </h2>
            <div className="space-y-1.5 font-mono text-xs leading-relaxed">
              {wordChart.lines.map((line, i) => (
                <div key={i} className="flex items-start gap-2 border-b border-gray-100 pb-1">
                  <span className="inline-block w-3.5 h-3.5 border border-gray-400 rounded-sm shrink-0 mt-0.5 print:border-black" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {studioFooter.trim() && (
          <footer className="mt-8 pt-3 border-t border-gray-300 text-center text-[11px] text-gray-500">
            {studioFooter}
          </footer>
        )}
      </div>
    </div>
  );
};
