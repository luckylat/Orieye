# Orieye — 設計ドキュメント（再構築ガイド）

空のフォルダから本プロジェクト相当のものをコーディングエージェントが構築できるよう、**設計の決定事項 / 実装順序 / テスト戦略 / 現状の欠落**をまとめる。

---

## 1. プロダクト概要

**Orieye** は折り紙の折り操作でターゲット折り目を作るパズルゲーム。

- 単位正方形 `[0,1]×[0,1]` の紙に折り操作を行い、赤い点線（ターゲット）と一致する折り目を作るとクリア
- 少ない折り回数ほど高スコア（最大5つ星）
- 3種類の折り操作モード：辺合わせ / 2点通し / 点合わせ
- 物理的折り畳み表現：**全ての折り操作は紙を物理的に折り畳む**（2D+3D）
- 「開く」ボタンで1段階戻す。「戻す（Undo）」は操作履歴を取り消す（別概念）

---

## 2. アーキテクチャ決定（ADR）

### 2.1 ゼロ依存 / ビルドレス
- **決定**: npm / バンドラ不使用。ES Modules + `<script type="module">` のみ
- **理由**: GitHub Pages に直接デプロイでき、開発は `python -m http.server` だけ
- **例外**: Three.js は CDN `import map` で解決（`three`）

### 2.2 座標系
- **決定**: 論理座標は `[0,1]×[0,1]` 単位正方形。Canvas 描画時のみ Y 軸反転（`1-y`）
- **理由**: 折り紙の対称操作が美しく表現できる。正規化された線 `ax+by+c=0`（`a²+b²=1`）で等価判定が容易

### 2.3 直線表現
- **決定**: `Line(a, b, c)` 常に `a²+b²=1` に正規化。`c≥0` 側を正とするなどの符号規約
- **理由**: `equals` 比較・反射・距離計算が一貫する
- **誤差**: `EPS=1e-9`（幾何）、`1e-6`（テスト）

### 2.4 Paper 状態のイミュータブル化はしない
- **決定**: `Paper` は可変。`history[]` に「戻せる最小情報」（配列長やカウンタ）だけを push
- **理由**: 折り紙は状態が肥大しがち。差分スナップショットで軽量化

### 2.5 「折り重ね」をデフォルトに（重要な設計転換）
- **決定**: 全ての折り操作は foldStack に積まれ、物理的に折り畳まれる
  - 折り重なった状態で折り軸を引くと、反射チェインでミラー折り目が自動生成される
  - 「開く」ボタンは foldStack を 1 段 pop するだけ（履歴は触らない）
  - 「戻す（Undo）」は `history` を巻き戻し、folds / creases / foldStack 全てを復元
- **理由**: 「折り重ねモード」をトグルにしていた旧設計はユーザーが混乱する。物理的に折れる動作のみ許可する方が直感的

### 2.6 ソルバーを Web Worker 化
- **決定**: BFS 探索・パズル自動生成は `solver-worker.js` で実行
- **制約**: Worker は `import` 不可。`geometry.js` 相当の計算を Worker 内に再実装

### 2.7 3D は Three.js + 反射チェイン
- **決定**: `renderer3d.js` は `split-geometry.js` が計算する「折り畳みリージョン（反射履歴付き）」を元にメッシュを構築
- **データ構造**: 各リージョン `{ verts, flipped, reflections: Line[] }`
  - `reflections` が原紙 → 平面展開の変換チェイン
  - ミラー折り目は reflections の逆順で折り軸を変換して得る

---

## 3. ファイル構成

```
js/
  geometry.js        Point / Line / Segment、clipLineToSquare、isInUnitSquare
  paper.js           Paper 状態（辺・折り目・参照点・履歴・foldStack）
  game.js            ターゲット判定・スコア・進捗保存（localStorage）
  puzzle.js          パズル定義（難易度別配列）
  renderer.js        Canvas 2D 描画
  animation.js       2D 疑似 3D アニメーション（折り畳み中の見た目）
  solver.js          Worker 通信ラッパ
  solver-worker.js   BFS 探索本体（import 不可）
  ui.js              クリック / ホバー / モード管理
  main.js            エントリポイント・画面遷移（title/level-select/game/result）
  tutorial.js        初回チュートリアル
  renderer3d.js      Three.js メッシュ構築・折りアニメーション（CDN）
  split-geometry.js  3D 折り用：多角形分割・点/線反射・リージョン計算
css/style.css
index.html           4 画面（title / level-select / game / result）＋ tutorial overlay
test/
  test-runner.js     独自ミニフレームワーク（describe/it/assert）
  test-*.js
  index.html         全テストを import して実行
```

