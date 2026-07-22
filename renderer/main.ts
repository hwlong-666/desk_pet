import type { PetSettings } from '../src/shared/settings';
import { FrameSequencePlayer } from './animation/frame-sequence';
import { allSequences, artAssets, walkSequences } from './animation/sequences';
import { VisualEffects } from './animation/visual-effects';

type PetState =
  | 'idle' | 'sway' | 'look-mouse' | 'tidy' | 'walk' | 'happy' | 'kiss'
  | 'shy' | 'wave' | 'sleep' | 'drag' | 'dust-off' | 'celebrate' | 'peek';

const PET_NAME = '小鱼女王';
const INACTIVITY_LIMIT = 180_000;
const phrases = {
  'zh-CN': ['今天也要加油~', '好想喝奶茶~', '你回来啦~', '休息一下吧~', '毕业快乐~', '工作顺利~', '记得喝水~', '小鱼女王今天也很可爱~'],
  'en-US': ['You can do it!', 'Welcome back~', 'Take a little break!', 'Remember to drink water!', 'Have a lovely day~']
} as const;
const girl = document.querySelector<HTMLImageElement>('#girl')!;
const pet = document.querySelector<HTMLElement>('#pet')!;
const bubble = document.querySelector<HTMLElement>('#bubble')!;
const effects = document.querySelector<HTMLElement>('#effects')!;
const statusIcon = document.querySelector<HTMLElement>('#status-icon')!;
const settingsPanel = document.querySelector<HTMLElement>('#settings')!;
const framePlayer = new FrameSequencePlayer(girl);
const visualEffects = new VisualEffects(effects, statusIcon);
let settings: PetSettings;
let state: PetState = 'idle';
let paused = false;
let dragging = false;
let clickCount = 0;
let bubbleTimer = 0;
let stateTimer = 0;
let behaviorTimer = 0;
let clickTimer = 0;
let stopSleepEffects: (() => void) | undefined;
let alphaCanvas: HTMLCanvasElement | undefined;
let dragStart = { x: 0, y: 0 };
let dragDistance = 0;
let suppressClick = false;
let nearWindowEdge = false;
let peekPinned = false;
let inactivityTimer = 0;
let sleepingFromInactivity = false;

/** Starts the renderer after Electron has delivered persisted settings. */
async function boot(): Promise<void> {
  settings = await window.petApi.getSettings();
  framePlayer.preload(allSequences);
  bindControls();
  applySettings(settings);
  bindInteractions();
  bindMainProcessActions();
  scheduleBehavior();
  scheduleBubble();
  resetInactivityTimer();
}

/** Wires settings controls to the IPC-backed persistent settings store. */
function bindControls(): void {
  const controls: Array<[string, keyof PetSettings, 'value' | 'checked']> = [
    ['scale', 'scale', 'value'], ['opacity', 'opacity', 'value'], ['speed', 'speed', 'value'],
    ['volume', 'volume', 'value'], ['language', 'language', 'value'], ['fps', 'fps', 'value'],
    ['bubbles', 'showBubbles', 'checked'], ['login', 'launchAtLogin', 'checked']
  ];
  controls.forEach(([id, key, property]) => {
    const element = document.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
    element.addEventListener('change', () => {
      const raw = property === 'checked' ? (element as HTMLInputElement).checked : element.value;
      const numeric = ['scale', 'opacity', 'speed', 'volume', 'fps'].includes(key);
      void save({ [key]: numeric ? Number(raw) : raw } as Partial<PetSettings>);
    });
  });
  document.querySelector('#close-settings')!.addEventListener('click', closeSettings);
}

/** Connects tray and context-menu commands to renderer animations. */
function bindMainProcessActions(): void {
  window.petApi.onSettings(toggleSettings);
  window.petApi.onSettingsChanged(applySettings);
  window.petApi.onPause((value) => {
    paused = value;
    resetInactivityTimer();
    enterState(value ? 'idle' : 'happy', value ? 0 : 1200);
    if (!value) scheduleBehavior();
  });
  window.petApi.onSpeak(showRandomBubble);
  window.petApi.onWalkNow(() => enterState('walk', 3500));
  window.petApi.onEdgeNear(() => { nearWindowEdge = true; });
  window.petApi.onAction((action) => {
    resetInactivityTimer();
    if (action === 'sleep') enterState('sleep', 9000);
    if (action === 'notify') playNotification();
    if (action === 'cute') playClickCombo();
    if (action === 'peek') enterState('peek', 7000);
  });
}

