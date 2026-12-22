import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Droplets,
  Flame,
  Hand,
  HeartPulse,
  Leaf,
  MapPin,
  Moon,
  Package,
  Pickaxe,
  Search,
  Snowflake,
  Sparkles,
  Sprout,
  Star,
  Trees,
  Wheat,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ELEMENT_COLORS,
  ELEMENT_ORDER,
  ElementType,
  GameHudSnapshot,
  ISLANDS,
  PAL_SPECIES,
  PAL_SPECIES_LIST,
  PalActiveSkillSpec,
  PalSpeciesId,
  PalSpeciesSpec,
  WorkSuitability,
  calculatePalStats,
  getElementMultiplier,
} from '../types/aether';
import type { PalExpression } from '../engine/Textures';
import { CreaturePortrait } from './CreatureArtwork';
import { ItemIcon } from './ItemArtwork';
import { getAreasForSpecies } from '../data/worldGuide';

interface CompendiumModalProps {
  hud: GameHudSnapshot;
  onOpenWorldMap?: (speciesId: PalSpeciesId) => void;
  onClose: () => void;
}

const WORK_SKILL_META: {
  key: keyof WorkSuitability;
  label: string;
  Icon: typeof Flame;
  color: string;
  baseWork: number[];
}[] = [
  { key: 'kindling', label: 'Kindling', Icon: Flame, color: '#f97316', baseWork: [40, 70, 110, 160, 220] },
  { key: 'watering', label: 'Watering', Icon: Droplets, color: '#38bdf8', baseWork: [35, 70, 100, 145, 200] },
  { key: 'planting', label: 'Planting', Icon: Sprout, color: '#4ade80', baseWork: [40, 70, 105, 150, 200] },
  { key: 'electricity', label: 'Generating Electricity', Icon: Zap, color: '#facc15', baseWork: [45, 80, 120, 170, 230] },
  { key: 'handiwork', label: 'Handiwork', Icon: Hand, color: '#fbbf24', baseWork: [50, 80, 140, 190, 250] },
  { key: 'gathering', label: 'Gathering', Icon: Leaf, color: '#34d399', baseWork: [40, 70, 105, 150, 200] },
  { key: 'lumbering', label: 'Lumbering', Icon: Trees, color: '#a3e635', baseWork: [40, 70, 110, 160, 210] },
  { key: 'mining', label: 'Mining', Icon: Pickaxe, color: '#94a3b8', baseWork: [45, 75, 115, 165, 220] },
  { key: 'medicine', label: 'Medicine Production', Icon: HeartPulse, color: '#22c55e', baseWork: [45, 75, 115, 165, 220] },
  { key: 'cooling', label: 'Cooling', Icon: Snowflake, color: '#67e8f9', baseWork: [35, 65, 95, 140, 190] },
  { key: 'transport', label: 'Transporting', Icon: Package, color: '#c084fc', baseWork: [2, 5, 10, 16, 24] },
  { key: 'farming', label: 'Farming', Icon: Wheat, color: '#fb923c', baseWork: [30, 60, 95, 135, 180] },
];

const EXPRESSION_CATALOG: { id: PalExpression; label: string; context: string }[] = [
  { id: 'idle', label: 'Calm', context: 'Exploring or standing guard' },
  { id: 'happy', label: 'Happy', context: 'Fed, petted, or caught' },
  { id: 'angry', label: 'Battle', context: 'Locking onto hostile foes' },
  { id: 'sad', label: 'Sad / Crying', context: 'Neglected, lonely, or low sanity' },
  { id: 'hungry', label: 'Hungry', context: 'Stomach empty and seeking food' },
  { id: 'eating', label: 'Eating', context: 'Enjoying berries or skewers' },
  { id: 'sleeping', label: 'Sleeping', context: 'Resting on straw bed at night' },
  { id: 'tired', label: 'Tired', context: 'Low stamina after heavy work' },
  { id: 'dizzy', label: 'Dizzy', context: 'Stunned by shock or impact' },
  { id: 'ko', label: 'Knocked Out', context: '0 HP — needs food to revive' },
  { id: 'charging', label: 'Skill Surge', context: 'Charging elemental power attack' },
  { id: 'hurt', label: 'Hurt', context: 'Taking direct combat damage' },
  { id: 'proud', label: 'Proud', context: 'Victory pose after finishing work' },
];

const STAR_BONUS_PCT = [0, 5, 10, 15, 20] as const;

function getDexCode(sp: PalSpeciesSpec): string {
  return sp.dexCode ?? String(sp.dexNumber).padStart(3, '0');
}

