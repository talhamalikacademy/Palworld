import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Hand,
  Heart,
  Map as MapIcon,
  MapPin,
  Menu,
  Moon,
  RotateCw,
  Shield,
  Skull,
  Sun,
  Thermometer,
  Utensils,
} from 'lucide-react';
import {
  BUILD_PIECES,
  BuildPieceId,
  EGG_SPECS,
  ELEMENT_COLORS,
  GameHudSnapshot,
  PAL_SPECIES,
  PalCommandMode,
  SPHERES,
  SphereTier,
  WEAPONS,
  WeaponId,
} from '../types/aether';
import { SettingsManager, formatKeyCode } from '../services/SettingsManager';
import { CreaturePortrait } from './CreatureArtwork';
import { ItemIcon } from './ItemArtwork';

interface GameHudProps {
  hud: GameHudSnapshot;
  anyModalOpen: boolean;
  commandWheelOpen: boolean;
  onSelectCommandMode: (mode: PalCommandMode) => void;
  onOpenModal: (
    modal: 'map' | 'tech' | 'stats' | 'bag' | 'workbench' | 'palbox' | 'incubator' | 'settings' | 'compendium'
  ) => void;
  onOpenVoice?: () => void;
  voiceConnected?: boolean;
  voicePeerCount?: number;
  onPause: () => void;
  onToggleBuildMode: () => void;
  onSelectBuildPiece: (id: BuildPieceId) => void;
  onRotateBuild: () => void;
  onFlipBuild: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectSphere: (tier: SphereTier) => void;
  onSelectPartySlot: (idx: number) => void;
  onTogglePalOut: (uid: string) => void;
  onSummonPal: () => void;
  onFeedPal: (uid?: string) => void;
  onEatBerry: () => void;
  onToggleTorch: () => void;
  onCycleCamera?: () => void;
  onCyclePosture?: () => void;
  onCheckWatch?: () => void;
  onSparkFire?: () => void;
  onSkipIntro?: () => void;
  onDismissGuide?: () => void;
  onAdvanceGuide?: (action: 'next' | 'yes' | 'no' | 'accept_trade' | 'another' | 'close') => void;
  onConfirmBossCave: (accept: boolean) => void;
  onTouchMove: (nx: number, ny: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchAction: (action: 'jump' | 'dodge' | 'attack' | 'sphere' | 'interact') => void;
}

const SPHERE_CYCLE: SphereTier[] = ['standard', 'mega', 'giga', 'ultra', 'dark', 'travel'];

const CARDINAL_POINTS: { deg: number; label: string; major: boolean }[] = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE', major: false },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE', major: false },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW', major: false },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW', major: false },
];

const SPHERE_INV_KEYS: Record<SphereTier, keyof GameHudSnapshot['inventory']> = {
  standard: 'spheresStandard',
  mega: 'spheresMega',
  giga: 'spheresGiga',
  ultra: 'spheresUltra',
  dark: 'spheresDark',
  travel: 'spheresTravel',
};

