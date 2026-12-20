// "Is someone speaking" detection from the energy of each audio frame.
// It knows neither the browser nor the game: it takes numbers and returns
// events, so it can be tested with synthetic audio.

export interface DetectorOptions {
  /** Length of each frame in milliseconds. */
  msPerFrame: number;
  /** From 0 (deaf) to 1 (very sensitive). */
  sensitivity: number;
  /** Time above the threshold before the voice counts as started. */
  msToStart: number;
  /** Time below the threshold before it counts as ended. */
  msToEnd: number;
}

export const DEFAULT_OPTIONS: DetectorOptions = {
  msPerFrame: 21.3,
  sensitivity: 0.5,
  msToStart: 40,
  msToEnd: 250,
};

export type VoiceEvent = 'start' | 'end' | null;

export class VoiceDetector {
  private options: DetectorOptions;
  /** Estimate of the background noise; it adapts while nobody speaks. */
  private noise = 0.003;
  private active = false;
  private msAbove = 0;
  private msBelow = 0;
  private msIgnore = 0;

  constructor(options: Partial<DetectorOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  get speaking(): boolean {
    return this.active;
  }

  get backgroundNoise(): number {
    return this.noise;
  }

  set sensitivity(value: number) {
    this.options.sensitivity = Math.min(1, Math.max(0, value));
  }

  get sensitivity(): number {
    return this.options.sensitivity;
  }

  /** Rising threshold: the energy to exceed for a voice to start. */
  get riseThreshold(): number {
    // Sensitivity 0 → floor 0.06 and 8 times the noise; 1 → floor 0.008 and 2.5 times.
    const s = this.options.sensitivity;
    const floor = 0.06 * Math.pow(0.008 / 0.06, s);
    const factor = 8 - 5.5 * s;
    return Math.max(floor, this.noise * factor);
  }

  /** Falling threshold: lower than the rising one, to avoid flickering. */
  get fallThreshold(): number {
    return this.riseThreshold * 0.55;
  }

  /**
   * Freezes detection for a while. Used while the game plays a loud sound,
   * so that the speaker does not count as voice.
   */
  ignoreFor(ms: number): void {
    this.msIgnore = Math.max(this.msIgnore, ms);
  }

  /** Ends an ongoing `ignoreFor` early, when the sound was stopped. */
  listenAgain(afterMs = 0): void {
    this.msIgnore = Math.min(this.msIgnore, afterMs);
  }

  feed(rms: number): VoiceEvent {
    const ms = this.options.msPerFrame;

    // While the game is sounding, the state stays frozen: no new voice
    // starts, and one already in progress is not cut.
    if (this.msIgnore > 0) {
      this.msIgnore -= ms;
      this.msAbove = 0;
      this.msBelow = 0;
      return null;
    }

    if (!this.active) {
      if (rms >= this.riseThreshold) {
        this.msAbove += ms;
        if (this.msAbove >= this.options.msToStart) {
          this.active = true;
          this.msAbove = 0;
          this.msBelow = 0;
          return 'start';
        }
      } else {
        this.msAbove = 0;
        // The noise estimate drops fast and rises slowly: a knock does not inflate it.
        const weight = rms < this.noise ? 0.2 : 0.02;
        this.noise += (rms - this.noise) * weight;
      }
      return null;
    }

    if (rms < this.fallThreshold) {
      this.msBelow += ms;
      if (this.msBelow >= this.options.msToEnd) {
        this.active = false;
        this.msBelow = 0;
        return 'end';
      }
    } else {
      this.msBelow = 0;
    }
    return null;
  }
}
