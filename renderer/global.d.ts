import type { PetSettings } from '../src/shared/settings';

declare global {
  interface Window {
    petApi: {
      getSettings(): Promise<PetSettings>;
      saveSettings(patch: Partial<PetSettings>): Promise<PetSettings>;
      setInteractive(interactive: boolean): void;
      setDragging(active: boolean): void;
      setLayout(layout: 'portrait' | 'window'): void;
      walk(direction: -1 | 1, duration: number): void;
      showContextMenu(): void;
      onPause(callback: (paused: boolean) => void): void;
      onSpeak(callback: () => void): void;
      onWalkNow(callback: () => void): void;
      onEdgeNear(callback: () => void): void;
      onAction(callback: (action: string) => void): void;
      onSettings(callback: () => void): void;
      onSettingsChanged(callback: (settings: PetSettings) => void): void;
    };
  }
}
export {};


