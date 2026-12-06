import {
  BrushConfig,
  LockedColorInput,
  PaletteColor,
  StudioRecipe,
} from '../types/studio';

interface SampledPixel {
  r: number;
  g: number;
  b: number;
  lum: number;
  sat: number;
  hue: number;
  warmth: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function colorDist(a: SampledPixel, b: SampledPixel): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function describeColorName(p: SampledPixel): string {
  if (p.lum < 0.14) return p.warmth > 0.08 ? 'Umber Shadow' : 'Obsidian Ink';
  if (p.lum > 0.88 && p.sat < 0.2) return p.warmth > 0.04 ? 'Warm Ivory' : 'Chalk Mist';
  if (p.sat < 0.14) {
    if (p.lum < 0.4) return 'Charcoal Slate';
    if (p.lum < 0.7) return 'Weathered Stone';
    return 'Silver Haze';
  }

  const h = p.hue;
  let base = 'Ochre';
  if (h < 18 || h >= 342) base = p.lum < 0.45 ? 'Crimson' : 'Coral';
  else if (h < 42) base = p.lum > 0.6 ? 'Amber' : 'Burnt Sienna';
  else if (h < 68) base = p.lum > 0.68 ? 'Sunlit Gold' : 'Ochre';
  else if (h < 155) base = p.lum < 0.4 ? 'Pine' : 'Sage';
  else if (h < 200) base = p.lum < 0.45 ? 'Teal' : 'Seafoam';
  else if (h < 250) base = p.lum < 0.4 ? 'Cobalt' : 'Cerulean';
  else if (h < 295) base = p.lum < 0.4 ? 'Indigo' : 'Violet';
  else base = p.lum < 0.45 ? 'Plum' : 'Rose';

  const mod = p.lum < 0.32 ? 'Deep ' : p.lum > 0.74 ? 'Pale ' : '';
  return `${mod}${base}`.trim();
}

function averagePixels(pixels: SampledPixel[]): SampledPixel {
  if (pixels.length === 0) {
    return { r: 128, g: 128, b: 128, lum: 0.5, sat: 0, hue: 0, warmth: 0 };
  }
  let r = 0,
    g = 0,
    b = 0,
    lum = 0,
    sat = 0,
    warmth = 0;
  for (const p of pixels) {
    r += p.r;
    g += p.g;
    b += p.b;
    lum += p.lum;
    sat += p.sat;
    warmth += p.warmth;
  }
  const n = pixels.length;
  const avgR = r / n;
  const avgG = g / n;
  const avgB = b / n;
  return {
    r: avgR,
    g: avgG,
    b: avgB,
    lum: lum / n,
    sat: sat / n,
    hue: pixels[Math.floor(n / 2)].hue,
    warmth: warmth / n,
  };
}

function pickDistinct(
  candidates: SampledPixel[],
  chosen: SampledPixel[],
  minDist = 38
): SampledPixel {
  for (const c of candidates) {
    if (chosen.every((other) => colorDist(c, other) >= minDist)) {
      return c;
    }
  }
  return candidates[0];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode reference image'));
    img.src = src;
  });
}

import { ALL_ROLES, clampSwatchCount } from './proceduralPalette';

