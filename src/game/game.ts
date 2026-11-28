// どれかな？（2 択）の遊び。「〇〇は どれ？」と声で聞き、2 枚の絵から選ぶ。
// 正解: 絵がはね、点が 1 つ灯り、正解の音 → 「そう、〇〇！」。鳴り終わって NEXT_GAP_MS 後に次の問題。
// 不正解: 絵が少し揺れ、やさしい音。絵は消さない（2 択で消すと、残った方が正解だと分かってしまう）。

import { type ItemsFile, assetUrl } from '../common/assets';
import type { AudioPlayer } from '../common/audio';
import { WIGGLE_MS, createBouncer } from '../common/bounce';
import { createExitButton } from '../common/exit-button';
import { playCorrect, playWrong } from '../common/feedback';
import { createHelp } from '../common/help';
import { ROUND_SIZE, createProgressDots } from '../common/progress';
import { showRoundEnd } from '../common/round-end';
import { type Question, buildQuestions } from './questions';

export type GameDeps = {
  file: ItemsFile;
  audio: AudioPlayer;
  /** ゲームを終えるとき（⏏ の長押し・区切りの画面の「やめる」）。タイトル画面に戻る */
  onExit: () => void;
  /** 問題の並びを決める乱数（テスト用。既定は Math.random） */
  random?: () => number;
};

/** 正解の声が鳴り終わってから、次の問題を出すまでの間 */
export const NEXT_GAP_MS = 500;

const askUrl = (id: string) => assetUrl(`voice/ask-${id}.wav`);

export function startGame(root: HTMLElement, deps: GameDeps): void {
  const { file, audio, onExit } = deps;
  const random = deps.random ?? Math.random;

  const bouncer = createBouncer();
  const wiggler = createBouncer('wiggle', WIGGLE_MS);

  let questions: Question[] = [];
  let index = 0;
  let solved = 0;
  // 正解を受け付けた後、次の問題を出すまで、カードと 🔊 を受け付けない（連打・両方押しで二重に進まないように）
  let locked = false;
  // 問題を出し直す・終えるたびに増やす。古い問題の正解の続き（声の後の待ち）が、後から次へ進まないように
  let turn = 0;
  let nextTimer: ReturnType<typeof setTimeout> | undefined;

  const ask = () => {
    const question = questions[index];
    if (!question) return;
    // 声が読み込めなくても、遊びは続ける（前の声は audio.play が止める）
    audio.play(askUrl(question.answer.id)).catch((error: unknown) => {
      console.error(error);
    });
  };

  const stopAll = () => {
    turn++;
    clearTimeout(nextTimer);
    bouncer.clear();
    wiggler.clear();
  };

  // ⏏・？・🔊・点の並びは、問題を描き直しても同じものを使う（長押しの途中や、開いた説明が消えないように）
  const exit = createExitButton(() => {
    stopAll();
    audio.stop();
    onExit();
  });
  const help = createHelp();

  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'replay';
  replay.setAttribute('aria-label', 'もういちど きく');
  replay.textContent = '🔊';
  replay.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || locked) return;
    ask();
  });
  replay.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      if (!locked) ask();
    }
  });

  const dots = createProgressDots(ROUND_SIZE);
  const top = document.createElement('div');
  top.className = 'play-top';
  top.append(replay);
  const cardsRow = document.createElement('div');
  cardsRow.className = 'cards';
  const bottom = document.createElement('div');
  bottom.className = 'play-bottom';
  bottom.append(dots.el);

  const screen = document.createElement('main');
  screen.className = 'play-screen';
  screen.append(exit, help, top, cardsRow, bottom);

  const next = () => {
    index++;
    if (index < questions.length) {
      render();
      return;
    }
    stopAll();
    showRoundEnd(root, {
      total: ROUND_SIZE,
      audio,
      onContinue: startRound,
      // 「もういっかい やる？」の途中で押しても、タイトル画面に声が残らないように止める
      onQuit: () => {
        audio.stop();
        onExit();
      },
    });
  };

  const choose = (question: Question, item: Question['answer'], card: HTMLElement) => {
    if (locked) return;
    if (item !== question.answer) {
      // 入力は止めない（すぐ選び直せる）。点も変えない
      wiggler.bounce(card);
      playWrong(audio);
      return;
    }
    locked = true;
    bouncer.bounce(card);
    solved++;
    dots.set(solved);
    const mine = turn;
    void playCorrect(audio, assetUrl(`voice/ok-${item.id}.wav`)).then((completed) => {
      // false は ⏏ などで切られた印。終えた後・描き直した後は、次へ進まない
      if (!completed || mine !== turn) return;
      nextTimer = setTimeout(next, NEXT_GAP_MS);
    });
  };

  function render() {
    stopAll();
    locked = false;
    const question = questions[index];
    if (!question) return;

    audio.preload([
      ...question.choices.map((c) => askUrl(c.id)),
      assetUrl(`voice/ok-${question.answer.id}.wav`),
      assetUrl('sfx/correct.wav'),
      assetUrl('sfx/wrong.wav'),
    ]);

    const buttons = question.choices.map((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.id = item.id;
      card.setAttribute('aria-label', item.label);
      const img = document.createElement('img');
      img.src = assetUrl(`img/${item.id}.webp`);
      img.alt = '';
      img.draggable = false;
      card.append(img);
      // 子どもは指をすべらせて触ることが多い。click は指が動くと起きないので、触れた瞬間に選ぶ
      card.addEventListener('pointerdown', (e) => {
        // PC の右クリック・中クリックでは選ばない（タッチ・ペン・左クリックは button 0）
        if (e.button > 0) return;
        choose(question, item, card);
      });
      // キーボード（PC）: Enter・スペース。押しっぱなしの繰り返しでは選ばない
      card.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          choose(question, item, card);
        }
      });
      return card;
    });
    cardsRow.replaceChildren(...buttons);
    ask();
  }

  function startRound() {
    questions = buildQuestions(file, random);
    index = 0;
    solved = 0;
    dots.set(0);
    root.replaceChildren(screen);
    render();
  }

  startRound();
}
