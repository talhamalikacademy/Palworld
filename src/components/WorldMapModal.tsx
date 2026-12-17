import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Globe,
  Home,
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
  ELEMENT_COLORS,
  ELEMENT_ORDER,
  ElementType,
  GameHudSnapshot,
  ISLANDS,
  PAL_SPECIES,
  PAL_SPECIES_LIST,
  PalSpeciesId,
  SHRINE_CONFIGS,
  isIslandLocked,
} from '../types/aether';
import { WORLD_AREA_GUIDES, WorldAreaGuide, getAreasForElement, getAreasForSpecies } from '../data/worldGuide';
import {
  SAKURA_MAP_BOUNDS,
  WORLD_MAP_BOUNDS,
  ensureWorldMapBakedAsync,
  getWorldMapBakeProgress,
  isWorldMapBaked,
  renderWorldTerrainHdZoomAsync,
  renderWorldTerrainViewport,
} from '../engine/worldTerrain';

interface WorldMapModalProps {
  hud: GameHudSnapshot;
  canFastTravel?: boolean;
  initialSpeciesId?: PalSpeciesId | null;
  onFastTravel: (shrineId: string) => void;
  onClose: () => void;
}

const MAP_W = 1680;
const MAP_H = 1320;
const ASPECT_H_OVER_W = MAP_H / MAP_W;
const MIN_SPAN_X = 520;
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
  onClose,
}: WorldMapModalProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Default camera matches Sakurajima starter island framing (or focuses highlighted Pal area if opened from Beastdex)
  const [cam, setCam] = useState(() => {
    if (initialSpeciesId) {
      const areas = getAreasForSpecies(initialSpeciesId);
      if (areas.length > 0) {
        return { x: areas[0].x, z: areas[0].z, spanX: 2400 };
      }
    }
    return {
      x: Number(SAKURA_MAP_BOUNDS.centerX),
      z: Number(SAKURA_MAP_BOUNDS.centerZ),
      spanX: Number(SAKURA_MAP_BOUNDS.spanX),
    };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [unrolled, setUnrolled] = useState(false);
  const [travelWarning, setTravelWarning] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(() => isWorldMapBaked());
  const [bakePct, setBakePct] = useState(() => getWorldMapBakeProgress());

  const [guideOpen, setGuideOpen] = useState<boolean>(() => Boolean(initialSpeciesId));
  const [selectedElement, setSelectedElement] = useState<ElementType | 'ALL'>('ALL');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<PalSpeciesId | 'ALL'>(
    () => initialSpeciesId ?? 'ALL'
  );
  const [areaSearch, setAreaSearch] = useState('');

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
    const q = areaSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((area) => {
      const islName = ISLANDS.find((i) => i.id === area.islandId)?.name.toLowerCase() ?? '';
      const palHit = area.palIds.some((pid) => PAL_SPECIES[pid]?.name.toLowerCase().includes(q));
      const elHit = area.elements.some((el) => el.toLowerCase().includes(q));
      return (
        area.name.toLowerCase().includes(q) ||
        area.kind.toLowerCase().includes(q) ||
        islName.includes(q) ||
        palHit ||
        elHit
      );
    });
  }, [areaSearch, selectedElement, selectedSpeciesId]);

  const highlightedAreaIds = useMemo(
    () => new Set(matchingAreas.map((a) => a.id)),
    [matchingAreas]
  );
  const isFilterActive =
    selectedElement !== 'ALL' || selectedSpeciesId !== 'ALL' || areaSearch.trim().length > 0;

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
    setCam((prev) => clampCamera(hud.playerX, hud.playerZ, Math.min(prev.spanX, 1500)));
  }, [clampCamera, hud.playerX, hud.playerZ]);

  const handleFocusArea = useCallback(
    (area: WorldAreaGuide) => {
      setCam(clampCamera(area.x, area.z, area.radius > 500 ? 3200 : 1450));
    },
    [clampCamera]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/55 px-1 sm:px-4 py-2 select-none overflow-hidden">
      {/* First-Person Held-in-Both-Hands Animated Unfolding Map Stage (zero external box) */}
      <div
        className={`relative flex-1 w-full max-w-[1340px] flex items-center justify-center min-h-0 transition-all duration-300 ease-out origin-bottom ${
          unrolled ? 'opacity-100 scale-100 scale-x-100 translate-y-0' : 'opacity-0 scale-75 scale-x-50 translate-y-16'
        }`}
      >
        {/* Left Hand & Forearm Gripping Left Map Edge */}
        <div className="pointer-events-none absolute -left-2 sm:left-0 lg:left-2 bottom-0 z-30 flex items-end">
          <ExplorerHandGrip side="left" />
        </div>

        {/* Right Hand & Forearm Gripping Right Map Edge */}
        <div className="pointer-events-none absolute -right-2 sm:right-0 lg:right-2 bottom-0 z-30 flex items-end">
          <ExplorerHandGrip side="right" />
        </div>

        {/* Center Unfolded Ultra-HD Map Sheet */}
        <div className="relative z-10 h-full max-h-[92vh] w-full max-w-[1220px] flex items-center justify-center px-5 sm:px-14 md:px-20">
          <div className="relative w-full h-full flex items-center justify-center">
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
              className={`relative h-full max-h-full aspect-[1680/1320] max-w-full rounded-md border-[6px] border-[#d6be8a] ring-1 ring-amber-950/75 shadow-[0_28px_80px_rgba(0,0,0,0.85)] touch-none overflow-hidden bg-[#0c3b5c] ${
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
                  {/* Region Names & Locked Island Padlocks */}
                  {ISLANDS.map((isl) => {
                    const isCore = CORE_ISLAND_IDS.has(isl.id);
                    if (!isCore && zoomRatio < 1.35) return null;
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

                  {/* Fast-Travel Teleporters */}
                  {SHRINE_CONFIGS.map((s) => {
                    const pt = projectMarker(s.x, s.z);
                    if (!pt.visible) return null;
                    const islLocked = isIslandLocked(s.islandId, hud.defeatedBossCaves ?? []);
                    const unlocked = !islLocked && hud.discoveredShrines.includes(s.id);
                    const isCurrentHere =
                      hud.nearbyShrineId === s.id ||
                      Math.hypot(s.x - hud.playerX, s.z - hud.playerZ) < 16;

                    const iconColor = islLocked
                      ? '#475569'
                      : isCurrentHere
                      ? '#34d399'
                      : unlocked
                      ? '#38bdf8'
                      : '#94a3b8';

                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-map-interactive="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (islLocked) {
                            setTravelWarning(`${s.name} is on a LOCKED island! Defeat Green Haven bosses first.`);
                            return;
                          }
                          if (isCurrentHere) {
                            setTravelWarning('You are currently standing at this Teleporter!');
                            return;
                          }
                          if (!unlocked) {
                            setTravelWarning(`${s.name} is undiscovered — walk near it first to unlock.`);
                            return;
                          }
                          if (hud.discoveredShrines.length < 2) {
                            setTravelWarning('Unlock at least 2 Teleporters before fast-traveling!');
                            return;
                          }
                          if (travelBalls <= 0) {
                            setTravelWarning('Craft a Travel Ball [X] to Fast-Travel!');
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
                            ? `${s.name} (Click to Fast-Travel)`
                            : `${s.name} (Undiscovered)`
                        }
                        style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center group ${
                          islLocked
                            ? 'cursor-not-allowed opacity-55'
                            : isCurrentHere
                            ? 'cursor-not-allowed z-25'
                            : unlocked
                            ? 'cursor-pointer z-15'
                            : 'cursor-default opacity-80'
                        }`}
                      >
                        <div
                          className={`relative flex items-center justify-center transition-transform ${
                            isCurrentHere
                              ? 'scale-125 ring-2 ring-emerald-300 bg-emerald-500/35 rounded-full p-1 animate-pulse'
                              : unlocked
                              ? 'group-hover:scale-125'
                              : ''
                          }`}
                        >
                          {islLocked ? (
                            <div className="w-5 h-5 rounded-full bg-slate-900/90 border border-rose-400/50 flex items-center justify-center">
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
                              ? 'bg-slate-950/80 border-rose-500/40 text-rose-200/80'
                              : unlocked
                              ? 'bg-slate-950/90 border-cyan-400/55 text-cyan-200'
                              : 'bg-slate-950/85 border-slate-600/60 text-slate-300'
                          }`}
                        >
                          {s.name}
                          {isCurrentHere ? ' ★ YOU ARE HERE' : islLocked ? ' · Locked' : !unlocked ? ' · Explore' : ''}
                        </span>
                      </button>
                    );
                  })}

                  {/* Element & Area Highlight Rings (shown when filtering by Element, Pal, or Area search) */}
                  {WORLD_AREA_GUIDES.map((area) => {
                    if (!isFilterActive && area.shrineId) return null;
                    if (isFilterActive && !highlightedAreaIds.has(area.id)) return null;
                    const pt = projectMarker(area.x, area.z);
                    if (!pt.visible) return null;
                    const accentEl =
                      selectedElement !== 'ALL'
                        ? selectedElement
                        : selectedSpeciesId !== 'ALL'
                        ? PAL_SPECIES[selectedSpeciesId]?.element ?? area.elements[0]
                        : area.elements[0];
                    const ringColor = accentEl ? ELEMENT_COLORS[accentEl] : '#38bdf8';
                    return (
                      <button
                        key={`guide_${area.id}`}
                        type="button"
                        data-map-interactive="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFocusArea(area);
                          setGuideOpen(true);
                        }}
                        style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center z-20 cursor-pointer group"
                      >
                        <div
                          className="w-7 h-7 rounded-full border-2 animate-pulse flex items-center justify-center shadow-lg"
                          style={{
                            borderColor: ringColor,
                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                          }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: ringColor }}
                          />
                        </div>
                        <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/92 border border-white/25 text-[9.5px] font-bold text-white whitespace-nowrap shadow">
                          {area.name} · {area.elements.slice(0, 2).join('/')}
                        </span>
                      </button>
                    );
                  })}

                  {/* Home Base (Palbox) Diamond Marker */}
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
                        if (travelBalls <= 0) {
                          setTravelWarning('Craft a Travel Ball [X] to Fast-Travel to your Base!');
                          return;
                        }
                        onFastTravel('palbox');
                      }}
                      title={isAtPalbox ? 'Your Base (Here)' : 'Your Base (Click to Fast-Travel Home)'}
                      style={{ left: `${palboxPt.leftPct}%`, top: `${palboxPt.topPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center z-15 ${
                        isAtPalbox ? 'cursor-not-allowed' : 'cursor-pointer group'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rotate-45 rounded-sm border-2 flex items-center justify-center shadow-lg transition-transform ${
                          isAtPalbox
                            ? 'bg-amber-400 border-white text-slate-950 ring-2 ring-amber-200'
                            : 'bg-emerald-500 border-white text-slate-950 group-hover:scale-115'
                        }`}
                      >
                        <Home className="w-3.5 h-3.5 -rotate-45" />
                      </div>
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/95 border border-emerald-400/50 text-[9.5px] font-bold text-emerald-200 whitespace-nowrap shadow">
                        {isAtPalbox ? 'Home Base · Here' : 'Home Base'}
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

            {/* On-Map Corner Info Badge + Element & Area Guide Toggle (Top-Left directly on Parchment) */}
            <div
              data-map-interactive="true"
              className="absolute top-2.5 left-2.5 z-25 flex flex-col items-start gap-1.5 max-w-[calc(100%-260px)]"
            >
              <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950/92 border border-amber-200/30 text-[11px] text-amber-100 shadow-lg">
                <span className="font-bold text-amber-300">
                  {hud.currentArea ? `${hud.currentArea.name} (${hud.currentIsland.name})` : hud.currentIsland.name}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-mono-num text-slate-200">
                  {Math.round(hud.playerX)}, {Math.round(hud.playerZ)}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-semibold text-cyan-300">
                  Shrines {hud.discoveredShrines.length}/{SHRINE_CONFIGS.length}
                </span>
                <span className="text-slate-400">·</span>
                <span className={travelBalls > 0 ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}>
                  Travel Balls {travelBalls}
                </span>
                <button
                  type="button"
                  onClick={() => setGuideOpen((v) => !v)}
                  className={`ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold cursor-pointer border transition-colors ${
                    guideOpen || isFilterActive
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                      : 'bg-slate-800/95 text-cyan-200 border-cyan-400/40 hover:bg-slate-700'
                  }`}
                >
                  <Compass className="w-3 h-3" />
                  <span>{guideOpen ? 'Hide Element Guide' : 'Find Elements & Pets'}</span>
                </button>
              </div>

              {/* Quick Element Filter Strip */}
              <div className="flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/92 border border-white/15 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedElement('ALL');
                    setSelectedSpeciesId('ALL');
                  }}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold cursor-pointer transition-colors ${
                    selectedElement === 'ALL' && selectedSpeciesId === 'ALL'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  All
                </button>
                {ELEMENT_ORDER.map((el) => {
                  const active = selectedElement === el && selectedSpeciesId === 'ALL';
                  return (
                    <button
                      key={el}
                      type="button"
                      onClick={() => {
                        setSelectedSpeciesId('ALL');
                        setSelectedElement(active ? 'ALL' : el);
                        if (!active) setGuideOpen(true);
                      }}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer border transition-colors ${
                        active
                          ? 'bg-white text-slate-950 border-white font-bold'
                          : 'bg-slate-900/90 text-slate-200 border-white/15 hover:bg-slate-800'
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

              {/* Collapsible Area & Element Locator Drawer */}
              {guideOpen && (
                <div className="w-[330px] max-w-[85vw] max-h-[56vh] flex flex-col bg-slate-950/96 border border-cyan-400/35 rounded-xl shadow-2xl overflow-hidden">
                  <div className="p-2 border-b border-white/10 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={areaSearch}
                          onChange={(e) => setAreaSearch(e.target.value)}
                          placeholder="Search area, village, or pet..."
                          className="w-full pl-7 pr-2 py-1 rounded bg-slate-900 border border-white/15 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                        />
                      </div>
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
                        className="max-w-[125px] px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-400"
                      >
                        <option value="ALL">Any Pet</option>
                        {PAL_SPECIES_LIST.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-300 px-0.5">
                      <span>
                        {selectedSpeciesId !== 'ALL'
                          ? `Where to find ${PAL_SPECIES[selectedSpeciesId]?.name}:`
                          : selectedElement !== 'ALL'
                          ? `${selectedElement} Areas (${matchingAreas.length})`
                          : `All Areas & Villages (${matchingAreas.length})`}
                      </span>
                      {isFilterActive && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedElement('ALL');
                            setSelectedSpeciesId('ALL');
                            setAreaSearch('');
                          }}
                          className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                        >
                          Clear Filter
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-white/8 p-1.5 space-y-1">
                    {matchingAreas.map((area) => {
                      const isl = ISLANDS.find((i) => i.id === area.islandId);
                      const islLocked = isIslandLocked(area.islandId, hud.defeatedBossCaves ?? []);
                      const distM = Math.round(Math.hypot(area.x - hud.playerX, area.z - hud.playerZ));
                      return (
                        <div
                          key={area.id}
                          className="p-2 rounded-lg bg-slate-900/85 hover:bg-slate-800/90 border border-white/8 space-y-1 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">{area.name}</span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-white/10 shrink-0">
                                  {area.kind}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                                <span className={islLocked ? 'text-rose-300 font-semibold' : 'text-emerald-300'}>
                                  {isl?.name}
                                  {islLocked ? ' (Locked)' : ''}
                                </span>
                                <span>·</span>
                                <span>Lv.{area.levelRange[0]}-{area.levelRange[1]}</span>
                                <span>·</span>
                                <span className="font-mono-num text-amber-200">{distM}m away</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleFocusArea(area)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-[10px] font-bold text-cyan-200 cursor-pointer shrink-0"
                            >
                              <MapPin className="w-3 h-3" />
                              View
                            </button>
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
                        No matching areas found. Try clearing the search filter.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* On-Map Shortcut Controls Directly on Top-Right Corner */}
            <div
              data-map-interactive="true"
              className="absolute top-2.5 right-2.5 z-20 flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/90 border border-amber-200/30 shadow-lg"
            >
              <button
                type="button"
                onClick={handleFocusPlayer}
                title="Center on Player [1]"
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3 text-amber-300" />
                <span>[1] Me</span>
              </button>
              <button
                type="button"
                onClick={handleFocusSakura}
                title="Green Haven Island [2]"
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 text-emerald-300" />
                <span>[2] Haven</span>
              </button>
              <button
                type="button"
                onClick={handleFocusFullWorld}
                title="Full World [3]"
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                <Globe className="w-3 h-3 text-cyan-300" />
                <span>[3] World</span>
              </button>
              <button
                type="button"
                onClick={() => applyZoomFactor(1.32)}
                title="Zoom Out [-]"
                aria-label="Zoom Out"
                className="px-1.5 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-amber-100 text-[11px] font-semibold cursor-pointer"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <span className="w-9 text-center text-[11px] font-mono-num font-bold text-amber-200 tabular-nums">
                {zoomRatio.toFixed(1)}x
              </span>
              <button
                type="button"
                onClick={() => applyZoomFactor(0.75)}
                title="Zoom In [+]"
                aria-label="Zoom In"
                className="px-1.5 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-amber-100 text-[11px] font-semibold cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close Map [M / Esc]"
                aria-label="Close Map"
                className="flex items-center gap-1 px-2 py-1 rounded bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer ml-0.5"
              >
                <X className="w-3 h-3" />
                <span className="hidden sm:inline">[M]</span>
              </button>
            </div>

            {/* Compact Map Legend & Key Shortcuts Bar directly on Parchment */}
            <div className="hidden sm:flex items-center gap-3 absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-slate-950/90 border border-amber-200/30 text-[10.5px] text-amber-100 shadow-lg pointer-events-none whitespace-nowrap">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                Current Shrine
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-cyan-400" />
                Unlocked
              </span>
              <span className="flex items-center gap-1">
                <Lock className="w-2.5 h-2.5 text-rose-300" />
                Locked Island
              </span>
              <span className="text-slate-400">|</span>
              <span className="text-amber-200/90">
                Scroll: Zoom · Drag: Pan · [+/-] Zoom · [M]: Close
              </span>
              {travelBalls > 0 && canFastTravel && (
                <span className="flex items-center gap-1 text-cyan-300 font-semibold">
                  <Sparkles className="w-3 h-3" />
                  Click Shrine to Warp
                </span>
              )}
            </div>

            {travelWarning && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-slate-950/95 border border-amber-400/55 text-amber-100 text-xs font-semibold shadow-xl flex items-center gap-2">
                <span>{travelWarning}</span>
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
        </div>
      </div>
    </div>
  );
}
