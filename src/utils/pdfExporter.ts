import { jsPDF } from 'jspdf';
import { AppState } from '../types';
import { exportPatternToSvg, WordChartResult } from './wrappingEngine';
import { saveOrShareFile } from './nativeBridge';

export interface PdfLegendRow {
  symbol: string;
  hex: string;
  count: number;
  gramsWithSpare: number;
  skuCode?: string;
  skuName?: string;
}

export interface PdfExportOptions {
  state: AppState;
  paperSize: 'letter' | 'a4';
  includeHeader: boolean;
  includeChart: boolean;
  includeBom: boolean;
  includeWordChart: boolean;
  showSymbols: boolean;
  showCrosshairs: boolean;
  legend: PdfLegendRow[];
  wordChart: WordChartResult;
}

function renderSvgToPngDataUrl(svg: string, scale = 2): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 600;
        const naturalH = img.naturalHeight || img.height || 400;
        const w = Math.max(400, Math.min(2400, naturalW * scale));
        const h = Math.max(300, Math.min(2400, naturalH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D unavailable');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ dataUrl: canvas.toDataURL('image/png'), width: w, height: h });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG chart for PDF'));
    };
    img.src = url;
  });
}

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  if (h.length === 6 && /^[0-9a-fA-F]{6}$/.test(h)) {
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  return [120, 120, 120];
}

/**
 * Generates a real, multi-page offline PDF pattern sheet (chart + SKU Bill of Materials + Word Chart)
 * and saves/shares it natively on Android APK or downloads on Web PWA.
 */
export async function exportPatternToPdf(opts: PdfExportOptions): Promise<void> {
  const {
    state,
    paperSize,
    includeHeader,
    includeChart,
    includeBom,
    includeWordChart,
    showSymbols,
    showCrosshairs,
    legend,
    wordChart,
  } = opts;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: paperSize === 'a4' ? 'a4' : 'letter',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  if (includeHeader) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(2, 60, 64);
    const title = state.targetFormLabel || state.projectName || 'Bead Wizard Pattern';
    doc.text(title, margin, y + 5);
    y += 9;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const totalPainted = legend.reduce((acc, row) => acc + row.count, 0);
    const meta = `${state.style}  •  ${state.material}  •  ${state.cols} × ${state.rows} beads  •  ${totalPainted.toLocaleString()} painted`;
    doc.text(meta, margin, y);
    y += 5;

    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageW - margin, y);
    y += 6;
  }

  if (includeChart) {
    const svg = exportPatternToSvg(state.gridData, state.cols, state.rows, state.style, state.material, {
      background: 'light',
      showCenterCrosshairs: showCrosshairs,
      showSymbols,
      rowOffsets: state.rowOffsets,
    });
    const rendered = await renderSvgToPngDataUrl(svg, state.exportDpi === '150' ? 2 : 3);
    const maxChartH = pageH - y - margin - (includeBom ? 40 : 10);
    const ratio = rendered.width / Math.max(1, rendered.height);
    let drawW = contentW;
    let drawH = drawW / ratio;
    if (drawH > Math.max(80, maxChartH)) {
      drawH = Math.max(80, maxChartH);
      drawW = drawH * ratio;
    }
    const drawX = margin + (contentW - drawW) / 2;
    ensureSpace(drawH + 6);
    doc.addImage(rendered.dataUrl, 'PNG', drawX, y, drawW, drawH);
    y += drawH + 8;
  }

  if (includeBom && legend.length > 0) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Bead Legend & Bill of Materials (+10% Spare)', margin, y);
    y += 5;

    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Sym', margin + 1, y);
    doc.text('Color / SKU', margin + 18, y);
    doc.text('Count', margin + contentW - 36, y);
    doc.text('Est. Grams', margin + contentW - 18, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageW - margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    for (const row of legend) {
      ensureSpace(6.5);
      const [r, g, b] = hexToRgb(row.hex);
      doc.setFillColor(r, g, b);
      doc.setDrawColor(148, 163, 184);
      doc.rect(margin + 1, y - 3.2, 4, 4, 'FD');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(row.symbol, margin + 7, y);

      doc.setFont('helvetica', 'normal');
      const skuLabel = row.skuCode ? `${row.skuCode} ${row.skuName || ''}`.trim() : row.hex.toUpperCase();
      doc.text(skuLabel.slice(0, 52), margin + 18, y);
      doc.text(String(row.count), margin + contentW - 36, y);
      doc.text(`${row.gramsWithSpare.toFixed(2)} g`, margin + contentW - 18, y);
      y += 5.5;
    }
    y += 4;
  }

  if (includeWordChart && wordChart.lines.length > 0) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Word Chart (${wordChart.lines.length} Rows)`, margin, y);
    y += 5.5;

    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    for (const line of wordChart.lines) {
      const wrapped = doc.splitTextToSize(line, contentW) as string[];
      ensureSpace(wrapped.length * 4.2 + 1);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4.2 + 1;
    }
  }

  const dataUri = doc.output('datauristring');
  const base64 = dataUri.replace(/^data:application\/pdf[^,]*,/, '');
  await saveOrShareFile({
    filename: `bead-wizard-${state.cols}x${state.rows}.pdf`,
    content: base64,
    mimeType: 'application/pdf',
    isBase64: true,
  });
}
