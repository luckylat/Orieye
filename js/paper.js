// paper.js - 折り紙の状態管理
// 4辺 + 折り目 + 参照点 + 履歴 + foldStack

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare, EPS } from './geometry.js';
import { computeFoldedRegions, lineIntersectsPolygon, clipLineToPolygon, reflectPointAcrossLine } from './split-geometry.js';

export class Paper {
  constructor() {
    this.reset();
  }

  reset() {
    this.corners = [
      new Point(0, 0),
      new Point(1, 0),
      new Point(1, 1),
      new Point(0, 1)
    ];
    this.edges = [
      new Segment(this.corners[0], this.corners[1]),
      new Segment(this.corners[1], this.corners[2]),
      new Segment(this.corners[2], this.corners[3]),
      new Segment(this.corners[3], this.corners[0])
    ];
    this.edgeLines = this.edges.map(e => e.line);
    this.creases = [];
    this.creaseLines = [];
    this.points = [...this.corners];
    this.history = [];
    this.foldCount = 0;
    this.foldStack = [];
  }

  get activeFold() {
    return this.foldStack.length > 0 ? this.foldStack[this.foldStack.length - 1].line : null;
  }

  getAllLines() {
    return [...this.edgeLines, ...this.creaseLines];
  }

  getAllSegments() {
    return [...this.edges, ...this.creases];
  }

  lineExists(line) {
    return this.getAllLines().some(l => l.equals(line));
  }

  pointExists(p) {
    return this.points.some(q => p.equals(q));
  }

  // 内部: 折り目1本を追加（履歴/foldCount は触らない）
  // 単位正方形でクリップした全長セグメントを格納
  _addCreaseLine(line) {
    if (this.lineExists(line)) return false;
    const seg = clipLineToSquare(line);
    if (!seg) return false;
    return this._addCreaseSegmentInternal(seg, line, /*allowDupLine=*/false);
  }

  // 内部: 折り目1本を任意セグメントで追加（同じ line に対し複数セグメント可）
  // 同じ line+セグメント対が既に存在する場合のみスキップ
  _addCreaseSegmentInternal(segData, line, allowDupLine = true) {
    const p1 = new Point(segData.p1.x, segData.p1.y);
    const p2 = new Point(segData.p2.x, segData.p2.y);
    if (p1.equals(p2)) return false;
    if (!allowDupLine && this.lineExists(line)) return false;
    // 完全一致セグメント（同じ line で同じ端点）はスキップ
    for (let i = 0; i < this.creaseLines.length; i++) {
      if (!this.creaseLines[i].equals(line)) continue;
      const ex = this.creases[i];
      if ((ex.p1.equals(p1) && ex.p2.equals(p2)) || (ex.p1.equals(p2) && ex.p2.equals(p1))) {
        return false;
      }
    }
    const seg = new Segment(p1, p2);
    this.creases.push(seg);
    this.creaseLines.push(line);

    // 既存線との交点を参照点に追加
    const allLines = this.getAllLines();
    for (let i = 0; i < allLines.length - 1; i++) {
      const pt = line.intersection(allLines[i]);
      if (pt && isInUnitSquare(pt) && !this.pointExists(pt)) {
        this.points.push(pt);
      }
    }
    if (!this.pointExists(p1)) this.points.push(p1);
    if (!this.pointExists(p2)) this.points.push(p2);
    return true;
  }

  // 1操作として折り目を追加（foldStack には積まない、物理的折りなし）
  // 注: 本設計では performFold を推奨。addCrease はテスト・単純なケース用
  addCrease(line) {
    this.history.push({
      creaseCount: this.creases.length,
      pointCount: this.points.length,
      foldCount: this.foldCount,
      foldStackLen: this.foldStack.length
    });
    if (!this._addCreaseLine(line)) {
      this.history.pop();
      return false;
    }
    this.foldCount++;
    return true;
  }

  // 本プロジェクトの心臓部: 物理的折り操作
  // foldStack が空: 通常の折り目を1本追加
  // foldStack が非空: 反射チェインでミラー折り目を全て生成
  // 常に foldStack に push して foldCount++
  performFold(line, foldSide = 1) {
    this.history.push({
      creaseCount: this.creases.length,
      pointCount: this.points.length,
      foldCount: this.foldCount,
      foldStackLen: this.foldStack.length
    });

    // 各リージョンに対し、表示座標の fold line を原紙座標に逆変換し、
    // そのリージョンの原紙ポリゴンでクリップした「部分セグメント」を crease として追加。
    // foldStack 空のときも 1 リージョン(単位正方形)としてこの経路を通る。
    const regions = computeFoldedRegions(this.foldStack);
    for (const region of regions) {
      if (!lineIntersectsPolygon(line, region.verts)) continue;
      // 表示座標 → 原紙座標: reflections を逆順に適用
      let origLine = line;
      let origVerts = region.verts;
      for (let i = region.reflections.length - 1; i >= 0; i--) {
        const m = region.reflections[i];
        origLine = Line.reflectLine(origLine, m);
        origVerts = origVerts.map(v => reflectPointAcrossLine(v, m));
      }
      const seg = clipLineToPolygon(origLine, origVerts);
      if (!seg) continue;
      this._addCreaseSegmentInternal(seg, origLine, /*allowDupLine=*/true);
    }

    this.foldStack.push({ line, foldSide });
    this.foldCount++;
    return true;
  }

  // 開く: foldStack を1段 pop（creases / history は不変）
  unfold() {
    if (this.foldStack.length === 0) return false;
    this.foldStack.pop();
    return true;
  }