function wrapSignedDeg(deg: number): number {
  let d = ((deg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

export function GameHud({
  hud,
  anyModalOpen,
  commandWheelOpen,
  onSelectCommandMode,
  onOpenModal,
  onOpenVoice,
  voiceConnected = false,
  voicePeerCount = 0,
  onPause,
  onToggleBuildMode,
  onSelectBuildPiece,
  onRotateBuild,
  onFlipBuild,
  onSelectWeapon,
  onSelectSphere,
  onSelectPartySlot,
  onTogglePalOut,
  onSummonPal,
  onFeedPal,
  onEatBerry,
  onToggleTorch,
  onCycleCamera,
  onCyclePosture,
  onCheckWatch,
  onSparkFire,
  onSkipIntro,
  onDismissGuide,
  onAdvanceGuide,
  onConfirmBossCave,
  onTouchMove,
  onTouchLook,
  onTouchAction,
}: GameHudProps) {
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);
  const moveOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [settingsState, setSettingsState] = useState(SettingsManager.getState());
  const [buildCat, setBuildCat] = useState<'all' | 'Bedroom' | 'Furniture' | 'Structure' | 'Station'>('all');

  useEffect(() => {
    return SettingsManager.subscribe(() => {
      setSettingsState({ ...SettingsManager.getState() });
    });
  }, []);

  // Clean sky compass markers: Home Base, Death Bag, and nearby Boss Cave entrances
  const cleanCompassWaypoints = useMemo(() => {
    return hud.compassMarkers
      .filter(
        (m) =>
          (m.kind === 'base' || m.kind === 'death_bag' || m.kind === 'boss') &&
          Math.abs(m.bearingDeg) <= 78
      )
      .slice(0, 4);
  }, [hud.compassMarkers]);

  if (anyModalOpen) {
    return null;
  }

  const kb = settingsState.keybinds;
  const kLabel = (action: keyof typeof kb) => formatKeyCode(kb[action]);

  const partyPals = hud.pals.filter((p) => p.slot === 'party');
  const safePartyIdx =
    partyPals.length > 0 ? ((hud.activePartyIndex % partyPals.length) + partyPals.length) % partyPals.length : 0;
  const activePal = partyPals[safePartyIdx] ?? null;
  const prevPal =
    partyPals.length >= 2 ? partyPals[(safePartyIdx - 1 + partyPals.length) % partyPals.length] : null;
  const nextPal = partyPals.length >= 3 ? partyPals[(safePartyIdx + 1) % partyPals.length] : null;

  const activePalIsOut = Boolean(activePal && hud.activeCompanionUids.includes(activePal.uid));
  const activePalIsMounted = Boolean(activePal && hud.mountedPalUid === activePal.uid);
  const activePalSpec = activePal ? PAL_SPECIES[activePal.speciesId] : null;

  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const shieldPct =
    hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100)) : 0;
  const hungerPct = Math.max(0, Math.min(100, hud.playerHunger));
  const staminaPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));

  const captureSpheres =
    (hud.inventory.spheresStandard || 0) +
    (hud.inventory.spheresMega || 0) +
    (hud.inventory.spheresGiga || 0) +
    (hud.inventory.spheresUltra || 0) +
    (hud.inventory.spheresDark || 0);
  const travelBalls = hud.inventory.spheresTravel || 0;
  const hasCaptureSpheres = captureSpheres > 0;
  const hasAnySpheres = hasCaptureSpheres || travelBalls > 0;
  const displaySphereTier: SphereTier = !hasCaptureSpheres && travelBalls > 0 ? 'travel' : hud.equippedSphere;
  const sphereSpec = SPHERES[displaySphereTier];
  const sphereCount = hud.inventory[SPHERE_INV_KEYS[displaySphereTier]] || 0;
  const hasEquippedWeapon = hud.ownedWeapons.includes(hud.equippedWeapon);
  const weaponSpec = WEAPONS[hud.equippedWeapon];
  const weaponIdx = Math.max(0, hud.ownedWeapons.indexOf(hud.equippedWeapon));

  const cycleNextSphere = () => {
    if (!hasCaptureSpheres) {
      if (travelBalls > 0 && hud.equippedSphere !== 'travel') onSelectSphere('travel');
      return;
    }
    const idx = SPHERE_CYCLE.indexOf(displaySphereTier);
    for (let step = 1; step <= SPHERE_CYCLE.length; step++) {
      const cand = SPHERE_CYCLE[(idx + step) % SPHERE_CYCLE.length];
      if ((hud.inventory[SPHERE_INV_KEYS[cand]] || 0) > 0) {
        onSelectSphere(cand);
        return;
      }
    }
  };

  const cycleNextWeapon = () => {
    if (hud.ownedWeapons.length <= 1) return;
    const idx = hud.ownedWeapons.indexOf(hud.equippedWeapon);
    onSelectWeapon(hud.ownedWeapons[(idx + 1) % hud.ownedWeapons.length]);
  };

  const healCount =
    (hud.inventory.cookedFood || 0) + (hud.inventory.berries || 0) + (hud.inventory.apples || 0);

  // Dark Jungle Rescue Quest / Mission Card
  const friendsSaved = hud.kidnappedFriends.filter((f) => f.rescued).length;
  const totalFriends = Math.max(3, hud.kidnappedFriends.length);
  const nextFriend = hud.kidnappedFriends.find((f) => !f.rescued);
  const woodCnt = hud.inventory.wood || 0;
  const flintCnt = hud.inventory.flint || 0;

  const questTitle =
    hud.posture === 'sleep'
      ? 'Wake Up'
      : !hud.hasMap
      ? 'Find Rolled Map'
      : !hud.campFireLit
      ? 'Light Exterior Campfire'
      : nextFriend
      ? `Stage ${nextFriend.stage}/4 · Save ${nextFriend.name}`
      : 'All Friends Rescued';

  const questStep =
    hud.posture === 'sleep'
      ? `Press [${kLabel('togglePosture')}] to sit up & stand beside the river.`
      : !hud.hasMap
      ? `Pick up the Rolled Map [${kLabel('interact')}] near the riverbank.`
      : !hud.campFireLit
      ? `Wood (${woodCnt}/2) · Flint (${flintCnt}/1) · Spark Campfire [${kLabel('sparkFire')}]`
      : nextFriend
      ? `${nextFriend.locationLabel} · Clear guards & open cage [${kLabel('interact')}] (${friendsSaved}/${totalFriends})`
      : `All ${totalFriends} friends rescued · ${hud.currentIsland.name}`;
  const xpPct = Math.max(0, Math.min(100, (hud.playerXp / Math.max(1, hud.playerXpNext)) * 100));

  const mountedSpec = hud.mountedSpeciesId ? PAL_SPECIES[hud.mountedSpeciesId] : null;
  const mountedSkills = mountedSpec?.activeSkills?.slice(0, 3) ?? [];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden transform-gpu">
      {hud.iFrameActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none shadow-[inset_0_0_64px_rgba(244,63,94,0.34)]"
        />
      )}

      {/* 1. Top-Center Clean Transparent Sky Compass Line (Exact Image 1 Top Red Box, ZERO Clutter) */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[min(420px,50vw)] hidden sm:block">
        <div
          className="relative h-12"
          style={{
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
            maskImage: 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
          }}
        >
          {/* Clean Horizontal Line & White Center Pointer */}
          <div className="absolute inset-x-0 top-5 h-[1.5px] bg-white/65 shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
          <div className="absolute left-1/2 top-[17px] -translate-x-1/2 w-2 h-2 rotate-45 bg-white shadow-[0_0_6px_rgba(255,255,255,0.95)] z-10" />

          {CARDINAL_POINTS.map((cp) => {
            const rel = wrapSignedDeg(cp.deg - hud.playerYawDeg);
            if (Math.abs(rel) > 84) return null;
            const leftPct = 50 + (rel / 84) * 50;
            return (
              <div
                key={cp.label}
                style={{ left: `${leftPct}%` }}
                className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
              >
                <span
                  className={`font-display leading-none tracking-wider drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                    cp.major ? 'text-xs font-bold text-white' : 'text-[10px] font-semibold text-white/80'
                  }`}
                >
                  {cp.label}
                </span>
                <div
                  className={`w-px mt-1 shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
                    cp.major ? 'h-2 bg-white/90' : 'h-1.5 bg-white/55'
                  }`}
                />
              </div>
            );
          })}

          {/* Home / Dropped Bag / Nearby Boss Cave Pins */}
          {cleanCompassWaypoints.map((m) => {
            const leftPct = 50 + (m.bearingDeg / 84) * 50;
            return (
              <div
                key={m.id}
                style={{ left: `${leftPct}%` }}
                className="absolute top-[24px] -translate-x-1/2 flex flex-col items-center"
              >
                <div
                  className={`w-3 h-3 rotate-45 border border-slate-950 shadow-md flex items-center justify-center ${
                    m.kind === 'death_bag'
                      ? 'bg-rose-400'
                      : m.kind === 'boss'
                      ? 'bg-purple-400'
                      : 'bg-amber-400'
                  }`}
                >
                  <div className="w-1 h-1 bg-white" />
                </div>
                <span className="text-[9px] font-mono-num font-bold text-white leading-none mt-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {m.distance}m
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top-Right Compact Rescue Card + Rolled Map Shortcut */}
      <div className="absolute top-3 right-3 hidden sm:flex flex-col items-end gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={() => onOpenModal('map')}
          className="flex flex-col items-stretch text-left cursor-pointer group w-[245px] shadow-xl"
        >
          <div className="bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-display font-bold text-[11px] px-2.5 py-0.5 rounded-t tracking-wide flex items-center justify-between gap-2">
            <span className="truncate">
              {hud.inBossCave ? `${hud.inBossCave.bossName} Boss Hall` : questTitle}
            </span>
            <span className="font-mono-num text-[10px] font-extrabold shrink-0">
              {hud.watchTimeFormatted}
            </span>
          </div>
          <div className="bg-[#0c1622]/90 border border-white/10 border-t-0 rounded-b px-2.5 py-1.5 flex flex-col gap-1.5 text-[11px] text-white group-hover:bg-slate-900 transition-colors">
            <div className="flex items-start gap-2">
              <span className="mt-1 w-2 h-2 rotate-45 bg-amber-400 border border-amber-200 shrink-0 shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
              <span className="leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {hud.inBossCave
                  ? `${hud.inBossCave.title} · Light Torch [${kLabel('toggleTorch')}] or Exit South Portal`
                  : questStep}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px] text-amber-200/90 font-mono-num">
              <span className={`flex items-center gap-1 ${!hud.hasMap ? 'text-slate-400' : ''}`}>
                <MapIcon className={`w-3 h-3 ${hud.hasMap ? 'text-amber-300' : 'text-slate-500'}`} />
                {hud.hasMap ? `Unroll Map [${kLabel('worldMap')}]` : 'Map Locked · Pick Up Scroll'}
              </span>
              {(hud.inventory.spheresTravel || 0) > 0 && (
                <span className="text-cyan-300 font-bold">Travel x{hud.inventory.spheresTravel}</span>
              )}
            </div>
          </div>
        </button>

        {hud.currentArea && (
          <button
            type="button"
            onClick={() => onOpenModal('map')}
            title="Click to check which Elements & Pets are in every Area"
            className="w-[245px] px-2.5 py-1.5 rounded-lg bg-[#0c1622]/90 hover:bg-slate-900 border border-cyan-400/35 shadow-xl text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-white truncate">{hud.currentArea.name}</span>
              <span className="font-mono-num text-[10px] text-cyan-200 shrink-0">
                Lv.{hud.currentArea.levelRange[0]}-{hud.currentArea.levelRange[1]}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1 mt-1">
              <div className="flex items-center gap-1 flex-wrap">
                {hud.currentArea.elements.slice(0, 3).map((el) => (
                  <span
                    key={el}
                    className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-950/90 border border-white/10 text-[9.5px] font-semibold text-slate-100"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: ELEMENT_COLORS[el] }}
                    />
                    {el}
                  </span>
                ))}
              </div>
              <span className="text-[9.5px] font-semibold text-sky-300 shrink-0">Elements &amp; Map</span>
            </div>
          </button>
        )}
      </div>

      {/* Center-Top Compact Crest Banner (Mission Milestone) */}
      {hud.missionBanner && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none select-none w-[min(360px,82vw)] bg-slate-950/90 border border-amber-400/35 rounded-xl px-4 py-2.5 shadow-xl">
          <div className="flex items-center gap-2">
            <svg
              width="28"
              height="24"
              viewBox="0 0 124 92"
              aria-hidden="true"
              className="drop-shadow-[0_0_8px_rgba(250,204,21,0.65)] opacity-90 shrink-0"
            >
              <defs>
                <linearGradient id="worldTreeGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="55%" stopColor="#fde047" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0.65" />
                </linearGradient>
              </defs>
              <polygon
                points="62,6 104,46 62,86 20,46"
                fill="rgba(251,191,36,0.18)"
                stroke="rgba(254,240,138,0.65)"
                strokeWidth="2"
              />
              <path
                d="M62 14 C46 14 34 23 32 35 C25 38 23 47 29 53 C36 59 48 58 55 55 L55 76 L45 83 L79 83 L69 76 L69 55 C76 58 88 59 95 53 C101 47 99 38 92 35 C90 23 78 14 62 14 Z"
                fill="url(#worldTreeGold)"
              />
            </svg>
            <div className="text-[11px] font-display font-bold tracking-wider uppercase text-amber-300">
              {hud.missionBanner.eyebrow}
            </div>
          </div>

          <div className="w-4/5 h-[1px] my-1 bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" />

          <div className="font-display text-base sm:text-lg font-bold tracking-wide text-white text-center">
            {hud.missionBanner.title}
          </div>

          {hud.missionBanner.hint && (
            <button
              type="button"
              onClick={() => onOpenModal('tech')}
              className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-slate-200 pointer-events-auto cursor-pointer hover:text-amber-200"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[9px] font-mono-num font-bold shadow">
                {kLabel('inventoryTab')}
              </kbd>
              <span>View Mission Info</span>
            </button>
          )}
        </div>
      )}

      {/* Alpha Boss Health Banner */}
      {hud.bossBanner && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 w-[min(400px,82vw)] bg-slate-950/92 border border-rose-500/50 rounded-lg px-3 py-1.5 shadow-xl">
          <div className="flex items-center justify-between text-xs mb-1">
            <div className="flex items-center gap-1.5">
              <Skull className="w-3.5 h-3.5 text-rose-400" />
              <span className="font-display font-bold text-white">{hud.bossBanner.name}</span>
              <span className="text-[11px] text-slate-400">· {hud.bossBanner.title}</span>
            </div>
            <span
              className="font-mono-num font-bold text-[11px]"
              style={{ color: ELEMENT_COLORS[hud.bossBanner.element] }}
            >
              Lv.{hud.bossBanner.level} · {hud.bossBanner.hp}/{hud.bossBanner.maxHp}
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossBanner.hp / Math.max(1, hud.bossBanner.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Top-Left Corner: LV XX + XP Bar + Menu Button + 4–6 Party Pal Status Strip */}
      <div className="absolute top-3 left-3 flex flex-col items-start gap-2 pointer-events-auto">
        <div className="flex flex-col gap-1">
          <div className="flex items-end gap-2 leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span className="text-[11px] font-display font-semibold tracking-wider text-slate-200">
              LV
            </span>
            <span className="font-mono-num text-xl font-black text-white leading-none">
              {String(hud.playerLevel).padStart(2, '0')}
            </span>
            <span className="ml-auto font-mono-num text-[10px] text-cyan-200 font-semibold">
              {hud.playerXp}/{hud.playerXpNext}
            </span>
          </div>
          <div className="w-[164px] h-1.5 bg-slate-950/80 border border-white/15 rounded-sm overflow-hidden shadow">
            <div
              className="h-full bg-gradient-to-r from-amber-300 to-cyan-300 transition-all"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPause}
            title="Menu & Features [ESC]"
            className="h-7 px-3 rounded-full bg-slate-950/85 border border-white/15 hover:bg-slate-900 text-slate-100 flex items-center gap-1.5 text-xs font-semibold cursor-pointer shadow-lg"
          >
            <Menu className="w-3.5 h-3.5 text-amber-300" />
            <span>Menu</span>
          </button>
          {onOpenVoice && (
            <button
              type="button"
              onClick={onOpenVoice}
              className="h-7 px-2.5 rounded-full bg-slate-950/85 border border-white/15 hover:bg-slate-900 text-slate-200 text-[11px] font-semibold cursor-pointer shadow-lg"
            >
              {voiceConnected ? `Voice (${voicePeerCount})` : 'Voice'}
            </button>
          )}
        </div>

        {/* Top-Left Party List (Only rendered once at least 1 Beast is tamed) */}
        {partyPals.length > 0 && (
          <div className="flex flex-col gap-1 w-[178px]">
            {Array.from({ length: hud.maxPartySize }, (_, idx) => partyPals[idx] ?? null).map((pal, idx) => {
              if (!pal) {
                return (
                  <div
                    key={`empty_${idx}`}
                    className="h-7 rounded border border-white/10 bg-slate-950/45 flex items-center px-2 text-[9px] font-mono-num text-slate-500"
                  >
                    Slot {idx + 1} · Empty
                  </div>
                );
              }
              const isSelected = idx === safePartyIdx;
              const isOut = hud.activeCompanionUids.includes(pal.uid);
              const isMounted = hud.mountedPalUid === pal.uid;
              const isKo = pal.hp <= 0;
              const palHpPct = Math.max(0, Math.min(100, (pal.hp / Math.max(1, pal.maxHp)) * 100));
              const healSec = Math.ceil(pal.healTimerSec ?? 0);
              return (
                <button
                  key={pal.uid}
                  type="button"
                  onClick={() => onSelectPartySlot(idx)}
                  onDoubleClick={() => onTogglePalOut(pal.uid)}
                  title={`${pal.nickname} Lv.${pal.level} · Click to select, Double-click to toggle summon`}
                  className={`h-8 px-1.5 rounded border flex items-center gap-1.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900/90 border-amber-300/80 shadow-md'
                      : isOut
                      ? 'bg-emerald-950/75 border-emerald-400/55'
                      : 'bg-slate-950/70 border-white/15 hover:border-white/40'
                  } ${isKo ? 'opacity-65' : ''}`}
                >
                  <div className="relative shrink-0">
                    <CreaturePortrait speciesId={pal.speciesId} size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 text-[10px] leading-none">
                      <span className="font-mono-num text-slate-300 font-bold">Lv.{pal.level}</span>
                      <span className="truncate text-white font-semibold flex-1">{pal.nickname}</span>
                      {isMounted ? (
                        <span className="text-[8px] font-bold text-sky-300">RIDE</span>
                      ) : isOut ? (
                        <span className="text-[8px] font-bold text-emerald-300">OUT</span>
                      ) : isKo ? (
                        <span className="text-[8px] font-bold text-rose-400">KO</span>
                      ) : healSec > 0 ? (
                        <span className="text-[8px] font-mono-num font-bold text-emerald-300">+{healSec}s</span>
                      ) : null}
                    </div>
                    <div className="w-full h-1 bg-slate-900 rounded-sm overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all ${
                          isKo ? 'bg-rose-500' : healSec > 0 ? 'bg-cyan-300' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${palHpPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
            <div className="text-[9px] font-mono-num text-cyan-200/90 px-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              Active Squad: {hud.activeCompanionUids.length}/{hud.maxActiveSquad}
            </div>
          </div>
        )}
      </div>

      {/* Middle-Left Loot Feed + Contextual Key Hint Card */}
      {(hud.recentLoot.length > 0 || hud.tutorialHint) && (
        <div className="hidden sm:flex flex-col items-start gap-2 max-w-[265px] absolute left-3 bottom-52">
          {hud.recentLoot.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-1.5 text-xs font-medium text-cyan-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
            >
              {activePal && (
                <span className="w-5 h-5 rounded-full bg-slate-950/75 border border-white/20 flex items-center justify-center shrink-0">
                  <CreaturePortrait speciesId={activePal.speciesId} size={15} />
                </span>
              )}
              <span className="truncate">{item.text}</span>
            </div>
          ))}

          {hud.tutorialHint && (
            <div className="bg-[#10241d]/88 border border-emerald-400/25 rounded px-3 py-2 shadow-lg text-xs text-white leading-snug">
              {hud.tutorialHint.keys.map((keyCap) => (
                <kbd
                  key={keyCap}
                  className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold shadow"
                >
                  {keyCap}
                </kbd>
              ))}
              <span>{hud.tutorialHint.text}</span>
            </div>
          )}
        </div>
      )}

      {/* 2. Bottom-Left Panel: [1][E][3] Summon Wheel + Player Shield/HP/Hunger + Thermometer & Sun/Moon Dial */}
      <div className="absolute bottom-3 left-3 flex flex-col items-start gap-1.5 pointer-events-auto max-w-[300px]">
        {partyPals.length > 0 && (
          <div className="flex flex-col gap-1.5 w-full">
            {/* Palworld Party Carousel: [1] Prev · ([E] Active Hero) · Next [3] */}
            {activePal && activePalSpec && (
              <div className="flex flex-col items-center w-[235px]">
                <div className="flex items-center justify-center gap-3">
                  {prevPal ? (
                    <button
                      type="button"
                      onClick={() => onSelectPartySlot(safePartyIdx - 1)}
                      title={`Previous: ${prevPal.nickname} [${kLabel('partyPrev')}]`}
                      className="relative w-10 h-10 rounded-full bg-slate-950/75 border border-white/30 hover:border-white/60 flex items-center justify-center cursor-pointer shadow-lg"
                    >
                      <CreaturePortrait speciesId={prevPal.speciesId} size={30} />
                      <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 rounded bg-white text-slate-950 text-[9px] font-mono-num font-bold leading-none shadow">
                        {kLabel('partyPrev')}
                      </span>
                    </button>
                  ) : (
                    <div className="w-10 h-10" />
                  )}

                  {/* Hero Pal Circle with Top [E] Badge & Cyan Active Ring */}
                  <button
                    type="button"
                    onClick={onSummonPal}
                    title={
                      activePalIsOut
                        ? `Return ${activePal.nickname} [${kLabel('summonRecall')}]`
                        : `Summon ${activePal.nickname} [${kLabel('summonRecall')}]`
                    }
                    className={`relative w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all border-2 shadow-xl ${
                      activePal.hp <= 0
                        ? 'bg-slate-950/85 border-rose-500/75 grayscale'
                        : activePalIsOut
                        ? 'bg-cyan-950/75 border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.55)]'
                        : 'bg-slate-950/80 border-sky-300/60 hover:border-amber-300'
                    }`}
                  >
                    <CreaturePortrait speciesId={activePal.speciesId} size={44} />
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-white text-slate-950 text-[9px] font-mono-num font-bold leading-none shadow">
                      {kLabel('summonRecall')}
                    </span>
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-[8px] font-bold uppercase leading-none shadow ${
                        activePal.hp <= 0
                          ? 'bg-rose-500 text-white'
                          : activePalIsMounted
                          ? 'bg-sky-400 text-slate-950'
                          : activePalIsOut
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-900 text-slate-200 border border-white/25'
                      }`}
                    >
                      {activePal.hp <= 0
                        ? 'KO'
                        : activePalIsMounted
                        ? 'Ride'
                        : activePalIsOut
                        ? 'Out'
                        : 'Ready'}
                    </span>
                  </button>

                  {nextPal ? (
                    <button
                      type="button"
                      onClick={() => onSelectPartySlot(safePartyIdx + 1)}
                      title={`Next: ${nextPal.nickname} [${kLabel('partyNext')}]`}
                      className="relative w-10 h-10 rounded-full bg-slate-950/75 border border-white/30 hover:border-white/60 flex items-center justify-center cursor-pointer shadow-lg"
                    >
                      <CreaturePortrait speciesId={nextPal.speciesId} size={30} />
                      <span className="absolute -right-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 rounded bg-white text-slate-950 text-[9px] font-mono-num font-bold leading-none shadow">
                        {kLabel('partyNext')}
                      </span>
                    </button>
                  ) : (
                    <div className="w-10 h-10" />
                  )}
                </div>

                {/* Element Icon + Lv.XX + Pal Name + Slim Green Health Bar */}
                <div className="w-full mt-2 px-1">
                  <div className="flex items-center justify-between gap-1.5 text-[11px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="w-3 h-3 rounded-sm rotate-45 shrink-0 border border-white/40"
                        style={{ backgroundColor: ELEMENT_COLORS[activePalSpec.element] }}
                      />
                      <span className="px-1 rounded bg-slate-950/85 border border-white/25 font-mono-num text-[10px] font-bold text-white shrink-0">
                        {activePal.level}
                      </span>
                      <span className="font-display font-semibold text-white truncate">
                        {activePal.nickname}
                      </span>
                    </div>
                    {activePal.hp < activePal.maxHp ? (
                      <button
                        type="button"
                        onClick={() => onFeedPal(activePal.uid)}
                        title="Feed/Revive Pal"
                        className="text-[10px] font-mono-num font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer shrink-0"
                      >
                        {activePal.hp <= 0 ? 'Revive' : `${activePal.hp}/${activePal.maxHp}`}
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono-num text-white/90 shrink-0">
                        {activePal.hp}/{activePal.maxHp}
                      </span>
                    )}
                  </div>
                  <div className="w-full h-1.5 bg-slate-950/75 border border-white/15 rounded-sm overflow-hidden mt-0.5">
                    <div
                      className={`h-full transition-all ${
                        activePal.hp / Math.max(1, activePal.maxHp) <= 0.3
                          ? 'bg-rose-400'
                          : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (activePal.hp / Math.max(1, activePal.maxHp)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1 mt-1">
                    <div className="h-1 bg-slate-950/80 rounded-sm overflow-hidden" title={`Stamina: ${activePal.stamina ?? 100}/${activePal.maxStamina ?? 100}`}>
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{
                          width: `${Math.max(0, Math.min(100, ((activePal.stamina ?? 100) / Math.max(1, activePal.maxStamina ?? 100)) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="h-1 bg-slate-950/80 rounded-sm overflow-hidden" title={`Energy: ${activePal.energy ?? 100}/${activePal.maxEnergy ?? 100}`}>
                      <div
                        className="h-full bg-sky-400 transition-all"
                        style={{
                          width: `${Math.max(0, Math.min(100, ((activePal.energy ?? 100) / Math.max(1, activePal.maxEnergy ?? 100)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom-Left Status Strips + Player Bars + Thermometer + Wristwatch Dial */}
        {(hud.nightAmbushRisk || hud.isTired) && (
          <div className="flex flex-col gap-1 w-[265px] text-[10.5px] font-medium">
            {hud.isTired && (
              <div className="px-2.5 py-1 rounded bg-rose-950/95 border border-rose-400/60 text-rose-200 font-bold tracking-wide shadow">
                YOU ARE TIRED · Walking Slowly · Sleep in a Bed [{kLabel('interact')}]
              </div>
            )}
            {hud.nightAmbushRisk && (
              <div className="px-2.5 py-1 rounded bg-amber-950/90 border border-amber-400/45 text-amber-200">
                Night Ambush Risk · Light Exterior Fire [{kLabel('sparkFire')}] / Torch [{kLabel('toggleTorch')}]
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-0.5">
          <div className="space-y-1 w-[190px]">
            {/* Blue Shield Bar */}
            <div className="flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-sky-300 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
              <div className="relative flex-1 h-2 bg-slate-950/70 rounded-sm overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>
            </div>

            {/* Green Player Health Bar */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onEatBerry}
                title={healCount > 0 ? `Eat Food / Heal [${kLabel('eatBerry')}] (${healCount} left)` : 'Health'}
                className="shrink-0 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-white fill-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
              </button>
              <div className="relative flex-1 h-4 bg-slate-950/75 rounded-sm overflow-hidden border border-white/20">
                <div
                  className={`h-full transition-all ${
                    hpPct <= 25 ? 'bg-rose-500' : 'bg-gradient-to-r from-emerald-500 to-green-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono-num font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {hud.playerHp} / {hud.playerMaxHp}
                </span>
              </div>
            </div>

            {/* Orange Food/Hunger Bar + Slim Stamina */}
            <div className="flex items-center gap-1.5">
              <Utensils className="w-3 h-3 text-white shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
              <div className="flex-1 space-y-0.5">
                <div className="relative w-full h-2 bg-slate-950/75 rounded-sm overflow-hidden border border-white/15">
                  <div
                    className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
                    style={{ width: `${hungerPct}%` }}
                  />
                </div>
                {staminaPct < 99 && (
                  <div className="relative w-full h-1 bg-slate-950/70 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-amber-300 transition-all"
                      style={{ width: `${staminaPct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Thermometer + Sun/Moon Wristwatch Dial */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              title={
                hud.playerTemp < 0
                  ? 'Cold Climate'
                  : hud.playerTemp > 0
                  ? 'Hot Climate'
                  : 'Mild Climate'
              }
              className="px-2 h-10 rounded-full bg-slate-950/85 border border-white/25 flex flex-col items-center justify-center gap-0.5 shadow-lg"
            >
              <Thermometer
                className={`w-3.5 h-3.5 ${
                  hud.playerTemp < 0
                    ? 'text-cyan-300'
                    : hud.playerTemp > 0
                    ? 'text-orange-400'
                    : 'text-emerald-300'
                }`}
              />
              <span
                className={`text-[8px] font-mono-num font-bold leading-none ${
                  hud.playerTemp < 0
                    ? 'text-cyan-300'
                    : hud.playerTemp > 0
                    ? 'text-orange-300'
                    : 'text-emerald-300'
                }`}
              >
                {hud.playerTemp < 0 ? 'COLD' : hud.playerTemp > 0 ? 'HOT' : 'MILD'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onCheckWatch?.()}
              title={`Watch: ${hud.watchTimeFormatted} (${hud.timeOfDayLabel}) · Click or [${kLabel('checkWatch')}] to Raise Wristwatch`}
              className="px-2 h-10 rounded-full bg-slate-950/80 border border-white/25 hover:border-amber-300/75 flex flex-col items-center justify-center shadow-lg cursor-pointer transition-colors"
            >
              {hud.isNight ? (
                <Moon className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span className="text-[8px] font-mono-num text-white/95 leading-none mt-0.5 whitespace-nowrap">
                {hud.watchTimeFormatted}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom-Center Mount Controls + Active Pal Skills Diamond (Exact Image 1 Style when Mounted) */}
      {hud.mountedPalUid && hud.mountedSpeciesId && !hud.buildMode && mountedSpec && (
        <div className="hidden md:flex items-center gap-3 absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-950/82 border border-white/15 rounded-xl px-3.5 py-2 shadow-xl">
          {/* Left Side: Rise / Descend / Dismount */}
          <div className="flex flex-col items-end gap-1 text-[11px] font-medium text-white">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-200">{hud.isRidingFlight ? 'Rise' : 'Jump'}</span>
              <ChevronUp className="w-3 h-3 text-slate-300" />
              <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold">
                {kLabel('jumpGlide')}
              </kbd>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-200">{hud.isRidingFlight ? 'Descend' : 'Dodge'}</span>
              <ChevronDown className="w-3 h-3 text-slate-300" />
              <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold">
                {kLabel('dodgeRoll')}
              </kbd>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold">
                {kLabel('interact')}
              </kbd>
              <span className="text-amber-200">Dismount</span>
            </div>
          </div>

          {/* Center Tilted Mount Diamond */}
          <div className="w-11 h-11 rotate-45 rounded-md bg-slate-900/90 border border-white/40 flex items-center justify-center mx-1 shrink-0">
            <div className="-rotate-45">
              <CreaturePortrait speciesId={hud.mountedSpeciesId} size={32} />
            </div>
          </div>

          {/* Right Side: Mounted Pal's Signature Active Skills */}
          <div className="flex flex-col items-start gap-1 text-[11px] font-medium text-white min-w-[140px]">
            {mountedSkills.length > 0 ? (
              mountedSkills.map((sk, idx) => (
                <div key={sk.name} className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-sm flex items-center justify-center text-[9px] font-mono-num font-bold text-slate-950 shrink-0"
                    style={{ backgroundColor: ELEMENT_COLORS[sk.element] }}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-white truncate drop-shadow">{sk.name}</span>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-1.5">
                <span
                  className="w-4 h-4 rounded-sm shrink-0"
                  style={{ backgroundColor: ELEMENT_COLORS[mountedSpec.element] }}
                />
                <span className="text-white">{mountedSpec.skillName}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Bottom-Right Panel: Survival/Camera/Beast Actions + Capture Orb & Weapon Cards */}
      <div className="absolute bottom-3 right-3 flex flex-col items-end gap-1.5 pointer-events-auto">
        {!hud.buildMode && (
          <div className="flex flex-col items-end gap-1 text-[11px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            {partyPals.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const order: PalCommandMode[] = ['aggressive', 'focus', 'passive'];
                    const next = order[(order.indexOf(hud.palCommandMode) + 1) % order.length];
                    onSelectCommandMode(next);
                  }}
                  title={`Click or hold [${kLabel('commandWheel')}] for Beast Orders`}
                  className="flex items-center gap-2 hover:text-amber-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <span>
                    Command Beast{' '}
                    <span className="text-[10px] text-amber-300 uppercase">({hud.palCommandMode})</span>
                  </span>
                  <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                    {kLabel('commandWheel')}
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={onSummonPal}
                  className="flex items-center gap-2 hover:text-cyan-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Summon Beast</span>
                  <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                    {kLabel('summonRecall')}
                  </kbd>
                </button>
              </>
            )}

            {hasCaptureSpheres && (
              <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
                <span>Throw Capture Orb</span>
                <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                  {kLabel('aimThrowSphere')}
                </kbd>
              </div>
            )}

            <button
              type="button"
              onClick={() => onCycleCamera?.()}
              className="flex items-center gap-2 hover:text-sky-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                Camera{' '}
                <span className="text-[10px] text-sky-300 uppercase">
                  ({hud.cameraMode === 'close_legs'
                    ? 'Close'
                    : hud.cameraMode === 'first_person'
                    ? '1st Person'
                    : hud.cameraMode === 'side'
                    ? 'Side'
                    : 'Follow'})
                </span>
              </span>
              <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                {kLabel('cycleCamera')}
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onCyclePosture?.()}
              className="flex items-center gap-2 hover:text-emerald-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                Posture <span className="text-[10px] text-emerald-300 uppercase">({hud.posture})</span>
              </span>
              <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                {kLabel('togglePosture')}
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onCheckWatch?.()}
              className="flex items-center gap-2 hover:text-amber-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                Watch <span className="text-[10px] font-mono-num text-amber-300">({hud.watchTimeFormatted})</span>
              </span>
              <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                {kLabel('checkWatch')}
              </kbd>
            </button>

            {(!hud.campFireLit || (woodCnt >= 2 && flintCnt >= 1)) && (
              <button
                type="button"
                onClick={() => onSparkFire?.()}
                className={`flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  woodCnt >= 2 && flintCnt >= 1 ? 'text-amber-300 hover:text-amber-200' : 'text-slate-300'
                }`}
              >
                <span>Spark Exterior Fire</span>
                <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                  {kLabel('sparkFire')}
                </kbd>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTorch}
              title={`Light / Extinguish Hand-held Torch [${kLabel('toggleTorch')}]`}
              className={`flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                hud.torchActive ? 'text-amber-300' : 'hover:text-amber-200'
              }`}
            >
              <span>
                Hand-held Torch{' '}
                <span className="text-[10px] font-mono-num uppercase">
                  ({hud.torchActive ? 'LIT' : 'OFF'})
                </span>
              </span>
              <kbd className="min-w-[20px] px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold text-center shadow">
                {kLabel('toggleTorch')}
              </kbd>
            </button>
          </div>
        )}

        {/* Side-by-Side Capture/Travel Orb & Equipped Weapon Cards (Owned Only) */}
        <div className="flex items-stretch gap-2">
          {hasAnySpheres && (
            <button
              type="button"
              onClick={cycleNextSphere}
              title={
                displaySphereTier === 'travel'
                  ? 'Travel Ball · Open Map [M] and click an unlocked shrine to warp!'
                  : 'Click or press [V] to switch Orb'
              }
              className={`w-[116px] rounded-md overflow-hidden bg-gradient-to-b from-slate-900/90 to-amber-950/85 border shadow-2xl cursor-pointer transition-colors flex flex-col ${
                displaySphereTier === 'travel'
                  ? 'border-cyan-400/70 hover:border-cyan-300'
                  : 'border-amber-300/35 hover:border-cyan-300/80'
              }`}
            >
              <div
                className={`px-2 py-0.5 text-[10px] font-semibold text-white truncate text-center border-b border-white/15 ${
                  displaySphereTier === 'travel' ? 'bg-cyan-900/90' : 'bg-teal-900/90'
                }`}
              >
                {sphereSpec.name}
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5">
                <ItemIcon kind={`sphere:${displaySphereTier}`} size={28} className="shrink-0" />
                <span className="font-mono-num text-lg font-bold leading-none drop-shadow text-white">
                  {String(sphereCount).padStart(3, '0')}
                </span>
              </div>
              <div className="flex items-center justify-center gap-1 pb-1 text-[9px] font-mono-num text-slate-200/90">
                {displaySphereTier === 'travel' && !hasCaptureSpheres ? (
                  <span>Map [M]</span>
                ) : (
                  <>
                    <span className="px-1 rounded bg-white text-slate-950 font-bold">V</span>
                    <span>{displaySphereTier === 'travel' ? 'Map [M]' : '⇄'}</span>
                  </>
                )}
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={cycleNextWeapon}
            title={hasEquippedWeapon ? 'Click or Scroll Mouse Wheel to switch Weapon' : 'Unarmed (Bare Hands) · Craft or find weapons'}
            className="w-[138px] rounded-md overflow-hidden bg-gradient-to-b from-slate-900/90 to-amber-950/85 border border-amber-300/35 hover:border-amber-300/85 shadow-2xl cursor-pointer transition-colors flex flex-col"
          >
            <div className="px-2 py-0.5 text-[10px] font-semibold text-white bg-teal-900/90 truncate text-center border-b border-white/15">
              {hasEquippedWeapon ? weaponSpec.name : 'Bare Hands'}
            </div>
            <div className="flex items-center justify-between px-2.5 py-1.5">
              {hasEquippedWeapon ? (
                <ItemIcon kind={`weapon:${hud.equippedWeapon}`} size={28} className="shrink-0" />
              ) : (
                <Hand className="w-7 h-7 text-amber-300 shrink-0" />
              )}
              <div className="flex flex-col items-end">
                <span className="font-mono-num text-sm font-bold text-cyan-300 leading-none">
                  {hasEquippedWeapon ? weaponIdx + 1 : 0}
                </span>
                <span className="font-mono-num text-[10px] text-white/85 leading-none mt-0.5 flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5 text-amber-300" />
                  {hasEquippedWeapon ? weaponSpec.damage : 12}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-1 pb-1 text-[9px] font-mono-num text-slate-200/90">
              <span>
                {hasEquippedWeapon ? `${weaponIdx + 1}/${hud.ownedWeapons.length}` : '0/0'}
              </span>
              <span>⇄</span>
            </div>
          </button>
        </div>
      </div>

      {/* Projected 3D Workbench Active Craft Timer Card */}
      {hud.workbenchOverlay && (
        <div
          style={{ left: `${hud.workbenchOverlay.x * 100}%`, top: `${hud.workbenchOverlay.y * 100}%` }}
          className="absolute -translate-x-1/2 -translate-y-full pb-2 pointer-events-none"
        >
          <div className="bg-slate-950/92 border border-amber-400/50 rounded-xl px-3 py-2 min-w-[215px] shadow-2xl space-y-1.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-200 truncate">
                  {hud.workbenchOverlay.itemLabel}
                </div>
                <div className="text-[10px] text-cyan-300 font-medium truncate">
                  {hud.workbenchOverlay.workerName
                    ? `${hud.workbenchOverlay.workerName} Crafting`
                    : 'Crafting at Workbench'}
                </div>
              </div>
              <span className="font-mono-num text-sm font-bold text-white shrink-0">
                {String(Math.floor(Math.ceil(hud.workbenchOverlay.remainingSec) / 60)).padStart(2, '0')}:
                {String(Math.ceil(hud.workbenchOverlay.remainingSec) % 60).padStart(2, '0')}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      ((hud.workbenchOverlay.totalSec - hud.workbenchOverlay.remainingSec) /
                        Math.max(1, hud.workbenchOverlay.totalSec)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Projected 3D Egg Incubator Timer Cards */}
      {hud.incubatorOverlays.map((inc) => {
        const rem = Math.ceil(inc.remainingSec);
        const hrs = Math.floor(rem / 3600);
        const mins = Math.floor((rem % 3600) / 60);
        const secs = rem % 60;
        const timerStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        const pct = Math.max(
          0,
          Math.min(100, ((inc.totalSec - inc.remainingSec) / Math.max(1, inc.totalSec)) * 100)
        );
        return (
          <div
            key={inc.structureId}
            style={{ left: `${inc.x * 100}%`, top: `${inc.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-full pb-2"
          >
            <div className="bg-slate-950/92 border border-white/20 rounded-xl px-3 py-2 min-w-[215px] shadow-2xl space-y-1.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full border-2 border-amber-400/80 bg-slate-900 flex items-center justify-center shrink-0">
                    <ItemIcon kind={`mat:${EGG_SPECS[inc.eggKind].invKey}`} size={22} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{inc.eggName}</div>
                    <div className="text-[10px] text-emerald-300 font-medium truncate">
                      {inc.ready ? 'Ready to Hatch!' : inc.comfortLabel}
                    </div>
                  </div>
                </div>
                <span className={`font-mono-num text-sm font-bold shrink-0 ${inc.ready ? 'text-emerald-300' : 'text-white'}`}>
                  {inc.ready ? '00:00:00' : timerStr}
                </span>
              </div>

              <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all ${inc.ready ? 'bg-emerald-400' : 'bg-teal-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono-num">
                <span className="text-slate-300">Speed: +{Math.round((inc.speedMult - 1) * 100)}%</span>
                <span className={inc.ready ? 'text-emerald-300 font-bold' : 'text-sky-300'}>
                  {inc.ready ? `[${kLabel('interact')}] Hatch!` : `[${kLabel('interact')}] Open`}
                </span>
              </div>
            </div>
          </div>
        );
      })}

      {/* Projected 3D Targeted Harvest Node Card */}
      {!hud.targetPal &&
        hud.targetNode &&
        hud.targetNode.x > 0.08 &&
        hud.targetNode.x < 0.92 &&
        hud.targetNode.y > 0.14 &&
        hud.targetNode.y < 0.85 && (
          <div
            style={{ left: `${hud.targetNode.x * 100}%`, top: `${hud.targetNode.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-full pb-2"
          >
            <div className="bg-slate-950/92 border border-amber-400/45 rounded-lg px-3 py-1.5 min-w-[175px] shadow-xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white truncate">{hud.targetNode.name}</span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {hud.targetNode.hp}/{hud.targetNode.maxHp}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden mt-1">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${(hud.targetNode.hp / Math.max(1, hud.targetNode.maxHp)) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-300 mt-1">
                <span>Click [LMB] to Break</span>
                <span className="text-emerald-300 font-semibold">+{hud.targetNode.dropLabel}</span>
              </div>
            </div>
          </div>
        )}

      {/* Projected 3D Target Creature Nameplate */}
      {hud.targetPal &&
        hud.targetPal.x > 0.05 &&
        hud.targetPal.x < 0.95 &&
        hud.targetPal.y > 0.14 &&
        hud.targetPal.y < 0.84 && (
          <div
            style={{ left: `${hud.targetPal.x * 100}%`, top: `${hud.targetPal.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-full pb-2"
          >
            <div
              className={`bg-slate-950/92 border rounded-lg px-3 py-1.5 min-w-[180px] ${
                hud.targetPal.isDead
                  ? 'border-slate-600 opacity-85'
                  : hud.targetPal.isCritical
                  ? 'border-rose-500/70'
                  : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">{hud.targetPal.name}</span>
                <span
                  className="font-mono-num font-bold text-[11px]"
                  style={{ color: ELEMENT_COLORS[hud.targetPal.element] }}
                >
                  Lv.{hud.targetPal.level} · {hud.targetPal.element}
                </span>
              </div>
              {hud.targetPal.signatureSkill && (
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300 mt-0.5">
                  <span className="truncate text-cyan-200">{hud.targetPal.signatureSkill}</span>
                  {hud.targetPal.powerRating !== undefined && (
                    <span className="font-mono-num text-amber-300 font-semibold shrink-0">
                      PWR {hud.targetPal.powerRating}
                    </span>
                  )}
                </div>
              )}
              <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden mt-1">
                <div
                  className={`h-full ${hud.targetPal.isCritical ? 'bg-rose-400' : 'bg-rose-500'}`}
                  style={{ width: `${(hud.targetPal.hp / Math.max(1, hud.targetPal.maxHp)) * 100}%` }}
                />
              </div>
              {(hud.targetPal.maxStamina !== undefined || hud.targetPal.maxEnergy !== undefined) && (
                <div className="grid grid-cols-2 gap-1 mt-1">
                  <div className="h-1 bg-slate-900 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${Math.max(0, Math.min(100, ((hud.targetPal.stamina ?? 100) / Math.max(1, hud.targetPal.maxStamina ?? 100)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="h-1 bg-slate-900 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-sky-400"
                      style={{
                        width: `${Math.max(0, Math.min(100, ((hud.targetPal.energy ?? 100) / Math.max(1, hud.targetPal.maxEnergy ?? 100)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] font-mono-num mt-1">
                {hud.targetPal.isDead ? (
                  <span className="text-slate-400 font-semibold">Knocked Out</span>
                ) : hud.targetPal.isDizzy ? (
                  <span className="text-amber-300 font-semibold">DIZZY (+25%)</span>
                ) : hud.targetPal.isRolling ? (
                  <span className="text-sky-300 font-semibold">ROLLING</span>
                ) : hud.targetPal.isShocked ? (
                  <span className="text-yellow-300 font-semibold">SHOCKED</span>
                ) : hud.targetPal.isStunned ? (
                  <span className="text-amber-300 font-semibold">STUNNED (+25%)</span>
                ) : hud.targetPal.isCritical ? (
                  <span className="text-rose-300 font-semibold">LOW HEALTH!</span>
                ) : (
                  <span className="text-slate-400">
                    {hud.targetPal.hp}/{hud.targetPal.maxHp}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Projected 3D Progressive Palworld Capture Ring Gauge */}
      {hud.captureWobbles.map((cw) => {
        const isCaught = cw.status === 'caught';
        const isEscaped = cw.status === 'escaped';
        const ringColor = isCaught
          ? '#facc15'
          : isEscaped
          ? '#f87171'
          : cw.chancePct >= 70
          ? '#4ade80'
          : '#38bdf8';
        const r = 27;
        const circ = 2 * Math.PI * r;
        const dashOffset = circ * (1 - Math.max(0, Math.min(100, cw.chancePct)) / 100);
        return (
          <div
            key={cw.id}
            style={{ left: `${cw.x * 100}%`, top: `${cw.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1 pointer-events-none select-none"
          >
            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r={r} fill="rgba(7,12,20,0.78)" stroke="rgba(255,255,255,0.16)" strokeWidth="5" />
                <circle
                  cx="32"
                  cy="32"
                  r={r}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  className="font-mono-num text-sm font-black tracking-tight"
                  style={{ color: ringColor, textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
                >
                  {cw.chancePct}%
                </span>
              </div>
            </div>
            <div className="bg-slate-950/90 border border-white/15 rounded-md px-2.5 py-0.5 text-center shadow-lg">
              <div className="text-[11px] font-bold text-white leading-tight whitespace-nowrap">
                {cw.speciesName} ·{' '}
                <span style={{ color: ringColor }}>{cw.stageLabel ?? `Shake ${cw.wobblesDone + 1}/3`}</span>
              </div>
              {!isCaught && !isEscaped && (
                <div className="flex items-center justify-center gap-1 mt-0.5">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className={`w-1.5 h-1.5 rounded-full ${
                        dot <= cw.wobblesDone ? 'bg-cyan-300' : 'bg-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Projected 3D Floating Combat Damage Numbers */}
      {hud.floatingDamages.map((fd) => (
        <div
          key={fd.id}
          style={{
            left: `${fd.x * 100}%`,
            top: `${fd.y * 100}%`,
            color: fd.color,
            transform: `translate(-50%, -50%) scale(${fd.scale})`,
          }}
          className="absolute font-display font-bold text-base drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] whitespace-nowrap"
        >
          {fd.tag && <span className="text-[10px] mr-1 uppercase">{fd.tag}</span>}
          {fd.value}
        </div>
      ))}

      {/* Center Palworld Circular Pal Sphere Aim Reticle (when holding [Q]) */}
      {hud.isAimingSphere && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-none select-none">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-[0_0_12px_rgba(0,0,0,0.9)]">
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth="1.2"
                strokeDasharray="10 6"
              />
              <circle
                cx="100"
                cy="100"
                r="52"
                fill="none"
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="1.4"
              />
              <line x1="22" y1="100" x2="64" y2="100" stroke="rgba(255,255,255,0.75)" strokeWidth="1.4" />
              <line x1="136" y1="100" x2="178" y2="100" stroke="rgba(255,255,255,0.75)" strokeWidth="1.4" />
              <line x1="100" y1="22" x2="100" y2="64" stroke="rgba(255,255,255,0.75)" strokeWidth="1.4" />
              <line x1="100" y1="136" x2="100" y2="178" stroke="rgba(255,255,255,0.75)" strokeWidth="1.4" />
              {hud.aimCaptureTarget && (
                <circle
                  cx="100"
                  cy="100"
                  r="42"
                  fill="none"
                  stroke={hud.aimCaptureTarget.catchPct >= 65 ? '#22d3ee' : '#f43f5e'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  transform="rotate(-90 100 100)"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={
                    2 * Math.PI * 42 * (1 - Math.max(0, Math.min(100, hud.aimCaptureTarget.catchPct)) / 100)
                  }
                />
              )}
              <circle
                cx="100"
                cy="100"
                r="7"
                fill="none"
                stroke={hud.aimCaptureTarget ? '#f43f5e' : '#38bdf8'}
                strokeWidth="2"
              />
            </svg>

            {hud.aimCaptureTarget && (
              <div className="absolute left-[62%] top-[18%] flex flex-col items-start min-w-[140px]">
                {hud.aimCaptureTarget.isNew && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-display font-black text-[10px] tracking-wider shadow">
                    NEW!!
                  </span>
                )}
                <div className="mt-0.5 bg-slate-950/90 border border-rose-500/70 rounded px-2.5 py-1 shadow-xl">
                  <div className="text-[10px] font-semibold text-slate-200 leading-none">
                    Capture Rate
                  </div>
                  <div className="font-mono-num text-xl font-black text-white leading-tight">
                    {hud.aimCaptureTarget.catchPct}%
                  </div>
                  {(hud.aimCaptureTarget.isBackThrow || hud.aimCaptureTarget.isStunned) && (
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {hud.aimCaptureTarget.isBackThrow && (
                        <span className="text-[9px] font-bold text-cyan-300">Back Bonus</span>
                      )}
                      {hud.aimCaptureTarget.isStunned && (
                        <span className="text-[9px] font-bold text-amber-300">Stunned</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="-mt-3 flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-950/85 border border-white/15 text-[11px] text-white font-medium shadow">
            <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[9px] font-mono-num font-bold">
              RMB
            </kbd>
            <span>Cancel</span>
          </div>
        </div>
      )}

      {/* Center Reticle (Bow/Gun RMB aim, Shield Guard, Heavy Slam Charge) */}
      {!hud.isAimingSphere && (hud.isAimingWeapon || hud.isGuarding || hud.fluffyShieldActive || hud.chargeRatio > 0) && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-2">
          {hud.isAimingWeapon ? (
            <Crosshair className="w-7 h-7 text-amber-300" />
          ) : hud.isGuarding ? (
            <div className="w-6 h-6 rounded-full border-2 border-sky-300 bg-sky-400/20" />
          ) : null}
          {hud.fluffyShieldActive && (
            <div className="px-2 py-0.5 rounded bg-slate-950/85 border border-sky-400/50 text-[10px] font-semibold text-sky-300 whitespace-nowrap">
              Fluffy Shield Active
            </div>
          )}
          {hud.chargeRatio > 0 && (
            <div className="w-20 h-1.5 bg-slate-900 border border-white/25 rounded-sm overflow-hidden">
              <div
                className={`h-full ${hud.chargeRatio >= 0.95 ? 'bg-amber-400' : 'bg-sky-400'}`}
                style={{ width: `${Math.round(hud.chargeRatio * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Boss Cave Entrance Confirmation Dialog */}
      {hud.pendingBossCavePrompt && (() => {
        const cave = hud.pendingBossCavePrompt;
        const gate = hud.bossCaveGateInfo;
        const blocked = Boolean(gate && !gate.allowed);
        const hasRequirements = Boolean(
          cave.minPalLevel || cave.minActiveSquad || cave.minPartyCount
        );
        return (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 pointer-events-auto p-4">
            <div className="w-full max-w-md bg-slate-900 border border-amber-400/50 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-purple-950/80 border border-purple-400/50 mx-auto">
                <Skull className="w-6 h-6 text-amber-300" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-xl font-bold text-white">
                  Do You Want To Enter {cave.bossName} Boss Area?
                </h3>
                <p className="text-xs font-mono-num text-amber-300 font-semibold">
                  Lv.{cave.level} · {cave.title}
                </p>
                <p className="text-xs text-slate-300 pt-1 leading-relaxed">
                  Inside is a pitch-dark subterranean hall guarded by {cave.bossName}. Use{' '}
                  <strong className="text-amber-200">[{kLabel('toggleTorch')}] Hand-held Torch</strong> to see in the dark!
                </p>
              </div>
              {hasRequirements && gate && (
                <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3 text-left text-xs space-y-1.5">
                  <div className="font-semibold text-amber-200">Vault Entry Requirements</div>
                  {cave.minPalLevel && (
                    <div className="flex items-center justify-between font-mono-num">
                      <span className="text-slate-300">Top Beast Level</span>
                      <span className={gate.maxPalLevel >= cave.minPalLevel ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                        Lv.{gate.maxPalLevel} / {cave.minPalLevel}+
                      </span>
                    </div>
                  )}
                  {cave.minActiveSquad && (
                    <div className="flex items-center justify-between font-mono-num">
                      <span className="text-slate-300">Active Squad Capacity</span>
                      <span className={gate.activeSquadMax >= cave.minActiveSquad ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                        {gate.activeSquadMax} / {cave.minActiveSquad}
                      </span>
                    </div>
                  )}
                  {cave.minPartyCount && (
                    <div className="flex items-center justify-between font-mono-num">
                      <span className="text-slate-300">Tamed Party Beasts</span>
                      <span className={gate.partyCount >= cave.minPartyCount ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                        {gate.partyCount} / {cave.minPartyCount}+
                      </span>
                    </div>
                  )}
                  {blocked && gate.reason && (
                    <div className="text-[11px] text-rose-300 pt-1">{gate.reason}</div>
                  )}
                </div>
              )}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onConfirmBossCave(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
                >
                  {blocked ? 'Back [Esc]' : 'No [Esc]'}
                </button>
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => onConfirmBossCave(true)}
                  className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                >
                  {blocked ? 'Locked' : 'Yes · Enter [Enter]'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Hold [T] Beast Orders Radial Menu */}
      {commandWheelOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 pointer-events-auto">
          <div className="bg-slate-900 border border-white/20 rounded-2xl p-5 w-[min(390px,92vw)] shadow-2xl space-y-3">
            <div className="text-center">
              <div className="font-display text-base font-bold text-white">Beast Orders</div>
              <div className="text-xs text-slate-400">Tell your active beast how to act during a fight</div>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    mode: 'aggressive',
                    title: 'Attack Together',
                    desc: 'Fight nearby wild creatures and camp attackers automatically.',
                    accent: 'border-rose-400/50 text-rose-200',
                  },
                  {
                    mode: 'focus',
                    title: 'Hit My Target',
                    desc: 'Only attack the creature you hit last.',
                    accent: 'border-amber-400/50 text-amber-200',
                  },
                  {
                    mode: 'passive',
                    title: 'Hold Fire (Safe for Catching)',
                    desc: 'Stop attacking so you can catch weak creatures safely!',
                    accent: 'border-emerald-400/50 text-emerald-200',
                  },
                ] as const
              ).map((opt) => {
                const active = hud.palCommandMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => onSelectCommandMode(opt.mode)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active ? 'bg-sky-500/20 border-sky-400' : `bg-slate-950/85 ${opt.accent} hover:bg-slate-800`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white">{opt.title}</span>
                      {active && <span className="text-[11px] font-bold text-sky-300">ON</span>}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Live Timed Workbench & Campfire/Stove Cooking Progress Strips */}
      {(hud.activeCraftJob || hud.activeCookJob) && (
        <div
          className={`absolute ${
            hud.buildMode ? 'bottom-36' : hud.mountedPalUid ? 'bottom-32' : 'bottom-14'
          } left-1/2 -translate-x-1/2 flex flex-col items-center gap-2`}
        >
          {hud.activeCookJob && (
            <div className="bg-slate-950/92 border border-orange-400/50 rounded-xl px-3.5 py-2 min-w-[240px] shadow-xl space-y-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-orange-100 truncate flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>
                    Cooking {hud.activeCookJob.recipeLabel}
                    {hud.activeCookJob.assignedPalUid
                      ? ` · ${
                          hud.pals.find((p) => p.uid === hud.activeCookJob?.assignedPalUid)?.nickname ??
                          'Fire Helper'
                        } (2.5x)`
                      : ''}
                  </span>
                </span>
                <span className="font-mono-num font-bold text-orange-300 shrink-0">
                  {Math.ceil(hud.activeCookJob.remainingSec)}s
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((hud.activeCookJob.totalSec - hud.activeCookJob.remainingSec) /
                          Math.max(1, hud.activeCookJob.totalSec)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.activeCraftJob && (
            <div className="bg-slate-950/92 border border-sky-400/45 rounded-xl px-3.5 py-2 min-w-[230px] shadow-xl space-y-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-white truncate">
                  Crafting {hud.activeCraftJob.label}
                  {hud.activeCraftJob.assignedPalUid
                    ? ` · ${hud.pals.find((p) => p.uid === hud.activeCraftJob?.assignedPalUid)?.nickname ?? 'Helper'}`
                    : ''}
                </span>
                <span className="font-mono-num font-bold text-sky-300 shrink-0">
                  {Math.ceil(hud.activeCraftJob.remainingSec)}s
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((hud.activeCraftJob.totalSec - hud.activeCraftJob.remainingSec) /
                          Math.max(1, hud.activeCraftJob.totalSec)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tired Top Warning + Sleeping In Bed Progress Card */}
      {hud.isTired && !hud.sleepingInBed && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-4 py-1.5 rounded-xl bg-rose-950/92 border border-rose-400/60 text-rose-100 text-xs font-bold tracking-wide shadow-xl">
          YOU ARE TIRED — Sleep on a Bed to restore full speed!
        </div>
      )}

      {hud.sleepingInBed && (
        <div className="fixed inset-x-0 bottom-24 z-30 flex justify-center pointer-events-none px-4">
          <div className="w-[min(360px,90vw)] bg-slate-950/92 border border-indigo-400/50 rounded-2xl px-5 py-3.5 shadow-2xl space-y-2 text-center">
            <div className="flex items-center justify-center gap-2 text-indigo-200 font-display font-bold text-sm">
              <Moon className="w-4 h-4 text-indigo-300" />
              <span>Sleeping in Bed · {hud.watchTimeFormatted}</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-violet-400 to-amber-300 transition-all"
                style={{ width: `${Math.max(4, Math.min(100, Math.round(hud.bedSleepProgress * 100)))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>Waking up in {hud.bedSleepRemainingSec}s</span>
              <span className="text-slate-400">Move [WASD] or [{kLabel('interact')}] to Get Up</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Toast & Interaction Prompts */}
      {hud.statusBanner && (
        <div
          className={`absolute ${
            hud.buildMode ? 'bottom-28' : hud.mountedPalUid ? 'bottom-24' : 'bottom-4'
          } left-1/2 -translate-x-1/2 max-w-[min(420px,calc(100vw-340px))] text-center bg-slate-950/92 border border-amber-400/40 text-amber-200 px-3.5 py-1.5 rounded-lg text-xs font-medium shadow-lg`}
        >
          {hud.statusBanner}
        </div>
      )}

      {!hud.mountedPalUid && hud.interactionPrompt && (
        <div
          className={`absolute ${
            hud.buildMode ? 'bottom-36' : 'bottom-14'
          } left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl text-xs font-medium shadow-lg whitespace-nowrap border ${
            hud.interactionPrompt.startsWith('Blue Lines:')
              ? 'bg-cyan-950/95 border-cyan-300/75 text-cyan-100 font-semibold'
              : 'bg-slate-950/90 border-white/15 text-white'
          }`}
        >
          {hud.interactionPrompt}
        </div>
      )}

      {!hud.mountedPalUid && !hud.interactionPrompt && hud.nearbyRidePalName && (
        <div
          className={`absolute ${
            hud.buildMode ? 'bottom-36' : 'bottom-14'
          } left-1/2 -translate-x-1/2 bg-slate-950/90 text-cyan-200 px-4 py-1.5 rounded-xl text-xs font-medium shadow-lg whitespace-nowrap`}
        >
          [{kLabel('interact')}] Ride {hud.nearbyRidePalName}
        </div>
      )}

      {!hud.mountedPalUid &&
        !hud.interactionPrompt &&
        !hud.nearbyRidePalName &&
        hud.demolishTargetName &&
        !hud.buildMode && (
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-slate-950/90 text-rose-200 px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap">
            [{kLabel('rotateOrDemolish')}] Remove {hud.demolishTargetName} (75% Back)
          </div>
        )}

      {/* Bottom-Center Blueprint Build Dock (Shown ONLY in Active Build Mode [B]) */}
      {hud.buildMode && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto max-w-[min(820px,calc(100vw-410px))] min-w-[340px] bg-slate-950/94 border border-cyan-400/40 rounded-xl p-3 shadow-2xl space-y-2">
          <div className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[11px] text-cyan-100 font-medium">
            <span className="font-bold text-cyan-300">2-Step Building:</span> 1) Click{' '}
            <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">LMB</kbd> to place blue lines · 2) Close{' '}
            <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">{kLabel('toggleBuild')}</kbd>, walk close &amp; click{' '}
            <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">LMB</kbd> or press{' '}
            <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">{kLabel('interact')}</kbd> on the blue lines to finish it!
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/10 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'Bedroom', label: 'Beds & Drawers' },
                  { id: 'Furniture', label: 'Home & Kitchen' },
                  { id: 'Structure', label: 'House' },
                  { id: 'Station', label: 'Camp & Work' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBuildCat(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    buildCat === tab.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <span
                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  hud.buildValid
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                }`}
              >
                {hud.buildValid ? 'Ready to Place [LMB]' : hud.buildInvalidReason || 'Blocked / Need Items'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2 py-1 rounded-md bg-slate-900 border border-cyan-400/25 font-mono-num text-[11px] font-bold text-cyan-200 whitespace-nowrap shrink-0">
                {hud.buildRotDeg ?? 0}°
              </span>
              <button
                type="button"
                onClick={onRotateBuild}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <RotateCw className="w-3 h-3" /> Turn [{kLabel('rotateOrDemolish')}]
              </button>
              <button
                type="button"
                onClick={onFlipBuild}
                title="Flip 180° [G]"
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Flip [G]
              </button>
              <button
                type="button"
                onClick={onToggleBuildMode}
                className="px-2.5 py-1 rounded-md bg-rose-500/85 hover:bg-rose-500 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Close [{kLabel('toggleBuild')}]
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {BUILD_PIECES.filter((bp) => {
              if (buildCat === 'all') return true;
              if (buildCat === 'Station') return bp.category === 'Station' || bp.category === 'Core' || bp.category === 'Defense';
              return bp.category === buildCat;
            }).map((bp) => {
              const selected = hud.selectedBuildPiece === bp.id;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => onSelectBuildPiece(bp.id)}
                  title={bp.description}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-semibold shadow-md'
                      : 'bg-slate-900/90 text-slate-200 border-white/10 hover:border-cyan-400/40 hover:bg-slate-800'
                  }`}
                >
                  <ItemIcon kind={`build:${bp.id}`} size={24} className="shrink-0" />
                  <div>
                    <div className="text-xs whitespace-nowrap leading-tight">{bp.name}</div>
                    <div className={`text-[10px] font-mono-num ${selected ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                      {Object.entries(bp.cost)
                        .map(([k, v]) => `${v} ${k === 'aetherShard' ? 'Shd' : k.slice(0, 3)}`)
                        .join(' · ')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile / Touch Virtual Controls (Raised cleanly above Bottom HUD Clusters) */}
      {hud.touchControlsEnabled && (
        <>
          <div
            className="absolute bottom-56 left-4 w-28 h-28 rounded-full bg-slate-950/60 border border-white/20 pointer-events-auto flex items-center justify-center touch-none"
            onTouchStart={(e) => {
              const t = e.touches[0];
              moveOriginRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (!moveOriginRef.current) return;
              const dx = Math.max(-1, Math.min(1, (t.clientX - moveOriginRef.current.x) / 42));
              const dy = Math.max(-1, Math.min(1, -(t.clientY - moveOriginRef.current.y) / 42));
              onTouchMove(dx, dy);
            }}
            onTouchEnd={() => {
              moveOriginRef.current = null;
              onTouchMove(0, 0);
            }}
          >
            <span className="text-[11px] text-slate-300 font-medium">Move</span>
          </div>

          <div
            className="absolute inset-y-20 right-0 w-1/2 pointer-events-auto touch-none"
            onTouchStart={(e) => {
              const t = e.touches[0];
              lookTouchRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (!lookTouchRef.current) return;
              onTouchLook(t.clientX - lookTouchRef.current.x, t.clientY - lookTouchRef.current.y);
              lookTouchRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={() => {
              lookTouchRef.current = null;
            }}
          />

          <div className="absolute bottom-52 right-4 flex flex-col gap-2 pointer-events-auto">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onTouchAction('jump')}
                className="px-4 py-3 rounded-xl bg-sky-500/85 text-slate-950 font-bold text-xs"
              >
                Jump
              </button>
              <button
                type="button"
                onClick={() => onTouchAction('dodge')}
                className="px-3 py-3 rounded-xl bg-slate-800/90 text-white font-semibold text-xs border border-white/15"
              >
                <Shield className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onTouchAction('attack')}
                className="px-4 py-3 rounded-xl bg-amber-400/90 text-slate-950 font-bold text-xs"
              >
                Attack
              </button>
              {hasCaptureSpheres && (
                <button
                  type="button"
                  onClick={() => onTouchAction('sphere')}
                  className="px-4 py-3 rounded-xl bg-cyan-400/90 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
                >
                  Throw Orb
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {/* Floating Build Hologram Shortcut Strip Anchored Directly Above Preview Mesh */}
      {hud.buildMode && hud.buildPreviewScreen && (
        <div
          className="absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none select-none"
          style={{
            left: `${hud.buildPreviewScreen.xPct}%`,
            top: `${hud.buildPreviewScreen.yPct}%`,
          }}
        >
          <div
            className={`px-3 py-1.5 rounded-xl border shadow-2xl text-center space-y-0.5 ${
              hud.buildPreviewScreen.valid
                ? 'bg-slate-950/94 border-cyan-400/70 text-slate-100'
                : 'bg-rose-950/94 border-rose-400/75 text-rose-100'
            }`}
          >
            <div className="flex items-center justify-center gap-2 text-[11px] font-bold whitespace-nowrap">
              <span
                className={`w-2 h-2 rounded-full ${
                  hud.buildPreviewScreen.valid ? 'bg-cyan-400' : 'bg-rose-400'
                }`}
              />
              <span>{hud.buildPreviewScreen.pieceName}</span>
              <span className="font-mono-num text-[10px] text-cyan-300">
                {hud.buildPreviewScreen.rotDeg}°
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 text-[10px] font-medium whitespace-nowrap text-slate-200">
              <span>
                <kbd className="px-1 rounded bg-slate-800 border border-white/20 text-cyan-300 font-mono-num font-bold">
                  {kLabel('rotateOrDemolish')}
                </kbd>{' '}
                Rotate
              </span>
              <span className="text-slate-500">·</span>
              <span>
                <kbd className="px-1 rounded bg-slate-800 border border-white/20 text-cyan-300 font-mono-num font-bold">
                  G
                </kbd>{' '}
                Flip 180°
              </span>
              <span className="text-slate-500">·</span>
              <span>
                <kbd className="px-1 rounded bg-slate-800 border border-white/20 text-emerald-300 font-mono-num font-bold">
                  LMB
                </kbd>{' '}
                Place
              </span>
            </div>
            {!hud.buildPreviewScreen.valid && hud.buildPreviewScreen.reason && (
              <div className="text-[10px] text-rose-200 font-medium max-w-[260px] truncate">
                {hud.buildPreviewScreen.reason}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Card Over Unfinished Blue-Lines Blueprint When Player Walks Close */}
      {hud.nearbyBlueprintScreen && !hud.buildMode && (
        <div
          className="absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none select-none pb-2"
          style={{
            left: `${hud.nearbyBlueprintScreen.xPct}%`,
            top: `${hud.nearbyBlueprintScreen.yPct}%`,
          }}
        >
          <div className="px-3 py-2 rounded-xl border-2 border-cyan-300/80 bg-slate-950/95 shadow-2xl min-w-[225px] max-w-[280px] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-cyan-200">
              <span className="truncate">Blue Lines · {hud.nearbyBlueprintScreen.pieceName}</span>
              <span className="font-mono-num text-white shrink-0">
                {hud.nearbyBlueprintScreen.progress}/{hud.nearbyBlueprintScreen.required}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                style={{
                  width: `${Math.max(
                    6,
                    Math.min(
                      100,
                      (hud.nearbyBlueprintScreen.progress /
                        Math.max(1, hud.nearbyBlueprintScreen.required)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-100 leading-snug">
              Click <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">Left Click</kbd> or press{' '}
              <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">{kLabel('interact')}</kbd> on this block to craft &amp; finish it!
            </div>
          </div>
        </div>
      )}

      {/* Conversational Guide & Fair-Barter Merchant Dialogue Card */}
      {hud.activeGuide && (() => {
        const g = hud.activeGuide;
        const offers = g.offers ?? [];
        const activeOffer = offers.length > 0 ? offers[g.currentOfferIndex % offers.length] : null;
        const playerCostAvail = activeOffer ? hud.inventory[activeOffer.costItem] || 0 : 0;
        const canCompleteTrade = Boolean(activeOffer && playerCostAvail >= activeOffer.costQty);

        return (
          <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-30 w-full max-w-lg px-3 pointer-events-auto">
            <div className="bg-slate-950/95 border-2 border-amber-400/55 rounded-2xl p-4 shadow-2xl space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    <span>{g.role}</span>
                    {g.villageName && <span className="text-emerald-300">· {g.villageName}</span>}
                  </div>
                  <h3 className="font-display text-lg font-bold text-amber-200 leading-tight">
                    {g.name}
                  </h3>
                </div>
                {onDismissGuide && (
                  <button
                    type="button"
                    onClick={onDismissGuide}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-white/15 cursor-pointer"
                  >
                    Close [Esc]
                  </button>
                )}
              </div>

              {g.step === 'greeting' && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “{g.greetingLine}”
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('next')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                    >
                      Hello! Good to meet you.
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('close')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                    >
                      Just passing by
                    </button>
                  </div>
                </>
              )}

              {g.step === 'conversation' && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “{g.conversationLine}”
                  </p>
                  {!g.isMerchant && (
                    <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 font-semibold">
                      Tip: {g.nextGoal}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {g.isMerchant && activeOffer ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onAdvanceGuide?.('next')}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                        >
                          What do you have for trade?
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdvanceGuide?.('close')}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                        >
                          Maybe later
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('close')}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Thank you, farewell!
                      </button>
                    )}
                  </div>
                </>
              )}

              {g.step === 'offer' && activeOffer && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “I have <span className="font-bold text-amber-300">{activeOffer.productQty}x {activeOffer.productLabel}</span> ready right now. Do you want to buy this?”
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('yes')}
                      className="px-4 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('no')}
                      className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-white/15 cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                </>
              )}

              {g.step === 'declined' && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “No problem at all! Tell me if you want to check something else, or stop back whenever you need supplies.”
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {offers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('another')}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Do you have something else?
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('close')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                    >
                      Goodbye
                    </button>
                  </div>
                </>
              )}

              {g.step === 'agree' && activeOffer && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “Agreed! I will give you{' '}
                    <span className="font-bold text-emerald-300">
                      {activeOffer.productQty}x {activeOffer.productLabel}
                    </span>{' '}
                    when you give me{' '}
                    <span className="font-bold text-amber-300">
                      {activeOffer.costQty}x {activeOffer.costLabel}
                    </span>
                    .”
                  </p>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-slate-300 flex items-center justify-between">
                    <span>In your bag:</span>
                    <span className={`font-mono-num font-bold ${canCompleteTrade ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {playerCostAvail} / {activeOffer.costQty} {activeOffer.costLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canCompleteTrade ? (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('accept_trade')}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Give {activeOffer.costQty}x {activeOffer.costLabel} & Receive {activeOffer.productQty}x {activeOffer.productLabel}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('close')}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 text-xs font-semibold cursor-pointer"
                      >
                        Need {activeOffer.costQty - playerCostAvail} more {activeOffer.costLabel} — I’ll gather them
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('no')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                    >
                      Ask about another item
                    </button>
                  </div>
                </>
              )}

              {g.step === 'completed' && activeOffer && (
                <>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    “Fair deal! Take good care of that{' '}
                    <span className="font-bold text-emerald-300">
                      {activeOffer.productQty}x {activeOffer.productLabel}
                    </span>
                    . Let me know if you need anything else.”
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {offers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('another')}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Ask about another item
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAdvanceGuide?.('close')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                    >
                      Thank you, farewell!
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Mounted Pal Stamina / Grenadier / Flight Timer Gauge */}
      {hud.mountedSpeciesId && !hud.activeGuide && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-950/85 border border-cyan-400/40 shadow-lg text-[11px] font-semibold text-slate-100">
            <span className="text-amber-300 font-bold">
              {hud.mountedSpeciesId === 'mossanda_lux'
                ? 'Grenadier Panda · [LMB] Fire Grenades'
                : hud.isRidingFlight
                ? `Flying${typeof hud.mountFlightTimer === 'number' ? ` · ~${hud.mountFlightTimer}s` : ''}`
                : 'Mounted'}
            </span>
            <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  (hud.mountStaminaPct ?? 100) < 25 ? 'bg-rose-400' : 'bg-cyan-400'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, hud.mountStaminaPct ?? 100))}%` }}
              />
            </div>
            <span className="font-mono-num text-cyan-200">{hud.mountStaminaPct ?? 100}%</span>
          </div>
        </div>
      )}

      {/* Intro Cinematic Skip Overlay */}
      {hud.isWakingIntro && onSkipIntro && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkipIntro();
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-amber-400/50 text-amber-200 hover:text-white text-xs sm:text-sm font-display font-bold tracking-wide shadow-2xl cursor-pointer transition-all"
          >
            <span>Skip Intro</span>
            <kbd className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-mono-num font-extrabold">
              Space
            </kbd>
          </button>
        </div>
      )}
    </div>
  );
}
