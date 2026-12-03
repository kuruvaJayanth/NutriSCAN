import React, { useEffect, useState } from 'react';
import { Search, Sparkles, Camera, Scale, Flame, ArrowRight, X } from 'lucide-react';

interface CommandAction {
  id: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  category: 'Quick Compare' | 'Vision & AI' | 'Goal Presets';
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  actions: CommandAction[];
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = actions.filter(
    (a) =>
      a.title.toLowerCase().includes(query.toLowerCase()) ||
      a.subtitle.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#0e0f12]/95 border border-white/15 rounded-2xl shadow-[0_0_0_2px_rgba(0,0,0,0.6),0_0_40px_rgba(255,99,99,0.18),0_0_40px_rgba(87,193,255,0.14)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Raycast Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-[#ff6363]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or Indian food comparison..."
            className="w-full bg-transparent text-sm text-white placeholder-[#6a6b6c] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="text-xs text-[#9c9c9d] hover:text-white flex items-center gap-1"
          >
            <span className="ray-kbd">ESC</span>
            <X className="w-3.5 h-3.5 ml-1" />
          </button>
        </div>

        {/* Action Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6a6b6c]">
              No matching NutriSCAN commands found.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left hover:bg-white/[0.07] group transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-md bg-white/[0.05] border border-white/10 flex items-center justify-center">
                    {item.category === 'Vision & AI' ? (
                      <Camera className="w-3.5 h-3.5 text-[#ff6363]" />
                    ) : item.category === 'Goal Presets' ? (
                      <Flame className="w-3.5 h-3.5 text-[#ff6363]" />
                    ) : (
                      <Scale className="w-3.5 h-3.5 text-[#57c1ff]" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-[#f4f4f6] group-hover:text-white">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#9c9c9d]">{item.subtitle}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.shortcut && <span className="ray-kbd">{item.shortcut}</span>}
                  <ArrowRight className="w-3.5 h-3.5 text-[#6a6b6c] group-hover:text-white transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))
          )}
        </div>

        {/* Raycast Footer Bar */}
        <div className="px-4 py-2 bg-[#090a0c] border-t border-white/10 flex items-center justify-between text-[11px] text-[#9c9c9d]">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#ff6363]" /> NutriSCAN Raycast Command Engine
          </span>
          <span className="flex items-center gap-2">
            <span>Select</span> <span className="ray-kbd">↵</span>
          </span>
        </div>
      </div>
    </div>
  );
};