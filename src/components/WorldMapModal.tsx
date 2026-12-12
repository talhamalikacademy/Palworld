import { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Lock, MapPin, RotateCcw, Shield, Skull, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BiomeKind,
  ELEMENT_COLORS,
  GameHudSnapshot,
  ISLANDS,
  PAL_SPECIES,
  PAL_SPECIES_LIST,
  PalSpeciesId,
  SHRINE_CONFIGS,
  STRANGER_CAMPS,
} from '../types/aether';
import {
  WORLD_MAP_BOUNDS,
  renderWorldTerrainViewport,
  sampleContinentGroundHeight,
  worldToNormalizedMap,
} from '../engine/worldTerrain';
import { CreaturePortrait } from './CreatureArtwork';

interface WorldMapModalProps {
  hud: GameHudSnapshot;
  canFastTravel: boolean;
  initialSpeciesId?: PalSpeciesId | null;
  onFastTravel: (shrineId: string) => void;
  onClose: () => void;
}

const MAP_W = 1120;
const MAP_H = 880;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 4.5;

const CORE_COUNTRY_IDS = new Set([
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

function worldToPct(x: number, z: number): { leftPct: number; topPct: number } {
  const { nx, ny } = worldToNormalizedMap(x, z);
  return { leftPct: nx * 100, topPct: ny * 100 };
}

export function WorldMapModal({
  hud,
  canFastTravel,
  initialSpeciesId = null,
  onFastTravel,
  onClose,
}: WorldMapModalProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [selectedBossId, setSelectedBossId] = useState<string | null>(null);
  const [habitatSpeciesId, setHabitatSpeciesId] = useState<PalSpeciesId | ''>(initialSpeciesId ?? '');

  useEffect(() => {
    if (initialSpeciesId) {
      setHabitatSpeciesId(initialSpeciesId);
    }
  }, [initialSpeciesId]);

  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number; moved: boolean } | null>(
    null
  );

  // Render full connected Wildbound Sea terrain cleanly
  useEffect(() => {
    if (mapCanvasRef.current) {
      renderWorldTerrainViewport(mapCanvasRef.current, MAP_W, MAP_H, 0, 0, WORLD_MAP_BOUNDS.spanX, null);
    }
  }, []);

  const clampPan = (nx: number, ny: number, targetZoom: number) => {
    const el = viewportRef.current;
    if (!el) return { x: nx, y: ny };
    const maxOffsetX = Math.max(80, el.clientWidth * 0.45 * targetZoom);
    const maxOffsetY = Math.max(80, el.clientHeight * 0.45 * targetZoom);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
    };
  };

  const applyZoom = (nextZoomRaw: number, clientX?: number, clientY?: number) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoomRaw.toFixed(2))));
    if (nextZoom === zoom) return;

    const el = viewportRef.current;
    if (el && clientX !== undefined && clientY !== undefined) {
      const rect = el.getBoundingClientRect();
      const cx = clientX - (rect.left + rect.width / 2);
      const cy = clientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / zoom;
      const nx = cx - (cx - pan.x) * ratio;
      const ny = cy - (cy - pan.y) * ratio;
      setPan(clampPan(nx, ny, nextZoom));
    } else {
      const ratio = nextZoom / zoom;
      setPan((prev) => clampPan(prev.x * ratio, prev.y * ratio, nextZoom));
    }
    setZoom(nextZoom);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFocusPlayer = () => {
    const el = viewportRef.current;
    const targetZoom = Math.max(zoom, 2.2);
    if (!el) {
      setZoom(targetZoom);
      return;
    }
    const { nx, ny } = worldToNormalizedMap(hud.playerX, hud.playerZ);
    const targetX = (0.5 - nx) * el.clientWidth * targetZoom;
    const targetY = (0.5 - ny) * el.clientHeight * targetZoom;
    setZoom(targetZoom);
    setPan(clampPan(targetX, targetY, targetZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-map-interactive="true"]')) return;
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    setPan(clampPan(drag.panX + dx, drag.panY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current && !dragStartRef.current.moved) {
      setSelectedBossId(null);
    }
    dragStartRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const campsToShow = useMemo(() => {
    if (hud.strangerCamps.length > 0) return hud.strangerCamps;
    return STRANGER_CAMPS.map((c) => ({
      id: c.id,
      name: c.name,
      x: c.x,
      z: c.z,
      opened: hud.openedJails.includes(c.id),
      guardsAlive: c.guardCount,
      rewardSpeciesId: c.rewardSpeciesId,
    }));
  }, [hud.strangerCamps, hud.openedJails]);

  const sortedAlphaBosses = useMemo(
    () => [...hud.alphaPositions].sort((a, b) => b.powerScore - a.powerScore),
    [hud.alphaPositions]
  );

  const selectedBoss = useMemo(
    () => sortedAlphaBosses.find((b) => b.id === selectedBossId) ?? null,
    [sortedAlphaBosses, selectedBossId]
  );

  const habitatSpec = habitatSpeciesId ? PAL_SPECIES[habitatSpeciesId] : null;

  const habitatSpawnDots = useMemo(() => {
    if (!habitatSpec) return [] as { key: string; leftPct: number; topPct: number; color: string; title: string }[];
    const allowedBiomes = new Set<BiomeKind>();
    for (const hId of habitatSpec.habitats) {
      const found = ISLANDS.find((isl) => isl.id === hId);
      if (found) allowedBiomes.add(found.biomeKind);
    }
    const nocturnalOnly = Boolean(
      habitatSpec.nocturnal || habitatSpec.element === 'Dark' || habitatSpec.secondaryElement === 'Dark'
    );
    const matchingIslands = ISLANDS.filter((isl) => {
      if (habitatSpec.habitats.includes(isl.id)) return true;
      // Match outer islands of the same elemental biome only (never starter emerald unless in habitats)
      return allowedBiomes.has(isl.biomeKind);
    });

    const dots: { key: string; leftPct: number; topPct: number; color: string; title: string }[] = [];
    for (const isl of matchingIslands) {
      const rings = isl.radius >= 900 ? [-0.62, -0.31, 0, 0.31, 0.62] : [-0.46, 0, 0.46];
      let idx = 0;
      for (const gx of rings) {
        for (const gz of rings) {
          if (gx * gx + gz * gz > 0.68) continue;
          const wx = isl.centerX + gx * isl.radius * 0.85;
          const wz = isl.centerZ + gz * isl.radius * 0.85;
          const th = sampleContinentGroundHeight(wx, wz);
          // Allow shoreline & shallow water edges for Water/Frost creatures, land for others
          if (th < (habitatSpec.element === 'Water' ? -1.4 : 0.1)) continue;
          const pt = worldToPct(wx, wz);
          const schedule = nocturnalOnly
            ? 'Night'
            : idx % 7 === 0 && isl.biomeKind === 'frost'
            ? 'Night'
            : idx % 9 === 0 && isl.biomeKind === 'zephyr'
            ? 'Day'
            : 'Day & Night';
          const color =
            schedule === 'Day' ? '#f97316' : schedule === 'Night' ? '#38bdf8' : '#4ade80';
          dots.push({
            key: `${isl.id}_${idx}`,
            leftPct: pt.leftPct,
            topPct: pt.topPct,
            color,
            title: `${habitatSpec.name} · ${isl.name} (${schedule})`,
          });
          idx++;
        }
      }
    }
    return dots;
  }, [habitatSpec]);

  const playerPt = worldToPct(hud.playerX, hud.playerZ);
  const palboxPt = hud.palboxPos ? worldToPct(hud.palboxPos.x, hud.palboxPos.z) : null;
  const invScale = 1 / Math.pow(zoom, 0.72);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-2 sm:p-4">
      <div className="w-full max-w-[96vw] h-[94vh] bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Clean Compact Map Top Header + Zoom Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-950 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-white whitespace-nowrap">
              WILDBOUND · Wildbound Sea Map
            </h2>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-300 font-mono-num">
              <span>{hud.currentIsland.name}</span>
              <span className="text-slate-600">·</span>
              <span>Stage {hud.currentStage}/4</span>
              <span className="text-slate-600">·</span>
              <span>({Math.round(hud.playerX)}, {Math.round(hud.playerZ)})</span>
              <span className="text-slate-600">·</span>
              <span className={canFastTravel ? 'text-amber-300 font-semibold' : 'text-sky-300 font-semibold'}>
                {canFastTravel ? 'Fast-Travel Ready' : 'View Only'}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-white/15 rounded-lg px-2 py-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <select
                value={habitatSpeciesId}
                onChange={(e) => setHabitatSpeciesId((e.target.value as PalSpeciesId) || '')}
                aria-label="Filter Species Habitat"
                className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer max-w-[165px]"
              >
                <option value="" className="bg-slate-900 text-slate-300">
                  Habitat Overlay: Off
                </option>
                {PAL_SPECIES_LIST.map((sp) => (
                  <option key={sp.id} value={sp.id} className="bg-slate-900 text-white">
                    {sp.name} ({sp.element})
                  </option>
                ))}
              </select>
            </div>
            {!canFastTravel && (
              <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200 whitespace-nowrap shrink-0">
                <Lock className="w-3 h-3 text-amber-300" />
                Walk to Waystone or Camp Beacon [F] to Travel
              </span>
            )}
            <button
              type="button"
              onClick={handleFocusPlayer}
              title="Center on Player"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LocateFixed className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden sm:inline">Me</span>
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.35)}
              title="Zoom Out (Smaller Map)"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer shrink-0"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="w-12 text-center text-xs font-mono-num font-bold text-amber-300 shrink-0">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.35)}
              title="Zoom In (Bigger Map)"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer shrink-0"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset Map Size"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              aria-label="Reset View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-100 cursor-pointer shrink-0 ml-1"
              aria-label="Close World Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Rescue Stages Tracker Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 bg-slate-900/95 border-b border-white/10 text-[11px] shrink-0">
          <div className="flex items-center gap-2 font-mono-num text-slate-300">
            <span className="font-semibold text-amber-300">Rescue Mission:</span>
            <span>Stage 1 Dark Jungle</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-200">
              Friends Saved {hud.kidnappedFriends.filter((f) => f.rescued).length}/{hud.kidnappedFriends.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {hud.kidnappedFriends.map((fr) => (
              <span
                key={fr.id}
                className={`font-mono-num ${fr.rescued ? 'text-emerald-300 font-semibold' : 'text-rose-300'}`}
              >
                Stage {fr.stage}: {fr.name} ({fr.locationLabel}) — {fr.rescued ? 'Saved' : 'Kidnapped'}
              </span>
            ))}
          </div>
        </div>

        {/* Full-Bleed Zoomable & Pannable Wildbound Map Stage */}
        <div
          ref={viewportRef}
          onWheel={(e) => {
            e.preventDefault();
            const step = e.deltaY < 0 ? 0.25 : -0.25;
            applyZoom(zoom + step, e.clientX, e.clientY);
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative flex-1 bg-[#061826] overflow-hidden select-none touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Shared Transform Layer so Terrain + Icons Zoom & Pan in Lockstep */}
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <div className="relative h-full max-h-full aspect-[1120/880] max-w-full">
              <canvas
                ref={mapCanvasRef}
                width={MAP_W}
                height={MAP_H}
                className="w-full h-full block rounded-lg shadow-2xl"
              />

              {/* Overlay Marker Stage (Pointer-Enabled Only on Interactive Badges) */}
              <div className="absolute inset-0">
                {/* Selected Species Habitat Spawn Distribution Dots */}
                {habitatSpawnDots.map((dot) => (
                  <div
                    key={dot.key}
                    title={dot.title}
                    style={{
                      left: `${dot.leftPct}%`,
                      top: `${dot.topPct}%`,
                      backgroundColor: dot.color,
                      transform: `translate(-50%, -50%) scale(${invScale})`,
                    }}
                    className="absolute pointer-events-none w-2 h-2 rounded-full border border-slate-950/90 shadow-[0_0_5px_rgba(0,0,0,0.9)]"
                  />
                ))}

                {/* Core Continent / Region Labels (full archipelago visible cleanly) */}
                {ISLANDS.map((isl) => {
                  const isCore = CORE_COUNTRY_IDS.has(isl.id);
                  const isCurrent = isl.id === hud.currentIsland.id;
                  if (!isCore && !isCurrent && zoom < 1.85) return null;
                  const pt = worldToPct(isl.centerX, isl.centerZ);
                  return (
                    <div
                      key={isl.id}
                      style={{
                        left: `${pt.leftPct}%`,
                        top: `${pt.topPct}%`,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                      }}
                      className="absolute pointer-events-none text-center whitespace-nowrap"
                    >
                      <span
                        className={`font-display font-bold tracking-tight drop-shadow-[0_2px_3px_rgba(2,6,23,0.95)] ${
                          isCurrent
                            ? 'text-[11px] text-amber-300'
                            : isCore
                            ? 'text-[10.5px] text-slate-100/95'
                            : 'text-[9px] text-slate-200/85'
                        }`}
                      >
                        {isl.name}
                      </span>
                    </div>
                  );
                })}

                {/* Fast-Travel Stations */}
                {SHRINE_CONFIGS.map((s) => {
                  const unlocked = hud.discoveredShrines.includes(s.id);
                  const clickable = canFastTravel && unlocked;
                  const pt = worldToPct(s.x, s.z);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-map-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (clickable) onFastTravel(s.id);
                      }}
                      title={`${s.name} ${unlocked ? (canFastTravel ? '(Click to Fast Travel)' : '(Discovered)') : '(Undiscovered)'}`}
                      style={{
                        left: `${pt.leftPct}%`,
                        top: `${pt.topPct}%`,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                      }}
                      className={`absolute pointer-events-auto flex items-center justify-center rounded-full border transition-transform ${
                        unlocked
                          ? 'w-5 h-5 bg-sky-500/95 border-white text-white shadow-md hover:scale-110'
                          : 'w-3 h-3 bg-slate-900/85 border-slate-400/70 text-slate-400'
                      } ${clickable ? 'cursor-pointer ring-2 ring-amber-300/70' : 'cursor-default'}`}
                    >
                      {unlocked && <Sparkles className="w-2.5 h-2.5 text-amber-200" />}
                    </button>
                  );
                })}

                {/* Stranger Jail Camps */}
                {campsToShow.map((camp) => {
                  const pt = worldToPct(camp.x, camp.z);
                  return (
                    <div
                      key={camp.id}
                      title={`${camp.name} · ${camp.opened ? 'Jail Freed' : `${camp.guardsAlive} Guards`}`}
                      style={{
                        left: `${pt.leftPct}%`,
                        top: `${pt.topPct}%`,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                      }}
                      className="absolute pointer-events-none flex flex-col items-center"
                    >
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center shadow ${
                          camp.opened
                            ? 'bg-emerald-600 border-emerald-200 text-white'
                            : 'bg-rose-700 border-rose-200 text-white'
                        }`}
                      >
                        <Shield className="w-2.5 h-2.5" />
                      </div>
                    </div>
                  );
                })}

                {/* Heavy / Alpha Boss Beast Markers */}
                {sortedAlphaBosses.map((boss) => {
                  const pt = worldToPct(boss.x, boss.z);
                  const sp = PAL_SPECIES[boss.speciesId];
                  const isSelected = selectedBossId === boss.id;
                  const elemColor = ELEMENT_COLORS[sp.element] ?? '#f97316';
                  return (
                    <button
                      key={boss.id}
                      type="button"
                      data-map-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBossId(isSelected ? null : boss.id);
                      }}
                      title={`${boss.name} · Lv.${boss.level} · Power ${boss.powerScore}`}
                      style={{
                        left: `${pt.leftPct}%`,
                        top: `${pt.topPct}%`,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                      }}
                      className={`absolute pointer-events-auto flex flex-col items-center group cursor-pointer ${
                        boss.defeated ? 'opacity-40' : 'opacity-100'
                      }`}
                    >
                      <div
                        className={`relative rounded-full p-0.5 shadow-lg transition-transform group-hover:scale-110 ${
                          isSelected ? 'ring-2 ring-amber-300 scale-110' : ''
                        }`}
                        style={{
                          backgroundColor: '#020617',
                          border: `2px solid ${boss.defeated ? '#64748b' : elemColor}`,
                        }}
                      >
                        <CreaturePortrait speciesId={boss.speciesId} size={26} />
                        <span className="absolute -top-1.5 -right-2 px-1 py-0 rounded bg-slate-950 border border-white/25 text-[8px] font-mono-num font-bold text-amber-300 leading-tight">
                          Lv{boss.level}
                        </span>
                      </div>
                      <span className="mt-0.5 px-1.5 py-0 rounded bg-slate-950/90 border border-white/15 text-[8.5px] font-mono-num font-bold text-white whitespace-nowrap shadow">
                        {sp.name} · <span className="text-rose-300">PWR {boss.powerScore}</span>
                      </span>
                    </button>
                  );
                })}

                {/* Camp Beacon Marker */}
                {palboxPt && (
                  <button
                    type="button"
                    data-map-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canFastTravel) onFastTravel('palbox');
                    }}
                    style={{
                      left: `${palboxPt.leftPct}%`,
                      top: `${palboxPt.topPct}%`,
                      transform: `translate(-50%, -50%) scale(${invScale})`,
                    }}
                    className={`absolute pointer-events-auto flex flex-col items-center ${
                      canFastTravel ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="w-5 h-5 rounded-md bg-sky-500 border-2 border-white shadow-lg flex items-center justify-center text-[10px] font-bold text-slate-950">
                      C
                    </div>
                    <span className="mt-0.5 px-1.5 rounded bg-slate-950/90 text-[9px] font-semibold text-sky-300 whitespace-nowrap">
                      Camp Beacon
                    </span>
                  </button>
                )}

                {/* Dropped Bag */}
                {hud.deathBeacon && (
                  <div
                    style={{
                      left: `${worldToPct(hud.deathBeacon.x, hud.deathBeacon.z).leftPct}%`,
                      top: `${worldToPct(hud.deathBeacon.x, hud.deathBeacon.z).topPct}%`,
                      transform: `translate(-50%, -50%) scale(${invScale})`,
                    }}
                    className="absolute pointer-events-none flex flex-col items-center"
                  >
                    <div className="w-4 h-4 rounded-full bg-yellow-400 border-2 border-slate-950" />
                    <span className="text-[8.5px] font-bold text-yellow-300 drop-shadow-[0_1px_2px_#020617] whitespace-nowrap">
                      Dropped Bag
                    </span>
                  </div>
                )}

                {/* Player Live Arrow */}
                <div
                  style={{
                    left: `${playerPt.leftPct}%`,
                    top: `${playerPt.topPct}%`,
                    transform: `translate(-50%, -50%) scale(${invScale}) rotate(${hud.playerYawDeg}deg)`,
                  }}
                  className="absolute pointer-events-none"
                >
                  <svg width="20" height="20" viewBox="-10 -10 20 20">
                    <polygon points="0,-8 6,6 0,3 -6,6" fill="#ffffff" stroke="#020617" strokeWidth="1.8" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Bottom-Left Cards: Species Habitat Legend & Boss Inspector */}
          <div className="absolute bottom-3 left-3 z-10 flex flex-col gap-2.5 max-w-xs">
            {habitatSpec && (
              <div
                data-map-interactive="true"
                className="bg-slate-950/95 border border-white/15 rounded-xl p-3 shadow-2xl space-y-2.5 min-w-[205px]"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <CreaturePortrait speciesId={habitatSpec.id} size={30} className="shrink-0" />
                    <span className="font-display text-sm font-bold text-white truncate">
                      {habitatSpec.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHabitatSpeciesId('')}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Clear Habitat Filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] shrink-0" />
                    <span>Day &amp; Night</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f97316] shrink-0" />
                    <span>Day</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] shrink-0" />
                    <span>Night</span>
                  </div>
                </div>
              </div>
            )}

            {selectedBoss && (
              <div
                data-map-interactive="true"
                className="bg-slate-950/95 border border-white/20 rounded-xl p-3 shadow-2xl flex items-center gap-3"
              >
                <CreaturePortrait speciesId={selectedBoss.speciesId} size={46} className="shrink-0" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white truncate">{selectedBoss.name}</span>
                    <span
                      className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-white/15 shrink-0"
                      style={{ color: ELEMENT_COLORS[PAL_SPECIES[selectedBoss.speciesId].element] }}
                    >
                      {PAL_SPECIES[selectedBoss.speciesId].element.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono-num text-slate-300">
                    <span className="text-amber-300 font-bold">Lv.{selectedBoss.level}</span>
                    <span>·</span>
                    <span>HP {selectedBoss.hp}/{selectedBoss.maxHp}</span>
                    <span>·</span>
                    <span>ATK {selectedBoss.attack}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-rose-300 font-bold flex items-center gap-1">
                      <Skull className="w-3 h-3" /> Power {selectedBoss.powerScore}
                    </span>
                    <span className={selectedBoss.defeated ? 'text-slate-400' : 'text-emerald-300 font-semibold'}>
                      {selectedBoss.defeated ? 'Defeated' : 'Active Boss'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBossId(null)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer self-start"
                  aria-label="Close Boss Details"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Subtle Bottom-Right Controls Hint */}
          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/10 text-[11px] text-slate-300 pointer-events-none">
            Scroll to Zoom · Drag to Pan · Click Boss for Power Stats
          </div>
        </div>
      </div>
    </div>
  );
}
