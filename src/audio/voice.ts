// Connects the microphone to the detector and notifies the game with events.
// It does not know about Phaser.

import { VoiceDetector } from './detector';

export interface Vocalization {
  /** Audio of the vocalization, mono. */
  samples: Float32Array;
  sampleRate: number;
  durationMs: number;
}

interface Events {
  voiceStart: () => void;
  voiceEnd: (v: Vocalization) => void;
  level: (rms: number) => void;
}

export type MicrophoneState = 'off' | 'requesting' | 'listening' | 'denied';

const MAX_SECONDS = 4;
/** Frames before the start that are kept, so the onset is not cut off. */
const PREVIOUS_FRAMES = 6;

export class Voice {
  readonly detector = new VoiceDetector();
  state: MicrophoneState = 'off';
  /** Vocalizations since the game was opened. */
  count = 0;
  level = 0;
  context: AudioContext | null = null;

  private listeners: { [K in keyof Events]: Set<Events[K]> } = {
    voiceStart: new Set(),
    voiceEnd: new Set(),
    level: new Set(),
  };
  private previous: Float32Array[] = [];
  private current: Float32Array[] = [];
  private startMs = 0;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;

  on<K extends keyof Events>(event: K, listener: Events[K]): () => void {
    this.listeners[event].add(listener);
    return () => this.listeners[event].delete(listener);
  }

  get speaking(): boolean {
    return this.detector.speaking;
  }

  /** Must be called from a touch: the browser requires it. */
  async start(): Promise<MicrophoneState> {
    if (this.state === 'listening' || this.state === 'requesting') return this.state;
    this.state = 'requesting';
    try {
      this.context ??= new AudioContext({ latencyHint: 'interactive' });
      await this.context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
      });
      await this.context.audioWorklet.addModule(`${import.meta.env.BASE_URL}worklets/frames.js`);
      const source = this.context.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(this.context, 'frames');
      node.port.onmessage = (e: MessageEvent<{ rms: number; samples: Float32Array }>) =>
        this.receive(e.data.rms, e.data.samples);
      source.connect(node);
      this.stream = stream;
      this.node = node;
      this.state = 'listening';
    } catch {
      // Without a microphone the game goes on: the voice is an extra.
      this.state = 'denied';
    }
    return this.state;
  }

  /** Stops listening and releases the microphone (the browser's indicator goes off). */
  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.node) {
      this.node.port.onmessage = null;
      this.node.disconnect();
    }
    this.stream = null;
    this.node = null;
    this.previous = [];
    this.current = [];
    this.level = 0;
    this.state = 'off';
  }

  /** So that the game's own speaker does not count as voice. */
  ignoreFor(ms: number): void {
    this.detector.ignoreFor(ms);
  }

  /** Ends an ongoing `ignoreFor` early, when the sound was stopped. */
  listenAgain(afterMs = 0): void {
    this.detector.listenAgain(afterMs);
  }

  private receive(rms: number, samples: Float32Array): void {
    this.level = rms;
    for (const l of this.listeners.level) l(rms);

    const event = this.detector.feed(rms);
    if (event === 'start') {
      this.current = [...this.previous, samples];
      this.startMs = performance.now();
      for (const l of this.listeners.voiceStart) l();
    } else if (this.detector.speaking) {
      const maximum = (MAX_SECONDS * (this.context?.sampleRate ?? 48000)) / samples.length;
      if (this.current.length < maximum) this.current.push(samples);
    } else if (event === 'end') {
      this.count++;
      const vocalization = this.assemble();
      for (const l of this.listeners.voiceEnd) l(vocalization);
    }

    this.previous.push(samples);
    if (this.previous.length > PREVIOUS_FRAMES) this.previous.shift();
  }

  private assemble(): Vocalization {
    const total = this.current.reduce((n, f) => n + f.length, 0);
    const samples = new Float32Array(total);
    let i = 0;
    for (const f of this.current) {
      samples.set(f, i);
      i += f.length;
    }
    this.current = [];
    return {
      samples,
      sampleRate: this.context?.sampleRate ?? 48000,
      durationMs: performance.now() - this.startMs,
    };
  }
}

export const voice = new Voice();
