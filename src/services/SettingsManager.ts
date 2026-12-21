const SETTINGS_KEY = 'wildbound_keybinds_settings_v5';

export type KeyActionId =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'jumpGlide'
  | 'dodgeRoll'
  | 'cycleCamera'
  | 'togglePosture'
  | 'checkWatch'
  | 'sparkFire'
  | 'aimThrowSphere'
  | 'eatBerry'
  | 'toggleTorch'
  | 'summonRecall'
  | 'partyPrev'
  | 'partyNext'
  | 'commandWheel'
  | 'interact'
  | 'toggleBuild'
  | 'openCraft'
  | 'openBag'
  | 'openStats'
  | 'rotateOrDemolish'
  | 'worldMap'
  | 'inventoryTab'
  | 'toggleKeyGuide';

export interface KeybindEntry {
  action: KeyActionId;
  label: string;
  category: 'Move & Dodge' | 'Fight & Catch' | 'Pet Orders' | 'Home, Map & Menus';
  code: string;
}

export const DEFAULT_KEYBINDS: KeybindEntry[] = [
  { action: 'moveForward', label: 'Walk Forward', category: 'Move & Dodge', code: 'KeyW' },
  { action: 'moveBackward', label: 'Walk Backward', category: 'Move & Dodge', code: 'KeyS' },
  { action: 'moveLeft', label: 'Walk Left', category: 'Move & Dodge', code: 'KeyA' },
  { action: 'moveRight', label: 'Walk Right', category: 'Move & Dodge', code: 'KeyD' },
  { action: 'sprint', label: 'Run Fast / Dash Hit', category: 'Move & Dodge', code: 'ShiftLeft' },
  { action: 'jumpGlide', label: 'Jump', category: 'Move & Dodge', code: 'Space' },
  { action: 'dodgeRoll', label: 'Dodge Roll / Crouch', category: 'Move & Dodge', code: 'ControlLeft' },
  { action: 'cycleCamera', label: 'Camera Angle & Inspect Legs', category: 'Move & Dodge', code: 'KeyC' },
  { action: 'togglePosture', label: 'Stand / Sit / Lie Down', category: 'Move & Dodge', code: 'KeyZ' },

  { action: 'aimThrowSphere', label: 'Throw Capture Orb', category: 'Fight & Catch', code: 'KeyQ' },
  { action: 'eatBerry', label: 'Eat Food / Heal Injury', category: 'Fight & Catch', code: 'KeyH' },
  { action: 'toggleTorch', label: 'Toggle Hand-held Torch', category: 'Fight & Catch', code: 'KeyT' },
  { action: 'sparkFire', label: 'Rub Sticks & Stones (Fire)', category: 'Fight & Catch', code: 'KeyY' },

  { action: 'summonRecall', label: 'Summon / Recall Companion', category: 'Pet Orders', code: 'KeyE' },
  { action: 'partyPrev', label: 'Previous Party Slot', category: 'Pet Orders', code: 'Digit1' },
  { action: 'partyNext', label: 'Next Party Slot', category: 'Pet Orders', code: 'Digit3' },
  { action: 'commandWheel', label: 'Command Companion / Base Pal Menu (Toggle)', category: 'Pet Orders', code: 'KeyK' },

  { action: 'interact', label: 'Pick Up / Interact / Shrine', category: 'Home, Map & Menus', code: 'KeyF' },
  { action: 'toggleBuild', label: 'Build Camp Mode', category: 'Home, Map & Menus', code: 'KeyB' },
  { action: 'openCraft', label: 'Open Crafting Menu', category: 'Home, Map & Menus', code: 'KeyX' },
  { action: 'openBag', label: 'Open Backpack (All Items)', category: 'Home, Map & Menus', code: 'KeyI' },
  { action: 'openStats', label: 'Open Character Stats', category: 'Home, Map & Menus', code: 'KeyU' },
  { action: 'rotateOrDemolish', label: 'Rotate (Build) / Remove Piece', category: 'Home, Map & Menus', code: 'KeyR' },
  { action: 'worldMap', label: 'Hold / View Map (Once Found)', category: 'Home, Map & Menus', code: 'KeyM' },
  { action: 'checkWatch', label: 'Check Wristwatch Time', category: 'Home, Map & Menus', code: 'KeyL' },
  { action: 'inventoryTab', label: 'Open Technology Tree', category: 'Home, Map & Menus', code: 'Tab' },
  { action: 'toggleKeyGuide', label: 'Switch HUD View (Clean / Compact / Minimal)', category: 'Home, Map & Menus', code: 'KeyJ' },
];

