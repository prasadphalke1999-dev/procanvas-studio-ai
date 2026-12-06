import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Sparkles, X, Loader2 } from 'lucide-react';
import { INSPIRATION_CHIPS } from '../data/presets';
import { resizeImageToBase64 } from '../utils/imageResize';

interface PromptBarProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  imageBase64: string | null;
  onImageChange: (base64: string | null) => void;
  onSubmit: (overridePrompt?: string) => void;
  isLoading: boolean;
}

export const PromptBar: React.FC<PromptBarProps> = ({
  prompt,
  onPromptChange,
  imageBase64,
  onImageChange,
  onSubmit,
  isLoading,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    try {
      const resized = await resizeImageToBase64(file, 768);
      onImageChange(resized);
    } catch {
      // Ignore invalid image
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative flex items-center gap-2 rounded-2xl bg-[#16181D]/90 backdrop-blur-xl px-3 py-2 border transition-all duration-200 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] ${
          isDragging
            ? 'border-white/40 ring-2 ring-white/15 bg-[#1C1F26]'
            : 'border-white/[0.08] focus-within:border-white/25'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />

        {/* Steal the Light button or attached thumbnail */}
        {imageBase64 ? (
          <div className="relative group shrink-0 flex items-center gap-1.5 bg-white/[0.06] border border-white/10 rounded-xl p-1 pr-2">
            <img
              src={imageBase64}
              alt="Reference"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="text-[11px] text-white/70 font-medium hidden sm:inline">
              Light Ref
            </span>
            <button
              type="button"
              onClick={() => onImageChange(null)}
              className="p-0.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition"
              title="Remove reference image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer"
            title="Steal the Light — Drop or upload a movie still or reference photo"
          >
            <ImagePlus className="w-3.5 h-3.5 text-amber-300/80" />
            <span className="sm:hidden">Steal Light</span>
            <span className="hidden sm:inline">Steal the Light</span>
          </button>
        )}

        <input
          type="text"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder={
            isMobile
              ? 'Describe a mood, scene, or style...'
              : 'Paint a feeling… e.g. Monsoon night in Mumbai, warm tungsten stall light'
          }
          className="flex-1 min-w-0 bg-transparent text-sm text-[#F5F5F7] placeholder:text-white/35 focus:outline-none px-1.5 sm:px-2 py-1.5"
        />

        <button
          type="submit"
          disabled={isLoading || (!prompt.trim() && !imageBase64)}
          className="shrink-0 flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold bg-white text-[#0D0E11] hover:bg-amber-50 shadow-[0_0_20px_rgba(255,255,255,0.22)] disabled:opacity-35 disabled:shadow-none disabled:cursor-not-allowed transition cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Directing…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Forge</span>
            </>
          )}
        </button>
      </form>

      {/* Inspiration Chips */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
        {INSPIRATION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isLoading}
            onClick={() => {
              onPromptChange(chip);
              onSubmit(chip);
            }}
            className="px-2.5 py-1 rounded-full text-[11px] text-white/55 hover:text-white/95 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer truncate max-w-[260px]"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
};
