import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type ItemsFile, parseItems } from '../common/assets';
import { ROUND_SIZE } from '../common/progress';
import { buildQuestions } from './questions';
import { ITEMS_21, seeded } from './test-helpers';

// 素材が入っていれば実物の一覧で、無ければ同じ偏りの 21 種類で確かめる
const REAL_PATH = 'public/chiiku/items.json';
const FILE: ItemsFile = existsSync(REAL_PATH)
  ? parseItems(JSON.parse(readFileSync(REAL_PATH, 'utf-8')))
  : ITEMS_21;

function only(categories: Record<string, number>): ItemsFile {
  return {
    categories: Object.keys(categories).map((key) => ({ key, label: key })),
    items: Object.entries(categories).flatMap(([category, n]) =>
      Array.from({ length: n }, (_, i) => {
        const id = `${category}${i}`;
        return { id, category, label: id, kana: id, reading: id };
      }),
    ),
  };
}

describe('buildQuestions', () => {
  it('makes 5 questions of 2 cards from different categories, with 10 different pictures', () => {
    const questions = buildQuestions(FILE, seeded(1));
    expect(questions).toHaveLength(ROUND_SIZE);
    const ids = questions.flatMap((q) => q.choices.map((c) => c.id));
    expect(new Set(ids).size).toBe(ROUND_SIZE * 2);
    for (const q of questions) {
      expect(q.choices).toHaveLength(2);
      expect(q.choices[0].category).not.toBe(q.choices[1].category);
      expect(q.choices).toContain(q.answer);
    }
  });

  it('always succeeds with the 21 items, whatever the random numbers', () => {
    for (let seed = 0; seed < 200; seed++) {
      const questions = buildQuestions(FILE, seeded(seed));
      expect(questions).toHaveLength(ROUND_SIZE);
      for (const q of questions) {
        expect(q.choices[0].category).not.toBe(q.choices[1].category);
      }
      expect(new Set(questions.flatMap((q) => q.choices.map((c) => c.id))).size).toBe(10);
    }
  });

  it('also succeeds when random always returns 0 or almost 1', () => {
    expect(buildQuestions(FILE, () => 0)).toHaveLength(ROUND_SIZE);
    expect(buildQuestions(FILE, () => 0.999999)).toHaveLength(ROUND_SIZE);
  });

  it('puts the answer first about half of the time', () => {
    let first = 0;
    for (let seed = 0; seed < 200; seed++) {
      const [q] = buildQuestions(FILE, seeded(seed));
      if (q?.choices[0] === q?.answer) first++;
    }
    expect(first).toBeGreaterThanOrEqual(60);
    expect(first).toBeLessThanOrEqual(140);
  });

  it('names the shortage: only one category', () => {
    expect(() => buildQuestions(only({ animal: 12 }))).toThrow(/種類が 2 つ未満/);
  });

  it('names the shortage: fewer than 10 items', () => {
    expect(() => buildQuestions(only({ animal: 5, food: 4 }))).toThrow(/10 個未満（9 個）/);
  });

  it('names the shortage: too many from one category to make 5 pairs', () => {
    // どうぶつ 9 と たべもの 3 では、別の種類どうしの組が 3 つまでしか作れない
    expect(() => buildQuestions(only({ animal: 9, food: 3 }))).toThrow(/5 組/);
  });
});
