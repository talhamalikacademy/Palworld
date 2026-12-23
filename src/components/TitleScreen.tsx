import { Volume2, VolumeX, Play, RotateCcw } from 'lucide-react';
import { PWAInstallButton } from '../hooks/usePWA';

interface TitleScreenProps {
  hasSavedGame: boolean;
  muted: boolean;
  voiceConnected?: boolean;
  voicePeerCount?: number;
  loading?: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onToggleMute: () => void;
  onOpenVoice?: () => void;
}

const STATIC_HERO_IMAGE = '/src/assets/images/hero_coastal_uhd_1798012477343.jpg';

const SHORTCUT_KEYS: { key: string; label: string }[] = [
  { key: 'WASD', label: 'Move' },
  { key: 'Shift', label: 'Sprint' },
  { key: 'Space', label: 'Jump' },
  { key: 'F', label: 'Use' },
  { key: 'Q', label: 'Orb' },
  { key: 'E', label: 'Beast' },
  { key: 'M', label: 'Map' },
  { key: 'H', label: 'Heal' },
];

export function TitleScreen({
  hasSavedGame,
  muted,
  loading = false,
  onNewGame,
  onContinue,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 overflow-hidden bg-[#0c4a6e] select-none">
      {/* Crisp Static Full-Bleed Hero Image — zero video, zero slideshow, zero blur */}
      <img
        src={STATIC_HERO_IMAGE}
        alt="Sunlit coastal wooden village with turquoise ocean, snowy mountain peaks, giant world tree, and wild creatures"
        referrerPolicy="no-referrer"
        decoding="async"
        fetchPriority="high"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      {/* Clean subtle bottom-left edge scrim for crisp text legibility without fogging the image */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(25deg, rgba(6, 26, 40, 0.48) 0%, rgba(6, 26, 40, 0.14) 38%, rgba(6, 26, 40, 0) 65%)',
        }}
      />

      {/* Foreground Asymmetric Layout */}
      <div className="relative z-10 h-full w-full flex flex-col justify-between p-5 sm:p-8 lg:p-10">
        {/* Top Row: Compact Controls at top-right */}
        <div className="flex items-start justify-end gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-lg bg-[#fffdf8] hover:bg-white border border-[#cbd5e1] text-[#0f2936] transition-colors cursor-pointer shadow-lg"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Bottom Row: Brand Card (bottom-left) + Compact Key Legend (bottom-right) */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          {/* Bottom-Left Solid Crisp Brand & Action Card */}
          <div className="w-full max-w-[410px] rounded-2xl bg-[#fffdf8] border border-[#dce6ec] shadow-[0_20px_50px_rgba(4,22,34,0.34)] p-6 sm:p-7">
            <h1 className="font-display text-4xl sm:text-[44px] font-extrabold leading-none tracking-tight text-[#0c2633]">
              Beasts<span className="text-[#0284c7]">World</span>
            </h1>
            <p className="text-[14px] text-[#33505f] mt-2.5 leading-snug font-medium">
              Tame wild creatures, craft your camp, and cross sunlit islands to rescue your friends.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 mt-5">
              {hasSavedGame && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onContinue}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] disabled:opacity-60 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {loading ? 'Loading...' : 'Continue'}
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={onNewGame}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm disabled:opacity-60 ${
                  hasSavedGame
                    ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] border border-[#cbd5e1] text-[#0f2936]'
                    : 'bg-[#0284c7] hover:bg-[#0369a1] text-white'
                }`}
              >
                {hasSavedGame ? (
                  <RotateCcw className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                {loading ? 'Starting...' : hasSavedGame ? 'New Game' : 'Start Adventure'}
              </button>
            </div>
          </div>

          {/* Bottom-Right Compact Key Reference Card */}
          <div className="self-start lg:self-end rounded-xl bg-[#0c2633]/92 border border-white/15 shadow-[0_14px_34px_rgba(4,22,34,0.32)] px-3.5 py-2.5">
            <div className="grid grid-cols-4 gap-x-3.5 gap-y-1.5 text-[11px]">
              {SHORTCUT_KEYS.map((item) => (
                <div key={item.key} className="flex items-center gap-1.5 whitespace-nowrap">
                  <kbd className="font-mono-num font-semibold text-[#0c2633] bg-[#fef08a] px-1.5 py-0.5 rounded text-[10px] leading-none">
                    {item.key}
                  </kbd>
                  <span className="text-[#e2f1f8] font-medium">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
