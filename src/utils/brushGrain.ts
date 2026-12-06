import { BrushShape, GrainType } from '../types/studio';

const SIZE = 256;

export function generateBrushShapeCanvas(
  shapeType: BrushShape = 'round'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, SIZE, SIZE);

  const half = SIZE / 2;

  if (shapeType === 'round') {
    const grad = ctx.createRadialGradient(half, half, half * 0.72, half, half, half * 0.94);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.94, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  }

  if (shapeType === 'chisel') {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-88, -32, 176, 64, 14);
    ctx.fill();
    ctx.restore();
    return canvas;
  }

  if (shapeType === 'bristle') {
    let seed = 7919;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 24; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.7) * 76;
      const rx = half + Math.cos(ang) * dist;
      const ry = half + Math.sin(ang) * dist;
      const r = 10 + rand() * 22;
      const g = Math.round((0.65 + rand() * 0.35) * 255);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.beginPath();
      ctx.ellipse(rx, ry, r * 1.35, r * 0.65, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  if (shapeType === 'ink-nib') {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-Math.PI / 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.bezierCurveTo(64, -40, 74, 48, 0, 98);
    ctx.bezierCurveTo(-74, 48, -64, -40, 0, -104);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return canvas;
  }

  // 'cloud'
  const lobes = [
    [0, 0, 62],
    [-46, -18, 48],
    [48, -14, 46],
    [-28, 38, 44],
    [34, 34, 48],
    [4, -46, 44],
  ];
  for (const [ox, oy, r] of lobes) {
    const grad = ctx.createRadialGradient(
      half + ox,
      half + oy,
      r * 0.35,
      half + ox,
      half + oy,
      r
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(half + ox, half + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

// Deterministic hash for tileable 2D periodic value noise
function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  n = n ^ (n >> 16);
  return (n >>> 0) / 4294967295;
}

function periodicNoise(u: number, v: number, period: number, seed: number): number {
  const px = u * period;
  const py = v * period;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2D(ix, iy, period, seed);
  const n10 = hash2D(ix + 1, iy, period, seed);
  const n01 = hash2D(ix, iy + 1, period, seed);
  const n11 = hash2D(ix + 1, iy + 1, period, seed);

  const nx0 = n00 + sx * (n10 - n00);
  const nx1 = n01 + sx * (n11 - n01);
  return nx0 + sy * (nx1 - nx0);
}

function periodicFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let total = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i++) {
    total += periodicNoise(u, v, period, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return total / norm;
}

function applyContrast(val: number, contrast: number): number {
  // contrast: 10..100 -> factor 0.6..3.2
  const factor = 0.4 + (contrast / 100) * 2.6;
  const centered = (val - 0.5) * factor + 0.5;
  return Math.max(0, Math.min(1, centered));
}

export function generateBrushGrainCanvas(
  grainType: GrainType,
  grainScale: number,
  grainContrast: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (grainType === 'splatter') {
    // High-contrast organic ink droplets (35-60 droplets, 2px-24px) + satellite micro-dots
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, SIZE, SIZE);

    let seed = Math.round(grainScale * 131 + grainContrast * 977) || 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const dropletCount = 42 + Math.round((grainScale / 100) * 18);
    const scaleFactor = 0.55 + (grainScale / 100) * 0.9;
    const alphaBoost = Math.min(1, 0.72 + (grainContrast / 100) * 0.28);

    const drawWrappedDot = (cx: number, cy: number, radius: number, gray: number) => {
      const c = Math.round(gray * 255);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      for (let ox = -SIZE; ox <= SIZE; ox += SIZE) {
        for (let oy = -SIZE; oy <= SIZE; oy += SIZE) {
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    for (let i = 0; i < dropletCount; i++) {
      const cx = rand() * SIZE;
      const cy = rand() * SIZE;
      const r = (2 + Math.pow(rand(), 1.7) * 20) * scaleFactor;
      const brightness = alphaBoost * (0.78 + rand() * 0.22);

      // Organic irregular main droplet
      const lobes = 5 + Math.floor(rand() * 4);
      for (let l = 0; l < lobes; l++) {
        const ang = (l / lobes) * Math.PI * 2 + rand() * 0.5;
        const dist = r * (0.15 + rand() * 0.35);
        drawWrappedDot(
          cx + Math.cos(ang) * dist,
          cy + Math.sin(ang) * dist,
          r * (0.62 + rand() * 0.35),
          brightness
        );
      }
      drawWrappedDot(cx, cy, r * 0.85, brightness);

      // Satellite micro-dots
      const sats = 1 + Math.floor(rand() * 3);
      for (let s = 0; s < sats; s++) {
        const ang = rand() * Math.PI * 2;
        const dist = r * (1.2 + rand() * 1.8);
        const sr = Math.max(1.2, r * (0.14 + rand() * 0.22));
        drawWrappedDot(
          cx + Math.cos(ang) * dist,
          cy + Math.sin(ang) * dist,
          sr,
          brightness * (0.85 + rand() * 0.15)
        );
      }
    }

    return canvas;
  }

  const imgData = ctx.createImageData(SIZE, SIZE);
  const data = imgData.data;

  // Map scale 10..100 to frequency (smaller scale = denser grain)
  const scaleNorm = Math.max(10, Math.min(100, grainScale));
  const basePeriod = Math.max(4, Math.round(28 - (scaleNorm / 100) * 20));

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      let val = 0.5;

      if (grainType === 'charcoal') {
        const coarse = periodicFbm(u, v, basePeriod, 3, 11);
        const grit = periodicNoise(u, v, basePeriod * 4, 73);
        const fine = hash2D(x, y, SIZE, 19);
        val = coarse * 0.55 + grit * 0.3 + fine * 0.15;
      } else if (grainType === 'watercolor') {
        const bloom = periodicFbm(u, v, Math.max(3, Math.round(basePeriod * 0.5)), 4, 41);
        const edge = Math.abs(bloom - 0.48) * 2.1;
        val = 1 - Math.min(1, edge * 0.85) * 0.75 + (periodicNoise(u, v, basePeriod * 2, 97) - 0.5) * 0.15;
      } else if (grainType === 'halftone') {
        const cells = Math.max(6, Math.round(36 - (scaleNorm / 100) * 26));
        // 45-degree rotated seamless grid using integer lattice
        const rx = (u + v) * cells;
        const ry = (u - v + 1) * cells;
        const fx = rx - Math.floor(rx) - 0.5;
        const fy = ry - Math.floor(ry) - 0.5;
        const dist = Math.sqrt(fx * fx + fy * fy);
        const jitter = (periodicNoise(u, v, cells, 53) - 0.5) * 0.08;
        val = 1 - Math.min(1, Math.max(0, (dist + jitter - 0.22) * 3.5));
      } else if (grainType === 'canvas') {
        // Organic woven fiber & cold-press paper tooth (no uniform sine dot grid)
        const warpFreq = Math.max(6, Math.round(basePeriod * 1.4));
        const warpFiber = periodicNoise(u + periodicNoise(u, v, 4, 13) * 0.06, v * 0.35, warpFreq, 29);
        const weftFiber = periodicNoise(u * 0.35, v + periodicNoise(u, v, 4, 37) * 0.06, warpFreq, 59);
        const fbmTooth = periodicFbm(u, v, basePeriod, 3, 19);
        const microTooth = periodicNoise(u, v, basePeriod * 3, 71);
        val = (warpFiber * 0.28 + weftFiber * 0.28) + fbmTooth * 0.32 + microTooth * 0.12;
      }

      const contrasted = applyContrast(val, grainContrast);
      const byte = Math.round(contrasted * 255);
      const idx = (y * SIZE + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Builds a tinted brush dab canvas combining the 256x256 Tip Shape and
 * 256x256 Procedural Grain via alpha masking (source-in) so every color renders cleanly.
 */
export function buildTintedBrushDab(
  grainCanvas: HTMLCanvasElement,
  hexColor: string,
  dabSize = 96,
  shapeCanvas?: HTMLCanvasElement | null,
  pressureLevel = 0.75,
  grainOffset: { ox: number; oy: number } = { ox: 0, oy: 0 }
): HTMLCanvasElement {
  const dab = document.createElement('canvas');
  dab.width = dabSize;
  dab.height = dabSize;
  const ctx = dab.getContext('2d');
  if (!ctx) return dab;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = dabSize;
  maskCanvas.height = dabSize;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return dab;

  const half = dabSize / 2;
  const gCtx = grainCanvas.getContext('2d');
  if (!gCtx) return dab;

  // Sample shape canvas if provided
  let shapeData: Uint8ClampedArray | null = null;
  let sW = 0;
  if (shapeCanvas) {
    const sCtx = shapeCanvas.getContext('2d');
    if (sCtx) {
      sW = shapeCanvas.width;
      shapeData = sCtx.getImageData(0, 0, sW, sW).data;
    }
  }

  // 1. Build pure alpha mask on offscreen maskCanvas
  const maskImg = mCtx.createImageData(dabSize, dabSize);
  const grainData = gCtx.getImageData(0, 0, grainCanvas.width, grainCanvas.height).data;
  const gW = grainCanvas.width;

  for (let y = 0; y < dabSize; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < dabSize; x++) {
      const dx = (x - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * dabSize + x) * 4;

      let shapeVal = 1;
      if (shapeData && sW > 0) {
        const sx = Math.min(sW - 1, Math.floor((x / dabSize) * sW));
        const sy = Math.min(sW - 1, Math.floor((y / dabSize) * sW));
        shapeVal = shapeData[(sy * sW + sx) * 4] / 255;
      } else {
        if (r >= 1) {
          shapeVal = 0;
        } else if (r > 0.8) {
          const edgeT = (r - 0.8) / 0.2;
          shapeVal = 1 - edgeT * edgeT * (3 - 2 * edgeT);
        }
      }

      if (shapeVal <= 0.01) {
        maskImg.data[idx + 3] = 0;
        continue;
      }

      const gx = (Math.floor((x / dabSize) * gW) + grainOffset.ox) % gW;
      const gy = (Math.floor((y / dabSize) * gW) + grainOffset.oy) % gW;
      const grainLum = grainData[(gy * gW + gx) * 4] / 255;

      // Pressure-linked dry-brush threshold: light = broken tooth, heavy = solid pigment
      const threshold = 0.56 - pressureLevel * 0.4;
      const tooth = Math.max(
        0,
        Math.min(1, (grainLum - threshold) * 2.5 + 0.25 + pressureLevel * 0.45)
      );

      const alpha = Math.max(0, Math.min(1, shapeVal * tooth));
      maskImg.data[idx] = 255;
      maskImg.data[idx + 1] = 255;
      maskImg.data[idx + 2] = 255;
      maskImg.data[idx + 3] = Math.round(alpha * 255);
    }
  }

  mCtx.putImageData(maskImg, 0, 0);

  // 2. Draw alpha mask then fill exact HEX color using source-in
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, dabSize, dabSize);
  ctx.globalCompositeOperation = 'source-over';

  return dab;
}
