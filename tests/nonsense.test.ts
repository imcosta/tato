import { describe, expect, it } from 'vitest';
import { NONSENSE_SHEET } from '../src/art/nonsense';
import { toSvg } from '../src/art/svg';
import { CAT, CAT_EFFECTS, COMMON_EFFECTS, SPECIALS, THINGS, outcomeFor, type EffectId } from '../src/content/nonsense';

const ALL_EFFECTS: EffectId[] = ['fly', 'confetti', 'hat', 'giant', 'rain', 'spin', 'legs', 'bounce', 'moon', 'stroll'];
const ids = THINGS.map((t) => t.id);
const pairs: Array<[string, string]> = [
  ...ids.flatMap((a) => ids.filter((b) => b !== a).map((b): [string, string] => [a, b])),
  ...ids.map((a): [string, string] => [a, CAT]),
];

describe('nonsense content', () => {
  it('every pair of things, and every thing on the cat, has an effect', () => {
    for (const [a, b] of pairs) expect(ALL_EFFECTS, `${a} > ${b}`).toContain(outcomeFor(a, b).effect);
  });

  it('the same pair always gives the same effect', () => {
    const first = pairs.map(([a, b]) => outcomeFor(a, b));
    const second = pairs.map(([a, b]) => outcomeFor(a, b));
    expect(second).toEqual(first);
    // A known pair, pinned so a change to the rule is noticed.
    expect(outcomeFor('baby', 'cake')).toEqual({ effect: 'moon', swapped: false });
    expect(outcomeFor('cake', 'baby')).toEqual({ effect: 'moon', swapped: true });
  });

  it('the common effects all show up, so there is variety', () => {
    const used = new Set(pairs.map(([a, b]) => outcomeFor(a, b).effect));
    for (const e of COMMON_EFFECTS) expect(used, e).toContain(e);
  });

  it('the cat never gets legs nor explodes as the target of a common pair', () => {
    for (const id of ids) expect(CAT_EFFECTS).toContain(outcomeFor(id, CAT).effect);
  });

  it('specials point at things that exist', () => {
    for (const s of SPECIALS) {
      expect([...ids, CAT]).toContain(s.a);
      expect([...ids, CAT]).toContain(s.b);
      expect(s.a).not.toBe(CAT);
    }
  });

  it('every thing has its drawing, with the size the content says', () => {
    for (const t of THINGS) {
      const d = NONSENSE_SHEET[t.texture];
      expect(d, t.texture).toBeDefined();
      expect([d!.width, d!.height]).toEqual([t.width, t.height]);
    }
    expect(NONSENSE_SHEET['icon-nonsense']).toMatchObject({ width: 300, height: 300 });
  });

  it.each(Object.entries(NONSENSE_SHEET))('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });
});
