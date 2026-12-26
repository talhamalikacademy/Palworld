import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Compass,
  Crown,
  Droplets,
  Flag,
  Globe,
  Home,
  Landmark,
  LocateFixed,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BASE_TERRITORY_RADIUS,
  ELEMENT_COLORS,
  ELEMENT_ORDER,
  ElementType,
  GameHudSnapshot,
  ISLANDS,
  IslandId,
  PAL_SPECIES,
  PAL_SPECIES_LIST,
  PalSpeciesId,
  SHRINE_CONFIGS,
  isIslandLocked,
} from '../types/aether';
import { WORLD_AREA_GUIDES, WorldAreaGuide, getAreasForElement, getAreasForSpecies } from '../data/worldGuide';
import {
  SAKURA_MAP_BOUNDS,
  WORLD_LAKES,
  WORLD_MAP_BOUNDS,
  ensureWorldMapBakedAsync,
  getWorldMapBakeProgress,
  isWorldMapBaked,
  isWorldPosExplored,
  renderWorldTerrainHdZoomAsync,
  renderWorldTerrainViewport,
} from '../engine/worldTerrain';

function getBearingLabel(dx: number, dz: number): string {
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const norm = (deg + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(norm / 45) % 8];
}

interface WorldMapModalProps {
  hud: GameHudSnapshot;
  canFastTravel?: boolean;
  initialSpeciesId?: PalSpeciesId | null;
  onFastTravel: (shrineId: string) => void;
  onSetGpsTarget?: (target: { name: string; x: number; z: number; kind?: string } | null) => void;
  onClose: () => void;
}

const MAP_W = 1680;
const MAP_H = 1320;
const ASPECT_H_OVER_W = MAP_H / MAP_W;
const MIN_SPAN_X = 360;
const MAX_SPAN_X = WORLD_MAP_BOUNDS.spanX; // 13600 full archipelago

const CORE_ISLAND_IDS = new Set([
  'emerald_ruins',
  'zephyr_coast',
  'jade_bamboo',
  'sunspire_desert',
  'sky_spires',
  'twilight_marsh',
  'cinderpeak',
  'frostcrown',
  'verdant_brook',
  'marsh_island',
  'sea_breeze',
  'ice_wind_island',
  'sakurajima',
  'feybreak',
]);

