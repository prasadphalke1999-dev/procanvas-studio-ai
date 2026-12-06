import { StudioRecipe } from '../types/studio';

export const INSPIRATION_CHIPS = [
  'Anime character portrait',
  'Warm sunset landscape',
  'Botanical watercolor',
  'Soft pastel UI',
  'Cyberpunk neon',
];

export const STARTER_RECIPES: StudioRecipe[] = [
  {
    title: '90s Anime Golden Hour Rooftop',
    artDirectionNote:
      'Bathe the concrete parapet in warm sunset amber while letting twilight violet shadows pool beneath the water tank. Use a toothy gouache brush with gentle taper for crisp cel-inspired planes and crimson rim-light accents.',
    palette: [
      { hex: '#2B2542', name: 'Twilight Violet', role: 'Atmosphere' },
      { hex: '#6F5878', name: 'Dusty Mauve', role: 'Midtone' },
      { hex: '#141221', name: 'Ink Indigo', role: 'Deep Shadow' },
      { hex: '#E88B4B', name: 'Sunset Amber', role: 'Warm Light' },
      { hex: '#FFE1A8', name: 'Golden Cream', role: 'Highlight' },
      { hex: '#E0485A', name: 'Crimson Rim', role: 'Accent' },
    ],
    brush: {
      name: 'Cel Gouache Flat',
      category: 'Gouache',
      shapeType: 'round',
      stabilization: 48,
      spacing: 8,
      taper: 42,
      opacity: 92,
      flow: 84,
      grainType: 'canvas',
      grainScale: 44,
      grainContrast: 62,
      colorJitter: 6,
    },
    canvasBackground: '#111216',
  },
  {
    title: 'Monsoon Tungsten & Wet Asphalt',
    artDirectionNote:
      'Contrast slick, rain-darkened slate reflections with pools of incandescent amber spilling from roadside tea stalls. Lay down broad, wet-edged watercolor washes first, then flick crisp specular highlights across puddle ripples.',
    palette: [
      { hex: '#1C2836', name: 'Monsoon Slate', role: 'Atmosphere' },
      { hex: '#384D5E', name: 'Wet Asphalt', role: 'Midtone' },
      { hex: '#0C1118', name: 'Midnight Drain', role: 'Deep Shadow' },
      { hex: '#F29F3D', name: 'Tungsten Stall', role: 'Warm Light' },
      { hex: '#FFF0C2', name: 'Raindrop Glint', role: 'Highlight' },
      { hex: '#3EE6C8', name: 'Rickshaw Teal', role: 'Accent' },
    ],
    brush: {
      name: 'Wet Asphalt Wash',
      category: 'Watercolor',
      shapeType: 'cloud',
      stabilization: 32,
      spacing: 6,
      taper: 55,
      opacity: 76,
      flow: 68,
      grainType: 'watercolor',
      grainScale: 58,
      grainContrast: 54,
      colorJitter: 8,
    },
    canvasBackground: '#F7F5F0',
  },
  {
    title: 'Dry Gouache Botanical Study',
    artDirectionNote:
      'Keep the paper tooth breathing through opaque sage and ochre strokes, letting warm sunlight graze the curled leaf edges. Drag a high-contrast charcoal-textured gouache brush with minimal flow for crisp botanical veins.',
    palette: [
      { hex: '#D8D2C5', name: 'Warm Cotton', role: 'Atmosphere' },
      { hex: '#7A8C6E', name: 'Pressed Sage', role: 'Midtone' },
      { hex: '#283325', name: 'Forest Umber', role: 'Deep Shadow' },
      { hex: '#D4A359', name: 'Ochre Pollen', role: 'Warm Light' },
      { hex: '#F7F3E8', name: 'Chalk Petal', role: 'Highlight' },
      { hex: '#C95B4B', name: 'Terracotta Bud', role: 'Accent' },
    ],
    brush: {
      name: 'Dry Bristle Gouache',
      category: 'Gouache',
      shapeType: 'bristle',
      stabilization: 40,
      spacing: 10,
      taper: 64,
      opacity: 88,
      flow: 74,
      grainType: 'charcoal',
      grainScale: 62,
      grainContrast: 78,
      colorJitter: 10,
    },
    canvasBackground: '#121318',
  },
  {
    title: 'Nordic Winter Dusk',
    artDirectionNote:
      'Let glacial periwinkle dominate the midtones while a single band of rose-gold alpenglow kisses the highest ridge. Blend heavy oil strokes with canvas tooth to capture crisp snowdrifts against still, dark water.',
    palette: [
      { hex: '#49617D', name: 'Fjord Mist', role: 'Atmosphere' },
      { hex: '#7C93AD', name: 'Glacial Slate', role: 'Midtone' },
      { hex: '#111926', name: 'Abyssal Pine', role: 'Deep Shadow' },
      { hex: '#E89D86', name: 'Alpenglow Rose', role: 'Warm Light' },
      { hex: '#F0F5FA', name: 'Fresh Powder', role: 'Highlight' },
      { hex: '#59C3C3', name: 'Iceberg Core', role: 'Accent' },
    ],
    brush: {
      name: 'Nordic Impasto Oil',
      category: 'Oil',
      shapeType: 'chisel',
      stabilization: 36,
      spacing: 8,
      taper: 38,
      opacity: 94,
      flow: 82,
      grainType: 'canvas',
      grainScale: 52,
      grainContrast: 66,
      colorJitter: 6,
    },
    canvasBackground: '#F7F5F0',
  },
];

export const DEFAULT_STUDIO_RECIPE: StudioRecipe = STARTER_RECIPES[0];

export function getRandomStarterRecipe(): StudioRecipe {
  const idx = Math.floor(Math.random() * STARTER_RECIPES.length);
  return STARTER_RECIPES[idx];
}
