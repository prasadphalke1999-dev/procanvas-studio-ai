import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Undo2,
  Trash2,
  SlidersHorizontal,
  Wand2,
  BookmarkPlus,
  Loader2,
  Play,
  Square,
  Download,
  Layers,
  ImagePlus,
  Sparkles,
} from 'lucide-react';
import {
  BrushConfig,
  BrushShape,
  GrainType,
  PaletteColor,
} from '../types/studio';
import { buildTintedBrushDab } from '../utils/brushGrain';
import { jitterHexColor } from '../utils/colorMix';
import {
  LINE_ART_TEMPLATES,
  LineArtId,
  loadBuiltinLineArt,
  processCustomLineArt,
  ProcessedLineArt,
} from '../utils/lineArtTemplates';

type StudioGround = 'obsidian' | 'grey' | 'cotton';

const STUDIO_GROUNDS: Array<{ id: StudioGround; label: string; hex: string }> = [
  { id: 'obsidian', label: 'Obsidian', hex: '#111216' },
  { id: 'grey', label: 'Toning Grey', hex: '#6E7178' },
  { id: 'cotton', label: 'Cotton Rag', hex: '#F3EFE6' },
];

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return a + diff * t;
}
const BRUSH_PRESET_CHIPS = [
  'Dry Sumi Ink',
  'Spatter Graffiti Spray',
  'Wet Edge Watercolor',
  'Fine Manga Nib',
];

const SHAPE_OPTIONS: Array<{ id: BrushShape; label: string }> = [
  { id: 'round', label: 'Round' },
  { id: 'chisel', label: 'Chisel' },
  { id: 'bristle', label: 'Bristle' },
  { id: 'ink-nib', label: 'Ink Nib' },
  { id: 'cloud', label: 'Cloud' },
];

const GRAIN_TYPES: GrainType[] = [
  'charcoal',
  'watercolor',
  'halftone',
  'canvas',
  'splatter',
];

interface RecordedPoint {
  x: number;
  y: number;
  pressure: number;
  t: number;
}

interface RecordedStroke {
  color: string;
  brushSize: number;
  brush: BrushConfig;
  points: RecordedPoint[];
}

interface BrushScratchpadProps {
  brush: BrushConfig;
  savedBrushes: BrushConfig[];
  onBrushChange: (updated: BrushConfig) => void;
  onForgeBrush: (brushPrompt: string) => void;
  onSaveBrush: (brush: BrushConfig) => void;
  isForgingBrush: boolean;
  grainCanvas: HTMLCanvasElement | null;
  shapeCanvas: HTMLCanvasElement | null;
  palette: PaletteColor[];
  activeColor: string;
  canvasBackground?: string;
  valueCheck: boolean;
  sketchTitle: string;
  onSelectColor: (hex: string) => void;
  onNotify?: (msg: string) => void;
}

