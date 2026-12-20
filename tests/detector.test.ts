import { describe, expect, it } from 'vitest';
import { VoiceDetector, type VoiceEvent } from '../src/audio/detector';

const MS = 21.3;

/** Feeds the detector a constant level for a while and collects the events. */
function run(d: VoiceDetector, rms: number, ms: number): VoiceEvent[] {
  const events: VoiceEvent[] = [];
  for (let t = 0; t < ms; t += MS) {
    // A little variation, like a real microphone.
    const e = d.feed(rms * (0.9 + 0.2 * Math.abs(Math.sin(t))));
    if (e) events.push(e);
  }
  return events;
}

describe('VoiceDetector', () => {
  it('does not trigger on silence or on steady background noise', () => {
    const d = new VoiceDetector();
    expect(run(d, 0.002, 3000)).toEqual([]);
    expect(run(d, 0.006, 3000)).toEqual([]);
    expect(d.speaking).toBe(false);
  });

  it('detects a voice and its end', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    expect(run(d, 0.12, 600)).toEqual(['start']);
    expect(d.speaking).toBe(true);
    expect(run(d, 0.003, 600)).toEqual(['end']);
    expect(d.speaking).toBe(false);
  });

  it('starts in less than 100 ms', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    let ms = 0;
    while (d.feed(0.12) !== 'start') {
      ms += MS;
      expect(ms).toBeLessThan(100);
    }
  });

  it('ignores a very short knock', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    expect(d.feed(0.5)).toBeNull();
    expect(run(d, 0.003, 500)).toEqual([]);
  });

  it('does not cut the voice on a brief pause', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    run(d, 0.12, 400);
    expect(run(d, 0.003, 120)).toEqual([]);
    expect(run(d, 0.12, 400)).toEqual([]);
    expect(d.speaking).toBe(true);
  });

  it('adapts to a noisy room without getting stuck', () => {
    const d = new VoiceDetector();
    expect(run(d, 0.02, 6000).filter((e) => e === 'start').length).toBeLessThanOrEqual(1);
    run(d, 0.02, 2000);
    expect(d.speaking).toBe(false);
    expect(run(d, 0.25, 500)).toEqual(['start']);
  });

  it('with more sensitivity it detects quieter voices', () => {
    const low = new VoiceDetector({ sensitivity: 0.1 });
    const high = new VoiceDetector({ sensitivity: 0.9 });
    run(low, 0.002, 1000);
    run(high, 0.002, 1000);
    expect(run(low, 0.02, 500)).toEqual([]);
    expect(run(high, 0.02, 500)).toEqual(['start']);
  });

  it('does not listen while the game is making sound', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    d.ignoreFor(500);
    expect(run(d, 0.3, 450)).toEqual([]);
    expect(run(d, 0.003, 300)).toEqual([]);
    expect(run(d, 0.3, 300)).toEqual(['start']);
  });

  it('listens again as soon as a long sound is stopped early', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    d.ignoreFor(20_000);
    expect(run(d, 0.3, 400)).toEqual([]);
    run(d, 0.003, 200);
    d.listenAgain();
    expect(run(d, 0.3, 300)).toEqual(['start']);
  });

  it('if the game sounds in the middle of a voice, it does not cut it', () => {
    const d = new VoiceDetector();
    run(d, 0.003, 1000);
    run(d, 0.12, 300);
    d.ignoreFor(200);
    expect(run(d, 0.5, 200)).toEqual([]);
    expect(d.speaking).toBe(true);
    expect(run(d, 0.003, 600)).toEqual(['end']);
  });
});
