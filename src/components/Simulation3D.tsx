import { EMPTY_BEAD_COLOR } from '../utils/colorContrast';
import { simulateColorVision } from '../utils/colorVision';
import React, { useRef, useState, useEffect } from 'react';
import { AppState, BeadMaterial, SimulationGeometryMode } from '../types';
import { hexToRgbTuple } from '../data/beadCatalog';
import { 
  Rotate3d, 
  RotateCw, 
  HelpCircle, 
  Play, 
  Pause, 
  Tv, 
  Eye, 
  Layers, 
  Info,
  Sparkles,
  Settings,
  X
} from 'lucide-react';

interface Simulation3DProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
  color: string;
  nx: number; // Normal X
  ny: number; // Normal Y
  nz: number; // Normal Z
  material: string;
  row: number;
  col: number;
}

export const Simulation3D: React.FC<Simulation3DProps> = ({ state, setState }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // 3D Rotations
  const angleX = useRef<number>(-0.45); // slight tilt forward
  const angleY = useRef<number>(0.35);  // initial angle
  const [isOrbiting, setIsOrbiting] = useState<boolean>(true);
  const [geometry, setGeometry] = useState<SimulationGeometryMode>(
    state.simulationGeometry ||
      (state.style.includes('Crochet') ? 'Crochet Rope (Helical)' : state.style.includes('Tube') ? 'Cylinder' : 'Flat Roll')
  );
  const [beadGloss, setBeadGloss] = useState<'high' | 'matte' | 'satin'>('high');
  const cameraDistance = 450;
  const [scaleFactor, setScaleFactor] = useState<number>(1.2);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const scheduleRenderRef = useRef<() => void>(() => {});

  const handleSelectGeometry = (mode: SimulationGeometryMode) => {
    setGeometry(mode);
    setState(s => ({ ...s, simulationGeometry: mode }));
  };

  // Sync geometry mode when ProjectCreator or wrapping pipeline sets simulationGeometry
  useEffect(() => {
    if (state.simulationGeometry) {
      setGeometry(state.simulationGeometry);
    }
  }, [state.simulationGeometry]);
  
  // Mouse / Touch interaction drag & pinch-zoom tracking
  const isDragging = useRef<boolean>(false);
  const previousCoords = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);

  // Handle Drag / Pinch Start
  const handleDragStart = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e && e.touches.length === 2) {
      isDragging.current = false;
      setIsOrbiting(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), scale: scaleFactor };
      return;
    }
    pinchStartRef.current = null;
    const point = 'touches' in e ? e.touches[0] : e;
    if (!point) return;
    isDragging.current = true;
    setIsOrbiting(false); // Stop auto-orbit when user interacts!

    previousCoords.current = { x: point.clientX, y: point.clientY };
    scheduleRenderRef.current();
  };

  // Handle Drag / Pinch Move
  const handleDragMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e && e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const curDist = Math.hypot(dx, dy);
      if (pinchStartRef.current.dist > 0) {
        const ratio = curDist / pinchStartRef.current.dist;
        const nextScale = Math.max(0.4, Math.min(2.5, parseFloat((pinchStartRef.current.scale * ratio).toFixed(2))));
        setScaleFactor(nextScale);
      }
      return;
    }
    if (!isDragging.current) return;
    const point = 'touches' in e ? e.touches[0] : e;
    if (!point) return;

    const clientX = point.clientX;
    const clientY = point.clientY;
    
    const deltaX = clientX - previousCoords.current.x;
    const deltaY = clientY - previousCoords.current.y;
    
    // Smoothly increment rotation angles
    angleY.current += deltaX * 0.007;
    angleX.current = Math.max(-1.4, Math.min(1.4, angleX.current - deltaY * 0.007)); // lock vertical axes inversion
    
    previousCoords.current = { x: clientX, y: clientY };
    scheduleRenderRef.current();
  };

  // Handle Drag / Pinch End
  const handleDragEnd = () => {
    isDragging.current = false;
    pinchStartRef.current = null;
  };

  // 3D Rendering Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number | null = null;
    let disposed = false;

    const render = () => {
      animationFrameId = null;
      if (disposed) return;
      // 1. Setup high-DPI resolution rendering (integer-rounded to avoid fractional-DPR reallocations)
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const screenW = rect.width;
      const screenH = rect.height;
      const cx = screenW / 2;
      const cy = screenH / 2;

      // Clear with dark ambient gradient background for a gorgeous "dark showroom" presentation
      ctx.clearRect(0, 0, screenW, screenH);
      const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(cx, cy) * 1.5);
      bgGrad.addColorStop(0, '#1e1e2e');
      bgGrad.addColorStop(0.5, '#11111b');
      bgGrad.addColorStop(1, '#0b0b0f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, screenW, screenH);

      // Draw standard helper guidelines / text on context
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillText(`GEOMETRY: ${geometry.toUpperCase()}`, 15, screenH - 18);
      ctx.fillText(`MATERIAL: ${state.material.toUpperCase()}`, 15, screenH - 32);
      ctx.fillText("DRAG TO ROTATE & EXAMINE DESIGN", screenW - 195, screenH - 18);

      // Auto-Orbit calculation
      if (isOrbiting && !isDragging.current) {
        // Slow continuous spin
        angleY.current += 0.007;
      }
      const currentAngleY = angleY.current;

      // 2. Generate and project the beads into 3D space
      const beads: Point3D[] = [];
      const cols = state.cols;
      const rows = state.rows;
      const spacingVal = state.spacing * scaleFactor;

      // Automatically determine size dimensions for 3D fit matching
      const wrapRadius = Math.max(25, (cols * spacingVal) / (2 * Math.PI));

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const index = r * cols + c;
          let rawColor = state.gridData[index];
          
          // Fallback of background grid (skip empty cells in Freeform Mode)
          const isEmpty = !rawColor || rawColor === EMPTY_BEAD_COLOR;
          if (isEmpty) {
            if (state.freeformMode) continue;
            rawColor = 'rgba(255,255,255,0.07)';
          } else {
            rawColor = simulateColorVision(rawColor, state.colorblindMode);
          }

          let x = 0;
          let y = 0;
          let z = 0;
          let nx = 0;
          let ny = 0;
          let nz = 1;

          // Align offsets for stitching offsets across all stitch variants
          const styleLower = state.style.toLowerCase();
          const isPeyote = styleLower.includes('peyote') || styleLower.includes('cellini') || styleLower.includes('bezel');
          const isCrochet = styleLower.includes('crochet') || styleLower.includes('cobra') || styleLower.includes('tubular') || styleLower.includes('tube');
          const isBrick = styleLower.includes('brick');

          let offsetShift = 0;
          if ((isPeyote || isCrochet) && r % 2 === 1) {
            offsetShift = spacingVal * 0.45;
          } else if (isBrick && c % 2 === 1) {
            offsetShift = spacingVal * 0.45;
          }

          if (geometry === 'Cylinder') {
            // Mapping onto a complete 3D Cylinder tube
            const baseTheta = (c / cols) * Math.PI * 2;
            let theta = baseTheta;
            y = (r - rows / 2) * spacingVal;
            if (isPeyote) {
              // Consistent col-half-drop stagger matching Stadium & Ring
              if (c % 2 === 1) y += spacingVal * 0.5;
            } else if (isCrochet || isBrick) {
              // Row-shifted stagger around circumference
              const rowShift = r % 2 === 1 ? spacingVal * 0.5 : 0;
              theta = baseTheta + (rowShift / (wrapRadius * 2 * Math.PI)) * Math.PI * 2;
            }
            x = wrapRadius * Math.sin(theta);
            z = wrapRadius * Math.cos(theta);

            // Normals project outward from cylinder axis
            nx = Math.sin(theta);
            ny = 0;
            nz = Math.cos(theta);

          } else if (geometry === 'Stadium (Lighter)') {
            // Parametric stadium (oval) cross-section for BIC J6 / J5 lighter cases
            const flatRatio = 0.24; // straight front/back walls vs semicircular sides
            const u = (c / cols); // 0..1 around perimeter
            const straightSeg = flatRatio;
            const arcSeg = (1 - 2 * straightSeg) / 2;
            const halfW = wrapRadius * 1.18;
            const rEnd = wrapRadius * 0.66;
            const halfStraight = Math.max(4, halfW - rEnd);

            if (u < straightSeg) {
              const t = u / straightSeg;
              x = -halfStraight + t * 2 * halfStraight;
              z = rEnd;
              nx = 0; nz = 1;
            } else if (u < straightSeg + arcSeg) {
              const a = ((u - straightSeg) / arcSeg) * Math.PI;
              x = halfStraight + rEnd * Math.sin(a);
              z = rEnd * Math.cos(a);
              nx = Math.sin(a); nz = Math.cos(a);
            } else if (u < 2 * straightSeg + arcSeg) {
              const t = (u - straightSeg - arcSeg) / straightSeg;
              x = halfStraight - t * 2 * halfStraight;
              z = -rEnd;
              nx = 0; nz = -1;
            } else {
              const a = Math.PI + ((u - 2 * straightSeg - arcSeg) / arcSeg) * Math.PI;
              x = -halfStraight + rEnd * Math.sin(a);
              z = rEnd * Math.cos(a);
              nx = Math.sin(a); nz = Math.cos(a);
            }
            y = (r - rows / 2) * spacingVal + (isPeyote && c % 2 === 1 ? spacingVal * 0.5 : 0);
            ny = 0;

          } else if (geometry === 'Ring / Band') {
            // Circular ring / choker band lying horizontally
            const bandRadius = Math.max(36, (cols * spacingVal) / (2 * Math.PI));
            const theta = (c / cols) * Math.PI * 2;
            x = bandRadius * Math.sin(theta);
            z = bandRadius * Math.cos(theta);
            y = (r - rows / 2) * spacingVal + (isPeyote && c % 2 === 1 ? spacingVal * 0.5 : 0);
            nx = Math.sin(theta);
            ny = 0;
            nz = Math.cos(theta);

          } else if (geometry === 'Crochet Rope (Helical)') {
            // Continuous 0.5-bead cumulative helical shift per round (JBead-style bead crochet)
            const helixCol = c + r * 0.5;
            const theta = (helixCol / cols) * Math.PI * 2;
            const ropeR = Math.max(18, (cols * spacingVal) / (2 * Math.PI));
            x = ropeR * Math.sin(theta);
            z = ropeR * Math.cos(theta);
            y = (r - rows / 2) * spacingVal * 0.88 + (c / cols) * spacingVal * 0.88;
            nx = Math.sin(theta);
            ny = 0;
            nz = Math.cos(theta);

          } else if (geometry === 'Flat Roll') {
            // Curved scrolling paper display
            const maxTheta = Math.PI * 1.1; // gentle curl
            const theta = ((c - cols / 2) / cols) * maxTheta;
            x = wrapRadius * 1.3 * Math.sin(theta);
            z = wrapRadius * 1.3 * (Math.cos(theta) - 1);
            y = (r - rows / 2) * spacingVal;
            
            if (isPeyote || isCrochet) {
              x += offsetShift * Math.cos(theta);
            } else if (isBrick) {
              y += offsetShift;
            }

            nx = Math.sin(theta);
            ny = 0;
            nz = Math.cos(theta);

          } else {
            // Floating presentation board
            x = (c - cols / 2) * spacingVal;
            y = (r - rows / 2) * spacingVal;
            z = -5; // subtle offset

            if (isPeyote || isCrochet) {
              x += offsetShift;
            } else if (isBrick) {
              y += offsetShift;
            }

            nx = 0;
            ny = 0;
            nz = 1;
          }

          beads.push({
            x, y, z,
            color: rawColor,
            nx, ny, nz,
            material: state.material,
            row: r,
            col: c
          });
        }
      }

      // 3. Rotate beads and normals under angleX and Y
      const cosX = Math.cos(angleX.current);
      const sinX = Math.sin(angleX.current);
      const cosY = Math.cos(currentAngleY);
      const sinY = Math.sin(currentAngleY);

      const rotatedBeads = beads.map(bead => {
        // First rotate around vertical Y-axis
        let x1 = bead.x * cosY + bead.z * sinY;
        let z1 = -bead.x * sinY + bead.z * cosY;
        let y1 = bead.y;

        // Rotate normals around Y-axis
        let nx1 = bead.nx * cosY + bead.nz * sinY;
        let nz1 = -bead.nx * sinY + bead.nz * cosY;
        let ny1 = bead.ny;

        // Then rotate around horizontal X-axis
        let x2 = x1;
        let y2 = y1 * cosX - z1 * sinX;
        let z2 = y1 * sinX + z1 * cosX;

        // Rotate normals around X-axis
        let nx2 = nx1;
        let ny2 = ny1 * cosX - nz1 * sinX;
        let nz2 = ny1 * sinX + nz1 * cosX;

        return {
          ...bead,
          rotatedX: x2,
          rotatedY: y2,
          rotatedZ: z2,
          rotatedNx: nx2,
          rotatedNy: ny2,
          rotatedNz: nz2
        };
      });

      // 4. Double sort by rotated depth (Z) to render correctly back-to-front
      // Higher rotatedZ means closer to viewer, so we sort from lowest Z (back) to highest Z (front)
      rotatedBeads.sort((a, b) => a.rotatedZ - b.rotatedZ);

      // Light vector pointing from top-left-front (normalized)
      const lx = -0.4;
      const ly = -0.5;
      const lz = 0.77;

      // Determine size specifications representing bead shape
      const isCylinder = state.material.includes('Delica') || state.material.includes('Treasures') || state.material.includes('Aiko');
      const isBugle = state.material.includes('Bugle');
      const isTila = state.material.includes('Tila');

      // 5. Draw the Depth-Sorted point array
      rotatedBeads.forEach(bead => {
        // Perspective factor
        const disc = cameraDistance / (cameraDistance - bead.rotatedZ);
        if (disc <= 0) return; // behind camera view plane

        const px = cx + bead.rotatedX * disc;
        const py = cy + bead.rotatedY * disc;

        const baseBeadRadius = Math.max(2, (spacingVal * 1.55) / 2);
        const screenBeadRadius = baseBeadRadius * disc * 0.95;

        // Diffuse lighting factor
        const dot = bead.rotatedNx! * lx + bead.rotatedNy! * ly + bead.rotatedNz! * lz;
        const diffuse = Math.max(0.15, Math.min(1.0, dot));

        // Specular glint calculation
        let specPower = 0;
        if (beadGloss === 'high') {
          // Glossy highlight
          const rx = 2 * dot * bead.rotatedNx! - lx;
          const ry = 2 * dot * bead.rotatedNy! - ly;
          const rz = 2 * dot * bead.rotatedNz! - lz;
          specPower = Math.pow(Math.max(0, rz), 12);
        } else if (beadGloss === 'satin') {
          // Softer pearl sheen
          const rx = 2 * dot * bead.rotatedNx! - lx;
          const ry = 2 * dot * bead.rotatedNy! - ly;
          const rz = 2 * dot * bead.rotatedNz! - lz;
          specPower = Math.pow(Math.max(0, rz), 4) * 0.4;
        }

        // Draw individual bead
        ctx.save();
        
        // Base setup helper values
        const isBackgroundEmpty = bead.color.startsWith('rgba(255,255,255,0.0');

        if (isBackgroundEmpty) {
          // Semi-transparent phantom placeholder
          ctx.beginPath();
          ctx.arc(px, py, screenBeadRadius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.restore();
          return;
        }

        // Compute diffuse shade blends from hex or rgba
        const rgbMatch = bead.color.match(/\d+/g);
        let r_val = 140, g_val = 145, b_val = 210, a_val = 1.0;

        if (bead.color.startsWith('#')) {
          [r_val, g_val, b_val] = hexToRgbTuple(bead.color);
        } else if (rgbMatch) {
          r_val = parseInt(rgbMatch[0]) || 140;
          g_val = parseInt(rgbMatch[1]) || 145;
          b_val = parseInt(rgbMatch[2]) || 210;
          if (rgbMatch[3]) a_val = parseFloat(rgbMatch[3]) || 1.0;
        }

        const rs = Math.round(r_val * (0.3 + diffuse * 0.7));
        const gs = Math.round(g_val * (0.3 + diffuse * 0.7));
        const bs = Math.round(b_val * (0.3 + diffuse * 0.7));

        const r_shd = Math.round(rs * 0.55);
        const g_shd = Math.round(gs * 0.55);
        const b_shd = Math.round(bs * 0.55);

        const r_lit = Math.min(255, Math.round(rs + (255 - rs) * specPower));
        const g_lit = Math.min(255, Math.round(gs + (255 - gs) * specPower));
        const b_lit = Math.min(255, Math.round(bs + (255 - bs) * specPower));

        const baseShade = `rgba(${rs}, ${gs}, ${bs}, ${a_val})`;
        const highlightShade = `rgba(${r_lit}, ${g_lit}, ${b_lit}, ${a_val})`;
        const darkShadow = `rgba(${r_shd}, ${g_shd}, ${b_shd}, ${a_val})`;

        // Single-pass geometry + gradient draw (no redundant path/gradient allocations)
        if (isCylinder || isBugle || isTila) {
          ctx.translate(px, py);
          ctx.beginPath();
          if (isBugle) {
            const bW = screenBeadRadius * 0.9;
            const bH = screenBeadRadius * 2.5;
            ctx.rotate(-currentAngleY * 0.4);
            ctx.roundRect(-bW / 2, -bH / 2, bW, bH, bW / 2);
          } else if (isTila) {
            const bSize = screenBeadRadius * 2.1;
            ctx.roundRect(-bSize / 2, -bSize / 2, bSize, bSize, 2);
          } else {
            const bW = screenBeadRadius * 1.95;
            const bH = screenBeadRadius * 1.6;
            ctx.roundRect(-bW / 2, -bH / 2, bW, bH, 1.5);
          }

          const flatGrad = ctx.createRadialGradient(
            -screenBeadRadius * 0.15,
            -screenBeadRadius * 0.15,
            screenBeadRadius * 0.05,
            0, 0,
            screenBeadRadius * 1.1
          );
          flatGrad.addColorStop(0, highlightShade);
          flatGrad.addColorStop(0.3, baseShade);
          flatGrad.addColorStop(1, darkShadow);

          ctx.fillStyle = flatGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.lineWidth = 0.55;
          ctx.stroke();
        } else {
          // Standard seed sphere
          ctx.beginPath();
          ctx.arc(px, py, screenBeadRadius, 0, Math.PI * 2);
          const radGrad = ctx.createRadialGradient(
            px - screenBeadRadius * 0.35,
            py - screenBeadRadius * 0.35,
            screenBeadRadius * 0.05,
            px, py,
            screenBeadRadius
          );
          radGrad.addColorStop(0, highlightShade);
          radGrad.addColorStop(0.32, baseShade);
          radGrad.addColorStop(1, darkShadow);
          ctx.fillStyle = radGrad;
          ctx.fill();

          // Center hole proportional to already-projected screenBeadRadius (no double perspective scaling)
          const holeRadius = Math.max(0.8, screenBeadRadius * 0.32);
          ctx.beginPath();
          ctx.arc(px, py, holeRadius, 0, Math.PI * 2);
          const holeGrad = ctx.createRadialGradient(px, py, Math.min(1, holeRadius * 0.2), px, py, holeRadius);
          holeGrad.addColorStop(0, '#0a0a0f');
          holeGrad.addColorStop(1, `rgba(${Math.round(rs * 0.8)}, ${Math.round(gs * 0.8)}, ${Math.round(bs * 0.8)}, 0.95)`);
          ctx.fillStyle = holeGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }

        ctx.restore();
      });

      if (isOrbiting) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (!disposed && animationFrameId === null) {
        animationFrameId = requestAnimationFrame(render);
      }
    };
    scheduleRenderRef.current = scheduleRender;

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRender) : null;
    resizeObserver?.observe(canvas);

    render();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [state.cols, state.rows, state.gridData, state.spacing, state.material, state.style, state.colorblindMode, state.freeformMode, isOrbiting, geometry, beadGloss, scaleFactor]);

  return (
    <div className="flex-1 flex flex-col relative h-full min-w-0 bg-[#0b0b0f] rounded-xl overflow-hidden border border-white/5 select-none animate-fade-in">
      {/* Top action row containing just a clean settings button and reset/orbit shortcuts */}
      <div className="absolute top-3 left-3 right-3 shrink-0 z-30 flex items-center justify-between pointer-events-none">
        {/* Left side: minimal badge */}
        <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 pointer-events-auto">
          <Rotate3d size={13} className="text-teal-400 animate-pulse" />
          <span className="text-[10px] font-mono font-bold tracking-wider text-slate-300">
            {geometry.toUpperCase()} 3D
          </span>
        </div>

        {/* Right side: handy Sliders/Settings trigger */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
              isSettingsOpen
                ? 'bg-teal-600 text-white shadow-[0_0_15px_rgba(20, 184, 166, 0.4)] border border-teal-500'
                : 'bg-black/60 hover:bg-black/80 text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <Settings size={14} className={isSettingsOpen ? 'animate-spin' : ''} />
            <span>{isSettingsOpen ? 'CLOSE CONTROLS' : '3D SETTINGS'}</span>
          </button>
        </div>
      </div>

      {/* Slide-out / Fade-in Elegant Glassmorphic Settings Drawer */}
      {isSettingsOpen && (
        <div className="absolute top-14 right-3 z-30 flex flex-col gap-3.5 p-4 rounded-xl bg-slate-950/90 backdrop-blur-xl border border-white/10 max-w-[280px] w-full shadow-[0_20px_50px_rgba(0,0,0,0.8)] animate-fade-in-up">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <span className="text-xs uppercase font-extrabold tracking-wider text-teal-300 flex items-center gap-1.5">
              <Sparkles size={11} className="text-teal-400" />
              Viewing Studio
            </span>
            <button 
              type="button"
              aria-label="Close Viewing Studio"
              onClick={() => setIsSettingsOpen(false)}
              className="text-slate-400 hover:text-white text-[10px] font-bold p-0.5"
            >
              <X size={14} />
            </button>
          </div>

          {/* Section 1: Projection Model */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Projection Geometry</label>
            <div className="grid grid-cols-1 gap-1">
              <button 
                onClick={() => handleSelectGeometry('Cylinder')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Cylinder' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/30 text-slate-400 border border-transparent hover:text-slate-200'
                }`}
              >
                <Rotate3d size={11} className="text-teal-400" />
                <span>Cylinder Tube (Rounds)</span>
              </button>
              
              <button 
                onClick={() => handleSelectGeometry('Stadium (Lighter)')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Stadium (Lighter)' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/20 text-slate-400 border border-white/5 hover:bg-white/5 hover:text-white'
                }`}
              >
                Stadium (BIC Lighter)
              </button>

              <button 
                onClick={() => handleSelectGeometry('Ring / Band')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Ring / Band' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/20 text-slate-400 border border-white/5 hover:bg-white/5 hover:text-white'
                }`}
              >
                Ring / Choker Band
              </button>

              <button 
                onClick={() => handleSelectGeometry('Crochet Rope (Helical)')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Crochet Rope (Helical)' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/20 text-slate-400 border border-white/5 hover:bg-white/5 hover:text-white'
                }`}
              >
                Crochet Rope (Helical)
              </button>

              <button 
                onClick={() => handleSelectGeometry('Flat Roll')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Flat Roll' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/30 text-slate-400 border border-transparent hover:text-slate-200'
                }`}
              >
                <Layers size={11} className="text-teal-400" />
                <span>Flat Scrolling Sheet</span>
              </button>

              <button 
                onClick={() => handleSelectGeometry('Board')}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer text-left ${
                  geometry === 'Board' 
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35' 
                    : 'bg-black/30 text-slate-400 border border-transparent hover:text-slate-200'
                }`}
              >
                <Tv size={11} className="text-teal-400" />
                <span>Flat Artisan Board</span>
              </button>
            </div>
          </div>

          {/* Section 2: Bead Gloss Finish */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Bead Finish (Specular)</label>
            <div className="grid grid-cols-3 gap-1 bg-black/40 p-0.5 rounded-lg border border-white/5">
              {(['high', 'satin', 'matte'] as const).map(style => (
                <button
                  key={style}
                  onClick={() => setBeadGloss(style)}
                  className={`py-1 text-[10px] font-bold rounded capitalize transition-all cursor-pointer text-center ${
                    beadGloss === style 
                      ? 'bg-teal-600/40 text-teal-200 font-extrabold shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Section 3: Configuration controls (Scale & Auto-Orbit) */}
          <div className="flex flex-col gap-2 bg-black/35 p-2 px-2.5 rounded-lg border border-white/5">
            {/* Grid Scale slider */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[9px] uppercase font-bold tracking-wider text-slate-400">
                <span>Grid Zoom Scale</span>
                <span className="text-teal-300 font-mono">{scaleFactor.toFixed(1)}x</span>
              </div>
              <input 
                type="range"
                min="0.4"
                max="2.5"
                step="0.05"
                value={scaleFactor}
                onChange={(e) => setScaleFactor(parseFloat(e.target.value))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-teal-500 touch-none"
              />
            </div>

            <div className="h-px bg-white/5 my-1" />

            {/* Orbit controls & reset */}
            <div className="flex items-center justify-between gap-1.5">
              <button 
                onClick={() => setIsOrbiting(!isOrbiting)}
                className={`flex-1 py-1 px-1.5 rounded text-[10px] font-bold uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  isOrbiting 
                    ? 'bg-green-500/15 text-green-400 border border-green-500/20' 
                    : 'bg-white/5 text-slate-300 border border-white/5 hover:bg-white/10'
                }`}
                title="Toggle continuous horizontal spin rotation"
              >
                {isOrbiting ? <Pause size={10} /> : <Play size={10} />}
                <span>Auto-Spin</span>
              </button>

              <button 
                onClick={() => {
                  angleX.current = -0.45;
                  angleY.current = 0.35;
                  scheduleRenderRef.current();
                }}
                className="py-1 px-2.5 rounded bg-white/5 text-slate-300 border border-white/5 hover:bg-white/10 transition-colors hover:text-white cursor-pointer text-[10px] font-bold flex items-center justify-center gap-1"
                title="Reset presentation perspective view angles"
              >
                <RotateCw size={10} />
                <span>Reset view</span>
              </button>
            </div>
          </div>

          {/* Small descriptor helper block inside the settings drawer to avoid clutter of the canvas */}
          <div className="text-[9px] text-slate-400 leading-relaxed bg-white/[0.02] p-2 rounded border border-white/5 flex gap-1.5">
            <Info size={11} className="text-teal-400 shrink-0 mt-0.5" />
            <span>
              {geometry === 'Cylinder'
                ? 'Tube wraps columns seamlessly around a cylindrical core for tubular peyote or crochet.'
                : geometry === 'Stadium (Lighter)'
                ? 'Stadium cross-section models rounded-rectangle sleeves like BIC Maxi/Mini lighter cases.'
                : geometry === 'Ring / Band'
                ? 'Circular torus band previews how your strip wears as a ring, bracelet, or choker.'
                : geometry === 'Crochet Rope (Helical)'
                ? 'Helical bead-crochet rope offsets each round by 1 bead to match true spiral slip-stitch.'
                : geometry === 'Flat Roll'
                ? 'Scroll curves columns gently to highlight glass finish specular reflection gradients.'
                : 'Flat Artisan Board renders beads on a level plane to inspect coordinates, textures, and stitches.'
              }
            </span>
          </div>
        </div>
      )}

      {/* Primary Interaction Interactive Drag Canvas */}
      <canvas
        ref={canvasRef}
        onMouseDown={handleDragStart}
        onMouseMove={handleDragMove}
        onMouseUp={handleDragEnd}
        onMouseLeave={handleDragEnd}
        onTouchStart={handleDragStart}
        onTouchMove={handleDragMove}
        onTouchEnd={handleDragEnd}
        className="w-full h-full flex-1 touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Floating Zoom Controls (+ and -) */}
      <div className="absolute bottom-4 right-4 z-30 flex flex-col gap-2">
        <button
          onClick={() => setScaleFactor((prev) => Math.min(2.5, prev + 0.15))}
          className="w-10 h-10 rounded-full bg-black/60 hover:bg-teal-600 backdrop-blur-md border border-white/10 text-white font-bold text-xl flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-[0_4px_12px_rgba(0,0,0,0.5)] select-none"
          aria-label="Zoom in 3D view"
          title="Zoom In (+)"
        >
          +
        </button>
        <button
          onClick={() => setScaleFactor((prev) => Math.max(0.4, prev - 0.15))}
          className="w-10 h-10 rounded-full bg-black/60 hover:bg-teal-600 backdrop-blur-md border border-white/10 text-white font-bold text-xl flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-[0_4px_12px_rgba(0,0,0,0.5)] select-none"
          aria-label="Zoom out 3D view"
          title="Zoom Out (-)"
        >
          −
        </button>
      </div>
    </div>
  );
};
