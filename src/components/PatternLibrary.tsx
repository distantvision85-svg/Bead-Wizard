import { EMPTY_BEAD_COLOR } from '../utils/colorContrast';
import React, { useEffect, useRef, useState } from 'react';
import { 
  FolderOpen, 
  BookOpen, 
  Cpu, 
  Sparkles, 
  Layers, 
  Search, 
  Filter, 
  Compass, 
  Check, 
  Maximize2 
} from 'lucide-react';
import { AppState, BeadingStyle, BeadMaterial } from '../types';

export interface CatalogPattern {
  id: string;
  name: string;
  category: 'Traditional' | 'Geometric' | 'Modern' | 'Sacred';
  style: BeadingStyle;
  beadMaterial: BeadMaterial;
  cols: number;
  rows: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  beadCount: number;
  featuredColors: string[];
  description: string;
  historicalContext?: string;
  // A generator that creates the actual bead color mapping for the editor!
  generateGrid: (cols: number, rows: number, palette: string[]) => string[];
}

export const FREE_PATTERN_CATALOG: CatalogPattern[] = [
  {
    id: 'plains-chevron-cuff',
    name: 'Plains Nation Chevron Bands',
    category: 'Traditional',
    style: 'Peyote Stitch (Flat)',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 32,
    rows: 24,
    difficulty: 'Beginner',
    beadCount: 768,
    featuredColors: ['#b91c1c', '#ea580c', '#eab308', '#ffffff', '#111827'],
    description: 'A traditional geometric chevron pattern based on Native American Plains beadwork. Uses staggered zigzags of deep red and ochre yellow.',
    historicalContext: 'Traditional chevrons carry physical and spiritual meanings of pathways, river waves, and mountainous journeys in traditional Plains bead crafts.',
    generateGrid: (cols, rows, palette) => {
      // Create a gorgeous repeating Chevron pattern
      const data = [];
      const colors = ['#b91c1c', '#ea580c', '#eab308', '#ffffff', '#111827'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Chevron formula: offset by row index
          const val = (c - Math.abs((r % 12) - 6) * 2 + cols) % 8;
          if (val < 2) data.push(colors[0]); // red
          else if (val < 4) data.push(colors[2]); // gold
          else if (val < 5) data.push(colors[3]); // bone white
          else if (val < 7) data.push(colors[1]); // orange
          else data.push(colors[4]); // charcoal
        }
      }
      return data;
    }
  },
  {
    id: 'anishinaabe-rose-vine',
    name: 'Anishinaabe Woodland Floral Core',
    category: 'Traditional',
    style: 'Square Stitch',
    beadMaterial: 'Miyuki Round Seed 11/0',
    cols: 30,
    rows: 24,
    difficulty: 'Intermediate',
    beadCount: 720,
    featuredColors: ['#db2777', '#f472b6', '#16a34a', '#86efac', '#ffffff', '#78350f'],
    description: 'A flowing woodland botanical spray featuring organic wild roses, forest leaves, and curly stems typical of Great Lakes bead-weaving history.',
    historicalContext: 'Anishinaabe/Ojibwe woodland style is distinct for its symmetric, organic scrollwork depicting wild medicinal plants and dynamic floral patterns.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#ffffff'); // Default bone background
      const darkBorder = '#78350f'; // brown vine
      const rose = '#db2777';
      const leafG = '#16a34a';

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          
          // Draw a central wave vine
          const centerLine = Math.sin(c / 4) * 4 + 11;
          if (Math.abs(r - centerLine) < 0.8) {
            data[idx] = darkBorder;
          }
          // Draw rose clusters at wave peaks
          else if (c % 12 === 3 && Math.abs(r - (centerLine - 3)) < 2.2) {
            data[idx] = rose;
          }
          // Draw leaves at wave valleys
          else if (c % 12 === 9 && Math.abs(r - (centerLine + 3)) < 1.8) {
            data[idx] = leafG;
          }
        }
      }
      return data;
    }
  },
  {
    id: 'cobra-serpentine-spiral',
    name: 'Cobra Serpentine Spinal Scale',
    category: 'Sacred',
    style: 'Tubular Crochet (Cobra Stitch)',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 8, // Crochet girth
    rows: 40, // Height loops
    difficulty: 'Advanced',
    beadCount: 320,
    featuredColors: ['#030712', '#ffd700', '#aa7c11', '#14532d'],
    description: 'A dense, modular diagonal scaled spiral simulating continuous serpent hide. Specially proportioned for circular rope weaving on cores.',
    historicalContext: 'Spirals and scales depict timeless cyclic infinity, standard in sacred Aztec and Mayan collar-weaving traditions.',
    generateGrid: (cols, rows, palette) => {
      const data = [];
      const scaleColors = ['#030712', '#ffd705', '#14532d', '#aa7c11'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Spiral wrapping formula: diagonal matching color index
          const cellColor = scaleColors[(r + c) % 4];
          data.push(cellColor);
        }
      }
      return data;
    }
  },
  {
    id: 'huichol-mandala-star',
    name: 'Sun-Father Huichol Mandala',
    category: 'Sacred',
    style: 'Brick Stitch',
    beadMaterial: 'Miyuki Round Seed 15/0',
    cols: 30,
    rows: 30,
    difficulty: 'Advanced',
    beadCount: 900,
    featuredColors: ['#ea580c', '#facc15', '#06b6d4', '#4c1d95', '#ffffff'],
    description: 'A brilliant sunburst mandala exploding outwards from a central high-energy core. Excellent for visual buttons, pendants, and structural brooches.',
    historicalContext: 'In Wixárika (Huichol) heritage, beadwork serves as physical portals to coordinate prayer, displaying the Solar Father (Tawexi) as central source.',
    generateGrid: (cols, rows, palette) => {
      const data = [];
      const sunColors = ['#ea580c', '#eab308', '#06b6d4', '#1e3a8a', '#4c1d95'];
      const cx = cols / 2;
      const cy = rows / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Radial geometry formula
          const dx = c - cx;
          const dy = r - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 2.5) {
            data.push('#ffffff'); // solar core
          } else if (dist < 4.5) {
            data.push(sunColors[0]); // orange
          } else if (dist < 7.5) {
            data.push(sunColors[1]); // gold yellow
          } else if (dist < 10.5) {
            // Sun flares logic
            const angle = Math.atan2(dy, dx);
            const isFlare = Math.sin(angle * 8) > 0.1;
            data.push(isFlare ? sunColors[2] : sunColors[3]); // solar flames / deep blue background
          } else {
            data.push(EMPTY_BEAD_COLOR); // backdrop void
          }
        }
      }
      return data;
    }
  },
  {
    id: 'celtic-weaver-knot',
    name: 'Celtic Infinity Square Weave',
    category: 'Geometric',
    style: 'Loom Weaving',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 35,
    rows: 25,
    difficulty: 'Intermediate',
    beadCount: 875,
    featuredColors: ['#1e3a8a', '#9ca3af', '#ffd700', '#ffffff'],
    description: 'A flawless interwoven braid band styled with precision silver ribbons over metallic gold and deep cobalt fields.',
    historicalContext: 'Intricate woven knots depict endless, cyclic interconnectivity. Perfectly adapted for loom warps that align columns securely.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#1e3a8a'); // rich blue field
      const knotColor = '#ffd700'; // gold braid
      const accentShadow = '#030712'; // dark border outline

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          
          // Simulate Interwoven Celtic Ribbons by wave logic
          const freqX = c / 3.5;
          const freqY = r / 3.2;
          const cond1 = Math.abs(Math.sin(freqX) - Math.cos(freqY)) < 0.28;
          const cond2 = Math.abs(Math.sin(freqX + 1.2) + Math.sin(freqY)) < 0.28;

          if (cond1 || cond2) {
            data[idx] = knotColor;
          } else if (Math.abs(Math.sin(freqX) - Math.cos(freqY)) < 0.45) {
            data[idx] = accentShadow;
          }
        }
      }
      return data;
    }
  },
  {
    id: 'modern-pixel-diamonds',
    name: 'Art Deco Prism Diamond Lattice',
    category: 'Modern',
    style: 'Brick Stitch',
    beadMaterial: 'Toho Treasures 11/0',
    cols: 30,
    rows: 22,
    difficulty: 'Beginner',
    beadCount: 660,
    featuredColors: ['#111827', '#7f1d1d', '#cd7f32', '#db2777'],
    description: 'A clean, high-contrast structural grid organizing repeating nested diamond prisms in pastel blush and charcoal hues.',
    historicalContext: 'Modern pixel lattice architecture utilizing crisp cylinder beads to achieve bold visual alignment.',
    generateGrid: (cols, rows, palette) => {
      const data = [];
      const lattice = ['#111827', '#7f1d1d', '#cd7f32', '#ecd1cc', '#db2777'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dist = Math.abs((r % 8) - 4) + Math.abs((c % 8) - 4);
          if (dist === 4) data.push(lattice[0]); // lattice outline
          else if (dist < 4) data.push(lattice[1 + (dist % 3)]); // nests
          else data.push('#ffffff'); // empty fill
        }
      }
      return data;
    }
  },
  {
    id: 'ukrainian-kyiv-sylyanka',
    name: 'Ukrainian Kyiv Sylyanka Girdle',
    category: 'Traditional',
    style: 'Loom Weaving',
    beadMaterial: 'Miyuki Round Seed 11/0',
    cols: 36,
    rows: 20,
    difficulty: 'Intermediate',
    beadCount: 720,
    featuredColors: ['#ce1226', '#000000', '#ffffff', '#f3c300'],
    description: 'A classic protective folklore collar design. Features crisp diamond meshes and traditional bold borders.',
    historicalContext: 'Sylyankas are traditional Ukrainian beaded necklaces. Geometrical patterns are rooted in ancient agricultural symbols, where diamonds signify fertile soil and physical protection.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#ffffff');
      const red = '#ce1226';
      const black = '#000000';
      const yellow = '#f3c300';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (r === 0 || r === rows - 1) {
            data[idx] = black;
          } else if (r === 1 || r === rows - 2) {
            data[idx] = (c % 2 === 0) ? red : '#ffffff';
          } else {
            const cx = c % 12;
            const ry = (r - 2) % 16;
            const dist = Math.abs(cx - 6) + Math.abs(ry - 8);
            if (dist === 4) {
              data[idx] = black;
            } else if (dist === 3) {
              data[idx] = red;
            } else if (dist < 3) {
              data[idx] = yellow;
            }
          }
        }
      }
      return data;
    }
  },
  {
    id: 'greek-meander-fret',
    name: 'Greek Meander Fret Ribbon',
    category: 'Geometric',
    style: 'Loom Weaving',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 32,
    rows: 16,
    difficulty: 'Beginner',
    beadCount: 512,
    featuredColors: ['#ffd700', '#1e3a8a', '#000000'],
    description: 'A continuous, ancient key-fret ribbon symbolizing infinity unit structures and the eternal flow of nature.',
    historicalContext: 'Commonly known as the Greek Key, this represents the Meander river\'s twists and turns. Orthogonal block layouts are exceptionally beginner-friendly for loom row calculations.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#1e3a8a');
      const gold = '#ffd700';
      const dark = '#000000';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (r === 0 || r === rows - 1) {
            data[idx] = gold;
            continue;
          }
          if (r === 1 || r === rows - 2) {
            data[idx] = dark;
            continue;
          }
          const mx = c % 10;
          const my = r - 2;
          let isGold = false;
          if (my === 0 && mx >= 1 && mx <= 8) isGold = true;
          if (my === 11 && mx >= 3 && mx <= 9) isGold = true;
          if (mx === 1 && my >= 0 && my <= 7) isGold = true;
          if (mx === 8 && my >= 0 && my <= 11) isGold = true;
          if (my === 7 && mx >= 1 && mx <= 5) isGold = true;
          if (my === 3 && mx >= 3 && mx <= 8) isGold = true;
          if (mx === 5 && my >= 3 && my <= 7) isGold = true;
          if (mx === 3 && my >= 7 && my <= 11) isGold = true;
          if (isGold) {
            data[idx] = gold;
          }
        }
      }
      return data;
    }
  },
  {
    id: 'scandinavian-selbu-rose',
    name: 'Norwegian Selbu Frost Star',
    category: 'Geometric',
    style: 'Square Stitch',
    beadMaterial: 'Toho Treasures 11/0',
    cols: 29,
    rows: 29,
    difficulty: 'Intermediate',
    beadCount: 841,
    featuredColors: ['#ffffff', '#0b0d1b', '#064e3b', '#ffd700'],
    description: 'The iconic Scandinavian eight-point winter star. Captures pixel-perfect cross-stitch precision with cylinder beads.',
    historicalContext: 'Crafted in Selbu, Norway since 1857. This timeless symmetry represents the winter solstice, stars, and cold mountain frost crystals in Nordic traditions.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#0b0d1b');
      const white = '#ffffff';
      const green = '#064e3b';
      const cx = Math.floor(cols / 2);
      const cy = Math.floor(rows / 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const dx = Math.abs(c - cx);
          const dy = Math.abs(r - cy);
          if (dx + dy <= 3) {
            data[idx] = '#ffd700';
            continue;
          }
          if ((dx === 0 && dy <= 12) || (dy === 0 && dx <= 12)) {
            data[idx] = white;
            continue;
          }
          if (dx === dy && dx <= 8) {
            data[idx] = white;
            continue;
          }
          if ((dx + dy < 12) && (dx <= 8 && dy <= 8)) {
            if (dx > 1 && dy > 1) {
              data[idx] = white;
            }
          }
          if (dx === 14 || dy === 14) {
            data[idx] = green;
          }
        }
      }
      return data;
    }
  },
  {
    id: 'hopi-dragonfly-sacred',
    name: 'Puebloan Sacred Dragonfly',
    category: 'Sacred',
    style: 'Brick Stitch',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 28,
    rows: 28,
    difficulty: 'Intermediate',
    beadCount: 784,
    featuredColors: ['#0d9488', '#111827', '#ea580c', '#fef08a'],
    description: 'A classic Southwest Pueblo stylized dragonfly winging over summer cornfields to invoke rain.',
    historicalContext: 'For Southwest Hopi and Pueblo nations, the dragonfly is a sacred messenger representing pure springs, abundant moisture, harvest, and life renewal.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#fef08a');
      const turquoise = '#0d9488';
      const black = '#111827';
      const orange = '#ea580c';
      const cx = Math.floor(cols / 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const dx = Math.abs(c - cx);
          if (dx === 0 && r >= 3 && r <= 24) {
            data[idx] = black;
            continue;
          }
          if (dx === 1 && r >= 4 && r <= 16) {
            data[idx] = orange;
            continue;
          }
          if (r === 2 && dx <= 2) {
            data[idx] = black;
            continue;
          }
          if (r >= 6 && r <= 8) {
            if (dx >= 1 && dx <= 12) {
              const wingOffset = 12 - dx;
              data[idx] = (wingOffset % 2 === 0) ? turquoise : '#ffffff';
              continue;
            }
          }
          if (r >= 11 && r <= 13) {
            if (dx >= 1 && dx <= 9) {
              const wingOffset = 9 - dx;
              data[idx] = (wingOffset % 2 === 0) ? turquoise : '#ffffff';
              continue;
            }
          }
          if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) {
            if ((r + c) % 4 === 0) {
              data[idx] = orange;
            }
          }
        }
      }
      return data;
    }
  },
  {
    id: 'bauhaus-primary-mesh',
    name: 'De Stijl Asymmetric Mosaic',
    category: 'Modern',
    style: 'Peyote Stitch (Flat)',
    beadMaterial: 'Charlotte Cut 13/0',
    cols: 30,
    rows: 24,
    difficulty: 'Beginner',
    beadCount: 720,
    featuredColors: ['#fbbf24', '#2563eb', '#dc2626', '#ffffff', '#171717'],
    description: 'An abstract modernist array combining bold black structural dividers with vibrant primary color blocks.',
    historicalContext: 'Inspired by early 20th-century Bauhaus and De Stijl designs. Uses faceted Charlotte-cut beads to bounce light off clean mathematical shapes.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#fafafa');
      const black = '#171717';
      const blue = '#2563eb';
      const yellow = '#fbbf24';
      const red = '#dc2626';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (c === 6 || c === 20 || r === 8 || r === 18) {
            data[idx] = black;
            continue;
          }
          if (c < 6 && r > 18) {
            data[idx] = red;
            continue;
          }
          if (c > 20 && r < 8) {
            data[idx] = blue;
            continue;
          }
          if (c > 6 && c < 20 && r > 8 && r < 18) {
            if ((c - r) % 3 === 0) {
              data[idx] = yellow;
            } else {
              data[idx] = '#fafafa';
            }
            continue;
          }
          if (c < 6 && r > 8 && r < 18) {
            if ((c + r) % 4 === 0) {
              data[idx] = '#d4d4d4';
            }
          }
        }
      }
      return data;
    }
  },
  {
    id: 'celtic-knotwork-infinity',
    name: 'Celtic Infinity Knotwork',
    category: 'Traditional',
    style: 'Peyote Stitch (Flat)',
    beadMaterial: 'Miyuki Delica 11/0',
    cols: 32,
    rows: 32,
    difficulty: 'Advanced',
    beadCount: 1024,
    featuredColors: ['#065f46', '#fbbf24', '#ffffff', '#000000'],
    description: 'A densely woven intertwining continuous knot pattern characteristic of ancient Insular art.',
    historicalContext: 'Derived from 8th-century illuminated manuscripts like the Book of Kells, representing eternity and interconnected life. Precision is vital to maintain the over-and-under illusion in peyote.',
    generateGrid: (cols, rows, palette) => {
      const data = Array(cols * rows).fill('#ffffff');
      const green = '#065f46';
      const gold = '#fbbf24';
      const black = '#000000';
      
      for (let r = 0; r < rows; r++) {
         for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            const px = c % 16;
            const py = r % 16;
            
            // Background is green
            data[idx] = green;

            // Simple interlace generator using modular math
            const distCenter = Math.abs(px - 8) + Math.abs(py - 8);
            if (distCenter >= 5 && distCenter <= 6) {
               data[idx] = gold;
            }
            if (distCenter === 4 || distCenter === 7) {
               data[idx] = black; // outlining
            }
            // Add interlocking crossovers
            if (px === 8 && py >= 4 && py <= 12) {
               data[idx] = gold;
               if (py === 4 || py === 12) data[idx] = black;
            }
            if (py === 8 && px >= 4 && px <= 12) {
               data[idx] = gold;
               if (px === 4 || px === 12) data[idx] = black;
            }
         }
      }
      return data;
    }
  },
  {
    id: 'victorian-tapestry-rose',
    name: 'Victorian Tapestry Rose',
    category: 'Traditional',
    style: 'Square Stitch',
    beadMaterial: 'Toho Treasures 11/0',
    cols: 40,
    rows: 30,
    difficulty: 'Intermediate',
    beadCount: 1200,
    featuredColors: ['#0f172a', '#e11d48', '#f43f5e', '#fb7185', '#166534', '#22c55e'],
    description: 'A lush, shaded English garden rose set against a deep moody background, imitating Berlin wool work.',
    historicalContext: 'Inspired by 19th-century Victorian beadwork which heavily borrowed from Berlin wool work cross-stitch charts to create opulent parlor decorations.',
    generateGrid: (cols, rows, palette) => {
      const darkBg = '#0f172a';
      const data = Array(cols * rows).fill(darkBg);
      const cx = 20;
      const cy = 15;
      
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
           const idx = r * cols + c;
           const dist = Math.sqrt(Math.pow(c - cx, 2) + Math.pow(r - cy, 2));
           
           if (dist < 8) {
              // Core of the rose
              const angle = Math.atan2(r - cy, c - cx);
              const swirl = Math.sin(angle * 4 + dist);
              if (swirl > 0.5) data[idx] = '#e11d48'; // Dark Red
              else if (swirl > 0) data[idx] = '#f43f5e'; // Mid Red
              else data[idx] = '#fb7185'; // Light Pink
           } else if (dist < 12) {
              // Leaves branching out
              if (c < cx && r > cy && Math.abs((c - cx) - (r - cy)) < 4) {
                 data[idx] = '#22c55e'; // Light green
                 if (c % 2 === 0) data[idx] = '#166534'; // Dark green vein
              }
              if (c > cx && r < cy && Math.abs((c - cx) - (r - cy)) < 4) {
                 data[idx] = '#22c55e'; 
                 if (r % 2 === 0) data[idx] = '#166534';
              }
           }
        }
      }
      return data;
    }
  },
  {
    id: 'zulu-geometric-triangle',
    name: 'Zulu Triangle Chevron',
    category: 'Sacred',
    style: 'Brick Stitch',
    beadMaterial: 'Preciosa Ornela 10/0',
    cols: 30,
    rows: 20,
    difficulty: 'Beginner',
    beadCount: 600,
    featuredColors: ['#ffffff', '#000000', '#2563eb', '#dc2626', '#16a34a'],
    description: 'A striking structural composition of opposing triangles containing high-contrast messages.',
    historicalContext: 'In traditional South African Zulu beadwork (Ucu), colors and geometric alignments convey specific messages about relationships, marriage status, and emotions.',
    generateGrid: (cols, rows, palette) => {
       const data = Array(cols * rows).fill('#ffffff');
       const black = '#000000';
       const red = '#dc2626';
       const blue = '#2563eb';
       
       for(let r = 0; r < rows; r++) {
         for(let c = 0; c < cols; c++) {
           const idx = r * cols + c;
           const px = c % 15;
           
           // Drawing big opposing triangles
           if (r < 10) {
              if (px >= r && px <= 14 - r) {
                 data[idx] = blue; // Pointing down
                 if (r === 0 || px === r || px === 14 - r) data[idx] = black; // Outline
              }
           } else {
              const invR = 19 - r;
              if (px >= invR && px <= 14 - invR) {
                 data[idx] = red; // Pointing up
                 if (r === 19 || px === invR || px === 14 - invR) data[idx] = black; // Outline
              }
           }
         }
       }
       return data;
    }
  }
];


