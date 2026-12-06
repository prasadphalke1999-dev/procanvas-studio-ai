import JSZip from 'jszip';
import { StudioRecipe } from '../types/studio';
import { buildTintedBrushDab } from './brushGrain';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsb(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }

  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  URL.revokeObjectURL(url);
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'studio';
}

export function downloadBrushGrainPng(grainCanvas: HTMLCanvasElement, brushName: string) {
  const url = grainCanvas.toDataURL('image/png');
  triggerDownload(url, `${slugify(brushName)}-grain-256.png`);
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}

export async function downloadBrushKitZip(
  shapeCanvas: HTMLCanvasElement,
  grainCanvas: HTMLCanvasElement,
  brushName: string
) {
  const zip = new JSZip();
  const [shapeBlob, grainBlob] = await Promise.all([
    canvasToBlob(shapeCanvas),
    canvasToBlob(grainCanvas),
  ]);
  zip.file('brush-shape-256.png', shapeBlob);
  zip.file('brush-grain-256.png', grainBlob);
  const archive = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(archive, `${slugify(brushName)}-brush-kit.zip`);
}

export function downloadSwatchesJson(recipe: StudioRecipe) {
  const payload = {
    schema: 'pro-canvas-palette/v1',
    title: recipe.title,
    artDirectionNote: recipe.artDirectionNote,
    exportedAt: new Date().toISOString(),
    exportedFrom: 'Pro Canvas Studio AI',
    swatches: recipe.palette.map((c) => ({
      name: c.name,
      hex: c.hex,
      role: c.role,
    })),
    brushPreset: recipe.brush,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerBlobDownload(blob, `${slugify(recipe.title)}-swatches.json`);
}

export async function downloadProcreateSwatches(recipe: StudioRecipe) {
  const swatches: Array<{
    hue: number;
    saturation: number;
    brightness: number;
    alpha: number;
    colorSpace: number;
  } | null> = recipe.palette.map((c) => {
    const [r, g, b] = hexToRgb(c.hex);
    const [hue, saturation, brightness] = rgbToHsb(r, g, b);
    return {
      hue,
      saturation,
      brightness,
      alpha: 1,
      colorSpace: 0,
    };
  });

  while (swatches.length < 30) {
    swatches.push(null);
  }

  const zip = new JSZip();
  zip.file(
    'Swatches.json',
    JSON.stringify([{ name: recipe.title, swatches }])
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${slugify(recipe.title)}.swatches`);
}

export function downloadAdobeAse(recipe: StudioRecipe) {
  const groupName = recipe.title;
  const encoderEntries = recipe.palette.map((c) => ({
    name: `${c.name} (${c.role})`,
    rgb: hexToRgb(c.hex),
  }));

  // Calculate total byte size
  const groupNameUnits = groupName.length + 1;
  const groupStartBlockLen = 2 + groupNameUnits * 2;
  let totalBytes = 12; // 'ASEF' + ver(4) + blockCount(4)
  totalBytes += 2 + 4 + groupStartBlockLen; // Group start

  for (const entry of encoderEntries) {
    const nameUnits = entry.name.length + 1;
    const blockLen = 2 + nameUnits * 2 + 4 + 12 + 2;
    totalBytes += 2 + 4 + blockLen;
  }

  totalBytes += 2 + 4; // Group end (0xC002 + len 0)

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  let offset = 0;

  const writeAscii = (str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset++, str.charCodeAt(i));
    }
  };

  const writeUtf16BEWithNull = (str: string) => {
    view.setUint16(offset, str.length + 1, false);
    offset += 2;
    for (let i = 0; i < str.length; i++) {
      view.setUint16(offset, str.charCodeAt(i), false);
      offset += 2;
    }
    view.setUint16(offset, 0, false);
    offset += 2;
  };

  // Header: ASEF v1.0
  writeAscii('ASEF');
  view.setUint16(offset, 1, false);
  offset += 2;
  view.setUint16(offset, 0, false);
  offset += 2;
  view.setUint32(offset, 2 + encoderEntries.length, false);
  offset += 4;

  // Group Start (0xC001)
  view.setUint16(offset, 0xc001, false);
  offset += 2;
  view.setUint32(offset, groupStartBlockLen, false);
  offset += 4;
  writeUtf16BEWithNull(groupName);

  // Color Entries (0x0001)
  for (const entry of encoderEntries) {
    const nameUnits = entry.name.length + 1;
    const blockLen = 2 + nameUnits * 2 + 4 + 12 + 2;
    view.setUint16(offset, 0x0001, false);
    offset += 2;
    view.setUint32(offset, blockLen, false);
    offset += 4;
    writeUtf16BEWithNull(entry.name);
    writeAscii('RGB ');
    view.setFloat32(offset, entry.rgb[0] / 255, false);
    offset += 4;
    view.setFloat32(offset, entry.rgb[1] / 255, false);
    offset += 4;
    view.setFloat32(offset, entry.rgb[2] / 255, false);
    offset += 4;
    view.setUint16(offset, 2, false); // Normal color type
    offset += 2;
  }

  // Group End (0xC002)
  view.setUint16(offset, 0xc002, false);
  offset += 2;
  view.setUint32(offset, 0, false);

  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  triggerBlobDownload(blob, `${slugify(recipe.title)}.ase`);
}

export function downloadAdobeAco(recipe: StudioRecipe) {
  const entries = recipe.palette.map((c) => ({
    name: `${c.name} (${c.role})`,
    rgb: hexToRgb(c.hex),
  }));

  // v1 size: 4 header + 10 per swatch
  const v1Size = 4 + entries.length * 10;
  // v2 size: 4 header + sum(10 + 4 + (name.length + 1) * 2)
  let v2Size = 4;
  for (const e of entries) {
    v2Size += 10 + 4 + (e.name.length + 1) * 2;
  }

  const buffer = new ArrayBuffer(v1Size + v2Size);
  const view = new DataView(buffer);
  let offset = 0;

  const writeSwatchValues = (rgb: [number, number, number]) => {
    view.setUint16(offset, 0, false); // RGB colorSpace = 0
    offset += 2;
    view.setUint16(offset, Math.round((rgb[0] / 255) * 65535), false);
    offset += 2;
    view.setUint16(offset, Math.round((rgb[1] / 255) * 65535), false);
    offset += 2;
    view.setUint16(offset, Math.round((rgb[2] / 255) * 65535), false);
    offset += 2;
    view.setUint16(offset, 0, false);
    offset += 2;
  };

  // Version 1
  view.setUint16(offset, 1, false);
  offset += 2;
  view.setUint16(offset, entries.length, false);
  offset += 2;
  for (const e of entries) {
    writeSwatchValues(e.rgb);
  }

  // Version 2
  view.setUint16(offset, 2, false);
  offset += 2;
  view.setUint16(offset, entries.length, false);
  offset += 2;
  for (const e of entries) {
    writeSwatchValues(e.rgb);
    view.setUint32(offset, e.name.length + 1, false);
    offset += 4;
    for (let i = 0; i < e.name.length; i++) {
      view.setUint16(offset, e.name.charCodeAt(i), false);
      offset += 2;
    }
    view.setUint16(offset, 0, false);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  triggerBlobDownload(blob, `${slugify(recipe.title)}.aco`);
}

export function downloadGplPalette(recipe: StudioRecipe) {
  const lines = [
    'GIMP Palette',
    `Name: ${recipe.title}`,
    'Columns: 6',
    '#',
    ...recipe.palette.map((c) => {
      const [r, g, b] = hexToRgb(c.hex);
      return `${String(r).padStart(3, ' ')} ${String(g).padStart(3, ' ')} ${String(b).padStart(3, ' ')}\t${c.name}`;
    }),
  ];

  const blob = new Blob([lines.join('\n') + '\n'], {
    type: 'text/plain;charset=utf-8',
  });
  triggerBlobDownload(blob, `${slugify(recipe.title)}.gpl`);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function downloadStudioCardPng(
  recipe: StudioRecipe,
  grainCanvas: HTMLCanvasElement
) {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Museum-grade dark background
  ctx.fillStyle = '#0D0E11';
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow from Warm Light & Accent
  const accent = recipe.palette[5]?.hex || '#E88B4B';
  const warm = recipe.palette[3]?.hex || '#FFE1A8';
  const glow = ctx.createRadialGradient(W * 0.8, 140, 20, W * 0.8, 140, 420);
  glow.addColorStop(0, `${accent}22`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer museum frame
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Header micro-label
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 13px "Inter", sans-serif';
  ctx.fillText('PRO CANVAS STUDIO AI  •  ART DIRECTION RECIPE', 72, 92);

  // Title
  ctx.fillStyle = '#F5F5F7';
  ctx.font = '600 42px "Plus Jakarta Sans", "Inter", sans-serif';
  const afterTitleY = wrapText(ctx, recipe.title, 72, 154, W - 144, 52);

  // Art direction note
  ctx.fillStyle = 'rgba(245,245,247,0.72)';
  ctx.font = '400 18px "Inter", sans-serif';
  const afterNoteY = wrapText(
    ctx,
    recipe.artDirectionNote,
    72,
    afterTitleY + 20,
    W - 144,
    28
  );

  // Sample Brushstroke showcase box
  const strokeBoxY = Math.max(335, afterNoteY + 32);
  const strokeBoxH = 190;
  ctx.fillStyle = '#16181D';
  ctx.beginPath();
  ctx.roundRect(72, strokeBoxY, W - 144, strokeBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw expressive sample brushstroke using actual procedural grain
  const dabWarm = buildTintedBrushDab(grainCanvas, warm, 88);
  const dabAccent = buildTintedBrushDab(grainCanvas, accent, 88);
  const steps = 110;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = 140 + t * (W - 280);
    const y = strokeBoxY + strokeBoxH / 2 + Math.sin(t * Math.PI * 2.2) * 34;
    const taperEnv = Math.sin(t * Math.PI);
    const size = 22 + taperEnv * 54 * (0.4 + (recipe.brush.taper / 100) * 0.6);
    ctx.globalAlpha = (recipe.brush.opacity / 100) * (recipe.brush.flow / 100) * 0.38;
    const dab = t > 0.62 ? dabAccent : dabWarm;
    ctx.drawImage(dab, x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;

  // Brush label inside stroke box
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `BRUSH: ${recipe.brush.name.toUpperCase()} (${recipe.brush.category.toUpperCase()})`,
    96,
    strokeBoxY + 32
  );

  // Dynamic Swatch Cards (2..12)
  const swatchTop = strokeBoxY + strokeBoxH + 34;
  const totalSwatchW = W - 144;
  const count = recipe.palette.length;
  const cols = count <= 6 ? count : Math.ceil(count / 2);
  const rows = count <= 6 ? 1 : 2;
  const cardGap = 14;
  const cardW = (totalSwatchW - cardGap * (cols - 1)) / cols;
  const cardH = rows === 1 ? 260 : 126;
  const colorBlockH = rows === 1 ? 156 : 58;

  recipe.palette.forEach((swatch, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const cx = 72 + col * (cardW + cardGap);
    const cy = swatchTop + row * (cardH + 10);

    ctx.fillStyle = '#16181D';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();

    // Color block
    ctx.fillStyle = swatch.hex;
    ctx.beginPath();
    ctx.roundRect(cx + 6, cy + 6, cardW - 12, colorBlockH, 8);
    ctx.fill();

    // Role
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '500 9px "Inter", sans-serif';
    ctx.fillText(swatch.role.toUpperCase(), cx + 10, cy + colorBlockH + 22);

    // Name
    ctx.fillStyle = '#F5F5F7';
    ctx.font = rows === 1 ? '500 13px "Inter", sans-serif' : '500 11px "Inter", sans-serif';
    const maxChars = cols <= 4 ? 18 : 13;
    const shortName =
      swatch.name.length > maxChars
        ? `${swatch.name.slice(0, maxChars - 1)}…`
        : swatch.name;
    ctx.fillText(shortName, cx + 10, cy + colorBlockH + 39);

    // HEX
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText(swatch.hex.toUpperCase(), cx + 10, cy + colorBlockH + 56);
  });

  const totalSwatchesHeight = rows === 1 ? cardH : cardH * 2 + 10;

  // Brush Specs & Grain Stamp Footer Box
  const specTop = swatchTop + totalSwatchesHeight + 30;
  ctx.fillStyle = '#16181D';
  ctx.beginPath();
  ctx.roundRect(72, specTop, W - 144, 136, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();

  // Grain thumbnail
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(96, specTop + 20, 96, 96, 10);
  ctx.clip();
  ctx.drawImage(grainCanvas, 96, specTop + 20, 96, 96);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.strokeRect(96, specTop + 20, 96, 96);

  const specs = [
    ['GRAIN', recipe.brush.grainType.toUpperCase()],
    ['STABILIZATION', `${recipe.brush.stabilization}%`],
    ['TAPER', `${recipe.brush.taper}%`],
    ['SPACING', `${recipe.brush.spacing}%`],
    ['OPACITY', `${recipe.brush.opacity}%`],
    ['FLOW', `${recipe.brush.flow}%`],
  ];

  specs.forEach(([label, value], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const sx = 224 + col * 195;
    const sy = specTop + 44 + row * 52;
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '500 11px "Inter", sans-serif';
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = '#F5F5F7';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(value, sx, sy + 24);
  });

  // Bottom branding
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = '400 13px "Inter", sans-serif';
  ctx.fillText('Created with Pro Canvas Studio AI', 72, H - 64);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '400 13px "JetBrains Mono", monospace';
  ctx.fillText('procanvas-studio.netlify.app', W - 295, H - 64);

  triggerDownload(
    canvas.toDataURL('image/png'),
    `${slugify(recipe.title)}-studio-card.png`
  );
}
