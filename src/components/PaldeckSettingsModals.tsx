import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Gift,
  Heart,
  Keyboard,
  Monitor,
  Music,
  RotateCcw,
  Save,
  Search,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameHudSnapshot, QualityLevel } from '../types/aether';
import {
  DEFAULT_KEYBINDS,
  KeyActionId,
  STATIC_MOUSE_BINDS,
  SettingsManager,
  formatKeyCode,
} from '../services/SettingsManager';
import { PWAInstallButton } from '../hooks/usePWA';

interface SettingsModalProps {
  hud: GameHudSnapshot;
  muted: boolean;
  ambientEnabled: boolean;
  onToggleMute: () => void;
  onToggleAmbient: () => void;
  onSetQuality: (q: QualityLevel) => void;
  onToggleTouch: () => void;
  onClaimSpheresBonus: () => void;
  onReviveParty: () => void;
  onSaveNow?: () => void;
  lastSavedAt?: number | null;
  onResetSave: () => void;
  onExitTitle: () => void;
  onClose: () => void;
}

const KEY_CATEGORIES = [
  'Move & Dodge',
  'Fight & Catch',
  'Survival & Camera',
  'Beast Orders',
  'Home, Map & Menus',
] as const;

export function SettingsModal({
  hud,
  muted,
  ambientEnabled,
  onToggleMute,
  onToggleAmbient,
  onSetQuality,
  onToggleTouch,
  onClaimSpheresBonus,
  onReviveParty,
  onSaveNow,
  lastSavedAt,
  onResetSave,
  onExitTitle,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'controls' | 'graphics' | 'support'>('controls');
  const [listeningAction, setListeningAction] = useState<KeyActionId | null>(null);
  const [settingsState, setSettingsState] = useState(SettingsManager.getState());
  const [keySearch, setKeySearch] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    return SettingsManager.subscribe(() => {
      setSettingsState({ ...SettingsManager.getState() });
    });
  }, []);

  useEffect(() => {
    if (!listeningAction) return;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        SettingsManager.rebind(listeningAction, e.code);
      }
      setListeningAction(null);
    };
    window.addEventListener('keydown', onCapture, { capture: true });
    return () => window.removeEventListener('keydown', onCapture, { capture: true });
  }, [listeningAction]);

  const allKeysAZ = useMemo(() => {
    const items = [
      ...DEFAULT_KEYBINDS.map((k) => ({
        keyText: formatKeyCode(settingsState.keybinds[k.action]),
        label: k.label,
      })),
      ...STATIC_MOUSE_BINDS.map((m) => ({
        keyText: m.binding,
        label: m.label,
      })),
    ].sort((a, b) => a.keyText.localeCompare(b.keyText));

    const q = keySearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) => item.keyText.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
    );
  }, [settingsState.keybinds, keySearch]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header + Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-950 border-b border-white/10">
          <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setTab('controls')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'controls' ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" /> Controls &amp; Keys (A–Z)
            </button>
            <button
              type="button"
              onClick={() => setTab('graphics')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'graphics' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Graphics
            </button>
            <button
              type="button"
              onClick={() => setTab('support')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'support' ? 'bg-emerald-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" /> Sound &amp; Help
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'controls' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-300">
                  Click any key button and press a new key to change it.
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => SettingsManager.cycleHudViewMode()}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      settingsState.hudViewMode === 'full'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-800 border-white/10 text-slate-300'
                    }`}
                  >
                    HUD View [{formatKeyCode(settingsState.keybinds.toggleKeyGuide)}]:{' '}
                    <span className="capitalize">
                      {settingsState.hudViewMode === 'full' ? 'Clean' : settingsState.hudViewMode}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => SettingsManager.resetDefaults()}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Keys
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {KEY_CATEGORIES.map((category) => (
                  <div
                    key={category}
                    className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="text-xs font-semibold text-sky-300 border-b border-white/10 pb-1.5">
                      {category}
                    </div>
                    {DEFAULT_KEYBINDS.filter((k) => k.category === category).map((entry) => {
                      const activeListening = listeningAction === entry.action;
                      const currentCode = settingsState.keybinds[entry.action];
                      return (
                        <div
                          key={entry.action}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-300">{entry.label}</span>
                          <button
                            type="button"
                            onClick={() => setListeningAction(entry.action)}
                            className={`px-2.5 py-1 rounded border font-mono-num font-semibold min-w-[68px] text-center cursor-pointer ${
                              activeListening
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-800 hover:bg-slate-700 text-white border-white/15'
                            }`}
                          >
                            {activeListening ? 'Press Key...' : formatKeyCode(currentCode)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Complete A–Z Shortcut Key List */}
              <div className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="text-xs font-semibold text-amber-300">
                    All Shortcut Keys (A–Z)
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={keySearch}
                      onChange={(e) => setKeySearch(e.target.value)}
                      placeholder="Find key or action..."
                      className="pl-7 pr-2.5 py-1 rounded-md bg-slate-900 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {allKeysAZ.map((item) => (
                    <div
                      key={`${item.keyText}-${item.label}`}
                      className="flex items-center justify-between gap-2 bg-slate-900/60 px-2.5 py-1.5 rounded border border-white/5"
                    >
                      <span className="text-slate-200">{item.label}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/15 font-mono-num font-semibold text-sky-300 shrink-0">
                        {item.keyText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Graphics Quality</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSetQuality(q)}
                      className={`py-2.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        hud.quality === q
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleTouch}
                className="w-full flex items-center justify-between py-3 px-4 rounded-xl bg-slate-950 border border-white/10 hover:border-white/25 text-xs text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Smartphone
                    className={`w-4 h-4 ${hud.touchControlsEnabled ? 'text-amber-400' : 'text-slate-500'}`}
                  />
                  On-Screen Touch Buttons
                </span>
                <span className="font-mono-num font-semibold">
                  {hud.touchControlsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-950 border border-white/10 hover:border-white/25 text-xs text-slate-200 cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>{muted ? 'Sound Off' : 'Sound On'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleAmbient}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-950 border border-white/10 hover:border-white/25 text-xs text-slate-200 cursor-pointer"
                >
                  <Music className={`w-4 h-4 ${ambientEnabled ? 'text-sky-400' : 'text-slate-500'}`} />
                  <span>{ambientEnabled ? 'Music On' : 'Music Off'}</span>
                </button>
              </div>

              <div className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">Save &amp; Offline Support</div>
                  {lastSavedAt && (
                    <span className="text-[11px] font-mono-num text-slate-400">
                      Last saved {new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onSaveNow && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveNow();
                        setJustSaved(true);
                        window.setTimeout(() => setJustSaved(false), 1800);
                      }}
                      className="flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {justSaved ? 'Saved Safely!' : 'Save Game Safely'}
                    </button>
                  )}
                  <PWAInstallButton />
                </div>
              </div>

              <div className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-semibold text-amber-300">Quick Help</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onClaimSpheresBonus}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-semibold text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Gift className="w-3.5 h-3.5" /> +10 Bonus Capture Orbs
                  </button>
                  <button
                    type="button"
                    onClick={onReviveParty}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Heart className="w-3.5 h-3.5" /> Full Heal &amp; Revive
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2 text-xs text-slate-300">
                <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <BookOpen className="w-3.5 h-3.5" /> Dark Jungle Survival &amp; Rescue Guide
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-relaxed">
                  <div className="bg-slate-900/70 rounded-lg p-2.5 border border-white/5">
                    <strong className="text-white block mb-0.5">1. Wake, Posture [Z] &amp; Camera [C]</strong>
                    Press [Z] to stand up or sit/sleep, [L] to raise your wristwatch (20 real min = 4 game hours), and [C] to switch between follow, close-up, first-person, and side camera angles.
                  </div>
                  <div className="bg-slate-900/70 rounded-lg p-2.5 border border-white/5">
                    <strong className="text-white block mb-0.5">2. Map [M], Exterior Campfire [Y] &amp; Eat [H]</strong>
                    Open your handheld map [M], gather wood and flint to spark an exterior campfire [Y] so beasts don&apos;t raid your base at night, and press [H] to eat or heal.
                  </div>
                  <div className="bg-slate-900/70 rounded-lg p-2.5 border border-white/5">
                    <strong className="text-white block mb-0.5">3. Hammer Holograms [B] &amp; Craft Bench [X]</strong>
                    Place structure holograms [B] and hammer them 4 times (nearby camp beasts help build), and assign standing two-legged beasts to help speed up timed Crafting Bench [X] recipes.
                  </div>
                  <div className="bg-slate-900/70 rounded-lg p-2.5 border border-white/5">
                    <strong className="text-white block mb-0.5">4. Rescue All 3 Friends (Stages 2–4)</strong>
                    Clear hostile guards at Frostcrown Fortress (Stage 2), Cinderpeak Ridge (Stage 3), and Hostile Tribe Citadel (Stage 4) to free your kidnapped friends!
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={onResetSave}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Save
                </button>
                <button
                  type="button"
                  onClick={onExitTitle}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Back to Title
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
