import { useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { translateAllergen, type AppLanguage } from '../i18n';

const DEFAULT_PRESETS = ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];

function cleanCustomAllergen(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]+/gi, '')
    .replace(/\s+/g, '_')
    .slice(0, 32);
}

export function AllergenSelector({
  selected,
  onChange,
  presets = DEFAULT_PRESETS,
  uiLanguage = 'en',
  label,
  compact = false,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
  presets?: string[];
  uiLanguage?: AppLanguage;
  label?: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState('');

  const presetSet = new Set(presets);
  const customSelected = selected.filter((a) => !presetSet.has(a));
  const allChips = [...presets, ...customSelected];

  const toggle = (allergen: string) => {
    onChange(selected.includes(allergen) ? selected.filter((x) => x !== allergen) : [...selected, allergen]);
  };

  const addCustom = () => {
    const pieces = draft
      .split(/[,;]+/)
      .map(cleanCustomAllergen)
      .filter((x) => x.length >= 2);
    if (pieces.length === 0) return;
    const next = [...new Set([...selected, ...pieces])];
    onChange(next);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      {label && <span className="block text-xs font-bold text-[#161616]">{label}</span>}

      <div className="flex flex-wrap gap-1.5">
        {allChips.map((a) => {
          const active = selected.includes(a);
          const isCustom = !presetSet.has(a);
          const displayLabel = isCustom ? a.replace(/_/g, ' ') : translateAllergen(uiLanguage, a);
          return (
            <button
              key={a}
              type="button"
              onClick={() => toggle(a)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#E6E8EC] bg-[#F2F4F6] text-[#5C636A] hover:border-[#F7A623]'
              }`}
              title={active ? `Remove ${displayLabel}` : `Block ${displayLabel}`}
            >
              {active ? `✕ ${displayLabel}` : displayLabel}
              {isCustom && active && (
                <span className="ml-1 rounded bg-[#991B1B]/10 px-1 text-[9px] uppercase">custom</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder="Add any allergy (e.g. mushroom, garlic, coconut, sesame)..."
          className={`${
            compact ? 'h-9 text-xs' : 'h-10 text-xs'
          } min-w-0 flex-1 rounded-full border border-[#E2E5EA] bg-[#ECEEF0] px-3.5 text-[#161616] outline-none placeholder:text-[#7A828A] focus:border-[#8CC63F] focus:bg-white`}
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={draft.trim().length < 2}
          className={`${
            compact ? 'h-9 px-3.5' : 'h-10 px-4'
          } inline-flex shrink-0 items-center gap-1 rounded-full bg-[#8CC63F] text-xs font-extrabold text-[#161616] transition hover:bg-[#76AD2E] hover:text-white disabled:cursor-not-allowed disabled:opacity-45`}
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <p className="flex items-center gap-1 text-[10.5px] font-medium text-[#5C636A]">
        <ShieldAlert className="h-3 w-3 shrink-0 text-[#F7A623]" />
        Twiggy Genie &amp; MCP enforce every custom allergy you add here automatically.
      </p>
    </div>
  );
}
