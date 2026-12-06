import {
  BrushConfig,
  ColorVibe,
  LockedColorInput,
  StudioRecipe,
} from '../types/studio';
import { extractImageLight } from './extractImageLight';
import {
  clampSwatchCount,
  computeContrastCanvasBackground,
  forgeProceduralBrush,
  generateProceduralPalette,
} from './proceduralPalette';

interface GenerateRequest {
  prompt: string;
  vibe?: ColorVibe;
  swatchCount?: number;
  imageBase64?: string | null;
  lockedColors?: LockedColorInput[];
}

export async function generateStudioRecipe(
  payload: GenerateRequest
): Promise<StudioRecipe> {
  const vibe: ColorVibe = payload.vibe || 'auto';
  const swatchCount = clampSwatchCount(payload.swatchCount);

  try {
    const res = await fetch('/.netlify/functions/generate-studio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, vibe, swatchCount }),
    });

    if (res.ok) {
      const data = (await res.json()) as StudioRecipe;
      if (data.isMock) {
        if (payload.imageBase64) {
          const imgRecipe = await extractImageLight(
            payload.imageBase64,
            payload.prompt,
            payload.lockedColors,
            swatchCount
          );
          return {
            ...imgRecipe,
            canvasBackground: computeContrastCanvasBackground(imgRecipe.palette),
          };
        }
        return generateProceduralPalette(
          payload.prompt,
          vibe,
          payload.lockedColors,
          swatchCount
        );
      }
      return {
        ...data,
        canvasBackground:
          data.canvasBackground || computeContrastCanvasBackground(data.palette),
      };
    }

    if (res.status === 404) {
      return localFallback(payload, vibe, swatchCount);
    }

    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to generate studio recipe');
  } catch (err) {
    if (err instanceof TypeError) {
      return localFallback(payload, vibe, swatchCount);
    }
    throw err;
  }
}

export async function generateCustomBrush(
  brushPrompt: string
): Promise<BrushConfig> {
  try {
    const res = await fetch('/.netlify/functions/generate-studio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'brush', prompt: brushPrompt }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.isMock || !data.brush) {
        return forgeProceduralBrush(brushPrompt);
      }
      return data.brush as BrushConfig;
    }

    return forgeProceduralBrush(brushPrompt);
  } catch {
    return forgeProceduralBrush(brushPrompt);
  }
}

async function localFallback(
  payload: GenerateRequest,
  vibe: ColorVibe,
  swatchCount: number
): Promise<StudioRecipe> {
  if (payload.imageBase64) {
    const imgRecipe = await extractImageLight(
      payload.imageBase64,
      payload.prompt,
      payload.lockedColors,
      swatchCount
    );
    return {
      ...imgRecipe,
      canvasBackground: computeContrastCanvasBackground(imgRecipe.palette),
    };
  }
  return generateProceduralPalette(
    payload.prompt,
    vibe,
    payload.lockedColors,
    swatchCount
  );
}