---

## 4. 構築ステップ（推奨順序）

コーディングエージェントが空フォルダから再現する際の推奨順。**各ステップで必ずテストを同時に書く**（CLAUDE.md の強制ルール）。

### Phase 1: 幾何基礎 [依存なし]
1. **`js/geometry.js`**
   - `Point(x,y)` — `equals`, `distance`
   - `Line(a,b,c)` 正規化コンストラクタ — `equals`, `containsPoint`, `intersection`, `isParallelTo`, `reflectPoint`, `static reflectLine(line, mirror)`, `static fromTwoPoints`, `static perpendicularBisector`, `static midline`, `static angleBisectors`
   - `Segment(p1,p2)` — `line` getter
   - `clipLineToSquare(line)` → `Segment|null`
   - `isInUnitSquare(p)`
2. **`test/test-geometry.js`** — 反射・交点・クリッピングの網羅テスト

### Phase 2: 紙の状態管理 [geometry 依存]
3. **`js/paper.js`**
   - `reset()` — 4 辺・4 角・空 creases・空 history・空 foldStack
   - `_addCreaseLine(line)` — 内部。crease 追加 + 交点を points に追加
   - `addCrease(line)` — 1 fold op として history に push、_addCreaseLine 呼び出し
   - `foldLineToLine / foldThroughPoints / foldPointToPoint` — 折り軸計算（addCrease は呼ばない、または呼ぶ版。UI 側で制御）
   - `performFold(line, foldSide)` — **本プロジェクトの心臓部**：
     - foldStack が空なら通常 addCrease
     - foldStack が非空なら `computeFoldedRegions` で各リージョンの反射チェインを取得し、線と交わるリージョンについて反射逆変換でミラー折り目を生成
     - 最後に foldStack に push、foldCount++
   - `unfold()` — foldStack を 1 つ pop（creases / history は不変）
   - `undo()` — history から 1 件 pop し、配列長を復元。foldStack は `Math.min(current, state.foldStackLen)` で長くしない
4. **`test/test-paper.js`** — addCrease / performFold（empty/folded）/ unfold / undo の分離テスト

### Phase 3: ゲームロジック [paper 依存]
5. **`js/puzzle.js`** — `Difficulty`, `PUZZLES`, `getPuzzlesByDifficulty`, `getPuzzleById`
6. **`js/game.js`** — `loadPuzzle`, `matchesTarget`, `onFold`, `onClearCallback`, `saveProgress/loadProgress`（localStorage）
7. **`test/test-game.js`**

### Phase 4: ソルバー（独立） [geometry 再実装]
8. **`js/solver-worker.js`** — BFS。geometry 計算を Worker 内に再実装
9. **`js/solver.js`** — Worker 通信ラッパ（postMessage / onmessage ベースの Promise API）
10. 絶対パス `/js/solver-worker.js` で Worker を起動（テストからも使うため）

### Phase 5: 2D UI [paper, renderer 依存]
11. **`js/renderer.js`** — Canvas 2D 描画（辺・折り目・ターゲット・ホバーハイライト）
12. **`js/animation.js`** — 疑似 3D 折り畳みアニメーション（2D キャンバスのみ）
13. **`js/ui.js`** — ヒットテスト・3 モード切り替え・`_executeFoldLineToLine` など
14. **`index.html`** — 4 画面 + tutorial overlay（モードボタン、開くボタン、Undo、Reset）
15. **`js/main.js`** — 画面遷移、`_startPuzzle`, `_onClear`

### Phase 6: 3D [split-geometry 依存]
16. **`js/split-geometry.js`**
    - `isOnEdge(p, seg)`
    - `splitPolygonAlongLine(poly, lineEq)` — 多角形を直線で 2 分割（凸・時計回り想定）
    - `reflectPointOverLine(p, a, b)`
    - `computeFoldedRegions(foldStack)` — 初期単位正方形から始め、各 fold でリージョンを分割・反射。`reflections: Line[]` を累積
    - `lineIntersectsPolygon(lineEq, verts)`
