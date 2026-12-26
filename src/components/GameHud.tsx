import { useEffect, useMemo, useRef, useState } from 'react';
import { getMountedSkillsForPal, getMountedSkillsForSpecies } from '../data/mountSkills';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  Trash2,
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
  onCommandBasePal?: (palUid: string, order: 'workbench' | 'cook' | 'gather' | 'guard' | 'rest') => void;
  onCloseCommandWheel?: () => void;
  onOpenModal: (
    modal: 'map' | 'tech' | 'stats' | 'bag' | 'workbench' | 'palbox' | 'incubator' | 'settings' | 'compendium'
  ) => void;
  onOpenVoice?: () => void;
  voiceConnected?: boolean;
  voicePeerCount?: number;
  onPause: () => void;
  onToggleBuildMode: () => void;
  onToggleDemolishMode: () => void;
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
  onFireMountedSkill?: (skillIdx: number) => void;
  onCycleCamera?: () => void;
  onCyclePosture?: () => void;
  onCheckWatch?: () => void;
  onSparkFire?: () => void;
  onSkipIntro?: () => void;
  onDismissGuide?: () => void;
  onAdvanceGuide?: (
    action: 'next' | 'yes' | 'no' | 'accept_trade' | 'buy_gold' | 'accept_hospitality' | 'another' | 'close'
  ) => void;
  onConfirmBossCave: (accept: boolean) => void;
  onTouchMove: (nx: number, ny: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchAction: (action: 'jump' | 'dodge' | 'attack' | 'sphere' | 'interact') => void;
  onClearGps?: () => void;
  onSetBuildColor?: (hex: string | null) => void;
  onTogglePaintMode?: () => void;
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
  onCommandBasePal,
  onCloseCommandWheel,
  onOpenModal,
  onOpenVoice,
  voiceConnected = false,
  voicePeerCount = 0,
  onPause,
  onToggleBuildMode,
  onToggleDemolishMode,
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
  onFireMountedSkill,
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
  onClearGps,
  onSetBuildColor,
  onTogglePaintMode,
}: GameHudProps) {
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);
  const moveOriginRef = useRef<{ x: number; y: number } | null>(null);
  const buildStripRef = useRef<HTMLDivElement | null>(null);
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
  const displaySphereTier: SphereTier = hud.equippedSphere;
  const sphereSpec = SPHERES[displaySphereTier];
  const sphereCount = hud.inventory[SPHERE_INV_KEYS[displaySphereTier]] || 0;
  const ownedSphereTiers = SPHERE_CYCLE.filter((tier) => (hud.inventory[SPHERE_INV_KEYS[tier]] || 0) > 0);
  const hasEquippedWeapon = hud.ownedWeapons.includes(hud.equippedWeapon);
  const weaponSpec = WEAPONS[hud.equippedWeapon];
  const weaponIdx = Math.max(0, hud.ownedWeapons.indexOf(hud.equippedWeapon));

  const cycleNextSphere = () => {
    if (ownedSphereTiers.length === 0) return;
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

  // Top-Right Quest / Location Card (friend rescue status hidden)
  const woodCnt = hud.inventory.wood || 0;
  const flintCnt = hud.inventory.flint || 0;

  const questTitle =
    hud.posture === 'sleep'
      ? 'Wake Up'
      : !hud.hasMap
      ? 'Find Rolled Map'
      : !hud.campFireLit
      ? 'Light Exterior Campfire'
      : hud.currentIsland.name;

  const questStep =
    hud.posture === 'sleep'
      ? `Press [${kLabel('togglePosture')}] to sit up & stand beside the river.`
      : !hud.hasMap
      ? `Pick up the Rolled Map [${kLabel('interact')}] near the riverbank.`
      : !hud.campFireLit
      ? `Wood (${woodCnt}/2) · Flint (${flintCnt}/1) · Spark Campfire [${kLabel('sparkFire')}]`
      : `${hud.currentArea?.name || hud.currentIsland.name} · Explore & battle wild beasts`;
  const xpPct = Math.max(0, Math.min(100, (hud.playerXp / Math.max(1, hud.playerXpNext)) * 100));

  const mountedPal = hud.mountedPalUid ? hud.pals.find((p) => p.uid === hud.mountedPalUid) ?? null : null;
  const mountedSpec = hud.mountedSpeciesId ? PAL_SPECIES[hud.mountedSpeciesId] : null;
  const mountedSkills = mountedPal
    ? getMountedSkillsForPal(mountedPal)
    : hud.mountedSpeciesId
    ? getMountedSkillsForSpecies(hud.mountedSpeciesId)
    : [];

  // Full-bleed unobstructed view during Boss Ultimate cutscene (zero top/bottom strips!)
  if (hud.bossCinematic?.active) {
    const bc = hud.bossCinematic;
    const accentHex = bc.primaryHex || '#38bdf8';
    return (
      <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden select-none">
        <div
          className="fixed inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(ellipse at center, transparent 58%, ${accentHex}26 100%)`,
          }}
        />
      </div>
    );
  }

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

      {/* Alpha / Raid Boss Health Banner */}
      {hud.bossBanner && (() => {
        const bossPct = Math.max(0, Math.min(100, (hud.bossBanner.hp / Math.max(1, hud.bossBanner.maxHp)) * 100));
        const elCol = ELEMENT_COLORS[hud.bossBanner.element] ?? '#f43f5e';
        return (
          <div
            className="absolute top-[76px] left-1/2 -translate-x-1/2 w-[min(520px,88vw)] bg-slate-950/90 backdrop-blur-md rounded-xl px-4 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.65)] pointer-events-none"
            style={{
              border: `1px solid ${elCol}66`,
              boxShadow: `0 8px 30px rgba(0,0,0,0.65), 0 0 22px ${elCol}28`,
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${elCol}24`, border: `1px solid ${elCol}70` }}
                >
                  <Skull className="w-3.5 h-3.5" style={{ color: elCol }} />
                </span>
                <div className="min-w-0 flex items-baseline gap-2">
                  <span className="font-display font-bold text-sm text-white tracking-wide whitespace-nowrap truncate">
                    {hud.bossBanner.name}
                  </span>
                  <span className="hidden sm:inline text-[11px] text-slate-300/80 truncate">
                    {hud.bossBanner.title}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-extrabold text-slate-950"
                  style={{ backgroundColor: elCol }}
                >
                  LV.{hud.bossBanner.level}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-white/95 tabular-nums">
                  {hud.bossBanner.hp.toLocaleString()} / {hud.bossBanner.maxHp.toLocaleString()}
                </span>
                <span className="font-mono-num text-[10px] text-slate-300/80 tabular-nums w-8 text-right">
                  {Math.ceil(bossPct)}%
                </span>
              </div>
            </div>
            <div className="w-full h-2.5 bg-slate-900/95 rounded-full overflow-hidden border border-white/10 relative">
              <div
                className="h-full rounded-full transition-all duration-150 relative"
                style={{
                  width: `${bossPct}%`,
                  background: `linear-gradient(90deg, ${elCol}cc 0%, #fb7185 55%, #f43f5e 100%)`,
                  boxShadow: `0 0 12px ${elCol}88`,
                }}
              >
                <div className="absolute inset-x-0 top-0 h-[40%] bg-white/25 rounded-full" />
              </div>
            </div>
          </div>
        );
      })()}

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
          <div className="flex flex-col gap-1 w-[178px] max-h-[42vh] overflow-y-auto pr-0.5">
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
                <div
                  key={pal.uid}
                  className={`h-8 px-1.5 rounded border flex items-center gap-1.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-slate-900/90 border-amber-300/80 shadow-md'
                      : isOut
                      ? 'bg-emerald-950/75 border-emerald-400/55'
                      : 'bg-slate-950/70 border-white/15 hover:border-white/40'
                  } ${isKo ? 'opacity-65' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPartySlot(idx)}
                    title={`${pal.nickname} Lv.${pal.level} · Click to select`}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="relative shrink-0">
                      <CreaturePortrait
                        speciesId={pal.speciesId}
                        size={22}
                        fusionColorHex={pal.fusionColorHex}
                        fusionStyleId={pal.fusionStyleId}
                        fusionElement={pal.fusionSecondaryElement}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 text-[10px] leading-none">
                        <span className="font-mono-num text-slate-300 font-bold">Lv.{pal.level}</span>
                        <span className="truncate text-white font-semibold flex-1">{pal.nickname}</span>
                        {isKo ? (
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
                  {!isKo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePalOut(pal.uid);
                      }}
                      title={isOut ? `Send ${pal.nickname} back inside` : `Summon ${pal.nickname} out`}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-mono-num font-bold uppercase cursor-pointer shrink-0 transition-colors border ${
                        isMounted
                          ? 'bg-sky-500/30 border-sky-300/70 text-sky-200 hover:bg-sky-500/50'
                          : isOut
                          ? 'bg-rose-500/30 border-rose-400/70 text-rose-100 hover:bg-rose-500/55'
                          : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/45'
                      }`}
                    >
                      {isMounted ? 'RIDE' : isOut ? 'IN ↩' : 'OUT'}
                    </button>
                  )}
                </div>
              );
            })}
            <div className="text-[9px] font-mono-num text-cyan-200/90 px-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              Active Squad: {hud.activeCompanionUids.length}/{hud.maxActiveSquad}
            </div>
          </div>
        )}
      </div>

      {/* Top-Center Auto-Hiding Rotating Helpful Suggestion Toast (clear of party list, compass & summon wheel) */}
      {hud.tutorialHint && !hud.bossBanner && !hud.fusionCinematic?.active && !hud.bossCinematic?.active && (
        <div className="hidden sm:flex items-center gap-2 max-w-[440px] px-3.5 py-2 rounded-lg bg-[#0d1f19]/94 border border-emerald-400/35 shadow-xl text-xs text-white leading-snug absolute top-[62px] left-1/2 -translate-x-1/2 pointer-events-none z-20 transition-all duration-300">
          <div className="flex items-center gap-1 shrink-0">
            {hud.tutorialHint.keys.map((keyCap) => (
              <kbd
                key={keyCap}
                className="inline-block px-1.5 py-0.5 rounded bg-white text-slate-950 text-[10px] font-mono-num font-bold shadow"
              >
                {keyCap}
              </kbd>
            ))}
          </div>
          <span className="text-emerald-50/95">{hud.tutorialHint.text}</span>
        </div>
      )}

      {/* Loot Feed cleanly clear of party list & summon wheel */}
      {hud.recentLoot.length > 0 && (
        <div className="hidden sm:flex flex-col items-start gap-1.5 max-w-[235px] absolute left-[204px] bottom-28 pointer-events-none">
          {hud.recentLoot.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-1.5 text-xs font-medium text-cyan-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
            >
              {activePal && (
                <span className="w-5 h-5 rounded-full bg-slate-950/75 border border-white/20 flex items-center justify-center shrink-0">
                  <CreaturePortrait
                    speciesId={activePal.speciesId}
                    size={15}
                    fusionColorHex={activePal.fusionColorHex}
                    fusionStyleId={activePal.fusionStyleId}
                    fusionElement={activePal.fusionSecondaryElement}
                  />
                </span>
              )}
              <span className="truncate">{item.text}</span>
            </div>
          ))}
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
                      <CreaturePortrait
                        speciesId={prevPal.speciesId}
                        size={30}
                        fusionColorHex={prevPal.fusionColorHex}
                        fusionStyleId={prevPal.fusionStyleId}
                        fusionElement={prevPal.fusionSecondaryElement}
                      />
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
                    <CreaturePortrait
                      speciesId={activePal.speciesId}
                      size={44}
                      fusionColorHex={activePal.fusionColorHex}
                      fusionStyleId={activePal.fusionStyleId}
                      fusionElement={activePal.fusionSecondaryElement}
                    />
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
                      <CreaturePortrait
                        speciesId={nextPal.speciesId}
                        size={30}
                        fusionColorHex={nextPal.fusionColorHex}
                        fusionStyleId={nextPal.fusionStyleId}
                        fusionElement={nextPal.fusionSecondaryElement}
                      />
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
        {(hud.nightAmbushRisk || hud.isTired || hud.isOverweight) && (
          <div className="flex flex-col gap-1 w-[265px] text-[10.5px] font-medium">
            {hud.isOverweight && (
              <div className="px-2.5 py-1 rounded bg-rose-950/95 border border-rose-400/75 text-rose-100 font-bold tracking-wide shadow">
                BAG FULL ({hud.bagWeight}/{hud.maxBagWeight}) · Slow &amp; Extra Stamina Drain
              </div>
            )}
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

            {/* Level-Based Bag Space / Weight Bar */}
            {(() => {
              const bagPct = Math.min(100, (hud.bagWeight / Math.max(1, hud.maxBagWeight)) * 100);
              return (
                <div
                  title={`Bag Capacity (grows +40 each Player Level): ${hud.bagWeight} / ${hud.maxBagWeight}`}
                  className="flex items-center gap-1.5"
                >
                  <span className={`text-[9px] font-bold tracking-wide shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${hud.isOverweight ? 'text-rose-300' : 'text-amber-200'}`}>
                    BAG
                  </span>
                  <div className="relative flex-1 h-2.5 bg-slate-950/75 rounded-sm overflow-hidden border border-white/15">
                    <div
                      className={`h-full transition-all ${
                        hud.isOverweight
                          ? 'bg-rose-500 animate-pulse'
                          : bagPct >= 80
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                      }`}
                      style={{ width: `${bagPct}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[8.5px] font-mono-num font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {hud.bagWeight} / {hud.maxBagWeight}
                    </span>
                  </div>
                </div>
              );
            })()}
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
        <div className="flex items-center gap-2 md:gap-3 absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-950/86 border border-white/15 rounded-xl px-2.5 md:px-3.5 py-1.5 md:py-2 shadow-xl max-w-[96vw] pointer-events-auto">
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
              <CreaturePortrait
                speciesId={hud.mountedSpeciesId}
                size={32}
                fusionColorHex={mountedPal?.fusionColorHex}
                fusionStyleId={mountedPal?.fusionStyleId}
                fusionElement={mountedPal?.fusionSecondaryElement}
              />
            </div>
          </div>

          {/* Right Side: Mounted Pal's 3 Unique Signature Powers ([1]-[3]) */}
          <div className="flex flex-col items-start gap-1 text-[11px] font-medium text-white min-w-[186px]">
            {mountedSkills.length > 0 ? (
              mountedSkills.map((sk, idx) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => onFireMountedSkill?.(idx)}
                  title={`${sk.name}: ${sk.summary} (${sk.element} · Pwr ${sk.power}) [${idx + 1}]`}
                  className="w-full flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 border border-white/20 hover:border-amber-300/80 transition-colors cursor-pointer"
                >
                  <span
                    className="w-4 h-4 rounded-sm flex items-center justify-center text-[9px] font-mono-num font-bold text-slate-950 shrink-0"
                    style={{ backgroundColor: sk.colorHex || ELEMENT_COLORS[sk.element] }}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-white truncate drop-shadow flex-1 text-left">{sk.name}</span>
                  <span className="text-[9px] font-mono-num text-amber-200 shrink-0">{sk.power}</span>
                </button>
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
      {!hud.buildMode && (
      <div className="absolute bottom-3 right-3 flex flex-col items-end gap-1.5 pointer-events-auto">
        {(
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

        {/* Side-by-Side Torch Toggle Box, Capture/Travel Orb & Equipped Weapon Cards */}
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            onClick={onToggleTorch}
            title={hud.torchActive ? `Put Away Torch [${kLabel('toggleTorch')}]` : `Equip Torch [${kLabel('toggleTorch')}]`}
            className={`w-[78px] rounded-md overflow-hidden border shadow-2xl cursor-pointer transition-colors flex flex-col justify-between ${
              hud.torchActive || (hasEquippedWeapon && hud.equippedWeapon === 'torch')
                ? 'bg-gradient-to-b from-amber-900/95 to-orange-950/95 border-amber-300'
                : 'bg-gradient-to-b from-slate-900/90 to-slate-950/90 border-white/20 hover:border-amber-300/70'
            }`}
          >
            <div className="px-1 py-0.5 text-[9px] font-bold text-amber-100 bg-black/35 text-center border-b border-white/10">
              Torch
            </div>
            <div className="flex flex-col items-center justify-center py-1 gap-0.5">
              <Flame
                className={`w-5 h-5 ${
                  hud.torchActive || (hasEquippedWeapon && hud.equippedWeapon === 'torch')
                    ? 'text-amber-300 animate-pulse'
                    : 'text-slate-400'
                }`}
              />
              <span className="text-[8px] font-mono-num font-bold uppercase text-white">
                {hud.torchActive || (hasEquippedWeapon && hud.equippedWeapon === 'torch') ? 'PUT OFF ✕' : `ON [${kLabel('toggleTorch')}]`}
              </span>
            </div>
          </button>
          {hasAnySpheres && (
            <div className="flex flex-col items-stretch gap-1">
              <button
                type="button"
                onClick={cycleNextSphere}
                title={
                  displaySphereTier === 'travel'
                    ? 'Travel Ball · Press [V] to switch or Open Map [M] to warp!'
                    : 'Click or press [V] to switch Ball (includes Travel Ball)'
                }
                style={{
                  borderColor: sphereSpec.color,
                  boxShadow: `0 6px 20px rgba(0,0,0,0.45), 0 0 12px ${sphereSpec.color}44`,
                }}
                className="w-[144px] rounded-md overflow-hidden bg-gradient-to-b from-slate-900/94 to-slate-950/92 border-2 shadow-2xl cursor-pointer transition-all flex flex-col hover:brightness-110"
              >
                <div
                  className="px-2 py-0.5 text-[10px] font-extrabold text-slate-950 truncate text-center border-b border-white/20"
                  style={{ backgroundColor: sphereSpec.color }}
                >
                  {sphereSpec.name}
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <ItemIcon kind={`sphere:${displaySphereTier}`} size={28} className="shrink-0" />
                  <span
                    className="font-mono-num text-xl font-black leading-none drop-shadow"
                    style={{ color: sphereSpec.color }}
                  >
                    x{sphereCount}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 pb-1 text-[9px] font-mono-num text-slate-200/95">
                  <span className="px-1 rounded bg-white text-slate-950 font-bold">V</span>
                  <span>{displaySphereTier === 'travel' ? 'Map [M]' : `${ownedSphereTiers.length} types ⇄`}</span>
                </div>
              </button>

              {/* Live Count Strip for EVERY Owned Ball Type (Std, Mega, Giga, Ultra, Dark, Travel) */}
              {ownedSphereTiers.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1 max-w-[168px]">
                  {ownedSphereTiers.map((tier) => {
                    const active = tier === displaySphereTier;
                    const cnt = hud.inventory[SPHERE_INV_KEYS[tier]] || 0;
                    const shortLabel =
                      tier === 'standard' ? 'P' :
                      tier === 'mega' ? 'M' :
                      tier === 'giga' ? 'G' :
                      tier === 'ultra' ? 'U' :
                      tier === 'dark' ? 'D' : 'T';
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => onSelectSphere(tier)}
                        title={`${SPHERES[tier].name}: x${cnt}`}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono-num font-bold cursor-pointer border transition-transform ${
                          active
                            ? 'bg-slate-900 text-white scale-105 shadow-md'
                            : 'bg-slate-950/80 text-slate-300 border-white/15 hover:bg-slate-800'
                        }`}
                        style={active ? { borderColor: SPHERES[tier].color, color: SPHERES[tier].color } : undefined}
                      >
                        <span>{shortLabel}:</span>
                        <span>{cnt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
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
                <span className={`font-mono-num text-sm font-bold leading-none ${
                  (hud.equippedWeapon === 'bomb' || hud.equippedWeapon === 'fire_bomb')
                    ? ((hud.inventory[hud.equippedWeapon === 'fire_bomb' ? 'fireBombs' : 'bombs'] ?? 0) > 0 ? 'text-amber-300' : 'text-rose-400')
                    : 'text-cyan-300'
                }`}>
                  {hasEquippedWeapon
                    ? (hud.equippedWeapon === 'bomb' || hud.equippedWeapon === 'fire_bomb')
                      ? `x${hud.inventory[hud.equippedWeapon === 'fire_bomb' ? 'fireBombs' : 'bombs'] ?? 0}`
                      : weaponIdx + 1
                    : 0}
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
      )}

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

      {/* Projected 3D Target Creature Nameplate (hidden when same Alpha Boss already has the top boss banner) */}
      {hud.targetPal &&
        !(hud.bossBanner && hud.targetPal.uid === hud.bossBanner.uid) &&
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
            className={`absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1 pointer-events-none select-none transition-transform duration-150 ${
              isCaught ? 'scale-125' : isEscaped ? 'scale-95 opacity-90' : 'scale-105'
            }`}
          >
            <div className="relative w-18 h-18 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full animate-ping opacity-35"
                style={{ border: `2px solid ${ringColor}` }}
              />
              <svg
                className="w-16 h-16 -rotate-90 drop-shadow-[0_0_16px_rgba(56,189,248,0.65)]"
                viewBox="0 0 64 64"
              >
                <circle cx="32" cy="32" r={r} fill="rgba(7,12,24,0.82)" stroke="rgba(255,255,255,0.2)" strokeWidth="5.5" />
                <circle
                  cx="32"
                  cy="32"
                  r={r}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 120ms ease-out, stroke 180ms ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  className="font-mono-num text-sm font-black tracking-tight"
                  style={{ color: ringColor, textShadow: `0 0 10px ${ringColor}, 0 1px 4px rgba(0,0,0,0.95)` }}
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

      {/* Removal Mode Crosshair Reticle */}
      {hud.demolishMode && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none flex flex-col items-center">
          <div
            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
              hud.demolishTargetName
                ? 'border-rose-400 bg-rose-500/25 shadow-[0_0_12px_rgba(244,63,94,0.85)]'
                : 'border-rose-300/75 bg-slate-950/30'
            }`}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-rose-400" />
          </div>
        </div>
      )}

      {/* Center Reticle (Bow/Gun RMB aim, Shield Guard, Heavy Slam Charge) */}
      {!hud.demolishMode && !hud.isAimingSphere && (hud.isAimingWeapon || hud.isGuarding || hud.fluffyShieldActive || hud.chargeRatio > 0) && (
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
                  {cave.promptQuestion ?? `Do You Want To Enter ${cave.bossName} Boss Area?`}
                </h3>
                <p className="text-xs font-mono-num text-amber-300 font-semibold">
                  {cave.secondaryBossName
                    ? `Lv.${cave.secondaryLevel} ${cave.secondaryBossName} & Lv.${cave.level} ${cave.bossName}`
                    : `Lv.${cave.level} · ${cave.title}`}
                </p>
                <p className="text-xs text-slate-300 pt-1 leading-relaxed">
                  {cave.secondaryBossName
                    ? 'Inside is a massive pitch-dark fire-lit cathedral hall with towering stone pillars and zero sunlight. Both 8-ft guardians wield 12 unique powers each!'
                    : `Inside is a pitch-dark subterranean hall guarded by ${cave.bossName}. Use `}{' '}
                  {!cave.secondaryBossName && (
                    <>
                      <strong className="text-amber-200">[{kLabel('toggleTorch')}] Hand-held Torch</strong> to see in the dark!
                    </>
                  )}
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

      {/* Toggle [K] Pal Command Menu — Stays open until you press [K] again or click Close */}
      {commandWheelOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 pointer-events-auto">
          <div className="bg-slate-900 border border-white/20 rounded-2xl p-5 w-[min(430px,92vw)] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-bold text-white">Pal Command Menu [{kLabel('commandWheel')}]</div>
                <div className="text-xs text-slate-400">
                  Press [{kLabel('commandWheel')}] again or click Close to dismiss
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCloseCommandWheel?.()}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            {hud.nearbyBasePal && (
              <div className="rounded-xl bg-emerald-950/45 border border-emerald-400/35 p-3 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <CreaturePortrait
                    speciesId={hud.nearbyBasePal.speciesId}
                    size={34}
                    fusionColorHex={hud.nearbyBasePal.fusionColorHex}
                    fusionStyleId={hud.nearbyBasePal.fusionStyleId}
                    fusionElement={hud.nearbyBasePal.fusionSecondaryElement}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">
                      {hud.nearbyBasePal.name}{' '}
                      <span className="text-xs font-mono-num text-emerald-300">Lv.{hud.nearbyBasePal.level}</span>
                    </div>
                    <div className="text-[11px] text-emerald-200/80">
                      Nearby Camp Pal · {hud.nearbyBasePal.workStatus}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'workbench', label: 'Work at Workbench', desc: 'Crafts faster at high Lv' },
                      { id: 'cook', label: 'Cook at Hearth', desc: 'Breathes fire to cook' },
                      { id: 'gather', label: 'Gather Resources', desc: 'Collects wood & stone' },
                      { id: 'guard', label: 'Guard Base', desc: 'Defends against raids' },
                      { id: 'rest', label: 'Rest / Sleep', desc: 'Recovers HP & hunger' },
                    ] as const
                  ).map((cmd) => {
                    const active = hud.nearbyBasePal?.order === cmd.id;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onClick={() => onCommandBasePal?.(hud.nearbyBasePal!.uid, cmd.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/25 border-emerald-300 text-white'
                            : 'bg-slate-950/85 border-white/15 hover:border-emerald-300/60 hover:bg-slate-800 text-slate-100'
                        }`}
                      >
                        <div className="text-xs font-semibold">{cmd.label}</div>
                        <div className="text-[10px] text-slate-400">{cmd.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Squad Orders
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
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active ? 'bg-sky-500/20 border-sky-400' : `bg-slate-950/85 ${opt.accent} hover:bg-slate-800`
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">{opt.title}</span>
                        {active && <span className="text-[11px] font-bold text-sky-300">ON</span>}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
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
                    {hud.activeCookJob.firePalName
                      ? ` · ${hud.activeCookJob.firePalName} Lv.${hud.activeCookJob.firePalLevel ?? 1} (${hud.activeCookJob.cookRate ?? 1}x)`
                      : hud.activeCookJob.assignedPalUid
                      ? ` · ${
                          hud.pals.find((p) => p.uid === hud.activeCookJob?.assignedPalUid)?.nickname ??
                          'Fire Pal'
                        } (${hud.activeCookJob.cookRate ?? 1}x)`
                      : ' · Slow (No Fire Pal)'}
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

      {/* Google-Maps-Style Live Turn-by-Turn GPS Navigation Side Guider (YELLOW = Right Way, RED = Wrong Way!) */}
      {hud.gpsTarget && (() => {
        const dx = hud.gpsTarget.x - hud.playerX;
        const dz = hud.gpsTarget.z - hud.playerZ;
        const distM = Math.round(Math.hypot(dx, dz));
        const targetDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
        const facingDeg = ((hud.playerYawDeg % 360) + 360) % 360;
        let relDeg = ((targetDeg - facingDeg + 540) % 360) - 180;
        const absRel = Math.abs(relDeg);
        const isRightWay = absRel <= 55;
        const arrowColor = isRightWay ? '#facc15' : '#f87171';
        const instruction =
          absRel <= 30
            ? 'GO STRAIGHT'
            : absRel >= 135
            ? 'TURN AROUND'
            : relDeg < 0
            ? absRel < 70
              ? 'BEAR LEFT'
              : 'TURN LEFT'
            : absRel < 70
            ? 'BEAR RIGHT'
            : 'TURN RIGHT';

        return (
          <div className="fixed right-3 top-28 z-30 pointer-events-auto flex flex-col gap-1.5 w-[210px] rounded-2xl bg-slate-950/95 border shadow-2xl p-3"
            style={{ borderColor: isRightWay ? 'rgba(250,204,21,0.72)' : 'rgba(248,113,113,0.72)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[10px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: isRightWay ? 'rgba(250,204,21,0.18)' : 'rgba(248,113,113,0.2)',
                  color: arrowColor,
                }}
              >
                {isRightWay ? 'ON ROUTE' : 'WRONG WAY'}
              </span>
              {onClearGps && (
                <button
                  type="button"
                  onClick={onClearGps}
                  className="text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-rose-600/80"
                >
                  Stop
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 py-0.5">
              {/* Live Rotating Direction Arrow matching player's facing direction */}
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: isRightWay ? 'rgba(250,204,21,0.14)' : 'rgba(248,113,113,0.16)',
                  borderColor: arrowColor,
                }}
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="-14 -14 28 28"
                  style={{
                    transform: `rotate(${relDeg}deg)`,
                    transition: 'transform 120ms linear',
                    filter: `drop-shadow(0 0 6px ${arrowColor})`,
                  }}
                >
                  <polygon
                    points="0,-11 8,9 0,4 -8,9"
                    fill={arrowColor}
                    stroke="#0f172a"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-black tracking-wide" style={{ color: arrowColor }}>
                  {instruction}
                </div>
                <div className="text-[11px] font-bold text-white truncate">
                  {hud.gpsTarget.name}
                </div>
                <div className="text-[10.5px] font-mono-num text-cyan-300 font-bold">
                  {distM}m away
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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
            hud.buildMode ? 'bottom-56 z-30' : hud.mountedPalUid ? 'bottom-24' : 'bottom-4'
          } left-1/2 -translate-x-1/2 max-w-[min(480px,calc(100vw-40px))] text-center bg-slate-950/92 border border-amber-400/40 text-amber-200 px-3.5 py-1.5 rounded-lg text-xs font-medium shadow-lg`}
        >
          {hud.statusBanner}
        </div>
      )}

      {!hud.mountedPalUid && hud.interactionPrompt && (
        <div
          className={`absolute ${
            hud.buildMode ? 'bottom-64 z-30' : 'bottom-14'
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
            hud.buildMode ? 'bottom-64 z-30' : 'bottom-14'
          } left-1/2 -translate-x-1/2 bg-slate-950/90 text-cyan-200 px-4 py-1.5 rounded-xl text-xs font-medium shadow-lg whitespace-nowrap`}
        >
          [{kLabel('interact')}] Ride {hud.nearbyRidePalName}
        </div>
      )}

      {!hud.mountedPalUid &&
        !hud.interactionPrompt &&
        !hud.nearbyRidePalName &&
        hud.demolishMode && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto bg-rose-950/94 border border-rose-400/70 rounded-xl px-4 py-2 shadow-2xl flex items-center gap-3 text-xs whitespace-nowrap">
            <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
            <span className="font-semibold text-rose-100">
              {hud.demolishTargetName
                ? `Selected: ${hud.demolishTargetName} · [LMB] / [${kLabel('interact')}] Remove (75% Back)`
                : 'Removal Mode · Aim at any wall, floor, or roof (even 3rd floor)'}
            </span>
            <button
              type="button"
              onClick={onToggleDemolishMode}
              className="px-2.5 py-1 rounded-md bg-rose-500/85 hover:bg-rose-500 text-white font-semibold cursor-pointer transition-colors"
            >
              Exit [{kLabel('rotateOrDemolish')}]
            </button>
          </div>
        )}

      {/* Active Paint Mode Bar (recolor individual placed walls/floors/roofs/furniture) */}
      {hud.paintMode && (() => {
        const swatches: { hex: string | null; label: string }[] = [
          { hex: null, label: 'Default' },
          { hex: '#f8fafc', label: 'Cream' },
          { hex: '#c2410c', label: 'Terracotta' },
          { hex: '#1e3a5f', label: 'Slate Navy' },
          { hex: '#4d7c0f', label: 'Sage' },
          { hex: '#eab308', label: 'Gold' },
          { hex: '#e11d48', label: 'Coral' },
          { hex: '#0284c7', label: 'Sky' },
          { hex: '#334155', label: 'Charcoal' },
          { hex: '#7c3aed', label: 'Lavender' },
          { hex: '#10b981', label: 'Mint' },
        ];
        return (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto bg-slate-950/95 border border-cyan-400/60 rounded-2xl px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <span className="font-semibold text-cyan-200 whitespace-nowrap">
              {hud.paintTargetName
                ? `Paint ${hud.paintTargetName} · [LMB]`
                : 'Paint Mode · Aim at any piece & click [LMB]'}
            </span>
            <div className="flex items-center gap-1.5">
              {swatches.map((sw) => {
                const selected = (hud.buildDefaultColor ?? null) === sw.hex;
                return (
                  <button
                    key={sw.label}
                    type="button"
                    title={sw.label}
                    onClick={() => onSetBuildColor?.(sw.hex)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      selected ? 'ring-2 ring-white scale-110' : 'ring-1 ring-white/25 hover:scale-105'
                    }`}
                    style={{
                      background: sw.hex ?? 'linear-gradient(135deg,#a16207 50%,#64748b 50%)',
                    }}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={onTogglePaintMode}
              className="px-2.5 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer transition-colors"
            >
              Done [Esc]
            </button>
          </div>
        );
      })()}

      {/* Bottom-Center Upgraded Blueprint Build Dock (Shown ONLY in Active Build Mode [B]) */}
      {hud.buildMode && (() => {
        const filteredPieces = BUILD_PIECES.filter((bp) => {
          if (buildCat === 'all') return true;
          if (buildCat === 'Station') return bp.category === 'Station' || bp.category === 'Core' || bp.category === 'Defense';
          return bp.category === buildCat;
        });
        const formatCostName = (key: string) => {
          if (key === 'aetherShard') return 'Shard';
          if (key === 'metalIngot') return 'Ingot';
          if (key === 'paldium') return 'Crystal';
          if (key === 'leather') return 'Leather';
          if (key === 'fiber') return 'Fiber';
          if (key === 'wood') return 'Wood';
          if (key === 'stone') return 'Stone';
          if (key === 'cloth') return 'Cloth';
          if (key === 'coal') return 'Coal';
          if (key === 'ore') return 'Ore';
          return key.charAt(0).toUpperCase() + key.slice(1);
        };
        const scrollBuildStrip = (dir: -1 | 1) => {
          buildStripRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
        };
        return (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(1080px,calc(100vw-24px))] bg-slate-950/96 border border-cyan-400/45 rounded-2xl p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] space-y-2.5">
            {/* Header Row: Compact 2-Step Hint + Placement Status + Big Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[11.5px] text-cyan-100 font-medium">
                  <span className="font-bold text-cyan-300">Build:</span>{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 font-mono-num text-[10px] font-bold">LMB</kbd> place ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white text-slate-950 font-mono-num text-[10px] font-bold">{kLabel('interact')}</kbd> 4–5x to finish
                </div>
                <span
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 ${
                    hud.buildValid
                      ? 'bg-emerald-500/18 border-emerald-400/50 text-emerald-300'
                      : 'bg-rose-500/18 border-rose-400/50 text-rose-300'
                  }`}
                >
                  {hud.buildValid ? 'Ready to Place [LMB]' : hud.buildInvalidReason || 'Blocked / Need Items'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <span className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-cyan-400/30 font-mono-num text-xs font-bold text-cyan-200 whitespace-nowrap">
                  {hud.buildRotDeg ?? 0}°
                </span>
                <button
                  type="button"
                  onClick={onRotateBuild}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Turn [{kLabel('rotateOrDemolish')}]</span>
                </button>
                <button
                  type="button"
                  onClick={onFlipBuild}
                  title="Flip 180° [G]"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-cyan-200 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>Flip [G]</span>
                </button>
                <button
                  type="button"
                  onClick={onTogglePaintMode}
                  title="Paint individual placed pieces"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/90 border border-cyan-400/55 hover:bg-cyan-800 text-xs font-semibold text-cyan-200 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>Paint Piece</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleDemolishMode}
                  title="Switch to targeted Removal Mode"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-950/90 border border-rose-400/55 hover:bg-rose-800 text-xs font-semibold text-rose-200 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove [{kLabel('rotateOrDemolish')}]</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleBuildMode}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shadow"
                >
                  Close [{kLabel('toggleBuild')}]
                </button>
              </div>
            </div>

            {/* Default Build Color Swatches Row (applies automatically to newly placed pieces) */}
            <div className="flex flex-wrap items-center gap-2 py-1 border-b border-white/10">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider shrink-0">
                Build Color
              </span>
              {(
                [
                  { hex: null, label: 'Default' },
                  { hex: '#f8fafc', label: 'Cream' },
                  { hex: '#c2410c', label: 'Terracotta' },
                  { hex: '#1e3a5f', label: 'Slate Navy' },
                  { hex: '#4d7c0f', label: 'Sage' },
                  { hex: '#eab308', label: 'Gold' },
                  { hex: '#e11d48', label: 'Coral' },
                  { hex: '#0284c7', label: 'Sky' },
                  { hex: '#334155', label: 'Charcoal' },
                  { hex: '#7c3aed', label: 'Lavender' },
                  { hex: '#10b981', label: 'Mint' },
                ] as { hex: string | null; label: string }[]
              ).map((sw) => {
                const selected = (hud.buildDefaultColor ?? null) === sw.hex;
                return (
                  <button
                    key={sw.label}
                    type="button"
                    title={sw.label}
                    onClick={() => onSetBuildColor?.(sw.hex)}
                    className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold cursor-pointer transition-all ${
                      selected
                        ? 'bg-white/20 text-white ring-1 ring-white'
                        : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 border border-white/10'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                      style={{
                        background: sw.hex ?? 'linear-gradient(135deg,#a16207 50%,#64748b 50%)',
                      }}
                    />
                    <span className="hidden sm:inline">{sw.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Category Tabs Row */}
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scroll pb-1 border-b border-white/10">
              {(
                [
                  { id: 'all', label: 'All Pieces' },
                  { id: 'Bedroom', label: 'Beds & Drawers' },
                  { id: 'Furniture', label: 'Home & Kitchen' },
                  { id: 'Structure', label: 'Walls & Floors' },
                  { id: 'Station', label: 'Camp & Work' },
                ] as const
              ).map((tab) => {
                const count = BUILD_PIECES.filter((bp) => {
                  if (tab.id === 'all') return true;
                  if (tab.id === 'Station') return bp.category === 'Station' || bp.category === 'Core' || bp.category === 'Defense';
                  return bp.category === tab.id;
                }).length;
                const active = buildCat === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setBuildCat(tab.id);
                      buildStripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-cyan-400 text-slate-950 shadow-md'
                        : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 border border-white/10'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[10.5px] font-mono-num px-1.5 py-0.5 rounded ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-900 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Spacious Piece Selector Row with Scroll Arrow Buttons + Sleek Thin Scrollbar */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollBuildStrip(-1)}
                aria-label="Scroll build items left"
                className="shrink-0 w-9 h-[76px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/30 hover:border-cyan-400/70 text-cyan-200 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div
                ref={buildStripRef}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && buildStripRef.current) {
                    buildStripRef.current.scrollLeft += e.deltaY * 1.1;
                  }
                }}
                className="flex-1 min-w-0 flex items-stretch gap-2.5 overflow-x-auto custom-scroll pb-2"
              >
                {filteredPieces.map((bp) => {
                  const selected = hud.selectedBuildPiece === bp.id;
                  const costEntries = Object.entries(bp.cost) as [keyof typeof hud.inventory, number][];
                  const canAffordAll = costEntries.every(([k, v]) => (Number(hud.inventory[k] ?? 0) >= v));
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => onSelectBuildPiece(bp.id)}
                      title={bp.description}
                      className={`flex items-center gap-3 min-w-[172px] px-3.5 py-2.5 rounded-xl border-2 text-left shrink-0 cursor-pointer transition-all ${
                        selected
                          ? 'bg-gradient-to-br from-cyan-400 to-sky-300 text-slate-950 border-white shadow-[0_0_20px_rgba(34,211,238,0.45)]'
                          : canAffordAll
                          ? 'bg-slate-900/95 text-white border-white/15 hover:border-cyan-400/65 hover:bg-slate-800'
                          : 'bg-slate-950/90 text-slate-300 border-rose-500/25 hover:border-rose-400/50 hover:bg-slate-900'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                          selected ? 'bg-slate-950/15' : 'bg-slate-800/90 border border-white/10'
                        }`}
                      >
                        <ItemIcon kind={`build:${bp.id}`} size={30} className="shrink-0" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[13px] font-bold whitespace-nowrap leading-tight">
                          {bp.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {costEntries.map(([k, v]) => {
                            const have = Number(hud.inventory[k] ?? 0);
                            const ok = have >= v;
                            return (
                              <span
                                key={String(k)}
                                className={`text-[10.5px] font-mono-num font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                                  selected
                                    ? ok
                                      ? 'bg-slate-950/20 text-slate-950'
                                      : 'bg-rose-600 text-white'
                                    : ok
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                    : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                                }`}
                              >
                                {v} {formatCostName(String(k))}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollBuildStrip(1)}
                aria-label="Scroll build items right"
                className="shrink-0 w-9 h-[76px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/30 hover:border-cyan-400/70 text-cyan-200 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Mobile / Touch Virtual Controls (Raised cleanly above Bottom HUD Clusters) */}
      {hud.touchControlsEnabled && (
        <>
          <div
            className="absolute bottom-56 left-4 w-28 h-28 rounded-full bg-white/65 border border-white/85 shadow-lg pointer-events-auto flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              moveOriginRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!moveOriginRef.current) return;
              const dx = Math.max(-1, Math.min(1, (e.clientX - moveOriginRef.current.x) / 36));
              const dy = Math.max(-1, Math.min(1, -(e.clientY - moveOriginRef.current.y) / 36));
              onTouchMove(dx, dy);
            }}
            onPointerUp={() => {
              moveOriginRef.current = null;
              onTouchMove(0, 0);
            }}
            onPointerCancel={() => {
              moveOriginRef.current = null;
              onTouchMove(0, 0);
            }}
          >
            <span className="text-[11px] text-slate-800 font-semibold pointer-events-none">Move</span>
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

      {/* Floating Red Card Over Exact Hovered Structure in Removal Mode */}
      {hud.demolishMode && hud.demolishTargetScreen && (
        <div
          className="absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none select-none pb-2"
          style={{
            left: `${hud.demolishTargetScreen.xPct}%`,
            top: `${hud.demolishTargetScreen.yPct}%`,
          }}
        >
          <div className="px-3 py-1.5 rounded-xl border-2 border-rose-400/90 bg-rose-950/95 shadow-2xl text-center space-y-0.5 whitespace-nowrap">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-rose-100">
              <Trash2 className="w-3.5 h-3.5 text-rose-300" />
              <span>
                {hud.demolishTargetScreen.pieceName}
                {hud.demolishTargetScreen.isBlueprint ? ' (Blueprint)' : ''}
              </span>
            </div>
            <div className="text-[10px] text-rose-200 font-medium">
              <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">LMB</kbd> /{' '}
              <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">{kLabel('interact')}</kbd> Remove (75% Refund)
            </div>
          </div>
        </div>
      )}

      {/* Floating Card Over Unfinished Blue-Lines Blueprint When Player Walks Close */}
      {hud.nearbyBlueprintScreen && !hud.demolishMode && (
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
              Press{' '}
              <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">{kLabel('interact')}</kbd> or{' '}
              <kbd className="px-1 rounded bg-white text-slate-950 font-mono-num text-[9.5px] font-bold">Left Click</kbd> on this block to build it!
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
                    {g.isHospitalityHost && !g.hospitalityServed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onAdvanceGuide?.('accept_hospitality')}
                          className="px-3.5 py-1.5 rounded-lg bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          🏡 Come Inside, Sit &amp; Eat {g.hospitalityMealName ?? 'Hot Meal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdvanceGuide?.('close')}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/15 cursor-pointer"
                        >
                          Maybe later
                        </button>
                      </>
                    ) : g.isMerchant && activeOffer ? (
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
                  <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-slate-300 flex items-center justify-between gap-2">
                    <span>In your bag:</span>
                    <span className={`font-mono-num font-bold ${canCompleteTrade ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {playerCostAvail} / {activeOffer.costQty} {activeOffer.costLabel}
                    </span>
                    {activeOffer.goldPrice != null && (
                      <span className={`font-mono-num font-bold ${(hud.inventory.gold || 0) >= activeOffer.goldPrice ? 'text-yellow-300' : 'text-rose-300'}`}>
                        · {hud.inventory.gold || 0} / {activeOffer.goldPrice} Gold
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {activeOffer.goldPrice != null && (
                      <button
                        type="button"
                        disabled={(hud.inventory.gold || 0) < activeOffer.goldPrice}
                        onClick={() => onAdvanceGuide?.('buy_gold')}
                        className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        💰 Buy for {activeOffer.goldPrice} Gold
                      </button>
                    )}
                    {canCompleteTrade ? (
                      <button
                        type="button"
                        onClick={() => onAdvanceGuide?.('accept_trade')}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Barter {activeOffer.costQty}x {activeOffer.costLabel}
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
                : hud.mountedSpeciesId === 'mammorest'
                ? 'Earthquake Titan · [LMB] Stomp Slam'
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
      {/* Cinematic 3D Pal Fusion Flash & Reveal Overlay */}
      {hud.fusionCinematic?.active && (() => {
        const fc = hud.fusionCinematic;
        const accent = fc.accentColor || '#fde047';
        const impact = fc.impactColor || fc.resultColor;
        return (
          <div className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between items-center py-10">
            {/* Style-tinted merge flash */}
            <div
              className="fixed inset-0 transition-opacity duration-75"
              style={{
                opacity: Math.max(0, Math.min(1, fc.flashOpacity)),
                background: `radial-gradient(circle at center, #ffffff 0%, ${accent} 42%, ${impact} 100%)`,
              }}
            />
            <div
              className="relative z-10 px-5 py-1.5 rounded-full bg-slate-950/88 border-2 text-xs sm:text-sm font-display font-bold tracking-widest uppercase shadow-2xl"
              style={{ borderColor: fc.resultColor, color: accent }}
            >
              {fc.phase === 'ground'
                ? `${fc.parentAName}  ×  ${fc.parentBName}`
                : fc.phase === 'rise_orbit'
                ? fc.choreoLabel || 'Resonance Rising…'
                : fc.phase === 'flash_merge'
                ? `${(fc.styleTitle || 'FUSION').toUpperCase()}!`
                : `✦ ${fc.styleTitle || 'NEW EVOLUTION'} REVEALED`}
            </div>
            {fc.phase === 'descend_reveal' && (
              <div
                className="relative z-10 px-7 py-4 rounded-2xl bg-slate-950/92 border-2 shadow-2xl flex flex-col items-center gap-1.5 max-w-[90vw]"
                style={{ borderColor: fc.resultColor }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block w-3.5 h-3.5 rounded-full border border-white/80 shadow"
                    style={{ backgroundColor: fc.resultColor }}
                  />
                  <span className="font-display text-xl sm:text-2xl font-black text-white tracking-wide">
                    {fc.resultName}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono-num font-bold">
                  <span className="text-amber-300">
                    Lv.{fc.resultLevel} · {'★'.repeat(Math.max(1, fc.resultStars))}
                  </span>
                  {fc.primaryElement && (
                    <span
                      className="px-2 py-0.5 rounded bg-slate-900 border border-white/15 text-[10px]"
                      style={{ color: ELEMENT_COLORS[fc.primaryElement] }}
                    >
                      {fc.primaryElement}
                    </span>
                  )}
                  {fc.secondaryElement && fc.secondaryElement !== fc.primaryElement && (
                    <span
                      className="px-2 py-0.5 rounded bg-slate-900 border border-white/15 text-[10px]"
                      style={{ color: ELEMENT_COLORS[fc.secondaryElement] }}
                    >
                      {fc.secondaryElement}
                    </span>
                  )}
                </div>
                {fc.newSkillNames && fc.newSkillNames.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {fc.newSkillNames.map((nm) => (
                      <span
                        key={nm}
                        className="px-2 py-0.5 rounded bg-slate-900/90 border text-[10px] font-semibold text-white"
                        style={{ borderColor: accent }}
                      >
                        ✦ {nm}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
