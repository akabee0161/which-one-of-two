# どれかな？の開発の手引き

遊びの細かい決まりと、作り方・確かめ方をまとめた手引き。紹介は [README](../README.md) にある。

2 歳向けの知育ゲーム。字が読めなくても遊べる。

「〇〇は どれ？」と声で聞かれた絵を、2 枚の中から選ぶ。1 回 5 問で、正解すると下の点が 1 つ灯る（点数ではなく、進み具合）。間違えた絵は少し揺れるだけで、すぐ選び直せる。🔊 でもう一度聞ける。5 問のあとは「つづける」（▶）か「やめる」（🏠）を選ぶ。遊びの細かい決まりは `CLAUDE.md`。

公開先: https://ankardo.com/play/which-one-of-two/

## 作り方

- Vite + TypeScript + Vitest + Biome。`base` は `/play/which-one-of-two/`、ビルドの出力は `out/play/which-one-of-two/`
- `src/common/`: 知育ゲームで共通の部分（素材の一覧・音・長押し・タイトル画面・「？」・⏏・はねる動き）。ankardo の `templates/chiiku-game/` の写し（写した元は `template.md`）
- `src/game/`: このゲームの遊び（`questions.ts` が 5 問を作り、`game.ts` が画面と流れ）
- `public/chiiku/`: 共通素材（絵・声・一覧・クレジット）。ankardo の `shared-assets/chiiku/` のコピーで、手で直さない。コピーし直すには ankardo のフォルダで `./scripts/copy-assets.sh chiiku <このリポジトリのパス> [--no-cry]`（鳴き声 `cry/` を使わないゲームは `--no-cry`）。コピー元は `chiiku-assets.md`

```sh
npx npm@10 ci   # ロックファイルは CI と同じ npm 10 で作る。`npm install` は使わない（手元の npm が違うとロックが壊れ、deploy が止まる。依存を足すときは CLAUDE.md の手順）
npm run dev     # 開発サーバ（素材を入れてから）
npm test        # Vitest
npm run lint    # Biome
npm run build   # tsc → vite build（out/ に出る）
```

## クレジット

- 声: VOICEVOX:ずんだもん（タイトル画面の下に出す）
- 素材の出典と条件は `public/chiiku/CREDITS.md`