/** Applies all display settings without modifying the supplied character art. */
function applySettings(next: PetSettings): void {
  settings = next;
  pet.style.opacity = String(settings.opacity);
  (document.querySelector('#scale') as HTMLInputElement).value = String(settings.scale);
  (document.querySelector('#opacity') as HTMLInputElement).value = String(settings.opacity);
  (document.querySelector('#speed') as HTMLInputElement).value = String(settings.speed);
  (document.querySelector('#volume') as HTMLInputElement).value = String(settings.volume);
  (document.querySelector('#language') as HTMLSelectElement).value = settings.language;
  (document.querySelector('#fps') as HTMLSelectElement).value = String(settings.fps);
  (document.querySelector('#bubbles') as HTMLInputElement).checked = settings.showBubbles;
  (document.querySelector('#login') as HTMLInputElement).checked = settings.launchAtLogin;
}

/** Saves a small settings change and applies the normalized result. */
async function save(patch: Partial<PetSettings>): Promise<void> {
  applySettings(await window.petApi.saveSettings(patch));
}

/** Attaches click, drag, context-menu, and mouse-look behavior. */
function bindInteractions(): void {
  girl.addEventListener('load', createAlphaCanvas);
  if (girl.complete) createAlphaCanvas();
  pet.addEventListener('pointermove', handlePointerMove);
  girl.addEventListener('pointerdown', beginDrag);
  window.addEventListener('pointerup', finishDrag);
  girl.addEventListener('click', () => {
    resetInactivityTimer();
    if (state === 'sleep') {
      wakeUp();
      return;
    }
    if (suppressClick) { suppressClick = false; return; }
    if (!dragging) playClickCombo();
  });
  girl.addEventListener('dblclick', () => {
    resetInactivityTimer();
    visualEffects.spawnParticles(['✨', '🎓', '🌸'], 9);
    enterState('celebrate', 2400);
  });
  girl.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    resetInactivityTimer();
    window.petApi.showContextMenu();
  });
}

/** Starts the dangling drag pose. */
function beginDrag(event: PointerEvent): void {
  if (event.button !== 0) return;
  resetInactivityTimer();
  if (state === 'sleep') wakeUp();
  const wasPeeking = state === 'peek';
  if (wasPeeking) {
    peekPinned = false;
    enterState('drag');
  }
  dragging = true;
  dragStart = { x: event.screenX, y: event.screenY };
  dragDistance = 0;
  enterState('drag');
  visualEffects.showStatus('〰️');
  window.petApi.setDragging(true);
}

/** Plays a short clothes-dusting recovery after the character is released. */
function finishDrag(): void {
  if (!dragging) return;
  dragging = false;
  resetInactivityTimer();
  window.petApi.setDragging(false);
  suppressClick = dragDistance > 6;
  if (suppressClick) {
    visualEffects.spawnParticles(['·', '˙', '✦'], 7);
    if (nearWindowEdge) {
      nearWindowEdge = false;
      peekPinned = true;
      enterState('peek', 7000);
    } else {
      enterState('dust-off', 1500);
    }
  } else {
    enterState('idle');
  }
}

/** Updates alpha hit-testing and gives the character a subtle mouse-following pose. */
function handlePointerMove(event: PointerEvent): void {
  if (dragging) {
    dragDistance = Math.max(dragDistance, Math.hypot(event.screenX - dragStart.x, event.screenY - dragStart.y));
    return;
  }
  const interactive = isOpaque(event.offsetX, event.offsetY) || !settingsPanel.hidden;
  window.petApi.setInteractive(interactive);
  if (interactive) resetInactivityTimer();
  if (!interactive || dragging || state !== 'idle') return;
  const rotation = (event.offsetX / pet.clientWidth - .5) * 4;
  girl.className = 'look-mouse';
  girl.style.transform = `rotate(${rotation}deg)`;
  window.clearTimeout(stateTimer);
  stateTimer = window.setTimeout(() => enterState('idle'), 420);
}

/** Cycles through happy, kiss, and shy reactions for repeated clicks. */
function playClickCombo(): void {
  clickCount = clickCount % 3 + 1;
  window.clearTimeout(clickTimer);
  clickTimer = window.setTimeout(() => { clickCount = 0; }, 2200);
  if (clickCount === 1) {
    visualEffects.showStatus('😊');
    visualEffects.spawnParticles(['✨', '🌸'], 5);
    showBubble('我是小鱼女王~');
    enterState('wave', 2300);
  } else if (clickCount === 2) {
    visualEffects.showStatus('😘');
    visualEffects.spawnParticles(['💗', '💕', '♡'], 7);
    enterState('kiss', 1700);
  } else {
    visualEffects.showStatus('🥺');
    visualEffects.spawnParticles(['💦', '♡'], 5);
    enterState('shy', 1900);
  }
}

/** Wakes the pet after inactivity and gives the user immediate feedback. */
function wakeUp(): void {
  sleepingFromInactivity = false;
  showBubble('你叫醒我啦~');
  visualEffects.showStatus('☀️');
  visualEffects.spawnParticles(['✨', '🌸'], 5);
  enterState('happy', 1700);
}

