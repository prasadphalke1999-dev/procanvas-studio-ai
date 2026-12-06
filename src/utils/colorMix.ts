export interface MixedSwatch {
  hex: string;
  name: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean,
    16
  );
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }

  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) =>
    light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));

  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

/**
 * Generates a 5-step painterly transition strip between two colors using
 * shortest-arc HSL interpolation with subtle warm/cool midpoint vibrancy
 * to avoid muddy grey midpoints.
 */
export function mixPainterlyColors(
  hexA: string,
  hexB: string,
  steps = 5
): string[] {
  const [h1, s1, l1] = rgbToHsl(...hexToRgb(hexA));
  const [h2, s2, l2] = rgbToHsl(...hexToRgb(hexB));

  // Shortest-arc hue delta
  let dh = h2 - h1;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;

  const result: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0.5 : i / (steps - 1);
    const bell = Math.sin(t * Math.PI); // peaks at 0.5
    // Subtle warm/cool arc & saturation lift to keep painterly bridge alive
    const h = h1 + dh * t + bell * 8;
    const s = Math.min(100, s1 + (s2 - s1) * t + bell * 10);
    const l = l1 + (l2 - l1) * t + bell * 3;
    result.push(hslToHex(h, s, l));
  }
  return result;
}

/**
 * Applies subtle per-stamp hue and value jitter for natural hand-painted variation.
 */
export function jitterHexColor(hex: string, jitterPct: number): string {
  if (!jitterPct || jitterPct <= 0) return hex;
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const hDelta = (Math.random() * 2 - 1) * jitterPct * 0.45;
  const lDelta = (Math.random() * 2 - 1) * jitterPct * 0.25;
  return hslToHex(h + hDelta, s, l + lDelta);
}

/**
 * Lightweight perceptual RGB-to-CMYK gamut check.
 * Flags extreme neon/electric sRGB colors that clip under standard coated CMYK inks
 * and returns the closest rich printable CMYK-safe HEX equivalent.
 */
export function checkCmykGamut(hex: string): {
  isOutOfGamut: boolean;
  cmykSafeHex: string;
} {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);

  // Standard sRGB colors exceed coated CMYK gamut primarily when saturation is high
  // in bright cyans, electric greens, magentas, and neon blues.
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  const denom = 1 - k || 1;
  const c = (1 - rn - k) / denom;
  const m = (1 - gn - k) / denom;
  const y = (1 - bn - k) / denom;

  // Coated SWOP-like ink gamut compression model
  const maxInkSat =
    h >= 150 && h <= 260
      ? 68 // cyans/blues compress noticeably in CMYK
      : h >= 75 && h < 150
        ? 64 // acid greens/limes compress strongly
        : h >= 285 && h <= 345
          ? 74 // electric magentas compress
          : 82;

  const isOutOfGamut = s > maxInkSat && l > 34 && l < 88;
  if (!isOutOfGamut) {
    return { isOutOfGamut: false, cmykSafeHex: hex.toUpperCase() };
  }

  // Compress saturation & gently tame extreme luminance into printable CMYK range
  const safeS = Math.min(s, maxInkSat - (s - maxInkSat) * 0.25);
  const safeL = Math.min(82, Math.max(26, l));
  void c;
  void m;
  void y;

  return {
    isOutOfGamut: true,
    cmykSafeHex: hslToHex(h, safeS, safeL),
  };
}