function isNocturnal(sp: PalSpeciesSpec): boolean {
  return Boolean(sp.nocturnal || sp.element === 'Dark' || sp.secondaryElement === 'Dark');
}

function getHabitatNames(habitats: string[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const hId of habitats) {
    const isl = ISLANDS.find((i) => i.id === hId);
    const label = isl ? isl.name : hId.replace(/_/g, ' ');
    if (!seen.has(label)) {
      seen.add(label);
      names.push(label);
    }
  }
  return names;
}

function getWorkTierAtStar(
  sp: PalSpeciesSpec,
  key: keyof WorkSuitability,
  baseLvl: number,
  starRank: number,
  baseWorkTable: number[]
): { currentLv: number; maxLv: number; workText: string } {
  const maxEntry = sp.workMaxSuitability?.[key];
  const maxLv = maxEntry?.maxLevel ?? baseLvl;
  let currentLv = baseLvl;

  if (starRank >= 4) {
    currentLv = maxLv;
  } else if (starRank >= 2 && maxLv - baseLvl >= 2) {
    currentLv = baseLvl + 1;
  }

  let workText: string;
  if (starRank >= 4 && maxEntry?.workLabel) {
    workText = maxEntry.workLabel;
  } else if (key === 'transport') {
    const val = currentLv <= 1 ? 2 : currentLv === 2 ? 5 : 10;
    workText = `Work ${val}`;
  } else if (key === 'handiwork') {
    const val = currentLv <= 1 ? 50 : currentLv === 2 ? 80 : 140;
    workText = `Work ${val}`;
  } else if (key === 'watering') {
    const val = currentLv <= 1 ? 35 : currentLv === 2 ? 70 : 100;
    workText = `Work ${val}`;
  } else {
    const idx = Math.max(0, Math.min(baseWorkTable.length - 1, currentLv - 1));
    workText = `Work ${baseWorkTable[idx]}`;
  }

  return { currentLv, maxLv, workText };
}

function getSkillEvolutionBadge(level: number): string {
  if (level >= 70) return 'Apex Tidal Crown';
  if (level >= 50) return 'Radiant Form';
  if (level >= 40) return 'Tidal Ring Aura';
  if (level >= 30) return 'Bubble Crest';
  if (level >= 22) return 'Frost Lance Orbit';
  if (level >= 15) return 'Hydro Fin Surge';
  if (level >= 7) return 'Power Crest';
  return 'Base Form';
}

function getDefaultActiveSkills(sp: PalSpeciesSpec): PalActiveSkillSpec[] {
  if (sp.activeSkills && sp.activeSkills.length > 0) return sp.activeSkills;
  return [
    {
      level: 1,
      name: sp.skillName,
      element: sp.element,
      power: Math.max(40, Math.round(sp.baseAtk * 0.7)),
      ct: 2,
      rangeMin: 400,
      rangeMax: 3500,
      summary: sp.description,
    },
  ];
}

