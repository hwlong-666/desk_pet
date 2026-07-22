import { app } from 'electron';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defaultSettings, normalizeSettings, PetSettings } from '../shared/settings';

/** Persists desktop-pet settings under the operating system app-data directory. */
export class SettingsStore {
  private readonly filePath = path.join(app.getPath('userData'), 'config.json');

  /** Loads saved settings, falling back safely to application defaults. */
  public async load(): Promise<PetSettings> {
    try { return normalizeSettings(JSON.parse(await readFile(this.filePath, 'utf8')) as Partial<PetSettings>); }
    catch { return defaultSettings; }
  }

  /** Stores normalized settings in a human-readable JSON file. */
  public async save(settings: Partial<PetSettings>): Promise<PetSettings> {
    const normalized = normalizeSettings(settings);
    await mkdir(path.dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
    return normalized;
  }
}
