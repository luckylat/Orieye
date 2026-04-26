# v3 再実装に向けたメモ

v1 → v2 の再構築で 4 件の仕様レグレッション（foldSide / canFold / 巻き戻し winding / レイヤー順）と 1 件の論理バグ（pre-image を unit square 全長で格納してしまう）を踏んだ。
v3 を design.md 単独から作るときに同じ穴に落ちないための、**仕様の暗黙知** + **改善点** + **テスト指針** を残す。

---

## 1. 現行(v2)仕様の核心

### 1.1 ドメインモデル

| 概念 | 表現 | 場所 |
|---|---|---|
| 点 | `Point(x, y)`、`equals` は EPS 比較 | `js/geometry.js` |
| 直線 | `ax+by+c=0`、`a²+b²=1` 正規化、`a>0`(または `a=0` ∧ `b>0`) で符号統一 | `js/geometry.js` |
| 線分 | `Segment(p1, p2)`、遅延 `line` プロパティ | `js/geometry.js` |
| 紙 | 単位正方形 `[0,1]²` 固定 | `js/paper.js` |

### 1.2 折り操作モデル（最重要）

- **`foldStack: {line, foldSide}[]`** が物理状態の唯一の真実の源 (single source of truth)。creases などはここから派生可能（履歴除く）。
- **`computeFoldedRegions(foldStack)`** が現在の物理形状（リージョン群）を返す:
  - `region.verts`: **表示座標**の凸ポリゴン
  - `region.reflections: Line[]`: 「原紙→表示」を表すミラー直線列
  - `region.flipped: boolean`: 表裏（描画で PAPER_FRONT/BACK を入替）
- **`performFold(line, foldSide)`** の手順:
  1. 表示座標の `line` を、各リージョンの `reflections` を**逆順適用**して原紙座標に戻す
  2. リージョンの原紙ポリゴンで `clipLineToPolygon` → **部分セグメント**を得る
  3. 同じ line に複数セグメントを許して `creases` に積む
  4. `foldStack.push({line, foldSide})`
- **`matchesTarget(targetLine)`**: target の単位正方形クリップ線分が、同一 line の crease セグメントの**和集合で完全被覆**されるか。

### 1.3 折りモード（Huzita 公理 1–3 に対応）

| モード | 公理 | 入力 | 出力直線 |
|---|---|---|---|
| 辺合わせ | 公理 3 | 2 直線 | 角の二等分線 (2本) / 平行なら中線 |
| 2点通し | 公理 1 | 2 点 | 2 点を通る直線 |
| 点合わせ | 公理 2 | 2 点 | 2 点の垂直二等分線 |

3 モードは互いに**置き換え不可能**。同じ 2 点入力でも「2点通し」と「点合わせ」は直交した別の線になる。

### 1.4 物理整合性

- `canFold(line)`: 折り線が現在の物理形状（リージョン群）の少なくとも 1 つを横切るか。`performFold` 前に必ずチェック。
- `_computeFoldSide(foldLine, firstSel)`: 最初に選んだ辺/点の符号で折る側 (+1/-1) を決定。クリック順がアニメーション方向に反映される。

### 1.5 UI 層

- 2D Canvas (z-index:10, 透明背景) = ヒットテスト + ガイド線/選択ハイライト
- 3D = three.js Orthographic、視錐台は 2D の 20px パッドに揃える
- `pendingBisectors`: 角の二等分線 2 本のうち近い方をクリックで選択
- 履歴: `addCrease` のみ `history` に push、`unfold` は `foldStack` のみ pop

---

## 2. 暗黙知 / 落とし穴ログ

> v2 で踏んだ穴。design.md からは読み取れない。

### 2.1 反射は polygon の winding を反転させる

`splitPolygonAlongLine` の結果を line で反射すると CCW ↔ CW が入れ替わる。
**対策**: 反射後に `verts.reverse()` で巻き戻す（`computeFoldedRegions` 内）。
これを忘れると 3D で法線が裏向きになり、表面が描画されない or 裏向きで光らない。

### 2.2 折られた側のレイヤー順は反転する

物理的な折り畳みでは、折り側のレイヤースタックが**上下逆になる**。
**対策**: `computeFoldedRegions` で `foldRegions.reverse()` してから static と結合。
これを忘れると重ね順が物理的に不自然になる。

### 2.3 pre-image は region のポリゴンでクリップする

`performFold` で折り目を `creases` に追加するとき、reflections で原紙座標に戻した line を **unit square 全体**にクリップして格納すると、別リージョンに対応する折り目まで全長記録され、`matchesTarget` が誤判定する（h1 バグ）。
**対策**: 各リージョンの**原紙座標ポリゴン**でクリップして部分セグメントとして格納。1 line に複数セグメント許す。

### 2.4 `matchesTarget` は line equality では不十分

部分セグメントを許す以上、line 一致では「半分しか折れてない target」も match してしまう。
**対策**: 同一 line の crease セグメントを集めて、target の単位正方形クリップ線分を**完全被覆**するか判定。

### 2.5 foldSide はクリック順から決める

折り線だけでは「どちらが上に折られるか」決まらない。最初に選んだ辺/点の符号で `+1/-1` を決定する。
**対策**: `_computeFoldSide(foldLine, firstSel)` を実装、`_doFold` の引数に `firstSel` を渡す。
これを忘れるとアニメーションが常に同じ方向で違和感が出る。

### 2.6 status メッセージは redraw で上書きされる

`_setStatus("エラー")` の直後に `redraw()` を呼ぶと、`_updateStatus` が常時メッセージで上書きする。
**対策**: 順序を入れ替え (`clearSelection` → `redraw` → `_setStatus`)、もしくは status を「常時」「一時(数秒)」の 2 系統に分離する。