export function CompendiumModal({ hud, onOpenWorldMap, onClose }: CompendiumModalProps) {
  const [elementTab, setElementTab] = useState<'All' | ElementType>('All');
  const [search, setSearch] = useState('');
  const [caughtOnly, setCaughtOnly] = useState(false);
  const [nocturnalOnly, setNocturnalOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<PalSpeciesId>('fuack');

  // Detailed Inspector Controls (0★-4★, Base stats vs Talent IV, Normal vs Boss Drops, Expression)
  const [starRank, setStarRank] = useState<number>(1);
  const [statsMode, setStatsMode] = useState<'base' | 'iv'>('base');
  const [dropsMode, setDropsMode] = useState<'normal' | 'boss'>('normal');
  const [previewExpr, setPreviewExpr] = useState<PalExpression>('idle');
  const [ivCalcLevel, setIvCalcLevel] = useState<number>(50);
  const [ivCalcStatue, setIvCalcStatue] = useState<number>(0);
  const [ivCalcTrust, setIvCalcTrust] = useState<number>(0);

  const caughtTotal = useMemo(
    () => PAL_SPECIES_LIST.filter((sp) => (hud.paldeckCaught[sp.id] ?? 0) > 0).length,
    [hud.paldeckCaught]
  );

  const tabCounts = useMemo(() => {
    const counts: Record<'All' | ElementType, number> = {
      All: PAL_SPECIES_LIST.length,
      Neutral: 0,
      Fire: 0,
      Water: 0,
      Grass: 0,
      Electric: 0,
      Ice: 0,
      Ground: 0,
      Dark: 0,
      Dragon: 0,
    };
    for (const sp of PAL_SPECIES_LIST) {
      counts[sp.element]++;
      if (sp.secondaryElement && sp.secondaryElement !== sp.element) {
        counts[sp.secondaryElement]++;
      }
    }
    return counts;
  }, []);

  const filteredSpecies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PAL_SPECIES_LIST.filter((sp) => {
      if (elementTab !== 'All' && sp.element !== elementTab && sp.secondaryElement !== elementTab) {
        return false;
      }
      if (caughtOnly && (hud.paldeckCaught[sp.id] ?? 0) <= 0) {
        return false;
      }
      if (nocturnalOnly && !isNocturnal(sp)) {
        return false;
      }
      if (!q) return true;
      const code = getDexCode(sp).toLowerCase();
      if (
        sp.name.toLowerCase().includes(q) ||
        sp.title.toLowerCase().includes(q) ||
        code.includes(q) ||
        sp.element.toLowerCase().includes(q) ||
        (sp.secondaryElement && sp.secondaryElement.toLowerCase().includes(q))
      ) {
        return true;
      }
      return WORK_SKILL_META.some(
        (m) => (sp.workSuitability[m.key] ?? 0) > 0 && m.label.toLowerCase().includes(q)
      );
    }).sort((a, b) => a.dexNumber - b.dexNumber || getDexCode(a).localeCompare(getDexCode(b)));
  }, [elementTab, search, caughtOnly, nocturnalOnly, hud.paldeckCaught]);

  const selectedSpec = PAL_SPECIES[selectedId] ?? filteredSpecies[0] ?? PAL_SPECIES_LIST[0];

  const matchupSummary = useMemo(() => {
    if (!selectedSpec) {
      return { weakTo: [] as { el: ElementType; mult: number }[], resists: [] as { el: ElementType; mult: number }[] };
    }
    const weakTo: { el: ElementType; mult: number }[] = [];
    const resists: { el: ElementType; mult: number }[] = [];
    for (const atk of ELEMENT_ORDER) {
      const { mult } = getElementMultiplier(atk, selectedSpec.element, selectedSpec.secondaryElement);
      if (mult > 1.1) weakTo.push({ el: atk, mult });
      else if (mult < 0.9) resists.push({ el: atk, mult });
    }
    return { weakTo, resists };
  }, [selectedSpec]);

  const starMult = 1 + (STAR_BONUS_PCT[starRank] ?? 0) / 100;
  const starBonusLabel = `${starRank}★ - +${STAR_BONUS_PCT[starRank] ?? 0}%`;

  const statRows = useMemo(() => {
    if (!selectedSpec) return null;
    const spProf = selectedSpec.statProfile ?? {
      hp: selectedSpec.baseHp,
      attack: selectedSpec.baseAtk,
      meleeAttack: selectedSpec.baseAtk,
      defense: Math.round(selectedSpec.baseAtk * 0.8),
      support: 100,
      workSpeed: 100,
      stamina: 100,
      foodIndex: 2,
    };
    const kin = selectedSpec.kinematics ?? {
      slowWalkSpeed: 70,
      walkSpeed: 105,
      runSpeed: Math.round(selectedSpec.speed * 45),
      rideSprintSpeed: Math.round(selectedSpec.speed * 60),
      maxAcceleration: 1000,
      groundBrakingDeceleration: 500,
      transportSpeed: 200,
      swimSpeed: 360,
      swimDashSpeed: 500,
      price: 350,
    };

    return {
      combat: [
        { label: 'HP', value: Math.round(spProf.hp * starMult), cap: 150, color: 'bg-rose-400', scaled: starRank > 0 },
        { label: 'Attack', value: Math.round(spProf.attack * starMult), cap: 150, color: 'bg-rose-400', scaled: starRank > 0 },
        { label: 'Melee Attack', value: Math.round(spProf.meleeAttack * starMult), cap: 150, color: 'bg-rose-400', scaled: starRank > 0 },
        { label: 'Defense', value: Math.round(spProf.defense * starMult), cap: 150, color: 'bg-sky-400', scaled: starRank > 0 },
        { label: 'Support', value: spProf.support, cap: 130, color: 'bg-sky-400', scaled: false },
        { label: 'Work Speed', value: spProf.workSpeed, cap: 130, color: 'bg-sky-400', scaled: false },
        { label: 'Stamina', value: spProf.stamina, cap: 240, color: 'bg-sky-400', scaled: false },
      ],
      foodIndex: spProf.foodIndex,
      movement: [
        { label: 'Slow Walk Speed', value: kin.slowWalkSpeed, cap: 500 },
        { label: 'Walk Speed', value: kin.walkSpeed, cap: 500 },
        { label: 'Run Speed', value: kin.runSpeed, cap: 1000 },
        { label: 'Ride Sprint Speed', value: kin.rideSprintSpeed, cap: 1200 },
        { label: 'Max Acceleration', value: kin.maxAcceleration, cap: 2000 },
        { label: 'Ground Braking Deceleration', value: kin.groundBrakingDeceleration, cap: 1200 },
        { label: 'Transport Speed', value: kin.transportSpeed ?? 202, cap: 700 },
        { label: 'Swim Speed', value: kin.swimSpeed ?? 540, cap: 1200 },
        { label: 'Swim Dash Speed', value: kin.swimDashSpeed ?? 720, cap: 1400 },
        { label: 'Price', value: kin.price ?? 376, cap: 2500, isGold: true },
      ],
    };
  }, [selectedSpec, starMult, starRank]);

  const activeSkillsList = useMemo(
    () => (selectedSpec ? getDefaultActiveSkills(selectedSpec) : []),
    [selectedSpec]
  );

  const dropList = useMemo(() => {
    if (!selectedSpec) return [];
    const list =
      dropsMode === 'boss'
        ? selectedSpec.bossDrops ?? selectedSpec.normalDrops
        : selectedSpec.normalDrops;
    if (list && list.length > 0) return list;
    if (dropsMode === 'boss') {
      return [
        { itemKey: 'ancientCivParts' as const, label: 'Ancient Civilization Parts', min: 1, max: 2, chancePct: 100 },
        { itemKey: 'preciousPelt' as const, label: 'Precious Pelt', min: 1, max: 2, chancePct: 100 },
        { itemKey: 'leather' as const, label: 'Leather', min: 1, max: 1, chancePct: 100 },
      ];
    }
    return [
      {
        itemKey: selectedSpec.element === 'Water' ? ('aquaticFluids' as const) : ('leather' as const),
        label: selectedSpec.element === 'Water' ? 'Aquatic Beast Fluids' : 'Leather',
        min: 1,
        max: 1,
        chancePct: 100,
      },
    ];
  }, [selectedSpec, dropsMode]);

  const selectedExprInfo =
    EXPRESSION_CATALOG.find((e) => e.id === previewExpr) ?? EXPRESSION_CATALOG[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-2 sm:p-4">
      <div className="w-full max-w-[1440px] h-[94vh] bg-[#0f1218]/98 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#141821] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white leading-tight truncate">
                BeastsWorld BeastDeck
              </h2>
              <p className="text-xs text-slate-400">
                0★–4★ Star Scaling · Active Skill Shapes · Drops · 13 Mood Expressions · Biome Habitats
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-[#1c212c] border border-white/10 text-xs font-mono-num text-emerald-300 font-semibold whitespace-nowrap shrink-0">
              Caught {caughtTotal} / {PAL_SPECIES_LIST.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-[#1c212c] hover:bg-rose-600 text-slate-200 hover:text-white cursor-pointer transition-colors shrink-0"
              aria-label="Close Compendium"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Element Filter Tabs + Search Row */}
        <div className="px-5 py-2.5 bg-[#12151d] border-b border-white/8 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setElementTab('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                elementTab === 'All'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
              }`}
            >
              All ({tabCounts.All})
            </button>
            {ELEMENT_ORDER.map((el) => {
              const active = elementTab === el;
              const col = ELEMENT_COLORS[el];
              return (
                <button
                  key={el}
                  type="button"
                  onClick={() => setElementTab(el)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#232938] text-white ring-1 ring-white/25'
                      : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: col }} />
                  <span>{el}</span>
                  <span className="text-[10px] font-mono-num text-slate-400">{tabCounts[el]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, Dex #, element, or work skill..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#181b22] border border-white/8 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCaughtOnly((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  caughtOnly
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Caught Only</span>
              </button>
              <button
                type="button"
                onClick={() => setNocturnalOnly((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  nocturnalOnly
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                    : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Nocturnal ☾</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Content: Roster Grid + Rich Reference-Matched Inspector Drawer */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="w-full lg:w-[42%] xl:w-[44%] overflow-y-auto p-4 border-b lg:border-b-0 lg:border-r border-white/8">
            {filteredSpecies.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm py-16">
                No creatures match your current element or search filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {filteredSpecies.map((sp) => {
                  const code = getDexCode(sp);
                  const caughtCnt = hud.paldeckCaught[sp.id] ?? 0;
                  const nocturnal = isNocturnal(sp);
                  const selected = selectedSpec?.id === sp.id;
                  const activeWork = WORK_SKILL_META.filter(({ key }) => (sp.workSuitability[key] ?? 0) > 0);

                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSelectedId(sp.id)}
                      className={`group relative rounded-xl p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        selected
                          ? 'bg-[#212736] ring-1 ring-cyan-400/80 shadow-lg'
                          : 'bg-[#181b22] hover:bg-[#1f2430]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[11px] font-mono-num text-slate-400 font-semibold">
                          #{code}
                        </span>
                        {caughtCnt > 0 ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/18 text-[10px] font-mono-num font-bold text-emerald-300">
                            <Check className="w-2.5 h-2.5 stroke-[3]" /> ×{caughtCnt}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono-num text-slate-500">Unseen</span>
                        )}
                      </div>

                      <div className="flex flex-col items-center text-center my-1.5">
                        <CreaturePortrait speciesId={sp.id} size={54} />
                        <div className="mt-1.5 font-display text-sm font-bold text-white flex items-center justify-center gap-1 max-w-full">
                          <span className="truncate">{sp.name}</span>
                          {nocturnal && (
                            <span className="text-amber-300 shrink-0" title="Nocturnal — Works 24h">
                              ☾
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#11141b]"
                            style={{
                              color: ELEMENT_COLORS[sp.element],
                              border: `1px solid ${ELEMENT_COLORS[sp.element]}55`,
                            }}
                          >
                            {sp.element}
                          </span>
                          {sp.secondaryElement && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#11141b]"
                              style={{
                                color: ELEMENT_COLORS[sp.secondaryElement],
                                border: `1px solid ${ELEMENT_COLORS[sp.secondaryElement]}55`,
                              }}
                            >
                              {sp.secondaryElement}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border-t border-white/8 pt-1.5 mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 min-h-[22px]">
                        {activeWork.length > 0 ? (
                          activeWork.map(({ key, label, Icon, color }) => (
                            <span
                              key={key}
                              title={`${label} Lv.${sp.workSuitability[key]}`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-mono-num font-bold text-slate-200"
                            >
                              <Icon className="w-3 h-3" style={{ color }} />
                              <span>{sp.workSuitability[key]}</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-500">Wild Beast</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Detailed Encyclopedia Inspector */}
          {selectedSpec && statRows && (
            <div className="flex-1 bg-[#141821] p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Top Profile Header + Expression Live Preview */}
              <div className="flex flex-wrap items-start justify-between gap-4 bg-[#181b22] border border-white/8 rounded-2xl p-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="relative rounded-2xl bg-[#101319] border border-white/10 p-2 shrink-0">
                    <span className="absolute top-1.5 left-2 text-[10px] font-mono-num font-bold text-slate-400">
                      #{getDexCode(selectedSpec)}
                    </span>
                    <CreaturePortrait speciesId={selectedSpec.id} size={86} expression={previewExpr} />
                    <div className="text-center text-[10px] font-semibold text-cyan-300 mt-1">
                      {selectedExprInfo.label}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-white truncate">
                        {selectedSpec.name}
                      </h3>
                      {isNocturnal(selectedSpec) && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] font-semibold text-amber-300">
                          Nocturnal ☾
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">{selectedSpec.title}</div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#11141b]"
                        style={{
                          color: ELEMENT_COLORS[selectedSpec.element],
                          border: `1px solid ${ELEMENT_COLORS[selectedSpec.element]}45`,
                        }}
                      >
                        {selectedSpec.element}
                      </span>
                      {selectedSpec.secondaryElement && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#11141b]"
                          style={{
                            color: ELEMENT_COLORS[selectedSpec.secondaryElement],
                            border: `1px solid ${ELEMENT_COLORS[selectedSpec.secondaryElement]}45`,
                          }}
                        >
                          {selectedSpec.secondaryElement}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-[#11141b] border border-white/10 text-[11px] font-semibold text-slate-300">
                        {selectedSpec.rarity}
                      </span>
                      {selectedSpec.mountable && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/12 border border-cyan-400/30 text-[11px] font-semibold text-cyan-300">
                          <Wind className="w-3 h-3" />
                          {selectedSpec.mountable === 'flying'
                            ? 'Flying Mount'
                            : selectedSpec.mountable === 'aquatic'
                            ? 'Ocean Swimmer'
                            : 'Land Mount'}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed pt-1 max-w-xl">
                      {selectedSpec.description}
                    </p>
                  </div>
                </div>

                {/* Star Condenser Selector (0★ – 4★ matching reference) */}
                <div className="w-full sm:w-auto flex flex-col items-stretch sm:items-end gap-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">Condensation Rank</div>
                  <div className="grid grid-cols-5 gap-1 bg-[#101319] p-1 rounded-xl border border-white/10">
                    {[0, 1, 2, 3, 4].map((star) => {
                      const active = starRank === star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setStarRank(star)}
                          className={`flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#2a3242] text-white shadow ring-1 ring-cyan-400/50'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a1f2b]'
                          }`}
                        >
                          <span>{star}</span>
                          <Star className={`w-3 h-3 ${active ? 'text-amber-300 fill-amber-300' : 'text-slate-500'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Work Suitability + Partner Skill Row (2 Columns) */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-white">Work Suitability</h4>
                    <span className="text-[11px] font-mono-num text-cyan-300 font-semibold">
                      Rank {starRank}★
                    </span>
                  </div>
                  <div className="space-y-2">
                    {WORK_SKILL_META.filter(({ key }) => (selectedSpec.workSuitability[key] ?? 0) > 0).map(
                      ({ key, label, Icon, color, baseWork }) => {
                        const baseLv = selectedSpec.workSuitability[key] ?? 1;
                        const { currentLv, workText } = getWorkTierAtStar(
                          selectedSpec,
                          key,
                          baseLv,
                          starRank,
                          baseWork
                        );
                        return (
                          <div key={key} className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-[115px] text-slate-200 font-medium">
                              <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
                              <span className="truncate">{label}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {Array.from({ length: 10 }).map((_, pipIdx) => {
                                const filled = pipIdx < currentLv;
                                const isBoosted = filled && pipIdx >= baseLv;
                                return (
                                  <span
                                    key={pipIdx}
                                    className={`w-2 h-2 rounded-full ${
                                      isBoosted
                                        ? 'bg-amber-400'
                                        : filled
                                        ? 'bg-sky-400'
                                        : 'bg-[#0e1117]'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                            <div className="flex items-center gap-2.5 font-mono-num shrink-0">
                              <span className="text-emerald-400 font-bold">Lv.{currentLv}</span>
                              <span className="text-slate-300 text-[11px] w-[58px] text-right">
                                {workText}
                              </span>
                            </div>
                          </div>
                        );
                      }
                    )}
                    {WORK_SKILL_META.every(({ key }) => (selectedSpec.workSuitability[key] ?? 0) <= 0) && (
                      <div className="text-xs text-slate-500">Wild Combatant — No camp work tasks</div>
                    )}
                  </div>
                </div>

                <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-white">Partner Skill</h4>
                      {selectedSpec.isMultiPower && (
                        <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-semibold text-cyan-300">
                          Shape &amp; Power Evolver
                        </span>
                      )}
                    </div>
                    <div className="bg-[#11141b] border border-white/6 rounded-xl p-3 space-y-1">
                      <div className="text-sm font-bold text-white">
                        {selectedSpec.partnerSkill?.name ?? selectedSpec.skillName}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedSpec.partnerSkill?.description ?? selectedSpec.workRole}
                      </p>
                    </div>
                  </div>

                  {/* Matchups compact strip */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                    <span className="text-slate-400">Weak:</span>
                    {matchupSummary.weakTo.length > 0 ? (
                      matchupSummary.weakTo.map(({ el, mult }) => (
                        <span
                          key={el}
                          className="px-1.5 py-0.5 rounded bg-[#11141b] font-semibold"
                          style={{ color: ELEMENT_COLORS[el] }}
                        >
                          {el} {mult}×
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500">None</span>
                    )}
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">Resists:</span>
                    {matchupSummary.resists.length > 0 ? (
                      matchupSummary.resists.map(({ el, mult }) => (
                        <span
                          key={el}
                          className="px-1.5 py-0.5 rounded bg-[#11141b] font-semibold"
                          style={{ color: ELEMENT_COLORS[el] }}
                        >
                          {el} {mult}×
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500">None</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats (Base stats | Talent IV) + Drop Items (Normal | Boss) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                {/* Stats Card */}
                <div className="xl:col-span-7 bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-sm font-bold text-white">Stats</h4>
                      <div className="flex items-center gap-1 bg-[#101319] p-0.5 rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => setStatsMode('base')}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            statsMode === 'base'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Base stats
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatsMode('iv')}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            statsMode === 'iv'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Talent (IV)
                        </button>
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-bold text-emerald-400">
                      {starBonusLabel}
                    </span>
                  </div>

                  {statsMode === 'base' ? (
                    <div className="divide-y divide-white/6 bg-[#11141b] rounded-xl px-3.5 py-1 border border-white/6">
                      {statRows.combat.map((row) => (
                        <div key={row.label} className="grid grid-cols-12 items-center gap-2 py-2 text-xs">
                          <span className="col-span-5 text-slate-300 font-medium truncate">{row.label}</span>
                          <div className="col-span-5 h-1.5 bg-slate-800/90 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${row.color}`}
                              style={{ width: `${Math.min(100, Math.round((row.value / row.cap) * 100))}%` }}
                            />
                          </div>
                          <span
                            className={`col-span-2 text-right font-mono-num font-bold ${
                              row.scaled ? 'text-emerald-400' : 'text-white'
                            }`}
                          >
                            {row.value.toLocaleString()}
                          </span>
                        </div>
                      ))}

                      {/* Food 10-pip meter */}
                      <div className="grid grid-cols-12 items-center gap-2 py-2 text-xs">
                        <span className="col-span-5 text-slate-300 font-medium">Food</span>
                        <div className="col-span-5 flex items-center gap-1">
                          {Array.from({ length: 10 }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`w-2.5 h-2.5 rounded-sm ${
                                idx < statRows.foodIndex
                                  ? 'bg-amber-400 border border-amber-200/70'
                                  : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="col-span-2 text-right font-mono-num font-bold text-white">
                          {statRows.foodIndex}
                        </span>
                      </div>

                      {statRows.movement.map((row) => (
                        <div key={row.label} className="grid grid-cols-12 items-center gap-2 py-2 text-xs">
                          <span className="col-span-5 text-slate-300 font-medium truncate">{row.label}</span>
                          <div className="col-span-5 h-1.5 bg-slate-800/90 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${row.isGold ? 'bg-amber-400' : 'bg-sky-400'}`}
                              style={{ width: `${Math.min(100, Math.max(3, Math.round((row.value / row.cap) * 100)))}%` }}
                            />
                          </div>
                          <span className="col-span-2 text-right font-mono-num font-bold text-white">
                            {row.value.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 bg-[#11141b] border border-white/8 rounded-xl p-2.5 text-xs">
                        <label className="flex items-center gap-1.5 text-slate-400">
                          <span>Lv.</span>
                          <input
                            type="number"
                            min={0}
                            max={80}
                            value={ivCalcLevel}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              setIvCalcLevel(
                                Number.isFinite(parsed) ? Math.max(0, Math.min(80, Math.round(parsed))) : 0
                              );
                            }}
                            className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-slate-400">
                          <span>Trust</span>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={ivCalcTrust}
                            onChange={(e) =>
                              setIvCalcTrust(Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                            }
                            className="w-11 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-slate-400">
                          <span>Statue</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={ivCalcStatue}
                            onChange={(e) =>
                              setIvCalcStatue(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                            }
                            className="w-11 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                          />
                        </label>
                      </div>
                      <div className="border border-white/8 rounded-xl overflow-hidden bg-[#11141b]">
                        <div className="grid grid-cols-4 px-3 py-1.5 bg-[#0d1016] border-b border-white/8 text-[11px] font-semibold text-slate-400">
                          <span>Talent (IV)</span>
                          <span className="text-right">Attack</span>
                          <span className="text-right">Defense</span>
                          <span className="text-right">HP</span>
                        </div>
                        <div className="max-h-64 overflow-y-auto divide-y divide-white/5 font-mono-num text-xs">
                          {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100].map((iv) => {
                            const calc = calculatePalStats(
                              selectedSpec,
                              ivCalcLevel,
                              iv,
                              Math.max(1, starRank),
                              ivCalcStatue,
                              ivCalcTrust
                            );
                            return (
                              <div key={iv} className="grid grid-cols-4 px-3 py-1.5 text-slate-200">
                                <span className="text-cyan-300 font-bold">{iv}</span>
                                <span className="text-right">{calc.attack.toLocaleString()}</span>
                                <span className="text-right">{calc.defense.toLocaleString()}</span>
                                <span className="text-right">{calc.hp.toLocaleString()}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Drop Items + Habitats + Expression Selector */}
                <div className="xl:col-span-5 space-y-3.5">
                  {/* Drop Items */}
                  <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-white">Drop Items</h4>
                      <div className="flex items-center gap-1 bg-[#101319] p-0.5 rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => setDropsMode('normal')}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            dropsMode === 'normal'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Normal
                        </button>
                        <button
                          type="button"
                          onClick={() => setDropsMode('boss')}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            dropsMode === 'boss'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Boss
                        </button>
                      </div>
                    </div>
                    <div className="divide-y divide-white/8 bg-[#11141b] border border-white/6 rounded-xl">
                      {dropList.map((d) => (
                        <div key={d.itemKey} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemIcon kind={`mat:${d.itemKey}`} size={24} className="shrink-0" />
                            <span className="text-slate-100 font-semibold truncate">{d.label}</span>
                          </div>
                          <span className="font-mono-num text-slate-300 shrink-0">
                            {d.min === d.max ? d.min : `${d.min}-${d.max}`} - {d.chancePct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Habitats + Exact Named Areas + Open Map Button */}
                  <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-sm font-display font-bold text-white">
                        <Compass className="w-4 h-4 text-sky-300" />
                        <span>Where to Find</span>
                      </div>
                      {onOpenWorldMap && (
                        <button
                          type="button"
                          onClick={() => onOpenWorldMap(selectedSpec.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-semibold text-sky-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Show on Map
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {getHabitatNames(selectedSpec.habitats).map((hName) => (
                        <span
                          key={hName}
                          className="px-2.5 py-1 rounded-lg bg-[#11141b] border border-cyan-400/25 text-xs text-cyan-200 font-semibold"
                        >
                          {hName}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold text-slate-400">
                        Best Areas &amp; Villages:
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                        {getAreasForSpecies(selectedSpec.id).map((area) => {
                          const islName = ISLANDS.find((i) => i.id === area.islandId)?.name ?? area.islandId;
                          return (
                            <div
                              key={area.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#11141b] border border-white/8 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-white truncate">
                                  {area.name}{' '}
                                  <span className="text-[10px] font-normal text-slate-400">
                                    ({area.kind})
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {islName} · Lv.{area.levelRange[0]}-{area.levelRange[1]}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {area.elements.slice(0, 3).map((el) => (
                                  <span
                                    key={el}
                                    title={el}
                                    className="w-2.5 h-2.5 rounded-full border border-white/30"
                                    style={{ backgroundColor: ELEMENT_COLORS[el] }}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 13 Mood Expressions Interactive Showcase */}
                  <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-white">
                        Mood &amp; Combat Expressions (13)
                      </h4>
                      <span className="text-[11px] text-cyan-300 font-medium truncate">
                        {selectedExprInfo.context}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EXPRESSION_CATALOG.map((exp) => {
                        const active = previewExpr === exp.id;
                        return (
                          <button
                            key={exp.id}
                            type="button"
                            onClick={() => setPreviewExpr(exp.id)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-cyan-400 text-slate-950'
                                : 'bg-[#11141b] text-slate-300 hover:bg-[#222836]'
                            }`}
                          >
                            {exp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Skills Grid (2-Column Cards Matching Screenshot + Level Shape Transformations) */}
              <div className="bg-[#181b22] border border-white/8 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base font-bold text-white">Active Skills &amp; Level Shapes</h4>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    Unlocking skills transforms creature visuals and attack shapes in 3D
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeSkillsList.map((sk) => {
                    const elemCol = ELEMENT_COLORS[sk.element] ?? '#38bdf8';
                    const evoLabel = getSkillEvolutionBadge(sk.level);
                    return (
                      <div
                        key={`${sk.name}-${sk.level}`}
                        className="rounded-xl bg-[#1c202a] border border-white/8 p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className="relative w-10 h-10 rounded-lg bg-[#11141b] border flex items-center justify-center shrink-0"
                              style={{ borderColor: `${elemCol}55` }}
                            >
                              <Droplets className="w-5 h-5" style={{ color: elemCol }} />
                              <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0 rounded bg-[#0c0e13] border border-white/20 text-[10px] font-mono-num font-bold text-white">
                                Lv.{sk.level}
                              </span>
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="font-display text-sm font-bold"
                                  style={{ color: elemCol }}
                                >
                                  {sk.name}
                                </span>
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#11141b] border"
                                  style={{ color: elemCol, borderColor: `${elemCol}45` }}
                                >
                                  {sk.element}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 leading-snug">{sk.summary}</p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#11141b] border border-cyan-400/25 text-[10px] font-semibold text-cyan-200 whitespace-nowrap shrink-0">
                            {evoLabel}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/8 text-xs font-mono-num">
                          <div>
                            <div className="text-[10px] text-slate-400">Power</div>
                            <div className="font-bold text-white">{sk.power}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">CT</div>
                            <div className="font-bold text-white">{sk.ct}s</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">Range</div>
                            <div className="font-bold text-white">
                              {sk.rangeMin.toLocaleString()}–{sk.rangeMax.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
