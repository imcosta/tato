// The speaker and the party. A round-cornered speaker stands on the floor, left of the cushion, with a
// cone that beats and a big green button. A touch plays the first song, the next touches the next
// ones, and after the last it turns off. While a song sounds the cone beats, little notes float out
// and Tato dances to it; the disco song is a party: the room dims softly, a mirror ball comes down
// and slow, soft spots of colour glide over the wall and the floor (never a flash, never a blink).
// The child's voice, if there is one, makes Tato do a special step and the lights glide faster.

import * as Phaser from 'phaser';
import { BALL_ART, NOTE_COLORS, SPEAKER_ART, type NoteColor } from '../../art/room-party';
import { loadRoomSongs, songLoaded, startRoomSong, type RoomMusic } from '../../audio/room-music';
import { sounds, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import {
  PARTY_DIM,
  SONGS,
  SPOTS,
  SPOT_PLANS,
  beatMs,
  beatPulse,
  beatsBetween,
  movesOn,
  nextSong,
  spotAt,
  spotSpeed,
  swayFor,
  type Song,
} from '../../content/room-party';
import { lighter, PALETTE as P, toNumber } from '../colors';
import { vibrate } from '../screen';
import { BALL, DEPTH, FLOOR, SPEAKER, type Feature, type Room } from './types';

/** The speaker's feet stand a little in front of the skirting board. */
const BASE_Y = SPEAKER.y + 30;
/** Where a touch counts as the speaker (wide, for a young child's finger). */
const HIT = { halfWidth: 170, top: FLOOR - 390, bottom: FLOOR + 60 };
/** The audio is told about a beat this long before it is due, so it can be scheduled exactly. */
const LOOKAHEAD_MS = 220;
const BALL_REST_Y = BALL.y;
const BALL_UP_Y = -(BALL.y + BALL_ART.radius + 180);
const GLINTS = 4;
const SPOT_ALPHA = 0.3;
/** Tato's turn around: only so often, even if the child keeps shouting. */
const TWIRL_GAP_MS = 1400;
const MAX_NOTES = 6;

/** What a test can read and do. */
export interface PartyFeature extends Feature {
  /** The song that sounds (an index into SONGS), or null. */
  readonly song: number | null;
  /** Where the sound comes from now: 'file', 'synth', or null when silent. */
  readonly mode: 'file' | 'synth' | null;
  /** Beats of the song that have happened. */
  readonly beats: number;
  /** The mirror ball hangs in the room (or is on its way). */
  ballVisible(): boolean;
  /** How much of the party's light there is, 0 to 1. */
  readonly light: number;
  /** The soft spots of light (for looking at them). */
  readonly spots: readonly Phaser.GameObjects.Image[];
  readonly box: Phaser.GameObjects.Container;
  /** All four song files are loaded (otherwise the small tunes play). */
  songsReady(): boolean;
  /** The same as a touch on the speaker. */
  press(): void;
  /** Ms until the speaker next invites a touch with a "pip" (if the room is calm). */
  readonly inviteIn: number;
  /** The speaker goes "pip" now. */
  invite(): void;
  /** How many times Tato did the special step for the voice or the party. */
  readonly twirls: number;
  /** The lights' own clock (it runs faster for a moment after the child's voice). */
  readonly lightClock: number;
}

export function createParty(room: Room): PartyFeature {
  const scene = room.scene;

  // --- The speaker ------------------------------------------------------------------------
  const art = SPEAKER_ART;
  const box = scene.add.container(SPEAKER.x, BASE_Y).setDepth(DEPTH.furniture).setName('speaker');
  const body = scene.add.image(0, 0, 'party-speaker').setOrigin(0.5, 1);
  const cone = scene.add.image(art.cone.x - art.width / 2, art.cone.y - art.height, 'party-cone');
  const button = scene.add.image(art.button.x - art.width / 2, art.button.y - art.height, 'party-button-play');
  const dots = SONGS.map((song, i) =>
    scene.add
      .image(art.dotsX[i]! - art.width / 2, art.dotsY - art.height, 'party-dot')
      .setTint(song.color)
      .setAlpha(0.35),
  );
  box.add([body, cone, button, ...dots]);

  // --- The mirror ball (above the veil: it shines even when the room is dim) ------------------
  const rig = scene.add.container(BALL.x, BALL_UP_Y).setDepth(DEPTH.veil + 1).setVisible(false).setName('mirror-ball');
  const string = scene.add.rectangle(0, BALL_REST_Y - (BALL_ART.cy - 12), 8, 1600, toNumber(lighter(P.slate, 0.35))).setOrigin(0.5, 1);
  const ballOrigin = BALL_ART.cy / BALL_ART.size;
  const ballA = scene.add.image(0, BALL_REST_Y, 'party-ball-a').setOrigin(0.5, ballOrigin);
  const ballB = scene.add.image(0, BALL_REST_Y, 'party-ball-b').setOrigin(0.5, ballOrigin).setAlpha(0);
  const glints = Array.from({ length: GLINTS }, () => scene.add.image(0, BALL_REST_Y, 'party-glint').setAlpha(0));
  rig.add([string, ballA, ballB, ...glints]);

  // --- The soft spots of light ---------------------------------------------------------------
  const spots = SPOT_PLANS.slice(0, SPOTS).map((plan) =>
    scene.add
      .image(0, 0, 'party-spot')
      .setTint(plan.color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(plan.scale)
      .setDepth(DEPTH.lights)
      .setAlpha(0)
      .setVisible(false),
  );

  // --- State ----------------------------------------------------------------------------------
  let index: number | null = null;
  let song: Song | null = null;
  let music: RoomMusic | null = null;
  let clock = 0; // ms into the song
  let previous = -1; // where the clock stood the last time the beats were counted
  let beats = 0; // beats of the song that have happened
  let audioBeat = 0; // the next beat the audio has not been told about
  let sinceTouch = 0;
  let asleepFor = 0;
  let swaying = false;
  let partyOn = false;
  let dimmed = false;
  let light = 0;
  let lightClock = 0;
  let boost = 0;
  let voiceOn = false;
  let notes = 0;
  let twirling = false;
  let twirlAt = -TWIRL_GAP_MS;
  let twirls = 0;
  let lastFrame = performance.now();
  let quiet = 0; // ms since anything happened in the room
  let inviteIn = 8000 + Math.random() * 4000;
  let ballTween: Phaser.Tweens.Tween | null = null;
  const catScale = room.cat.scaleX;
  const place = { x: 0, y: 0 };

  const hearing = room.on((what) => {
    quiet = 0;
    sinceTouch = 0;
    // The lamp or the bed ends the party: it is time for sleep.
    if (what === 'lightsOut' || what === 'slept' || what === 'newDay') stop();
  });

  // The songs are loaded a moment after the room opens, in the background (not with the game).
  const loading = setTimeout(() => void loadRoomSongs(), 800);

  // --- Helpers ----------------------------------------------------------------------------------
  const canDrive = (): boolean => room.awake() && room.holder === null;

  function showButton(): void {
    button.setTexture(song ? 'party-button-next' : 'party-button-play');
    dots.forEach((dot, i) => {
      const on = i === index;
      dot.setAlpha(on ? 1 : 0.35).setScale(on ? 1.3 : 1);
    });
  }

  function applySway(): void {
    if (!song) return;
    const s = swayFor(song, clock);
    room.cat.sway(s.lean, s.stretch, s.periodMs);
    swaying = true;
  }

  function stopSway(): void {
    if (swaying) room.cat.still();
    swaying = false;
  }

  function floatNote(): void {
    if (notes >= MAX_NOTES) return;
    const names = Object.keys(NOTE_COLORS) as NoteColor[];
    const color = names[Math.floor(Math.random() * names.length)]!;
    const x = SPEAKER.x + Phaser.Math.Between(-70, 70);
    const y = BASE_Y - art.height + art.cone.y - 120;
    const note = scene.add.image(x, y, `party-note-${Math.random() < 0.5 ? 'a' : 'b'}-${color}`).setDepth(DEPTH.fx).setScale(0.4).setAlpha(0.95);
    notes++;
    scene.tweens.add({
      targets: note,
      x: x + Phaser.Math.Between(20, 150),
      y: y - Phaser.Math.Between(300, 420),
      angle: Phaser.Math.Between(-18, 18),
      duration: 2400,
      ease: 'Sine.out',
      scale: { value: 0.9, ease: 'Back.out' },
      alpha: { value: 0, ease: 'Quad.in' },
      onComplete: () => {
        notes--;
        note.destroy();
      },
    });
  }

  /** Tato turns around and back with a hop and a happy face. */
  function twirl(): void {
    if (twirling || !canDrive()) return;
    twirling = true;
    twirls++;
    scene.tweens.add({
      targets: room.cat,
      scaleX: -catScale,
      duration: 240,
      yoyo: true,
      ease: 'Sine.inOut',
      onComplete: () => {
        room.cat.scaleX = catScale;
        twirling = false;
      },
    });
    room.cat.hop(560);
    room.cat.face('happy', 900);
    const head = room.head();
    room.sparkle(head.x, head.y - 60, 6);
  }

  function hopToys(): void {
    let hopped = 0;
    for (const toy of room.toys()) {
      if (hopped >= 3) break;
      const matter = toy.body as MatterJS.BodyType | null;
      if (!matter || toy.getData('food') || toy.y < FLOOR - 220 || Math.abs(matter.velocity.y) > 1.5 || Math.random() < 0.4) continue;
      toy.setVelocityY(-(5 + Math.random() * 3));
      toy.setAngularVelocity((Math.random() - 0.5) * 0.12);
      hopped++;
    }
  }

  function onBeat(beat: number): void {
    if (!song) return;
    const moves = movesOn(song, beat);
    if (canDrive()) {
      if (moves.hop && !room.cat.flying) room.cat.hop(song.dance === 'party' ? 500 : 460);
      if (moves.face) room.cat.face(moves.face, moves.face === 'yawning' ? 1300 : 800);
      if (moves.spin) twirl();
      // The sway is asked again now and then (the lullaby slows down as it goes).
      if (!swaying || beat % 8 === 0) applySway();
    }
    if (moves.note) floatNote();
    if (moves.toys) hopToys();
  }

  // --- The party ----------------------------------------------------------------------------------
  function startParty(): void {
    if (partyOn) return;
    partyOn = true;
    if (!room.state.dark) {
      room.dim(PARTY_DIM, 1600);
      dimmed = true;
    }
    ballTween?.stop();
    rig.setVisible(true);
    ballTween = scene.tweens.add({ targets: rig, y: 0, duration: 1900, ease: 'Sine.out' });
    spots.forEach((spot) => spot.setVisible(true));
  }

  function stopParty(): void {
    if (!partyOn) return;
    partyOn = false;
    ballTween?.stop();
    ballTween = scene.tweens.add({
      targets: rig,
      y: BALL_UP_Y,
      duration: 1500,
      ease: 'Sine.in',
      onComplete: () => {
        if (!partyOn) rig.setVisible(false);
      },
    });
    if (dimmed) {
      dimmed = false;
      // The lamp (the bedtime feature) owns the dark; and a sleeping Tato's room is dark as the scene wants it.
      if (!room.state.dark) room.dim(room.awake() ? 0 : 1, 1400);
    }
  }

  // --- Songs ------------------------------------------------------------------------------------
  function start(next: number): void {
    music?.stop(300);
    const chosen = SONGS[next]!;
    index = next;
    song = chosen;
    clock = 0;
    previous = -1;
    beats = 0;
    audioBeat = 0;
    asleepFor = 0;
    sinceTouch = 0;
    music = startRoomSong(chosen);
    room.state.music = true;
    if (chosen.wakes && !room.awake()) room.wakeUp();
    if (chosen.dance === 'party') startParty();
    else stopParty();
    stopSway();
    if (canDrive()) applySway();
    showButton();
    room.did('music');
    if (chosen.key === 'lullaby') room.did('lullaby');
    if (chosen.dance === 'party') room.did('party');
  }

  function stop(): void {
    if (!song) return;
    music?.stop(700);
    music = null;
    song = null;
    index = null;
    room.state.music = false;
    stopSway();
    stopParty();
    showButton();
    room.did('musicOff');
  }

  // --- The speaker invites ----------------------------------------------------------------------
  function invite(): void {
    if (song) return;
    inviteIn = 18_000 + Math.random() * 8000;
    tone({ from: 880, to: 1245, ms: 130, volume: 0.1, wave: 'triangle' });
    voice.ignoreFor(260);
    scene.tweens.killTweensOf([box, button]);
    box.setAngle(0).setScale(1);
    scene.tweens.add({
      targets: box,
      angle: { from: -4, to: 4 },
      duration: 110,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.inOut',
      onComplete: () => box.setAngle(0),
    });
    scene.tweens.add({ targets: button, scale: 1.2, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.inOut', onComplete: () => button.setScale(1) });
    // A little note peeks out from behind the top of the speaker.
    const top = BASE_Y - art.height + 36;
    const peek = scene.add.image(SPEAKER.x + 20, top + 30, 'party-note-b-yellow').setDepth(DEPTH.furniture - 1).setScale(0.7);
    scene.tweens.add({
      targets: peek,
      y: top - 100,
      angle: { from: -8, to: 10 },
      duration: 900,
      ease: 'Sine.out',
      yoyo: true,
      hold: 500,
      onComplete: () => peek.destroy(),
    });
  }

  function press(): void {
    sinceTouch = 0;
    room.touched();
    sounds.pop();
    vibrate(20);
    scene.tweens.killTweensOf([box, button]);
    box.setAngle(0).setScale(1);
    button.setScale(1);
    scene.tweens.add({ targets: box, scaleY: 0.95, scaleX: 1.03, duration: 80, yoyo: true, ease: 'Sine.out', onComplete: () => box.setScale(1) });
    const next = nextSong(index);
    if (next === null) stop();
    else start(next);
  }

  // --- The feature --------------------------------------------------------------------------------
  const feature: PartyFeature = {
    get song() {
      return index;
    },
    get mode() {
      return music?.mode ?? null;
    },
    get beats() {
      return beats;
    },
    get light() {
      return light;
    },
    get inviteIn() {
      return inviteIn;
    },
    get twirls() {
      return twirls;
    },
    get lightClock() {
      return lightClock;
    },
    spots,
    box,
    ballVisible: () => rig.visible,
    songsReady: () => SONGS.every(songLoaded),
    press,
    invite,

    down(x, y) {
      if (Math.abs(x - SPEAKER.x) > HIT.halfWidth || y < HIT.top || y > HIT.bottom) return false;
      press();
      return true;
    },

    voice(on) {
      voiceOn = on;
      if (!on || !song) return;
      // The special step, and (at the party) the lights glide faster for a moment.
      if (!canDrive() || scene.time.now - twirlAt < TWIRL_GAP_MS) return;
      twirlAt = scene.time.now;
      if (song.dance === 'yawn') {
        room.cat.hop(400);
        room.cat.face('happy', 1200);
        const head = room.head();
        room.sparkle(head.x, head.y - 60, 6);
      } else {
        twirl();
      }
    },

    /** Tato is dancing: he must not nod off. The lullaby is the one that lets him sleep. */
    busy: () => song !== null && song.dance !== 'yawn',

    update() {
      // Real time, not the frame's (which the engine caps when the device is slow): the beats follow the audio's clock.
      const now = performance.now();
      const dt = Math.min(now - lastFrame, 1000);
      lastFrame = now;
      quiet += dt;

      // The light of the party comes and goes slowly.
      const target = partyOn ? 1 : 0;
      light += (target - light) * (1 - Math.exp(-dt / 700));
      if (Math.abs(target - light) < 0.005) light = target;
      boost += ((voiceOn && partyOn ? 1 : 0) - boost) * (1 - Math.exp(-dt / (voiceOn ? 250 : 1200)));
      if (light > 0) {
        lightClock += dt * spotSpeed(boost);
        for (let i = 0; i < spots.length; i++) {
          spotAt(i, lightClock, place);
          spots[i]!.setPosition(place.x, place.y).setAlpha(SPOT_ALPHA * light);
        }
        // The ball turns slowly: two tilings faded into one another, glints that travel round it.
        ballB.setAlpha(0.5 + 0.5 * Math.sin(lightClock * 0.0011));
        rig.setRotation(Math.sin(lightClock * 0.0006) * 0.035);
        for (let i = 0; i < GLINTS; i++) {
          const turn = lightClock * 0.0009 + (i * Math.PI) / 2;
          const front = Math.max(0, Math.cos(turn));
          glints[i]!
            .setPosition(Math.sin(turn) * BALL_ART.radius * 0.82, BALL_REST_Y + Math.sin(i * 2.3) * BALL_ART.radius * 0.55)
            .setAlpha(front * front * 0.9 * light)
            .setScale(0.45 + 0.4 * front);
        }
      } else if (spots[0]?.visible) {
        spots.forEach((spot) => spot.setVisible(false));
      }

      if (!song) {
        cone.setScale(1);
        // A "pip" now and then, when the room is calm and it is not night.
        inviteIn -= dt;
        if (inviteIn <= 0) {
          if (quiet > 3500 && room.holder === null && !room.state.dark && !room.cat.flying) invite();
          else inviteIn = 2000;
        }
        return;
      }

      // --- A song sounds ---
      clock += dt;
      sinceTouch += dt;
      const bm = beatMs(song.bpm);

      // Tell the audio about the beats that are about to come, and the picture about the ones that came.
      while (audioBeat * bm <= clock + LOOKAHEAD_MS) {
        music?.beat(audioBeat, Math.max(0, audioBeat * bm - clock));
        audioBeat++;
      }
      for (let n = Math.min(4, beatsBetween(previous, clock, song.bpm)); n > 0; n--) onBeat(beats++);
      previous = clock;

      // The cone punches on each beat.
      const pulse = beatPulse(clock, song.bpm);
      cone.setScale(1 + 0.13 * pulse);
      box.setScale(1 + 0.008 * pulse, 1 - 0.006 * pulse);

      // Tato may be busy with someone else (the bath): then he is not driven, and he picks the dance up again after.
      if (canDrive()) {
        if (!swaying) applySway();
      } else stopSway();

      // The lullaby ends by itself when Tato is asleep; any song ends if the room has been left alone for long.
      if (song.dance === 'yawn' && room.cat.state === 'asleep') {
        asleepFor += dt;
        if (asleepFor > 3000 && clock > 20_000) stop();
      } else {
        asleepFor = 0;
      }
      if (song && sinceTouch > song.maxMs) stop();
    },

    destroy() {
      clearTimeout(loading);
      hearing();
      music?.stop(300);
      music = null;
    },
  };
  return feature;
}
