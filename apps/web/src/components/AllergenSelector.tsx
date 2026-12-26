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
      {label && <span className="block text-xs font-bold text-[#2C1A10]">{label}</span>}

      {/* Preset + Custom Selected Pills */}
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
                  ? 'border-[#C0362C] bg-[#FDE8E6] text-[#9C2921]'
                  : 'border-[#E7D2B9] bg-[#FBF3E8] text-[#6F5442] hover:border-[#D96B1B]'
              }`}
              title={active ? `Remove ${displayLabel}` : `Block ${displayLabel}`}
            >
              {active ? `✕ ${displayLabel}` : displayLabel}
              {isCustom && active && (
                <span className="ml-1 rounded bg-[#9C2921]/10 px-1 text-[9px] uppercase">custom</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Custom Allergy Input */}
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
            compact ? 'h-8 text-xs' : 'h-9 text-xs'
          } min-w-0 flex-1 rounded-xl border border-[#DFC4A6] bg-white px-3 text-[#2C1A10] outline-none placeholder:text-[#8F7360] focus:border-[#D96B1B]`}
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={draft.trim().length < 2}
          className={`${
            compact ? 'h-8 px-2.5' : 'h-9 px-3'
          } inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#D96B1B] text-xs font-extrabold text-white transition hover:bg-[#B85612] disabled:cursor-not-allowed disabled:opacity-45`}
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <p className="flex items-center gap-1 text-[10.5px] font-medium text-[#6F5442]">
        <ShieldAlert className="h-3 w-3 shrink-0 text-[#D96B1B]" />
        Twiggy Genie &amp; MCP enforce every custom allergy you add here automatically.
      </p>
    </div>
  );
}
