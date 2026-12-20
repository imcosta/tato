import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

const SPEAKER = { x: 180, y: 900 };
const CAT = { x: 700, y: 900 };

async function enter(page: Page, url = '/?nomic&scene=SleepingCat'): Promise<void> {
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat'));
  // The features are built a moment after the scene starts.
  await page.waitForFunction(() => Boolean((window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { party?: { box?: unknown } } }).features.party?.box));
}

interface Reading {
  song: number | null;
  mode: 'file' | 'synth' | null;
  ball: boolean;
  light: number;
  music: boolean;
  happened: string[];
  veil: number;
  cat: string;
  beats: number;
  headX: number;
  headY: number;
  altitude: number;
  twirls: number;
  inviteIn: number;
  ready: boolean;
  spotAlpha: number;
  lightClock: number;
}

function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      features: Record<string, never>;
      room: { state: { music: boolean } };
      happened: string[];
      night: { alpha: number };
      cat: { state: string; altitude: number; headPosition: { x: number; y: number } };
    };
    const party = scene.features.party as unknown as {
      song: number | null;
      mode: 'file' | 'synth' | null;
      beats: number;
      light: number;
      twirls: number;
      inviteIn: number;
      lightClock: number;
      spots: Array<{ alpha: number }>;
      ballVisible(): boolean;
      songsReady(): boolean;
    };
    return {
      song: party.song,
      mode: party.mode,
      ball: party.ballVisible(),
      light: party.light,
      music: scene.room.state.music,
      happened: [...scene.happened],
      veil: scene.night.alpha,
      cat: scene.cat.state,
      beats: party.beats,
      headX: scene.cat.headPosition.x,
      headY: scene.cat.headPosition.y,
      altitude: scene.cat.altitude,
      twirls: party.twirls,
      inviteIn: party.inviteIn,
      ready: party.songsReady(),
      spotAlpha: party.spots[0]!.alpha,
      lightClock: party.lightClock,
    };
  });
}

/** Touches the speaker `times` times, waiting a moment between touches. */
async function touchSpeaker(page: Page, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await tap(page, SPEAKER.x, SPEAKER.y);
    await page.waitForTimeout(120);
  }
}

/** A wav of a quiet tone, to stand in for the song files (a file's name does not decide how it is decoded). */
function fakeSong(seconds = 2): Buffer {
  const rate = 22050;
  const n = Math.round(seconds * rate);
  const data = Buffer.alloc(44 + n * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + n * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 330 * i) / rate) * 0.05 * 32767), 44 + i * 2);
  return data;
}

