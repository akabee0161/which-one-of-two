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

/** 5 問・各 2 枚・2 枚は別の種類・10 枚とも別・choices に answer が入る */
function expectValidRound(file: ItemsFile, random: () => number) {
  const questions = buildQuestions(file, random);
  expect(questions).toHaveLength(ROUND_SIZE);
  const ids = questions.flatMap((q) => q.choices.map((c) => c.id));
  expect(new Set(ids).size).toBe(ROUND_SIZE * 2);
  for (const q of questions) {
    expect(q.choices).toHaveLength(2);
    expect(q.choices[0].category).not.toBe(q.choices[1].category);
    expect(q.choices).toContain(q.answer);
  }
}

describe('buildQuestions', () => {
  it('makes 5 questions of 2 cards from different categories, with 10 different pictures', () => {
    expectValidRound(FILE, seeded(1));
  });

  it('always succeeds with the 21 items, whatever the random numbers', () => {
    for (let seed = 0; seed < 200; seed++) expectValidRound(FILE, seeded(seed));
  });

  it('also succeeds when random always returns 0 or almost 1', () => {
    expectValidRound(FILE, () => 0);
    expectValidRound(FILE, () => 0.999999);
  });

  it('puts the answer first about half of the time', () => {
    let first = 0;
    let firstAll = 0;
    for (let seed = 0; seed < 200; seed++) {
      const questions = buildQuestions(FILE, seeded(seed));
      if (questions[0]?.choices[0] === questions[0]?.answer) first++;
      firstAll += questions.filter((q) => q.choices[0] === q.answer).length;
    }
    expect(first).toBeGreaterThanOrEqual(60);
    expect(first).toBeLessThanOrEqual(140);
    // 2 問目以降も偏らない（200 回 × 5 問）
    expect(firstAll).toBeGreaterThanOrEqual(400);
    expect(firstAll).toBeLessThanOrEqual(600);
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
