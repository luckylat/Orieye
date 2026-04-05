# Orieye 開発ガイド（Claude向け）

## プロジェクト概要

折り紙の折り操作で目標の折り目を作るパズルゲーム。ゼロ依存（npm なし）、ES Modules、GitHub Pages デプロイ。

## 技術スタック

- HTML / CSS / JavaScript (ES Modules, `<script type="module">`)
- Canvas 2D API（描画）
- Web Worker（BFS ソルバー、パズル生成）
- ビルドツールなし、バンドラなし
- ローカル開発: `python -m http.server 3000`

## ブランチ構成

- `main`: コアゲーム完成版
- `3d`: Three.js 3D折りアニメーション（CDN import map）
- `create`: パズル自動生成 + エンドレスモード
- `with-mouse`: マウスドラッグ折り操作

## 開発ルール

### 機能追加時に必ずやること

1. **テストを同時に書く** — 機能実装とテストはセットで1コミットにする。後回しにしない
2. **ブラウザで動作確認** — `python -m http.server 3000` で `/test/index.html` を開いて全パス確認
3. **適宜コミット** — 承認不要。意味のある単位でこまめにコミットする

### テスト

- フレームワーク: `test/test-runner.js`（ブラウザ用ミニマルフレームワーク）
- テストファイル: `test/test-*.js`
- テスト実行: ブラウザで `/test/index.html` を開く
- `describe` / `it` / `assert`（ok, equal, near, notNull, isNull, isTrue, isFalse, throws）
- 非同期テスト（Worker等）は Promise で結果を収集し、index.html 側で追加表示する方式
- テストファイル追加時は `test/index.html` の import にも追加する
- Worker を使うテストでは、テストページからの相対パスに注意（`/js/solver-worker.js` のように絶対パスを使う）

### ファイル構成

```
js/
  geometry.js       幾何計算（Point, Line, Segment, clipLineToSquare）
  paper.js          折り紙状態管理（辺、折り目、参照点、undo）
  game.js           ゲームロジック（判定、スコア、進捗保存）
  puzzle.js         パズル定義（手動、難易度別）
  renderer.js       Canvas 2D 描画
  animation.js      2D疑似3Dアニメーション
  solver.js         ソルバー管理（Worker通信）
  solver-worker.js  Web Worker（BFS探索、パズル生成）
  ui.js             UIイベント管理
  main.js           初期化・画面遷移
  tutorial.js       チュートリアル
  generator.js      パズル自動生成ラッパー [create]
  drag-fold.js      ドラッグ折り操作 [with-mouse]
  renderer3d.js     Three.js 3Dレンダリング [3d]
  split-geometry.js 3D折り用幾何計算 [3d]
test/
  test-runner.js    テストフレームワーク
  test-geometry.js  幾何計算テスト
  test-paper.js     Paper テスト
  test-game.js      Game テスト
  test-drag-fold.js DragFold テスト [with-mouse]
  test-generator.js Generator テスト [create]
  test-split-geometry.js 3D幾何テスト [3d]
  index.html        テストランナーページ
```

### 注意点

- **ブラウザキャッシュ**: ES Modules はブラウザにキャッシュされる。変更が反映されない場合は import パスに `?v=N` を一時的に付けて確認し、確認後に外す
- **座標系**: 折り紙は [0,1]x[0,1] の単位正方形。Canvas では Y軸反転（`1-y`）
- **直線表現**: `ax+by+c=0` 正規化形式（`a^2+b^2=1`）
- **誤差許容**: `EPS = 1e-9`（geometry.js）。テスト用は `1e-6`
- **Web Worker**: import 文が使えない。必要な幾何計算は Worker 内に再実装されている
- **Three.js**: CDN 経由（`import map` で `"three"` を解決）。npm 不使用
- **SSH**: リモートは `git@github.com:luckylat/orieye.git`。push 時にパスフレーズが必要
