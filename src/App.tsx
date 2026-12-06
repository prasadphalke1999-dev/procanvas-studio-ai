import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  ChevronDown,
  Download,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Palette,
} from 'lucide-react';
import { getRandomStarterRecipe } from './data/presets';
import { VaultPreset } from './data/studioVault';
import { BrushConfig, ColorVibe, LockedColorInput, StudioRecipe } from './types/studio';
import {
  generateBrushGrainCanvas,
  generateBrushShapeCanvas,
} from './utils/brushGrain';
import { generateCustomBrush, generateStudioRecipe } from './utils/studioApi';
import {
  ALL_ROLES,
  clampSwatchCount,
} from './utils/proceduralPalette';
import {
  downloadAdobeAco,
  downloadAdobeAse,
  downloadBrushKitZip,
  downloadGplPalette,
  downloadProcreateSwatches,
  downloadStudioCardPng,
  downloadSwatchesJson,
} from './utils/studioExport';
import { PromptBar } from './components/PromptBar';
import { PaletteCards } from './components/PaletteCards';
import { BrushScratchpad } from './components/BrushScratchpad';
import { ImportGuideModal } from './components/ImportGuideModal';
import { StudioVaultDrawer } from './components/StudioVaultDrawer';

export function App() {
  const [recipe, setRecipe] = useState<StudioRecipe>(() => getRandomStarterRecipe());
  const [prompt, setPrompt] = useState('');
  const [selectedVibe, setSelectedVibe] = useState<ColorVibe>('auto');
  const [swatchCount, setSwatchCount] = useState<number>(6);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [lockedIndices, setLockedIndices] = useState<number[]>([]);
  const [activeColor, setActiveColor] = useState<string>(
    () => recipe.palette[3]?.hex || recipe.palette[0].hex
  );
  const [savedBrushes, setSavedBrushes] = useState<BrushConfig[]>(() => [
    recipe.brush,
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [isForgingBrush, setIsForgingBrush] = useState(false);
  const [valueCheck, setValueCheck] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'palette' | 'canvas'>('palette');
  const [toast, setToast] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showImportGuide, setShowImportGuide] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Procedurally generate 256x256 seamless brush grain whenever grain params change
  const grainCanvas = useMemo(() => {
    return generateBrushGrainCanvas(
      recipe.brush.grainType,
      recipe.brush.grainScale,
      recipe.brush.grainContrast
    );
  }, [
    recipe.brush.grainType,
    recipe.brush.grainScale,
    recipe.brush.grainContrast,
  ]);

  const shapeCanvas = useMemo(() => {
    return generateBrushShapeCanvas(recipe.brush.shapeType || 'round');
  }, [recipe.brush.shapeType]);

  const handleSelectColor = async (hex: string) => {
    setActiveColor(hex);
    try {
      await navigator.clipboard.writeText(hex.toUpperCase());
      showToast(`Copied ${hex.toUpperCase()}`);
    } catch {
      showToast(`Selected ${hex.toUpperCase()}`);
    }
  };

  const handleToggleLock = (index: number) => {
    setLockedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const runGeneration = async (
    overridePrompt?: string,
    overrideVibe?: ColorVibe,
    overrideCount?: number
  ) => {
    const activePrompt = (overridePrompt ?? prompt).trim();
    const activeVibe = overrideVibe ?? selectedVibe;
    const activeCount = clampSwatchCount(overrideCount ?? swatchCount);
    if (!activePrompt && !imageBase64) return;

    setIsLoading(true);
    try {
      const lockedColors: LockedColorInput[] = lockedIndices
        .filter((idx) => idx < activeCount && recipe.palette[idx])
        .map((idx) => ({
          index: idx,
          hex: recipe.palette[idx].hex,
          name: recipe.palette[idx].name,
          role: recipe.palette[idx].role,
        }));

      const next = await generateStudioRecipe({
        prompt: activePrompt || recipe.title,
        vibe: activeVibe,
        swatchCount: activeCount,
        imageBase64,
        lockedColors,
      });

      setRecipe(next);
      setLockedIndices((prev) => prev.filter((idx) => idx < next.palette.length));
      // Select Warm Light or Accent for immediate painting
      setActiveColor(next.palette[3]?.hex || next.palette[0]?.hex || '#F5F5F7');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to generate studio recipe'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectVibe = (nextVibe: ColorVibe) => {
    setSelectedVibe(nextVibe);
    runGeneration(prompt.trim() || recipe.title, nextVibe, swatchCount);
  };

  const handleSwatchCountChange = (nextCount: number) => {
    const clamped = clampSwatchCount(nextCount);
    setSwatchCount(clamped);
    runGeneration(prompt.trim() || recipe.title, selectedVibe, clamped);
  };

  const handleAddSwatch = () => {
    if (recipe.palette.length >= 12) return;
    handleSwatchCountChange(recipe.palette.length + 1);
  };

  const handleRemoveSwatch = (index: number) => {
    if (recipe.palette.length <= 2) return;
    const filtered = recipe.palette
      .filter((_, i) => i !== index)
      .map((c, idx) => ({ ...c, role: ALL_ROLES[idx] || c.role }));
    setRecipe((prev) => ({ ...prev, palette: filtered }));
    setSwatchCount(filtered.length);
    setLockedIndices((prev) =>
      prev
        .filter((i) => i !== index)
        .map((i) => (i > index ? i - 1 : i))
    );
    if (activeColor.toUpperCase() === recipe.palette[index]?.hex.toUpperCase()) {
      setActiveColor(filtered[0]?.hex || '#F5F5F7');
    }
  };

  const handleBrushChange = (updated: BrushConfig) => {
    setRecipe((prev) => ({ ...prev, brush: updated }));
  };

  const handleForgeBrush = async (brushPrompt: string) => {
    setIsForgingBrush(true);
    try {
      const forged = await generateCustomBrush(brushPrompt);
      setRecipe((prev) => ({ ...prev, brush: forged }));
      showToast(`Forged brush: ${forged.name}`);
    } catch {
      showToast('Could not forge custom brush');
    } finally {
      setIsForgingBrush(false);
    }
  };

  const handleSaveBrush = (brushToSave: BrushConfig) => {
    setSavedBrushes((prev) => {
      const exists = prev.some(
        (b) =>
          b.name === brushToSave.name &&
          b.grainType === brushToSave.grainType &&
          (b.shapeType || 'round') === (brushToSave.shapeType || 'round')
      );
      if (exists) return prev;
      return [...prev.slice(-7), brushToSave];
    });
    showToast(`Saved "${brushToSave.name}" to Brush Tray`);
  };

  const handleAddCustomColor = (hex: string) => {
    if (recipe.palette.length >= 12) return;
    const role = ALL_ROLES[recipe.palette.length] || 'Glaze';
    const nextPalette = [
      ...recipe.palette,
      { hex: hex.toUpperCase(), name: `Mixed ${hex.toUpperCase()}`, role },
    ];
    setRecipe((prev) => ({ ...prev, palette: nextPalette }));
    setSwatchCount(nextPalette.length);
    setActiveColor(hex.toUpperCase());
    showToast(`Added ${hex.toUpperCase()} to palette`);
  };

  const handleSnapCmykSafe = (
    index: number,
    safeHex: string,
    prevHex: string
  ) => {
    setRecipe((prev) => ({
      ...prev,
      palette: prev.palette.map((c, idx) =>
        idx === index ? { ...c, hex: safeHex.toUpperCase() } : c
      ),
    }));
    if (activeColor.toUpperCase() === prevHex.toUpperCase()) {
      setActiveColor(safeHex.toUpperCase());
    }
    showToast(`CMYK gamut snap: ${prevHex.toUpperCase()} → ${safeHex.toUpperCase()}`);
  };

  const handleSelectVaultPreset = (preset: VaultPreset) => {
    setRecipe(preset.recipe);
    setSwatchCount(preset.recipe.palette.length);
    setLockedIndices([]);
    setActiveColor(
      preset.recipe.palette[3]?.hex || preset.recipe.palette[0]?.hex || '#F5F5F7'
    );
    showToast(`Loaded Master Study: ${preset.recipe.title}`);
  };

  return (
    <div className="min-h-screen bg-[#0D0E11] text-[#F5F5F7] flex flex-col">
      {/* Subtle ambient top glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-80 opacity-25 blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${recipe.palette[3]?.hex || '#E88B4B'}33, transparent 70%)`,
        }}
      />

      {/* Minimalist Single-Line Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-2.5 h-2.5 shrink-0 rounded-full bg-gradient-to-tr from-amber-300 to-rose-400 shadow-[0_0_12px_rgba(251,191,36,0.5)]" />
          <span className="text-xs sm:text-sm font-medium tracking-tight text-[#F5F5F7] whitespace-nowrap">
            <span className="sm:hidden">Pro Canvas Studio</span>
            <span className="hidden sm:inline">Pro Canvas Studio AI</span>
          </span>
          {recipe.isMock && (
            <span className="hidden sm:inline-flex text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/45 whitespace-nowrap">
              Local Preview
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVaultOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] text-white/80 hover:text-white border border-white/[0.08] transition cursor-pointer whitespace-nowrap"
          >
            <Archive className="w-3 h-3 text-amber-300" />
            <span className="sm:hidden">Vault</span>
            <span className="hidden sm:inline">Studio Vault</span>
          </button>

          <div className="relative group">
            <a
              href="https://procanvas-studio.netlify.app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-[#F5F5F7] border border-white/[0.08] transition whitespace-nowrap"
            >
              <span className="sm:hidden">Open App</span>
              <span className="hidden sm:inline">Open in Pro Canvas</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-white/70" />
            </a>

            {/* Tooltip */}
            <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-64 p-3 rounded-xl bg-[#16181D] border border-white/10 shadow-2xl text-[11px] text-white/70 leading-relaxed z-50">
              <div className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Download your <strong className="text-white">Brush Kit (.ZIP)</strong>{' '}
                  and <strong className="text-white">Palette</strong> below, then import
                  them directly into Pro Canvas’s Brush &amp; Palette studio.
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-8 flex flex-col gap-5">
        {/* Centered Command Bar */}
        <PromptBar
          prompt={prompt}
          onPromptChange={setPrompt}
          imageBase64={imageBase64}
          onImageChange={setImageBase64}
          onSubmit={runGeneration}
          isLoading={isLoading}
        />

        {/* Art Direction Title & Note */}
        <section className="max-w-3xl mx-auto text-center flex flex-col gap-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F5F7]">
            {recipe.title}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
            {recipe.artDirectionNote}
          </p>
        </section>

        {/* Mobile Quick-Jump Switcher (< 1024px, hidden on desktop) */}
        <div className="lg:hidden flex items-center justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#16181D]/95 backdrop-blur-xl border border-white/[0.1] shadow-xl">
            <button
              type="button"
              onClick={() => setMobileTab('palette')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                mobileTab === 'palette'
                  ? 'bg-white text-[#0D0E11]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Palette
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('canvas')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                mobileTab === 'canvas'
                  ? 'bg-white text-[#0D0E11]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Brush &amp; Canvas
            </button>
          </div>
        </div>

        {/* 80% Canvas & Palette Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div
            className={`lg:col-span-6 flex-col justify-between ${
              mobileTab === 'palette' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <PaletteCards
              palette={recipe.palette}
              swatchCount={swatchCount}
              activeColor={activeColor}
              lockedIndices={lockedIndices}
              selectedVibe={selectedVibe}
              valueCheck={valueCheck}
              onToggleValueCheck={() => setValueCheck((v) => !v)}
              onAddCustomColor={handleAddCustomColor}
              onSnapCmykSafe={handleSnapCmykSafe}
              onSwatchCountChange={handleSwatchCountChange}
              onAddSwatch={handleAddSwatch}
              onRemoveSwatch={handleRemoveSwatch}
              onSelectVibe={handleSelectVibe}
              onSelectColor={handleSelectColor}
              onToggleLock={handleToggleLock}
              onRegenerateUnlocked={() => runGeneration(recipe.title)}
              isLoading={isLoading}
            />
          </div>

          <div
            className={`lg:col-span-6 flex-col gap-2.5 ${
              mobileTab === 'canvas' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <BrushScratchpad
              brush={recipe.brush}
              savedBrushes={savedBrushes}
              onBrushChange={handleBrushChange}
              onForgeBrush={handleForgeBrush}
              onSaveBrush={handleSaveBrush}
              isForgingBrush={isForgingBrush}
              grainCanvas={grainCanvas}
              shapeCanvas={shapeCanvas}
              palette={recipe.palette}
              activeColor={activeColor}
              canvasBackground={recipe.canvasBackground}
              valueCheck={valueCheck}
              sketchTitle={recipe.title}
              onSelectColor={handleSelectColor}
              onNotify={showToast}
            />
          </div>
        </section>

        {/* Museum-Grade Export Bundle */}
        <footer className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await downloadBrushKitZip(
                  shapeCanvas,
                  grainCanvas,
                  recipe.brush.name
                );
                showToast('Downloaded Brush Kit (.ZIP: Shape + Grain 256×256)');
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#16181D] hover:bg-white/[0.08] text-white/85 border border-white/[0.08] transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-white/60" />
              <span>Download Brush Kit (.ZIP)</span>
            </button>

            {/* Multi-App Palette Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((o) => !o)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#16181D] hover:bg-white/[0.08] text-white/85 border border-white/[0.08] transition cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-white/60" />
                <span>Export Palette</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-white/50 transition-transform ${
                    exportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {exportMenuOpen && (
                <div className="absolute left-0 bottom-full mb-2 w-72 rounded-2xl bg-[#16181D] border border-white/[0.1] shadow-2xl p-1.5 z-40">
                  <button
                    type="button"
                    onClick={async () => {
                      setExportMenuOpen(false);
                      await downloadProcreateSwatches(recipe);
                      showToast('Exported Procreate / Pro Canvas (.swatches)');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.07] transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs text-[#F5F5F7]">
                      Procreate &amp; Pro Canvas
                    </span>
                    <span className="text-[10px] font-mono-code text-white/45">
                      .swatches
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      downloadAdobeAse(recipe);
                      showToast('Exported Adobe Swatch Exchange (.ase)');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.07] transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs text-[#F5F5F7]">
                      Adobe Photoshop &amp; Illustrator
                    </span>
                    <span className="text-[10px] font-mono-code text-white/45">
                      .ase
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      downloadAdobeAco(recipe);
                      showToast('Exported Photoshop / Clip Studio (.aco)');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.07] transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs text-[#F5F5F7]">
                      Photoshop &amp; Clip Studio Paint
                    </span>
                    <span className="text-[10px] font-mono-code text-white/45">
                      .aco
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      downloadGplPalette(recipe);
                      showToast('Exported Krita / GIMP / Aseprite (.gpl)');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.07] transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs text-[#F5F5F7]">
                      Krita, GIMP &amp; Aseprite
                    </span>
                    <span className="text-[10px] font-mono-code text-white/45">
                      .gpl
                    </span>
                  </button>

                  <div className="my-1 border-t border-white/[0.06]" />

                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      downloadSwatchesJson(recipe);
                      showToast('Exported Design Tokens (.json)');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.07] transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs text-[#F5F5F7]">
                      Web / Design Tokens
                    </span>
                    <span className="text-[10px] font-mono-code text-white/45">
                      .json
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                downloadStudioCardPng(recipe, grainCanvas);
                showToast('Saved Museum Studio Card (.PNG)');
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#F5F5F7] hover:bg-white text-[#0D0E11] transition cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Save Studio Card (.PNG)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowImportGuide(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-white/65 hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] transition cursor-pointer"
              title="How to Import?"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300/80" />
              <span>How to Import?</span>
            </button>
          </div>

          <a
            href="https://procanvas-studio.netlify.app"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-white/55 hover:text-white transition"
          >
            <span>Open in Pro Canvas</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </footer>
      </main>

      {/* Studio Vault Drawer */}
      <StudioVaultDrawer
        isOpen={vaultOpen}
        onClose={() => setVaultOpen(false)}
        onSelectPreset={handleSelectVaultPreset}
      />

      {/* How to Import Modal */}
      <ImportGuideModal
        isOpen={showImportGuide}
        onClose={() => setShowImportGuide(false)}
      />

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#F5F5F7] text-[#0D0E11] text-xs font-medium shadow-2xl animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
