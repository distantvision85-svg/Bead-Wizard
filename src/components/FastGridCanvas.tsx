import React, { useEffect, useRef } from 'react';

interface FastGridCanvasProps {
  cols: number;
  rows: number;
  gridData: string[];
  beadWidth: number;
  beadHeight: number;
  isHalfDropRow: boolean;
  isHalfDropCol: boolean;
  isRound: boolean;
  showBeadBorders: boolean;
  activeRowTracker: number | null;
  emptyFill: string;
  backgroundFill: string;
  colorblindEnabled: boolean;
  colorSymbols: Map<string, string>;
  brushMode: 'draw' | 'erase' | 'bucket' | 'replace' | 'pipette' | 'pan';
  isPanning: boolean;
  onStartPaint: (index: number) => void;
  onDragPaint: (index: number) => void;
  onHoverCell: (cell: { r: number; c: number; color: string } | null) => void;
}

function getContrastColor(hex: string): string {
  if (!hex.startsWith('#') || hex.length < 7) return '#ffffff';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0f172a' : '#ffffff';
}

/**
 * High-DPI HTML5 <canvas> renderer for large bead grids (> 2,500 beads, up to 100×80 = 8,000 beads).
 * Eliminates thousands of DOM nodes while preserving stitch half-drop offsets, row tracking, and colorblind symbols.
 */
export const FastGridCanvas: React.FC<FastGridCanvasProps> = ({
  cols,
  rows,
  gridData,
  beadWidth,
  beadHeight,
  isHalfDropRow,
  isHalfDropCol,
  isRound,
  showBeadBorders,
  activeRowTracker,
  emptyFill,
  backgroundFill,
  colorblindEnabled,
  colorSymbols,
  brushMode,
  isPanning,
  onStartPaint,
  onDragPaint,
  onHoverCell,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gap = 1;
  const pad = 12;
  const extraX = isHalfDropRow ? beadWidth * 0.5 : 0;
  const extraY = isHalfDropCol ? beadHeight * 0.5 : 0;
  const cssWidth = Math.ceil(pad * 2 + cols * (beadWidth + gap) + extraX);
  const cssHeight = Math.ceil(pad * 2 + rows * (beadHeight + gap) + extraY);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = backgroundFill;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const radius = isRound ? Math.min(beadWidth, beadHeight) / 2 : 2;

    for (let r = 0; r < rows; r++) {
      const rowDimmed = activeRowTracker !== null && activeRowTracker !== r;
      ctx.globalAlpha = rowDimmed ? 0.2 : 1.0;

      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const color = gridData[idx];
        const isEmpty = !color || color === 'rgba(255,255,255,0.05)';

        const offsetX = isHalfDropRow && r % 2 === 1 ? beadWidth * 0.5 : 0;
        const offsetY = isHalfDropCol && c % 2 === 1 ? beadHeight * 0.5 : 0;
        const x = pad + c * (beadWidth + gap) + offsetX;
        const y = pad + r * (beadHeight + gap) + offsetY;

        ctx.fillStyle = isEmpty ? emptyFill : color;
        ctx.beginPath();
        if (isRound) {
          ctx.ellipse(x + beadWidth / 2, y + beadHeight / 2, beadWidth / 2, beadHeight / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(x, y, beadWidth, beadHeight, radius);
        }
        ctx.fill();

        if (showBeadBorders && !isEmpty) {
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        if (!isEmpty && colorblindEnabled && beadWidth >= 14) {
          const sym = colorSymbols.get(color) || '';
          if (sym) {
            ctx.fillStyle = getContrastColor(color);
            ctx.font = `bold ${Math.max(7, Math.min(11, Math.floor(beadWidth * 0.45)))}px monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sym, x + beadWidth / 2, y + beadHeight / 2);
          }
        }
      }
    }
    ctx.globalAlpha = 1.0;
  }, [
    cols,
    rows,
    gridData,
    beadWidth,
    beadHeight,
    isHalfDropRow,
    isHalfDropCol,
    isRound,
    showBeadBorders,
    activeRowTracker,
    emptyFill,
    backgroundFill,
    colorblindEnabled,
    colorSymbols,
    cssWidth,
    cssHeight,
  ]);

  const hitTest = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left - pad;
    const y = clientY - rect.top - pad;
    if (x < 0 || y < 0) return null;

    const roughRow = Math.floor(y / (beadHeight + gap));
    if (roughRow < 0 || roughRow >= rows) return null;

    const adjX = isHalfDropRow && roughRow % 2 === 1 ? x - beadWidth * 0.5 : x;
    const c = Math.floor(adjX / (beadWidth + gap));
    if (c < 0 || c >= cols) return null;

    const adjY = isHalfDropCol && c % 2 === 1 ? y - beadHeight * 0.5 : y;
    const r = Math.floor(adjY / (beadHeight + gap));
    if (r < 0 || r >= rows) return null;

    return r * cols + c;
  };

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: `${cssWidth}px`,
        height: `${cssHeight}px`,
        touchAction: brushMode === 'pan' ? 'auto' : 'none',
      }}
      className={`rounded-xl shadow-2xl border border-white/5 select-none ${
        brushMode === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
      }`}
      onPointerDown={(e) => {
        if (brushMode === 'pan' || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const idx = hitTest(e.clientX, e.clientY);
        if (idx !== null) onStartPaint(idx);
      }}
      onPointerMove={(e) => {
        if (!e.isPrimary) return;
        const idx = hitTest(e.clientX, e.clientY);
        if (idx === null) {
          onHoverCell(null);
          return;
        }
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const color = gridData[idx];
        onHoverCell({ r: r + 1, c: c + 1, color: !color || color === 'rgba(255,255,255,0.05)' ? 'Empty' : color });
        if (brushMode !== 'pan') onDragPaint(idx);
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => onHoverCell(null)}
      onPointerLeave={() => onHoverCell(null)}
    />
  );
};
