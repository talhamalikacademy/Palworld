import { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Droplets,
  Flame,
  Hammer,
  Hand,
  Heart,
  HeartPulse,
  Leaf,
  Lock,
  Package,
  Pickaxe,
  Shield,
  Snowflake,
  Sparkles,
  Sprout,
  Star,
  Trees,
  User,
  Users,
  Wheat,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  BREEDING_POWER_CHART,
  BUILD_PIECES,
  BuildPieceId,
  CRAFT_GEAR,
  CraftGearId,
  EGG_SPECS,
  ELEMENT_COLORS,
  EggKind,
  GameHudSnapshot,
  Inventory,
  PAL_SPECIES,
  PalInstance,
  SPHERES,
  SphereTier,
  TECH_NODES,
  WEAPONS,
  WeaponId,
  WorkSuitability,
  calculatePalStats,
  computeBreedingChild,
  getCraftDurationSec,
  getPalAttackMultiplier,
  getPalLevelProgression,
  getPalXpRequired,
  isBipedCrafterSpecies,
} from '../types/aether';
import { CreaturePortrait } from './CreatureArtwork';
import { ItemIcon } from './ItemArtwork';
import { resolveFusionStyle } from '../data/fusionStyles';

interface BuildCraftModalsProps {
  initialTab: 'workbench' | 'palbox' | 'tech' | 'stats' | 'bag' | 'incubator';
  initialIncubatorId?: string | null;
  hud: GameHudSnapshot;
  onCraftWeapon: (id: WeaponId) => void;
  onCraftSphere: (tier: SphereTier, count: number) => void;
  onCraftGear: (id: CraftGearId) => void;
  onCraftMaterial?: (kind: 'gunpowder' | 'breedingCake' | 'shockTonic' | 'guardianSeal' | 'firstAid') => void;
  onSelectWeapon?: (id: WeaponId) => void;
  onSelectSphere?: (tier: SphereTier) => void;
  onEatFoodItem?: (
    kind: 'berries' | 'apples' | 'mushrooms' | 'cookedFood' | 'lamballMutton' | 'chikipiPoultry'
  ) => void;
  onStartIncubation?: (structureId: string, kind: EggKind) => void;
  onRemoveIncubatedEgg?: (structureId: string) => void;
  onHatchIncubatorEgg?: (structureId: string) => void;
  onUnlockTech: (techId: string) => void;
  onAllocateStat: (stat: 'hpBonus' | 'staminaBonus' | 'attackBonus' | 'workBonus') => void;
  onAssignPalSlot: (uid: string, slot: 'party' | 'base' | 'box') => void;
  onCondensePal: (targetUid: string, fodderUid: string) => void;
  onHealAll: () => void;
  onRevivePal?: (uid: string) => void;
  onAssignBreedingParent?: (slot: 'A' | 'B', uid: string | null) => void;
  onLoadBreedingCake?: () => void;
  onClaimBreedingEgg?: () => void;
  onUseShockTonic?: () => void;
  onOpenFastTravelMap?: () => void;
  onOpenCompendium?: () => void;
  onAssignCraftWorker?: (uid: string | null) => void;
  onCancelCraftJob?: () => void;
  onStartBuildPiece?: (pieceId: BuildPieceId) => void;
  onClose: () => void;
}

const MAT_LABELS: Record<keyof Inventory, string> = {
  gold: 'Gold Coins',
  sticks: 'Timber Twigs',
  flint: 'Flint Stone',
  firstAid: 'First-Aid Kit',
  wood: 'Wood',
  stone: 'Stone',
  aetherShard: 'Crystal Shard',
  ingot: 'Metal Ingot',
  berries: 'Berries',
  apples: 'Crisp Apple',
  mushrooms: 'Mushroom',
  cookedFood: 'Cooked Stove Meal',
  breedingCake: 'Breeding Cake',
  shockTonic: 'Shock-Insulator Tonic',
  guardianSeal: 'Guardian Seal',
  leather: 'Leather',
  wool: 'Wool',
  aquaticFluids: 'Aquatic Beast Fluids',
  flameOrgan: 'Flame Organ',
  fiber: 'Fiber',
  coal: 'Coal',
  sulfur: 'Sulfur',
  gunpowder: 'Gunpowder',
  bombs: 'Blast Bomb',
  fireBombs: 'Fire Bomb',
  lamballMutton: 'Lambie Mutton',
  chikipiPoultry: 'Clucky Poultry',
  smallPalSoul: 'Small Pal Soul',
  venomGland: 'Venom Gland',
  ancientCivParts: 'Ancient Relic Parts',
  preciousPelt: 'Precious Pelt',
  preciousClaw: 'Precious Claw',
  eggsCommon: 'Common Egg',
  eggsWind: 'Bird Egg',
  eggsRocky: 'Rocky Egg',
  eggsFlame: 'Flame Egg',
  spheresStandard: 'Capture Orb',
  spheresMega: 'Mega Orb',
  spheresGiga: 'Giga Orb',
  spheresUltra: 'Ultra Orb',
  spheresDark: 'Black Power Orb',
  spheresTravel: 'Travel Ball',
};

const QUICK_KIT_IDS: BuildPieceId[] = [
  'palbox',
  'workbench',
  'campfire',
  'hearth',
  'chest',
  'wooden_bed',
  'luxury_bed',
  'drawer_chest',
  'nightstand',
  'wardrobe',
  'bookshelf',
  'sofa',
  'dining_table',
  'kitchen_stove',
  'study_desk',
  'lantern_post',
  'wooden_fence',
  'fence_gate',
  'pal_shell_bed',
  'pal_bed',
  'feed_box',
  'breeding_farm',
  'wood_foundation',
  'wood_dock',
  'small_wall',
  'wall',
  'big_wall',
  'doorway',
  'window_wall',
  'stone_pillar',
  'flat_roof',
  'roof',
  'shrine_roof',
  'torii_gate',
  'stairs',
  'sauna',
];

type RecipeCategory = 'all' | 'weapons' | 'spheres' | 'gear' | 'camp';

interface UnifiedRecipe {
  key: string;
  category: Exclude<RecipeCategory, 'all'>;
  iconKind: Parameters<typeof ItemIcon>[0]['kind'];
  name: string;
  subtitle: string;
  summary: string;
  accentColor: string;
  cost: Partial<Inventory>;
  locked: boolean;
  requiresWorkbench?: boolean;
  weaponId?: WeaponId;
  sphereTier?: SphereTier;
  gearId?: CraftGearId;
  buildId?: BuildPieceId;
  matKind?: 'gunpowder' | 'breedingCake' | 'shockTonic' | 'guardianSeal' | 'firstAid';
}

