import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioPlayer } from '../common/audio';
import { NEXT_GAP_MS, startGame } from './game';
import { ITEMS_21, seeded } from './test-helpers';

function fire(el: Element, type: string) {
  el.dispatchEvent(new Event(type, { bubbles: true }));
}

/** Promise の続き（then）を流し切る */
async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

type Pending = { url: string; resolve: (done: boolean) => void };

/** playToEnd は、テストが finish() を呼ぶまで鳴り続ける。stop() で全部 false になる */
function fakeAudio() {
  const pending: Pending[] = [];
  const audio = {
    unlock: vi.fn(),
    play: vi.fn().mockResolvedValue(undefined),
    playToEnd: vi.fn(
      (url: string) => new Promise<boolean>((resolve) => pending.push({ url, resolve })),
    ),
    preload: vi.fn(),
    stop: vi.fn(() => {
      for (const p of pending.splice(0)) p.resolve(false);
    }),
  };
  /** 鳴っている音を 1 つずつ最後まで鳴らす（正解の音 → 声） */
  const finish = async () => {
    for (let i = 0; i < 4; i++) {
      await flush();
      const p = pending.shift();
      if (!p) return;
      p.resolve(true);
    }
    await flush();
  };
  return { audio, finish, pending };
}

describe('startGame', () => {
  let root: HTMLElement;
  let fake: ReturnType<typeof fakeAudio>;
  let audio: AudioPlayer;
  let onExit: Mock<() => void>;

  const cards = () => [...root.querySelectorAll<HTMLButtonElement>('.card')];
  const dotsOn = () => root.querySelectorAll('.dot.on').length;
  const playedUrls = () => (fake.audio.play.mock.calls as [string][]).map(([url]) => url);
  /** 今の問題の答えの id（最後に鳴らした ask の声から） */
  const answerId = () => {
    const asks = playedUrls().filter((u) => u.includes('/voice/ask-'));
    const last = asks[asks.length - 1] ?? '';
    return /ask-(.+)\.wav$/.exec(last)?.[1] ?? '';
  };
  const answerCard = () => cards().find((c) => c.dataset.id === answerId());
  const wrongCard = () => cards().find((c) => c.dataset.id !== answerId());

  const solveCurrent = async () => {
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    await fake.finish();
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    fake = fakeAudio();
    audio = fake.audio as unknown as AudioPlayer;
    onExit = vi.fn();
    startGame(root, { file: ITEMS_21, audio, onExit, random: seeded(7) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows the exit, help and replay buttons, 2 cards and 5 dark dots, and asks the question', () => {
    expect(root.querySelector('.exit-button')?.textContent).toBe('⏏');
    expect(root.querySelector('.help-button')?.textContent).toBe('？');
    const replay = root.querySelector('.replay');
    expect(replay?.textContent).toBe('🔊');
    expect(replay?.getAttribute('aria-label')).toBe('もういちど きく');
    expect(cards()).toHaveLength(2);
    expect(root.querySelectorAll('.dot')).toHaveLength(5);
    expect(dotsOn()).toBe(0);
    expect(fake.audio.play).toHaveBeenCalledTimes(1);
    expect(playedUrls()[0]).toMatch(/^\/chiiku\/voice\/ask-.+\.wav$/);
    const ids = cards().map((c) => c.dataset.id);
    expect(ids).toContain(answerId());
    for (const card of cards()) {
      expect(card.querySelector('img')?.getAttribute('src')).toBe(
        `/chiiku/img/${card.dataset.id}.webp`,
      );
      expect(card.getAttribute('aria-label')).toBe(card.dataset.id);
    }
  });

  it('preloads both questions, the answer voice and the 2 sounds', () => {
    const urls = fake.audio.preload.mock.calls[0]?.[0] as string[];
    for (const card of cards()) expect(urls).toContain(`/chiiku/voice/ask-${card.dataset.id}.wav`);
    expect(urls).toContain(`/chiiku/voice/ok-${answerId()}.wav`);
    expect(urls).toContain('/chiiku/sfx/correct.wav');
    expect(urls).toContain('/chiiku/sfx/wrong.wav');
  });

  it('on the right card: bounces, lights a dot, plays the sound then the voice, and moves on', async () => {
    const first = answerId();
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    expect(card.classList.contains('bounce')).toBe(true);
    expect(dotsOn()).toBe(1);
    await fake.finish();
    expect((fake.audio.playToEnd.mock.calls as [string][]).map(([u]) => u)).toEqual([
      '/chiiku/sfx/correct.wav',
      `/chiiku/voice/ok-${first}.wav`,
    ]);
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS - 1);
    expect(answerId()).toBe(first);
    await vi.advanceTimersByTimeAsync(1);
    expect(answerId()).not.toBe(first);
    expect(fake.audio.play).toHaveBeenCalledTimes(2);
    expect(dotsOn()).toBe(1);
  });

  it('on the wrong card: wiggles and plays the soft sound; the card stays and the dots do not change', async () => {
    const card = wrongCard();
    if (!card) throw new Error('no wrong card');
    fire(card, 'pointerdown');
    expect(card.classList.contains('wiggle')).toBe(true);
    expect(playedUrls()).toContain('/chiiku/sfx/wrong.wav');
    expect(dotsOn()).toBe(0);
    expect(cards()).toHaveLength(2);
    expect(card.isConnected).toBe(true);
    const first = answerId();
    await solveCurrent();
    expect(answerId()).not.toBe(first);
  });

  it('answers only once when the right card is touched again or both are touched', async () => {
    const first = answerId();
    const right = answerCard();
    const wrong = wrongCard();
    if (!right || !wrong) throw new Error('no cards');
    fire(right, 'pointerdown');
    fire(right, 'pointerdown');
    fire(wrong, 'pointerdown');
    expect(dotsOn()).toBe(1);
    expect(wrong.classList.contains('wiggle')).toBe(false);
    await fake.finish();
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS * 4);
    expect(fake.audio.playToEnd).toHaveBeenCalledTimes(2);
    expect(answerId()).not.toBe(first);
    const asks = playedUrls().filter((u) => u.includes('/voice/ask-'));
    expect(asks).toHaveLength(2);
    expect(dotsOn()).toBe(1);
  });

  it('answers with Enter and space on a PC, but not with a held key', async () => {
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }));
    expect(dotsOn()).toBe(0);
    card.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(dotsOn()).toBe(1);
  });

  it('answers a click that comes alone (assistive technology), but not the click after a touch', async () => {
    const wrong = wrongCard();
    const card = answerCard();
    if (!wrong || !card) throw new Error('no cards');
    fire(wrong, 'pointerdown');
    fire(wrong, 'pointerup');
    wrong.click();
    // 触れた操作の click では、不正解の音が 2 度鳴らない
    expect(fake.audio.play).toHaveBeenCalledTimes(1 + 1);
    card.click();
    expect(dotsOn()).toBe(1);
  });

  it('asks again on a lone click of the replay button', () => {
    const replay = root.querySelector<HTMLButtonElement>('.replay');
    if (!replay) throw new Error('no replay');
    const before = fake.audio.play.mock.calls.length;
    replay.click();
    expect(fake.audio.play.mock.calls.length).toBe(before + 1);
  });

  it('closes the notice opened during the wait after the 5th answer, so it is not open when "continue" comes back', async () => {
    for (let i = 0; i < 4; i++) await solveCurrent();
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    await fake.finish();
    // 声の後の待ち（NEXT_GAP_MS）の間に、「？」を開く
    root.querySelector<HTMLButtonElement>('.help-button')?.click();
    expect(root.querySelector<HTMLElement>('.help-dialog')?.hidden).toBe(false);
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS);
    expect(root.querySelector('.round-end')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.continue-button')?.click();
    expect(root.querySelector<HTMLElement>('.help-dialog')?.hidden).toBe(true);
    for (const el of root.querySelectorAll('.play-screen > *')) {
      expect(el.hasAttribute('inert')).toBe(false);
    }
  });

  it('shows the round end after 5 right answers; continue starts a new round, quit exits once', async () => {
    for (let i = 0; i < 5; i++) await solveCurrent();
    const end = root.querySelector('.round-end');
    expect(end).not.toBeNull();
    const cont = root.querySelector<HTMLButtonElement>('.continue-button');
    const quit = root.querySelector<HTMLButtonElement>('.quit-button');
    expect(cont?.getAttribute('aria-label')).toBe('つづける');
    expect(quit?.getAttribute('aria-label')).toBe('やめる');
    cont?.click();
    expect(root.querySelector('.play-screen')).not.toBeNull();
    expect(cards()).toHaveLength(2);
    expect(dotsOn()).toBe(0);
    expect(playedUrls()[playedUrls().length - 1]).toMatch(/\/voice\/ask-/);

    for (let i = 0; i < 5; i++) await solveCurrent();
    const stops = fake.audio.stop.mock.calls.length;
    root.querySelector<HTMLButtonElement>('.quit-button')?.click();
    root.querySelector<HTMLButtonElement>('.quit-button')?.click();
    expect(onExit).toHaveBeenCalledTimes(1);
    // 「もういっかい やる？」が、タイトル画面で鳴り続けないように
    expect(fake.audio.stop.mock.calls.length).toBe(stops + 1);
  });

  it('stops the sound and exits when the exit button is held during the voice; never moves on', async () => {
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    await flush();
    // 正解の音を鳴らし終え、「そう、〇〇！」の途中にする
    fake.pending.shift()?.resolve(true);
    await flush();
    expect(fake.pending.map((p) => p.url)).toEqual([`/chiiku/voice/ok-${card.dataset.id}.wav`]);
    const exit = root.querySelector('.exit-button');
    if (!exit) throw new Error('no exit button');
    fire(exit, 'pointerdown');
    await vi.advanceTimersByTimeAsync(1500);
    expect(fake.audio.stop).toHaveBeenCalled();
    expect(onExit).toHaveBeenCalledTimes(1);
    const asks = playedUrls().filter((u) => u.includes('/voice/ask-')).length;
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS * 10);
    await flush();
    expect(playedUrls().filter((u) => u.includes('/voice/ask-')).length).toBe(asks);
  });

  it('does not move on when the exit button is held in the gap after the voice', async () => {
    const first = answerId();
    const card = answerCard();
    const exit = root.querySelector('.exit-button');
    if (!card || !exit) throw new Error('no buttons');
    // 長押しの 1.5 秒は、待ちの 0.5 秒より長い。先に長押しを始め、待ちの途中で長押しが成るようにする
    fire(exit, 'pointerdown');
    await vi.advanceTimersByTimeAsync(1200);
    fire(card, 'pointerdown');
    await fake.finish();
    await vi.advanceTimersByTimeAsync(300);
    expect(onExit).toHaveBeenCalledTimes(1);
    const before = fake.audio.play.mock.calls.length;
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS * 10);
    expect(fake.audio.play.mock.calls.length).toBe(before);
    expect(answerId()).toBe(first);
  });

  it('moves on after the gap even when the sounds cannot be read, without showing an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.audio.playToEnd.mockRejectedValue(new Error('HTTP 404'));
    const first = answerId();
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    await flush();
    await vi.advanceTimersByTimeAsync(NEXT_GAP_MS);
    expect(answerId()).not.toBe(first);
    expect(root.textContent).not.toMatch(/読み込め|エラー|HTTP/);
    expect(console.error).toHaveBeenCalled();
  });

  it('keeps playing when the question voice and the soft sound cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.audio.play.mockRejectedValue(new Error('HTTP 404'));
    const replay = root.querySelector('.replay');
    const wrong = wrongCard();
    if (!replay || !wrong) throw new Error('no buttons');
    fire(replay, 'pointerdown');
    fire(wrong, 'pointerdown');
    await flush();
    expect(console.error).toHaveBeenCalledTimes(2);
    expect(root.textContent).not.toMatch(/読み込め|エラー|HTTP/);
    const first = answerId();
    await solveCurrent();
    expect(answerId()).not.toBe(first);
  });

  it('asks again with the replay button, but not while the answer is being praised', async () => {
    const replay = root.querySelector('.replay');
    if (!replay) throw new Error('no replay button');
    fire(replay, 'pointerdown');
    expect(fake.audio.play).toHaveBeenCalledTimes(2);
    expect(playedUrls()[1]).toBe(playedUrls()[0]);
    const card = answerCard();
    if (!card) throw new Error('no answer card');
    fire(card, 'pointerdown');
    fire(replay, 'pointerdown');
    expect(fake.audio.play).toHaveBeenCalledTimes(2);
  });

  it('keeps the exit, help, replay buttons and dots across questions', async () => {
    const exit = root.querySelector('.exit-button');
    const help = root.querySelector('.help');
    const replay = root.querySelector('.replay');
    const dots = root.querySelector('.progress');
    await solveCurrent();
    expect(root.querySelector('.exit-button')).toBe(exit);
    expect(root.querySelector('.help')).toBe(help);
    expect(root.querySelector('.replay')).toBe(replay);
    expect(root.querySelector('.progress')).toBe(dots);
  });
});