17. **`test/test-split-geometry.js`** — 反射チェイン・リージョン分割の徹底テスト
18. **`js/renderer3d.js`** — Three.js（CDN）。リージョンを Three.Mesh に変換。折りアニメーション（軸周り回転）、裏面テクスチャ

### Phase 7: 仕上げ
19. **`js/tutorial.js`** — モーダル表示、各モードの静的デモ Canvas
20. CSS、レベル選択画面、結果画面
21. GitHub Pages デプロイ設定（branch: `main`, folder: `/`）

---

## 5. 折り重ね設計の詳細（再現時の最大の落とし穴）

### 5.1 概念モデル

```
ユーザー操作列: fold A → fold B → fold C
foldStack:     [A]   → [A,B] → [A,B,C]
```

- 画面表示：紙は A→B→C の順で物理的に折り畳まれた見た目
- 折り目：平らに広げたときに残る線（creases 配列）

### 5.2 ミラー折り目の計算

`performFold(L)` 時、foldStack が `[A, B]` だとする：

1. `computeFoldedRegions([A, B])` が現在の折り畳み状態の **平面表示上の** リージョン群を返す
   - 各リージョン: `{ verts, flipped, reflections: Line[] }`
   - `reflections` は「原紙座標 → 平面表示座標」の反射変換列
2. 折り線 `L`（ユーザーが平面表示上で引いた線）を各リージョンに適用：
   - `lineIntersectsPolygon(L, verts)` で交差するリージョンのみ対象
   - 原紙座標での実際の折り目 = `L` を `reflections` の逆順に反射して得る
3. 原紙座標での折り目（重複除去後）を `_addCreaseLine` で追加

### 5.3 Undo と Unfold の分離

| 操作 | history | foldStack | creases |
|---|---|---|---|
| performFold | push | push | ミラー分 push |
| unfold | 触らない | pop 1 | 触らない |
| undo | pop 1 | `Math.min(current, restored)` | 復元 |

**Why**: ユーザーが「開く」で手前を開いた後に「戻す」を押しても、foldStack が短縮されたままでなければならない（勝手に再度折り畳まれない）。

---

## 6. テスト戦略

- **フレームワーク**: `test/test-runner.js`（自作、ブラウザネイティブ）
  - `describe(name, fn)`, `it(name, fn)`, `assert.{ok, equal, near, notNull, isNull, isTrue, isFalse, throws}`
- **実行**: `python -m http.server 3000` → `/test/index.html`
- **追加時の手順**:
  1. テストファイル作成 → `test-*.js`
  2. `test/index.html` の `<script type="module">` に `import` を追加
  3. 機能実装と**同じコミット**に含める（CLAUDE.md の強制ルール）
- **非同期（Worker）テスト**: Promise で結果収集、`index.html` で追加表示
- **ブラウザキャッシュ回避**: 一時的に `?v=N` を import に付けて確認後に外す

### 6.1 不足しているテストの種類
- UI 層（ui.js / main.js）は単体テスト不在。手動確認のみ
- 3D レンダラ（renderer3d.js）も同様

---

## 7. 現状の欠落機能（実装されていない / 弱い）

FEATURE.md と照合して整理。優先度別。

### P0（最重要）
- **3D 折り紙の完成度向上**
  - 現状：Three.js で折り畳みアニメーションは動くが、ユーザーからは「何をしているかわからない」との指摘
  - 不足：折り目ハイライト、折りたたみ段数の視覚表示、裏面の明確な区別、カメラ操作（現状固定視点）

### P1（高）
- **2 点通しモードの折り方修正**
  - 現状：`foldThroughPoints` は 2 点を通る直線を折り目として追加するだけ
  - 期待：実際の折り紙では 2 点を通す折り方は「点合わせ」の一種（対角線に沿って折る）になるはず
  - **要設計レビュー**
