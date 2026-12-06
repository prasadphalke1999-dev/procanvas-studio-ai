export type PaletteRole =
  | 'Atmosphere'
  | 'Midtone'
  | 'Deep Shadow'
  | 'Warm Light'
  | 'Highlight'
  | 'Accent'
  | 'Secondary'
  | 'Soft Tint'
  | 'Muted Tone'
  | 'Deep Accent'
  | 'Rim Light'
  | 'Glaze';

export interface PaletteColor {
  hex: string;
  name: string;
  role: PaletteRole;
}

export type BrushCategory = 'Ink' | 'Charcoal' | 'Gouache' | 'Watercolor' | 'Oil';

export type BrushShape = 'round' | 'chisel' | 'bristle' | 'ink-nib' | 'cloud';

export type GrainType = 'charcoal' | 'watercolor' | 'halftone' | 'canvas' | 'splatter';

export interface BrushConfig {
  name: string;
  category: BrushCategory;
  shapeType?: BrushShape;
  stabilization: number; // 0 - 100
  spacing: number; // 1 - 50
  taper: number; // 0 - 100
  opacity: number; // 10 - 100
  flow: number; // 10 - 100
  grainType: GrainType;
  grainScale: number; // 10 - 100
  grainContrast: number; // 10 - 100
  scatter?: number; // 0 - 100
  colorJitter?: number; // 0 - 50
}

export type ColorVibe =
  | 'auto'
  | 'pastel'
  | 'hyper-pop'
  | 'neon-cyber'
  | 'cinematic'
  | 'warm-vintage';

export interface StudioRecipe {
  title: string;
  artDirectionNote: string;
  palette: PaletteColor[];
  brush: BrushConfig;
  canvasBackground?: string;
  isMock?: boolean;
}

export interface LockedColorInput {
  index: number;
  hex: string;
  name: string;
  role: PaletteRole;
}
