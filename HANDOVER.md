# どれかな？ Handover

## 進捗
作業: 幼児向け知育ゲーム
工程:
1. 共通素材を作る（forge のコピー・21 種類の絵・声・鳴き声・copy-assets.sh）（完了）
2. なまえタッチを作って公開する（完了）
3. ひな形を作り、残りの 8 本を作って公開する ← 今ここ
段階: 実装（8 本中 1 本）
次にやること:
- このゲームは公開・カタログ登録・`develop` のプレビューまで済み。作業ページ（personal-work-hub）の PR #9（プレビューのリンク）が依頼者のマージ待ち
- このゲームの `src/common/` で直した 5 件（`audio.ts`・`exit-button.ts`・`common.css`・`activate.ts`・`help.ts`）を、ankardo のひな形に入れる（ankardo の HANDOVER.md に記載）

## 今の状態

- 遊びは実装済み（`src/game/questions.ts`・`game.ts`・`src/style.css`）。決まりは `CLAUDE.md` の「このゲームの遊びの決まり」
- 素材（`public/chiiku/`）は、ankardo の `scripts/copy-assets.sh chiiku . --no-cry` で入れたもの（コピー元は `chiiku-assets.md`）
- slug は、計画の `which-one-2` から `which-one-of-two` に変えた（依頼者の判断。「2」が何の数か分からないため）。4 択のゲームも同じ付け方で `which-one-of-four` にする

## 直していない申し送り

- `buildQuestions` が例外を出すと、「つづける」で区切りの画面のまま止まる（21 種類の素材では起きない）
- カードの大きさに vh・vw を使っている（dvh ではない）。スマホでアドレスバーが縮むときの見え方は未確認
- 音の鳴り終わりの知らせが届かないときは、音の長さ + 3 秒（`END_GRACE_MS`）で先へ進める。原因そのものは未確定
