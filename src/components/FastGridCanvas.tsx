import { ColorVisionMode, simulateColorVision } from '../utils/colorVision';
import React, { useEffect, useRef } from 'react';
import { getContrastTextColor, isEmptyBead } from '../utils/colorContrast';
import { normalizeSelectionRect, SelectionRect } from '../utils/patternTools';

export type CanvasBrushMode =
  | 'draw'
  | 'erase'
  | 'bucket'
  | 'replace'
  | 'pipette'
  | 'pan'
  | 'select'
  | 'line'
  | 'rect'
  | 'oval'
  | 'diamond'
  | 'triangle'
  | 'stamp';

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
  colorblindMode?: ColorVisionMode;
  colorSymbols: Map<string, string>;
  brushMode: CanvasBrushMode;
  isPanning: boolean;
  freeformMode?: boolean;
  highlightedColor?: string | null;
  showFinishBadges?: boolean;
  colorFinishBadges?: Map<string, string>;
  rowOffsets?: Record<number, number>;
  selectionRect?: SelectionRect | null;
  shapePreviewIndices?: Set<number>;
  activeColor?: string;
  onStartPaint: (index: number) => void;
  onDragPaint: (index: number) => void;
  onEndPaint?: () => void;
  onHoverCell: (cell: { r: number; c: number; color: string } | null) => void;
}

/**
 * High-DPI HTML5 <canvas> renderer for large bead grids (> 2,500 beads, up to 100×80 = 8,000 beads).
 * Supports stitch half-drop offsets, per-row fringe offsets, freeform silhouette mode,
 * Find/Highlight spotlight, finish badges, marquee selection, and live shape previews.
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
  colorblindMode = 'none',
  colorSymbols,
  brushMode,
  isPanning,
  freeformMode = false,
  highlightedColor = null,
  showFinishBadges = false,
  colorFinishBadges,
  rowOffsets,
  selectionRect = null,
  shapePreviewIndices,
  activeColor = '#14b8a6',
  onStartPaint,
  onDragPaint,
  onEndPaint,
  onHoverCell,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gap = 1;
  const pad = 12;
  const extraX = isHalfDropRow ? beadWidth * 0.5 : 0;
  const extraY = isHalfDropCol ? beadHeight * 0.5 : 0;
  const cssWidth = Math.ceil(pad * 2 + cols * (beadWidth + gap) + extraX + beadWidth);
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
    const normSel = selectionRect ? normalizeSelectionRect(selectionRect) : null;

    for (let r = 0; r < rows; r++) {
      const rowDimmed = activeRowTracker !== null && activeRowTracker !== r;
      const customShift = (rowOffsets?.[r] ?? 0) * (beadWidth + gap);

      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const isPreview = shapePreviewIndices?.has(idx) ?? false;
        const color = isPreview ? activeColor : gridData[idx];
        const isEmpty = !isPreview && isEmptyBead(color);

        if (freeformMode && isEmpty) continue;

        const offsetX = (isHalfDropRow && r % 2 === 1 ? beadWidth * 0.5 : 0) + customShift;
        const offsetY = isHalfDropCol && c % 2 === 1 ? beadHeight * 0.5 : 0;
        const x = pad + c * (beadWidth + gap) + offsetX;
        const y = pad + r * (beadHeight + gap) + offsetY;

        let alpha = rowDimmed ? 0.2 : 1.0;
        if (highlightedColor && !isEmpty && color !== highlightedColor) {
          alpha = Math.min(alpha, 0.16);
        }
        if (isPreview) alpha = 0.78;
        ctx.globalAlpha = alpha;

        const displayColor = isEmpty ? emptyFill : simulateColorVision(color, colorblindMode);
        ctx.fillStyle = displayColor;
        ctx.beginPath();
        if (isRound) {
          ctx.ellipse(x + beadWidth / 2, y + beadHeight / 2, beadWidth / 2, beadHeight / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(x, y, beadWidth, beadHeight, radius);
        }
        ctx.fill();

        if (highlightedColor && !isEmpty && color === highlightedColor) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (showBeadBorders && !isEmpty) {
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        if (!isEmpty && beadWidth >= 13) {
          const sym = colorblindEnabled
            ? colorSymbols.get(color) || ''
            : showFinishBadges
            ? colorFinishBadges?.get(color) || ''
            : '';
          if (sym) {
            ctx.fillStyle = getContrastTextColor(displayColor);
            ctx.font = `bold ${Math.max(7, Math.min(11, Math.floor(beadWidth * 0.45)))}px monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sym, x + beadWidth / 2, y + beadHeight / 2);
          }
        }
      }
    }

    // Draw marquee selection box overlay
    if (normSel) {
      ctx.globalAlpha = 1.0;
      const sx = pad + normSel.minC * (beadWidth + gap) - 1;
      const sy = pad + normSel.minR * (beadHeight + gap) - 1;
      const sw = (normSel.maxC - normSel.minC + 1) * (beadWidth + gap) + 2;
      const sh = (normSel.maxR - normSel.minR + 1) * (beadHeight + gap) + 2;
      ctx.fillStyle = 'rgba(20, 184, 166, 0.14)';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(sx, sy, sw, sh);
      ctx.setLineDash([]);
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
    colorblindMode,
  colorblindMode = 'none',
    colorSymbols,
    freeformMode,
    highlightedColor,
    showFinishBadges,
    colorFinishBadges,
    rowOffsets,
    selectionRect,
    shapePreviewIndices,
    activeColor,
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

    const customShift = (rowOffsets?.[roughRow] ?? 0) * (beadWidth + gap);
    const adjX = x - (isHalfDropRow && roughRow % 2 === 1 ? beadWidth * 0.5 : 0) - customShift;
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
        onHoverCell({ r: r + 1, c: c + 1, color: isEmptyBead(color) ? 'Empty' : color });
        if (brushMode !== 'pan') onDragPaint(idx);
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        onEndPaint?.();
      }}
      onPointerCancel={() => {
        onHoverCell(null);
        onEndPaint?.();
      }}
      onPointerLeave={() => onHoverCell(null)}
    />
  );
};
