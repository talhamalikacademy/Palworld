import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';
import { OfflineIndicator } from './hooks/usePWA';
import {
  Backpack,
  BookOpen,
  Hammer,
  LogOut,
  Map as MapIcon,
  Mic,
  Play,
  Save,
  Settings,
  Sparkles,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { VoiceChat, useVoiceChat } from './services/VoiceChatService';
import type { AetherGameEngine } from './engine/AetherGameEngine';

const GameHud = lazy(() => import('./components/GameHud').then((m) => ({ default: m.GameHud })));
const WorldMapModal = lazy(() => import('./components/WorldMapModal').then((m) => ({ default: m.WorldMapModal })));
const BuildCraftModals = lazy(() => import('./components/BuildCraftModals').then((m) => ({ default: m.BuildCraftModals })));
const StorageChestModal = lazy(() => import('./components/StorageChestModal').then((m) => ({ default: m.StorageChestModal })));
const SettingsModal = lazy(() => import('./components/PaldeckSettingsModals').then((m) => ({ default: m.SettingsModal })));
const CompendiumModal = lazy(() => import('./components/CompendiumModal').then((m) => ({ default: m.CompendiumModal })));
const CharacterCreatorModal = lazy(() => import('./components/CharacterCreatorModal').then((m) => ({ default: m.CharacterCreatorModal })));
const VoiceChatPanel = lazy(() => import('./components/VoiceChatPanel').then((m) => ({ default: m.VoiceChatPanel })));
import { AdManager } from './services/AdManager';
import {
  DEFAULT_PLAYER_APPEARANCE,
  SaveSystem,
  createEmptyPaldeckAlphaSeen,
  createEmptyPaldeckCaught,
} from './services/SaveSystem';
import { SettingsManager } from './services/SettingsManager';
import { soundFX } from './audio/SoundFX';
import {
  GameHudSnapshot,
  ISLANDS,
  PalSpeciesId,
  PlayerAppearance,
  SHRINE_CONFIGS,
  SURVIVOR_FRIENDS,
} from './types/aether';

type ActiveModal =
  | null
  | 'map'
  | 'tech'
  | 'stats'
  | 'bag'
  | 'workbench'
  | 'palbox'
  | 'incubator'
  | 'storage'
  | 'compendium'
  | 'settings'
  | 'voice';

const INITIAL_HUD: GameHudSnapshot = {
  phase: 'title',
  playerName: DEFAULT_PLAYER_APPEARANCE.name,
  appearance: { ...DEFAULT_PLAYER_APPEARANCE },
  playerLevel: 1,
  playerXp: 0,
  playerXpNext: 100,
  statPoints: 0,
  techPoints: 0,
  playerStats: { hpBonus: 0, staminaBonus: 0, attackBonus: 0, workBonus: 0 },
  playerHp: 500,
  playerMaxHp: 500,
  armorBonusHp: 0,
  playerDefense: 10,
  iFrameActive: false,
  calmGraceSeconds: 15,
  shield: 0,
  maxShield: 0,
  stamina: 100,
  maxStamina: 100,
  playerHunger: 64,
  playerTemp: 0,
  bagWeight: 0,
  maxBagWeight: 120,
  isOverweight: false,
  chargeRatio: 0,
  comboStep: 1,
  isGliding: false,
  isAimingSphere: false,
  isAimingWeapon: false,
  isGuarding: false,
  fluffyShieldActive: false,
  isSwimming: false,
  mountedPalUid: null,
  mountedSpeciesId: null,
  isRidingFlight: false,
  isRidingAquatic: false,
  nearbyRidePalName: null,
  isPointerLocked: false,
  isNight: false,
  timeOfDayLabel: 'Afternoon',
  buildMode: false,
  selectedBuildPiece: 'wood_foundation',
  buildValid: false,
  buildInvalidReason: null,
  buildRotDeg: 0,
  demolishMode: false,
  demolishTargetName: null,
  demolishTargetScreen: null,
  currentIsland: ISLANDS.find((i) => i.id === 'emerald_ruins') ?? ISLANDS[0],
  playerX: -8,
  playerY: 2.2,
  playerZ: 52,
  playerYawDeg: 180,
  hasPalbox: false,
  palboxPos: null,
  nearBase: false,
  nearWorkbench: false,
  baseBedsCount: 0,
  raidActive: false,
  raidWarningSeconds: 0,
  equippedWeapon: 'club',
  ownedWeapons: ['club'],
  ownedGear: [],
  equippedSphere: 'standard',
  activePartyIndex: 0,
  activeCompanionUid: null,
  activeCompanionUids: [],
  maxPartySize: 4,
  maxActiveSquad: 1,
  torchActive: false,
  inBossCave: null,
  pendingBossCavePrompt: null,
  aimCaptureTarget: null,
  palCommandMode: 'aggressive',
  inventory: {
    sticks: 0,
    flint: 0,
    firstAid: 0,
    wood: 0,
    stone: 0,
    aetherShard: 0,
    ingot: 0,
    berries: 0,
    apples: 0,
    mushrooms: 0,
    cookedFood: 0,
    leather: 0,
    wool: 0,
    aquaticFluids: 0,
    flameOrgan: 0,
    fiber: 0,
    coal: 0,
    sulfur: 0,
    gunpowder: 0,
    bombs: 0,
    fireBombs: 0,
    lamballMutton: 0,
    chikipiPoultry: 0,
    smallPalSoul: 0,
    venomGland: 0,
    ancientCivParts: 0,
    preciousPelt: 0,
    preciousClaw: 0,
    gold: 0,
    eggsCommon: 0,
    eggsWind: 0,
    eggsRocky: 0,
    eggsFlame: 0,
    spheresStandard: 0,
    spheresMega: 0,
    spheresGiga: 0,
    spheresUltra: 0,
    spheresDark: 0,
    spheresTravel: 0,
  },
  pals: [],
  structures: [],
  discoveredShrines: [],
  openedJails: [],
  exploredCells: [],
  unlockedTech: [],
  paldeckCaught: createEmptyPaldeckCaught(),
  paldeckAlphaSeen: createEmptyPaldeckAlphaSeen(),
  interactionPrompt: null,
  nearbyStation: null,
  nearbyShrineId: null,
  statusBanner: null,
  missionBanner: null,
  tutorialHint: null,
  recentLoot: [],
  compassMarkers: [],
  floatingDamages: [],
  captureWobbles: [],
  targetPal: null,
  targetNode: null,
  incubatorOverlays: [],
  incubatingEggs: {},
  bossBanner: null,
  alphaPositions: [],
  strangerCamps: [],
  worldChests: [],
  worldEggs: [],
  deathBeacon: null,
  quality: 'high',
  touchControlsEnabled: false,
  hasSavedGame: SaveSystem.hasSave(),
  deviceId: 'local',
  survivorId: 'kael',
  survivorName: DEFAULT_PLAYER_APPEARANCE.name,
  kidnappedFriends: SURVIVOR_FRIENDS.filter((f) => f.id !== 'kael').map((f) => ({
    id: f.id,
    name: f.name,
    stage: f.kidnappedStage,
    locationLabel: f.locationLabel,
    rescued: false,
  })),
  hasMap: false,
  isLegInjured: false,
  campFireLit: false,
  cameraMode: 'follow',
  posture: 'stand',
  checkingWatch: false,
  holdingMap: false,
  isTeleporting: false,
  gameHourFloat: 15.35,
  watchTimeFormatted: '03:21 PM',
  nightAmbushRisk: false,
  isWakingIntro: false,
  nearbyPickupLabel: null,
  nearbyPickupKind: null,
  currentStage: 1,
  activeCraftJob: null,
  activeCookJob: null,
  craftBenchWorkerUid: null,
  bossCaveGateInfo: null,
  isTired: false,
  sleepingInBed: false,
  bedSleepProgress: 0,
  bedSleepRemainingSec: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AetherGameEngine | null>(null);

  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [mapCanFastTravel, setMapCanFastTravel] = useState(false);
  const [mapInitialSpeciesId, setMapInitialSpeciesId] = useState<PalSpeciesId | null>(null);
  const [selectedIncubatorId, setSelectedIncubatorId] = useState<string | null>(null);
  const [selectedChestId, setSelectedChestId] = useState<string | null>(null);
  const [showCharacterCreator, setShowCharacterCreator] = useState(false);
  const [commandWheelOpen, setCommandWheelOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ambientEnabled, setAmbientEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [bootingEngine, setBootingEngine] = useState(false);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootLabel, setBootLabel] = useState('Preparing...');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => SaveSystem.getLastSavedAt());
  const bootingPromiseRef = useRef<Promise<AetherGameEngine | null> | null>(null);
  const engineModuleRef = useRef<typeof import('./engine/AetherGameEngine') | null>(null);
  const contextCleanupRef = useRef<(() => void) | null>(null);
  const voice = useVoiceChat();

  // Silently preload JS chunks while the user views the static landing page (zero WebGL / zero lag)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      import('./engine/AetherGameEngine')
        .then((mod) => {
          engineModuleRef.current = mod;
        })
        .catch(() => {});
      import('./components/GameHud').catch(() => {});
      import('./components/BuildCraftModals').catch(() => {});
      import('./components/WorldMapModal').catch(() => {});
      import('./components/CompendiumModal').catch(() => {});
      import('./components/PaldeckSettingsModals').catch(() => {});
      import('./components/StorageChestModal').catch(() => {});
    }, 550);
    return () => window.clearTimeout(timer);
  }, []);

  const ensureEngine = useCallback(async (): Promise<AetherGameEngine | null> => {
    if (engineRef.current) return engineRef.current;
    if (bootingPromiseRef.current) return bootingPromiseRef.current;
    const container = mountRef.current;
    if (!container) return null;

    setBootingEngine(true);
    setBootProgress(engineModuleRef.current ? 15 : 5);
    setBootLabel(engineModuleRef.current ? 'Starting 3D renderer...' : 'Loading game engine...');

    const promise = (async () => {
      try {
        const mod =
          engineModuleRef.current ?? (await import('./engine/AetherGameEngine'));
        engineModuleRef.current = mod;
        const currentContainer = mountRef.current;
        if (!currentContainer) return null;

        const engine = await mod.AetherGameEngine.createAsync(
          currentContainer,
          (snapshot) => {
            setHud(snapshot);
          },
          (pct, label) => {
            setBootProgress(pct);
            setBootLabel(label);
          }
        );
        engineRef.current = engine;

        const canvas = currentContainer.querySelector('canvas');
        const onLost = (e: Event) => {
          e.preventDefault();
          setContextLost(true);
        };
        const onRestored = () => {
          setContextLost(false);
        };
        canvas?.addEventListener('webglcontextlost', onLost);
        canvas?.addEventListener('webglcontextrestored', onRestored);
        contextCleanupRef.current = () => {
          canvas?.removeEventListener('webglcontextlost', onLost);
          canvas?.removeEventListener('webglcontextrestored', onRestored);
        };
        return engine;
      } catch (err) {
        console.error('Failed to boot game engine:', err);
        return null;
      } finally {
        setBootingEngine(false);
        bootingPromiseRef.current = null;
      }
    })();

    bootingPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    return () => {
      contextCleanupRef.current?.();
      contextCleanupRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const openModal = useCallback((m: ActiveModal) => {
    setCommandWheelOpen(false);
    setActiveModal(m);
    engineRef.current?.setHoldingMap(m === 'map');
    engineRef.current?.setModalOpen(m !== null);
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
    setSelectedIncubatorId(null);
    setSelectedChestId(null);
    engineRef.current?.setHoldingMap(false);
    engineRef.current?.setModalOpen(false);
  }, []);

  // Listen for station interact shortcuts ([F] near Workbench / Camp Beacon / Egg Incubator / Storage Chest / Waystone)
  useEffect(() => {
    const onStation = (ev: Event) => {
      const detail = (
        ev as CustomEvent<
          | 'workbench'
          | 'palbox'
          | 'bag'
          | { tab: 'incubator' | 'storage'; structureId: string }
        >
      ).detail;
      if (detail === 'workbench' || detail === 'palbox' || detail === 'bag') {
        setSelectedIncubatorId(null);
        setSelectedChestId(null);
        openModal(detail);
      } else if (detail && typeof detail === 'object' && detail.tab === 'incubator') {
        setSelectedChestId(null);
        setSelectedIncubatorId(detail.structureId);
        openModal('incubator');
      } else if (detail && typeof detail === 'object' && detail.tab === 'storage') {
        setSelectedIncubatorId(null);
        setSelectedChestId(detail.structureId);
        openModal('storage');
      }
    };
    const onOpenMap = (ev: Event) => {
      const detail = (ev as CustomEvent<{ canFastTravel?: boolean }>).detail;
      if (!detail?.canFastTravel && !engineRef.current?.canOpenWorldMap()) return;
      setMapCanFastTravel(Boolean(detail?.canFastTravel));
      openModal('map');
    };
    window.addEventListener('aether-open-station', onStation);
    window.addEventListener('aether-open-map', onOpenMap);
    return () => {
      window.removeEventListener('aether-open-station', onStation);
      window.removeEventListener('aether-open-map', onOpenMap);
    };
  }, [openModal]);

  // Global modal, radial command wheel, Push-to-Talk [G], & pause shortcuts honoring SettingsManager
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyG' && !e.repeat && !isTypingTarget(e.target) && !hud.buildMode) {
        VoiceChat.setPttActive(true);
      }
      if (hud.phase === 'title' || hud.phase === 'gameover') return;
      // While typing in ANY text box (map search, GPS box, voice chat, etc.) letter shortcuts
      // such as [M] must never fire — otherwise typing "m" closes the map. Only Escape passes.
      if (isTypingTarget(e.target)) {
        if (e.code === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (SettingsManager.isActionCode('worldMap', e.code)) {
        e.preventDefault();
        if (activeModal === 'map') {
          closeModal();
        } else if (engineRef.current?.canOpenWorldMap()) {
          setMapCanFastTravel(false);
          setMapInitialSpeciesId(null);
          openModal('map');
        } else {
          engineRef.current?.notifyMapLocked();
        }
      } else if (
        SettingsManager.isActionCode('openBag', e.code) ||
        e.code === 'KeyI' ||
        (e.key && e.key.toLowerCase() === 'i')
      ) {
        e.preventDefault();
        openModal(activeModal === 'bag' ? null : 'bag');
      } else if (SettingsManager.isActionCode('openStats', e.code)) {
        e.preventDefault();
        openModal(activeModal === 'stats' ? null : 'stats');
      } else if (SettingsManager.isActionCode('inventoryTab', e.code)) {
        e.preventDefault();
        openModal(activeModal === 'tech' ? null : 'tech');
      } else if (SettingsManager.isActionCode('openCraft', e.code)) {
        e.preventDefault();
        openModal(activeModal === 'workbench' ? null : 'workbench');
      } else if (
        SettingsManager.isActionCode('commandWheel', e.code) &&
        !e.repeat &&
        !activeModal &&
        !hud.mountedPalUid
      ) {
        e.preventDefault();
        setCommandWheelOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) document.exitPointerLock?.();
          return next;
        });
      } else if (e.code === 'KeyP' && !isTypingTarget(e.target)) {
        e.preventDefault();
        openModal(activeModal === 'compendium' ? null : 'compendium');
      } else if (e.code === 'KeyO') {
        e.preventDefault();
        openModal(activeModal === 'settings' ? null : 'settings');
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (hud.activeGuide) {
          engineRef.current?.dismissGuide();
        } else if (hud.pendingBossCavePrompt) {
          engineRef.current?.confirmEnterBossCave(false);
        } else if (commandWheelOpen) {
          setCommandWheelOpen(false);
        } else if (activeModal) {
          closeModal();
        } else if (hud.paintMode) {
          engineRef.current?.exitPaintMode();
        } else if (hud.demolishMode) {
          engineRef.current?.exitDemolishMode();
        } else if (hud.phase === 'playing') {
          engineRef.current?.pauseGame();
        } else if (hud.phase === 'paused') {
          engineRef.current?.resumeGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyG') {
        VoiceChat.setPttActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.phase, hud.buildMode, hud.paintMode, hud.demolishMode, hud.activeGuide, hud.pendingBossCavePrompt, activeModal, commandWheelOpen, openModal, closeModal]);

  const handleSaveNow = useCallback(() => {
    const savedAt = engineRef.current?.saveNow() ?? null;
    if (savedAt) setLastSavedAt(savedAt);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFX.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleAmbient = useCallback(() => {
    setAmbientEnabled((prev) => {
      const next = !prev;
      soundFX.setAmbientEnabled(next);
      return next;
    });
  }, []);

  const handleNewGame = useCallback(() => {
    setShowCharacterCreator(true);
  }, []);

  const handleConfirmCharacter = useCallback(
    async (appearance: PlayerAppearance) => {
      setShowCharacterCreator(false);
      AdManager.notifyGameplayStart();
      const engine = await ensureEngine();
      engine?.startNewGameWithAppearance(appearance);
    },
    [ensureEngine]
  );

  const handleContinueGame = useCallback(async () => {
    AdManager.notifyGameplayStart();
    const engine = await ensureEngine();
    engine?.continueGame();
  }, [ensureEngine]);

  const handleFastTravel = useCallback(
    (shrineId: string) => {
      closeModal();
      engineRef.current?.fastTravelToShrine(shrineId, true);
    },
    [closeModal]
  );

  const unlockedShrinesList = SHRINE_CONFIGS.filter((s) => hud.discoveredShrines.includes(s.id));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 text-slate-200 text-sm">
          Restoring 3D graphics context...
        </div>
      )}

      <OfflineIndicator />

      {/* Title Screen — zero WebGL running until player starts */}
      {hud.phase === 'title' && !showCharacterCreator && (
        <TitleScreen
          hasSavedGame={hud.hasSavedGame}
          muted={muted}
          loading={bootingEngine}
          voiceConnected={voice.status === 'connected'}
          voicePeerCount={voice.peers.length}
          onNewGame={handleNewGame}
          onContinue={handleContinueGame}
          onToggleMute={handleToggleMute}
          onOpenVoice={() => openModal('voice')}
        />
      )}

      {/* Smart Numerical Loader (real 0% -> 100% progress while loading 5-mile area) */}
      {bootingEngine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082436]/92 p-5">
          <div className="w-full max-w-sm rounded-2xl bg-[#fffdf8] text-[#0c2633] px-6 py-6 shadow-[0_24px_60px_rgba(4,22,34,0.45)] border border-[#dce6ec]">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-display font-extrabold text-xl tracking-tight">
                Beasts<span className="text-[#0284c7]">World</span>
              </p>
              <span className="font-mono-num text-2xl font-bold text-[#0284c7]">
                {Math.min(100, Math.max(0, Math.round(bootProgress)))}%
              </span>
            </div>

            <div className="mt-3.5 h-2.5 w-full rounded-full bg-[#e2e8f0] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0284c7] transition-[width] duration-200 ease-out"
                style={{ width: `${Math.min(100, Math.max(3, Math.round(bootProgress)))}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs text-[#486575] font-medium">
              <span>{bootLabel}</span>
              <span className="font-mono-num text-[#64748b]">5 mi zone</span>
            </div>
          </div>
        </div>
      )}

      {/* Character Creator Modal */}
      {hud.phase === 'title' && showCharacterCreator && (
        <Suspense fallback={null}>
          <CharacterCreatorModal
            onConfirm={handleConfirmCharacter}
            onCancel={() => setShowCharacterCreator(false)}
          />
        </Suspense>
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <Suspense fallback={null}>
          <GameHud
          hud={hud}
          anyModalOpen={activeModal !== null}
          commandWheelOpen={commandWheelOpen}
          onClearGps={() => engineRef.current?.setGpsTarget(null)}
          onSelectCommandMode={(mode) => {
            engineRef.current?.setPalCommandMode(mode);
            setCommandWheelOpen(false);
          }}
          onCommandBasePal={(palUid, order) => {
            engineRef.current?.commandBasePal(palUid, order);
            setCommandWheelOpen(false);
          }}
          onCloseCommandWheel={() => setCommandWheelOpen(false)}
          onOpenModal={(m) => {
            if (m === 'map') {
              if (!engineRef.current?.canOpenWorldMap()) {
                engineRef.current?.notifyMapLocked();
                return;
              }
              setMapCanFastTravel(false);
              setMapInitialSpeciesId(null);
            }
            openModal(m);
          }}
          onOpenVoice={() => openModal('voice')}
          voiceConnected={voice.status === 'connected'}
          voicePeerCount={voice.peers.length}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleBuildMode={() => engineRef.current?.toggleBuildMode()}
          onToggleDemolishMode={() => engineRef.current?.toggleDemolishMode()}
          onSetBuildColor={(hex) => engineRef.current?.setBuildColor(hex)}
          onTogglePaintMode={() => engineRef.current?.togglePaintMode()}
          onSelectBuildPiece={(id) => engineRef.current?.selectBuildPiece(id)}
          onRotateBuild={() => engineRef.current?.rotateBuildPiece()}
          onFlipBuild={() => engineRef.current?.flipBuildPiece()}
          onSelectWeapon={(id) => engineRef.current?.selectWeapon(id)}
          onSelectSphere={(t) => engineRef.current?.selectSphere(t)}
          onSelectPartySlot={(i) => engineRef.current?.cyclePartySlot(i)}
          onTogglePalOut={(uid) => engineRef.current?.togglePartyPalOut(uid)}
          onSummonPal={() => engineRef.current?.summonActivePartyPal(false)}
          onFeedPal={(uid) => engineRef.current?.feedOrHealPal(uid)}
          onEatBerry={() => engineRef.current?.eatBerryHeal()}
          onToggleTorch={() => engineRef.current?.toggleTorch()}
          onFireMountedSkill={(idx) => engineRef.current?.fireMountedSkill(idx)}
          onCycleCamera={() => engineRef.current?.cycleCameraAngle()}
          onCyclePosture={() => engineRef.current?.cyclePosture()}
          onCheckWatch={() => engineRef.current?.checkWristwatch()}
          onSparkFire={() => engineRef.current?.sparkCampfire()}
          onSkipIntro={() => engineRef.current?.skipIntro()}
          onDismissGuide={() => engineRef.current?.dismissGuide()}
          onAdvanceGuide={(action) => engineRef.current?.advanceGuideConversation(action)}
          onConfirmBossCave={(accept) => engineRef.current?.confirmEnterBossCave(accept)}
          onTouchMove={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
          onTouchLook={(dx, dy) => engineRef.current?.setTouchLook(dx, dy)}
          onTouchAction={(action) => {
            if (action === 'jump') engineRef.current?.triggerJump();
            else if (action === 'dodge') engineRef.current?.triggerDodge();
            else if (action === 'attack') engineRef.current?.triggerAttackOrBuild();
            else if (action === 'sphere') engineRef.current?.triggerThrowSphere();
            else engineRef.current?.triggerInteract();
          }}
        />
        </Suspense>
      )}

      {/* Pause Visual Game Hub */}
      {hud.phase === 'paused' && !activeModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Wildbound Hub</h2>
                <p className="text-xs text-slate-400">
                  {hud.currentIsland.name} · Stage {hud.currentStage}/4 · Lv.{hud.playerLevel} {hud.playerName} · HP {hud.playerHp}/{hud.playerMaxHp} · Beasts {hud.pals.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Back to Game
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {[
                {
                  label: 'Rolled Map',
                  keyHint: hud.hasMap ? 'M' : 'Locked',
                  Icon: MapIcon,
                  color: 'text-amber-300',
                  onClick: () => {
                    if (!engineRef.current?.canOpenWorldMap()) {
                      engineRef.current?.notifyMapLocked();
                      engineRef.current?.resumeGame();
                      return;
                    }
                    setMapCanFastTravel(false);
                    openModal('map');
                  },
                },
                {
                  label: 'Beastdex',
                  keyHint: 'P',
                  Icon: BookOpen,
                  color: 'text-cyan-300',
                  onClick: () => openModal('compendium'),
                },
                {
                  label: 'Crafting',
                  keyHint: 'X',
                  Icon: Wrench,
                  color: 'text-orange-300',
                  onClick: () => openModal('workbench'),
                },
                {
                  label: 'Bag',
                  keyHint: 'I',
                  Icon: Backpack,
                  color: 'text-emerald-300',
                  onClick: () => openModal('bag'),
                },
                {
                  label: 'Camp Beacon',
                  keyHint: 'Camp',
                  Icon: Users,
                  color: 'text-sky-300',
                  onClick: () => openModal('palbox'),
                },
                {
                  label: 'Build Mode',
                  keyHint: 'B',
                  Icon: Hammer,
                  color: 'text-lime-300',
                  onClick: () => {
                    engineRef.current?.resumeGame();
                    if (!hud.buildMode) engineRef.current?.toggleBuildMode();
                  },
                },
                {
                  label: 'Tech Tree',
                  keyHint: 'Tab',
                  Icon: Sparkles,
                  color: 'text-indigo-300',
                  onClick: () => openModal('tech'),
                },
                {
                  label: 'Stats',
                  keyHint: 'U',
                  Icon: User,
                  color: 'text-purple-300',
                  onClick: () => openModal('stats'),
                },
                {
                  label: 'Live Voice',
                  keyHint: 'G',
                  Icon: Mic,
                  color: 'text-emerald-300',
                  onClick: () => openModal('voice'),
                },
                {
                  label: 'Settings',
                  keyHint: 'O',
                  Icon: Settings,
                  color: 'text-slate-200',
                  onClick: () => openModal('settings'),
                },
                {
                  label: 'Save Game',
                  keyHint: 'Auto',
                  Icon: Save,
                  color: 'text-teal-300',
                  onClick: handleSaveNow,
                },
              ].map(({ label, keyHint, Icon, color, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/10 hover:border-white/25 transition-colors cursor-pointer"
                >
                  <Icon className={`w-6 h-6 ${color}`} />
                  <span className="text-xs font-semibold text-white whitespace-nowrap">{label}</span>
                  <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap">{keyHint}</span>
                </button>
              ))}
            </div>

            <div className="pt-1 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  AdManager.notifyGameplayStop();
                  engineRef.current?.returnToTitle();
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-medium border border-white/10 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Save &amp; Back to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Knocked Out / Respawn Point Selector Modal */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/35 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-rose-300">You Were Knocked Out</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your tamed beasts and crafted gear stay safe with you.{' '}
              {hud.deathBeacon
                ? `${hud.deathBeacon.droppedItemsCount} items dropped at a gold beacon—walk back there to pick them up!`
                : 'Pick where you want to wake up.'}
            </p>
            <div className="flex flex-col gap-2 pt-1 max-h-60 overflow-y-auto">
              {hud.hasPalbox && (
                <button
                  type="button"
                  onClick={() =>
                    AdManager.showRewardedAd(() => {
                      engineRef.current?.respawnAtTarget('palbox');
                    })
                  }
                  className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  Return to Home Camp
                </button>
              )}
              {unlockedShrinesList.length > 0 ? (
                unlockedShrinesList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => engineRef.current?.respawnAtTarget(s.id)}
                    className="w-full py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-medium text-xs cursor-pointer"
                  >
                    Wake Up at {s.name}
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => engineRef.current?.respawnAtTarget('ruins_plaza')}
                  className="w-full py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-medium text-xs cursor-pointer"
                >
                  Wake Up at Emerald Camp Shrine
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  AdManager.notifyGameplayStop();
                  engineRef.current?.returnToTitle();
                }}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer mt-1"
              >
                Back to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* World Map Modal [M] */}
      {activeModal === 'map' && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 text-white text-sm font-medium">
              Opening Map...
            </div>
          }
        >
          <WorldMapModal
            hud={hud}
            canFastTravel={mapCanFastTravel}
            initialSpeciesId={mapInitialSpeciesId}
            onFastTravel={handleFastTravel}
            onSetGpsTarget={(target) => {
              engineRef.current?.setGpsTarget(target);
              if (target) closeModal();
            }}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {/* Crafting Bench / Pet Box / Egg Incubator / Tech / Stats / Bag */}
      {(activeModal === 'workbench' ||
        activeModal === 'palbox' ||
        activeModal === 'tech' ||
        activeModal === 'stats' ||
        activeModal === 'bag' ||
        activeModal === 'incubator') && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 text-white text-sm font-medium">
              Opening {activeModal === 'bag' ? 'Bag' : 'Menu'}...
            </div>
          }
        >
          <BuildCraftModals
            initialTab={activeModal}
            initialIncubatorId={selectedIncubatorId}
            hud={hud}
            onCraftWeapon={(id) => engineRef.current?.craftWeapon(id)}
            onCraftSphere={(t, c) => engineRef.current?.craftSphere(t, c)}
            onCraftGear={(id) => engineRef.current?.craftGear(id)}
            onCraftMaterial={(k) => engineRef.current?.craftMaterial(k)}
            onSelectWeapon={(id) => engineRef.current?.selectWeapon(id)}
            onSelectSphere={(t) => engineRef.current?.selectSphere(t)}
            onEatFoodItem={(kind) => engineRef.current?.eatFoodItem(kind)}
            onStartIncubation={(id, k) => engineRef.current?.startIncubation(id, k)}
            onRemoveIncubatedEgg={(id) => engineRef.current?.removeIncubatingEgg(id)}
            onHatchIncubatorEgg={(id) => engineRef.current?.hatchIncubatorEgg(id)}
            onUnlockTech={(id) => engineRef.current?.unlockTech(id)}
            onAllocateStat={(s) => engineRef.current?.allocateStat(s)}
            onAssignPalSlot={(uid, slot) => engineRef.current?.assignPalSlot(uid, slot)}
            onCondensePal={(t, f) => engineRef.current?.condensePal(t, f)}
            onHealAll={() => engineRef.current?.reviveAllAndHeal()}
            onRevivePal={(uid) => engineRef.current?.feedOrHealPal(uid)}
            onAssignBreedingParent={(slot, uid) => engineRef.current?.assignBreedingParent(slot, uid)}
            onLoadBreedingCake={() => engineRef.current?.loadBreedingCake()}
            onClaimBreedingEgg={() => engineRef.current?.claimBreedingEgg()}
            onUseShockTonic={() => engineRef.current?.useShockTonic()}
            onOpenFastTravelMap={() => {
              setMapCanFastTravel(true);
              openModal('map');
            }}
            onOpenCompendium={() => openModal('compendium')}
            onAssignCraftWorker={(uid) => engineRef.current?.assignCraftBenchWorker(uid)}
            onCancelCraftJob={() => engineRef.current?.cancelCraftJob()}
            onStartBuildPiece={(pieceId) => {
              closeModal();
              if (!hud.buildMode) engineRef.current?.toggleBuildMode();
              engineRef.current?.selectBuildPiece(pieceId);
            }}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {/* Storage Chest Modal ([F] near Storage Chest / Furniture) */}
      {activeModal === 'storage' && selectedChestId && (
        <Suspense fallback={null}>
          <StorageChestModal
            chestId={selectedChestId}
            hud={hud}
            chestInventory={engineRef.current?.getChestInventory(selectedChestId) ?? {}}
            onDeposit={(item, amount) => engineRef.current?.depositToChest(selectedChestId, item, amount)}
            onWithdraw={(item, amount) => engineRef.current?.withdrawFromChest(selectedChestId, item, amount)}
            onDepositAll={() => engineRef.current?.depositAllToChest(selectedChestId)}
            onWithdrawAll={() => engineRef.current?.withdrawAllFromChest(selectedChestId)}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {/* Compendium [P] */}
      {activeModal === 'compendium' && (
        <Suspense fallback={null}>
          <CompendiumModal
            hud={hud}
            onOpenWorldMap={(speciesId) => {
              if (!engineRef.current?.canOpenWorldMap()) {
                engineRef.current?.notifyMapLocked();
                return;
              }
              setMapCanFastTravel(false);
              setMapInitialSpeciesId(speciesId);
              openModal('map');
            }}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {/* Settings, Keybinds & Portal Bonus Drawer [ESC / O] */}
      {activeModal === 'settings' && (
        <Suspense fallback={null}>
          <SettingsModal
            hud={hud}
            muted={muted}
            ambientEnabled={ambientEnabled}
            onToggleMute={handleToggleMute}
            onToggleAmbient={handleToggleAmbient}
            onSetQuality={(q) => engineRef.current?.setQuality(q)}
            onToggleTouch={() => engineRef.current?.setTouchControls(!hud.touchControlsEnabled)}
            onClaimSpheresBonus={() =>
              AdManager.showRewardedAd(() => {
                engineRef.current?.grantRewardedSpheres();
              })
            }
            onReviveParty={() => engineRef.current?.reviveAllAndHeal()}
            onSaveNow={handleSaveNow}
            lastSavedAt={lastSavedAt}
            onResetSave={() => {
              engineRef.current?.resetSave();
              setLastSavedAt(null);
              closeModal();
            }}
            onExitTitle={() => {
              closeModal();
              engineRef.current?.returnToTitle();
            }}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {/* Real-time Human-to-Human Live Voice Room Modal */}
      {activeModal === 'voice' && (
        <Suspense fallback={null}>
          <VoiceChatPanel defaultName={hud.playerName} onClose={closeModal} />
        </Suspense>
      )}
    </div>
  );
}