export async function extractImageLight(
  imageBase64: string,
  prompt = '',
  lockedColors: LockedColorInput[] = [],
  swatchCount = 6
): Promise<StudioRecipe> {
  const targetCount = clampSwatchCount(swatchCount);
  const img = await loadImage(imageBase64);
  const sampleSize = 96;
  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for image analysis');
  }

  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  const pixels: SampledPixel[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    const sat = max === 0 ? 0 : d / max;

    let hue = 0;
    if (d !== 0) {
      if (max === rn) hue = ((gn - bn) / d) % 6;
      else if (max === gn) hue = (bn - rn) / d + 2;
      else hue = (rn - gn) / d + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }

    const lum = 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
    const warmth = rn - bn;
    pixels.push({ r, g, b, lum, sat, hue, warmth });
  }

  const byLum = [...pixels].sort((a, b) => a.lum - b.lum);
  const count = byLum.length || 1;

  // 1. Deep Shadow: bottom 10% luminance
  const deepShadow = averagePixels(
    byLum.slice(0, Math.max(1, Math.floor(count * 0.1)))
  );

  // 2. Highlight: top 10% luminance
  const highlight = averagePixels(
    byLum.slice(Math.max(0, Math.floor(count * 0.9)))
  );

  // 3. Atmosphere: 15% - 45% luminance band
  const atmoBand = byLum.slice(
    Math.floor(count * 0.15),
    Math.max(1, Math.floor(count * 0.45))
  );
  const atmosphere = pickDistinct(
    [averagePixels(atmoBand), ...atmoBand],
    [deepShadow, highlight],
    28
  );

  // 4. Midtone: 42% - 68% luminance band
  const midBand = byLum.slice(
    Math.floor(count * 0.42),
    Math.max(1, Math.floor(count * 0.68))
  );
  const midtone = pickDistinct(
    [averagePixels(midBand), ...midBand],
    [deepShadow, highlight, atmosphere],
    32
  );

  // 5. Warm Light: warmest key-light pixels in upper-mid luminance
  const warmCandidates = [...pixels]
    .filter((p) => p.lum >= 0.3 && p.lum <= 0.9)
    .sort((a, b) => b.warmth * 0.7 + b.lum * 0.3 - (a.warmth * 0.7 + a.lum * 0.3));
  const warmLight = pickDistinct(
    warmCandidates.length > 0 ? warmCandidates : [midtone],
    [deepShadow, highlight, atmosphere, midtone],
    34
  );

  // 6. Accent: highest chromatic saturation distinct from the other 5
  const accentCandidates = [...pixels].sort(
    (a, b) =>
      b.sat * 0.85 - Math.abs(b.lum - 0.5) * 0.15 -
      (a.sat * 0.85 - Math.abs(a.lum - 0.5) * 0.15)
  );
  const accent = pickDistinct(
    accentCandidates,
    [deepShadow, highlight, atmosphere, midtone, warmLight],
    42
  );

  const extraCandidates = [
    ...midBand,
    ...atmoBand,
    ...warmCandidates,
    ...accentCandidates,
  ];
  const baseSix = [
    atmosphere,
    midtone,
    deepShadow,
    warmLight,
    highlight,
    accent,
  ];
  const chosenSamples: SampledPixel[] = [...baseSix];
  while (chosenSamples.length < targetCount) {
    const nextSample = pickDistinct(extraCandidates, chosenSamples, 22);
    chosenSamples.push(nextSample);
  }

  const usedNames = new Set<string>();
  const extracted: PaletteColor[] = ALL_ROLES.slice(0, targetCount).map(
    (role, idx) => {
      const p = chosenSamples[idx];
      let name = describeColorName(p);
      if (usedNames.has(name)) {
        const root = name.split(' ').pop() || name;
        const prefix =
          role === 'Deep Shadow'
            ? 'Abyssal'
            : role === 'Highlight'
              ? 'Luminous'
              : role === 'Accent'
                ? 'Vivid'
                : role === 'Warm Light'
                  ? 'Radiant'
                  : 'Muted';
        name = `${prefix} ${root}`;
        if (usedNames.has(name)) {
          name = `${name} (${role.split(' ')[0]})`;
        }
      }
      usedNames.add(name);
      return {
        hex: rgbToHex(p.r, p.g, p.b),
        name,
        role,
      };
    }
  );

  const palette = extracted.map((c, idx) => {
    const locked = lockedColors.find((l) => l.index === idx);
    return locked
      ? { hex: locked.hex, name: locked.name, role: locked.role }
      : c;
  });

  // Derive lighting temperature, contrast, and brush recipe from the image
  const avgWarmth = pixels.reduce((s, p) => s + p.warmth, 0) / count;
  const avgSat = pixels.reduce((s, p) => s + p.sat, 0) / count;
  const contrastRatio = highlight.lum - deepShadow.lum;

  const tempLabel =
    avgWarmth > 0.08
      ? 'Warm Golden'
      : avgWarmth < -0.06
        ? 'Cool Atmospheric'
        : 'Balanced Natural';

  const contrastLabel =
    contrastRatio > 0.65
      ? 'High-Contrast Chiaroscuro'
      : contrastRatio < 0.35
        ? 'Soft Muted'
        : 'Tonal';

  const title = prompt.trim()
    ? prompt.trim().slice(0, 44)
    : `${tempLabel} ${contrastLabel} Study`;

  const artDirectionNote = `Extracted from your reference image: anchor shadows in ${palette[2].name} while letting ${palette[3].name} carry the ${tempLabel.toLowerCase()} key light toward ${palette[4].name} highlights. Use ${contrastRatio > 0.6 ? 'crisp, decisive edge control' : 'soft, layered transitions'} and reserve ${palette[5].name} for focal accents.`;

  let brush: BrushConfig;
  if (contrastRatio > 0.65 && avgSat > 0.35) {
    brush = {
      name: 'Chiaroscuro Gouache',
      category: 'Gouache',
      stabilization: 45,
      spacing: 7,
      taper: 52,
      opacity: 92,
      flow: 86,
      grainType: 'canvas',
      grainScale: 42,
      grainContrast: 72,
    };
  } else if (avgSat < 0.22) {
    brush = {
      name: 'Tonal Charcoal Stick',
      category: 'Charcoal',
      stabilization: 38,
      spacing: 9,
      taper: 64,
      opacity: 86,
      flow: 74,
      grainType: 'charcoal',
      grainScale: 58,
      grainContrast: 78,
    };
  } else if (avgWarmth < -0.05) {
    brush = {
      name: 'Atmospheric Wet Wash',
      category: 'Watercolor',
      stabilization: 34,
      spacing: 6,
      taper: 48,
      opacity: 78,
      flow: 70,
      grainType: 'watercolor',
      grainScale: 54,
      grainContrast: 56,
    };
  } else {
    brush = {
      name: 'Studio Impasto Flat',
      category: 'Oil',
      stabilization: 42,
      spacing: 8,
      taper: 40,
      opacity: 94,
      flow: 84,
      grainType: 'canvas',
      grainScale: 48,
      grainContrast: 64,
    };
  }

  return {
    title,
    artDirectionNote,
    palette,
    brush,
    isMock: true,
  };
}