function CostRow({ cost, inventory, mult = 1 }: { cost: Partial<Inventory>; inventory: Inventory; mult?: number }) {
  return (
    <div className="space-y-1.5">
      {Object.entries(cost).map(([rawKey, rawVal]) => {
        const key = rawKey as keyof Inventory;
        const need = (rawVal || 0) * mult;
        const have = inventory[key] || 0;
        const ok = have >= need;
        return (
          <div
            key={key}
            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
              ok ? 'bg-slate-900/90 border-white/10 text-slate-100' : 'bg-rose-950/35 border-rose-500/35 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <ItemIcon kind={`mat:${key}`} size={20} className="shrink-0" />
              <span className="font-medium">{MAT_LABELS[key]}</span>
            </div>
            <div className={`flex items-center gap-1 font-mono-num font-bold ${ok ? 'text-emerald-300' : 'text-rose-300'}`}>
              <span>
                {have} / {need}
              </span>
              {ok && <Check className="w-3.5 h-3.5" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function hasMaterials(cost: Partial<Inventory>, inventory: Inventory, mult = 1): boolean {
  return Object.entries(cost).every(([k, v]) => (inventory[k as keyof Inventory] || 0) >= (v || 0) * mult);
}

function maxCraftable(cost: Partial<Inventory>, inventory: Inventory): number {
  let max = 99;
  for (const [k, v] of Object.entries(cost)) {
    const need = v || 0;
    if (need > 0) {
      max = Math.min(max, Math.floor((inventory[k as keyof Inventory] || 0) / need));
    }
  }
  return Math.max(1, max);
}

const SUIT_META: { key: keyof WorkSuitability; label: string; Icon: typeof Flame; color: string }[] = [
  { key: 'kindling', label: 'Kindling', Icon: Flame, color: '#f97316' },
  { key: 'watering', label: 'Watering', Icon: Droplets, color: '#38bdf8' },
  { key: 'planting', label: 'Planting', Icon: Sprout, color: '#4ade80' },
  { key: 'electricity', label: 'Electric', Icon: Zap, color: '#facc15' },
  { key: 'handiwork', label: 'Handiwork', Icon: Hand, color: '#fbbf24' },
  { key: 'gathering', label: 'Gathering', Icon: Leaf, color: '#34d399' },
  { key: 'lumbering', label: 'Lumbering', Icon: Trees, color: '#a3e635' },
  { key: 'mining', label: 'Mining', Icon: Pickaxe, color: '#94a3b8' },
  { key: 'medicine', label: 'Medicine', Icon: HeartPulse, color: '#22c55e' },
  { key: 'cooling', label: 'Cooling', Icon: Snowflake, color: '#67e8f9' },
  { key: 'transport', label: 'Transport', Icon: Package, color: '#c084fc' },
  { key: 'farming', label: 'Farming', Icon: Wheat, color: '#fb923c' },
];

export function BuildCraftModals({
  initialTab,
  initialIncubatorId,
  hud,
  onCraftWeapon,
  onCraftSphere,
  onCraftGear,
  onCraftMaterial,
  onSelectWeapon,
  onSelectSphere,
  onEatFoodItem,
  onStartIncubation,
  onRemoveIncubatedEgg,
  onHatchIncubatorEgg,
  onUnlockTech,
  onAllocateStat,
  onAssignPalSlot,
  onCondensePal,
  onHealAll,
  onRevivePal,
  onAssignBreedingParent,
  onLoadBreedingCake,
  onClaimBreedingEgg,
  onUseShockTonic,
  onOpenFastTravelMap,
  onOpenCompendium,
  onAssignCraftWorker,
  onCancelCraftJob,
  onStartBuildPiece,
  onClose,
}: BuildCraftModalsProps) {
  const tab = initialTab;
  const [recipeFilter, setRecipeFilter] = useState<RecipeCategory>('all');
  const [selectedRecipeKey, setSelectedRecipeKey] = useState<string>('weapon:club');
  const [sphereBatch, setSphereBatch] = useState<number>(1);

  const [selectedPalUid, setSelectedPalUid] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'overview' | 'stats' | 'skills' | 'drops'>('overview');
  const [statsSubTab, setStatsSubTab] = useState<'base' | 'iv'>('base');
  const [calcLevel, setCalcLevel] = useState<number>(1);
  const [calcTrust, setCalcTrust] = useState<number>(0);
  const [calcStatue, setCalcStatue] = useState<number>(0);
  const [calcAwakened, setCalcAwakened] = useState<boolean>(false);
  const [dropsMode, setDropsMode] = useState<'normal' | 'boss'>('normal');
  const [breedParentA, setBreedParentA] = useState<string>('kingpaca');
  const [breedParentB, setBreedParentB] = useState<string>('eikthyrdeer');
  const [boxPage, setBoxPage] = useState(0);
  const [boxSort, setBoxSort] = useState<'level' | 'name' | 'element'>('level');
  const [condenseTarget, setCondenseTarget] = useState<string | null>(null);
  const [pendingCondenseFodder, setPendingCondenseFodder] = useState<string | null>(null);

  const partyPals = hud.pals.filter((p) => p.slot === 'party');
  const basePals = hud.pals.filter((p) => p.slot === 'base');
  const incubators = hud.structures.filter((s) => s.pieceId === 'egg_incubator');
  const totalFood =
    (hud.inventory.cookedFood || 0) +
    (hud.inventory.lamballMutton || 0) +
    (hud.inventory.chikipiPoultry || 0) +
    (hud.inventory.apples || 0) +
    (hud.inventory.mushrooms || 0) +
    (hud.inventory.berries || 0);
  const boxPals = useMemo(() => {
    const list = hud.pals.filter((p) => p.slot === 'box');
    return [...list].sort((a, b) => {
      if (boxSort === 'level') return b.level - a.level;
      if (boxSort === 'name') return a.nickname.localeCompare(b.nickname);
      return PAL_SPECIES[a.speciesId].element.localeCompare(PAL_SPECIES[b.speciesId].element);
    });
  }, [hud.pals, boxSort]);

  const boxPageSize = 30;
  const totalBoxPages = Math.max(1, Math.ceil(boxPals.length / boxPageSize));
  const safeBoxPage = Math.min(boxPage, totalBoxPages - 1);
  const pagedBoxPals = boxPals.slice(safeBoxPage * boxPageSize, (safeBoxPage + 1) * boxPageSize);

  // Q / E keyboard paging inside Home Terminal Box view
  useEffect(() => {
    if (tab !== 'palbox') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyQ') {
        e.preventDefault();
        setBoxPage((p) => Math.max(0, p - 1));
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        setBoxPage((p) => Math.min(Math.max(1, totalBoxPages) - 1, p + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, totalBoxPages]);

  const selectedPal: PalInstance | null = selectedPalUid
    ? hud.pals.find((p) => p.uid === selectedPalUid) ?? null
    : null;

  useEffect(() => {
    if (!selectedPal) return;
    setCalcLevel(selectedPal.level);
    setCalcTrust(selectedPal.trustLevel ?? 0);
    setCalcStatue(selectedPal.statueLevel ?? 0);
    setCalcAwakened(selectedPal.stars >= 4);
    setBreedParentA(
      BREEDING_POWER_CHART.some((b) => b.id === selectedPal.speciesId) ? selectedPal.speciesId : 'kingpaca'
    );
  }, [selectedPalUid]);

  const targetPalObj = condenseTarget ? hud.pals.find((p) => p.uid === condenseTarget) : null;
  const fodderCandidates = targetPalObj
    ? hud.pals.filter(
        (p) =>
          p.uid !== targetPalObj.uid &&
          targetPalObj.stars < 4 &&
          (p.speciesId === targetPalObj.speciesId || p.level === targetPalObj.level)
      )
    : [];

  const allRecipes = useMemo<UnifiedRecipe[]>(() => {
    const list: UnifiedRecipe[] = [];
    (Object.keys(WEAPONS) as WeaponId[]).forEach((wId) => {
      const w = WEAPONS[wId];
      list.push({
        key: `weapon:${wId}`,
        category: 'weapons',
        iconKind: `weapon:${wId}`,
        name: w.name,
        subtitle: `${w.damage} DMG · ${w.isRanged ? 'Ranged' : 'Melee'}`,
        summary: w.summary,
        accentColor: '#fbbf24',
        cost: w.cost,
        locked: Boolean(w.techId && !hud.unlockedTech.includes(w.techId)),
        requiresWorkbench: Boolean(w.requiresWorkbench),
        weaponId: wId,
      });
    });
    (['standard', 'mega', 'giga', 'ultra', 'dark', 'travel'] as SphereTier[]).forEach((tier) => {
      const sp = SPHERES[tier];
      list.push({
        key: `sphere:${tier}`,
        category: 'spheres',
        iconKind: `sphere:${tier}`,
        name: sp.name,
        subtitle: tier === 'travel' ? 'Fast-Travel Orb' : `${sp.capturePower}x Catch Rate`,
        summary:
          tier === 'travel'
            ? 'Craft at a Workbench, open the Map [M], and click an unlocked shrine or camp beacon to slam-teleport there!'
            : `Craft ${sp.name}s to catch stronger creatures across the world.`,
        accentColor: sp.color,
        cost: sp.cost,
        locked: Boolean(sp.techId && !hud.unlockedTech.includes(sp.techId)),
        requiresWorkbench: Boolean(sp.requiresWorkbench),
        sphereTier: tier,
      });
    });
    (Object.keys(CRAFT_GEAR) as CraftGearId[]).forEach((gId) => {
      const g = CRAFT_GEAR[gId];
      list.push({
        key: `gear:${gId}`,
        category: 'gear',
        iconKind: `gear:${gId}`,
        name: g.name,
        subtitle: g.subtitle,
        summary: g.summary,
        accentColor: '#38bdf8',
        cost: g.cost,
        locked: false,
        requiresWorkbench: Boolean(g.requiresWorkbench),
        gearId: gId,
      });
    });
    list.push(
      {
        key: 'mat:gunpowder',
        category: 'weapons',
        iconKind: 'mat:gunpowder',
        name: 'Gunpowder (x2)',
        subtitle: 'Ammo Material · Craft x2',
        summary: 'Refined black powder crafted from Coal & Sulfur. Required to build Muskets, Handguns, and Assault Rifles.',
        accentColor: '#f87171',
        cost: { coal: 2, sulfur: 1 },
        locked: false,
        requiresWorkbench: true,
        matKind: 'gunpowder',
      },
      {
        key: 'mat:breedingCake',
        category: 'camp',
        iconKind: 'mat:cookedFood',
        name: 'Breeding Cake (x1)',
        subtitle: 'Essential · Required for Breeding Farm',
        summary: 'Sweet baked feast required by the 3x Breeding Farm so 2 assigned Pals sit together and lay a rare combined Egg after in-game hours.',
        accentColor: '#f472b6',
        cost: { berries: 5, apples: 2, mushrooms: 2, cookedFood: 1 },
        locked: false,
        requiresWorkbench: false,
        matKind: 'breedingCake',
      },
      {
        key: 'mat:shockTonic',
        category: 'gear',
        iconKind: 'mat:aetherShard',
        name: 'Shock-Insulator Tonic (x2)',
        subtitle: 'Anti-Electric · Blocks 3s Battery Drain',
        summary: 'Essential vs Lv.60 Grizzbolt Guardian! Grants electric shock resistance and protects your team from 3-second battery drain.',
        accentColor: '#facc15',
        cost: { aetherShard: 3, berries: 4, fiber: 3 },
        locked: false,
        requiresWorkbench: true,
        matKind: 'shockTonic',
      },
      {
        key: 'mat:guardianSeal',
        category: 'gear',
        iconKind: 'mat:ingot',
        name: 'Guardian Seal (x1)',
        subtitle: 'Boss Key · Weakens Village Barrier',
        summary: 'Forged from Ingots, Coal & Shards. Weakens the Amber Pine Grand Village Shield and boosts capture odds on Lv.60 Guardians.',
        accentColor: '#38bdf8',
        cost: { ingot: 3, coal: 4, aetherShard: 5 },
        locked: false,
        requiresWorkbench: true,
        matKind: 'guardianSeal',
      },
      {
        key: 'mat:firstAid',
        category: 'camp',
        iconKind: 'mat:firstAid',
        name: 'First Aid Kit (x2)',
        subtitle: 'Medical · Emergency Field Recovery',
        summary: 'Crafted from Fiber, Berries & Cooked Meals. Essential emergency healing when away from your Kitchen Stove.',
        accentColor: '#34d399',
        cost: { fiber: 4, berries: 3, cookedFood: 1 },
        locked: false,
        requiresWorkbench: true,
        matKind: 'firstAid',
      }
    );
    QUICK_KIT_IDS.forEach((pid) => {
      const bp = BUILD_PIECES.find((b) => b.id === pid);
      if (!bp) return;
      list.push({
        key: `build:${bp.id}`,
        category: 'camp',
        iconKind: `build:${bp.id}`,
        name: bp.name,
        subtitle: 'House & Camp Piece',
        summary: bp.description,
        accentColor: '#34d399',
        cost: bp.cost,
        locked: Boolean(bp.techId && !hud.unlockedTech.includes(bp.techId)),
        buildId: bp.id,
      });
    });
    return list;
  }, [hud.unlockedTech]);

  const filteredRecipes = useMemo(
    () => (recipeFilter === 'all' ? allRecipes : allRecipes.filter((r) => r.category === recipeFilter)),
    [allRecipes, recipeFilter]
  );

  const activeRecipe =
    filteredRecipes.find((r) => r.key === selectedRecipeKey) ?? filteredRecipes[0] ?? allRecipes[0];

  const renderSuitabilityIcons = (pal: PalInstance) => {
    const suit = PAL_SPECIES[pal.speciesId].workSuitability;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {SUIT_META.map(({ key, label, Icon, color }) => {
          const lvl = suit[key] ?? 0;
          return (
            <div
              key={key}
              title={`${label}: Lv.${lvl}`}
              className={`flex items-center gap-0.5 px-1.5 py-1 rounded border text-[11px] font-mono-num ${
                lvl > 0 ? 'bg-slate-900 border-white/15 text-white' : 'bg-slate-950/40 border-white/5 text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" style={{ color: lvl > 0 ? color : '#475569' }} />
              {lvl > 0 && <span className="font-bold">{lvl}</span>}
            </div>
          );
        })}
      </div>
    );
  };

  const modalHeader =
    tab === 'workbench'
      ? { title: 'Crafting Bench', sub: hud.nearWorkbench ? 'Bench Active · All Recipes Available' : 'Field Craft · Stand Near Bench [F] for Advanced Gear', Icon: Wrench, accent: 'text-amber-300' }
      : tab === 'palbox'
      ? { title: 'Camp Beacon & Beast Box', sub: `Party ${partyPals.length}/${hud.maxPartySize} · Camp ${basePals.length}/10 · Box ${boxPals.length}`, Icon: Users, accent: 'text-cyan-300' }
      : tab === 'incubator'
      ? { title: 'Egg Incubator Machine', sub: '5:00 Hatch Dome · Campfire Nearby Grants +50% Speed', Icon: Sparkles, accent: 'text-pink-300' }
      : tab === 'tech'
      ? { title: 'Technology Tree', sub: `Tech Points Available: ${hud.techPoints} · Survivor Level ${hud.playerLevel}`, Icon: Sparkles, accent: 'text-sky-300' }
      : tab === 'stats'
      ? { title: 'Survivor Stats', sub: `Level ${hud.playerLevel} · Stat Points: ${hud.statPoints}`, Icon: User, accent: 'text-indigo-300' }
      : { title: 'Survivor Bag', sub: 'Survival Gear, Food, Capture Orbs, Eggs & Weapons', Icon: Backpack, accent: 'text-emerald-300' };

  const HeaderIcon = modalHeader.Icon;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4">
      <div
        className={`w-full ${
          tab === 'palbox' ? 'max-w-7xl' : 'max-w-6xl'
        } bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[93vh]`}
      >
        {/* Standalone Focused Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-950 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center shrink-0">
              <HeaderIcon className={`w-5 h-5 ${modalHeader.accent}`} />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">{modalHeader.title}</h2>
              <p className="text-xs text-slate-400">{modalHeader.sub}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-num text-slate-200">
            <span className="flex items-center gap-1" title="Wood">
              <ItemIcon kind="mat:wood" size={18} />
              {hud.inventory.wood}
            </span>
            <span className="flex items-center gap-1" title="Stone">
              <ItemIcon kind="mat:stone" size={18} />
              {hud.inventory.stone}
            </span>
            <span className="flex items-center gap-1 text-cyan-300" title="Crystal Shards">
              <ItemIcon kind="mat:aetherShard" size={18} />
              {hud.inventory.aetherShard}
            </span>
            <span className="flex items-center gap-1 text-amber-300" title="Metal Ingots">
              <ItemIcon kind="mat:ingot" size={18} />
              {hud.inventory.ingot}
            </span>
            <span className="flex items-center gap-1 text-orange-300" title="Leather">
              <ItemIcon kind="mat:leather" size={18} />
              {hud.inventory.leather}
            </span>
            <span
              className="flex items-center gap-1 text-emerald-300"
              title={`Food: ${hud.inventory.cookedFood || 0} Skewers, ${hud.inventory.lamballMutton || 0} Mutton, ${hud.inventory.chikipiPoultry || 0} Poultry, ${hud.inventory.apples || 0} Apples, ${hud.inventory.mushrooms || 0} Mushrooms, ${hud.inventory.berries || 0} Berries`}
            >
              <ItemIcon
                kind={
                  hud.inventory.cookedFood > 0
                    ? 'mat:cookedFood'
                    : (hud.inventory.lamballMutton || 0) > 0
                    ? 'mat:lamballMutton'
                    : (hud.inventory.chikipiPoultry || 0) > 0
                    ? 'mat:chikipiPoultry'
                    : 'mat:apples'
                }
                size={18}
              />
              {totalFood}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer ml-1"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {/* TAB 1: WORKBENCH (Icon-Grid Visual Crafting matching Ref Image 1) */}
          {tab === 'workbench' && activeRecipe && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/75 p-1 rounded-lg border border-white/10 w-fit">
                  {(
                    [
                      ['all', 'All'],
                      ['weapons', 'Weapons'],
                      ['spheres', 'Orbs'],
                      ['gear', 'Armor & Saddles'],
                      ['camp', 'House & Camp'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setRecipeFilter(id);
                        setSphereBatch(1);
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                        recipeFilter === id
                          ? 'bg-slate-800 text-white font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Square Image-Only Icon Recipe Grid */}
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {filteredRecipes.map((rec) => {
                    const isSelected = activeRecipe.key === rec.key;
                    const isOwnedWeapon = Boolean(rec.weaponId && hud.ownedWeapons.includes(rec.weaponId));
                    const isOwnedGear = Boolean(rec.gearId && hud.ownedGear.includes(rec.gearId));
                    const isOwned = isOwnedWeapon || isOwnedGear;
                    const affordable = isOwned || hasMaterials(rec.cost, hud.inventory, 1);

                    let cellStyle = 'bg-slate-900/90 border-white/12 hover:border-white/35';
                    if (isSelected) {
                      cellStyle = 'bg-cyan-500/20 border-cyan-400 ring-2 ring-cyan-400/50';
                    } else if (rec.locked) {
                      cellStyle = 'bg-rose-950/65 border-rose-500/45 hover:border-rose-400';
                    } else if (affordable) {
                      cellStyle = 'bg-emerald-950/55 border-emerald-400/45 hover:border-emerald-300';
                    }

                    return (
                      <button
                        key={rec.key}
                        type="button"
                        title={rec.name}
                        onClick={() => {
                          setSelectedRecipeKey(rec.key);
                          setSphereBatch(1);
                        }}
                        className={`relative aspect-square rounded-lg border flex items-center justify-center p-2 transition-colors cursor-pointer ${cellStyle}`}
                      >
                        <ItemIcon kind={rec.iconKind} size={46} />
                        {isOwned && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                        {rec.locked && !isOwned && (
                          <span className="absolute top-1 right-1 text-rose-300">
                            <Lock className="w-3 h-3" />
                          </span>
                        )}
                        {rec.sphereTier && (
                          <span className="absolute bottom-1 right-1.5 text-[10px] font-mono-num font-bold text-slate-200 bg-slate-950/75 px-1 rounded">
                            x1
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Live Recipe Inspector */}
              <div className="lg:col-span-5 bg-slate-950/90 border border-white/15 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-20 h-20 rounded-xl bg-slate-900 border border-white/15 flex items-center justify-center shrink-0">
                    <ItemIcon kind={activeRecipe.iconKind} size={62} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-white truncate">{activeRecipe.name}</h3>
                    <div className="text-xs font-mono-num font-semibold" style={{ color: activeRecipe.accentColor }}>
                      {activeRecipe.subtitle}
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-snug">{activeRecipe.summary}</p>
                  </div>
                </div>

                {activeRecipe.weaponId && (
                  <div className="border-t border-white/10 pt-3 flex items-center justify-between text-xs text-slate-300 font-mono-num">
                    <span>
                      Attack: <strong className="text-white">{WEAPONS[activeRecipe.weaponId].damage}</strong>
                    </span>
                    <span>
                      Stun: <strong className="text-amber-300">{WEAPONS[activeRecipe.weaponId].stunPower}</strong>
                    </span>
                    {WEAPONS[activeRecipe.weaponId].element && (
                      <span style={{ color: ELEMENT_COLORS[WEAPONS[activeRecipe.weaponId].element!] }}>
                        {WEAPONS[activeRecipe.weaponId].element}
                      </span>
                    )}
                  </div>
                )}

                <div className="border-t border-white/10 pt-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">Required Materials</div>
                  <CostRow
                    cost={activeRecipe.cost}
                    inventory={hud.inventory}
                    mult={activeRecipe.sphereTier ? sphereBatch : 1}
                  />
                </div>

                {activeRecipe.sphereTier && (
                  <div className="border-t border-white/10 pt-3 flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSphereBatch((b) => Math.max(1, b - 5))}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                        title="-5"
                      >
                        <ChevronsLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSphereBatch((b) => Math.max(1, b - 1))}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                        title="-1"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="w-16 text-center text-lg font-mono-num font-bold text-white">
                        {String(sphereBatch).padStart(3, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSphereBatch((b) => Math.min(25, b + 1))}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                        title="+1"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSphereBatch((b) => Math.min(25, b + 5))}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                        title="+5"
                      >
                        <ChevronsRight className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSphereBatch(maxCraftable(activeRecipe.cost, hud.inventory))}
                      className="px-6 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-sky-300 font-semibold border border-white/10 cursor-pointer"
                    >
                      MAX
                    </button>
                  </div>
                )}

                {hud.activeCraftJob && (
                  <div className="rounded-xl bg-sky-950/70 border border-sky-400/45 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white truncate">
                        Crafting: {hud.activeCraftJob.label}
                      </span>
                      <span className="font-mono-num font-bold text-sky-300 shrink-0">
                        {Math.ceil(hud.activeCraftJob.remainingSec)}s / {hud.activeCraftJob.totalSec}s
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-sm overflow-hidden border border-white/10">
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
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-300 truncate">
                        {(() => {
                          const helper = hud.activeCraftJob?.assignedPalUid
                            ? hud.pals.find((p) => p.uid === hud.activeCraftJob?.assignedPalUid)
                            : null;
                          return helper
                            ? `${helper.nickname} is working the bench (+Handiwork)`
                            : 'Solo workbench assembly';
                        })()}
                      </span>
                      {onCancelCraftJob && (
                        <button
                          type="button"
                          onClick={onCancelCraftJob}
                          className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 font-semibold cursor-pointer shrink-0"
                        >
                          Cancel &amp; Refund
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Eligible Standing Biped Crafter Assignment */}
                {(() => {
                  const eligibleBenchPals = hud.pals.filter(
                    (p) => (p.slot === 'base' || p.slot === 'party') && p.hp > 0 && isBipedCrafterSpecies(p.speciesId)
                  );
                  return (
                    <div className="rounded-lg bg-slate-900/90 border border-white/10 p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-amber-200">Workbench Helper (Two-Legged Pals)</span>
                        <span className="text-slate-400">Small flyers &amp; quadrupeds excluded</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAssignCraftWorker?.(null)}
                          className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                            !hud.craftBenchWorkerUid
                              ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                              : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          Solo
                        </button>
                        {eligibleBenchPals.map((pal) => {
                          const active = hud.craftBenchWorkerUid === pal.uid;
                          const hw = PAL_SPECIES[pal.speciesId].workSuitability.handiwork ?? 1;
                          return (
                            <button
                              key={pal.uid}
                              type="button"
                              onClick={() => onAssignCraftWorker?.(active ? null : pal.uid)}
                              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                  : 'bg-slate-950 border-white/10 text-slate-200 hover:border-white/30'
                              }`}
                            >
                              <CreaturePortrait
                                speciesId={pal.speciesId}
                                size={18}
                                fusionColorHex={pal.fusionColorHex}
                                fusionStyleId={pal.fusionStyleId}
                                fusionElement={pal.fusionSecondaryElement}
                              />
                              <span>{pal.nickname}</span>
                              <span className="text-[10px] font-mono-num text-amber-300">Lv{hw}</span>
                            </button>
                          );
                        })}
                        {eligibleBenchPals.length === 0 && (
                          <span className="text-[11px] text-slate-400 py-0.5">
                            Tame a standing two-legged beast (Leafy Ape, Splash Duck, Brawny Ape, Jackal Guard) to help craft faster.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {activeRecipe.requiresWorkbench &&
                  !hud.nearWorkbench &&
                  !(activeRecipe.weaponId && hud.ownedWeapons.includes(activeRecipe.weaponId)) &&
                  !(activeRecipe.gearId && hud.ownedGear.includes(activeRecipe.gearId)) && (
                    <div className="rounded-lg bg-amber-500/12 border border-amber-400/35 px-3 py-2 text-xs text-amber-200 leading-snug">
                      Stand near a <strong className="text-white">Crafting Bench [F]</strong> to craft this item. Only Wooden Club and Capture Orb can be crafted anywhere.
                    </div>
                  )}

                {activeRecipe.weaponId ? (
                  (() => {
                    const wId = activeRecipe.weaponId;
                    const isBomb = wId === 'bomb' || wId === 'fire_bomb';
                    const bombCount = isBomb
                      ? hud.inventory[wId === 'fire_bomb' ? 'fireBombs' : 'bombs'] ?? 0
                      : 0;
                    const owned = hud.ownedWeapons.includes(wId);
                    const equipped = hud.equippedWeapon === wId;
                    const benchBlocked = Boolean((!owned || isBomb) && activeRecipe.requiresWorkbench && !hud.nearWorkbench);
                    const canAfford = isBomb
                      ? hasMaterials(activeRecipe.cost, hud.inventory)
                      : owned || hasMaterials(activeRecipe.cost, hud.inventory);
                    const craftBusy = Boolean((!owned || isBomb) && hud.activeCraftJob);
                    const craftSec = getCraftDurationSec('weapon', wId, isBomb ? 5 : 1);
                    if (isBomb) {
                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70">
                            <span className="text-slate-300">In Bag</span>
                            <span className={`font-mono-num font-bold ${bombCount > 0 ? 'text-amber-300' : 'text-rose-400'}`}>
                              {bombCount}x {activeRecipe.name}
                            </span>
                          </div>
                          {owned && bombCount > 0 && !equipped && (
                            <button
                              type="button"
                              onClick={() => onSelectWeapon?.(wId)}
                              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                            >
                              Equip {activeRecipe.name} ({bombCount} left)
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={activeRecipe.locked || benchBlocked || !canAfford || craftBusy}
                            onClick={() => onCraftWeapon(wId)}
                            className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            {activeRecipe.locked
                              ? 'Unlock in Tech Tree [Tab]'
                              : craftBusy
                              ? 'Bench Busy...'
                              : benchBlocked
                              ? 'Stand Near Crafting Bench [F]'
                              : canAfford
                              ? `Craft +5 ${activeRecipe.name}s (${craftSec}s)`
                              : 'Missing Materials'}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <button
                        type="button"
                        disabled={activeRecipe.locked || benchBlocked || !canAfford || craftBusy}
                        onClick={() => onCraftWeapon(wId)}
                        className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                      >
                        {activeRecipe.locked
                          ? 'Unlock in Tech Tree [Tab]'
                          : equipped
                          ? 'Equipped'
                          : owned
                          ? 'Equip Weapon'
                          : craftBusy
                          ? 'Bench Busy...'
                          : benchBlocked
                          ? 'Stand Near Crafting Bench [F]'
                          : canAfford
                          ? `Craft & Equip (${craftSec}s)`
                          : 'Missing Materials'}
                      </button>
                    );
                  })()
                ) : activeRecipe.sphereTier ? (
                  (() => {
                    const tier = activeRecipe.sphereTier;
                    const benchBlocked = Boolean(activeRecipe.requiresWorkbench && !hud.nearWorkbench);
                    const canAfford = hasMaterials(activeRecipe.cost, hud.inventory, sphereBatch);
                    const craftBusy = Boolean(hud.activeCraftJob);
                    const craftSec = getCraftDurationSec('sphere', tier, sphereBatch);
                    return (
                      <button
                        type="button"
                        disabled={activeRecipe.locked || benchBlocked || !canAfford || craftBusy}
                        onClick={() => onCraftSphere(tier, sphereBatch)}
                        className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                      >
                        {activeRecipe.locked
                          ? 'Unlock in Tech Tree [Tab]'
                          : craftBusy
                          ? 'Bench Busy...'
                          : benchBlocked
                          ? 'Stand Near Crafting Bench [F]'
                          : canAfford
                          ? `Craft ${sphereBatch}x ${activeRecipe.name} (${craftSec}s)`
                          : 'Missing Materials'}
                      </button>
                    );
                  })()
                ) : activeRecipe.gearId ? (
                  (() => {
                    const gId = activeRecipe.gearId;
                    const owned = hud.ownedGear.includes(gId);
                    const benchBlocked = Boolean(!owned && activeRecipe.requiresWorkbench && !hud.nearWorkbench);
                    const canAfford = !owned && hasMaterials(activeRecipe.cost, hud.inventory);
                    const craftBusy = Boolean(!owned && hud.activeCraftJob);
                    const craftSec = getCraftDurationSec('gear', gId, 1);
                    return (
                      <button
                        type="button"
                        disabled={owned || benchBlocked || !canAfford || craftBusy}
                        onClick={() => onCraftGear(gId)}
                        className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                      >
                        {owned
                          ? 'Already Crafted'
                          : craftBusy
                          ? 'Bench Busy...'
                          : benchBlocked
                          ? 'Stand Near Crafting Bench [F]'
                          : canAfford
                          ? `Craft ${activeRecipe.name} (${craftSec}s)`
                          : 'Missing Materials'}
                      </button>
                    );
                  })()
                ) : activeRecipe.matKind ? (
                  (() => {
                    const benchBlocked = Boolean(activeRecipe.requiresWorkbench && !hud.nearWorkbench);
                    const canAfford = hasMaterials(activeRecipe.cost, hud.inventory);
                    const craftBusy = Boolean(hud.activeCraftJob);
                    const craftSec = getCraftDurationSec('material', activeRecipe.matKind, 1);
                    return (
                      <button
                        type="button"
                        disabled={benchBlocked || !canAfford || !onCraftMaterial || craftBusy}
                        onClick={() => onCraftMaterial?.(activeRecipe.matKind!)}
                        className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                      >
                        {craftBusy
                          ? 'Bench Busy...'
                          : benchBlocked
                          ? 'Stand Near Crafting Bench [F]'
                          : canAfford
                          ? `Craft ${activeRecipe.name} (${craftSec}s)`
                          : 'Missing Materials'}
                      </button>
                    );
                  })()
                ) : (
                  activeRecipe.buildId &&
                  onStartBuildPiece && (
                    <button
                      type="button"
                      disabled={activeRecipe.locked || !hasMaterials(activeRecipe.cost, hud.inventory)}
                      onClick={() => onStartBuildPiece(activeRecipe.buildId!)}
                      className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
                    >
                      {activeRecipe.locked
                        ? 'Unlock in Tech Tree [Tab]'
                        : hasMaterials(activeRecipe.cost, hud.inventory)
                        ? 'Place in World [B]'
                        : 'Missing Materials'}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* STANDALONE 2: HOME TERMINAL & PET BOX */}
          {tab === 'palbox' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/75 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-300 font-mono-num">
                  Party: <strong className="text-white">{partyPals.length}/{hud.maxPartySize}</strong> · Camp Helpers:{' '}
                  <strong className="text-white">{basePals.length}/10</strong> · Box:{' '}
                  <strong className="text-white">{boxPals.length}</strong>
                  <span className="text-sky-300 ml-2 font-sans">
                    (Squad {hud.maxActiveSquad} Out · Unlocks 6 Party Lv.7, 8 Lv.11 · max 8)
                  </span>
                  {!hud.hasPalbox && (
                    <span className="text-amber-300 ml-2 font-sans">
                      Place a Camp Beacon [B] to unlock Camp Helpers!
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onOpenCompendium && (
                    <button
                      type="button"
                      onClick={onOpenCompendium}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Beastdex [P]</span>
                    </button>
                  )}
                  {hud.hasPalbox && onOpenFastTravelMap && (
                    <button
                      type="button"
                      onClick={onOpenFastTravelMap}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Fast-Travel Map
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onHealAll}
                    disabled={(hud.inventory.cookedFood || 0) <= 0}
                    title="Requires Cooked Stove Meals (cook raw food on Stove/Campfire first)"
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    Feed Cooked Meals ({hud.inventory.cookedFood || 0})
                  </button>
                  {onUseShockTonic && (hud.inventory.shockTonic || 0) > 0 && (
                    <button
                      type="button"
                      onClick={onUseShockTonic}
                      className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      ⚡ Drink Shock Tonic ({hud.inventory.shockTonic})
                    </button>
                  )}
                </div>
              </div>

              {/* 3x Breeding Farm Active Pair Control Panel */}
              {hud.breedingFarm && (
                <div className="bg-gradient-to-r from-pink-950/60 via-slate-950/90 to-amber-950/50 border border-pink-400/40 rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-pink-200">🥚 3x Breeding Farm · Live Ranch Pair</span>
                      {hud.breedingFarm.predictedOffspringName && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[11px] font-bold text-cyan-200">
                          Offspring: {hud.breedingFarm.predictedOffspringName} (2★ High-IV)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-amber-200 font-semibold">
                      Breeding Cakes: {hud.inventory.breedingCake || 0}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <select
                      value={hud.breedingFarm.parentAUid ?? ''}
                      onChange={(e) => onAssignBreedingParent?.('A', e.target.value || null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                    >
                      <option value="">-- Select Nest A Pal --</option>
                      {hud.pals.filter((p) => p.hp > 0).map((p) => (
                        <option key={p.uid} value={p.uid}>
                          Lv.{p.level} {p.nickname} ({PAL_SPECIES[p.speciesId]?.name})
                        </option>
                      ))}
                    </select>
                    <select
                      value={hud.breedingFarm.parentBUid ?? ''}
                      onChange={(e) => onAssignBreedingParent?.('B', e.target.value || null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                    >
                      <option value="">-- Select Nest B Pal --</option>
                      {hud.pals.filter((p) => p.hp > 0).map((p) => (
                        <option key={p.uid} value={p.uid}>
                          Lv.{p.level} {p.nickname} ({PAL_SPECIES[p.speciesId]?.name})
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      {hud.breedingFarm.readyEggSpeciesId ? (
                        <button
                          type="button"
                          onClick={onClaimBreedingEgg}
                          className="w-full py-1.5 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          🥚 Claim {PAL_SPECIES[hud.breedingFarm.readyEggSpeciesId]?.name} Egg!
                        </button>
                      ) : hud.breedingFarm.cakeLoaded ? (
                        <div className="w-full bg-slate-900 border border-pink-400/35 rounded-lg px-2.5 py-1.5 text-[11px] text-pink-100">
                          <div className="flex justify-between">
                            <span>Seated &amp; Breeding...</span>
                            <span className="font-mono-num">{hud.breedingFarm.hoursRemaining}h left</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-pink-400 to-amber-300"
                              style={{ width: `${hud.breedingFarm.progressPct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onLoadBreedingCake}
                          disabled={!hud.breedingFarm.parentAUid || !hud.breedingFarm.parentBUid}
                          className="w-full py-1.5 px-3 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                        >
                          🍰 Load Breeding Cake (3h Clock)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left Column: Dynamic 4-6 Slot Party Cards */}
                <div className="lg:col-span-3 bg-slate-950/85 border border-white/15 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-semibold text-sky-300">
                    Party ({partyPals.length}/{hud.maxPartySize})
                  </div>
                  {Array.from({ length: hud.maxPartySize }, (_, slotIdx) => slotIdx).map((slotIdx) => {
                    const p = partyPals[slotIdx];
                    if (!p) {
                      return (
                        <div
                          key={slotIdx}
                          className="h-[60px] rounded-md bg-slate-900/80 border border-white/10 relative overflow-hidden flex items-center justify-center"
                        >
                          <svg viewBox="0 0 180 60" className="w-full h-full opacity-25" preserveAspectRatio="none">
                            <polygon points="0,0 50,0 25,60 0,60" fill="#334155" />
                            <polygon points="75,0 130,0 105,60 50,60" fill="#1e293b" />
                            <polygon points="145,0 180,0 180,60 120,60" fill="#334155" />
                          </svg>
                        </div>
                      );
                    }
                    const active = selectedPal?.uid === p.uid;
                    const hpPct = Math.round((p.hp / Math.max(1, p.maxHp)) * 100);
                    const hungerPct = Math.round(p.hunger ?? 90);
                    const isKo = p.hp <= 0;
                    return (
                      <button
                        key={p.uid}
                        type="button"
                        onClick={() => setSelectedPalUid(active ? null : p.uid)}
                        className={`w-full h-[60px] px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-sky-500/18 border-cyan-400'
                            : isKo
                            ? 'bg-rose-950/35 border-rose-500/35 hover:border-rose-400/60'
                            : 'bg-slate-900/95 border-white/12 hover:border-white/35'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-mono-num text-[10px] text-slate-300 shrink-0">Lv.{p.level}</span>
                            <span className="font-semibold text-white truncate">{p.nickname}</span>
                            {isKo ? (
                              <span className="text-[9px] font-mono-num text-rose-300 font-bold shrink-0">KO</span>
                            ) : (p.healTimerSec ?? 0) > 0 ? (
                              <span className="text-[9px] font-mono-num text-emerald-300 font-bold shrink-0">
                                +{Math.ceil(p.healTimerSec!)}s
                              </span>
                            ) : null}
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                            <div
                              className={`h-full ${isKo ? 'bg-rose-500' : 'bg-emerald-400'}`}
                              style={{ width: `${hpPct}%` }}
                            />
                          </div>
                          <div className="w-full h-1 bg-slate-800 rounded-sm overflow-hidden">
                            <div className="h-full bg-orange-400" style={{ width: `${hungerPct}%` }} />
                          </div>
                        </div>
                        <CreaturePortrait
                          speciesId={p.speciesId}
                          size={42}
                          className="shrink-0"
                          fusionColorHex={p.fusionColorHex}
                          fusionStyleId={p.fusionStyleId}
                          fusionElement={p.fusionSecondaryElement}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Center Column: 6x5 Circular Portrait Box Grid (with Q / E Page Dots) + 2x5 Pets at Camp */}
                <div className="lg:col-span-4 space-y-3">
                  <div className="bg-slate-950/85 border border-white/15 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white font-mono-num">
                        Box {safeBoxPage + 1}
                      </span>
                      <div className="flex items-center gap-1 text-[11px]">
                        {(['level', 'name', 'element'] as const).map((sKey) => (
                          <button
                            key={sKey}
                            type="button"
                            onClick={() => setBoxSort(sKey)}
                            className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                              boxSort === sKey ? 'bg-cyan-400 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {sKey}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Q / Page Dots / E Row matching Image 2 */}
                    <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-white/10 rounded px-2 py-1">
                      <button
                        type="button"
                        onClick={() => setBoxPage((p) => Math.max(0, p - 1))}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono-num font-bold text-slate-200 cursor-pointer"
                      >
                        Q
                      </button>
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: Math.max(4, totalBoxPages) }).map((_, dotIdx) => {
                          const exists = dotIdx < totalBoxPages;
                          const isCurrent = dotIdx === safeBoxPage;
                          return (
                            <button
                              key={dotIdx}
                              type="button"
                              disabled={!exists}
                              onClick={() => exists && setBoxPage(dotIdx)}
                              aria-label={`Box page ${dotIdx + 1}`}
                              className={`w-2 h-2 rounded-full transition-colors ${
                                isCurrent
                                  ? 'bg-white'
                                  : exists
                                  ? 'bg-slate-500 hover:bg-slate-300 cursor-pointer'
                                  : 'bg-slate-700/60'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setBoxPage((p) => Math.min(totalBoxPages - 1, p + 1))}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono-num font-bold text-slate-200 cursor-pointer"
                      >
                        E
                      </button>
                    </div>

                    {/* 6x5 (30-Slot) Circular Portrait Box Grid */}
                    <div className="grid grid-cols-6 gap-1.5">
                      {Array.from({ length: 30 }).map((_, i) => {
                        const p = pagedBoxPals[i];
                        if (!p) {
                          return (
                            <div
                              key={i}
                              className="aspect-square rounded-full bg-slate-900/65 border border-white/8 flex items-center justify-center"
                            />
                          );
                        }
                        const active = selectedPal?.uid === p.uid;
                        const isKo = p.hp <= 0;
                        const revSec = Math.ceil(p.reviveTimerSec ?? 0);
                        const revLabel =
                          revSec > 0
                            ? `${Math.floor(revSec / 60)}:${String(revSec % 60).padStart(2, '0')}`
                            : 'KO';
                        return (
                          <button
                            key={p.uid}
                            type="button"
                            title={
                              isKo
                                ? `${p.nickname} · Recovering (${revLabel})`
                                : `${p.nickname} Lv.${p.level}`
                            }
                            onClick={() => setSelectedPalUid(active ? null : p.uid)}
                            className={`relative aspect-square rounded-full border flex items-center justify-center cursor-pointer transition-transform ${
                              active
                                ? 'bg-cyan-500/20 border-cyan-400 ring-2 ring-cyan-400/50 scale-105'
                                : isKo
                                ? 'bg-rose-950/50 border-rose-500/50 hover:border-rose-400'
                                : 'bg-slate-900 border-white/15 hover:border-white/40'
                            }`}
                          >
                            <CreaturePortrait
                              speciesId={p.speciesId}
                              size={40}
                              fusionColorHex={p.fusionColorHex}
                              fusionStyleId={p.fusionStyleId}
                              fusionElement={p.fusionSecondaryElement}
                            />
                            <span
                              className={`absolute -bottom-0.5 right-0 px-1 rounded text-[9px] font-mono-num border border-white/15 ${
                                isKo
                                  ? 'bg-rose-950 text-rose-300 font-bold'
                                  : 'bg-slate-950/90 text-white'
                              }`}
                            >
                              {isKo ? revLabel : p.level}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Camp Helpers (2 Rows of 5 = 10 Circular Slots matching Image 2) */}
                  <div className="bg-slate-950/85 border border-white/15 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-emerald-300">
                      Beasts at Camp ({basePals.length}/10)
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: 10 }).map((_, idx) => {
                        const p = basePals[idx];
                        if (!p) {
                          return (
                            <div
                              key={idx}
                              className="aspect-square rounded-full bg-slate-900/60 border border-dashed border-white/10"
                            />
                          );
                        }
                        const active = selectedPal?.uid === p.uid;
                        return (
                          <button
                            key={p.uid}
                            type="button"
                            title={`${p.nickname} · ${p.workStatus || 'Working'}`}
                            onClick={() => setSelectedPalUid(active ? null : p.uid)}
                            className={`relative aspect-square rounded-full border flex items-center justify-center cursor-pointer ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/40'
                                : 'bg-slate-900 border-white/15 hover:border-white/35'
                            }`}
                          >
                            <CreaturePortrait
                              speciesId={p.speciesId}
                              size={42}
                              fusionColorHex={p.fusionColorHex}
                              fusionStyleId={p.fusionStyleId}
                              fusionElement={p.fusionSecondaryElement}
                            />
                            <span className="absolute -bottom-0.5 right-0 px-1 rounded bg-slate-950/90 text-[9px] font-mono-num text-emerald-300 border border-white/10">
                              <Hammer className="w-2.5 h-2.5 inline" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: Universal Pal Inspector (Overview, Stats & IV, Skills, Drops & Breed) */}
                <div className="lg:col-span-5 bg-slate-950/85 border border-white/15 rounded-xl p-4 space-y-3 min-h-[460px] flex flex-col">
                  {selectedPal ? (
                    (() => {
                      const sp = PAL_SPECIES[selectedPal.speciesId];
                      const dexCode = sp.dexCode ?? String(sp.dexNumber ?? 1).padStart(3, '0');
                      const isNocturnalPal = Boolean(
                        sp.nocturnal || sp.element === 'Dark' || sp.secondaryElement === 'Dark'
                      );
                      const activeWorkKeys = SUIT_META.filter(({ key }) => (sp.workSuitability[key] ?? 0) > 0);
                      const statProf = sp.statProfile ?? {
                        hp: sp.baseHp,
                        attack: Math.round(sp.baseAtk * 4),
                        meleeAttack: Math.round(sp.baseAtk * 4),
                        defense: Math.round(sp.baseAtk * 4),
                        support: 100,
                        workSpeed: 100,
                        stamina: 100,
                        foodIndex: 1,
                      };
                      const kin = sp.kinematics ?? {
                        slowWalkSpeed: 23,
                        walkSpeed: 40,
                        runSpeed: Math.round(sp.speed * 58),
                        rideSprintSpeed: Math.round(sp.speed * 80),
                        maxAcceleration: 1000,
                        groundBrakingDeceleration: 500,
                      };
                      const liveBreedA = BREEDING_POWER_CHART.find((b) => b.id === breedParentA) ?? BREEDING_POWER_CHART[0];
                      const liveBreedB = BREEDING_POWER_CHART.find((b) => b.id === breedParentB) ?? BREEDING_POWER_CHART[0];
                      const breedPreview = computeBreedingChild(liveBreedA.power, liveBreedB.power);
                      const starBoostBonus = selectedPal.stars >= 4 || calcAwakened ? 4 : selectedPal.stars;

                      return (
                        <div className="flex flex-col gap-3 flex-1">
                          {/* Paldex Header Matching Reference Screenshot */}
                          <div className="flex items-start gap-3">
                            <div className="relative shrink-0 rounded-xl bg-slate-900 border border-white/15 p-1.5">
                              <span className="absolute top-1 left-1.5 text-[10px] font-mono-num font-bold text-slate-300">
                                {dexCode}
                              </span>
                              <CreaturePortrait
                                speciesId={selectedPal.speciesId}
                                size={68}
                                fusionColorHex={selectedPal.fusionColorHex}
                                fusionStyleId={selectedPal.fusionStyleId}
                                fusionElement={selectedPal.fusionSecondaryElement}
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="font-display text-lg font-bold text-white flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{selectedPal.nickname}</span>
                                  {isNocturnalPal && (
                                    <span className="text-amber-300 text-xs shrink-0" title="Nocturnal 24h Worker">
                                      ☾
                                    </span>
                                  )}
                                  <span className="text-amber-400 text-xs shrink-0">{'★'.repeat(selectedPal.stars)}</span>
                                </div>
                                <span className="font-mono-num text-[11px] text-slate-300 shrink-0">
                                  Lv.{selectedPal.level}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-white/15 text-[11px] font-semibold"
                                  style={{ color: ELEMENT_COLORS[sp.element] }}
                                >
                                  ◎ {sp.element}
                                </span>
                                {(selectedPal.fusionSecondaryElement || sp.secondaryElement) && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-white/15 text-[11px] font-semibold"
                                    style={{
                                      color:
                                        ELEMENT_COLORS[
                                          selectedPal.fusionSecondaryElement || sp.secondaryElement!
                                        ],
                                    }}
                                  >
                                    ◎ {selectedPal.fusionSecondaryElement || sp.secondaryElement}
                                  </span>
                                )}
                                {(selectedPal.fusionStyleId || selectedPal.fusionColorHex) && (() => {
                                  const fs = resolveFusionStyle(
                                    selectedPal.fusionStyleId,
                                    selectedPal.fusionColorHex,
                                    selectedPal.speciesId
                                  );
                                  if (!fs) return null;
                                  return (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border text-[10px] font-bold"
                                      style={{
                                        borderColor: selectedPal.fusionColorHex || fs.primaryHex,
                                        color: fs.accentHex || selectedPal.fusionColorHex || fs.primaryHex,
                                      }}
                                    >
                                      ✦ {selectedPal.fusionTitle || fs.title}
                                    </span>
                                  );
                                })()}
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900 border border-white/15 text-[11px] font-semibold text-slate-200">
                                  {sp.rarity}
                                </span>
                                <span className="text-[11px] font-mono-num text-sky-300 font-semibold">
                                  {selectedPal.hp}/{selectedPal.maxHp} HP · {selectedPal.attack} ATK
                                </span>
                              </div>
                              <div className="text-[11px] font-mono-num text-slate-400">
                                Slot: <span className="text-slate-200 uppercase">{selectedPal.slot}</span> · Food{' '}
                                <span className="text-slate-200">{Math.round(selectedPal.hunger ?? 100)}%</span> · Def{' '}
                                <span className="text-slate-200">{selectedPal.defense ?? statProf.defense}</span>
                              </div>
                              {selectedPal.hp <= 0 && (
                                <div className="text-[11px] font-mono-num text-rose-300 font-semibold">
                                  Knocked Out — Use Food to revive back to full life!
                                </div>
                              )}
                            </div>
                          </div>

                          {(selectedPal.hp <= 0 || selectedPal.hp < selectedPal.maxHp || (selectedPal.hunger ?? 100) < 90) &&
                            onRevivePal && (
                              <button
                                type="button"
                                disabled={totalFood <= 0 || (selectedPal.healTimerSec ?? 0) > 0}
                                onClick={() => onRevivePal(selectedPal.uid)}
                                className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                              >
                                {(selectedPal.healTimerSec ?? 0) > 0
                                  ? `Healing ${selectedPal.nickname}... (${Math.ceil(selectedPal.healTimerSec!)}s)`
                                  : totalFood <= 0
                                  ? 'Need Food (Berries / Apples / Mutton / Skewers)'
                                  : selectedPal.hp <= 0
                                  ? `Revive ${selectedPal.nickname} (1 Food · 12s)`
                                  : `Heal & Feed ${selectedPal.nickname} (1 Food · 8s)`}
                              </button>
                            )}

                          {/* Inspector Sub-Tabs */}
                          <div className="grid grid-cols-4 gap-1 bg-slate-900/90 p-1 rounded-lg border border-white/10">
                            {(
                              [
                                ['overview', 'Overview'],
                                ['stats', 'Stats & IV'],
                                ['skills', 'Skills'],
                                ['drops', 'Drops & Breed'],
                              ] as const
                            ).map(([id, label]) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setInspectorTab(id)}
                                className={`px-2 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  inspectorTab === id
                                    ? 'bg-cyan-400 text-slate-950'
                                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          {/* SUB-TAB 1: OVERVIEW */}
                          {inspectorTab === 'overview' && (
                            <div className="space-y-3">
                              <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/65 border border-white/10 rounded-lg p-2.5">
                                {sp.description}
                              </p>

                              {/* Partner Skill Card */}
                              <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-white">
                                    {sp.partnerSkill ? sp.partnerSkill.name : sp.skillName}
                                  </span>
                                  {sp.partnerSkill?.activationKey ? (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/35 text-[10px] font-mono-num font-semibold text-sky-300 whitespace-nowrap shrink-0">
                                      {sp.partnerSkill.activationKey}
                                    </span>
                                  ) : sp.isMultiPower ? (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-bold whitespace-nowrap shrink-0">
                                      Multi-Power
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[11px] text-slate-300 leading-snug">
                                  {sp.partnerSkill ? sp.partnerSkill.description : sp.workRole}
                                </div>
                                {sp.partnerSkill?.ranchNote && (
                                  <div className="text-[11px] text-amber-200 pt-0.5">
                                    {sp.partnerSkill.ranchNote}
                                  </div>
                                )}
                                {sp.mountable && (
                                  <div className="text-[11px] text-cyan-300">
                                    {sp.mountable === 'flying'
                                      ? 'Flying Mount (Craft Saddle + Press [F])'
                                      : sp.mountable === 'aquatic'
                                      ? 'Ocean Swimmer Mount (Craft Saddle + Press [F])'
                                      : 'Land Mount (Craft Land Saddle + Press [F])'}
                                  </div>
                                )}
                              </div>

                              {/* 10-Pip Work Suitability Bars Matching Reference Screenshot */}
                              <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-1.5">
                                <div className="text-[11px] font-semibold text-slate-400">Work Suitability</div>
                                {activeWorkKeys.length > 0 ? (
                                  <div className="space-y-1.5">
                                    {activeWorkKeys.map(({ key, label, Icon, color }) => {
                                      const baseLvl = sp.workSuitability[key] ?? 0;
                                      const maxInfo = sp.workMaxSuitability?.[key];
                                      const maxLvl = maxInfo?.maxLevel ?? baseLvl;
                                      const displayName =
                                        key === 'handiwork'
                                          ? 'Handiwork'
                                          : key === 'transport'
                                          ? 'Transporting'
                                          : key === 'farming'
                                          ? 'Farming'
                                          : label;
                                      return (
                                        <div key={key} className="flex items-center justify-between gap-2 text-[11px]">
                                          <div className="flex items-center gap-1.5 min-w-[92px] text-slate-200 font-medium">
                                            <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
                                            <span>{displayName}</span>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            {Array.from({ length: 10 }).map((_, pipIdx) => {
                                              const isBase = pipIdx < baseLvl;
                                              const isMaxCap = !isBase && pipIdx < maxLvl;
                                              return (
                                                <span
                                                  key={pipIdx}
                                                  className={`w-2 h-2 rounded-full ${
                                                    isBase
                                                      ? 'bg-sky-400'
                                                      : isMaxCap
                                                      ? 'bg-amber-400'
                                                      : 'bg-slate-800'
                                                  }`}
                                                />
                                              );
                                            })}
                                          </div>
                                          <div className="flex items-center gap-2 font-mono-num shrink-0">
                                            <span className="text-emerald-400 font-bold">Lv.{maxLvl}</span>
                                            {maxInfo && (
                                              <span className="text-slate-300 text-[10px] w-[52px] text-right">
                                                {maxInfo.workLabel}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  renderSuitabilityIcons(selectedPal)
                                )}
                              </div>

                              {/* Passive Traits */}
                              <div className="border-t border-white/10 pt-2 space-y-1.5">
                                <div className="text-[11px] font-semibold text-slate-400">Passive Traits</div>
                                {selectedPal.passives && selectedPal.passives.length > 0 ? (
                                  <div className="space-y-1">
                                    {selectedPal.passives.map((tr) => (
                                      <div key={tr.name} className="text-xs flex items-center justify-between gap-2">
                                        <span
                                          className={`font-semibold ${
                                            tr.tier === 'gold'
                                              ? 'text-amber-300'
                                              : tr.tier === 'positive'
                                              ? 'text-emerald-300'
                                              : 'text-rose-300'
                                          }`}
                                        >
                                          {tr.name}
                                        </span>
                                        <span className="text-[11px] text-slate-400 truncate">{tr.desc}</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500">No passive traits</div>
                                )}
                              </div>

                              {/* Assign Role + Star Boost */}
                              <div className="border-t border-white/10 pt-2.5 space-y-2">
                                <div className="text-[11px] font-semibold text-slate-400">Assign Role</div>
                                <div className="grid grid-cols-3 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onAssignPalSlot(selectedPal.uid, 'party')}
                                    className={`py-1.5 rounded text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                                      selectedPal.slot === 'party'
                                        ? 'bg-sky-400 text-slate-950 font-semibold'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                    }`}
                                  >
                                    Party
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onAssignPalSlot(selectedPal.uid, 'base')}
                                    className={`py-1.5 rounded text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                                      selectedPal.slot === 'base'
                                        ? 'bg-emerald-400 text-slate-950 font-semibold'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                    }`}
                                  >
                                    Camp Help
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onAssignPalSlot(selectedPal.uid, 'box')}
                                    className={`py-1.5 rounded text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                                      selectedPal.slot === 'box'
                                        ? 'bg-slate-600 text-white font-semibold'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                    }`}
                                  >
                                    Beast Box
                                  </button>
                                </div>

                                {selectedPal.stars < 4 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCondenseTarget(selectedPal.uid);
                                      setPendingCondenseFodder(null);
                                    }}
                                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Star className="w-3.5 h-3.5" /> Star Boost ({selectedPal.stars}★ → {selectedPal.stars + 1}★)
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* SUB-TAB 2: STATS & IV */}
                          {inspectorTab === 'stats' && (
                            <div className="space-y-3">
                              {(() => {
                                const avgIv = Math.round(
                                  ((selectedPal.ivHp ?? 50) +
                                    (selectedPal.ivAtk ?? 50) +
                                    (selectedPal.ivDef ?? 50)) /
                                    3
                                );
                                const prog = getPalLevelProgression(
                                  sp,
                                  selectedPal.level,
                                  avgIv,
                                  selectedPal.stars,
                                  selectedPal.statueLevel ?? 0,
                                  selectedPal.trustLevel ?? 0,
                                  selectedPal.passives
                                );
                                const lv80Stats = getPalLevelProgression(
                                  sp,
                                  80,
                                  avgIv,
                                  4,
                                  20,
                                  10,
                                  selectedPal.passives
                                ).current;
                                const xpReq = getPalXpRequired(selectedPal.level);
                                const xpPct =
                                  selectedPal.level >= 80
                                    ? 100
                                    : Math.min(100, Math.round(((selectedPal.xp || 0) / Math.max(1, xpReq)) * 100));
                                const atkMult = getPalAttackMultiplier(selectedPal.passives);
                                const nextLvNum = Math.min(80, selectedPal.level + 1);

                                return (
                                  <>
                                    <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-2">
                                      <div className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className="font-semibold text-slate-300">
                                          Level Progression (Lv.0 Base → Lv.1 → Lv.80)
                                        </span>
                                        <span className="font-mono-num text-cyan-300 font-bold">
                                          {selectedPal.level >= 80
                                            ? 'MAX Lv.80'
                                            : `XP ${selectedPal.xp || 0} / ${xpReq}`}
                                        </span>
                                      </div>
                                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-cyan-400 transition-all"
                                          style={{ width: `${xpPct}%` }}
                                        />
                                      </div>
                                      <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono-num">
                                        <div className="bg-slate-950/75 border border-white/8 rounded px-2 py-1">
                                          <div className="text-slate-400">Lv.0 Base</div>
                                          <div className="text-white font-bold">HP {prog.lv0.hp.toLocaleString()}</div>
                                          <div className="text-rose-300">ATK {prog.lv0.attack.toLocaleString()}</div>
                                          <div className="text-sky-300">DEF {prog.lv0.defense.toLocaleString()}</div>
                                        </div>
                                        <div className="bg-slate-950/75 border border-white/8 rounded px-2 py-1">
                                          <div className="text-slate-400">Lv.1 Start</div>
                                          <div className="text-white font-bold">HP {prog.lv1.hp.toLocaleString()}</div>
                                          <div className="text-rose-300">ATK {prog.lv1.attack.toLocaleString()}</div>
                                          <div className="text-sky-300">DEF {prog.lv1.defense.toLocaleString()}</div>
                                        </div>
                                        <div className="bg-cyan-500/12 border border-cyan-400/35 rounded px-2 py-1">
                                          <div className="text-cyan-300 font-semibold">
                                            Lv.{selectedPal.level} → {nextLvNum}
                                          </div>
                                          <div className="text-white font-bold">
                                            {prog.current.hp.toLocaleString()} (+{prog.deltaPerLevel.hp})
                                          </div>
                                          <div className="text-rose-300">
                                            {prog.current.attack.toLocaleString()} (+{prog.deltaPerLevel.attack})
                                          </div>
                                          <div className="text-sky-300">
                                            {prog.current.defense.toLocaleString()} (+{prog.deltaPerLevel.defense})
                                          </div>
                                        </div>
                                        <div className="bg-slate-950/75 border border-amber-400/25 rounded px-2 py-1">
                                          <div className="text-amber-300 font-semibold">Lv.80 Cap</div>
                                          <div className="text-white font-bold">{lv80Stats.hp.toLocaleString()}</div>
                                          <div className="text-rose-300">ATK {lv80Stats.attack.toLocaleString()}</div>
                                          <div className="text-sky-300">DEF {lv80Stats.defense.toLocaleString()}</div>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-white/10">
                                        <button
                                          type="button"
                                          onClick={() => setStatsSubTab('base')}
                                          className={`px-3 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                            statsSubTab === 'base'
                                              ? 'bg-cyan-400 text-slate-950'
                                              : 'text-slate-300 hover:text-white'
                                          }`}
                                        >
                                          Base stats
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setStatsSubTab('iv')}
                                          className={`px-3 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                            statsSubTab === 'iv'
                                              ? 'bg-cyan-400 text-slate-950'
                                              : 'text-slate-300 hover:text-white'
                                          }`}
                                        >
                                          Talent (IV)
                                        </button>
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px] font-mono-num">
                                        {atkMult !== 1 && (
                                          <span
                                            className={`font-semibold ${
                                              atkMult < 1 ? 'text-rose-300' : 'text-emerald-300'
                                            }`}
                                          >
                                            ATK {atkMult < 1 ? '' : '+'}
                                            {Math.round((atkMult - 1) * 100)}%
                                          </span>
                                        )}
                                        {selectedPal.stars >= 4 && (
                                          <span className="font-bold text-emerald-400">4★ · +20%</span>
                                        )}
                                      </div>
                                    </div>

                                    {statsSubTab === 'base' ? (
                                      <div className="space-y-1.5 bg-slate-900/75 border border-white/10 rounded-lg p-3">
                                        {(
                                          [
                                            ['HP', statProf.hp, 200, 'bg-rose-400'],
                                            ['Attack', statProf.attack, 200, 'bg-rose-400'],
                                            ['Melee Attack', statProf.meleeAttack, 200, 'bg-rose-400'],
                                            ['Defense', statProf.defense, 200, 'bg-sky-400'],
                                            ['Support', statProf.support, 150, 'bg-sky-400'],
                                            ['Work Speed', statProf.workSpeed, 150, 'bg-sky-400'],
                                            ['Stamina', statProf.stamina, 200, 'bg-sky-400'],
                                          ] as const
                                        ).map(([label, val, cap, barCls]) => (
                                          <div key={label} className="grid grid-cols-12 items-center gap-2 text-xs">
                                            <span className="col-span-5 text-slate-300 truncate">{label}</span>
                                            <div className="col-span-5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                              <div
                                                className={`h-full ${barCls}`}
                                                style={{ width: `${Math.min(100, Math.round((val / cap) * 100))}%` }}
                                              />
                                            </div>
                                            <span className="col-span-2 text-right font-mono-num font-bold text-white">
                                              {val}
                                            </span>
                                          </div>
                                        ))}

                                        {/* Food 10-pip meter */}
                                        <div className="grid grid-cols-12 items-center gap-2 text-xs py-0.5">
                                          <span className="col-span-5 text-slate-300">Food</span>
                                          <div className="col-span-5 flex items-center gap-1">
                                            {Array.from({ length: 10 }).map((_, idx) => (
                                              <span
                                                key={idx}
                                                className={`w-2 h-2 rounded-full ${
                                                  idx < statProf.foodIndex ? 'bg-amber-400' : 'bg-slate-800'
                                                }`}
                                              />
                                            ))}
                                          </div>
                                          <span className="col-span-2 text-right font-mono-num font-bold text-white">
                                            {statProf.foodIndex}
                                          </span>
                                        </div>

                                        <div className="border-t border-white/10 my-1.5 pt-1.5 space-y-1.5">
                                          {(
                                            [
                                              ['Slow Walk Speed', kin.slowWalkSpeed, 100],
                                              ['Walk Speed', kin.walkSpeed, 150],
                                              ['Run Speed', kin.runSpeed, 1200],
                                              ['Ride Sprint Speed', kin.rideSprintSpeed, 1400],
                                              ['Max Acceleration', kin.maxAcceleration, 4000],
                                              ['Ground Braking Deceleration', kin.groundBrakingDeceleration, 2500],
                                            ] as const
                                          ).map(([label, val, cap]) => (
                                            <div key={label} className="grid grid-cols-12 items-center gap-2 text-xs">
                                              <span className="col-span-5 text-slate-300 truncate">{label}</span>
                                              <div className="col-span-5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                                <div
                                                  className="h-full bg-sky-400"
                                                  style={{
                                                    width: `${Math.min(100, Math.max(4, Math.round((val / cap) * 100)))}%`,
                                                  }}
                                                />
                                              </div>
                                              <span className="col-span-2 text-right font-mono-num font-bold text-white">
                                                {val.toLocaleString()}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-2.5">
                                        {/* Interactive Calculator Controls Matching Reference Screenshot */}
                                        <div className="flex flex-wrap items-center gap-2 bg-slate-900/75 border border-white/10 rounded-lg p-2.5 text-xs">
                                          <label className="flex items-center gap-1 text-slate-400">
                                            <span>Lv.</span>
                                            <input
                                              type="number"
                                              min={0}
                                              max={80}
                                              value={calcLevel}
                                              onChange={(e) => {
                                                const parsed = Number(e.target.value);
                                                setCalcLevel(
                                                  Number.isFinite(parsed)
                                                    ? Math.max(0, Math.min(80, Math.round(parsed)))
                                                    : 0
                                                );
                                              }}
                                              className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                                            />
                                          </label>
                                          <label className="flex items-center gap-1 text-slate-400">
                                            <span>Trust</span>
                                            <input
                                              type="number"
                                              min={0}
                                              max={10}
                                              value={calcTrust}
                                              onChange={(e) =>
                                                setCalcTrust(Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                                              }
                                              className="w-11 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                                            />
                                          </label>
                                          <label className="flex items-center gap-1 text-slate-400">
                                            <span>Statue</span>
                                            <input
                                              type="number"
                                              min={0}
                                              max={20}
                                              value={calcStatue}
                                              onChange={(e) =>
                                                setCalcStatue(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                                              }
                                              className="w-11 px-1.5 py-1 rounded bg-slate-950 border border-white/15 text-white font-mono-num text-center"
                                            />
                                          </label>
                                          <button
                                            type="button"
                                            onClick={() => setCalcAwakened((a) => !a)}
                                            className={`px-2.5 py-1 rounded font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                              calcAwakened
                                                ? 'bg-blue-500 text-white'
                                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                            }`}
                                          >
                                            Awakening {calcAwakened ? '4★ +20%' : 'Off'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setCalcLevel(0);
                                              setCalcTrust(0);
                                              setCalcStatue(0);
                                              setCalcAwakened(false);
                                            }}
                                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                          >
                                            Lv.0 Base
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setCalcLevel(80);
                                              setCalcTrust(10);
                                              setCalcStatue(20);
                                              setCalcAwakened(true);
                                            }}
                                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                          >
                                            Lv.80 Max
                                          </button>
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] font-mono-num px-1">
                                          <span className="text-emerald-400 font-semibold">
                                            {calcAwakened
                                              ? '4★ · +20%'
                                              : `${selectedPal.stars}★ · +${(selectedPal.stars - 1) * 6}%`}
                                          </span>
                                          <span className="text-slate-300">
                                            Your IVs: HP <strong className="text-rose-300">{selectedPal.ivHp ?? 50}</strong> ·
                                            ATK <strong className="text-amber-300">{selectedPal.ivAtk ?? 50}</strong> · DEF{' '}
                                            <strong className="text-sky-300">{selectedPal.ivDef ?? 50}</strong>
                                          </span>
                                        </div>

                                        <div className="border border-white/10 rounded-lg overflow-hidden bg-slate-900/75">
                                          <div className="grid grid-cols-4 px-3 py-1.5 bg-slate-950 border-b border-white/10 text-[11px] font-semibold text-slate-400">
                                            <span>Talent (IV)</span>
                                            <span className="text-right">Attack</span>
                                            <span className="text-right">Defense</span>
                                            <span className="text-right">HP</span>
                                          </div>
                                          <div className="max-h-48 overflow-y-auto divide-y divide-white/5 font-mono-num text-xs">
                                            {Array.from({ length: 101 }).map((_, iv) => {
                                              const row = calculatePalStats(
                                                sp,
                                                calcLevel,
                                                iv,
                                                starBoostBonus,
                                                calcStatue,
                                                calcTrust
                                              );
                                              const effAtk = Math.max(1, Math.round(row.attack * atkMult));
                                              const matchesMyIv =
                                                iv === (selectedPal.ivHp ?? 50) ||
                                                iv === (selectedPal.ivAtk ?? 50) ||
                                                iv === (selectedPal.ivDef ?? 50);
                                              return (
                                                <div
                                                  key={iv}
                                                  className={`grid grid-cols-4 px-3 py-1 ${
                                                    matchesMyIv
                                                      ? 'bg-cyan-500/15 text-cyan-200 font-bold'
                                                      : 'text-slate-200'
                                                  }`}
                                                >
                                                  <span>{iv}</span>
                                                  <span className="text-right">{effAtk.toLocaleString()}</span>
                                                  <span className="text-right">{row.defense.toLocaleString()}</span>
                                                  <span className="text-right">{row.hp.toLocaleString()}</span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          )}

                          {/* SUB-TAB 3: ACTIVE SKILLS */}
                          {inspectorTab === 'skills' && (
                            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                              {selectedPal.fusionUniqueSkills && selectedPal.fusionUniqueSkills.length > 0 && (
                                <div className="space-y-1.5 pb-1 border-b border-white/10">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                    ✦ Forged Fusion Powers ({selectedPal.fusionTitle || 'Unique'})
                                  </div>
                                  {selectedPal.fusionUniqueSkills.map((fsk) => (
                                    <div
                                      key={fsk.id}
                                      className="rounded-lg border p-2.5 space-y-1 bg-slate-900/95"
                                      style={{ borderColor: fsk.colorHex || '#facc15' }}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: fsk.colorHex }}
                                          />
                                          <span className="text-xs font-bold text-white truncate">{fsk.name}</span>
                                          <span
                                            className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/15 text-[10px] font-semibold shrink-0"
                                            style={{ color: ELEMENT_COLORS[fsk.element] }}
                                          >
                                            {fsk.element}
                                          </span>
                                        </div>
                                        <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 whitespace-nowrap shrink-0">
                                          Fused · Ready
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-300">
                                        <span>
                                          Power: <strong className="text-amber-300">{fsk.power}</strong>
                                        </span>
                                        <span>
                                          CT: <strong className="text-sky-300">{fsk.ct}s</strong>
                                        </span>
                                        <span>
                                          Range:{' '}
                                          <strong className="text-white">
                                            {fsk.rangeMin}-{fsk.rangeMax}
                                          </strong>
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-300/90 leading-snug">{fsk.summary}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {sp.activeSkills && sp.activeSkills.length > 0 ? (
                                sp.activeSkills.map((sk) => {
                                  const unlocked = selectedPal.level >= sk.level;
                                  return (
                                    <div
                                      key={sk.name}
                                      className={`rounded-lg border p-2.5 space-y-1 ${
                                        unlocked
                                          ? 'bg-slate-900/85 border-white/15'
                                          : 'bg-slate-950/60 border-white/10 opacity-75'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span className="text-xs font-bold text-white truncate">{sk.name}</span>
                                          <span
                                            className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/15 text-[10px] font-semibold shrink-0"
                                            style={{ color: ELEMENT_COLORS[sk.element] }}
                                          >
                                            {sk.element}
                                          </span>
                                        </div>
                                        <span
                                          className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                                            unlocked
                                              ? 'bg-emerald-500/20 text-emerald-300'
                                              : 'bg-slate-800 text-slate-400'
                                          }`}
                                        >
                                          Lv.{sk.level} {unlocked ? '· Ready' : '· Locked'}
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-300">
                                        <span>
                                          Power: <strong className="text-amber-300">{sk.power}</strong>
                                        </span>
                                        <span>
                                          CT: <strong className="text-sky-300">{sk.ct}s</strong>
                                        </span>
                                        <span>
                                          Range:{' '}
                                          <strong className="text-white">
                                            {sk.rangeMin}-{sk.rangeMax}
                                          </strong>
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-400 leading-snug">{sk.summary}</p>
                                    </div>
                                  );
                                })
                              ) : (
                                <div className="rounded-lg border border-white/10 bg-slate-900/75 p-3 space-y-1">
                                  <div className="text-xs font-bold text-white">{sp.skillName}</div>
                                  <div className="text-[11px] text-slate-400">{sp.description}</div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* SUB-TAB 4: DROPS & BREEDING */}
                          {inspectorTab === 'drops' && (
                            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                              {/* Drop Items */}
                              <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-white">Drop Items</span>
                                  <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded border border-white/10">
                                    <button
                                      type="button"
                                      onClick={() => setDropsMode('normal')}
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                        dropsMode === 'normal' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                                      }`}
                                    >
                                      Normal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDropsMode('boss')}
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                        dropsMode === 'boss' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                                      }`}
                                    >
                                      Boss
                                    </button>
                                  </div>
                                </div>
                                {(() => {
                                  const dropList =
                                    dropsMode === 'boss'
                                      ? sp.bossDrops ?? sp.normalDrops
                                      : sp.normalDrops;
                                  if (!dropList || dropList.length === 0) {
                                    return (
                                      <div className="text-[11px] text-slate-400">
                                        Drops Aether Shards and standard resources when defeated.
                                      </div>
                                    );
                                  }
                                  return (
                                    <div className="divide-y divide-white/10 border border-white/10 rounded-md bg-slate-950/70">
                                      {dropList.map((d) => (
                                        <div
                                          key={d.itemKey}
                                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <ItemIcon kind={`mat:${d.itemKey}`} size={20} className="shrink-0" />
                                            <span className="text-slate-100 font-medium truncate">{d.label}</span>
                                          </div>
                                          <span className="font-mono-num text-slate-300 shrink-0">
                                            {d.min === d.max ? d.min : `${d.min}-${d.max}`} - {d.chancePct}%
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  );
                                })()}
                              </div>

                              {/* Breeding Combos + Interactive Calculator */}
                              <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-white">Breeding Combos</span>
                                  {sp.breedingPower && (
                                    <span className="text-[11px] font-mono-num text-slate-300">
                                      Power <strong className="text-white">{sp.breedingPower}</strong> · Tie{' '}
                                      <strong className="text-white">{sp.tiePriority}</strong>
                                    </span>
                                  )}
                                </div>

                                {sp.breedingCombos && sp.breedingCombos.length > 0 && (
                                  <div className="space-y-1">
                                    {sp.breedingCombos.map((c, idx) => (
                                      <div
                                        key={idx}
                                        className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/75 border border-white/10 text-[11px]"
                                      >
                                        <span className="text-slate-200 truncate">
                                          {c.parentA} + {c.parentB}
                                        </span>
                                        <span className="text-cyan-300 font-semibold whitespace-nowrap shrink-0">
                                          → {c.offspring}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Interactive Parent A + Parent B Calculator */}
                                <div className="border-t border-white/10 pt-2 space-y-1.5">
                                  <div className="text-[11px] font-semibold text-slate-400">
                                    Live Breeding Calculator
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                                    <select
                                      value={breedParentA}
                                      onChange={(e) => setBreedParentA(e.target.value)}
                                      className="px-2 py-1 rounded bg-slate-950 border border-white/15 text-slate-100"
                                    >
                                      {BREEDING_POWER_CHART.map((entry) => (
                                        <option key={entry.id} value={entry.id}>
                                          {entry.name} ({entry.power})
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={breedParentB}
                                      onChange={(e) => setBreedParentB(e.target.value)}
                                      className="px-2 py-1 rounded bg-slate-950 border border-white/15 text-slate-100"
                                    >
                                      {BREEDING_POWER_CHART.map((entry) => (
                                        <option key={entry.id} value={entry.id}>
                                          {entry.name} ({entry.power})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-sky-500/15 border border-sky-400/35 text-xs">
                                    <span className="font-mono-num text-slate-300">
                                      Child Power: <strong className="text-white">{breedPreview.childPower}</strong>
                                    </span>
                                    <span className="font-bold text-cyan-300">→ {breedPreview.offspringName}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex flex-col items-center justify-center py-10 my-auto">
                      <div className="relative w-36 h-36 flex items-center justify-center">
                        <div className="absolute inset-0 rotate-45 border border-white/25 bg-slate-900/75" />
                        <div className="absolute inset-2.5 rotate-45 border border-white/15" />
                        <div className="relative z-10 w-full px-3 py-1 border-y border-white/20 bg-slate-950/90 text-center text-xs font-mono-num text-slate-300">
                          NoData
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-6 text-center">
                        Click any beast portrait to inspect stats, IVs, skills, drops, or move slots.
                      </p>
                    </div>
                  )}

                  {targetPalObj && (
                    <div className="bg-amber-500/10 border border-amber-400/40 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-amber-200">
                          Fuse {targetPalObj.nickname} (Same Species or Lv.{targetPalObj.level})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCondenseTarget(null);
                            setPendingCondenseFodder(null);
                          }}
                          className="text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                      {fodderCandidates.length === 0 ? (
                        <div className="text-[11px] text-slate-400">
                          Catch another {PAL_SPECIES[targetPalObj.speciesId].name} or any Lv.{targetPalObj.level} Pal to fuse!
                        </div>
                      ) : pendingCondenseFodder ? (
                        (() => {
                          const fodder = fodderCandidates.find((f) => f.uid === pendingCondenseFodder);
                          if (!fodder) return null;
                          return (
                            <div className="space-y-2 bg-slate-950/85 border border-amber-400/40 rounded-lg p-2.5">
                              <div className="text-xs text-amber-100 leading-snug">
                                Fuse <strong>{targetPalObj.nickname}</strong> (Lv.{targetPalObj.level}) +{' '}
                                <strong>{fodder.nickname}</strong> (Lv.{fodder.level}) into a stronger Pal ({targetPalObj.stars}★ → {targetPalObj.stars + 1}★) with a unique blended color &amp; name?
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onCondensePal(targetPalObj.uid, fodder.uid);
                                    setPendingCondenseFodder(null);
                                    setCondenseTarget(null);
                                    onClose();
                                  }}
                                  className="flex-1 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                                >
                                  Fuse &amp; Watch 3D Animation
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingCondenseFodder(null)}
                                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {fodderCandidates.map((f) => (
                            <button
                              key={f.uid}
                              type="button"
                              onClick={() => setPendingCondenseFodder(f.uid)}
                              className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold cursor-pointer"
                            >
                              Fuse {f.nickname} (Lv.{f.level})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2B: EGG INCUBATOR MACHINE (5-Minute Countdown Hatching) */}
          {tab === 'incubator' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/80 border border-white/10 rounded-xl p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-white">Egg Incubator Machine (5:00 Hatch Timer)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Put an egg inside the glass dome. Wait 5 minutes (or place a Campfire nearby for +50% speed), then hatch your new creature!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(['common', 'wind', 'rocky', 'flame'] as EggKind[]).map((kind) => {
                    const spec = EGG_SPECS[kind];
                    const cnt = hud.inventory[spec.invKey] || 0;
                    return (
                      <div
                        key={kind}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs"
                      >
                        <ItemIcon kind={`mat:${spec.invKey}`} size={18} />
                        <span className="text-slate-300">{spec.name}</span>
                        <span className="font-mono-num font-bold text-white">x{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {incubators.length === 0 ? (
                <div className="bg-slate-950/80 border border-amber-400/30 rounded-xl p-6 text-center space-y-3">
                  <div className="flex justify-center">
                    <ItemIcon kind="build:egg_incubator" size={64} />
                  </div>
                  <div className="text-sm font-semibold text-white">No Egg Incubator Placed Yet</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Build an Egg Incubator in your camp using Wood, Stone, and Crystal Shards, then press [F] next to it to put an egg inside.
                  </p>
                  {onStartBuildPiece && (
                    <button
                      type="button"
                      onClick={() => onStartBuildPiece('egg_incubator')}
                      className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Build Egg Incubator [B]
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {incubators.map((st, idx) => {
                    const inc = hud.incubatingEggs[st.id];
                    const isFocused = initialIncubatorId === st.id;
                    const rem = inc ? Math.ceil(inc.remainingSec) : 0;
                    const hrs = Math.floor(rem / 3600);
                    const mins = Math.floor((rem % 3600) / 60);
                    const secs = rem % 60;
                    const timerText = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    const pct = inc ? Math.max(0, Math.min(100, ((inc.totalSec - inc.remainingSec) / Math.max(1, inc.totalSec)) * 100)) : 0;
                    const ready = Boolean(inc && inc.remainingSec <= 0.05);

                    return (
                      <div
                        key={st.id}
                        className={`bg-slate-950/90 border rounded-xl p-4 space-y-3.5 ${
                          isFocused ? 'border-amber-400 ring-1 ring-amber-400/40' : 'border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ItemIcon kind="build:egg_incubator" size={28} />
                            <div>
                              <div className="text-sm font-bold text-white">Egg Incubator #{idx + 1}</div>
                              <div className="text-[11px] text-slate-400">
                                {inc ? (ready ? 'Ready to Hatch!' : 'Incubating Inside Dome') : 'Empty Glass Dome'}
                              </div>
                            </div>
                          </div>
                          {inc && (
                            <span
                              className={`text-lg font-mono-num font-bold ${
                                ready ? 'text-emerald-300' : 'text-white'
                              }`}
                            >
                              {ready ? '00:00:00' : timerText}
                            </span>
                          )}
                        </div>

                        {inc ? (
                          <div className="space-y-3">
                            <div className="flex items-center gap-3 bg-slate-900/90 border border-white/10 rounded-xl p-3">
                              <div className="w-12 h-12 rounded-full border-2 border-amber-400/75 bg-slate-950 flex items-center justify-center shrink-0">
                                <ItemIcon kind={`mat:${EGG_SPECS[inc.eggKind].invKey}`} size={32} />
                              </div>
                              <div className="flex-1 min-w-0 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-white">
                                    {EGG_SPECS[inc.eggKind].name}
                                  </span>
                                  <span className="text-[11px] font-mono-num text-emerald-300 font-semibold">
                                    Speed +{Math.round((inc.speedMult - 1) * 100)}%
                                  </span>
                                </div>
                                <div className="w-full h-2.5 bg-slate-800 rounded-sm overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <div className="text-[11px] text-emerald-300 font-medium">
                                  {inc.comfortLabel} · Incubation Speed: {inc.speedMult.toFixed(1)}x
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {ready ? (
                                <button
                                  type="button"
                                  onClick={() => onHatchIncubatorEgg?.(st.id)}
                                  className="flex-1 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                                >
                                  Hatch Creature Out Now!
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onRemoveIncubatedEgg?.(st.id)}
                                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-white/10 cursor-pointer"
                                >
                                  Take Egg Back
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-xs text-slate-300 font-medium">Put an Egg Inside (5:00 Timer):</div>
                            <div className="grid grid-cols-2 gap-2">
                              {(['common', 'wind', 'rocky', 'flame'] as EggKind[]).map((kind) => {
                                const spec = EGG_SPECS[kind];
                                const cnt = hud.inventory[spec.invKey] || 0;
                                return (
                                  <button
                                    key={kind}
                                    type="button"
                                    disabled={cnt <= 0}
                                    onClick={() => onStartIncubation?.(st.id, kind)}
                                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer disabled:cursor-not-allowed ${
                                      cnt > 0
                                        ? 'bg-pink-500/15 border-pink-400/45 hover:bg-pink-500/25 text-white'
                                        : 'bg-slate-900 border-white/5 text-slate-500'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <ItemIcon kind={`mat:${spec.invKey}`} size={22} className="shrink-0" />
                                      <span className="truncate font-medium">{spec.name}</span>
                                    </div>
                                    <span className="font-mono-num font-bold shrink-0">x{cnt}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STANDALONE 3: TECHNOLOGY TREE */}
          {tab === 'tech' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-950/75 border border-white/10 rounded-xl p-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Tech Blueprints (4 Tiers)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Level up by gathering, crafting, catching, and defeating bosses to earn Tech Points.
                  </p>
                </div>
                <span className="text-xs font-mono-num text-sky-300 font-semibold px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/30">
                  Tech Points: {hud.techPoints}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TECH_NODES.map((node) => {
                  const unlocked = hud.unlockedTech.includes(node.id);
                  const canUnlock =
                    !unlocked && hud.playerLevel >= node.reqLevel && hud.techPoints >= node.costPoints;
                  return (
                    <div
                      key={node.id}
                      className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">
                          <span className="text-xs font-mono-num text-sky-400 mr-1.5">T{node.tier}</span>
                          {node.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{node.summary}</div>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-1">
                          Need Lv.{node.reqLevel} · Cost {node.costPoints} Tech Pts
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={unlocked || !canUnlock}
                        onClick={() => onUnlockTech(node.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          unlocked
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : canUnlock
                            ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {unlocked ? 'Unlocked' : 'Unlock'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STANDALONE 4: CHARACTER STATS */}
          {tab === 'stats' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-display text-lg font-bold text-white">{hud.appearance.name}</div>
                      <div className="text-xs text-sky-300">Level {hud.playerLevel} Explorer</div>
                    </div>
                    <span className="text-xs font-mono-num font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2.5 py-1 rounded-lg">
                      {hud.statPoints} Stat Pts
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mb-1">
                      <span>XP Progress</span>
                      <span>{hud.playerXp} / {hud.playerXpNext}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${Math.min(100, Math.round((hud.playerXp / Math.max(1, hud.playerXpNext)) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-num pt-1">
                    <div className="bg-slate-900/80 rounded-lg p-2 border border-white/5">
                      <div className="text-rose-300 flex items-center gap-1"><Heart className="w-3 h-3" /> Health</div>
                      <div className="text-white font-bold mt-0.5">{hud.playerHp} / {hud.playerMaxHp}</div>
                    </div>
                    <div className="bg-slate-900/80 rounded-lg p-2 border border-white/5">
                      <div className="text-cyan-300 flex items-center gap-1"><Shield className="w-3 h-3" /> Shield</div>
                      <div className="text-white font-bold mt-0.5">{hud.shield} / {hud.maxShield}</div>
                    </div>
                    <div className="bg-slate-900/80 rounded-lg p-2 border border-white/5">
                      <div className="text-sky-300">Energy</div>
                      <div className="text-white font-bold mt-0.5">{hud.stamina} / {hud.maxStamina}</div>
                    </div>
                    <div className="bg-slate-900/80 rounded-lg p-2 border border-white/5">
                      <div className="text-orange-300">Satiety</div>
                      <div className="text-white font-bold mt-0.5">{hud.playerHunger}%</div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-white">Upgrade Character Attributes</div>
                    <div className="text-xs font-mono-num text-amber-300 font-semibold">
                      Points Available: {hud.statPoints}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        ['hpBonus', 'Max Health (+25 HP)', hud.playerStats.hpBonus, 'Increases your survival health pool'],
                        ['staminaBonus', 'Max Energy (+20 EN)', hud.playerStats.staminaBonus, 'Run, dodge, and swim much longer'],
                        ['attackBonus', 'Attack Power (+5 ATK)', hud.playerStats.attackBonus, 'Hit harder with melee & bows'],
                        ['workBonus', 'Work Speed (+15%)', hud.playerStats.workBonus, 'Chop trees and mine stone faster'],
                      ] as const
                    ).map(([key, label, val, desc]) => (
                      <button
                        key={key}
                        type="button"
                        disabled={hud.statPoints <= 0}
                        onClick={() => onAllocateStat(key)}
                        className="p-3.5 rounded-xl bg-slate-900 border border-white/10 hover:border-amber-400/60 disabled:opacity-65 text-left cursor-pointer disabled:cursor-not-allowed flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold font-mono-num text-amber-300">Lv.{val}</div>
                          {hud.statPoints > 0 && (
                            <span className="text-[10px] font-bold text-emerald-300">+1 Add</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">Equipped Weapon &amp; Active Gear</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {hud.ownedWeapons.includes(hud.equippedWeapon) ? (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-amber-400/40 text-xs text-white">
                      <ItemIcon kind={`weapon:${hud.equippedWeapon}`} size={24} />
                      <div>
                        <div className="font-semibold">{WEAPONS[hud.equippedWeapon].name}</div>
                        <div className="text-[10px] text-amber-300 font-mono-num">
                          {WEAPONS[hud.equippedWeapon].damage} DMG
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-white/15 text-xs text-slate-200">
                      <Hand className="w-5 h-5 text-amber-300" />
                      <div>
                        <div className="font-semibold">Bare Hands</div>
                        <div className="text-[10px] text-amber-300 font-mono-num">12 DMG · Unarmed</div>
                      </div>
                    </div>
                  )}
                  {hud.ownedGear.length === 0 ? (
                    <span className="text-xs text-slate-500">No armor or saddles crafted yet.</span>
                  ) : (
                    hud.ownedGear.map((gId) => (
                      <div
                        key={gId}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-sky-400/35 text-xs text-white"
                      >
                        <ItemIcon kind={`gear:${gId}`} size={24} />
                        <div>
                          <div className="font-semibold">{CRAFT_GEAR[gId].name}</div>
                          <div className="text-[10px] text-sky-300">{CRAFT_GEAR[gId].subtitle}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STANDALONE 5: SURVIVOR BAG [I] */}
          {tab === 'bag' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Resources & Materials */}
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-amber-300">Survival Gear &amp; Materials</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(['sticks', 'flint', 'firstAid', 'wood', 'stone', 'fiber', 'coal', 'sulfur', 'gunpowder', 'aetherShard', 'ingot', 'leather', 'wool', 'aquaticFluids', 'flameOrgan', 'venomGland', 'smallPalSoul', 'ancientCivParts', 'preciousPelt', 'preciousClaw'] as const).map((matKey) => {
                      const cnt = hud.inventory[matKey] || 0;
                      return (
                        <div
                          key={matKey}
                          className={`flex items-center gap-2.5 p-2.5 rounded-lg border ${
                            cnt > 0
                              ? 'bg-slate-900 border-amber-400/45 shadow-sm'
                              : 'bg-slate-900/55 border-white/5 opacity-60'
                          }`}
                        >
                          <ItemIcon kind={`mat:${matKey}`} size={28} className="shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-200 truncate">{MAT_LABELS[matKey]}</div>
                            <div className={`text-sm font-bold font-mono-num ${cnt > 0 ? 'text-amber-200' : 'text-slate-500'}`}>
                              {cnt}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Foods (With Direct Eat Buttons) */}
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-300">Food &amp; Cooking Supplies</span>
                    <span className="text-[11px] font-mono-num text-slate-400">
                      HP {hud.playerHp}/{hud.playerMaxHp} · Satiety {hud.playerHunger}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['cookedFood', 'Campfire Skewers', '+60 HP · +65 Food'],
                        ['lamballMutton', 'Fluffram Mutton', '+55 HP · +60 Food'],
                        ['chikipiPoultry', 'Clucko Poultry', '+30 HP · +40 Food'],
                        ['apples', 'Crisp Apple', '+35 HP · +40 Food'],
                        ['mushrooms', 'Forest Mushroom', '+28 HP · +32 Food'],
                        ['berries', 'Wild Berries', '+22 HP · +25 Food'],
                      ] as const
                    ).map(([foodKey, label, effect]) => {
                      const cnt = hud.inventory[foodKey] || 0;
                      return (
                        <div
                          key={foodKey}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-white/10"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon kind={`mat:${foodKey}`} size={26} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{label}</div>
                              <div className="text-[10px] text-slate-400 truncate">{effect}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs font-mono-num font-bold text-white">x{cnt}</span>
                            {onEatFoodItem && (
                              <button
                                type="button"
                                disabled={cnt <= 0}
                                onClick={() => onEatFoodItem(foodKey)}
                                className="px-2 py-1 rounded bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-[10px] font-bold cursor-pointer disabled:cursor-not-allowed"
                              >
                                Eat
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Capture Orbs */}
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-cyan-300">Capture Orbs</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['standard', 'mega', 'giga', 'ultra', 'dark', 'travel'] as SphereTier[]).map((tier) => {
                      const sp = SPHERES[tier];
                      const cnt =
                        tier === 'standard'
                          ? hud.inventory.spheresStandard
                          : tier === 'mega'
                          ? hud.inventory.spheresMega
                          : tier === 'giga'
                          ? hud.inventory.spheresGiga
                          : tier === 'ultra'
                          ? hud.inventory.spheresUltra
                          : tier === 'dark'
                          ? hud.inventory.spheresDark
                          : hud.inventory.spheresTravel;
                      const equipped = hud.equippedSphere === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => onSelectSphere?.(tier)}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-left cursor-pointer ${
                            equipped
                              ? 'bg-cyan-500/20 border-cyan-400 text-white'
                              : 'bg-slate-900 border-white/10 hover:border-white/30 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon kind={`sphere:${tier}`} size={26} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{sp.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {tier === 'travel' ? 'Map [M] Warp Orb' : `${sp.capturePower}x Catch Rate`}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono-num font-bold">x{cnt}</div>
                            {equipped && <div className="text-[9px] text-cyan-300 font-bold">Equipped</div>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Eggs */}
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-pink-300">Wild Eggs</span>
                    <span className="text-[10px] text-slate-400">Hatch at Egg Incubator [F] (5:00)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['common', 'wind', 'rocky', 'flame'] as EggKind[]).map((kind) => {
                      const spec = EGG_SPECS[kind];
                      const cnt = hud.inventory[spec.invKey] || 0;
                      return (
                        <div
                          key={kind}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-white/10"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon kind={`mat:${spec.invKey}`} size={26} className="shrink-0" />
                            <span className="text-xs font-semibold text-white truncate">{spec.name}</span>
                          </div>
                          <span className="text-xs font-mono-num font-bold text-white shrink-0">x{cnt}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Owned Weapons & Armor/Saddles */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-amber-300">Weapons &amp; Tools</div>
                  {hud.ownedWeapons.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3">
                      Unarmed (Bare Hands). Gather wood and stone or press [X] to craft weapons &amp; tools.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {hud.ownedWeapons.map((wId) => {
                        const w = WEAPONS[wId];
                        const active = hud.equippedWeapon === wId;
                        return (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => onSelectWeapon?.(wId)}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-left cursor-pointer ${
                              active
                                ? 'bg-amber-400/20 border-amber-400 text-white'
                                : 'bg-slate-900 border-white/10 hover:border-white/30 text-slate-200'
                            }`}
                          >
                            <ItemIcon kind={`weapon:${wId}`} size={26} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{w.name}</div>
                              <div className="text-[10px] font-mono-num text-amber-300">
                                {active ? 'Equipped' : `${w.damage} DMG`}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-sky-300">Armor &amp; Saddles</div>
                  {hud.ownedGear.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3">
                      Craft Cloth Armor, Pelt Armor, Metal Armor, or Land Saddles at the Crafting Bench [X].
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {hud.ownedGear.map((gId) => (
                        <div
                          key={gId}
                          className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-900 border border-sky-400/30"
                        >
                          <ItemIcon kind={`gear:${gId}`} size={26} className="shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{CRAFT_GEAR[gId].name}</div>
                            <div className="text-[10px] text-sky-300 truncate">{CRAFT_GEAR[gId].subtitle}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