function EagleTeleporterIcon({ color, stroke = '#0f172a' }: { color: string; stroke?: string }) {
  return (
    <svg width="24" height="20" viewBox="0 0 28 24" className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
      <path
        d="M14 2 L16.2 7.2 L26 5.2 L20.5 11.4 L24.5 15 L17 14.5 L14 21.5 L11 14.5 L3.5 15 L7.5 11.4 L2 5.2 L11.8 7.2 Z"
        fill={color}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const VISIBLE_ELEMENT_FILTERS = ELEMENT_ORDER.filter(
  (el) => el !== 'Neutral' && el !== 'Fire' && el !== 'Water'
);

function ExplorerHandGrip({ side }: { side: 'left' | 'right' }) {
  const isRight = side === 'right';
  return (
    <svg
      viewBox="0 0 180 340"
      aria-hidden="true"
      className={`pointer-events-none select-none w-24 sm:w-36 md:w-44 h-auto drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)] ${
        isRight ? '-scale-x-100' : ''
      }`}
    >
      <defs>
        <linearGradient id={`sleeveGrad-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9a3412" />
          <stop offset="55%" stopColor="#7c2d12" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>
        <linearGradient id={`skinGrad-${side}`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#f3c6a5" />
          <stop offset="65%" stopColor="#e5a982" />
          <stop offset="100%" stopColor="#c9845c" />
        </linearGradient>
        <linearGradient id={`thumbGrad-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7cfb2" />
          <stop offset="100%" stopColor="#d9956c" />
        </linearGradient>
      </defs>

      {/* Forearm & Adventurer Jacket Sleeve coming from bottom-left */}
      <path
        d="M-10 345 L32 236 L98 258 L62 345 Z"
        fill={`url(#sleeveGrad-${side})`}
        stroke="#2a0e05"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Leather Cuff Band */}
      <path
        d="M28 234 L101 257 L93 279 L20 256 Z"
        fill="#292524"
        stroke="#0c0a09"
        strokeWidth="2.5"
      />
      <path d="M32 243 L94 263" stroke="#d97706" strokeWidth="2" strokeOpacity="0.65" />

      {/* Back-of-hand / Wrist & Palm gripping behind the map edge */}
      <path
        d="M38 236 C45 198 62 162 84 146 C100 135 122 142 128 162 C136 188 124 228 96 254 Z"
        fill={`url(#skinGrad-${side})`}
        stroke="#5c3118"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Curled Fingers gripping the outer edge of the map */}
      <rect x="108" y="148" width="42" height="19" rx="9.5" fill={`url(#skinGrad-${side})`} stroke="#5c3118" strokeWidth="2.4" />
      <rect x="112" y="169" width="44" height="19" rx="9.5" fill={`url(#skinGrad-${side})`} stroke="#5c3118" strokeWidth="2.4" />
      <rect x="110" y="190" width="42" height="18" rx="9" fill={`url(#skinGrad-${side})`} stroke="#5c3118" strokeWidth="2.4" />
      <rect x="102" y="210" width="38" height="17" rx="8.5" fill={`url(#skinGrad-${side})`} stroke="#5c3118" strokeWidth="2.4" />

      {/* Thumb resting firmly over the front face of the map */}
      <path
        d="M84 152 C104 128 144 122 162 134 C172 141 168 158 152 162 C132 166 106 168 88 164 Z"
        fill={`url(#thumbGrad-${side})`}
        stroke="#5c3118"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Thumbnail detail */}
      <path
        d="M144 134 C153 133 160 137 160 143 C159 149 152 151 144 149 Z"
        fill="#fde2ce"
        fillOpacity="0.65"
        stroke="#b4714c"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function WorldMapModal({
  hud,
  canFastTravel = false,
  initialSpeciesId = null,
  onFastTravel,
  onSetGpsTarget,
  onClose,
}: WorldMapModalProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Default camera starts very small & tightly zoomed onto the player so map grows as you explore
  const [cam, setCam] = useState(() => {
    if (initialSpeciesId) {
      const areas = getAreasForSpecies(initialSpeciesId);
      if (areas.length > 0) {
        return { x: areas[0].x, z: areas[0].z, spanX: 2400 };
      }
    }
    return {
      x: hud.playerX,
      z: hud.playerZ,
      spanX: 520,
    };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [unrolled, setUnrolled] = useState(false);
  const [travelWarning, setTravelWarning] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(() => isWorldMapBaked());
  const [bakePct, setBakePct] = useState(() => getWorldMapBakeProgress());

  const [guideOpen, setGuideOpen] = useState<boolean>(true);
  const [filterTab, setFilterTab] = useState<'island' | 'element' | 'layer'>(
    () => (initialSpeciesId ? 'element' : 'island')
  );
  const [selectedIslandId, setSelectedIslandId] = useState<IslandId | 'ALL'>('ALL');
  const [selectedElement, setSelectedElement] = useState<ElementType | 'ALL'>('ALL');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<PalSpeciesId | 'ALL'>(
    () => initialSpeciesId ?? 'ALL'
  );
  const [areaSearch, setAreaSearch] = useState('');
  const [layerFilter, setLayerFilter] = useState<'all' | 'teleporters' | 'lakes' | 'landmarks' | 'buildings'>('all');
  const [waypoint, setWaypoint] = useState<{ label: string; x: number; z: number } | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setUnrolled(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const travelBalls = hud.inventory.spheresTravel || 0;
  const exploredSet = useMemo(() => new Set(hud.exploredCells), [hud.exploredCells]);

  const matchingAreas = useMemo(() => {
    let base: WorldAreaGuide[] = WORLD_AREA_GUIDES;
    if (selectedSpeciesId !== 'ALL') {
      base = getAreasForSpecies(selectedSpeciesId);
    } else if (selectedElement !== 'ALL') {
      base = getAreasForElement(selectedElement);
    }
    if (selectedIslandId !== 'ALL') {
      base = base.filter((area) => area.islandId === selectedIslandId);
    }
    const q = areaSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((area) => {
      const islName = ISLANDS.find((i) => i.id === area.islandId)?.name.toLowerCase() ?? '';
      const palHit = area.palIds.some((pid) => PAL_SPECIES[pid]?.name.toLowerCase().includes(q));
      const elHit = area.elements.some((el) => el.toLowerCase().includes(q));
      const resHit = area.resources.some((r) => r.toLowerCase().includes(q));
      const tipHit = area.tip.toLowerCase().includes(q);
      return (
        area.name.toLowerCase().includes(q) ||
        area.kind.toLowerCase().includes(q) ||
        islName.includes(q) ||
        palHit ||
        elHit ||
        resHit ||
        tipHit
      );
    });
  }, [areaSearch, selectedElement, selectedIslandId, selectedSpeciesId]);

  const highlightedAreaIds = useMemo(
    () => new Set(matchingAreas.map((a) => a.id)),
    [matchingAreas]
  );
  const isFilterActive =
    selectedIslandId !== 'ALL' ||
    selectedElement !== 'ALL' ||
    selectedSpeciesId !== 'ALL' ||
    areaSearch.trim().length > 0;

  const dragRef = useRef<{
    clientX: number;
    clientY: number;
    startCamX: number;
    startCamZ: number;
    moved: boolean;
  } | null>(null);

  const clampCamera = useCallback((nx: number, nz: number, nextSpanX: number) => {
    const spanX = Math.max(MIN_SPAN_X, Math.min(MAX_SPAN_X, nextSpanX));
    const spanZ = spanX * ASPECT_H_OVER_W;
    const halfW = spanX * 0.5;
    const halfH = spanZ * 0.5;
    const minCx = Math.min(WORLD_MAP_BOUNDS.centerX, WORLD_MAP_BOUNDS.minX + halfW * 0.5);
    const maxCx = Math.max(WORLD_MAP_BOUNDS.centerX, WORLD_MAP_BOUNDS.maxX - halfW * 0.5);
    const minCz = Math.min(WORLD_MAP_BOUNDS.centerZ, WORLD_MAP_BOUNDS.minZ + halfH * 0.5);
    const maxCz = Math.max(WORLD_MAP_BOUNDS.centerZ, WORLD_MAP_BOUNDS.maxZ - halfH * 0.5);
    return {
      x: Math.max(minCx, Math.min(maxCx, nx)),
      z: Math.max(minCz, Math.min(maxCz, nz)),
      spanX,
    };
  }, []);

  // Frame-budgeted async terrain bake with full-scroll loader so pressing [M] never freezes the browser
  useEffect(() => {
    if (isWorldMapBaked()) {
      setBakePct(100);
      setMapLoaded(true);
      return;
    }
    const cancel = ensureWorldMapBakedAsync(
      (pct) => setBakePct(pct),
      () => setMapLoaded(true)
    );
    return cancel;
  }, []);

  // Instant <1ms GPU blit + debounced progressive HD zoom sharpening when zoomed in
  useEffect(() => {
    if (!mapLoaded || !mapCanvasRef.current) return;
    renderWorldTerrainViewport(
      mapCanvasRef.current,
      MAP_W,
      MAP_H,
      cam.x,
      cam.z,
      cam.spanX,
      exploredSet
    );
    if (isDragging) return;
    return renderWorldTerrainHdZoomAsync(
      mapCanvasRef.current,
      MAP_W,
      MAP_H,
      cam.x,
      cam.z,
      cam.spanX,
      exploredSet
    );
  }, [mapLoaded, cam.x, cam.z, cam.spanX, exploredSet, isDragging]);

  const applyZoomFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      setCam((prev) => {
        const nextSpanX = Math.max(MIN_SPAN_X, Math.min(MAX_SPAN_X, prev.spanX * factor));
        if (Math.abs(nextSpanX - prev.spanX) < 1) return prev;

        const el = viewportRef.current;
        if (el && clientX !== undefined && clientY !== undefined) {
          const rect = el.getBoundingClientRect();
          const u = (clientX - rect.left) / Math.max(1, rect.width) - 0.5;
          const v = (clientY - rect.top) / Math.max(1, rect.height) - 0.5;
          const prevSpanZ = prev.spanX * ASPECT_H_OVER_W;
          const nextSpanZ = nextSpanX * ASPECT_H_OVER_W;
          const anchorWX = prev.x + u * prev.spanX;
          const anchorWZ = prev.z + v * prevSpanZ;
          const nx = anchorWX - u * nextSpanX;
          const nz = anchorWZ - v * nextSpanZ;
          return clampCamera(nx, nz, nextSpanX);
        }
        return clampCamera(prev.x, prev.z, nextSpanX);
      });
    },
    [clampCamera]
  );

  const handleFocusSakura = useCallback(() => {
    setCam({
      x: Number(SAKURA_MAP_BOUNDS.centerX),
      z: Number(SAKURA_MAP_BOUNDS.centerZ),
      spanX: Number(SAKURA_MAP_BOUNDS.spanX),
    });
  }, []);

  const handleFocusFullWorld = useCallback(() => {
    setCam({
      x: Number(WORLD_MAP_BOUNDS.centerX),
      z: Number(WORLD_MAP_BOUNDS.centerZ),
      spanX: Number(WORLD_MAP_BOUNDS.spanX),
    });
  }, []);

  const handleFocusPlayer = useCallback(() => {
    setCam((prev) => clampCamera(hud.playerX, hud.playerZ, Math.min(prev.spanX, 580)));
  }, [clampCamera, hud.playerX, hud.playerZ]);

  const handleFocusArea = useCallback(
    (area: WorldAreaGuide) => {
      setCam(clampCamera(area.x, area.z, area.radius > 500 ? 3200 : 1450));
    },
    [clampCamera]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        return;
      }
      if (e.key === '1') {
        handleFocusPlayer();
      } else if (e.key === '2') {
        handleFocusSakura();
      } else if (e.key === '3') {
        handleFocusFullWorld();
      } else if (e.key === '+' || e.key === '=') {
        applyZoomFactor(0.75);
      } else if (e.key === '-' || e.key === '_') {
        applyZoomFactor(1.32);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyZoomFactor, handleFocusFullWorld, handleFocusPlayer, handleFocusSakura]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-map-interactive="true"]')) return;
    setIsDragging(true);
    dragRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startCamX: cam.x,
      startCamZ: cam.z,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = viewportRef.current;
    if (!drag || !el) return;
    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    const worldPerPxX = cam.spanX / Math.max(1, el.clientWidth);
    const worldPerPxZ = (cam.spanX * ASPECT_H_OVER_W) / Math.max(1, el.clientHeight);
    setCam((prev) =>
      clampCamera(
        drag.startCamX - dx * worldPerPxX,
        drag.startCamZ - dy * worldPerPxZ,
        prev.spanX
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const viewSpanZ = cam.spanX * ASPECT_H_OVER_W;
  const viewMinX = cam.x - cam.spanX * 0.5;
  const viewMinZ = cam.z - viewSpanZ * 0.5;
  const zoomRatio = SAKURA_MAP_BOUNDS.spanX / cam.spanX;

  const projectMarker = (wx: number, wz: number) => {
    const leftPct = ((wx - viewMinX) / cam.spanX) * 100;
    const topPct = ((wz - viewMinZ) / viewSpanZ) * 100;
    const visible = leftPct >= -8 && leftPct <= 108 && topPct >= -8 && topPct <= 108;
    return { leftPct, topPct, visible };
  };

  const playerPt = projectMarker(hud.playerX, hud.playerZ);
  const palboxPt = hud.palboxPos ? projectMarker(hud.palboxPos.x, hud.palboxPos.z) : null;
  const isAtPalbox = Boolean(
    hud.palboxPos && Math.hypot(hud.palboxPos.x - hud.playerX, hud.palboxPos.z - hud.playerZ) < 20
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 px-2 sm:px-4 py-2.5 select-none overflow-hidden">
      {/* Decorative Explorer Hands tucked softly outside wide screens */}
      <div className="hidden 2xl:flex pointer-events-none fixed right-2 bottom-0 z-10 opacity-45 items-end">
        <ExplorerHandGrip side="right" />
      </div>

      {/* Main Split Stage: Side GPS Panel (Left) + Unobstructed Map Canvas (Right) */}
      <div
        className={`relative z-20 flex flex-col lg:flex-row items-stretch gap-3 w-full max-w-[1440px] h-full max-h-[94vh] min-h-0 transition-all duration-300 ease-out ${
          unrolled ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-4'
        }`}
      >
        {/* LEFT SIDE PANEL: GPS Finder, Single Search Bar & Island/Element/Layer Filters (NEVER covers map!) */}
        {guideOpen && (
          <aside
            data-map-interactive="true"
            className="w-full lg:w-[320px] xl:w-[340px] shrink-0 max-h-[38vh] lg:max-h-full flex flex-col rounded-xl bg-slate-950/94 border border-cyan-400/35 shadow-2xl overflow-hidden"
          >
            {/* Sidebar Header */}
            <div className="px-3.5 py-2.5 border-b border-white/10 bg-slate-900/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-cyan-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-200 truncate">
                    {hud.currentArea ? hud.currentArea.name : hud.currentIsland.name}
                  </div>
                  <div className="text-[10px] text-slate-300 font-mono-num truncate">
                    {Math.round(hud.playerX)}, {Math.round(hud.playerZ)} · Shrines {hud.discoveredShrines.length}/{SHRINE_CONFIGS.length} ·{' '}
                    <span className={travelBalls > 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                      Balls {travelBalls}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                title="Collapse GPS Sidebar"
                aria-label="Collapse GPS Sidebar"
                className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Single Unified Search Bar + Filter Mode Selector */}
            <div className="p-2.5 border-b border-white/10 space-y-2.5 bg-slate-950/80">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-yellow-400/40 focus-within:border-cyan-400 transition-colors">
                <Search className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                <input
                  type="text"
                  value={areaSearch}
                  onChange={(e) => setAreaSearch(e.target.value)}
                  placeholder="Search destination, resource, or pet..."
                  className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none min-w-0"
                />
                {areaSearch && (
                  <button
                    type="button"
                    onClick={() => setAreaSearch('')}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {/* Quick Element & Resource Tracking Chips (Fiber, Wood, Stone, Coal, Ice, Devil...) */}
              <div className="flex flex-wrap gap-1 pt-0.5">
                {['Fiber', 'Wood', 'Stone', 'Coal', 'Ore', 'Ice', 'Berries', 'Devil'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      const next = areaSearch.toLowerCase() === tag.toLowerCase() ? '' : tag;
                      setAreaSearch(next);
                      if (next && onSetGpsTarget) {
                        const hit = WORLD_AREA_GUIDES.find((a) =>
                          tag === 'Devil'
                            ? a.id === 'boss_devil_citadel'
                            : a.resources.some((r) => r.toLowerCase().includes(tag.toLowerCase())) ||
                              a.elements.some((el) => el.toLowerCase() === tag.toLowerCase()) ||
                              a.name.toLowerCase().includes(tag.toLowerCase())
                        );
                        if (hit) onSetGpsTarget({ name: `${tag}: ${hit.name}`, x: hit.x, z: hit.z, kind: hit.kind });
                      }
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer transition ${
                      areaSearch.toLowerCase() === tag.toLowerCase()
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : tag === 'Devil'
                        ? 'bg-rose-950/80 text-rose-200 border-rose-500/60 hover:bg-rose-900/90'
                        : 'bg-slate-900/85 text-slate-200 border-white/15 hover:border-cyan-400/50'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* Filter First Tabs: Island | Element | Layer */}
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-900 border border-white/10">
                {(
                  [
                    { id: 'island', label: 'Island' },
                    { id: 'element', label: 'Element' },
                    { id: 'layer', label: 'Layer' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterTab(t.id)}
                    className={`py-1.5 rounded-md text-[11px] font-bold tracking-wide cursor-pointer transition-colors ${
                      filterTab === t.id
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Active Filter Tab Controls */}
              {filterTab === 'island' && (
                <div className="space-y-1.5">
                  <select
                    value={selectedIslandId}
                    onChange={(e) => {
                      const val = e.target.value as IslandId | 'ALL';
                      setSelectedIslandId(val);
                      if (val !== 'ALL') {
                        const isl = ISLANDS.find((i) => i.id === val);
                        if (isl) setCam(clampCamera(isl.centerX, isl.centerZ, 1800));
                      }
                    }}
                    aria-label="Filter by Island"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-amber-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
                  >
                    <option value="ALL">All Islands</option>
                    {ISLANDS.map((isl) => (
                      <option key={isl.id} value={isl.id}>
                        {isl.name}
                        {isIslandLocked(isl.id, hud.defeatedBossCaves ?? []) ? ' (Locked)' : ''}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedSpeciesId}
                    onChange={(e) => {
                      const val = e.target.value as PalSpeciesId | 'ALL';
                      setSelectedSpeciesId(val);
                      if (val !== 'ALL') {
                        setSelectedElement('ALL');
                        const first = getAreasForSpecies(val)[0];
                        if (first) handleFocusArea(first);
                      }
                    }}
                    aria-label="Filter by Pet"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400 cursor-pointer"
                  >
                    <option value="ALL">Any Pet / Creature</option>
                    {PAL_SPECIES_LIST.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {filterTab === 'element' && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedElement('ALL');
                        setSelectedSpeciesId('ALL');
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                        selectedElement === 'ALL' && selectedSpeciesId === 'ALL'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      All
                    </button>
                    {VISIBLE_ELEMENT_FILTERS.map((el) => {
                      const active = selectedElement === el && selectedSpeciesId === 'ALL';
                      return (
                        <button
                          key={el}
                          type="button"
                          onClick={() => {
                            setSelectedSpeciesId('ALL');
                            setSelectedElement(active ? 'ALL' : el);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                            active
                              ? 'bg-white text-slate-950 border-white font-bold'
                              : 'bg-slate-900 text-slate-200 border-white/15 hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: ELEMENT_COLORS[el] }}
                          />
                          <span>{el}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filterTab === 'layer' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'teleporters', 'lakes', 'landmarks', 'buildings'] as const).map((lf) => (
                    <button
                      key={lf}
                      type="button"
                      onClick={() => setLayerFilter(lf)}
                      className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                        layerFilter === lf
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {lf}
                    </button>
                  ))}
                  {waypoint && (
                    <button
                      type="button"
                      onClick={() => setWaypoint(null)}
                      className="px-2.5 py-1 rounded-md bg-rose-600/85 hover:bg-rose-500 text-white text-[10.5px] font-bold cursor-pointer"
                    >
                      Clear Pin
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between text-[10.5px] text-slate-300 px-0.5">
                <span>
                  {selectedSpeciesId !== 'ALL'
                    ? `Locations for ${PAL_SPECIES[selectedSpeciesId]?.name}:`
                    : `${matchingAreas.length} Destinations`}
                </span>
                {isFilterActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIslandId('ALL');
                      setSelectedElement('ALL');
                      setSelectedSpeciesId('ALL');
                      setAreaSearch('');
                    }}
                    className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable GPS Destinations List */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-2 space-y-2">
              {matchingAreas.map((area) => {
                const isl = ISLANDS.find((i) => i.id === area.islandId);
                const islLocked = isIslandLocked(area.islandId, hud.defeatedBossCaves ?? []);
                const distM = Math.round(Math.hypot(area.x - hud.playerX, area.z - hud.playerZ));
                return (
                  <div
                    key={area.id}
                    className="p-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800/95 border border-white/10 space-y-1.5 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">{area.name}</span>
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10 shrink-0">
                            {area.kind}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-1 mt-0.5">
                          <span className={islLocked ? 'text-rose-300 font-semibold' : 'text-emerald-300'}>
                            {isl?.name}
                            {islLocked ? ' (Locked)' : ''}
                          </span>
                          <span>·</span>
                          <span>Lv.{area.levelRange[0]}-{area.levelRange[1]}</span>
                          <span>·</span>
                          <span className="font-mono-num text-amber-200">{distM}m</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleFocusArea(area)}
                          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-[10.5px] font-bold text-cyan-200 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          View
                        </button>
                        {onSetGpsTarget && (
                          <button
                            type="button"
                            onClick={() => {
                              onSetGpsTarget({ name: area.name, x: area.x, z: area.z, kind: area.kind });
                            }}
                            className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-[10.5px] font-black cursor-pointer shadow"
                          >
                            GO
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {area.elements.map((el) => (
                        <span
                          key={el}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-white/10 text-[9.5px] font-semibold text-slate-100"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ELEMENT_COLORS[el] }}
                          />
                          {el}
                        </span>
                      ))}
                    </div>

                    <div className="text-[10.5px] text-slate-200 leading-snug">
                      <span className="text-slate-400 font-semibold">Pets: </span>
                      {area.palIds
                        .slice(0, 6)
                        .map((pid) => PAL_SPECIES[pid]?.name ?? pid)
                        .join(', ')}
                    </div>

                    {area.bossLabel && (
                      <div className="text-[10px] font-semibold text-amber-300">
                        Boss: {area.bossLabel}
                      </div>
                    )}

                    <div className="text-[10px] text-slate-400 leading-snug">{area.tip}</div>
                  </div>
                );
              })}
              {matchingAreas.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-400">
                  No matching destinations found. Try clearing your filter.
                </div>
              )}
            </div>
          </aside>
        )}

        {/* RIGHT SIDE COLUMN: Top Toolbar + 100% Unobstructed Map Canvas + Bottom Legend */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-2 min-h-0">
          {/* Compact Top Toolbar ABOVE Map Canvas */}
          <div
            data-map-interactive="true"
            className="w-full max-w-[1040px] flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-amber-200/30 shadow-lg shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0 text-[11px] text-amber-100">
              {!guideOpen && (
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-bold cursor-pointer shadow"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>GPS &amp; Filters</span>
                </button>
              )}
              <span className="font-bold text-amber-300 truncate">
                {hud.currentArea ? `${hud.currentArea.name} (${hud.currentIsland.name})` : hud.currentIsland.name}
              </span>
              {waypoint && (
                <button
                  type="button"
                  onClick={() => setWaypoint(null)}
                  className="px-2 py-0.5 rounded bg-rose-600/80 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer shrink-0"
                >
                  Clear Pin
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleFocusPlayer}
                title="Center on Player [1]"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 text-amber-300" />
                <span>[1] Me</span>
              </button>
              <button
                type="button"
                onClick={handleFocusSakura}
                title="Green Haven Island [2]"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
                <span>[2] Haven</span>
              </button>
              <button
                type="button"
                onClick={handleFocusFullWorld}
                title="Full World [3]"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-300" />
                <span>[3] World</span>
              </button>
              <button
                type="button"
                onClick={() => applyZoomFactor(1.32)}
                title="Zoom Out [-]"
                aria-label="Zoom Out"
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-amber-100 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-[11px] font-mono-num font-bold text-amber-200 tabular-nums">
                {zoomRatio.toFixed(1)}x
              </span>
              <button
                type="button"
                onClick={() => applyZoomFactor(0.75)}
                title="Zoom In [+]"
                aria-label="Zoom In"
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-amber-100 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close Map [M / Esc]"
                aria-label="Close Map"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer ml-1"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">[M]</span>
              </button>
            </div>
          </div>

          {/* Center Unfolded Ultra-HD Map Sheet — 100% Clear & Unobstructed */}
          <div className="relative flex-1 w-full flex items-center justify-center min-h-0">
            <div
              ref={viewportRef}
              onWheel={(e) => {
                e.preventDefault();
                const factor = e.deltaY < 0 ? 0.78 : 1.28;
                applyZoomFactor(factor, e.clientX, e.clientY);
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative h-full max-h-full aspect-[1680/1320] max-w-full rounded-lg border-[6px] border-[#d6be8a] ring-1 ring-amber-950/75 shadow-[0_28px_80px_rgba(0,0,0,0.85)] touch-none overflow-hidden bg-[#0c3b5c] ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <canvas ref={mapCanvasRef} width={MAP_W} height={MAP_H} className="w-full h-full block" />

              {/* Subtle Paper Fold Creases & Edge Vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none shadow-[inset_0_0_26px_rgba(48,28,8,0.32)]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-amber-950/20 via-amber-950/10 to-amber-950/20 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-amber-950/15 via-amber-950/10 to-amber-950/15 pointer-events-none"
              />

              {/* Clean Marker Layer */}
              {mapLoaded && (
                <div className="absolute inset-0 pointer-events-none">
                  {/* Region Names & Locked Island Padlocks (only shown once explored or filtered) */}
                  {ISLANDS.map((isl) => {
                    const isCore = CORE_ISLAND_IDS.has(isl.id);
                    if (!isCore && zoomRatio < 1.35) return null;
                    if (!isFilterActive && !isWorldPosExplored(isl.centerX, isl.centerZ, exploredSet)) return null;
                    const pt = projectMarker(isl.centerX, isl.centerZ);
                    if (!pt.visible) return null;
                    const isCur = isl.id === hud.currentIsland.id;
                    const islLocked = isIslandLocked(isl.id, hud.defeatedBossCaves ?? []);
                    return (
                      <div
                        key={isl.id}
                        style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap flex flex-col items-center gap-0.5"
                      >
                        <span
                          className={`font-display font-bold tracking-wide drop-shadow-[0_2px_4px_rgba(2,6,23,0.95)] ${
                            islLocked
                              ? 'text-xs text-rose-200/90'
                              : isCur
                              ? 'text-sm text-amber-200'
                              : isCore
                              ? 'text-xs text-white/95'
                              : 'text-[10px] text-slate-200/80'
                          }`}
                        >
                          {isl.name}
                        </span>
                        {islLocked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/85 border border-rose-400/50 text-[9.5px] font-bold text-rose-200 shadow">
                            <Lock className="w-2.5 h-2.5 text-rose-300" />
                            LOCKED (Island Bosses)
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Glowing Dashed Fast-Travel Network Lines connecting Unlocked Teleporters */}
                  {(() => {
                    const unlockedShrines = SHRINE_CONFIGS.filter(
                      (s) =>
                        !isIslandLocked(s.islandId, hud.defeatedBossCaves ?? []) &&
                        hud.discoveredShrines.includes(s.id)
                    );
                    if (unlockedShrines.length < 2) return null;
                    return (
                      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                        {unlockedShrines.map((s, idx) => {
                          if (idx === 0) return null;
                          const prev = unlockedShrines[idx - 1];
                          const p1 = projectMarker(prev.x, prev.z);
                          const p2 = projectMarker(s.x, s.z);
                          if (!p1.visible && !p2.visible) return null;
                          return (
                            <line
                              key={`net_${prev.id}_${s.id}`}
                              x1={p1.leftPct}
                              y1={p1.topPct}
                              x2={p2.leftPct}
                              y2={p2.topPct}
                              stroke="rgba(56,189,248,0.52)"
                              strokeWidth="0.35"
                              strokeDasharray="1.1 0.9"
                            />
                          );
                        })}
                      </svg>
                    );
                  })()}

                  {/* Scenic Lakes (only shown once explored) */}
                  {(layerFilter === 'all' || layerFilter === 'lakes') &&
                    WORLD_LAKES.map((lk) => {
                      if (!isWorldPosExplored(lk.x, lk.z, exploredSet)) return null;
                      if (layerFilter === 'all' && zoomRatio < 1.1) return null;
                      const pt = projectMarker(lk.x, lk.z);
                      if (!pt.visible) return null;
                      return (
                        <button
                          key={lk.id}
                          type="button"
                          data-map-interactive="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            setWaypoint({ label: lk.name, x: lk.x, z: lk.z });
                            setCam(clampCamera(lk.x, lk.z, Math.min(cam.spanX, 1450)));
                            const d = Math.round(Math.hypot(lk.x - hud.playerX, lk.z - hud.playerZ));
                            const b = getBearingLabel(lk.x - hud.playerX, lk.z - hud.playerZ);
                            setTravelWarning(`${lk.name} · ${b} ${d}m — ${lk.note}`);
                          }}
                          style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center cursor-pointer group z-10"
                        >
                          <div className="w-5 h-5 rounded-full bg-cyan-500/90 border border-white/90 flex items-center justify-center shadow group-hover:scale-125 transition-transform">
                            <Droplets className="w-3 h-3 text-white" />
                          </div>
                          {(zoomRatio >= 1.25 || layerFilter === 'lakes') && (
                            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-sky-950/92 border border-cyan-300/60 text-[9px] font-bold text-cyan-100 whitespace-nowrap shadow">
                              {lk.name}
                            </span>
                          )}
                        </button>
                      );
                    })}

                  {/* Fast-Travel Teleporters (ONLY unlocked shrines appear on the map) */}
                  {(layerFilter === 'all' || layerFilter === 'teleporters') && SHRINE_CONFIGS.map((s) => {
                    const islLocked = isIslandLocked(s.islandId, hud.defeatedBossCaves ?? []);
                    const unlocked = !islLocked && hud.discoveredShrines.includes(s.id);
                    if (!unlocked) return null;
                    const pt = projectMarker(s.x, s.z);
                    if (!pt.visible) return null;
                    const isCurrentHere =
                      hud.nearbyShrineId === s.id ||
                      Math.hypot(s.x - hud.playerX, s.z - hud.playerZ) < 16;

                    const iconColor = islLocked
                      ? '#64748b'
                      : isCurrentHere
                      ? '#34d399'
                      : unlocked
                      ? '#38bdf8'
                      : '#fbbf24';

                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-map-interactive="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          const distM = Math.round(Math.hypot(s.x - hud.playerX, s.z - hud.playerZ));
                          const dir = getBearingLabel(s.x - hud.playerX, s.z - hud.playerZ);
                          if (islLocked) {
                            setWaypoint({ label: s.name, x: s.x, z: s.z });
                            setTravelWarning(`${s.name} (${dir} ${distM}m) is on a LOCKED island! Defeat Green Haven bosses to unlock.`);
                            return;
                          }
                          if (isCurrentHere) {
                            setTravelWarning('You are standing at this Teleporter! Click any blue Unlocked Teleporter to fast-travel.');
                            return;
                          }
                          if (!unlocked) {
                            setWaypoint({ label: s.name, x: s.x, z: s.z });
                            setCam(clampCamera(s.x, s.z, Math.min(cam.spanX, 1650)));
                            setTravelWarning(`Waypoint pinned: ${s.name} (${dir} ${distM}m) — visit on foot to unlock instant travel!`);
                            return;
                          }
                          const atShrine = Boolean(hud.nearbyShrineId);
                          if (!atShrine && travelBalls <= 0) {
                            setTravelWarning('No Travel Balls left! Walk to a Teleporter to travel free, or buy/find a Travel Ball.');
                            return;
                          }
                          onFastTravel(s.id);
                        }}
                        title={
                          islLocked
                            ? `${s.name} (Island Locked)`
                            : isCurrentHere
                            ? `${s.name} (YOU ARE HERE)`
                            : unlocked
                            ? hud.nearbyShrineId
                              ? `${s.name} (Unlocked — Click to Fast-Travel FREE from Teleporter)`
                              : travelBalls > 0
                              ? `${s.name} (Click to Warp — Uses 1 Travel Ball, x${travelBalls} left)`
                              : `${s.name} (Need 1 Travel Ball or stand at a Teleporter)`
                            : `${s.name} (Locked — Click to Pin & Locate)`
                        }
                        style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center group ${
                          islLocked
                            ? 'cursor-not-allowed opacity-65'
                            : isCurrentHere
                            ? 'cursor-default z-25'
                            : unlocked
                            ? 'cursor-pointer z-20'
                            : 'cursor-pointer opacity-90 z-15'
                        }`}
                      >
                        <div
                          className={`relative flex items-center justify-center transition-transform ${
                            isCurrentHere
                              ? 'scale-125 ring-2 ring-emerald-300 bg-emerald-500/35 rounded-full p-1 animate-pulse'
                              : unlocked
                              ? 'group-hover:scale-125'
                              : 'group-hover:scale-115'
                          }`}
                        >
                          {islLocked ? (
                            <div className="w-5 h-5 rounded-full bg-slate-900/90 border border-rose-400/60 flex items-center justify-center">
                              <Lock className="w-2.5 h-2.5 text-rose-300" />
                            </div>
                          ) : (
                            <EagleTeleporterIcon color={iconColor} />
                          )}
                        </div>
                        <span
                          className={`mt-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-semibold whitespace-nowrap border shadow-md ${
                            isCurrentHere
                              ? 'bg-emerald-950/95 border-emerald-300 text-emerald-200 font-extrabold'
                              : islLocked
                              ? 'bg-slate-950/85 border-rose-500/50 text-rose-200'
                              : unlocked
                              ? 'bg-slate-950/92 border-cyan-400/70 text-cyan-200'
                              : 'bg-slate-950/90 border-amber-400/50 text-amber-200'
                          }`}
                        >
                          {s.name}
                          {isCurrentHere ? ' ★ HERE' : islLocked ? ' · Locked' : unlocked ? ' · Travel' : ' · Pin'}
                        </span>
                      </button>
                    );
                  })}

                  {/* Landmarks, Far Buildings, & Area Highlights (progressively reveal on zoom-in!) */}
                  {WORLD_AREA_GUIDES.map((area) => {
                    const isBuilding = area.category === 'building';
                    const isLake = area.category === 'lake';
                    if (isLake && layerFilter === 'lakes') return null; // Already drawn above with droplet icon
                    if (layerFilter === 'teleporters') return null;
                    if (layerFilter === 'lakes' && !isLake) return null;
                    if (layerFilter === 'buildings' && !isBuilding) return null;
                    if (layerFilter === 'landmarks' && area.category !== 'landmark') return null;

                    if (!isFilterActive && !isWorldPosExplored(area.x, area.z, exploredSet)) return null;
                    if (!isFilterActive && layerFilter === 'all' && area.shrineId && !isBuilding && zoomRatio < 1.35) return null;
                    if (!isFilterActive && layerFilter === 'all' && isBuilding && zoomRatio < 1.2) return null;
                    if (isFilterActive && !highlightedAreaIds.has(area.id)) return null;
                    const pt = projectMarker(area.x, area.z);
                    if (!pt.visible) return null;
                    const accentEl =
                      selectedElement !== 'ALL'
                        ? selectedElement
                        : selectedSpeciesId !== 'ALL'
                        ? PAL_SPECIES[selectedSpeciesId]?.element ?? area.elements[0]
                        : area.elements[0];
                    const ringColor = isBuilding ? '#f59e0b' : accentEl ? ELEMENT_COLORS[accentEl] : '#38bdf8';
                    return (
                      <button
                        key={`guide_${area.id}`}
                        type="button"
                        data-map-interactive="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          setWaypoint({ label: area.name, x: area.x, z: area.z });
                          handleFocusArea(area);
                          setGuideOpen(true);
                        }}
                        style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center z-15 cursor-pointer group"
                      >
                        <div
                          className="w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-lg group-hover:scale-120 transition-transform"
                          style={{
                            borderColor: ringColor,
                            backgroundColor: 'rgba(15, 23, 42, 0.85)',
                          }}
                        >
                          {isBuilding ? (
                            <Building2 className="w-3 h-3 text-amber-300" />
                          ) : (
                            <Landmark className="w-3 h-3" style={{ color: ringColor }} />
                          )}
                        </div>
                        {(zoomRatio >= 1.2 || isFilterActive || layerFilter !== 'all') && (
                          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/92 border border-white/25 text-[9px] font-bold text-white whitespace-nowrap shadow">
                            {area.name}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* ALWAYS-VISIBLE "DEVIL" Final Citadel Boss Tower Marker (visible even inside fog-of-war until conquered!) */}
                  {!(hud.defeatedBossCaves ?? []).includes('cave_final_citadel') && (() => {
                    const dp = projectMarker(0, -2220);
                    if (!dp.visible) return null;
                    return (
                      <button
                        type="button"
                        data-map-interactive="true"
                        onClick={() => {
                          if (onSetGpsTarget) {
                            onSetGpsTarget({ name: 'Devil', x: 0, z: -2220, kind: 'Final Citadel Boss Tower' });
                          }
                          setCam((prev) => ({ ...prev, x: 0, z: -2220 }));
                        }}
                        style={{ left: `${dp.leftPct}%`, top: `${dp.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 z-40 flex flex-col items-center cursor-pointer group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-600 via-red-700 to-slate-950 border-2 border-amber-300 shadow-[0_0_20px_rgba(239,68,68,0.9)] flex items-center justify-center group-hover:scale-110 transition">
                          <Crown className="w-4 h-4 text-amber-200" />
                        </div>
                        <span className="mt-0.5 px-2 py-0.5 rounded bg-rose-950/95 border border-amber-300/80 text-[10px] font-black uppercase tracking-wider text-amber-200 whitespace-nowrap shadow">
                          Devil · Lv.40+
                        </span>
                      </button>
                    );
                  })()}

                  {/* Second-Last Boss Gate: Snow Gate Cathedral (always visible until defeated!) */}
                  {!(hud.defeatedBossCaves ?? []).includes('cave_cathedral') && (() => {
                    const gp = projectMarker(0, -1620);
                    if (!gp.visible) return null;
                    return (
                      <button
                        type="button"
                        data-map-interactive="true"
                        onClick={() => {
                          if (onSetGpsTarget) {
                            onSetGpsTarget({ name: 'Snow Gate Cathedral', x: 0, z: -1620, kind: 'Second-Last Boss' });
                          }
                          setCam((prev) => ({ ...prev, x: 0, z: -1620 }));
                        }}
                        style={{ left: `${gp.leftPct}%`, top: `${gp.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-full bg-fuchsia-950/95 border-2 border-fuchsia-400 shadow-[0_0_14px_rgba(232,121,249,0.8)] flex items-center justify-center group-hover:scale-110 transition">
                          <Building2 className="w-3.5 h-3.5 text-fuchsia-200" />
                        </div>
                        <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/95 border border-fuchsia-400/70 text-[9px] font-black text-fuchsia-200 whitespace-nowrap shadow">
                          Snow Gate Boss
                        </span>
                      </button>
                    );
                  })()}

                  {/* Live Google-Maps-Style GPS Route Line from Player to active gpsTarget */}
                  {hud.gpsTarget && (() => {
                    const p1 = projectMarker(hud.playerX, hud.playerZ);
                    const p2 = projectMarker(hud.gpsTarget.x, hud.gpsTarget.z);
                    return (
                      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <line
                          x1={p1.leftPct}
                          y1={p1.topPct}
                          x2={p2.leftPct}
                          y2={p2.topPct}
                          stroke="#facc15"
                          strokeWidth="0.65"
                          strokeDasharray="1.6 1.0"
                        />
                      </svg>
                    );
                  })()}

                  {/* Active Waypoint Pin with Distance & Bearing */}
                  {waypoint && (() => {
                    const wpPt = projectMarker(waypoint.x, waypoint.z);
                    if (!wpPt.visible) return null;
                    const distM = Math.round(Math.hypot(waypoint.x - hud.playerX, waypoint.z - hud.playerZ));
                    const dir = getBearingLabel(waypoint.x - hud.playerX, waypoint.z - hud.playerZ);
                    return (
                      <div
                        style={{ left: `${wpPt.leftPct}%`, top: `${wpPt.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center z-30 animate-bounce"
                      >
                        <span className="px-2 py-0.5 rounded-full bg-rose-600/95 border border-white text-[9.5px] font-extrabold text-white whitespace-nowrap shadow-xl">
                          {waypoint.label} · {dir} {distM}m
                        </span>
                        <Flag className="w-4 h-4 text-rose-400 fill-rose-500 drop-shadow" />
                      </div>
                    );
                  })()}

                  {/* Blue Base Territory Ring around Palbox */}
                  {palboxPt && hud.palboxPos && (() => {
                    const rxPct = (BASE_TERRITORY_RADIUS / cam.spanX) * 100;
                    const ryPct = (BASE_TERRITORY_RADIUS / viewSpanZ) * 100;
                    return (
                      <div
                        style={{
                          left: `${palboxPt.leftPct}%`,
                          top: `${palboxPt.topPct}%`,
                          width: `${rxPct * 2}%`,
                          height: `${ryPct * 2}%`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sky-400/75 bg-sky-400/10 pointer-events-none z-10 shadow-[0_0_24px_rgba(56,189,248,0.28)]"
                      />
                    );
                  })()}

                  {/* Home Base (Palbox) Large Distinct Marker — FREE fast-travel even without a shrine */}
                  {palboxPt && palboxPt.visible && (
                    <button
                      type="button"
                      data-map-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isAtPalbox) {
                          setTravelWarning('You are already at your Base!');
                          return;
                        }
                        if (!hud.nearbyShrineId && travelBalls <= 0) {
                          setTravelWarning('No Travel Balls left! Walk to a Teleporter to travel free home, or buy/find a Travel Ball.');
                          return;
                        }
                        onFastTravel('palbox');
                      }}
                      title={
                        isAtPalbox
                          ? 'HOME BASE (You Are Here)'
                          : hud.nearbyShrineId
                          ? 'HOME BASE — Click to Fast-Travel FREE from Teleporter'
                          : travelBalls > 0
                          ? `HOME BASE — Click to Warp (Uses 1 Travel Ball, x${travelBalls} left)`
                          : 'HOME BASE — Need 1 Travel Ball or stand at a Teleporter'
                      }
                      style={{ left: `${palboxPt.leftPct}%`, top: `${palboxPt.topPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center z-25 ${
                        isAtPalbox ? 'cursor-default' : 'cursor-pointer group'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-2xl border-[3px] flex items-center justify-center shadow-[0_4px_18px_rgba(14,165,233,0.65)] transition-transform ${
                          isAtPalbox
                            ? 'bg-sky-400 border-white text-slate-950 ring-4 ring-sky-200/70'
                            : 'bg-gradient-to-br from-sky-400 to-blue-600 border-white text-white ring-2 ring-sky-300/70 group-hover:scale-115'
                        }`}
                      >
                        <Home className="w-6 h-6 drop-shadow" />
                      </div>
                      <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/95 border border-sky-300/80 text-[10.5px] font-extrabold tracking-wide text-sky-200 whitespace-nowrap shadow-xl">
                        {isAtPalbox ? 'HOME BASE · HERE' : 'HOME BASE · TRAVEL FREE'}
                      </span>
                    </button>
                  )}

                  {/* Dropped Bag Pin */}
                  {hud.deathBeacon && (() => {
                    const bagPt = projectMarker(hud.deathBeacon.x, hud.deathBeacon.z);
                    if (!bagPt.visible) return null;
                    return (
                      <div
                        style={{ left: `${bagPt.leftPct}%`, top: `${bagPt.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                      >
                        <div className="w-3.5 h-3.5 rounded-full bg-yellow-400 border-2 border-slate-950 shadow" />
                        <span className="mt-0.5 px-1 rounded bg-slate-950/90 text-[9px] font-bold text-yellow-300 whitespace-nowrap">
                          Dropped Bag
                        </span>
                      </div>
                    );
                  })()}

                  {/* Player Live Directional Arrow */}
                  {playerPt.visible && (
                    <div
                      style={{
                        left: `${playerPt.leftPct}%`,
                        top: `${playerPt.topPct}%`,
                        transform: `translate(-50%, -50%) rotate(${hud.playerYawDeg}deg)`,
                      }}
                      className="absolute z-30"
                    >
                      <svg width="26" height="26" viewBox="-12 -12 24 24" className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                        <polygon
                          points="0,-10 7,8 0,4 -7,8"
                          fill="#facc15"
                          stroke="#0f172a"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Full-Scroll Non-Blocking Cartography Screen Loader */}
            {!mapLoaded && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3.5 bg-[#d9bf88]/95 text-[#2b1b0a]">
                <div className="w-11 h-11 rounded-full border-4 border-[#785324]/25 border-t-[#7c2d12] animate-spin" />
                <div className="font-display text-base font-bold tracking-wide text-[#2b1b0a]">
                  Unrolling Island Map... {bakePct}%
                </div>
                <div className="w-64 h-2 rounded-full bg-[#b89758] border border-[#785324]/40 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#92400e] to-[#0e7490] transition-all duration-150"
                    style={{ width: `${Math.max(4, bakePct)}%` }}
                  />
                </div>
                <p className="text-xs text-[#4a3116]">Charting coastlines, mountain trails &amp; shrines</p>
              </div>
            )}

            {travelWarning && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-slate-950/95 border border-amber-400/55 text-amber-100 text-xs font-semibold shadow-xl flex items-center gap-2">
                <span>{travelWarning}</span>
                {waypoint && onSetGpsTarget && (
                  <button
                    type="button"
                    onClick={() => onSetGpsTarget({ name: waypoint.label, x: waypoint.x, z: waypoint.z })}
                    className="px-2.5 py-0.5 rounded-full bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-[10.5px] font-black cursor-pointer"
                  >
                    GO (GPS)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTravelWarning(null)}
                  className="text-amber-300 hover:text-white cursor-pointer"
                  aria-label="Dismiss Notice"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Slim Map Legend Bar BELOW the Map Canvas (never covers map pins!) */}
          <div className="hidden sm:flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 px-4 py-1.5 rounded-xl bg-slate-950/90 border border-amber-200/25 text-[10.5px] text-amber-100 shadow-lg shrink-0">
            <span className="flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              Current Shrine
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-cyan-400" />
              Unlocked Shrine (FREE)
            </span>
            <span className="flex items-center gap-1">
              <Home className="w-3 h-3 text-sky-300" />
              Home Base (FREE)
            </span>
            <span className="flex items-center gap-1">
              <Droplets className="w-3 h-3 text-cyan-300" />
              Explored Lakes
            </span>
            <span className="text-slate-500">|</span>
            <span className="text-amber-200/90">
              Explore to expand your map &amp; unlock shrines
            </span>
            {canFastTravel && (
              <span className="flex items-center gap-1 text-cyan-300 font-semibold">
                <Sparkles className="w-3 h-3" />
                Fast-Travel Ready
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