  // 戻す: history から1件 pop して復元
  undo() {
    if (this.history.length === 0) return false;
    const state = this.history.pop();
    this.creases.length = state.creaseCount;
    this.creaseLines.length = state.creaseCount;
    this.points.length = state.pointCount;
    this.foldCount = state.foldCount;
    // ユーザーが unfold で foldStack を短くしていた場合、長くはしない
    this.foldStack.length = Math.min(this.foldStack.length, state.foldStackLen);
    return true;
  }

  // 折り軸候補を計算（addCrease は呼ばない）
  foldLineToLine(line1, line2) {
    if (line1.equals(line2)) return null;
    if (line1.isParallelTo(line2)) {
      const mid = Line.midline(line1, line2);
      if (mid && !this.lineExists(mid) && clipLineToSquare(mid)) return [mid];
      return null;
    } else {
      const bisectors = Line.angleBisectors(line1, line2);
      const valid = [];
      for (const b of bisectors) {
        if (clipLineToSquare(b) && !this.lineExists(b)) valid.push(b);
      }
      return valid;
    }
  }

  foldThroughPoints(p1, p2) {
    if (p1.equals(p2)) return null;
    return Line.fromTwoPoints(p1, p2);
  }

  foldPointToPoint(p1, p2) {
    if (p1.equals(p2)) return null;
    return Line.perpendicularBisector(p1, p2);
  }

  // target line が対応する unit-square 内の線分について、
  // 紙上の (辺 + 折り目) セグメント群の和集合で完全に被覆されるか
  matchesTarget(targetLine) {
    const targetSeg = clipLineToSquare(targetLine);
    if (!targetSeg) return false;
    const allLines = this.getAllLines();
    const allSegs = this.getAllSegments();
    const collinear = [];
    for (let i = 0; i < allLines.length; i++) {
      if (allLines[i].equals(targetLine)) collinear.push(allSegs[i]);
    }
    return segmentsCoverTarget(collinear, targetSeg);
  }

  // line が現在の物理的な紙形状(foldStack 適用後のリージョン群)の少なくとも1つを横切るか
  // foldStack が空の場合は単位正方形を横切れば OK
  canFold(line) {
    if (this.foldStack.length === 0) {
      return !!clipLineToSquare(line);
    }
    const regions = computeFoldedRegions(this.foldStack);
    return regions.some(r => lineIntersectsPolygon(line, r.verts));
  }

  getFoldCount() {
    return this.foldCount;
  }

  // foldStack を文字列にシリアライズ
  // 形式: "a,b,c,foldSide;a,b,c,foldSide;..." (各値は最大15桁)
  exportFoldStack() {
    const fmt = (n) => {
      // 数値を短く保つ。整数なら整数、それ以外は最大15桁
      if (Number.isInteger(n)) return String(n);
      return Number(n.toPrecision(15)).toString();
    };
    return this.foldStack
      .map(({ line, foldSide }) => `${fmt(line.a)},${fmt(line.b)},${fmt(line.c)},${foldSide}`)
      .join(';');
  }

  // 文字列から foldStack を復元（reset してから順に performFold で再生）
  // 戻り値: { ok: boolean, applied: number, error?: string }
  importFoldStack(str) {
    if (typeof str !== 'string') return { ok: false, applied: 0, error: 'not a string' };
    const trimmed = str.trim();
    this.reset();
    if (!trimmed) return { ok: true, applied: 0 };
    const entries = trimmed.split(';');
    let applied = 0;
    for (let i = 0; i < entries.length; i++) {
      const parts = entries[i].split(',').map(s => s.trim());
      if (parts.length !== 4) {
        return { ok: false, applied, error: `entry ${i}: expected 4 fields, got ${parts.length}` };
      }
      const a = Number(parts[0]), b = Number(parts[1]), c = Number(parts[2]), fs = Number(parts[3]);
      if (![a, b, c, fs].every(Number.isFinite)) {
        return { ok: false, applied, error: `entry ${i}: non-finite number` };
      }
      let line;
      try {
        line = new Line(a, b, c);
      } catch (e) {
        return { ok: false, applied, error: `entry ${i}: ${e.message}` };
      }
      const foldSide = fs >= 0 ? 1 : -1;
      this.performFold(line, foldSide);
      applied++;
    }
    return { ok: true, applied };
  }
}

// segs (collinear with target) の和集合が target を被覆するか判定
function segmentsCoverTarget(segs, target) {
  if (segs.length === 0) return false;
  const dx = target.p2.x - target.p1.x;
  const dy = target.p2.y - target.p1.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < EPS) return false;
  const tol = 1e-7;
  // 各 seg を target 上のパラメータ t に投影
  const intervals = segs.map(s => {
    const t1 = ((s.p1.x - target.p1.x) * dx + (s.p1.y - target.p1.y) * dy) / len2;
    const t2 = ((s.p2.x - target.p1.x) * dx + (s.p2.y - target.p1.y) * dy) / len2;
    return [Math.min(t1, t2), Math.max(t1, t2)];
  });
  intervals.sort((a, b) => a[0] - b[0]);
  // 隣接（ギャップ <= tol）はマージ
  const merged = [intervals[0].slice()];
  for (let i = 1; i < intervals.length; i++) {
    const last = merged[merged.length - 1];
    if (intervals[i][0] <= last[1] + tol) {
      last[1] = Math.max(last[1], intervals[i][1]);
    } else {
      merged.push(intervals[i].slice());
    }
  }
  // マージ後のいずれか一区間が [0,1] を含むか
  return merged.some(([lo, hi]) => lo <= tol && hi >= 1 - tol);
}
