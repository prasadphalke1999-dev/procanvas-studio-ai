import React, { useEffect } from 'react';
import { X, HelpCircle } from 'lucide-react';

interface ImportGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GUIDE_ITEMS = [
  {
    app: 'Pro Canvas & Procreate',
    files: '.swatches + Grain .png',
    steps:
      'Open Palettes → + → Import to load .swatches; open Brush Studio → Grain → Import to load the 256×256 .png texture and match the displayed Stabilization & Taper values.',
  },
  {
    app: 'Adobe Illustrator & Photoshop',
    files: '.ase / .aco',
    steps:
      'Open Swatches Panel Menu (☰) → Open Swatch Library → Other Library (Illustrator) or Swatches → Import Swatches (Photoshop).',
  },
  {
    app: 'Clip Studio Paint',
    files: '.aco',
    steps:
      'Open Color Set → Edit Color Set → Import Color Set and select the .aco file.',
  },
  {
    app: 'Krita, GIMP & Aseprite',
    files: '.gpl',
    steps:
      'Import the .gpl file via the Palette Docker / Palettes Menu.',
  },
  {
    app: 'Studio Card',
    files: '.png',
    steps:
      'Drop onto a reference layer in your illustration app or share directly on social media.',
  },
];

export const ImportGuideModal: React.FC<ImportGuideModalProps> = ({
  isOpen,
  onClose,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#16181D] border border-white/[0.1] shadow-2xl p-5 sm:p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-300" />
            <h2 className="text-sm font-medium text-[#F5F5F7]">
              How to Import Your Studio Bundle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            aria-label="Close import guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5 max-h-[65vh] overflow-y-auto pr-1">
          {GUIDE_ITEMS.map((item) => (
            <div
              key={item.app}
              className="rounded-xl bg-[#0D0E11] border border-white/[0.06] p-3.5 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#F5F5F7]">
                  {item.app}
                </span>
                <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-white/[0.05] text-white/60 border border-white/[0.06]">
                  {item.files}
                </span>
              </div>
              <p className="text-xs text-white/60 leading-relaxed">{item.steps}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
