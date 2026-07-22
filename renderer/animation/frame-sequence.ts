/** Describes a PNG image sequence played at a fixed frame rate. */
export interface FrameSequence {
  readonly frames: readonly string[];
  readonly fps: number;
  readonly loop: boolean;
}

/** Plays preloaded PNG frame sequences without modifying their artwork. */
export class FrameSequencePlayer {
  private timer: number | undefined;
  private currentSource = '';
  private readonly preloaded = new Set<string>();

  /** Creates a player that writes its current frame into the supplied image element. */
  public constructor(private readonly image: HTMLImageElement) {}

  /** Preloads all distinct source images for flicker-free future transitions. */
  public preload(sequences: readonly FrameSequence[]): void {
    sequences.flatMap((sequence) => sequence.frames).forEach((source) => {
      if (this.preloaded.has(source)) return;
      this.preloaded.add(source);
      const frame = new Image();
      frame.src = source;
    });
  }

  /** Stops timer-driven playback and displays one unmodified source image. */
  public show(source: string): void {
    this.stop();
    this.setFrame(source);
  }

  /** Plays a sequence immediately and returns to the final frame when it does not loop. */
  public play(sequence: FrameSequence): void {
    this.stop();
    let index = 0;
    this.setFrame(sequence.frames[index]!);
    const interval = Math.round(1000 / sequence.fps);
    this.timer = window.setInterval(() => {
      index += 1;
      if (index >= sequence.frames.length) {
        if (!sequence.loop) {
          this.stop();
          return;
        }
        index = 0;
      }
      this.setFrame(sequence.frames[index]!);
    }, interval);
  }

  /** Stops the active sequence timer. */
  public stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Writes a frame only when the source changes. */
  private setFrame(source: string): void {
    if (source === this.currentSource) return;
    this.currentSource = source;
    this.image.src = source;
  }
}
