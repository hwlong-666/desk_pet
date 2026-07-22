import type { FrameSequence } from './frame-sequence';
import { generatedFrameAssets } from './generated-frame-manifest';

/** Immutable mapping of the supplied, original action images. */
export const artAssets = {
  default: '../../assets/girl.png',
  walkLeft: '../../assets/向左走路图.png',
  walkRight: '../../assets/向右散步图.png',
  sleep: '../../assets/睡觉图.png',
  drag: '../../assets/被拖拽.png',
  wave: '../../assets/坐下挥手图.png',
  peek: '../../assets/peek-transparent.png'
} as const;

/**
 * Current walk cycles use the supplied standing and step-key images as actual frames.
 * Replace the arrays with 4-8 consecutive PNG frames per direction when available.
 */
export const walkSequences: Record<'left' | 'right', FrameSequence> = {
  left: {
    frames: framesFor('walk-left', [artAssets.default, artAssets.walkLeft, artAssets.default, artAssets.walkLeft]),
    fps: 8,
    loop: true
  },
  right: {
    frames: framesFor('walk-right', [artAssets.default, artAssets.walkRight, artAssets.default, artAssets.walkRight]),
    fps: 8,
    loop: true
  }
};

/** Lists every currently configured sequence for image preloading. */
export const allSequences = Object.values(walkSequences);

/** Uses a supplied real frame set when it contains at least two images, otherwise keeps the safe fallback. */
function framesFor(name: string, fallback: readonly string[]): readonly string[] {
  const frames = generatedFrameAssets[name] ?? [];
  return frames.length >= 2 ? frames : fallback;
}
