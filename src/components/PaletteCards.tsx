import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  RefreshCw,
  Copy,
  Plus,
  Minus,
  X,
  Contrast,
  Blend,
} from 'lucide-react';
import { ColorVibe, PaletteColor } from '../types/studio';
import { checkCmykGamut, mixPainterlyColors } from '../utils/colorMix';

type WeightMode = 'balanced' | 'moody' | 'high-key';

const WEIGHT_MODES: Array<{ id: WeightMode; label: string }> = [
  { id: 'balanced', label: 'Balanced (45·35·20)' },
  { id: 'moody', label: 'Moody / Low-Key' },
  { id: 'high-key', label: 'High-Key / Airy' },
];

function computeVisualWeights(
  palette: PaletteColor[],
  mode: WeightMode
): number[] {
  if (palette.length === 0) return [];
  const raw = palette.map((c, idx) => {
    const r = c.role;
    if (mode === 'moody') {
      if (r === 'Deep Shadow' || r === 'Atmosphere') return 30;
      if (r === 'Midtone' || r === 'Warm Light') return 15;
      if (r === 'Highlight') return 5;
      if (r === 'Accent') return 5;
      return 6;
    }
    if (mode === 'high-key') {
      if (r === 'Highlight' || r === 'Warm Light') return 30;
      if (r === 'Atmosphere' || r === 'Midtone') return 15;
      if (r === 'Deep Shadow' || r === 'Accent') return 5;
      return 6;
    }
    // balanced (45·35·20)
    if (idx === 0 || idx === 1) return 22.5;
    if (idx === 2 || idx === 3) return 17.5;
    if (idx === 4 || idx === 5) return 10;
    return 8;
  });

  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  return raw.map((w) => Math.round((w / sum) * 1000) / 10);
}

const QUICK_COUNTS = [2, 3, 4, 5, 6, 8, 12];

const VIBE_OPTIONS: Array<{ id: ColorVibe; label: string }> = [
  { id: 'auto', label: 'Auto (AI)' },
  { id: 'pastel', label: 'Soft Pastel' },
  { id: 'hyper-pop', label: 'Hyper-Pop' },
  { id: 'neon-cyber', label: 'Neon Cyber' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'warm-vintage', label: 'Warm Vintage' },
];

interface PaletteCardsProps {
  palette: PaletteColor[];
  swatchCount: number;
  activeColor: string;
  lockedIndices: number[];
  selectedVibe: ColorVibe;
  valueCheck: boolean;
  onToggleValueCheck: () => void;
  onAddCustomColor: (hex: string) => void;
  onSnapCmykSafe: (index: number, safeHex: string, prevHex: string) => void;
  onSwatchCountChange: (count: number) => void;
  onAddSwatch: () => void;
  onRemoveSwatch: (index: number) => void;
  onSelectVibe: (vibe: ColorVibe) => void;
  onSelectColor: (hex: string) => void;
  onToggleLock: (index: number) => void;
  onRegenerateUnlocked: () => void;
  isLoading: boolean;
}

