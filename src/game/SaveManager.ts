import { GameSettings, SaveState } from './types';

const SAVE_KEY = 'solaris_coast_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'balanced',
  adaptiveRes: true,
  audioMuted: false,
  masterVolume: 0.7,
  sensitivity: 1.0,
  autoTimeCycle: true,
  showTouchControls: 'auto',
  cameraMode: 'chase',
  invertY: false,
};

export function createDefaultSave(): SaveState {
  return {
    version: 1,
    protagonist: 'sam',
    currency: 4500,
    health: 100,
    stamina: 100,
    position: { x: -16, y: 2.6, z: 96, yaw: 0.25 },
    ownedOutfits: ['sam_coastal', 'harper_marina'],
    equippedOutfit: {
      sam: 'sam_coastal',
      harper: 'harper_marina',
    },
    ownedVehicles: ['coast_gt'],
    inventory: { medkits: 2, repairKits: 2, espresso: 1 },
    completedMissions: [],
    activeMissionId: 'm1_marina_call',
    activeMissionStep: 0,
    timeOfDay: 16.8, // Golden hour coastal intro
    weather: 'clear',
    settings: { ...DEFAULT_SETTINGS },
  };
}

export class SaveManager {
  public hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  public load(): SaveState {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      const base = createDefaultSave();
      return {
        ...base,
        ...parsed,
        position: { ...base.position, ...(parsed.position ?? {}) },
        equippedOutfit: { ...base.equippedOutfit, ...(parsed.equippedOutfit ?? {}) },
        inventory: { ...base.inventory, ...(parsed.inventory ?? {}) },
        settings: { ...base.settings, ...(parsed.settings ?? {}) },
      };
    } catch {
      return createDefaultSave();
    }
  }

  public save(state: SaveState): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota or private mode
    }
  }

  public clear(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
  }
}
