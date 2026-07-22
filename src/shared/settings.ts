/** Shared application settings schema. */
export interface PetSettings {
  showBubbles: boolean;
  scale: number;
  opacity: number;
  speed: number;
  volume: number;
  language: 'zh-CN' | 'en-US';
  fps: 30 | 60;
  launchAtLogin: boolean;
}

/** Default settings used before a user configuration is saved. */
export const defaultSettings: PetSettings = {
  showBubbles: true, scale: 1, opacity: 1, speed: 40, volume: 0,
  language: 'zh-CN', fps: 60, launchAtLogin: false
};

/** Validates and normalizes settings received from the renderer. */
export function normalizeSettings(input: Partial<PetSettings>): PetSettings {
  return {
    showBubbles: input.showBubbles ?? defaultSettings.showBubbles,
    scale: clamp(input.scale ?? defaultSettings.scale, 0.6, 1.5),
    opacity: clamp(input.opacity ?? defaultSettings.opacity, 0.3, 1),
    speed: clamp(input.speed ?? defaultSettings.speed, 10, 160),
    volume: clamp(input.volume ?? defaultSettings.volume, 0, 100),
    language: input.language === 'en-US' ? 'en-US' : 'zh-CN',
    fps: input.fps === 30 ? 30 : 60,
    launchAtLogin: Boolean(input.launchAtLogin)
  };
}

/** Limits a numeric value to the provided closed range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
