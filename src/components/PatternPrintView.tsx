import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BEAD_SPECS } from '../types';
import { CatalogBead, loadBeadCatalog, matchHexToCatalogBead } from '../data/beadCatalog';
import { exportPatternToSvg, generateCraftWordChart } from '../utils/wrappingEngine';
import { Download, FileJson, Image as ImageIcon, Printer, X } from 'lucide-react';

export const PatternPrintView: React.FC<{ state: AppState; onClose: () => void }> = ({ state, onClose }) => {
  const [catalog, setCatalog] = useState<CatalogBead[]>([]);
  const doneBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    doneBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    loadBeadCatalog().then(setCatalog);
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
  const patternSvgDataUrl = useMemo(() => {
    const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [state.gridData, state.cols, state.rows, state.style, state.material]);

  const legendWithSkus = useMemo(() => {
    return wordChart.legend.map((entry) => {
      const match = catalog.length ? matchHexToCatalogBead(entry.color, catalog, { excludeDiscontinued: true }) : null;
      return {
        ...entry,
        skuCode: match ? `${match.bead.code} (${match.bead.name})` : entry.color.toUpperCase(),
        deltaE: match ? match.deltaE.toFixed(1) : null,
      };
    });
  }, [wordChart.legend, catalog]);

  const handleDownloadSvg = () => {
    const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bead-wizard-${state.cols}x${state.rows}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material);
    const scale = state.exportDpi === '150' ? 2 : 3;
    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(400, img.width * scale);
      canvas.height = Math.max(300, img.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `bead-wizard-${state.cols}x${state.rows}-${state.exportDpi || '300'}dpi.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const handleExportJson = () => {
    const payload = {
      schema: 'bead-wizard-project-v1',
      exportedAt: new Date().toISOString(),
      style: state.style,
      material: state.material,
      cols: state.cols,
      rows: state.rows,
      targetFormLabel: state.targetFormLabel,
      closureInstructions: state.closureInstructions,
      legend: legendWithSkus,
      wordChart: wordChart.lines,
      gridData: state.gridData,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bead-wizard-${state.cols}x${state.rows}.beadwizard.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Pattern Export and Print Sheet" className="print-sheet-overlay fixed inset-0 z-[1000] bg-white overflow-auto text-black p-6 sm:p-8 font-sans">
      <div className="max-w-[860px] mx-auto print:w-full print:max-w-none">
        {/* Print & Export Toolbar */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-8 border-b pb-4 print:hidden">
          <h2 className="text-xl font-bold">Craft Pattern Export & Print Sheet</h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDownloadSvg}
              className={`px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${state.exportFormat === "svg" ? "ring-2 ring-offset-2 ring-emerald-500" : ""}`}
            >
              <Download size={14} /> Vector SVG
            </button>
            <button
              onClick={handleDownloadPng}
              className={`px-3 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${state.exportFormat === "png" ? "ring-2 ring-offset-2 ring-teal-500" : ""}`}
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
              onClick={() => window.print()}
              className={`px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${(state.exportFormat || "pdf") === "pdf" ? "ring-2 ring-offset-2 ring-blue-500" : ""}`}
            >
              <Printer size={14} /> Print / Save PDF
            </button>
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

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-extrabold tracking-tight uppercase">
            Bead Wizard — {state.targetFormLabel || state.style}
          </h1>
          <p className="text-xs text-gray-600 font-mono mt-1">
            Style: {state.style} | Material: {state.material} ({spec.widthMm}×{spec.heightMm} mm, ~{spec.beadsPerGram} beads/g)
          </p>
          <p className="text-xs text-gray-600 font-mono">
            Grid: {state.cols} × {state.rows} | Total Active Beads: {totalBeads.toLocaleString()}
          </p>
        </div>

        {/* Visual Bead Grid Chart */}
        <div className="mb-8 page-break-inside-avoid">
          <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-wider">
            Visual Pattern Chart ({state.cols} × {state.rows})
          </h2>
          <div className="border border-gray-300 rounded-lg p-3 bg-slate-950 print:bg-white print:border-gray-400 flex justify-center">
            <img
              src={patternSvgDataUrl}
              alt={`${state.style} bead pattern chart (${state.cols} by ${state.rows})`}
              className="max-w-full max-h-[420px] h-auto object-contain"
            />
          </div>
        </div>

        {/* Bill of Materials with CIEDE2000 SKU Match & +10% Spare */}
        {state.exportIncludeSummary !== false && (
        <div className="mb-8 page-break-inside-avoid">
          <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-wider">
            Bill of Materials (Matched Catalog SKUs + 10% Spare)
          </h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-xs border-collapse font-mono">
            <thead>
              <tr className="border-b border-gray-300 text-gray-600">
                <th className="py-1.5 pr-2">Sym</th>
                <th className="py-1.5 pr-2">Swatch</th>
                <th className="py-1.5 pr-2">Closest Catalog SKU (CIEDE2000)</th>
                <th className="py-1.5 pr-2 text-right">Count</th>
                <th className="py-1.5 pr-2 text-right">Grams (+10%)</th>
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
                  <td className="py-1.5 text-right">{item.tubes}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
        )}

        {/* 3D Closure / Finishing Schedule */}
        {state.closureInstructions && state.closureInstructions.length > 0 && (
          <div className="mb-8 page-break-inside-avoid bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-2">
              3D Wrapping & Closure Instructions
            </h2>
            <ol className="text-xs text-gray-800 space-y-1 list-decimal list-inside">
              {state.closureInstructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Craft Word Chart / Bead-Crochet Reversed Stringing Sequence */}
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
      </div>
    </div>
  );
};