/** Shows a light-bulb or sparkle response to a simulated notification. */
function playNotification(): void {
  visualEffects.showStatus(Math.random() > .5 ? '💡' : '✨');
  visualEffects.spawnParticles(['✨', '✦', '🌸'], 8);
  enterState('happy', 1800);
  showBubble(settings.language === 'zh-CN' ? '收到啦~' : 'Got it~');
}

/** Creates a local alpha map so only visible character pixels capture the mouse. */
function createAlphaCanvas(): void {
  alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = girl.naturalWidth;
  alphaCanvas.height = girl.naturalHeight;
  alphaCanvas.getContext('2d')?.drawImage(girl, 0, 0);
}

/** Returns whether the pointer is currently over a visible source-image pixel. */
function isOpaque(x: number, y: number): boolean {
  if (!alphaCanvas) return x > 20 && x < pet.clientWidth - 20 && y > 8 && y < pet.clientHeight - 5;
  const context = alphaCanvas.getContext('2d', { willReadFrequently: true });
  if (!context) return true;
  const mappedX = Math.min(alphaCanvas.width - 1, Math.max(0, Math.floor(x * alphaCanvas.width / pet.clientWidth)));
  const mappedY = Math.min(alphaCanvas.height - 1, Math.max(0, Math.floor(y * alphaCanvas.height / pet.clientHeight)));
  return context.getImageData(mappedX, mappedY, 1, 1).data[3]! > 16;
}

/** Sets an animation state and restores idle after an optional duration. */
function enterState(next: PetState, duration = 0): void {
  state = next;
  if (next !== 'sleep') sleepingFromInactivity = false;
  girl.style.transform = '';
  stopSleepEffects?.();
  stopSleepEffects = undefined;
  framePlayer.show(artAssets.default);
  window.petApi.setLayout('portrait');
  if (next === 'walk') {
    const direction: -1 | 1 = Math.random() > .5 ? 1 : -1;
    framePlayer.play(direction === -1 ? walkSequences.left : walkSequences.right);
    window.petApi.walk(direction, duration || 3500);
  }
  if (next === 'sleep') {
    framePlayer.show(artAssets.sleep);
    stopSleepEffects = visualEffects.startSleep();
  }
  if (next === 'drag') framePlayer.show(artAssets.drag);
  if (next === 'wave') framePlayer.show(artAssets.wave);
  if (next === 'peek') {
    framePlayer.show(artAssets.peek);
    window.petApi.setLayout('window');
  }
  girl.className = next;
  window.clearTimeout(stateTimer);
  if (next === 'peek' && peekPinned) return;
  if (duration) stateTimer = window.setTimeout(() => enterState('idle'), duration);
}

/** Schedules one weighted idle action every ten seconds. */
function scheduleBehavior(): void {
  window.clearTimeout(behaviorTimer);
  if (paused || dragging) return;
  behaviorTimer = window.setTimeout(() => {
    const next = pick<PetState>(['sway', 'sway', 'tidy', 'wave', 'wave', 'wave', 'happy', 'happy', 'walk']);
    if (next === 'wave' || next === 'happy') {
      visualEffects.showStatus(next === 'wave' ? '😊' : '💖');
      visualEffects.spawnParticles(next === 'wave' ? ['🌸', '✨'] : ['💗'], 4);
    }
    enterState(next, random(1500, 3500));
    scheduleBehavior();
  }, 10_000);
}

/** Displays a translated random phrase. */
function showRandomBubble(): void {
  if (!settings.showBubbles || paused) return;
  showBubble(pick(phrases[settings.language]));
}

/** Shows one speech bubble for four seconds. */
function showBubble(message: string): void {
  bubble.textContent = `${PET_NAME}：${message}`;
  bubble.classList.add('visible');
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => bubble.classList.remove('visible'), 4000);
}

/** Restarts the three-minute idle countdown after any direct interaction. */
function resetInactivityTimer(): void {
  window.clearTimeout(inactivityTimer);
  inactivityTimer = window.setTimeout(() => {
    if (paused || dragging || state === 'sleep') return;
    sleepingFromInactivity = true;
    showBubble('我先睡一会儿啦，叫我就醒~');
    enterState('sleep');
  }, INACTIVITY_LIMIT);
}

/** Schedules the next autonomous speech bubble. */
function scheduleBubble(): void {
  window.setTimeout(() => { showRandomBubble(); scheduleBubble(); }, random(30_000, 90_000));
}

/** Toggles the settings panel while preserving mouse interaction. */
function toggleSettings(): void {
  settingsPanel.hidden = !settingsPanel.hidden;
  window.petApi.setInteractive(true);
}

/** Closes the settings panel and returns to normal hit testing. */
function closeSettings(): void {
  settingsPanel.hidden = true;
}

/** Selects a random item from a non-empty list. */
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/** Produces an integer inside an inclusive range. */
function random(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

void boot();