const PatternThumbnail: React.FC<{ pat: CatalogPattern }> = ({ pat }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const grid = pat.generateGrid(pat.cols, pat.rows, pat.featuredColors);
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#061316';
    ctx.fillRect(0, 0, w, h);
    const cellW = w / pat.cols;
    const cellH = h / pat.rows;
    for (let r = 0; r < pat.rows; r++) {
      for (let c = 0; c < pat.cols; c++) {
        const col = grid[r * pat.cols + c];
        if (!col || col === EMPTY_BEAD_COLOR) continue;
        ctx.fillStyle = col;
        ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
  }, [pat]);
  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={110}
      aria-label={`${pat.name} pattern preview`}
      className="w-full h-[110px] rounded-xl border border-white/10 bg-[#061316] object-cover"
    />
  );
};

interface PatternLibraryProps {
  onLoadPattern: (pattern: CatalogPattern) => void;
  activeStatusId?: string;
  hasUnsavedEdits?: boolean;
}

export const PatternLibrary: React.FC<PatternLibraryProps> = ({ onLoadPattern, activeStatusId, hasUnsavedEdits = false }) => {
  const [confirmLoadId, setConfirmLoadId] = useState<string | null>(null);
  useEffect(() => {
    if (!confirmLoadId) return;
    const t = window.setTimeout(() => setConfirmLoadId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmLoadId]);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('All');

  const categories = ['All', 'Traditional', 'Geometric', 'Sacred', 'Modern'];
  const difficulties = ['All', 'Beginner', 'Intermediate', 'Advanced'];

  const filteredPatterns = FREE_PATTERN_CATALOG.filter(pat => {
    const matchesSearch = pat.name.toLowerCase().includes(search.toLowerCase()) || 
                          pat.description.toLowerCase().includes(search.toLowerCase()) ||
                          pat.style.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === 'All' || pat.category === filterCategory;
    const matchesDifficulty = filterDifficulty === 'All' || pat.difficulty === filterDifficulty;
    return matchesSearch && matchesCategory && matchesDifficulty;
  });

  return (
    <div className="space-y-6 select-none text-white">
      {/* Search and Filters Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white/[0.02] border border-white/5 p-4 rounded-xl">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-slate-400 h-4 w-4" />
          <input
            type="text"
            placeholder="Search patterns..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-lg text-xs placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="text-teal-400 h-3.5 w-3.5 shrink-0" />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full bg-black/40 hover:bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-xs text-slate-300 focus:outline-none cursor-pointer"
          >
            {categories.map(cat => (
              <option key={cat} value={cat} className="bg-[#031d20]">{cat} Category</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Compass className="text-teal-400 h-3.5 w-3.5 shrink-0" />
          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="w-full bg-black/40 hover:bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-xs text-slate-300 focus:outline-none cursor-pointer"
          >
            {difficulties.map(diff => (
              <option key={diff} value={diff} className="bg-[#031d20]">{diff} Level</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid of Catalog Cards */}
      {filteredPatterns.length === 0 ? (
        <div className="text-center py-12 bg-white/[0.01] border border-dashed border-white/10 rounded-2xl">
          <FolderOpen size={36} className="mx-auto text-slate-500 mb-2 animate-bounce-subtle" />
          <p className="text-sm font-medium text-slate-400">No matching patterns found in the artisan library.</p>
          <button 
            onClick={() => { setSearch(''); setFilterCategory('All'); setFilterDifficulty('All'); }}
            className="text-xs text-teal-400 font-extrabold hover:text-teal-300 mt-2 hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPatterns.map(pat => {
            const isActive = activeStatusId === pat.id;
            return (
              <div 
                key={pat.id}
                className={`group relative flex flex-col bg-[#0b1c1e]/65 hover:bg-[#0f2a2e]/85 border ${
                  isActive ? 'border-teal-500 shadow-[0_0_15px_rgba(20,184,166,0.15)]' : 'border-white/10 hover:border-white/20'
                } rounded-2xl p-4 sm:p-5 transition-all duration-300 overflow-hidden flex-1 justify-between`}
              >
                <div className="space-y-4">
                  {/* Badge Row */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-widest bg-teal-500/10 text-teal-300 uppercase border border-teal-500/20">
                      {pat.category}
                    </span>
                    <span className={`text-[9px] font-extrabold tracking-widest uppercase ${
                      pat.difficulty === 'Beginner' ? 'text-emerald-400' :
                      pat.difficulty === 'Intermediate' ? 'text-amber-400' : 'text-rose-400'
                    }`}>
                      {pat.difficulty}
                    </span>
                  </div>

                  {/* Visual Pattern Preview */}
                  <PatternThumbnail pat={pat} />

                  {/* Title and Specs */}
                  <div className="space-y-1">
                    <h3 className="font-bold text-base text-white tracking-tight leading-snug hover:text-teal-300 transition-colors">
                      {pat.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                      <span>{pat.style}</span>
                      <span>•</span>
                      <span className="text-teal-300 font-semibold">{pat.cols}x{pat.rows} Grid</span>
                    </div>
                  </div>

                  {/* Descriptions */}
                  <div className="space-y-2">
                    <p className="text-xs text-slate-300 pr-2 leading-relaxed">
                      {pat.description}
                    </p>
                    {pat.historicalContext && (
                      <p className="text-[11px] text-slate-400 italic border-l border-white/5 pl-2 leading-relaxed">
                        {pat.historicalContext}
                      </p>
                    )}
                  </div>

                  {/* Mini Palette Swatch */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">Featured Thread Colors:</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {pat.featuredColors.map((color, cIdx) => (
                        <div 
                          key={cIdx} 
                          className="w-4 h-4 rounded border border-white/10" 
                          style={{ backgroundColor: color }} 
                          title={color}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Submit action load */}
                <div className="pt-5 border-t border-white/5 mt-5">
                  <button
                    type="button"
                    onClick={() => {
                      if (hasUnsavedEdits && confirmLoadId !== pat.id) {
                        setConfirmLoadId(pat.id);
                        return;
                      }
                      setConfirmLoadId(null);
                      onLoadPattern(pat);
                    }}
                    className={`w-full py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      confirmLoadId === pat.id
                        ? 'bg-amber-500/85 hover:bg-amber-400 text-slate-950 border border-amber-300 font-extrabold'
                        : isActive
                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/35 font-extrabold'
                        : 'bg-white/5 hover:bg-teal-600/35 text-slate-200 hover:text-white border border-white/10 hover:border-teal-500/30'
                    }`}
                  >
                    {confirmLoadId === pat.id ? (
                      <>
                        <Layers size={13} />
                        <span>Replace Current Canvas?</span>
                      </>
                    ) : isActive ? (
                      <>
                        <Check size={13} className="animate-pulse" />
                        <span>Pattern Active in Editor</span>
                      </>
                    ) : (
                      <>
                        <Layers size={13} />
                        <span>Load Pattern into Editor</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