test.describe('the speaker and the party', () => {
  test.describe.configure({ timeout: 60_000 });

  test('a touch starts the first song: the music is on and Tato wakes up to dance', async ({ page }) => {
    await enter(page);
    expect((await read(page)).cat).toBe('asleep');
    await touchSpeaker(page);
    await expect.poll(async () => (await read(page)).music).toBe(true);
    const now = await read(page);
    expect(now.song).toBe(0);
    expect(now.happened).toContain('music');
    expect(now.happened).toContain('woke');
    expect(now.cat).toBe('awake');
    await page.screenshot({ path: 'test-results/room-party-calm.png' });
  });

  test('touches go through the four songs and then it turns off', async ({ page }) => {
    await enter(page);
    const songs: Array<number | null> = [];
    for (let i = 0; i < 5; i++) {
      await touchSpeaker(page);
      songs.push((await read(page)).song);
    }
    expect(songs).toEqual([0, 1, 2, 3, null]);
    const end = await read(page);
    expect(end.music).toBe(false);
    expect(end.happened.filter((w) => w === 'music')).toHaveLength(4);
    expect(end.happened).toContain('musicOff');
    expect(end.happened).toContain('lullaby');
    expect(end.happened).toContain('party');
  });

  test('the disco song is a party: dim (not dark), the ball comes down, soft lights glide; they go when it changes', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page, 3);
    await expect.poll(async () => (await read(page)).song).toBe(2);
    expect((await read(page)).happened).toContain('party');
    await expect.poll(async () => (await read(page)).ball).toBe(true);
    await expect.poll(async () => Math.abs((await read(page)).veil - 0.45), { timeout: 8000 }).toBeLessThan(0.03);
    await expect.poll(async () => (await read(page)).light, { timeout: 8000 }).toBeGreaterThan(0.9);
    // The lights move, and softly: sampled twice, the clock goes on and the alpha is the soft one.
    const a = await read(page);
    await page.waitForTimeout(500);
    const b = await read(page);
    expect(b.lightClock).toBeGreaterThan(a.lightClock);
    expect(b.spotAlpha).toBeGreaterThan(0.1);
    expect(b.spotAlpha).toBeLessThan(0.45);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/room-party-disco.png' });

    // The next song (the lullaby) ends the party.
    await touchSpeaker(page);
    await expect.poll(async () => (await read(page)).ball, { timeout: 8000 }).toBe(false);
    await expect.poll(async () => (await read(page)).veil, { timeout: 8000 }).toBeLessThan(0.05);
    await expect.poll(async () => (await read(page)).light, { timeout: 8000 }).toBe(0);
    await page.screenshot({ path: 'test-results/room-party-lullaby.png' });
  });

  test('the lullaby tells it, and does not wake a sleeping Tato', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page, 3);
    // Tato goes back to sleep while the music is on (as the scene does it).
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { fallAsleep(): void } };
      scene.room.fallAsleep();
    });
    await expect.poll(async () => (await read(page)).cat).toBe('asleep');
    await touchSpeaker(page);
    const now = await read(page);
    expect(now.song).toBe(3);
    expect(now.happened).toContain('lullaby');
    await page.waitForTimeout(800);
    expect((await read(page)).cat).toBe('asleep');
  });

  test('Tato dances while a song sounds and is still when it is off', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page, 2); // the jolly song
    await expect.poll(async () => (await read(page)).beats, { timeout: 8000 }).toBeGreaterThan(2);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 30; i++) {
      const r = await read(page);
      xs.push(r.headX);
      ys.push(r.headY);
      await page.waitForTimeout(120);
    }
    const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);
    expect(Math.max(spread(xs), spread(ys))).toBeGreaterThan(25);

    await touchSpeaker(page, 3); // disco, lullaby, off
    await expect.poll(async () => (await read(page)).music).toBe(false);
    // Wait for the cat to settle, then it must not move.
    await expect
      .poll(
        async () => {
          const first = await read(page);
          await page.waitForTimeout(900);
          const second = await read(page);
          return Math.abs(first.headX - second.headX) + Math.abs(first.headY - second.headY) + second.altitude;
        },
        { timeout: 20_000 },
      )
      .toBeLessThan(4);
  });

  test('dancing does not stop the child from petting Tato', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page);
    await expect.poll(async () => (await read(page)).cat).toBe('awake');
    // He jumps when the music wakes him: the tap waits until he is back on the cushion.
    await page.waitForTimeout(500);
    await expect.poll(() => page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { cat: { altitude: number } }).cat.altitude), { timeout: 10_000 }).toBeLessThan(2);
    expect((await read(page)).happened).not.toContain('petted');
    await tap(page, CAT.x, 640) /* his face: lower down is the belly, a tickle */;
    await expect.poll(async () => (await read(page)).happened, { timeout: 5000 }).toContain('petted');
    expect((await read(page)).music).toBe(true);
  });

  test('a piece of food still gets eaten while the music plays', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page, 2);
    await expect.poll(async () => (await read(page)).cat).toBe('awake');
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        cat: { headPosition: { x: number; y: number } };
        spawnToy(x: number, y: number, vx: number, vy: number, kind: object): void;
      };
      const head = scene.cat.headPosition;
      scene.spawnToy(head.x + 200, head.y + 40, 0, 0, { key: 'food-fish', shape: 'box', width: 200, height: 120, bounce: 0.2, food: true });
    });
    await expect
      .poll(() => page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { eaten: number }).eaten), { timeout: 10_000 })
      .toBeGreaterThan(0);
  });

  test('the lamp (lights out) ends the music and the party', async ({ page }) => {
    await enter(page);
    await touchSpeaker(page, 3);
    await expect.poll(async () => (await read(page)).ball).toBe(true);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { did(w: string): void } };
      scene.room.did('lightsOut');
    });
    await expect.poll(async () => (await read(page)).music).toBe(false);
    await expect.poll(async () => (await read(page)).ball, { timeout: 8000 }).toBe(false);
  });

  test('the speaker wiggles and goes "pip" by itself when the room is calm', async ({ page }) => {
    await enter(page);
    const angle = (): Promise<number> =>
      page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { party: { box: { angle: number } } } }).features.party.box.angle);
    const start = (await read(page)).inviteIn;
    expect(start).toBeLessThan(13_000);
    // It comes by itself (the first one after about 8 to 12 s); the timer then restarts at 18 s or more.
    await expect.poll(async () => (await read(page)).inviteIn, { timeout: 25_000, intervals: [200] }).toBeGreaterThan(15_000);
    // And a direct call makes it wiggle.
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { party: { invite(): void } } }).features.party.invite());
    let moved = false;
    for (let i = 0; i < 30 && !moved; i++) {
      moved = Math.abs(await angle()) > 1;
      await page.waitForTimeout(30);
    }
    expect(moved).toBe(true);
  });

  test('it does not invite while the room is dark (Tato sleeps at night)', async ({ page }) => {
    await enter(page);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { state: { dark: boolean } } };
      scene.room.state.dark = true;
    });
    await page.waitForTimeout(14_000);
    // The timer ran out and was set back to a short wait, not to a long one (which is what an invitation does).
    expect((await read(page)).inviteIn).toBeLessThan(5000);
  });

  test('with song files the music is a loop from the file, and a voice during it makes Tato do the special step', async ({ page }) => {
    await page.route('**/sound/music/room-*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/wav', body: fakeSong() }));
    await enter(page, '/?scene=SleepingCat');
    await page.waitForFunction(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { party: { songsReady(): boolean } } }).features.party.songsReady(), undefined, { timeout: 15_000 });
    await touchSpeaker(page);
    expect((await read(page)).mode).toBe('file');
    // The simulated microphone says a "voice" every five seconds; while the music plays, each one is a special step.
    await expect.poll(async () => (await read(page)).twirls, { timeout: 20_000, intervals: [250] }).toBeGreaterThan(0);
    expect((await read(page)).music).toBe(true);
  });

  test('without song files a quiet tune is played instead, and a voice still makes the special step', async ({ page }) => {
    await enter(page, '/?scene=SleepingCat');
    await touchSpeaker(page);
    expect((await read(page)).mode).toBe('synth');
    await expect.poll(async () => (await read(page)).twirls, { timeout: 25_000, intervals: [250] }).toBeGreaterThan(0);
  });
});