export const STATIC_MOUSE_BINDS = [
  { label: 'Swing Tool / Break Wood & Stone', binding: 'Left-Click' },
  { label: 'Heavy Overhead Slam', binding: 'Hold Left-Click' },
  { label: 'Block / Bow Zoom Aim', binding: 'Hold Right-Click' },
  { label: 'Switch Weapon or Tool', binding: 'Mouse Wheel or 2, 5–9' },
  { label: 'Switch Capture Orb Tier', binding: 'V' },
  { label: 'Open Settings & All Keys (A–Z)', binding: 'ESC or O' },
];

export type HudViewMode = 'full' | 'compact' | 'minimal';

export interface UserSettingsState {
  keybinds: Record<KeyActionId, string>;
  showMiniKeybindOverlay: boolean;
  hudViewMode: HudViewMode;
}

function buildDefaultMap(): Record<KeyActionId, string> {
  const out = {} as Record<KeyActionId, string>;
  DEFAULT_KEYBINDS.forEach((k) => {
    out[k.action] = k.code;
  });
  return out;
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'Space') return 'Space';
  if (code === 'Tab') return 'Tab';
  return code;
}

class SettingsManagerImpl {
  private state: UserSettingsState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = this.load();
  }

  private load(): UserSettingsState {
    const defaults: UserSettingsState = {
      keybinds: buildDefaultMap(),
      showMiniKeybindOverlay: true,
      hudViewMode: 'full',
    };
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<UserSettingsState>;
      return {
        keybinds: { ...defaults.keybinds, ...(parsed.keybinds || {}) },
        showMiniKeybindOverlay:
          typeof parsed.showMiniKeybindOverlay === 'boolean'
            ? parsed.showMiniKeybindOverlay
            : true,
        hudViewMode:
          parsed.hudViewMode === 'compact' || parsed.hudViewMode === 'minimal'
            ? parsed.hudViewMode
            : 'full',
      };
    } catch {
      return defaults;
    }
  }

  private save() {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public getState(): UserSettingsState {
    return this.state;
  }

  public getKey(action: KeyActionId): string {
    return this.state.keybinds[action];
  }

  public isActionCode(action: KeyActionId, code: string): boolean {
    if (action === 'sprint' && this.state.keybinds.sprint === 'ShiftLeft') {
      return code === 'ShiftLeft' || code === 'ShiftRight';
    }
    if (action === 'dodgeRoll' && this.state.keybinds.dodgeRoll === 'ControlLeft') {
      return code === 'ControlLeft' || code === 'ControlRight';
    }
    return this.state.keybinds[action] === code;
  }

  public rebind(action: KeyActionId, newCode: string) {
    this.state.keybinds[action] = newCode;
    this.save();
  }

  public getShowMiniOverlay(): boolean {
    return this.state.showMiniKeybindOverlay;
  }

  public setShowMiniOverlay(show: boolean) {
    this.state.showMiniKeybindOverlay = show;
    this.save();
  }

  public getHudViewMode(): HudViewMode {
    return this.state.hudViewMode;
  }

  public setHudViewMode(mode: HudViewMode) {
    this.state.hudViewMode = mode;
    this.state.showMiniKeybindOverlay = mode === 'full';
    this.save();
  }

  public cycleHudViewMode(): HudViewMode {
    const next: HudViewMode =
      this.state.hudViewMode === 'full'
        ? 'compact'
        : this.state.hudViewMode === 'compact'
        ? 'minimal'
        : 'full';
    this.setHudViewMode(next);
    return next;
  }

  public resetDefaults() {
    this.state = {
      keybinds: buildDefaultMap(),
      showMiniKeybindOverlay: true,
      hudViewMode: 'full',
    };
    this.save();
  }
}

export const SettingsManager = new SettingsManagerImpl();
