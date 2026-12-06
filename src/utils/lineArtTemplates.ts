export type LineArtId =
  | 'none'
  | 'anime-portrait'
  | 'stylized-landscape'
  | 'botanical-study'
  | 'custom';

export interface LineArtTemplateMeta {
  id: Exclude<LineArtId, 'none' | 'custom'>;
  label: string;
  src: string;
}

export const LINE_ART_TEMPLATES: Array<{ id: LineArtId; label: string; src?: string }> = [
  { id: 'none', label: 'None (Freehand)' },
  {
    id: 'anime-portrait',
    label: 'Anime Portrait',
    src: '/lineart/anime-portrait.png',
  },
  {
    id: 'stylized-landscape',
    label: 'Stylized Landscape',
    src: '/lineart/stylized-landscape.png',
  },
  {
    id: 'botanical-study',
    label: 'Botanical Study',
    src: '/lineart/botanical-study.png',
  },
];

export interface ProcessedLineArt {
  id: LineArtId;
  name: string;
  darkUrl: string; // #16171B @ 90% opacity for Cotton Rag & Toning Grey
  lightUrl: string; // #EAECEF @ 88% opacity for Obsidian
  grisailleUrl: string; // Soft ambient-occlusion / form-shading underpainting pass
}

const processedCache = new Map<string, ProcessedLineArt>();

function extractInkAndGrisaille(
  img: HTMLImageElement,
  id: LineArtId,
  name: string
): ProcessedLineArt {
  const maxDim = 1400;
  let w = img.width || 800;
  let h = img.height || 500;
  if (w > maxDim || h > maxDim) {
    const r = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * r);
    h = Math.round(h * r);
  }

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const sCtx = srcCanvas.getContext('2d');
  if (!sCtx) {
    throw new Error('Canvas 2D context unavailable');
  }
  sCtx.drawImage(img, 0, 0, w, h);
  const srcData = sCtx.getImageData(0, 0, w, h);
  const px = srcData.data;

  // Detect whether image already has meaningful alpha transparency
  let transparentCount = 0;
  for (let i = 3; i < px.length; i += 16) {
    if (px[i] < 240) transparentCount++;
  }
  const hasAlpha = transparentCount > (px.length / 16) * 0.12;

  const darkCanvas = document.createElement('canvas');
  darkCanvas.width = w;
  darkCanvas.height = h;
  const dCtx = darkCanvas.getContext('2d')!;
  const dImg = dCtx.createImageData(w, h);

  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = w;
  lightCanvas.height = h;
  const lCtx = lightCanvas.getContext('2d')!;
  const lImg = lCtx.createImageData(w, h);

  // Raw ink mask for generating blurred ambient-occlusion grisaille pass
  const aoSource = document.createElement('canvas');
  aoSource.width = w;
  aoSource.height = h;
  const aoSrcCtx = aoSource.getContext('2d')!;
  const aoImg = aoSrcCtx.createImageData(w, h);

  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    let rawAlpha: number;
    if (hasAlpha) {
      rawAlpha = px[i + 3];
    } else {
      rawAlpha = Math.max(0, Math.min(255, Math.round((245 - lum) * 1.4)));
    }

    // Rich sumi charcoal (#16171B) at 90% opacity
    dImg.data[i] = 22;
    dImg.data[i + 1] = 23;
    dImg.data[i + 2] = 27;
    dImg.data[i + 3] = Math.round(rawAlpha * 0.9);

    // Luminous warm white (#EAECEF) at 88% opacity
    lImg.data[i] = 234;
    lImg.data[i + 1] = 236;
    lImg.data[i + 2] = 239;
    lImg.data[i + 3] = Math.round(rawAlpha * 0.88);

    // AO shadow source
    aoImg.data[i] = 24;
    aoImg.data[i + 1] = 24;
    aoImg.data[i + 2] = 30;
    aoImg.data[i + 3] = Math.round(rawAlpha * 0.45);
  }

  dCtx.putImageData(dImg, 0, 0);
  lCtx.putImageData(lImg, 0, 0);
  aoSrcCtx.putImageData(aoImg, 0, 0);

  // Build soft blurred Grisaille Form-Shading pass (ambient occlusion + 3D directional falloff)
  const grisailleCanvas = document.createElement('canvas');
  grisailleCanvas.width = w;
  grisailleCanvas.height = h;
  const gCtx = grisailleCanvas.getContext('2d')!;

  // Soft directional key-light gradient (top-left lit, bottom-right shaded)
  const formGrad = gCtx.createLinearGradient(0, 0, w, h);
  formGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  formGrad.addColorStop(0.5, 'rgba(128, 128, 136, 0.08)');
  formGrad.addColorStop(1, 'rgba(16, 18, 24, 0.34)');
  gCtx.fillStyle = formGrad;
  gCtx.fillRect(0, 0, w, h);

  // Blurred ambient occlusion halo around ink contours
  gCtx.save();
  gCtx.filter = 'blur(10px)';
  gCtx.drawImage(aoSource, 3, 5);
  gCtx.restore();

  return {
    id,
    name,
    darkUrl: darkCanvas.toDataURL('image/png'),
    lightUrl: lightCanvas.toDataURL('image/png'),
    grisailleUrl: grisailleCanvas.toDataURL('image/png'),
  };
}

export async function loadBuiltinLineArt(
  id: Exclude<LineArtId, 'none' | 'custom'>
): Promise<ProcessedLineArt> {
  const cached = processedCache.get(id);
  if (cached) return cached;

  const meta = LINE_ART_TEMPLATES.find((t) => t.id === id);
  if (!meta?.src) {
    throw new Error('Line art template not found');
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Missing ${meta.src}`));
    el.src = meta.src!;
  });

  const processed = extractInkAndGrisaille(img, id, meta.label);
  processedCache.set(id, processed);
  return processed;
}

export function processCustomLineArt(file: File): Promise<ProcessedLineArt> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read sketch file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        try {
          resolve(extractInkAndGrisaille(img, 'custom', file.name));
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