export const PaletteCards: React.FC<PaletteCardsProps> = ({
  palette,
  swatchCount,
  activeColor,
  lockedIndices,
  selectedVibe,
  valueCheck,
  onToggleValueCheck,
  onAddCustomColor,
  onSnapCmykSafe,
  onSwatchCountChange,
  onAddSwatch,
  onRemoveSwatch,
  onSelectVibe,
  onSelectColor,
  onToggleLock,
  onRegenerateUnlocked,
  isLoading,
}) => {
  const [mixMode, setMixMode] = useState(false);
  const [mixSelection, setMixSelection] = useState<string[]>([]);
  const [weightMode, setWeightMode] = useState<WeightMode>('balanced');
  const [hoveredWeight, setHoveredWeight] = useState<{
    role: string;
    pct: number;
  } | null>(null);

  const weights = computeVisualWeights(palette, weightMode);

  const mixedSteps =
    mixSelection.length === 2
      ? mixPainterlyColors(mixSelection[0], mixSelection[1], 5)
      : [];

  const handleCardClick = (hex: string) => {
    if (mixMode) {
      setMixSelection((prev) => {
        if (prev.length === 0 || prev.length === 2) return [hex];
        return [prev[0], hex];
      });
    }
    onSelectColor(hex);
  };
  const atmosphere = palette[0]?.hex || '#2B2542';
  const midtone = palette[1]?.hex || '#6F5878';
  const deepShadow = palette[2]?.hex || '#141221';
  const warmLight = palette[3]?.hex || '#E88B4B';
  const highlight = palette[4]?.hex || '#FFE1A8';
  const accent = palette[5]?.hex || palette[palette.length - 1]?.hex || '#FF5E7E';

  const gridColsClass =
    palette.length <= 2
      ? 'grid-cols-2'
      : palette.length === 3
        ? 'grid-cols-2 sm:grid-cols-3'
        : palette.length === 4
          ? 'grid-cols-2 sm:grid-cols-4'
          : palette.length === 5
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';

  const isCompactRows = palette.length > 6;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.14em] text-white/45 font-medium">
            Painterly Palette
          </span>
          <span className="text-[11px] text-white/30 hidden sm:inline">
            Click swatch to paint &amp; copy
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Swatch Count Stepper & Quick Pills */}
          <div className="flex items-center gap-1 bg-[#16181D] border border-white/[0.08] rounded-xl px-1.5 py-1">
            <button
              type="button"
              disabled={isLoading || swatchCount <= 2}
              onClick={() => onSwatchCountChange(Math.max(2, swatchCount - 1))}
              className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 transition cursor-pointer"
              title="Decrease swatches"
            >
              <Minus className="w-3 h-3" />
            </button>
            <div className="flex items-center gap-0.5 px-0.5">
              {QUICK_COUNTS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSwatchCountChange(cnt)}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-code transition cursor-pointer ${
                    swatchCount === cnt
                      ? 'bg-white text-[#0D0E11] font-semibold'
                      : 'text-white/45 hover:text-white'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isLoading || swatchCount >= 12}
              onClick={() => onSwatchCountChange(Math.min(12, swatchCount + 1))}
              className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 transition cursor-pointer"
              title="Increase swatches"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          {palette.length < 12 && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onAddSwatch}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] transition cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add</span>
            </button>
          )}

          {/* Value Check (B&W) Toggle */}
          <button
            type="button"
            onClick={onToggleValueCheck}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              valueCheck
                ? 'bg-[#F5F5F7] text-[#0D0E11] border-[#F5F5F7]'
                : 'text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08]'
            }`}
            title="Value Check (B&W) — Inspect luminance & contrast without color"
          >
            <Contrast className="w-3 h-3" />
            <span>Value Check</span>
          </button>

          {/* Mix Colors Toggle */}
          <button
            type="button"
            onClick={() => {
              setMixMode((m) => !m);
              setMixSelection([]);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              mixMode
                ? 'bg-amber-300 text-[#0D0E11] border-amber-300'
                : 'text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08]'
            }`}
            title="Mix Colors — Pick Swatch A then Swatch B to build a 5-step painterly bridge"
          >
            <Blend className="w-3 h-3" />
            <span>Mix Colors</span>
          </button>

          {lockedIndices.length > 0 && (
            <button
              type="button"
              onClick={onRegenerateUnlocked}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-white/80 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
              <span>
                Regenerate ({Math.max(0, palette.length - lockedIndices.length)})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* One-Click Color Vibe / Energy Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {VIBE_OPTIONS.map((v) => {
          const active = selectedVibe === v.id;
          return (
            <button
              key={v.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectVibe(v.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer disabled:opacity-40 ${
                active
                  ? 'bg-[#F5F5F7] text-[#0D0E11] border-[#F5F5F7]'
                  : 'bg-[#16181D] text-white/60 hover:text-white border-white/[0.08] hover:border-white/20'
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>

      {/* Dynamic Tactile Swatch Cards (2..12) */}
      <div
        className={`grid ${gridColsClass} gap-2.5 transition-all`}
        style={{
          filter: valueCheck ? 'grayscale(100%) contrast(1.05)' : 'none',
        }}
      >
        {palette.map((swatch, idx) => {
          const isLocked = lockedIndices.includes(idx);
          const isActive = activeColor.toUpperCase() === swatch.hex.toUpperCase();
          const gamut = checkCmykGamut(swatch.hex);

          return (
            <div
              key={`${swatch.role}-${idx}`}
              onClick={() => handleCardClick(swatch.hex)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick(swatch.hex);
                }
              }}
              className={`group relative flex flex-col rounded-2xl bg-[#16181D] p-1.5 border transition-all duration-200 cursor-pointer select-none ${
                isActive
                  ? 'border-white/50 ring-1 ring-white/25 -translate-y-0.5'
                  : 'border-white/[0.08] hover:border-white/20 hover:-translate-y-0.5'
              }`}
            >
              {/* Color Swatch Well */}
              <div
                className={`relative ${
                  isCompactRows ? 'h-16 sm:h-20' : 'h-24 sm:h-28'
                } w-full rounded-xl transition-transform duration-200 overflow-hidden`}
                style={{ backgroundColor: swatch.hex }}
              >
                {/* Remove Swatch (when > 2) */}
                {palette.length > 2 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSwatch(idx);
                    }}
                    title="Remove swatch"
                    className="absolute top-2 left-2 p-1 rounded-lg bg-black/35 text-white/65 opacity-0 group-hover:opacity-100 hover:text-white border border-white/10 backdrop-blur-md transition cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}

                {/* Lock Toggle */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(idx);
                  }}
                  title={isLocked ? 'Unlock swatch' : 'Lock swatch'}
                  className={`absolute top-2 right-2 p-1.5 rounded-lg backdrop-blur-md transition cursor-pointer ${
                    isLocked
                      ? 'bg-black/60 text-white border border-white/25'
                      : 'bg-black/30 text-white/60 opacity-0 group-hover:opacity-100 hover:text-white border border-white/10'
                  }`}
                >
                  {isLocked ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Unlock className="w-3 h-3" />
                  )}
                </button>

                {/* CMYK Print Gamut Warning Badge */}
                {gamut.isOutOfGamut && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSnapCmykSafe(idx, gamut.cmykSafeHex, swatch.hex);
                    }}
                    title={`Out of CMYK print gamut — click to snap to ${gamut.cmykSafeHex}`}
                    className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-black/65 hover:bg-black/85 text-amber-300 border border-amber-300/35 text-[9px] font-mono-code font-medium backdrop-blur-sm transition cursor-pointer"
                  >
                    CMYK !
                  </button>
                )}

                {/* Copy subtle cue */}
                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition pointer-events-none bg-black/45 backdrop-blur-sm rounded-md p-1">
                  <Copy className="w-3 h-3 text-white/85" />
                </div>
              </div>

              {/* Metadata */}
              <div className="px-1.5 pt-2.5 pb-1 flex-1 flex flex-col justify-between gap-1.5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium">
                    {swatch.role}
                  </span>
                  <span className="text-[11px] leading-snug font-medium text-[#F5F5F7] line-clamp-2">
                    {swatch.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono-code text-white/55 uppercase">
                  {swatch.hex}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 60-30-10 Visual Weight & Proportion Composition Bar */}
      <div className="rounded-2xl bg-[#16181D] border border-white/[0.08] p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/45 font-medium">
              Visual Weight
            </span>
            {hoveredWeight && (
              <span className="text-[11px] font-mono-code text-white/80">
                {hoveredWeight.role} · {hoveredWeight.pct}%
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {WEIGHT_MODES.map((wm) => (
              <button
                key={wm.id}
                type="button"
                onClick={() => setWeightMode(wm.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition cursor-pointer ${
                  weightMode === wm.id
                    ? 'bg-white/15 text-white border-white/30'
                    : 'bg-transparent text-white/45 hover:text-white border-white/[0.06]'
                }`}
              >
                {wm.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="h-6 rounded-lg overflow-hidden flex border border-white/10"
          style={{
            filter: valueCheck ? 'grayscale(100%) contrast(1.05)' : 'none',
          }}
        >
          {palette.map((c, idx) => {
            const pct = weights[idx] ?? 100 / palette.length;
            return (
              <div
                key={`${c.hex}-${idx}`}
                onMouseEnter={() =>
                  setHoveredWeight({ role: c.role, pct })
                }
                onMouseLeave={() => setHoveredWeight(null)}
                onClick={() => onSelectColor(c.hex)}
                title={`${c.role} (${c.name}): ${pct}%`}
                className="h-full transition-all duration-300 cursor-pointer hover:brightness-110"
                style={{
                  width: `${pct}%`,
                  backgroundColor: c.hex,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Painterly Color Mixing & 5-Step Gradient Bridge */}
      {mixMode && (
        <div className="rounded-2xl bg-[#16181D] border border-amber-300/25 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-amber-200/90 font-medium">
              {mixSelection.length === 0
                ? 'Select Swatch A to start mixing…'
                : mixSelection.length === 1
                  ? `Swatch A (${mixSelection[0]}) selected — now click Swatch B`
                  : `5-Step Painterly Bridge: ${mixSelection[0]} → ${mixSelection[1]}`}
            </span>
            {mixSelection.length > 0 && (
              <button
                type="button"
                onClick={() => setMixSelection([])}
                className="text-white/45 hover:text-white text-[10px] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {mixedSteps.length > 0 && (
            <div className="grid grid-cols-5 gap-2">
              {mixedSteps.map((hex, idx) => (
                <div
                  key={`${hex}-${idx}`}
                  onClick={() => onSelectColor(hex)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectColor(hex);
                    }
                  }}
                  className="group relative h-12 rounded-xl border border-white/15 cursor-pointer overflow-hidden flex items-end justify-between p-1.5"
                  style={{
                    backgroundColor: hex,
                    filter: valueCheck ? 'grayscale(100%) contrast(1.05)' : 'none',
                  }}
                  title={`Click to paint with ${hex}`}
                >
                  <span className="text-[9px] font-mono-code px-1 rounded bg-black/55 text-white">
                    {hex}
                  </span>
                  {palette.length < 12 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddCustomColor(hex);
                      }}
                      className="p-0.5 rounded bg-black/65 text-white hover:bg-white hover:text-black transition cursor-pointer"
                      title="Add mixed color to palette"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Color Harmony & Lighting Study Vignette */}
      <div
        className="rounded-2xl bg-[#16181D] border border-white/[0.08] p-3 flex flex-col sm:flex-row items-center gap-4"
        style={{
          filter: valueCheck ? 'grayscale(100%) contrast(1.05)' : 'none',
        }}
      >
        <div
          className="relative w-full sm:w-52 h-24 rounded-xl overflow-hidden shrink-0 border border-white/10"
          style={{
            background: `linear-gradient(180deg, ${atmosphere} 0%, ${midtone} 58%, ${deepShadow} 100%)`,
          }}
        >
          {/* Horizon glow */}
          <div
            className="absolute inset-x-0 bottom-4 h-12 blur-md opacity-75"
            style={{
              background: `radial-gradient(ellipse at 65% 60%, ${warmLight}, transparent 70%)`,
            }}
          />
          {/* Distant ridge SVG */}
          <svg
            viewBox="0 0 200 80"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
          >
            <path
              d="M0 55 Q45 40 95 52 T200 46 L200 80 L0 80 Z"
              fill={deepShadow}
              opacity="0.88"
            />
            <path
              d="M0 64 Q60 56 125 65 T200 58 L200 80 L0 80 Z"
              fill={deepShadow}
            />
          </svg>
          {/* Lighting Study Sphere */}
          <div
            className="absolute left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full shadow-2xl"
            style={{
              background: `radial-gradient(circle at 32% 28%, ${highlight} 0%, ${warmLight} 32%, ${midtone} 68%, ${deepShadow} 100%)`,
              boxShadow: `0 0 24px -4px ${accent}66`,
            }}
          />
          {/* Accent rim dot */}
          <div
            className="absolute right-5 top-4 w-3 h-3 rounded-full blur-[1px]"
            style={{ backgroundColor: accent }}
          />
        </div>

        <div className="flex flex-col gap-1 text-left">
          <span className="text-[11px] uppercase tracking-[0.12em] text-white/45 font-medium">
            Lighting &amp; Value Study
          </span>
          <p className="text-xs text-white/65 leading-relaxed">
            Real-time sphere &amp; horizon vignette rendered from your 6-color hierarchy:
            <span className="text-white/90"> {palette[3]?.name}</span> key light against
            <span className="text-white/90"> {palette[2]?.name}</span> shadow core with
            <span className="text-white/90"> {palette[5]?.name}</span> rim accent.
          </p>
        </div>
      </div>
    </div>
  );
};
