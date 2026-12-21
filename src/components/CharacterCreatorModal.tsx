import { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { PlayerAppearance } from '../types/aether';
import { DEFAULT_PLAYER_APPEARANCE } from '../services/SaveSystem';

interface CharacterCreatorModalProps {
  onConfirm: (appearance: PlayerAppearance) => void;
  onCancel: () => void;
}

const ARCHETYPE_PRESETS: {
  id: PlayerAppearance['presetId'];
  label: string;
  tagline: string;
  data: Omit<PlayerAppearance, 'name'>;
}[] = [
  {
    id: 'ranger',
    label: 'Jungle Survivor',
    tagline: 'Teal tunic · Spiky brown hair',
    data: {
      presetId: 'ranger',
      skinTone: '#e8b995',
      outfitColor: '#1b5e54',
      hairStyle: 'spiky',
      hairColor: '#3a2b22',
      eyeColor: '#2563eb',
    },
  },
  {
    id: 'scholar',
    label: 'River Scout',
    tagline: 'Azure coat · Short cut',
    data: {
      presetId: 'scholar',
      skinTone: '#f5cfa8',
      outfitColor: '#0284c7',
      hairStyle: 'short',
      hairColor: '#1e293b',
      eyeColor: '#10b981',
    },
  },
  {
    id: 'champion',
    label: 'Camp Vanguard',
    tagline: 'Crimson cloak · Spiky hair',
    data: {
      presetId: 'champion',
      skinTone: '#c68b59',
      outfitColor: '#b91c1c',
      hairStyle: 'spiky',
      hairColor: '#1e293b',
      eyeColor: '#f59e0b',
    },
  },
];

const SKIN_SWATCHES = ['#fde2c4', '#e8b995', '#e5b282', '#c68b59', '#8d5524'];
const OUTFIT_SWATCHES = ['#1b5e54', '#0284c7', '#b91c1c', '#d97706', '#4f46e5', '#16a34a'];
const HAIR_SWATCHES = ['#3a2b22', '#1e293b', '#854d0e', '#e11d48', '#0ea5e9', '#f8fafc'];
const EYE_SWATCHES = ['#2563eb', '#10b981', '#e11d48', '#f59e0b', '#7c3aed'];
const HAIR_STYLES: { id: PlayerAppearance['hairStyle']; label: string }[] = [
  { id: 'spiky', label: 'Spiky Cut' },
  { id: 'short', label: 'Short Cut' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'twintails', label: 'Twin-Tails' },
];

export function CharacterCreatorModal({ onConfirm, onCancel }: CharacterCreatorModalProps) {
  const [appearance, setAppearance] = useState<PlayerAppearance>({
    ...DEFAULT_PLAYER_APPEARANCE,
  });

  const applyPreset = (preset: (typeof ARCHETYPE_PRESETS)[number]) => {
    setAppearance((prev) => ({
      ...preset.data,
      name: prev.name,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Create Your Explorer</h2>
            <p className="text-xs text-slate-400">
              Choose an outfit, hairstyle, and colors before waking at the Dark Jungle river.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Cancel character creation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Live Preview + Customization Controls */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Live Stylized Explorer Portrait */}
          <div className="md:col-span-5 bg-slate-950/80 border border-white/10 rounded-xl p-5 flex flex-col items-center justify-between gap-4">
            <div className="w-full flex items-center justify-between text-xs text-slate-400">
              <span>Live Preview</span>
              <span className="text-sky-300 font-medium capitalize">{appearance.presetId}</span>
            </div>

            <svg viewBox="0 0 220 260" className="w-48 h-56 shrink-0" aria-label="Explorer avatar preview">
              <defs>
                <radialGradient id="previewBackdrop" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#0f172a" />
                </radialGradient>
              </defs>
              <rect x="10" y="10" width="200" height="240" rx="20" fill="url(#previewBackdrop)" stroke="rgba(255,255,255,0.1)" />

              {/* Back Hair Layers */}
              {appearance.hairStyle === 'ponytail' && (
                <path
                  d="M126 78 C158 90 164 134 146 168 C134 146 128 118 122 92 Z"
                  fill={appearance.hairColor}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                />
              )}
              {appearance.hairStyle === 'twintails' && (
                <>
                  <path
                    d="M72 82 C44 102 42 152 62 178 C72 152 74 124 78 96 Z"
                    fill={appearance.hairColor}
                    stroke="#0f172a"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M148 82 C176 102 178 152 158 178 C148 152 146 124 142 96 Z"
                    fill={appearance.hairColor}
                    stroke="#0f172a"
                    strokeWidth="2.5"
                  />
                </>
              )}
              {appearance.hairStyle === 'short' && (
                <path
                  d="M66 94 C66 56 154 56 154 94 L152 128 L68 128 Z"
                  fill={appearance.hairColor}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                />
              )}

              {/* Backpack & Walking Staves */}
              <rect x="64" y="128" width="12" height="58" rx="4" fill="#b48a5a" stroke="#0f172a" strokeWidth="2.5" />
              <rect x="144" y="132" width="10" height="52" rx="4" fill="#b48a5a" stroke="#0f172a" strokeWidth="2.5" />

              {/* Explorer Backpack Straps & Tunic */}
              <path
                d="M66 235 L76 162 C82 148 138 148 144 162 L154 235 Z"
                fill={appearance.outfitColor}
                stroke="#0f172a"
                strokeWidth="3"
              />
              {/* Teal Tunic Collar & Diagonal Leather Strap */}
              <path
                d="M80 154 Q110 172 140 154 Q134 140 110 144 Q86 140 80 154 Z"
                fill="#0284c7"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              <path d="M84 156 L142 230" stroke="#6b4226" strokeWidth="8" strokeLinecap="round" />
              {/* Neck */}
              <rect x="98" y="130" width="24" height="22" rx="8" fill={appearance.skinTone} stroke="#0f172a" strokeWidth="2.5" />

              {/* Head */}
              <ellipse cx="110" cy="98" rx="38" ry="40" fill={appearance.skinTone} stroke="#0f172a" strokeWidth="3" />

              {/* Chin Beard & Jaw Stubble for Spiky/Explorer Presets */}
              {(appearance.hairStyle === 'spiky' || appearance.presetId !== 'scholar') && (
                <path
                  d="M86 114 Q110 146 134 114 Q122 132 110 138 Q98 132 86 114 Z"
                  fill={appearance.hairColor}
                  stroke="#0f172a"
                  strokeWidth="2"
                />
              )}

              {/* Anime Eyes */}
              <ellipse cx="94" cy="102" rx="7" ry="9" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="94" cy="103" rx="4.5" ry="6.5" fill={appearance.eyeColor} />
              <circle cx="92" cy="99" r="2" fill="#ffffff" />

              <ellipse cx="126" cy="102" rx="7" ry="9" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="126" cy="103" rx="4.5" ry="6.5" fill={appearance.eyeColor} />
              <circle cx="124" cy="99" r="2" fill="#ffffff" />

              {/* Mouth */}
              <path d="M104 120 Q110 123 116 120" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />

              {/* Front Bangs & Hair Top */}
              <path
                d="M69 94 C70 52 150 52 151 94 C140 78 128 74 114 86 C100 72 82 78 69 94 Z"
                fill={appearance.hairColor}
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {appearance.hairStyle === 'spiky' && (
                <path
                  d="M72 72 L62 46 L88 58 L108 30 L126 58 L152 40 L146 72 Z"
                  fill={appearance.hairColor}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                />
              )}
            </svg>

            <div className="w-full text-center border-t border-white/10 pt-3">
              <div className="text-sm font-bold text-white truncate">
                {appearance.name.trim() || 'Kael'}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {HAIR_STYLES.find((h) => h.id === appearance.hairStyle)?.label} · Injured Survivor
              </div>
            </div>
          </div>

          {/* Right Column: Archetypes & Swatches */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Presets */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Starter Style</div>
                <div className="grid grid-cols-3 gap-2">
                  {ARCHETYPE_PRESETS.map((preset) => {
                    const active = appearance.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-white'
                            : 'bg-slate-950/75 border-white/10 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <div className="text-xs font-semibold">{preset.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">{preset.tagline}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Explorer Name */}
              <div>
                <label htmlFor="explorer-name-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Explorer Name
                </label>
                <input
                  id="explorer-name-input"
                  type="text"
                  maxLength={20}
                  value={appearance.name}
                  onChange={(e) => setAppearance((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Kael"
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              {/* Hair Style */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">Hair Style</div>
                <div className="grid grid-cols-4 gap-2">
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => setAppearance((p) => ({ ...p, hairStyle: hs.id }))}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
                        appearance.hairStyle === hs.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-white/30'
                      }`}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Swatches */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Skin Tone</div>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAppearance((p) => ({ ...p, skinTone: hex }))}
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                          appearance.skinTone === hex ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Skin color ${hex}`}
                      >
                        {appearance.skinTone === hex && <Check className="w-3.5 h-3.5 text-slate-950" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Outfit Color</div>
                  <div className="flex flex-wrap gap-2">
                    {OUTFIT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAppearance((p) => ({ ...p, outfitColor: hex }))}
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                          appearance.outfitColor === hex ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Outfit color ${hex}`}
                      >
                        {appearance.outfitColor === hex && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Hair Color</div>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAppearance((p) => ({ ...p, hairColor: hex }))}
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                          appearance.hairColor === hex ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Hair color ${hex}`}
                      >
                        {appearance.hairColor === hex && <Check className="w-3.5 h-3.5 text-slate-900" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Eye Color</div>
                  <div className="flex flex-wrap gap-2">
                    {EYE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAppearance((p) => ({ ...p, eyeColor: hex }))}
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                          appearance.eyeColor === hex ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Eye color ${hex}`}
                      >
                        {appearance.eyeColor === hex && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    ...appearance,
                    name: appearance.name.trim() || 'Kael',
                  })
                }
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Start Adventure
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
