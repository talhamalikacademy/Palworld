import { Volume2, VolumeX, Play, RotateCcw } from 'lucide-react';
import { QualityLevel } from '../types/aether';
import { PWAInstallButton } from '../hooks/usePWA';

interface TitleScreenProps {
  hasSavedGame: boolean;
  quality: QualityLevel;
  muted: boolean;
  voiceConnected?: boolean;
  voicePeerCount?: number;
  onNewGame: () => void;
  onContinue: () => void;
  onSetQuality: (q: QualityLevel) => void;
  onToggleMute: () => void;
  onOpenVoice?: () => void;
}

const TITLE_CONTROL_ITEMS: { key: string; label: string }[] = [
  { key: 'WASD', label: 'Walk' },
  { key: 'Shift', label: 'Run Fast' },
  { key: 'Space', label: 'Jump / Fly Up' },
  { key: 'Ctrl', label: 'Dodge Roll' },
  { key: 'LMB', label: 'Hit / Break' },
  { key: 'RMB', label: 'Block / Aim' },
  { key: 'Q', label: 'Throw Ball' },
  { key: 'E', label: 'Call Pet' },
  { key: 'T', label: 'Pet Orders' },
  { key: 'B', label: 'Build Home' },
  { key: 'P', label: 'Compendium' },
  { key: 'M', label: 'World Map' },
];

export function TitleScreen({
  hasSavedGame,
  quality,
  muted,
  onNewGame,
  onContinue,
  onSetQuality,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Top Bar: Sound, PWA Install & Quality */}
      <div className="flex flex-wrap items-center justify-end gap-2 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton compact />

          <div className="flex items-center gap-1 bg-slate-950/84 border border-white/10 rounded-xl p-1 shadow-lg">
            {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSetQuality(q)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  quality === q
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-xl bg-slate-950/84 border border-white/10 text-slate-200 hover:text-white cursor-pointer shadow-lg"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Bottom Hero Title & Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pointer-events-auto">
        <div className="max-w-xl bg-slate-950/88 border border-white/10 rounded-2xl p-6 shadow-2xl">
          <p className="text-xs font-medium text-sky-300 mb-1.5">
            Windswept Hills · Bamboo Grove · Eastern Wilds · Desiccated Desert · Isle of Silence · Mount Obsidian · Astral Mountains · Sakurajima · Feybreak
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white">
            PALWORLD 1.0
          </h1>
          <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
            Explore 110 connected countries across a lush continent, chop trees and break stone, build your own house, hatch eggs in 5-minute incubators, free stranger jails, and battle with one partner at a time.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-5">
            {hasSavedGame && (
              <button
                type="button"
                onClick={onContinue}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Continue from Last Save
              </button>
            )}
            <button
              type="button"
              onClick={onNewGame}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer ${
                hasSavedGame
                  ? 'bg-slate-800 hover:bg-slate-700 text-white'
                  : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
              }`}
            >
              {hasSavedGame ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {hasSavedGame ? 'Start New Game' : 'Play Now'}
            </button>
          </div>
        </div>

        {/* Clean Contained Control Pills Inside Box */}
        <div className="hidden lg:block w-80 bg-slate-950/88 border border-white/10 rounded-2xl p-4 shadow-xl space-y-2.5">
          <div className="text-xs font-semibold text-white">Quick Controls</div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {TITLE_CONTROL_ITEMS.map((item) => (
              <div
                key={item.key}
                className="min-w-0 overflow-hidden flex items-center gap-1.5 bg-slate-900/80 rounded-lg px-2 py-1"
              >
                <span className="font-mono-num font-bold text-cyan-300 bg-slate-800/90 px-1.5 py-0.5 rounded text-[10px] shrink-0">
                  {item.key}
                </span>
                <span className="text-slate-200 truncate">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
