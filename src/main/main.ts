import { BrowserWindow, Menu, Tray, app, ipcMain, nativeImage, screen } from 'electron';
import path from 'node:path';
import { SettingsStore } from './settings-store';
import { PetSettings } from '../shared/settings';

const PET_WIDTH = 300;
const PET_HEIGHT = 420;
const WINDOW_WIDTH = 420;
const WINDOW_HEIGHT = 280;
type PetLayout = 'portrait' | 'window';
let petWindow: BrowserWindow | undefined;
let tray: Tray | undefined;
let settings: PetSettings;
let movementTimer: ReturnType<typeof setInterval> | undefined;
let dragTimer: ReturnType<typeof setInterval> | undefined;
let activeLayout: PetLayout = 'portrait';
let edgeNearSent = false;
const settingsStore = new SettingsStore();

/** Returns the pixel dimensions required for the currently selected pet scale. */
function getPetSize(scale: number): { width: number; height: number } {
  const width = activeLayout === 'window' ? WINDOW_WIDTH : PET_WIDTH;
  const height = activeLayout === 'window' ? WINDOW_HEIGHT : PET_HEIGHT;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Creates the transparent, draggable desktop-pet window. */
function createPetWindow(): BrowserWindow {
  const display = screen.getPrimaryDisplay();
  const bounds = display.workArea;
  const size = getPetSize(settings.scale);
  const window = new BrowserWindow({
    width: size.width, height: size.height, x: bounds.x + bounds.width - size.width - 28,
    y: bounds.y + bounds.height - size.height - 28, transparent: true, frame: false,
    resizable: false, maximizable: false, skipTaskbar: true, alwaysOnTop: true,
    hasShadow: false, webPreferences: { preload: path.join(__dirname, '../preload/preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  window.loadFile(path.join(__dirname, '../renderer/index.html'));
  window.on('closed', () => { petWindow = undefined; });
  return window;
}

/** Resizes the window from its base point while keeping every pixel inside the display work area. */
function resizePetWindow(): void {
  if (!petWindow) return;
  const current = petWindow.getBounds();
  const display = screen.getDisplayMatching(current);
  const workArea = display.workArea;
  const size = getPetSize(settings.scale);
  const x = Math.min(Math.max(current.x, workArea.x), workArea.x + workArea.width - size.width);
  const y = Math.min(Math.max(current.y + current.height - size.height, workArea.y), workArea.y + workArea.height - size.height);
  petWindow.setBounds({ x, y, width: size.width, height: size.height });
}

/** Sends an IPC notification to the renderer if it is ready. */
function send(channel: string, value?: unknown): void {
  petWindow?.webContents.send(channel, value);
}

/** Creates the menu used by the Windows notification-area icon. */
function createTray(): void {
  const image = nativeImage.createFromPath(path.join(app.getAppPath(), 'assets', 'girl.png')).resize({ width: 32, height: 32 });
  tray = new Tray(image);
  tray.setToolTip('GraduationGirl Desktop Pet');
  tray.setContextMenu(buildPetMenu());
  tray.on('double-click', () => petWindow?.showInactive());
}

/** Builds the common quick-action menu for the tray and the character itself. */
function buildPetMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: '显示', click: () => petWindow?.showInactive() },
    { label: '隐藏', click: () => petWindow?.hide() },
    { type: 'separator' },
    { label: '说句话', click: () => send('pet:speak') },
    { label: '散步', click: () => send('pet:walk-now') },
    { label: '卖个萌', click: () => send('pet:action', 'cute') },
    { label: '睡一会', click: () => send('pet:action', 'sleep') },
    { label: '趴在窗口看看', click: () => send('pet:action', 'peek') },
    { label: '给她一个小惊喜', click: () => send('pet:action', 'notify') },
    { label: '暂停', click: () => send('pet:pause', true) },
    { label: '继续', click: () => send('pet:pause', false) },
    { label: '设置', click: () => send('pet:toggle-settings') },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]);
}

/** Moves the window across its current display while keeping it on-screen. */
function startWalking(direction: -1 | 1, duration: number): void {
  if (!petWindow) return;
  clearInterval(movementTimer);
  const endAt = Date.now() + Math.min(Math.max(duration, 500), 12_000);
  movementTimer = setInterval(() => {
    if (!petWindow || Date.now() >= endAt) { clearInterval(movementTimer); return; }
    const bounds = petWindow.getBounds();
    const workArea = screen.getDisplayMatching(bounds).workArea;
    const nextX = Math.min(Math.max(bounds.x + direction * (settings.speed / 10), workArea.x), workArea.x + workArea.width - bounds.width);
    petWindow.setPosition(Math.round(nextX), bounds.y);
  }, 100);
}

/** Starts or stops native window dragging while preserving the cursor-to-window offset. */
function setDragging(active: boolean): void {
  clearInterval(dragTimer);
  if (!active || !petWindow) return;
  const cursor = screen.getCursorScreenPoint();
  const bounds = petWindow.getBounds();
  const offsetX = cursor.x - bounds.x;
  const offsetY = cursor.y - bounds.y;
  dragTimer = setInterval(() => {
    if (!petWindow) return;
    const point = screen.getCursorScreenPoint();
    petWindow.setPosition(point.x - offsetX, point.y - offsetY);
    const workArea = screen.getDisplayNearestPoint(point).workArea;
    const nearEdge = point.x - workArea.x < 64
      || workArea.x + workArea.width - point.x < 64
      || point.y - workArea.y < 64
      || workArea.y + workArea.height - point.y < 64;
    if (nearEdge && !edgeNearSent) {
      edgeNearSent = true;
      send('pet:edge-near');
    }
  }, 16);
}

/** Registers the narrow, typed IPC surface exposed to the renderer. */
function registerIpc(): void {
  ipcMain.handle('settings:get', async () => settings);
  ipcMain.handle('settings:save', async (_event, patch: Partial<PetSettings>) => {
    settings = await settingsStore.save({ ...settings, ...patch });
    app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin });
    resizePetWindow();
    send('settings:changed', settings);
    return settings;
  });
  ipcMain.on('window:interactive', (_event, interactive: boolean) => {
    petWindow?.setIgnoreMouseEvents(!interactive, { forward: true });
  });
  ipcMain.on('window:drag', (_event, active: boolean) => {
    petWindow?.setIgnoreMouseEvents(false);
    if (active) { petWindow?.focus(); }
    setDragging(active);
    if (!active) edgeNearSent = false;
  });
  ipcMain.on('pet:walk', (_event, direction: -1 | 1, duration: number) => startWalking(direction, duration));
  ipcMain.on('window:layout', (_event, layout: PetLayout) => {
    activeLayout = layout === 'window' ? 'window' : 'portrait';
    resizePetWindow();
  });
  ipcMain.on('pet:context-menu', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    buildPetMenu().popup({ window: window ?? undefined });
  });
}

app.whenReady().then(async () => {
  settings = await settingsStore.load();
  app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin });
  registerIpc();
  petWindow = createPetWindow();
  createTray();
  app.on('activate', () => { if (!petWindow) { petWindow = createPetWindow(); } else { petWindow.showInactive(); } });
});

app.on('before-quit', () => { tray?.destroy(); });