export const BrushScratchpad: React.FC<BrushScratchpadProps> = ({
  brush,
  savedBrushes,
  onBrushChange,
  onForgeBrush,
  onSaveBrush,
  isForgingBrush,
  grainCanvas,
  shapeCanvas,
  palette,
  activeColor,
  canvasBackground,
  valueCheck,
  sketchTitle,
  onSelectColor,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grainPreviewRef = useRef<HTMLCanvasElement>(null);
  const shapePreviewRef = useRef<HTMLCanvasElement>(null);
  const lineArtFileRef = useRef<HTMLInputElement>(null);

  const [brushSize, setBrushSize] = useState(28);
  const [showInspector, setShowInspector] = useState(false);
  const [showBrushForge, setShowBrushForge] = useState(false);
  const [brushPrompt, setBrushPrompt] = useState('');
  const [studioGround, setStudioGround] = useState<StudioGround>('obsidian');
  const [hasDrawn, setHasDrawn] = useState(false);
  const [hasUntouchedDemoStroke, setHasUntouchedDemoStroke] = useState(true);
  const [lineArtId, setLineArtId] = useState<LineArtId>('none');
  const [customLineArt, setCustomLineArt] = useState<ProcessedLineArt | null>(null);
  const [builtinLineArt, setBuiltinLineArt] = useState<ProcessedLineArt | null>(null);
  const [lineArtMissing, setLineArtMissing] = useState(false);
  const [formGuide, setFormGuide] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [recordedCount, setRecordedCount] = useState(0);

  useEffect(() => {
    if (lineArtId === 'none' || lineArtId === 'custom') {
      setBuiltinLineArt(null);
      setLineArtMissing(false);
      return;
    }
    let cancelled = false;
    setLineArtMissing(false);
    loadBuiltinLineArt(lineArtId)
      .then((processed) => {
        if (!cancelled) {
          setBuiltinLineArt(processed);
          setLineArtMissing(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBuiltinLineArt(null);
          setLineArtMissing(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lineArtId]);

  const historyRef = useRef<ImageData[]>([]);
  const recordedStrokesRef = useRef<RecordedStroke[]>([]);
  const activeStrokeRef = useRef<RecordedStroke | null>(null);
  const replayRafRef = useRef<number | null>(null);

  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number; pressure: number } | null>(null);
  const smoothPointRef = useRef<{ x: number; y: number } | null>(null);
  const smoothAngleRef = useRef<number | null>(null);
  const strokeGrainOffsetRef = useRef<{ ox: number; oy: number }>({ ox: 0, oy: 0 });
  const dabCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  useEffect(() => {
    if (!canvasBackground) return;
    setStudioGround(canvasBackground === '#F7F5F0' ? 'cotton' : 'obsidian');
  }, [canvasBackground]);

  const paperBg =
    STUDIO_GROUNDS.find((g) => g.id === studioGround)?.hex || '#111216';

  const isLightOrMidPaper = studioGround !== 'obsidian';

  // Sync Shape & Grain thumbnails
  useEffect(() => {
    if (grainCanvas && grainPreviewRef.current) {
      const pCtx = grainPreviewRef.current.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, 64, 64);
        pCtx.drawImage(grainCanvas, 0, 0, 64, 64);
      }
    }
    if (shapeCanvas && shapePreviewRef.current) {
      const sCtx = shapePreviewRef.current.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, 64, 64);
        sCtx.drawImage(shapeCanvas, 0, 0, 64, 64);
      }
    }
    dabCacheRef.current.clear();
  }, [grainCanvas, shapeCanvas]);

  const getDab = useCallback(
    (
      color: string,
      pressure = 0.75,
      grainOffset: { ox: number; oy: number } = { ox: 0, oy: 0 },
      gCanvas: HTMLCanvasElement | null = grainCanvas,
      sCanvas: HTMLCanvasElement | null = shapeCanvas,
      bCfg: BrushConfig = brush
    ): HTMLCanvasElement | null => {
      if (!gCanvas) return null;
      // Quantize pressure to 4 dry-brush levels & offset to 8 organic phases for 60fps caching
      const pBucket = Math.max(0.25, Math.min(1, Math.round(pressure * 4) / 4));
      const oxBucket = Math.floor((grainOffset.ox % 256) / 32) * 32;
      const oyBucket = Math.floor((grainOffset.oy % 256) / 32) * 32;
      const key = `${color}-${bCfg.shapeType || 'round'}-${bCfg.grainType}-${bCfg.grainScale}-${bCfg.grainContrast}-${pBucket}-${oxBucket}-${oyBucket}`;
      const cached = dabCacheRef.current.get(key);
      if (cached) return cached;
      const dab = buildTintedBrushDab(
        gCanvas,
        color,
        96,
        sCanvas,
        pBucket,
        { ox: oxBucket, oy: oyBucket }
      );
      if (dabCacheRef.current.size > 96) {
        dabCacheRef.current.clear();
      }
      dabCacheRef.current.set(key, dab);
      return dab;
    },
    [grainCanvas, shapeCanvas, brush]
  );

  const drawSampleStroke = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const warm = palette[3]?.hex || '#E88B4B';
      const accent = palette[5]?.hex || palette[palette.length - 1]?.hex || '#FF5E7E';
      const dab1 = getDab(warm);
      const dab2 = getDab(accent);
      if (!dab1 || !dab2) return;

      const steps = 95;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = w * 0.14 + t * (w * 0.72);
        const y = h * 0.52 + Math.sin(t * Math.PI * 2.1) * (h * 0.16);
        const taperEnv = Math.sin(t * Math.PI);
        const size = 14 + taperEnv * 36 * (0.45 + (brush.taper / 100) * 0.55);
        ctx.globalAlpha = (brush.opacity / 100) * (brush.flow / 100) * 0.45;
        ctx.drawImage(t > 0.6 ? dab2 : dab1, x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
    [palette, brush.taper, brush.opacity, brush.flow, getDab]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!hasDrawn && hasUntouchedDemoStroke) {
      ctx.clearRect(0, 0, w, h);
      drawSampleStroke(ctx, w, h);
    }
  }, [hasDrawn, hasUntouchedDemoStroke, drawSampleStroke]);

  useEffect(() => {
    return () => {
      if (replayRafRef.current !== null) {
        cancelAnimationFrame(replayRafRef.current);
      }
    };
  }, []);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pointerType === 'mouse' ? 0.65 : Math.max(0.12, e.pressure || 0.5),
    };
  };

  const stampSegment = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      x0: number,
      y0: number,
      p0: number,
      x1: number,
      y1: number,
      p1: number,
      strokeColor: string,
      strokeSize: number,
      strokeBrush: BrushConfig
    ) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      const taperFactor = strokeBrush.taper / 100;
      const avgP = (p0 + p1) * 0.5;
      const avgSize = strokeSize * (1 - taperFactor * 0.55 + avgP * taperFactor * 0.85);
      // Tight 4%-6% spacing relative to tapered size so stroke ends never show overlapping circles
      const spacingRatio = Math.max(0.04, Math.min(0.06, (strokeBrush.spacing / 100) * 0.45));
      const stepPx = Math.max(0.8, spacingRatio * avgSize);
      const steps = Math.max(1, Math.ceil(dist / stepPx));

      const baseAlpha = (strokeBrush.opacity / 100) * (strokeBrush.flow / 100) * 0.65;
      const isSplatter = strokeBrush.grainType === 'splatter';
      const scatterAmt =
        strokeBrush.scatter !== undefined
          ? strokeBrush.scatter
          : isSplatter
            ? 65
            : 0;
      const jitterAmt = strokeBrush.colorJitter ?? 0;

      const shapeType = strokeBrush.shapeType || 'round';
      const isDirectional =
        shapeType === 'chisel' ||
        shapeType === 'bristle' ||
        shapeType === 'ink-nib';
      let strokeAngle = smoothAngleRef.current ?? 0;
      if (isDirectional && dist > 0.5) {
        const targetAngle = Math.atan2(dy, dx);
        strokeAngle =
          smoothAngleRef.current === null
            ? targetAngle
            : lerpAngle(smoothAngleRef.current, targetAngle, 0.35);
        smoothAngleRef.current = strokeAngle;
      }

      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        let x = x0 + dx * t;
        let y = y0 + dy * t;
        const p = p0 + (p1 - p0) * t;
        let size = strokeSize * (1 - taperFactor * 0.55 + p * taperFactor * 0.85);

        const dabHex =
          jitterAmt > 0 ? jitterHexColor(strokeColor, jitterAmt) : strokeColor;
        const stampOffset = {
          ox: (strokeGrainOffsetRef.current.ox + i * 37) % 256,
          oy: (strokeGrainOffsetRef.current.oy + i * 53) % 256,
        };
        const dab = getDab(dabHex, p, stampOffset);
        if (!dab) continue;

        if (isSplatter || scatterAmt > 0) {
          const radiusSpread = (scatterAmt / 100) * strokeSize * 1.45;
          const angle = Math.random() * Math.PI * 2;
          const distOffset = Math.random() * radiusSpread;
          x += Math.cos(angle) * distOffset;
          y += Math.sin(angle) * distOffset;
          size *= 0.45 + Math.random() * 1.05;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.random() * Math.PI * 2);
          ctx.globalAlpha = Math.max(0.12, Math.min(1, baseAlpha * (0.65 + p * 0.35)));
          ctx.drawImage(dab, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else if (isDirectional) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(strokeAngle);
          ctx.globalAlpha = Math.max(0.08, Math.min(1, baseAlpha * (0.65 + p * 0.35)));
          ctx.drawImage(dab, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          ctx.globalAlpha = Math.max(0.08, Math.min(1, baseAlpha * (0.65 + p * 0.35)));
          ctx.drawImage(dab, x - size / 2, y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    },
    [getDab]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReplaying) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [...historyRef.current.slice(-19), snapshot];

    if (!hasDrawn) {
      setHasDrawn(true);
    }
    if (hasUntouchedDemoStroke) {
      setHasUntouchedDemoStroke(false);
    }

    const pt = getLocalCoords(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    smoothPointRef.current = { x: pt.x, y: pt.y };
    smoothAngleRef.current = null;
    strokeGrainOffsetRef.current = {
      ox: Math.floor(Math.random() * 256),
      oy: Math.floor(Math.random() * 256),
    };

    activeStrokeRef.current = {
      color: activeColor,
      brushSize,
      brush: { ...brush },
      points: [{ x: pt.x, y: pt.y, pressure: pt.pressure, t: performance.now() }],
    };

    stampSegment(
      ctx,
      pt.x,
      pt.y,
      pt.pressure,
      pt.x + 0.1,
      pt.y + 0.1,
      pt.pressure,
      activeColor,
      brushSize,
      brush
    );
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current || !smoothPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const raw = getLocalCoords(e);
    const alpha = 1 - (brush.stabilization / 100) * 0.82;
    const sx = smoothPointRef.current.x + (raw.x - smoothPointRef.current.x) * alpha;
    const sy = smoothPointRef.current.y + (raw.y - smoothPointRef.current.y) * alpha;
    smoothPointRef.current = { x: sx, y: sy };

    activeStrokeRef.current?.points.push({
      x: sx,
      y: sy,
      pressure: raw.pressure,
      t: performance.now(),
    });

    stampSegment(
      ctx,
      lastPointRef.current.x,
      lastPointRef.current.y,
      lastPointRef.current.pressure,
      sx,
      sy,
      raw.pressure,
      activeColor,
      brushSize,
      brush
    );

    lastPointRef.current = { x: sx, y: sy, pressure: raw.pressure };
  };

  const handlePointerUp = () => {
    if (activeStrokeRef.current && activeStrokeRef.current.points.length > 0) {
      recordedStrokesRef.current.push(activeStrokeRef.current);
      setRecordedCount(recordedStrokesRef.current.length);
    }
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    smoothPointRef.current = null;
  };

  const handleUndo = () => {
    if (isReplaying) return;
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = historyRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    if (recordedStrokesRef.current.length > 0) {
      recordedStrokesRef.current.pop();
      setRecordedCount(recordedStrokesRef.current.length);
    }
  };

  const handleClear = () => {
    if (isReplaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [...historyRef.current.slice(-19), snapshot];
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    recordedStrokesRef.current = [];
    setRecordedCount(0);
    setHasDrawn(true);
    setHasUntouchedDemoStroke(false);
  };

  const clearDemoStrokeIfUntouched = () => {
    if (!hasUntouchedDemoStroke) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    }
    historyRef.current = [];
    recordedStrokesRef.current = [];
    setRecordedCount(0);
    setHasDrawn(true);
    setHasUntouchedDemoStroke(false);
  };

  const handleReplay = () => {
    if (isReplaying) {
      if (replayRafRef.current !== null) cancelAnimationFrame(replayRafRef.current);
      setIsReplaying(false);
      return;
    }
    const strokes = recordedStrokesRef.current;
    const canvas = canvasRef.current;
    if (!canvas || strokes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    setIsReplaying(true);
    let sIdx = 0;
    let pIdx = 0;

    const stepFrame = () => {
      // 3x speed: render up to 3 segments per animation frame
      let segmentsDrawn = 0;
      while (sIdx < strokes.length && segmentsDrawn < 3) {
        const stroke = strokes[sIdx];
        if (pIdx === 0 && stroke.points.length > 0) {
          const pt = stroke.points[0];
          stampSegment(
            ctx,
            pt.x,
            pt.y,
            pt.pressure,
            pt.x + 0.1,
            pt.y + 0.1,
            pt.pressure,
            stroke.color,
            stroke.brushSize,
            stroke.brush
          );
          pIdx = 1;
          segmentsDrawn++;
        } else if (pIdx < stroke.points.length) {
          const prev = stroke.points[pIdx - 1];
          const curr = stroke.points[pIdx];
          stampSegment(
            ctx,
            prev.x,
            prev.y,
            prev.pressure,
            curr.x,
            curr.y,
            curr.pressure,
            stroke.color,
            stroke.brushSize,
            stroke.brush
          );
          pIdx++;
          segmentsDrawn++;
        } else {
          sIdx++;
          pIdx = 0;
        }
      }

      if (sIdx < strokes.length) {
        replayRafRef.current = requestAnimationFrame(stepFrame);
      } else {
        setIsReplaying(false);
        replayRafRef.current = null;
      }
    };

    replayRafRef.current = requestAnimationFrame(stepFrame);
  };

  const handleSaveSketch = async () => {
    const paintCanvas = canvasRef.current;
    if (!paintCanvas) return;

    const out = document.createElement('canvas');
    out.width = paintCanvas.width;
    out.height = paintCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // 1. Background paper
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, out.width, out.height);

    // 2. Paint layer
    ctx.drawImage(paintCanvas, 0, 0);

    // 3. Active Line-Art & Optional Grisaille Form-Shading Overlay
    const activeRaster =
      lineArtId === 'custom'
        ? customLineArt
        : lineArtId !== 'none'
          ? builtinLineArt
          : null;

    if (activeRaster) {
      const drawOverlayUrl = async (
        url: string,
        composite: GlobalCompositeOperation,
        alpha = 1
      ) => {
        const overlayImg = new Image();
        overlayImg.src = url;
        await new Promise<void>((resolve) => {
          overlayImg.onload = () => resolve();
          overlayImg.onerror = () => resolve();
        });
        const scale = Math.min(
          out.width / overlayImg.width,
          out.height / overlayImg.height
        );
        const dw = overlayImg.width * scale;
        const dh = overlayImg.height * scale;
        const dx = (out.width - dw) / 2;
        const dy = (out.height - dh) / 2;
        ctx.save();
        ctx.globalCompositeOperation = composite;
        ctx.globalAlpha = alpha;
        ctx.drawImage(overlayImg, dx, dy, dw, dh);
        ctx.restore();
      };

      if (formGuide) {
        await drawOverlayUrl(
          activeRaster.grisailleUrl,
          isLightOrMidPaper ? 'multiply' : 'overlay',
          0.75
        );
      }

      await drawOverlayUrl(
        isLightOrMidPaper ? activeRaster.darkUrl : activeRaster.lightUrl,
        isLightOrMidPaper ? 'multiply' : 'source-over',
        1
      );
    }

    const slug =
      sketchTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'studio';

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${slug}-sketch.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify?.('Saved Scratchpad Sketch (.PNG)');
  };

  const activeLineArt =
    lineArtId === 'custom'
      ? customLineArt
      : lineArtId !== 'none'
        ? builtinLineArt
        : null;

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Top Bar: Side-by-side 256x256 Shape & Grain thumbnails + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <canvas
              ref={shapePreviewRef}
              width={64}
              height={64}
              className="w-8 h-8 rounded-lg border border-white/15 bg-black object-cover shrink-0"
              title="256×256 Brush Tip Shape"
            />
            <canvas
              ref={grainPreviewRef}
              width={64}
              height={64}
              className="w-8 h-8 rounded-lg border border-white/15 bg-black object-cover shrink-0"
              title="256×256 Procedural Brush Grain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[#F5F5F7]">
                {brush.name}
              </span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-white/60 border border-white/[0.06]">
                {brush.category}
              </span>
            </div>
            <span className="text-[10px] text-white/40">
              {brush.shapeType || 'round'} tip • {brush.grainType} grain • {brush.stabilization}% stab
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {/* 3-Way Studio Ground Switcher */}
          <div
            className="flex items-center gap-1 bg-[#16181D] border border-white/[0.08] rounded-xl p-0.5"
            title="Studio Paper Ground"
          >
            {STUDIO_GROUNDS.map((g) => {
              const active = studioGround === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setStudioGround(g.id)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-white/15 text-white'
                      : 'text-white/50 hover:text-white'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: g.hex }}
                  />
                  <span className="hidden xl:inline">{g.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowBrushForge((s) => !s)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer ${
              showBrushForge
                ? 'bg-amber-300 text-[#0D0E11] border-amber-300'
                : 'text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.06]'
            }`}
            title="AI Brush Forge — Describe a custom brush"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Brush Forge</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveBrush(brush)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-medium text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] transition cursor-pointer"
            title="Save active brush to your Brush Tray"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-amber-300/80" />
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((s) => !s)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer ${
              showInspector
                ? 'bg-white text-[#0D0E11] border-white'
                : 'text-white/70 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.06]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Tune</span>
          </button>

          <button
            type="button"
            disabled={recordedCount === 0}
            onClick={handleReplay}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer disabled:opacity-30 ${
              isReplaying
                ? 'bg-amber-400 text-[#0D0E11] border-amber-400'
                : 'text-white/70 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.06]'
            }`}
            title="Time-Lapse Replay (3× speed)"
          >
            {isReplaying ? (
              <Square className="w-3 h-3 fill-current" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            <span className="hidden sm:inline">
              {isReplaying ? 'Stop' : 'Replay'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            className="p-1.5 rounded-xl text-white/60 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer"
            title="Undo stroke"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="p-1.5 rounded-xl text-white/60 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer"
            title="Clear scratchpad"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveSketch}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-medium text-white/80 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] transition cursor-pointer"
            title="Save Scratchpad Artwork (.PNG)"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">Save Sketch</span>
          </button>
        </div>
      </div>

      {/* Row 2: Compact Line-Art Selector + Form Guide Toggle + Brush Tray Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-xl bg-[#16181D] border border-white/[0.08] px-2.5 py-1 shrink-0">
            <input
              ref={lineArtFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const processed = await processCustomLineArt(file);
                  clearDemoStrokeIfUntouched();
                  setCustomLineArt(processed);
                  setLineArtId('custom');
                  setLineArtMissing(false);
                  onNotify?.(`Loaded line art: ${file.name}`);
                } catch {
                  onNotify?.('Could not process line-art image');
                }
              }}
            />
            <Layers className="w-3.5 h-3.5 text-white/50 shrink-0" />
            <select
              value={lineArtId}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__upload__') {
                  lineArtFileRef.current?.click();
                  return;
                }
                const nextId = val as LineArtId;
                if (nextId !== 'none') {
                  clearDemoStrokeIfUntouched();
                }
                setLineArtId(nextId);
              }}
              className="bg-transparent text-xs text-[#F5F5F7] focus:outline-none cursor-pointer max-w-[190px]"
              title="Line-Art Coloring Template Overlay"
            >
              {LINE_ART_TEMPLATES.map((tpl) => (
                <option
                  key={tpl.id}
                  value={tpl.id}
                  className="bg-[#16181D] text-[#F5F5F7]"
                >
                  {tpl.label}
                </option>
              ))}
              {customLineArt && (
                <option value="custom" className="bg-[#16181D] text-[#F5F5F7]">
                  Custom: {customLineArt.name.slice(0, 16)}
                </option>
              )}
              <option value="__upload__" className="bg-[#16181D] text-amber-300">
                + Upload Sketch (.PNG / .JPG)
              </option>
            </select>
          </div>

          {/* Form Shading (Grisaille) Toggle Pill */}
          <button
            type="button"
            disabled={!activeLineArt}
            onClick={() => setFormGuide((f) => !f)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium border transition cursor-pointer disabled:opacity-35 ${
              formGuide && activeLineArt
                ? 'bg-white text-[#0D0E11] border-white'
                : 'bg-[#16181D] text-white/65 hover:text-white border-white/[0.08]'
            }`}
            title="Form Guide (Grisaille) — Soft 3D ambient-occlusion shading under ink lines"
          >
            <Sparkles className="w-3 h-3" />
            <span>Form Guide</span>
          </button>
        </div>

        {savedBrushes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] uppercase tracking-wider text-white/35 mr-0.5">
              Tray:
            </span>
            {savedBrushes.map((sb, idx) => {
              const isCurrent =
                sb.name === brush.name &&
                sb.grainType === brush.grainType &&
                (sb.shapeType || 'round') === (brush.shapeType || 'round');
              return (
                <button
                  key={`${sb.name}-${idx}`}
                  type="button"
                  onClick={() => onBrushChange(sb)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] border transition cursor-pointer ${
                    isCurrent
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-[#16181D] text-white/60 hover:text-white border-white/[0.06]'
                  }`}
                >
                  {sb.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible AI Brush Forge Drawer */}
      {showBrushForge && (
        <div className="rounded-2xl bg-[#16181D] border border-amber-300/25 p-2.5 flex flex-col gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!brushPrompt.trim() || isForgingBrush) return;
              onForgeBrush(brushPrompt.trim());
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#0D0E11] border border-white/[0.08] px-2.5 py-1.5 focus-within:border-white/25 transition"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />
            <input
              type="text"
              value={brushPrompt}
              onChange={(e) => setBrushPrompt(e.target.value)}
              placeholder="AI Brush Prompt… e.g. Dry Sumi Ink or Spatter Spray"
              className="flex-1 bg-transparent text-xs text-[#F5F5F7] placeholder:text-white/35 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isForgingBrush || !brushPrompt.trim()}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F5F5F7] text-[#0D0E11] hover:bg-white disabled:opacity-35 transition cursor-pointer"
            >
              {isForgingBrush ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <span>Forge Brush</span>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1">
            {BRUSH_PRESET_CHIPS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isForgingBrush}
                onClick={() => {
                  setBrushPrompt(preset);
                  onForgeBrush(preset);
                }}
                className="px-2 py-0.5 rounded-full text-[10px] text-white/60 hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Brush Fine-Tune Inspector */}
      {showInspector && (
        <div className="rounded-2xl bg-[#16181D] border border-white/[0.08] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {/* Tip Shape Pills */}
          <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center gap-1.5 pb-2 border-b border-white/[0.06]">
            <span className="text-[10px] uppercase tracking-wider text-white/40 mr-1">
              Tip Shape
            </span>
            {SHAPE_OPTIONS.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => onBrushChange({ ...brush, shapeType: sh.id })}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition cursor-pointer ${
                  (brush.shapeType || 'round') === sh.id
                    ? 'bg-white text-[#0D0E11] font-medium'
                    : 'bg-white/[0.04] text-white/60 hover:text-white'
                }`}
              >
                {sh.label}
              </button>
            ))}
          </div>

          {/* Grain Type Pills */}
          <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center gap-1.5 pb-1 border-b border-white/[0.06]">
            <span className="text-[10px] uppercase tracking-wider text-white/40 mr-1">
              Grain
            </span>
            {GRAIN_TYPES.map((gt) => (
              <button
                key={gt}
                type="button"
                onClick={() => onBrushChange({ ...brush, grainType: gt })}
                className={`px-2.5 py-1 rounded-lg text-[11px] capitalize transition cursor-pointer ${
                  brush.grainType === gt
                    ? 'bg-white text-[#0D0E11] font-medium'
                    : 'bg-white/[0.04] text-white/60 hover:text-white'
                }`}
              >
                {gt}
              </button>
            ))}
          </div>

          {[
            { key: 'grainScale', label: 'Grain Scale', min: 10, max: 100 },
            { key: 'grainContrast', label: 'Contrast', min: 10, max: 100 },
            { key: 'taper', label: 'Taper', min: 0, max: 100 },
            { key: 'spacing', label: 'Spacing', min: 1, max: 50 },
            { key: 'opacity', label: 'Opacity', min: 10, max: 100 },
            { key: 'flow', label: 'Flow', min: 10, max: 100 },
            { key: 'stabilization', label: 'Stabilize', min: 0, max: 100 },
            { key: 'scatter', label: 'Scatter', min: 0, max: 100 },
            { key: 'colorJitter', label: 'Color Jitter', min: 0, max: 50 },
          ].map((ctrl) => {
            const rawVal =
              ctrl.key === 'scatter'
                ? brush.scatter ?? (brush.grainType === 'splatter' ? 65 : 0)
                : ctrl.key === 'colorJitter'
                  ? brush.colorJitter ?? 0
                  : Number(brush[ctrl.key as keyof BrushConfig]);
            return (
              <label key={ctrl.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-white/55">{ctrl.label}</span>
                  <span className="font-mono-code text-white/80">{rawVal}</span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  value={rawVal}
                  onChange={(e) =>
                    onBrushChange({
                      ...brush,
                      [ctrl.key]: Number(e.target.value),
                    })
                  }
                  className="studio-slider w-full"
                />
              </label>
            );
          })}
        </div>
      )}

      {/* Playable HTML5 Canvas Scratchpad */}
      <div
        className="relative flex-1 min-h-[300px] sm:min-h-[360px] rounded-2xl border border-white/[0.08] overflow-hidden shadow-inner transition-colors duration-300"
        style={{
          backgroundColor: paperBg,
          filter: valueCheck ? 'grayscale(100%) contrast(1.05)' : 'none',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative z-0 w-full h-full block touch-none cursor-crosshair"
        />

        {/* Optional 3D Grisaille Form-Shading Guide */}
        {formGuide && activeLineArt && (
          <img
            src={activeLineArt.grisailleUrl}
            alt="Grisaille form shading guide"
            style={{
              opacity: isLightOrMidPaper ? 0.72 : 0.65,
              mixBlendMode: isLightOrMidPaper ? 'multiply' : 'overlay',
            }}
            className="pointer-events-none absolute inset-0 z-10 w-full h-full object-contain"
          />
        )}

        {/* Non-destructive Luminance-to-Alpha Ink Line-Art Overlay */}
        {activeLineArt && (
          <img
            src={
              isLightOrMidPaper ? activeLineArt.darkUrl : activeLineArt.lightUrl
            }
            alt={activeLineArt.name}
            style={{
              mixBlendMode: isLightOrMidPaper ? 'multiply' : 'normal',
            }}
            className="pointer-events-none absolute inset-0 z-20 w-full h-full object-contain"
          />
        )}

        {/* Graceful Fallback if /lineart/*.png hasn't been added yet */}
        {lineArtMissing && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (!file) return;
              try {
                const processed = await processCustomLineArt(file);
                clearDemoStrokeIfUntouched();
                setCustomLineArt(processed);
                setLineArtId('custom');
                setLineArtMissing(false);
                onNotify?.(`Loaded line art: ${file.name}`);
              } catch {
                onNotify?.('Could not process line-art image');
              }
            }}
            className="absolute inset-0 z-20 flex items-center justify-center p-6 pointer-events-none"
          >
            <button
              type="button"
              onClick={() => lineArtFileRef.current?.click()}
              className="pointer-events-auto flex flex-col items-center gap-2 px-5 py-4 rounded-2xl bg-[#16181D]/90 backdrop-blur-md border border-dashed border-white/25 hover:border-amber-300/60 text-center transition cursor-pointer shadow-2xl"
            >
              <ImagePlus className="w-5 h-5 text-amber-300" />
              <span className="text-xs font-medium text-[#F5F5F7]">
                Drop or Upload Line Art (.PNG / .JPG)
              </span>
              <span className="text-[10px] text-white/45">
                Add PNGs to <code className="font-mono-code">public/lineart/</code> or upload any sketch
              </span>
            </button>
          </div>
        )}

        {!hasDrawn && (
          <div
            className={`pointer-events-none absolute top-3 left-4 text-[11px] tracking-wide ${
              isLightOrMidPaper ? 'text-black/45' : 'text-white/35'
            }`}
          >
            Paint with mouse or stylus pressure…
          </div>
        )}

        {/* Floating Bottom Controls */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-[#0D0E11]/85 backdrop-blur-md border border-white/[0.08] rounded-full px-2.5 py-1.5">
            {palette.map((c, i) => {
              const selected = activeColor.toUpperCase() === c.hex.toUpperCase();
              return (
                <button
                  key={`${c.hex}-${i}`}
                  type="button"
                  onClick={() => onSelectColor(c.hex)}
                  title={`${c.name} (${c.hex})`}
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full transition-transform cursor-pointer ${
                    selected
                      ? 'scale-115 ring-2 ring-white ring-offset-2 ring-offset-[#0D0E11]'
                      : 'hover:scale-110 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5 bg-[#0D0E11]/85 backdrop-blur-md border border-white/[0.08] rounded-full px-3 py-1.5">
            <span className="text-[10px] uppercase tracking-wider text-white/45">
              Size
            </span>
            <input
              type="range"
              min={6}
              max={84}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="studio-slider w-20 sm:w-24"
            />
            <span className="text-[11px] font-mono-code text-white/75 w-6 text-right">
              {brushSize}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
