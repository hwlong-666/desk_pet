import { contextBridge, ipcRenderer } from 'electron';
import type { PetSettings } from '../shared/settings';

/** Secure renderer API exposed through Electron context isolation. */
contextBridge.exposeInMainWorld('petApi', {
  getSettings: (): Promise<PetSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: Partial<PetSettings>): Promise<PetSettings> => ipcRenderer.invoke('settings:save', patch),
  setInteractive: (interactive: boolean): void => ipcRenderer.send('window:interactive', interactive),
  setDragging: (active: boolean): void => ipcRenderer.send('window:drag', active),
  setLayout: (layout: 'portrait' | 'window'): void => ipcRenderer.send('window:layout', layout),
  walk: (direction: -1 | 1, duration: number): void => ipcRenderer.send('pet:walk', direction, duration),
  showContextMenu: (): void => ipcRenderer.send('pet:context-menu'),
  onPause: (callback: (paused: boolean) => void): void => { ipcRenderer.on('pet:pause', (_event, paused) => callback(paused)); },
  onSpeak: (callback: () => void): void => { ipcRenderer.on('pet:speak', callback); },
  onWalkNow: (callback: () => void): void => { ipcRenderer.on('pet:walk-now', callback); },
  onEdgeNear: (callback: () => void): void => { ipcRenderer.on('pet:edge-near', callback); },
  onAction: (callback: (action: string) => void): void => { ipcRenderer.on('pet:action', (_event, action) => callback(action)); },
  onSettings: (callback: () => void): void => { ipcRenderer.on('pet:toggle-settings', callback); },
  onSettingsChanged: (callback: (settings: PetSettings) => void): void => { ipcRenderer.on('settings:changed', (_event, value) => callback(value)); }
});


