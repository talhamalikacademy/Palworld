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
  Moon,
  Package,
  Pickaxe,
  Search,
  Snowflake,
  Sprout,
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
  PalSpeciesId,
  PalSpeciesSpec,
  WorkSuitability,
  getElementMultiplier,
} from '../types/aether';
import { CreaturePortrait } from './CreatureArtwork';

interface CompendiumModalProps {
  hud: GameHudSnapshot;
  onClose: () => void;
}

const WORK_SKILL_META: {
  key: keyof WorkSuitability;
  label: string;
  Icon: typeof Flame;
  color: string;
}[] = [
  { key: 'kindling', label: 'Kindling', Icon: Flame, color: '#f97316' },
  { key: 'watering', label: 'Watering', Icon: Droplets, color: '#38bdf8' },
  { key: 'planting', label: 'Planting', Icon: Sprout, color: '#4ade80' },
  { key: 'electricity', label: 'Electricity', Icon: Zap, color: '#facc15' },
  { key: 'handiwork', label: 'Handiwork', Icon: Hand, color: '#fbbf24' },
  { key: 'gathering', label: 'Gathering', Icon: Leaf, color: '#34d399' },
  { key: 'lumbering', label: 'Lumbering', Icon: Trees, color: '#a3e635' },
  { key: 'mining', label: 'Mining', Icon: Pickaxe, color: '#94a3b8' },
  { key: 'medicine', label: 'Medicine', Icon: HeartPulse, color: '#22c55e' },
  { key: 'cooling', label: 'Cooling', Icon: Snowflake, color: '#67e8f9' },
  { key: 'transport', label: 'Transport', Icon: Package, color: '#c084fc' },
  { key: 'farming', label: 'Farming', Icon: Wheat, color: '#fb923c' },
];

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

