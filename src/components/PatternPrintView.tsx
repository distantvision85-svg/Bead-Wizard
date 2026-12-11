import React, { useEffect } from 'react';
import { AppState, BEAD_SPECS } from '../types';

export const PatternPrintView: React.FC<{ state: AppState; onClose: () => void }> = ({ state, onClose }) => {
  useEffect(() => {
    // Small delay to ensure rendering before printing
    const timer = setTimeout(() => {
      window.print();
    }, 500);

    const handlePrint = () => {
      // Could optionally close automatically after print dialog closes, but we'll let user click 'Done'
    };
    
    window.addEventListener('afterprint', handlePrint);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', handlePrint);
    };
  }, []);

  const totalBeads = state.gridData.filter((c) => c !== 'rgba(255,255,255,0.05)').length;
  
  // Calculate bead usage legend and assign letter codes
  const colorCounts: Record<string, { count: number; letter: string }> = {};
  let letterCode = 65; // 'A'
  
  for (const c of state.gridData) {
    if (c !== 'rgba(255,255,255,0.05)') {
      if (!colorCounts[c]) {
        colorCounts[c] = { count: 0, letter: String.fromCharCode(letterCode++) };
      }
      colorCounts[c].count += 1;
    }
  }

  // Generate step-by-step instructions
  const generateInstructions = () => {
    const steps: Array<string> = [];
    const isLoom = state.style.includes('Loom');
    const isPeyote = state.style.includes('Peyote');
    const isBrick = state.style.includes('Brick');
    const isSquare = state.style.includes('Square');

    const totalRows = state.rows;
    for (let r = 0; r < totalRows; r++) {
      let isEvenRow = false;
      const rowNum = isLoom || isSquare ? r + 1 : totalRows - r; // Just an arbitrary visual order
      let stepLine = `Row ${r + 1}: `;
      const segment: Array<{ color: string; count: number }> = [];

      let rowColors = [];
      for (let c = 0; c < state.cols; c++) {
        rowColors.push(state.gridData[r * state.cols + c]);
      }

      // Reverse direction for alternating rows in Peyote/Brick (snaking path)
      const isReverseRow = (isPeyote || isBrick) && r % 2 !== 0;
      if (isReverseRow) {
        rowColors.reverse();
      }

      for (let c = 0; c < rowColors.length; c++) {
        const color = rowColors[c];
        if (segment.length > 0 && segment[segment.length - 1].color === color) {
          segment[segment.length - 1].count += 1;
        } else {
          segment.push({ color, count: 1 });
        }
      }
      
      const directionArrow = isReverseRow ? '←' : '→';
      const stepText = segment.filter(s => s.color !== 'rgba(255,255,255,0.05)').map(s => {
        // Map color to an alphabet representation for instructions
        return `${s.count}${colorCounts[s.color].letter}`;
      }).join(', ');
      
      if (stepText) {
         steps.push(`Row ${rowNum} ${directionArrow}: ` + stepText);
      }
    }
    return steps;
  };

  const instructions = generateInstructions();

  return (
    <div className="fixed inset-0 z-[1000] bg-white overflow-auto text-black p-8 font-sans">
      <div className="max-w-[800px] mx-auto print:w-full print:max-w-none">
        
        {/* Print Control Header (hidden in actual print) */}
        <div className="flex justify-between items-center mb-8 border-b pb-4 print:hidden">
          <h2 className="text-2xl font-bold">Print Preview</h2>
          <div className="flex gap-4">
             <button onClick={() => window.print()} className="px-4 py-2 bg-blue-500 text-white rounded font-bold cursor-pointer">Print PDF</button>
             <button onClick={onClose} className="px-4 py-2 bg-gray-200 text-black rounded font-bold cursor-pointer">Done</button>
          </div>
        </div>

        {/* Pattern Document Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2 uppercase">Lumina Bead Artisan Pattern</h1>
          <p className="text-sm text-gray-500 font-mono">Style: {state.style} | Material: {state.material}</p>
          <p className="text-sm text-gray-500 font-mono">Dimensions: {state.cols} x {state.rows} | Total Beads: {totalBeads}</p>
        </div>

        {/* Legend */}
        <div className="mb-10 page-break-inside-avoid">
          <h2 className="text-lg font-bold border-b border-gray-300 pb-1 mb-4 uppercase tracking-wider">Color Legend & Bead Check</h2>
          <div className="flex flex-wrap gap-6">
            {Object.entries(colorCounts).map(([color, data], i) => {
              const estGrams = (data.count / 200).toFixed(2);
              return (
                <div key={color} className="flex items-center gap-3">
                  <div className="text-lg font-black text-black">{data.letter}</div>
                  <div className="w-6 h-6 border border-gray-400 select-none flex items-center justify-center font-mono text-[10px]" style={{ backgroundColor: color }}>
                    
                  </div>
                  <div className="text-sm font-mono text-gray-700">
                    <span className="font-bold text-black">{data.count}</span> beads
                    <span className="text-xs text-gray-500 ml-2">({estGrams}g)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Visual Map rendering (SVG based on grid Data) */}
        <div className="mb-10 overflow-hidden w-full page-break-inside-avoid">
           <h2 className="text-lg font-bold border-b border-gray-300 pb-1 mb-4 uppercase tracking-wider">Visual Chart Map</h2>
           <div className="border border-gray-200 w-full overflow-hidden p-2 flex justify-center">
              <svg width="100%" height="auto" viewBox={`0 0 ${state.cols * 10} ${state.rows * 10}`}>
                 {state.gridData.map((color, i) => {
                    const c = i % state.cols;
                    const r = Math.floor(i / state.cols);
                    const isOffset = c % 2 !== 0 && state.style.includes('Peyote');
                    const offsetAmount = isOffset ? 5 : 0;

                    if (color === 'rgba(255,255,255,0.05)') return null;

                    // Add thread path for Loom/Square as horizontal lines (simplistic model for visual cues)
                    const x = c * 10;
                    const y = r * 10 + offsetAmount;
                    const isLastCol = c === state.cols - 1;
                    const isLastRow = r === state.rows - 1;

                    return (
                      <g key={i}>
                        {/* Simplistic Thread Lines Based on Stitch Style */}
                        {state.style.includes('Loom') && !isLastCol && (
                          // Horizontal weft thread
                          <line x1={x + 5} y1={y + 5} x2={x + 15} y2={y + 5} stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="2,1" />
                        )}
                        {state.style.includes('Square') && (
                          <>
                             {!isLastCol && <line x1={x + 5} y1={y + 5} x2={x + 15} y2={y + 5} stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1,1" />}
                             {!isLastRow && <line x1={x + 5} y1={y + 5} x2={x + 5} y2={y + 15} stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1,1" />}
                          </>
                        )}
                        {state.style.includes('Peyote') && !isLastCol && (
                          // Zig-zag diagonal threads connecting rows
                          <path d={`M ${x + 5} ${y + 5} L ${x + 15} ${y + (isOffset ? -5 : 5) + 5}`} fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="1,2" />
                        )}
                        {state.style.includes('Brick') && !isLastRow && (
                          <path d={`M ${x + 5} ${y + 5} L ${x + (isOffset ? -5 : 5) + 5} ${y + 15}`} fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="1,2" />
                        )}

                        <rect 
                          x={x + 0.5} 
                          y={y + 0.5} 
                          width={9} 
                          height={(state.material.includes('Delica') || state.material.includes('Treasure')) ? 7 : 9} 
                          rx={state.material.includes('Round') ? 4.5 : 1} 
                          fill={color}
                          stroke="rgba(0,0,0,0.2)"
                          strokeWidth="0.5"
                        />
                      </g>
                    )
                 })}
              </svg>
           </div>
        </div>

        {/* Step by Step Text Instructions */}
        <div className="page-break-before-always">
           <h2 className="text-lg font-bold border-b border-gray-300 pb-1 mb-4 uppercase tracking-wider">Step-by-Step Instructions & Thread Path</h2>
           <p className="text-xs text-gray-500 mb-6 italic">Each row describes the sequence of colors left-to-right to string on your thread.</p>
           
           <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm font-mono">
             {instructions.map((inst, i) => (
                <div key={i} className="border-b border-gray-100 py-1 flex">
                   <span className="font-bold w-12 text-gray-400">{(i + 1).toString().padStart(3, '0')}</span>
                   <span className="flex-1">{inst.split(': ')[1]}</span>
                </div>
             ))}
           </div>
        </div>

      </div>
    </div>
  );
};
