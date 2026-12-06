import React, { useEffect } from 'react';
import { X, Archive, Sparkles } from 'lucide-react';
import { STUDIO_VAULT_PRESETS, VaultPreset } from '../data/studioVault';

interface StudioVaultDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPreset: (preset: VaultPreset) => void;
}

export const StudioVaultDrawer: React.FC<StudioVaultDrawerProps> = ({
  isOpen,
  onClose,
  onSelectPreset,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#111216] border-r border-white/[0.09] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Archive className="w-4 h-4 text-amber-300" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                Studio Vault
              </h2>
              <p className="text-[11px] text-white/45">
                Curated master-study palettes &amp; custom brushes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {STUDIO_VAULT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onSelectPreset(preset);
                onClose();
              }}
              className="group text-left rounded-2xl bg-[#16181D] hover:bg-[#1C1F26] border border-white/[0.08] hover:border-white/25 p-3.5 transition flex flex-col gap-2.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F5F5F7] group-hover:text-white">
                  {preset.recipe.title}
                </span>
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.05] text-white/55 border border-white/[0.06] shrink-0">
                  {preset.era}
                </span>
              </div>

              {/* 6-Color Swatch Strip */}
              <div className="flex h-6 w-full rounded-lg overflow-hidden border border-white/10">
                {preset.recipe.palette.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex-1 h-full"
                    style={{ backgroundColor: c.hex }}
                    title={`${c.name} (${c.hex})`}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-white/50">
                <span className="truncate">
                  {preset.recipe.brush.name} • {preset.recipe.brush.shapeType || 'round'} /{' '}
                  {preset.recipe.brush.grainType}
                </span>
                <span className="flex items-center gap-1 text-amber-300/80 opacity-0 group-hover:opacity-100 transition shrink-0">
                  <Sparkles className="w-3 h-3" />
                  Load
                </span>
              </div>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
};
