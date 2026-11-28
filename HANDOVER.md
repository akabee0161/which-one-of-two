# どれかな？ Handover

## 進捗
作業: 幼児向け知育ゲーム
工程:
1. 共通素材を作る（forge のコピー・21 種類の絵・声・鳴き声・copy-assets.sh）（完了）
2. なまえタッチを作って公開する（完了）
3. ひな形を作り、残りの 8 本を作って公開する ← 今ここ
段階: 実装（7 タスク中 6）
次にやること:
- 依頼者が `feat/which-one-of-two` → `main` の PR をマージし、デプロイの成功を確かめる（マージで本番に出る）
- ankardo の計画 docs/superpowers/plans/2026-11-27-which-one-2.md の Task 7（カタログ登録・`develop` のプレビュー・作業ページのリンク）。計画の slug `which-one-2` は `which-one-of-two` に読み替える

## 今の状態

- 遊びは実装済み（`src/game/questions.ts`・`game.ts`・`src/style.css`）。決まりは `CLAUDE.md` の「このゲームの遊びの決まり」
- 素材（`public/chiiku/`）は、ankardo の `scripts/copy-assets.sh chiiku . --no-cry` で入れたもの（コピー元は `chiiku-assets.md`）
- slug は、計画の `which-one-2` から `which-one-of-two` に変えた（依頼者の判断。「2」が何の数か分からないため）。4 択のゲームも同じ付け方で `which-one-of-four` にする
