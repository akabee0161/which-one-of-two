// 1 回分（5 問）の問題を作る。どの問も 2 枚で、2 枚は別の種類（ぞうとトマト）。
// 5 問の中で同じ絵は 2 度出さない（10 枚とも別）。続けて遊ぶときの重複は避けない（記録を残さないため）。

import type { Item, ItemsFile } from '../common/assets';
import { ROUND_SIZE } from '../common/progress';

export type Question = {
  answer: Item;
  /** answer を含む 2 枚。並びは混ぜてある */
  choices: [Item, Item];
};

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** 足りないときは、何が足りないかを示す Error を投げる */
export function buildQuestions(file: ItemsFile, random: () => number = Math.random): Question[] {
  const need = ROUND_SIZE * 2;
  const byCategory = new Map<string, Item[]>();
  for (const item of file.items) {
    byCategory.set(item.category, [...(byCategory.get(item.category) ?? []), item]);
  }
  if (byCategory.size < 2) {
    throw new Error(`問題を作れない: 絵のある種類が 2 つ未満（${byCategory.size} つ）`);
  }
  if (file.items.length < need) {
    throw new Error(`問題を作れない: 絵が ${need} 個未満（${file.items.length} 個）`);
  }
  // 1 つの種類から取れるのは ROUND_SIZE 個まで（それより多いと、同じ種類どうしの組ができてしまう）
  const usable = [...byCategory.values()].reduce((n, l) => n + Math.min(l.length, ROUND_SIZE), 0);
  if (usable < need) {
    throw new Error(
      `問題を作れない: 別の種類どうしの ${ROUND_SIZE} 組を作れない（種類ごとに ${ROUND_SIZE} 個までで ${usable} 個）`,
    );
  }

  // 混ぜた順に取り、ROUND_SIZE 個に達した種類は飛ばす。上の確かめで、必ず need 個そろう
  const taken = new Map<string, number>();
  const picked: Item[] = [];
  for (const item of shuffle(file.items, random)) {
    if (picked.length === need) break;
    const n = taken.get(item.category) ?? 0;
    if (n >= ROUND_SIZE) continue;
    taken.set(item.category, n + 1);
    picked.push(item);
  }

  // 種類ごとにまとめ、多い種類から並べる。どの種類も ROUND_SIZE 個以下なので、
  // i 番目と i + ROUND_SIZE 番目は必ず別の種類になる（行き止まりにならない組み方）
  const grouped = [...new Set(picked.map((item) => item.category))]
    .map((key) => picked.filter((item) => item.category === key))
    .sort((a, b) => b.length - a.length)
    .flat();

  const pairs = Array.from(
    { length: ROUND_SIZE },
    (_, i) => [grouped[i], grouped[i + ROUND_SIZE]] as [Item, Item],
  );
  return shuffle(pairs, random).map(([a, b]) => {
    const answer = random() < 0.5 ? a : b;
    const other = answer === a ? b : a;
    return { answer, choices: random() < 0.5 ? [answer, other] : [other, answer] };
  });
}
