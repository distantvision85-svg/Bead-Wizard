export function hexToRgb(hex: string) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
}

export function colorDistance(c1: {r: number, g: number, b: number}, c2: {r: number, g: number, b: number}) {
  return Math.sqrt(Math.pow(c1.r - c2.r, 2) + Math.pow(c1.g - c2.g, 2) + Math.pow(c1.b - c2.b, 2));
}

export function getClosestColor(r: number, g: number, b: number, palette: string[], engine: string = 'K-Means Clustering (Precise)') {
  let closest = 'rgba(255,255,255,0.05)';
  let minDiff = Infinity;
  const pColors = palette.map(hex => ({ hex, rgb: hexToRgb(hex) }));
  
  if (engine === 'Edge Awareness') {
    // Boost contrast/saturation to make color boundaries extra pronounced
    const contrast = 1.6;
    r = Math.max(0, Math.min(255, 128 + (r - 128) * contrast));
    g = Math.max(0, Math.min(255, 128 + (g - 128) * contrast));
    b = Math.max(0, Math.min(255, 128 + (b - 128) * contrast));
  }
  
  for (const p of pColors) {
    let diff = 0;
    if (engine === 'Perceptual Mapping') {
      // Human eye is more sensitive to green, less to blue (Luminance weighting)
      diff = Math.sqrt(
        0.299 * Math.pow(r - p.rgb.r, 2) +
        0.587 * Math.pow(g - p.rgb.g, 2) +
        0.114 * Math.pow(b - p.rgb.b, 2)
      );
    } else {
      // Standard precise Euclidean distance
      diff = colorDistance({r, g, b}, p.rgb);
    }
    
    if (diff < minDiff) {
      minDiff = diff;
      closest = p.hex;
    }
  }
  return closest;
}

export function processImageToGrid(
  imgSrc: string, 
  cols: number, 
  rows: number, 
  palette: string[], 
  engine: string, 
  settings: {
    zoom: number;
    panX: number;
    panY: number;
    brightness: number;
    contrast: number;
    saturation: number;
    rotation: number;
    fitMode?: 'cover' | 'contain' | 'stretch';
  },
  callback: (gridData: string[]) => void
) {
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      callback(Array(cols * rows).fill('rgba(255,255,255,0.05)'));
      return;
    }
    
    // Clear the canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    
    // Apply filters
    try {
      ctx.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
    } catch (e) {
      // Fallback for older browsers
    }
    
    // Center point translation for rotation
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);
    
    // Calculations for aspect ration scaling based on fitMode
    const imgRatio = img.width / img.height;
    const cnvRatio = canvas.width / canvas.height;
    
    let drawWidth = canvas.width;
    let drawHeight = canvas.height;
    
    const fit = settings.fitMode || 'cover';
    
    if (fit === 'stretch') {
      // Scale image to fill the canvas exactly
      drawWidth = canvas.width;
      drawHeight = canvas.height;
    } else if (fit === 'contain') {
      if (imgRatio > cnvRatio) {
        // wider
        drawHeight = canvas.width / imgRatio;
      } else {
        // taller
        drawWidth = canvas.height * imgRatio;
      }
    } else { // 'cover'
      if (imgRatio > cnvRatio) {
        // image is wider
        drawWidth = canvas.height * imgRatio;
      } else {
        // image is taller
        drawHeight = canvas.width / imgRatio;
      }
    }
    
    // Zoom factor scaling
    drawWidth *= settings.zoom;
    drawHeight *= settings.zoom;
    
    // Pan offset calculations relative to grid dimensions
    const x = (canvas.width - drawWidth) / 2 + (settings.panX * canvas.width) / 100;
    const y = (canvas.height - drawHeight) / 2 + (settings.panY * canvas.height) / 100;
    
    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    ctx.restore();
    
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const newGrid: string[] = [];
    
    for (let i = 0; i < cols * rows; i++) {
        const offset = i * 4;
        const r = imageData[offset];
        const g = imageData[offset + 1];
        const b = imageData[offset + 2];
        const a = imageData[offset + 3];
        
        if (a < 10) {
            newGrid.push('rgba(255,255,255,0.05)');
        } else {
            newGrid.push(getClosestColor(r, g, b, palette, engine));
        }
    }
    
    callback(newGrid);
  };
  
  img.onerror = () => {
      callback(Array(cols * rows).fill('rgba(255,255,255,0.05)'));
  }
  img.src = imgSrc;
}
