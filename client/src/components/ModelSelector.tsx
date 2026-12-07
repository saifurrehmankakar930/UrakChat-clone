import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RefreshCw } from 'lucide-react';
import type { GeminiModelInfo } from '../types/chat';

interface ModelSelectorProps {
  models: GeminiModelInfo[];
  selectedModelId: string;
  loading: boolean;
  disabled?: boolean;
  onSelect: (modelId: string) => void;
  onRefresh: () => void;
}

export function ModelSelector({
  models,
  selectedModelId,
  loading,
  disabled = false,
  onSelect,
  onRefresh,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selected = models.find((m) => m.id === selectedModelId) ?? null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 max-w-[200px] sm:max-w-[260px] rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#151D19] px-3 py-1.5 text-xs font-medium text-[#17211D] dark:text-[#F8FAFC] hover:border-[#059669]/50 dark:hover:border-[#10B981]/50 disabled:opacity-50 transition-colors cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select Gemini model"
      >
        <span className="truncate">
          {selected
            ? selected.displayName
            : loading
              ? 'Loading Gemini models...'
              : 'No Gemini models'}
        </span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-1.5 w-80 max-w-[90vw] max-h-96 overflow-y-auto rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#151D19] shadow-xl z-40"
        >
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-black/8 dark:border-white/8">
            <span className="text-xs font-semibold text-[#17211D] dark:text-[#F8FAFC]">
              Available Gemini Models
            </span>
            <button
              type="button"
              onClick={() => onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#059669] dark:text-[#10B981] hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>

          {models.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              {loading
                ? 'Fetching live models from Gemini API...'
                : 'No compatible Gemini models available for the configured API key.'}
            </div>
          ) : (
            <div className="p-1.5 space-y-1">
              {models.map((model) => {
                const active = model.id === selectedModelId;
                return (
                  <button
                    key={model.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSelect(model.id);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#059669]/10 dark:bg-[#10B981]/14 text-[#17211D] dark:text-[#F8FAFC]'
                        : 'hover:bg-black/4 dark:hover:bg-white/5 text-[#17211D] dark:text-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {model.displayName}
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 shrink-0 text-[#059669] dark:text-[#10B981]" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {model.id}
                    </div>
                    <div className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {model.capabilities.join(' · ')}
                      {model.inputTokenLimit
                        ? ` · ${Math.round(model.inputTokenLimit / 1000).toLocaleString()}k ctx`
                        : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
