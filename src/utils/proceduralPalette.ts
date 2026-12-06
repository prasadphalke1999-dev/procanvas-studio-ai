import {
  BrushConfig,
  ColorVibe,
  LockedColorInput,
  PaletteColor,
  StudioRecipe,
} from '../types/studio';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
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

export function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return 0.5;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastCanvasBackground(palette: PaletteColor[]): string {
  const avgLum =
    palette.reduce((sum, c) => sum + hexLuminance(c.hex), 0) /
    Math.max(1, palette.length);
  return avgLum >= 0.52 ? '#121318' : '#F7F5F0';
}

const KEYWORD_HUES: Array<[string[], number]> = [
  [['sakura', 'cherry', 'blossom', 'rose', 'berry', 'magenta', 'flamingo'], 342],
  [['sunset', 'golden', 'amber', 'tungsten', 'autumn', 'terracotta', 'desert'], 28],
  [['lemon', 'sun', 'marigold', 'mustard', 'honey', 'canary'], 48],
  [['matcha', 'botanical', 'forest', 'moss', 'sage', 'meadow', 'jungle', 'mint'], 128],
  [['ocean', 'sea', 'fjord', 'aqua', 'lagoon', 'rain', 'monsoon', 'ice'], 196],
  [['sky', 'denim', 'cobalt', 'night', 'midnight', 'indigo', 'space'], 224],
  [['lavender', 'lilac', 'violet', 'ultraviolet', 'plum', 'orchid', 'dream'], 274],
  [['neon', 'cyber', 'arcade', 'laser', 'synth'], 312],
];

function detectPromptHue(prompt: string, rand: () => number): number {
  const lower = prompt.toLowerCase();
  for (const [words, hue] of KEYWORD_HUES) {
    if (words.some((w) => lower.includes(w))) {
      return (hue + (rand() - 0.5) * 22 + 360) % 360;
    }
  }
  return Math.floor(rand() * 360);
}

function nameFromHsl(h: number, s: number, l: number, vibe: ColorVibe): string {
  const hue = ((h % 360) + 360) % 360;
  let root = 'Ochre';
  if (hue < 15 || hue >= 345) root = l > 72 ? 'Blush' : 'Crimson';
  else if (hue < 38) root = l > 70 ? 'Peach' : 'Terracotta';
  else if (hue < 62) root = l > 74 ? 'Buttercream' : 'Marigold';
  else if (hue < 95) root = l > 70 ? 'Pistachio' : 'Chartreuse';
  else if (hue < 155) root = l > 72 ? 'Mint' : 'Emerald';
  else if (hue < 195) root = l > 72 ? 'Seafoam' : 'Cyan';
  else if (hue < 235) root = l > 72 ? 'Periwinkle' : 'Cobalt';
  else if (hue < 280) root = l > 72 ? 'Lavender' : 'Ultraviolet';
  else if (hue < 325) root = l > 72 ? 'Orchid' : 'Magenta';
  else root = l > 72 ? 'Sakura' : 'Berry';

  if (vibe === 'pastel') {
    const prefix = l > 87 ? 'Cloud' : s < 40 ? 'Powder' : 'Airy';
    return `${prefix} ${root}`;
  }
  if (vibe === 'neon-cyber') {
    const prefix = l < 25 ? 'Void' : s > 85 ? 'Electric' : 'Laser';
    return `${prefix} ${root}`;
  }
  if (vibe === 'hyper-pop') {
    const prefix = l < 35 ? 'Pop Ink' : 'Hyper';
    return `${prefix} ${root}`;
  }
  if (vibe === 'warm-vintage') {
    const prefix = l > 80 ? 'Sun-Bleached' : l < 32 ? 'Sepia' : 'Retro';
    return `${prefix} ${root}`;
  }
  const prefix = l < 24 ? 'Deep' : l > 82 ? 'Luminous' : s > 75 ? 'Vivid' : 'Muted';
  return `${prefix} ${root}`;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'by', 'for', 'of', 'to', 'with',
  'and', 'or', 'under', 'over', 'from', 'into', 'through', 'style', 'scene',
]);