### 2.7 3D Canvas の初期サイズ

`getBoundingClientRect` は画面遷移直後だと旧サイズを返す。
**対策**: `requestAnimationFrame` 越しに 3D 初期化を遅延。

### 2.8 視錐台と 2D pad を揃える

3D Orthographic の視錐台計算が 2D Canvas の pad (20px) と食い違うと、ガイド線とポリゴンがずれる。
**対策**: `pad` をモジュール定数化して両 renderer から参照。

---

## 3. 設計改善案（v3 で取り込みたい）

### A. Crease を構造化（最優先）

現状 `creases: Segment[]` と `creaseLines: Line[]` の平行配列。1 line に複数セグメント許す設計と相性が悪い。

```js
class Crease { line; segments: Segment[]; }
paper.creases: Map<lineKey, Crease>
```

`matchesTarget` の絞り込みも単発 Map ルックアップで済む。`lineExists` も自然。

### B. 反射リストを 2D アフィン行列に置き換える

現状 `reflections: Line[]` を逆順適用して座標往復。直線→2点→反射→直線と毎回経由するため精度劣化と実装複雑化。

```js
region.toOriginal: Mat3
region.toDisplay: Mat3
```

点・直線とも単一の行列適用で済む。`flipped` も det 符号で判定可能。

### C. region に originalVerts を並走させる

今は `performFold` の中で reflections 逆適用して原紙ポリゴンを再構築している。`computeFoldedRegions` の段階で `originalVerts` も持たせれば再計算不要。

### D. Line の dedup にハッシュキーを使う

`equals` の許容差比較は精度誤差で外れる将来バグの温床。
量子化キー（例: `Math.round(a*1e7), b*1e7, c*1e7`）でハッシュ化して Map に入れる、もしくは「2点で表現して必要時に line 化」のほうが安全。

### E. テスト基盤を最初に置く（最優先）

v1→v2 で 4 件のレグレッション + 1 件の論理バグが発生した直接の原因はテスト不在。**最低限の固定回帰テスト**：

1. **Huzita 公理 1–3 の Property テスト**: ランダム入力で fold line を生成し、生成された折り目が公理の定義通りか検証
2. **`computeFoldedRegions` のスナップショット**: 既知の foldStack に対する verts/flipped/reflections
3. **`matchesTarget` のシナリオ**: 各パズル × 想定解 / 想定NG（特に h1 の 2 折りバグ）
4. **`canFold` のシナリオ**: 物理的に折れない line を確実に拒否

最初は Node + 標準 assert で十分。

### F. 座標系を 1 か所に集約

`pad`, unit↔px 変換, 3D frustum の計算が renderer / ui / 3D に散らばる。

```js
class CoordSys { unitToPx(p); pxToUnit(px); frustum(canvasSize); }
```

renderer / ui / 3D が同じインスタンスを共有。

### G. 折り操作を 3 段階に分離

`performFold` が「物理状態を変える」+「creases を増やす」+「foldStack を push」を一気にやる。
パズル UX のためには分離したい：

1. **プレビュー**: fold line を仮表示
2. **畳む**: 物理的に折る（戻せる）
3. **適用**: foldStack に push して履歴確定

### H. status を 2 系統に

```js
ui.persistentStatus  // _updateStatus が書く
ui.flashStatus(msg, ms)  // タイマーで自動消去、persistent を上書きしない
```

### I. レイヤー Z fighting 対策

3D で `i * LAYER_Z` に依存。層数が増えると Z fighting しやすい。
事前に stencil / polygon offset / sorted overlay を比較検討する。

---

## 4. 機能拡張の伏線

### J. 最小折り数ソルバー

target 線群 → 折りシーケンス探索。Huzita 公理 1–3 で BFS（深さ 4–5）。
★判定が「3★固定」を脱却できる。

### K. パズル形式の拡張

現状 target は「直線群を作れ」。応用候補:
- 指定領域を折って隠す（リージョン単位の判定）
- 指定 2 点を一致させる（点合わせの完成形）
- 山折り/谷折りパターン（折り符号の判定）

### L. リプレイ / シェア

foldStack はそのまま再生可能なシリアライズ可能データ。短縮エンコードして URL シェアできる。

---

## 5. 優先度付きロードマップ

| 優先度 | 項目 |
|---|---|
| 高 | E (テスト基盤), 2.x 全般 (落とし穴対策), A (Crease 構造化) |
| 中 | B (Mat3 化), C (originalVerts), F (座標系), G (折り 3 段階), H (status 2 系統) |
| 低 | D (Line dedup), I (Z fighting), J–L |

> **最優先は E と「2 章の落とし穴を意識した実装」**。
> v3 を design.md だけから作ると、v2 と同じレグレッションを必ず再生する。
> このファイルを v3 design.md の補足として最初に通読すること。

---

## 6. 関連ファイル参照

| 機能 | ファイル | 主要関数 |
|---|---|---|
| 幾何プリミティブ | `js/geometry.js` | `Line`, `Segment`, `clipLineToSquare` |
| 折りリージョン計算 | `js/split-geometry.js` | `computeFoldedRegions`, `splitPolygonAlongLine`, `clipLineToPolygon` |
| 紙状態 | `js/paper.js` | `performFold`, `matchesTarget`, `canFold` |
| UI | `js/ui.js` | `_doFold`, `_computeFoldSide`, `_hitTest` |
| パズル定義 | `js/puzzle.js` | `PUZZLES`, `getTargetLines` |
| 進捗 | `js/game.js` | `Game.saveProgress`, `loadProgress` |
| 3D 描画 | `js/renderer3d.js` | `render`, `animateFold`, `_meshPair` |
| 2D オーバーレイ | `js/renderer.js` | hover/guide/highlight 描画 |