- **物理的に折れない操作の禁止**
  - 現状：折り軸が現在の紙の輪郭（折り畳まれた状態）を実際に横断しない場合でも折れてしまう
  - 対応：`lineIntersectsPolygon` を使って各リージョンとの交差を検査し、1 つも交差しなければ拒否（`performFold` 内にガード追加）
  - → P0 完了後に着手
- **動的折り検証テスト**
  - `performFold` 系の物理的整合性を自動検証するテスト基盤
  - 「折れない操作の禁止」と依存関係あり
- **開発基盤：CLAUDE.md 圧縮**
  - 現状 CLAUDE.md が冗長。`Docs/architecture.md` への分離推奨
  - 本ドキュメント（Docs/design.md）はその一部として機能する
- **開発基盤：テスト自動実行の Hook 化**
  - `.claude/settings.json` に `PostToolUse` hook で `/test/index.html` を自動起動
  - 機能追加時のテスト作成を決定的に保証

### P2（中）
- **完全構成的数体演算 (Constructible Number Field)**
  - 現状: `fmtRat` で `p√q/r` 形式（小さな無平方数 q）を検出して出力（A案）
  - 目標: 有理数体の有限回の二次拡大 Q(√k₁)(√k₂)… を正確に表現・演算する代数的数型の実装（B案）
  - **根拠**: Axiom 1–3 の fold で生成される係数はすべて構成的数（有理数の平方根の入れ子）に収まる。例外なし。
  - **将来的な利点**: 完全に精度劣化のない foldStack シリアライズ・再生が可能になる
  - 参考: `paper.js` の `fmtRat` / `parseRat` に拡張余地
- **パズル自動生成の本線取り込み**
  - `create` ブランチに存在。手動パズル数が少ない
- **マウスドラッグで折る操作**
  - `with-mouse` ブランチに存在。クリック 2 回より直感的
- **折った順のリプレイ機能**
  - 3D と組み合わせるとチュートリアル効果大
- **Skill 化（パズル追加手順、Worker テスト雛形）**
- **複雑なパズルの追加**

### P3（低）
- **紙の色変更**
- **ブランチ保護 / 自動 PR 作成**（人間作業）
- **`.claude/rules/` によるブランチ別ルール分離**

### その他の未整備
- **スコア 5 段階の根拠不明瞭**：`solver` で最小折り回数を取得しているが、`solver` がタイムアウトした場合の fallback が雑
- **3 モード以外の折り方**：山折り/谷折り指定、角を 1 点だけ折る「きつね」折りなど未対応
- **ターゲット表示の高度化**：色分け、折り順序のヒント、段階的ヒント
- **i18n**：現状日本語のみハードコード
- **アクセシビリティ**：キーボード操作、スクリーンリーダー対応
- **モバイル操作**：タッチイベント対応は未検証

---

## 8. コーディングエージェント向けメタルール

以下は CLAUDE.md に書いてあるが、再構築時に特に重要：

1. **テストを同時に書く** — 機能 1 つ = 1 コミット = 実装 + テスト
2. **ブラウザで動作確認** — `/test/index.html` 全パス + 実際の `/index.html` 操作
3. **適宜コミット** — 意味のある単位で
4. **Worker は import 不可** — 必要な幾何は再実装
5. **`?v=N` キャッシュ回避** — モジュール変更が反映されないとき
6. **Three.js は CDN + import map** — npm 不使用
7. **SSH リモート** — `git@github.com:luckylat/orieye.git`、push 時パスフレーズ必要

---

## 9. 再現成功の判定基準

本ドキュメントで再現が成功したとみなす条件：

- [ ] `python -m http.server 3000` → `/` でゲームが動作
- [ ] 3 モード（辺合わせ / 2 点通し / 点合わせ）全て折り目が作成できる
- [ ] 折った紙がさらに折れる（foldStack が積まれる、ミラー折り目が生成される）
- [ ] 「開く」ボタンで 1 段戻る
- [ ] 「戻す」ボタンで操作が取り消される（開くと挙動が異なる）
- [ ] 3D トグルで Three.js の 3D 表示に切り替わる
- [ ] ソルバーが最小折り回数を計算する（Worker 起動）
- [ ] 進捗が localStorage に保存される
- [ ] `/test/index.html` で全テストパス
- [ ] GitHub Pages デプロイ可能