export function CompendiumModal({ hud, onClose }: CompendiumModalProps) {
  const [elementTab, setElementTab] = useState<'All' | ElementType>('All');
  const [search, setSearch] = useState('');
  const [caughtOnly, setCaughtOnly] = useState(false);
  const [nocturnalOnly, setNocturnalOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<PalSpeciesId>(PAL_SPECIES_LIST[0]?.id ?? 'kingpaca');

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
    if (!selectedSpec) return { weakTo: [] as { el: ElementType; mult: number }[], resists: [] as { el: ElementType; mult: number }[] };
    const weakTo: { el: ElementType; mult: number }[] = [];
    const resists: { el: ElementType; mult: number }[] = [];
    for (const atk of ELEMENT_ORDER) {
      const { mult } = getElementMultiplier(atk, selectedSpec.element, selectedSpec.secondaryElement);
      if (mult > 1.1) weakTo.push({ el: atk, mult });
      else if (mult < 0.9) resists.push({ el: atk, mult });
    }
    return { weakTo, resists };
  }, [selectedSpec]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-[1340px] h-[92vh] bg-[#0f1218]/98 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#141821] border-b border-white/8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white leading-tight truncate">
                Creature Compendium
              </h2>
              <p className="text-xs text-slate-400">
                9 Elements · 12 Work Powers · Dual-Element Species &amp; Nocturnal 24h Camp Helpers
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-[#1c212c] text-xs font-mono-num text-emerald-300 font-semibold">
              Caught {caughtTotal} / {PAL_SPECIES_LIST.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-[#1c212c] hover:bg-[#262d3c] text-slate-200 cursor-pointer"
              aria-label="Close Compendium"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Element Filter Tabs + Search Row */}
        <div className="px-5 py-3 bg-[#12151d] border-b border-white/8 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setElementTab('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#232938] text-white ring-1 ring-white/25'
                      : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: col }}
                  />
                  <span>{el}</span>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    {tabCounts[el]}
                  </span>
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
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#181b22] text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCaughtOnly((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  caughtOnly
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Caught Only</span>
              </button>
              <button
                type="button"
                onClick={() => setNocturnalOnly((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  nocturnalOnly
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-[#181b22] text-slate-300 hover:bg-[#202531]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Nocturnal ☾</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Content: 4-Column Card Grid + Inspector Side Drawer */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {filteredSpecies.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm py-16">
                No creatures match your current element or search filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredSpecies.map((sp) => {
                  const code = getDexCode(sp);
                  const caughtCnt = hud.paldeckCaught[sp.id] ?? 0;
                  const nocturnal = isNocturnal(sp);
                  const selected = selectedSpec?.id === sp.id;
                  const activeSkills = WORK_SKILL_META.filter(
                    ({ key }) => (sp.workSuitability[key] ?? 0) > 0
                  );

                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSelectedId(sp.id)}
                      className={`group relative rounded-xl p-3 text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        selected
                          ? 'bg-[#212736] ring-1 ring-sky-400/70'
                          : 'bg-[#181b22] hover:bg-[#1f2430]'
                      }`}
                    >
                      {/* Top Metadata Row */}
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[11px] font-mono-num text-slate-400 font-semibold">
                          {code}
                        </span>
                        {caughtCnt > 0 ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/18 text-[10px] font-mono-num font-bold text-emerald-300">
                            <Check className="w-2.5 h-2.5 stroke-[3]" /> ×{caughtCnt}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono-num text-slate-500">Unseen</span>
                        )}
                      </div>

                      {/* Portrait & Name */}
                      <div className="flex flex-col items-center text-center my-2">
                        <CreaturePortrait speciesId={sp.id} size={58} />
                        <div className="mt-2 font-display text-sm font-bold text-white flex items-center justify-center gap-1 max-w-full">
                          <span className="truncate">{sp.name}</span>
                          {nocturnal && (
                            <span className="text-amber-300 shrink-0" title="Nocturnal — Works 24h">
                              ☾
                            </span>
                          )}
                        </div>

                        {/* Element Pills */}
                        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1.5">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#11141b]"
                            style={{
                              color: ELEMENT_COLORS[sp.element],
                              border: `1px solid ${ELEMENT_COLORS[sp.element]}55`,
                            }}
                          >
                            ◎ {sp.element}
                          </span>
                          {sp.secondaryElement && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#11141b]"
                              style={{
                                color: ELEMENT_COLORS[sp.secondaryElement],
                                border: `1px solid ${ELEMENT_COLORS[sp.secondaryElement]}55`,
                              }}
                            >
                              ◎ {sp.secondaryElement}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Bottom Work Suitability Row */}
                      <div className="border-t border-white/8 pt-2 mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 min-h-[24px]">
                        {activeSkills.length > 0 ? (
                          activeSkills.map(({ key, label, Icon, color }) => (
                            <span
                              key={key}
                              title={`${label} Lv.${sp.workSuitability[key]}`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-mono-num font-bold text-slate-200"
                            >
                              <Icon className="w-3.5 h-3.5" style={{ color }} />
                              <span>{sp.workSuitability[key]}</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-500">Wild Fighter</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Inspection Panel */}
          {selectedSpec && (
            <div className="w-full lg:w-[355px] shrink-0 bg-[#141821] border-t lg:border-t-0 lg:border-l border-white/8 p-4 overflow-y-auto space-y-4">
              <div className="flex items-start gap-3">
                <div className="relative rounded-xl bg-[#181b22] p-1.5 shrink-0">
                  <span className="absolute top-1 left-1.5 text-[10px] font-mono-num font-bold text-slate-400">
                    {getDexCode(selectedSpec)}
                  </span>
                  <CreaturePortrait speciesId={selectedSpec.id} size={70} />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-lg font-bold text-white truncate">
                      {selectedSpec.name}
                    </h3>
                    {isNocturnal(selectedSpec) && (
                      <span className="text-amber-300 text-sm shrink-0" title="Works 24h without sleeping">
                        ☾
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">{selectedSpec.title}</div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#181b22]"
                      style={{ color: ELEMENT_COLORS[selectedSpec.element] }}
                    >
                      ◎ {selectedSpec.element}
                    </span>
                    {selectedSpec.secondaryElement && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#181b22]"
                        style={{ color: ELEMENT_COLORS[selectedSpec.secondaryElement] }}
                      >
                        ◎ {selectedSpec.secondaryElement}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-[#181b22] text-[10px] font-semibold text-slate-300">
                      {selectedSpec.rarity}
                    </span>
                  </div>
                </div>
              </div>

              {selectedSpec.mountable && (
                <div className="px-3 py-1.5 rounded-lg bg-cyan-500/12 text-xs font-semibold text-cyan-300 flex items-center gap-2">
                  <Wind className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {selectedSpec.mountable === 'flying'
                      ? 'Flying Mount (Sky Travel)'
                      : selectedSpec.mountable === 'aquatic'
                      ? 'Aquatic Mount (Fast Ocean Travel)'
                      : 'Ground Mount (Fast Land Travel)'}
                  </span>
                </div>
              )}

              {isNocturnal(selectedSpec) && (
                <div className="px-3 py-1.5 rounded-lg bg-amber-500/12 text-xs font-semibold text-amber-200 flex items-center gap-2">
                  <Moon className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                  <span>Nocturnal Helper — Works 24 Hours at Camp</span>
                </div>
              )}

              <p className="text-xs text-slate-300 leading-relaxed bg-[#181b22] rounded-xl p-3">
                {selectedSpec.description}
              </p>

              {/* Base Stats, Stamina & Kinematics */}
              <div className="grid grid-cols-3 gap-2 text-center font-mono-num">
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">HP</div>
                  <div className="text-sm font-bold text-emerald-300">
                    {selectedSpec.statProfile?.hp ?? selectedSpec.baseHp}
                  </div>
                </div>
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">ATK</div>
                  <div className="text-sm font-bold text-rose-300">
                    {selectedSpec.statProfile?.attack ?? selectedSpec.baseAtk}
                  </div>
                </div>
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">DEF</div>
                  <div className="text-sm font-bold text-indigo-300">
                    {selectedSpec.statProfile?.defense ?? selectedSpec.baseAtk}
                  </div>
                </div>
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">Stamina</div>
                  <div className="text-sm font-bold text-amber-300">
                    {selectedSpec.statProfile?.stamina ?? 100}
                  </div>
                </div>
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">Run / Sprint</div>
                  <div className="text-xs font-bold text-sky-300">
                    {selectedSpec.kinematics
                      ? `${selectedSpec.kinematics.runSpeed}/${selectedSpec.kinematics.rideSprintSpeed}`
                      : selectedSpec.speed.toFixed(1)}
                  </div>
                </div>
                <div className="bg-[#181b22] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-slate-400">Jump / Food</div>
                  <div className="text-xs font-bold text-cyan-300">
                    {selectedSpec.kinematics?.jumpCount ?? 1}x · {selectedSpec.statProfile?.foodIndex ?? 2}
                  </div>
                </div>
              </div>

              {/* Element Matchups */}
              <div className="bg-[#181b22] rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">Element Matchups</div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 mr-1">Weak to:</span>
                  {matchupSummary.weakTo.length > 0 ? (
                    matchupSummary.weakTo.map(({ el, mult }) => (
                      <span
                        key={el}
                        className="px-1.5 py-0.5 rounded bg-[#11141b] font-semibold"
                        style={{ color: ELEMENT_COLORS[el] }}
                      >
                        {el} {mult}x
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">None</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 mr-1">Resists:</span>
                  {matchupSummary.resists.length > 0 ? (
                    matchupSummary.resists.map(({ el, mult }) => (
                      <span
                        key={el}
                        className="px-1.5 py-0.5 rounded bg-[#11141b] font-semibold"
                        style={{ color: ELEMENT_COLORS[el] }}
                      >
                        {el} {mult}x
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">None</span>
                  )}
                </div>
              </div>

              {/* Work Powers */}
              <div className="bg-[#181b22] rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">Work Powers</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WORK_SKILL_META.filter(({ key }) => (selectedSpec.workSuitability[key] ?? 0) > 0).map(
                    ({ key, label, Icon, color }) => (
                      <div
                        key={key}
                        className="flex items-center justify-between px-2 py-1 rounded-lg bg-[#11141b] text-xs"
                      >
                        <span className="flex items-center gap-1.5 text-slate-200 truncate">
                          <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
                          <span className="truncate">{label}</span>
                        </span>
                        <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                          Lv.{selectedSpec.workSuitability[key]}
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Partner & Combat Skills */}
              <div className="bg-[#181b22] rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">Partner &amp; Combat Skills</div>
                <div className="text-xs font-semibold text-white">
                  {selectedSpec.partnerSkill?.name ?? selectedSpec.skillName}
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  {selectedSpec.partnerSkill?.description ?? selectedSpec.workRole}
                </div>
                {selectedSpec.activeSkills && selectedSpec.activeSkills.length > 0 && (
                  <div className="border-t border-white/8 pt-2 space-y-1 max-h-44 overflow-y-auto pr-1">
                    {selectedSpec.activeSkills.map((sk) => (
                      <div
                        key={`${sk.name}-${sk.level}`}
                        className="flex items-center justify-between text-[11px] gap-2"
                        title={sk.summary}
                      >
                        <span className="text-slate-200 truncate">
                          <span className="text-[10px] text-slate-500 mr-1 font-mono-num">Lv.{sk.level}</span>
                          {sk.name}
                        </span>
                        <span
                          className="font-mono-num font-semibold shrink-0"
                          style={{ color: ELEMENT_COLORS[sk.element] }}
                        >
                          {sk.element} · {sk.power} · {sk.ct}s
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Habitats */}
              <div className="bg-[#181b22] rounded-xl p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Compass className="w-3.5 h-3.5 text-sky-300" />
                  <span>Habitats</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getHabitatNames(selectedSpec.habitats).map((hName) => (
                    <span
                      key={hName}
                      className="px-2 py-0.5 rounded bg-[#11141b] text-[11px] text-slate-300"
                    >
                      {hName}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