function synthesizePoeticTitle(prompt: string, titlePrefix: string): string {
  const words = prompt
    .replace(/[^\w\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const keywords = words.filter(
    (w) => !STOP_WORDS.has(w.toLowerCase()) && w.length > 1
  );
  const picked = (keywords.length >= 2 ? keywords : words).slice(0, 4);
  const titleCore = picked
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

  if (!titleCore) return titlePrefix || 'Atmospheric Studio Study';
  return titlePrefix ? `${titlePrefix}: ${titleCore}` : titleCore;
}

const ROLE_DIFFERENTIATORS: Record<string, string[]> = {
  Atmosphere: ['Ambient', 'Horizon', 'Mist'],
  Midtone: ['Muted', 'Woven', 'Velvet'],
  'Deep Shadow': ['Midnight', 'Abyssal', 'Obsidian'],
  'Warm Light': ['Golden', 'Radiant', 'Amber'],
  Highlight: ['Luminous', 'Pearl', 'Sunlit'],
  Accent: ['Electric', 'Vivid', 'Signal'],
};

function makeUniqueSwatchName(
  candidate: string,
  role: PaletteColor['role'],
  used: Set<string>
): string {
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  const parts = candidate.split(' ');
  const root = parts[parts.length - 1] || candidate;
  const alts = [
    ...(ROLE_DIFFERENTIATORS[role] || ['Soft', 'Rich', 'Tonal']),
    'Velvet',
    'Dusk',
    'Pure',
    'Mineral',
  ];
  for (const mod of alts) {
    const next = `${mod} ${root}`;
    if (!used.has(next)) {
      used.add(next);
      return next;
    }
  }
  const fallback = `${candidate} (${role.split(' ')[0]})`;
  used.add(fallback);
  return fallback;
}

export const ALL_ROLES: PaletteColor['role'][] = [
  'Atmosphere',
  'Midtone',
  'Deep Shadow',
  'Warm Light',
  'Highlight',
  'Accent',
  'Secondary',
  'Soft Tint',
  'Muted Tone',
  'Deep Accent',
  'Rim Light',
  'Glaze',
];

export function clampSwatchCount(count?: number): number {
  return Math.max(2, Math.min(12, Math.round(count ?? 6)));
}

export function generateProceduralPalette(
  prompt: string,
  vibe: ColorVibe,
  lockedColors: LockedColorInput[] = [],
  swatchCount = 6
): StudioRecipe {
  const targetCount = clampSwatchCount(swatchCount);
  const cleanPrompt = prompt.trim() || 'Studio Color Study';
  const seed = hashString(`${cleanPrompt.toLowerCase()}|${vibe}`);
  const rand = seededRand(seed);

  const baseHue = detectPromptHue(cleanPrompt, rand);
  const harmonyMode = Math.floor(rand() * 3); // 0: analogous, 1: split-comp, 2: triadic

  const hAtmo = baseHue;
  const hMid =
    harmonyMode === 0
      ? baseHue + 24
      : harmonyMode === 1
        ? baseHue + 30
        : baseHue + 120;
  const hShadow =
    harmonyMode === 0 ? baseHue - 24 : baseHue + 210;
  const hWarm =
    harmonyMode === 0
      ? baseHue + 48
      : harmonyMode === 1
        ? baseHue + 150
        : baseHue + 240;
  const hHigh = hWarm + 14;
  const hAccent =
    harmonyMode === 2 ? baseHue + 180 : baseHue + 155 + (rand() - 0.5) * 30;

  let specs: Array<[number, number, number]> = [];
  let brush: BrushConfig;
  let note = '';
  let titlePrefix = '';

  if (vibe === 'pastel') {
    // Airy, high-lightness, low-to-mid saturation dreamy tones (75%-94% L)
    specs = [
      [hAtmo, 36 + rand() * 18, 82 + rand() * 5],
      [hMid, 42 + rand() * 18, 79 + rand() * 6],
      [hShadow, 32 + rand() * 16, 75 + rand() * 4],
      [hWarm, 52 + rand() * 16, 84 + rand() * 5],
      [hHigh, 45 + rand() * 15, 91 + rand() * 3],
      [hAccent, 56 + rand() * 14, 78 + rand() * 6],
    ];
    brush = {
      name: 'Airy Gouache Cloud',
      category: 'Gouache',
      stabilization: 48,
      spacing: 7,
      taper: 44,
      opacity: 88,
      flow: 80,
      grainType: 'watercolor',
      grainScale: 52,
      grainContrast: 46,
    };
    titlePrefix = 'Soft Pastel';
    note = `Float luminous pastel tints across the canvas, keeping values airy between ${Math.round(specs[2][2])}% and ${Math.round(specs[4][2])}% lightness with zero muddy blacks. Use a soft watercolor-textured gouache brush to layer dreamy, powdery transitions.`;
  } else if (vibe === 'hyper-pop') {
    // High-saturation, punchy complementary primaries & vibrant accents (80%-100% S)
    specs = [
      [hAtmo, 84 + rand() * 14, 52 + rand() * 10],
      [hMid, 88 + rand() * 12, 58 + rand() * 10],
      [hShadow, 82 + rand() * 15, 22 + rand() * 8],
      [hWarm, 92 + rand() * 8, 62 + rand() * 10],
      [hHigh, 90 + rand() * 10, 76 + rand() * 8],
      [hAccent, 96 + rand() * 4, 56 + rand() * 8],
    ];
    brush = {
      name: 'Hyper-Pop Marker',
      category: 'Ink',
      stabilization: 62,
      spacing: 5,
      taper: 68,
      opacity: 98,
      flow: 94,
      grainType: 'halftone',
      grainScale: 32,
      grainContrast: 82,
    };
    titlePrefix = 'Hyper-Pop';
    note = `Push chromatic saturation to the limit with bold complementary primaries and crisp graphic shapes. Lay down flat, high-opacity ink planes with halftone tooth for electric pop-art impact.`;
  } else if (vibe === 'neon-cyber') {
    // Electric magenta, cyan, acid lime, and deep ultraviolet
    const uvHue = 264 + rand() * 22;
    specs = [
      [uvHue, 74 + rand() * 16, 22 + rand() * 8],
      [186 + rand() * 14, 92 + rand() * 8, 52 + rand() * 8],
      [uvHue - 10, 80 + rand() * 15, 11 + rand() * 5],
      [318 + rand() * 16, 94 + rand() * 6, 58 + rand() * 8],
      [82 + rand() * 16, 95 + rand() * 5, 68 + rand() * 8],
      [182 + rand() * 12, 98, 62 + rand() * 8],
    ];
    brush = {
      name: 'Neon Cyber Nib',
      category: 'Ink',
      stabilization: 70,
      spacing: 5,
      taper: 78,
      opacity: 96,
      flow: 92,
      grainType: 'halftone',
      grainScale: 28,
      grainContrast: 86,
    };
    titlePrefix = 'Neon Cyber';
    note = `Anchor the scene in deep ultraviolet shadows so electric cyan, magenta, and acid lime slice across edges like wet neon reflections. Strike sharp, tapered ink strokes with crisp halftone grain.`;
  } else if (vibe === 'warm-vintage') {
    // Sun-bleached retro paper, terracotta, mustard, olive
    const vintageBase = 24 + rand() * 24;
    specs = [
      [vintageBase + 18, 34 + rand() * 16, 68 + rand() * 10],
      [78 + rand() * 18, 32 + rand() * 16, 46 + rand() * 8],
      [22 + rand() * 14, 42 + rand() * 14, 20 + rand() * 7],
      [14 + rand() * 14, 62 + rand() * 14, 54 + rand() * 8],
      [44 + rand() * 12, 54 + rand() * 16, 86 + rand() * 6],
      [42 + rand() * 10, 68 + rand() * 14, 58 + rand() * 8],
    ];
    brush = {
      name: 'Retro Dry Gouache',
      category: 'Gouache',
      stabilization: 40,
      spacing: 10,
      taper: 56,
      opacity: 90,
      flow: 78,
      grainType: 'charcoal',
      grainScale: 58,
      grainContrast: 74,
    };
    titlePrefix = 'Warm Vintage';
    note = `Evoke sun-bleached print stock by pairing earthy terracotta and olive midtones against warm, chalky cream highlights. Drag a dry, charcoal-toothed gouache brush so paper grain breathes through every stroke.`;
  } else if (vibe === 'cinematic') {
    // Rich filmic shadow-to-highlight contrast
    specs = [
      [hAtmo, 38 + rand() * 20, 28 + rand() * 10],
      [hMid, 34 + rand() * 20, 48 + rand() * 10],
      [hShadow, 42 + rand() * 18, 12 + rand() * 6],
      [hWarm, 72 + rand() * 18, 58 + rand() * 10],
      [hHigh, 64 + rand() * 20, 88 + rand() * 6],
      [hAccent, 78 + rand() * 16, 56 + rand() * 10],
    ];
    brush = {
      name: 'Filmic Impasto Oil',
      category: 'Oil',
      stabilization: 38,
      spacing: 8,
      taper: 44,
      opacity: 94,
      flow: 84,
      grainType: 'canvas',
      grainScale: 46,
      grainContrast: 66,
    };
    titlePrefix = 'Cinematic';
    note = `Carve dramatic three-dimensional form between deep filmic shadows and a focused warm key light. Block in broad canvas-textured oil planes before placing crisp specular highlights.`;
  } else {
    // Auto (AI) — dynamic seeded harmony based on prompt
    const brightBias = rand() > 0.45;
    specs = [
      [hAtmo, 46 + rand() * 28, brightBias ? 62 + rand() * 14 : 30 + rand() * 12],
      [hMid, 52 + rand() * 26, brightBias ? 54 + rand() * 12 : 46 + rand() * 12],
      [hShadow, 48 + rand() * 24, brightBias ? 22 + rand() * 10 : 12 + rand() * 6],
      [hWarm, 68 + rand() * 24, 62 + rand() * 12],
      [hHigh, 62 + rand() * 26, 86 + rand() * 8],
      [hAccent, 78 + rand() * 18, 56 + rand() * 12],
    ];
    const cats: BrushConfig['category'][] = ['Gouache', 'Watercolor', 'Oil', 'Charcoal', 'Ink'];
    const grains: BrushConfig['grainType'][] = ['canvas', 'watercolor', 'charcoal', 'halftone', 'splatter'];
    const pick = Math.floor(rand() * cats.length);
    brush = {
      name: `${cleanPrompt.split(/\s+/)[0] || 'Studio'} ${cats[pick]}`,
      category: cats[pick],
      stabilization: Math.round(32 + rand() * 40),
      spacing: Math.round(5 + rand() * 7),
      taper: Math.round(38 + rand() * 40),
      opacity: Math.round(82 + rand() * 16),
      flow: Math.round(72 + rand() * 20),
      grainType: grains[pick],
      grainScale: Math.round(34 + rand() * 34),
      grainContrast: Math.round(54 + rand() * 30),
    };
    titlePrefix = '';
    note = `Harmonize ${nameFromHsl(hAtmo, specs[0][1], specs[0][2], vibe).toLowerCase()} atmosphere with ${nameFromHsl(hWarm, specs[3][1], specs[3][2], vibe).toLowerCase()} key light and crisp ${nameFromHsl(hAccent, specs[5][1], specs[5][2], vibe).toLowerCase()} accents. Build expressive planes with a ${brush.category.toLowerCase()} brush tuned to ${brush.grainType} texture.`;
  }

  // Extend up to 12 harmonious variations if targetCount > 6
  const extendedSpecs: Array<[number, number, number]> = [
    ...specs,
    [hMid + 35, Math.min(95, specs[1][1] * 0.9), Math.min(92, specs[1][2] + 8)],
    [hAtmo + 18, Math.max(20, specs[0][1] * 0.85), Math.min(94, specs[0][2] + 16)],
    [hShadow + 15, Math.max(15, specs[2][1] * 0.7), Math.min(60, specs[2][2] + 18)],
    [hAccent + 24, Math.min(98, specs[5][1] * 1.05), Math.max(24, specs[5][2] - 14)],
    [hWarm - 14, Math.min(95, specs[3][1]), Math.min(92, specs[3][2] + 12)],
    [hAccent - 30, Math.max(25, specs[5][1] * 0.8), Math.min(82, specs[5][2] + 10)],
  ];

  const usedNames = new Set<string>();
  const palette: PaletteColor[] = ALL_ROLES.slice(0, targetCount).map((role, idx) => {
    const locked = lockedColors.find((l) => l.index === idx);
    if (locked) {
      usedNames.add(locked.name);
      return { hex: locked.hex, name: locked.name, role };
    }
    const [h, s, l] = extendedSpecs[idx];
    const uniqueName = makeUniqueSwatchName(
      nameFromHsl(h, s, l, vibe),
      role,
      usedNames
    );
    return {
      hex: hslToHex(h, s, l),
      name: uniqueName,
      role,
    };
  });

  const canvasBackground =
    vibe === 'pastel'
      ? '#121318'
      : vibe === 'neon-cyber'
        ? '#F7F5F0'
        : computeContrastCanvasBackground(palette);

  const title = synthesizePoeticTitle(cleanPrompt, titlePrefix);

  return {
    title,
    artDirectionNote: note,
    palette,
    brush,
    canvasBackground,
    isMock: true,
  };
}

export function forgeProceduralBrush(brushPrompt: string): BrushConfig {
  const lower = brushPrompt.toLowerCase();
  const rand = seededRand(hashString(lower || 'custom-brush'));

  if (lower.includes('splatter') || lower.includes('spatter') || lower.includes('spray') || lower.includes('graffiti')) {
    return {
      name: brushPrompt.trim().slice(0, 28) || 'Spatter Graffiti Spray',
      category: 'Ink',
      stabilization: 24,
      spacing: 14,
      taper: 20,
      opacity: 92,
      flow: 88,
      grainType: 'splatter',
      grainScale: 58,
      grainContrast: 86,
      scatter: 72,
    };
  }

  if (lower.includes('sumi') || lower.includes('manga') || lower.includes('nib') || lower.includes('ink')) {
    const isDry = lower.includes('dry') || lower.includes('sumi');
    return {
      name: brushPrompt.trim().slice(0, 28) || (isDry ? 'Dry Sumi Ink' : 'Fine Manga Nib'),
      category: 'Ink',
      stabilization: isDry ? 46 : 80,
      spacing: isDry ? 6 : 3,
      taper: isDry ? 74 : 92,
      opacity: 98,
      flow: isDry ? 76 : 96,
      grainType: isDry ? 'charcoal' : 'halftone',
      grainScale: isDry ? 44 : 24,
      grainContrast: isDry ? 84 : 90,
      scatter: 0,
    };
  }

  if (lower.includes('pastel') || lower.includes('charcoal') || lower.includes('chalk') || lower.includes('rough')) {
    return {
      name: brushPrompt.trim().slice(0, 28) || 'Rough Pastel Stick',
      category: 'Charcoal',
      stabilization: 36,
      spacing: 7,
      taper: 48,
      opacity: 90,
      flow: 82,
      grainType: 'charcoal',
      grainScale: 62,
      grainContrast: 80,
      scatter: 6,
    };
  }

  if (lower.includes('watercolor') || lower.includes('wash') || lower.includes('wet')) {
    return {
      name: brushPrompt.trim().slice(0, 28) || 'Wet Edge Watercolor',
      category: 'Watercolor',
      stabilization: 38,
      spacing: 6,
      taper: 52,
      opacity: 72,
      flow: 66,
      grainType: 'watercolor',
      grainScale: 56,
      grainContrast: 58,
      scatter: 4,
    };
  }

  const cats: BrushConfig['category'][] = ['Gouache', 'Oil', 'Charcoal', 'Watercolor', 'Ink'];
  const grains: BrushConfig['grainType'][] = ['canvas', 'charcoal', 'watercolor', 'halftone', 'splatter'];
  const idx = Math.floor(rand() * cats.length);
  return {
    name: brushPrompt.trim().slice(0, 28) || 'Custom Studio Brush',
    category: cats[idx],
    stabilization: Math.round(30 + rand() * 48),
    spacing: Math.round(4 + rand() * 10),
    taper: Math.round(35 + rand() * 50),
    opacity: Math.round(80 + rand() * 18),
    flow: Math.round(72 + rand() * 24),
    grainType: grains[idx],
    grainScale: Math.round(32 + rand() * 42),
    grainContrast: Math.round(58 + rand() * 32),
    scatter: grains[idx] === 'splatter' ? 65 : 0,
  };
}
