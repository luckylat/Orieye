// paper.js - 折り紙の状態管理
// 4辺 + 折り目 + 参照点 + 履歴 + foldStack

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare } from './geometry.js';
import { computeFoldedRegions, lineIntersectsPolygon } from './split-geometry.js';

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
  _addCreaseLine(line) {
    if (this.lineExists(line)) return false;
    const seg = clipLineToSquare(line);
    if (!seg) return false;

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
    if (!this.pointExists(seg.p1)) this.points.push(seg.p1);
    if (!this.pointExists(seg.p2)) this.points.push(seg.p2);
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

    if (this.foldStack.length === 0) {
      this._addCreaseLine(line);
    } else {
      // 各リージョンの反射チェインを取得し、line と交わるものについて逆変換
      const regions = computeFoldedRegions(this.foldStack);
      const originalLines = [];
      for (const region of regions) {
        if (!lineIntersectsPolygon(line, region.verts)) continue;
        // 表示座標 → 原紙座標: reflections を逆順に適用
        let l = line;
        for (let i = region.reflections.length - 1; i >= 0; i--) {
          l = Line.reflectLine(l, region.reflections[i]);
        }
        if (!originalLines.some(x => x.equals(l))) {
          originalLines.push(l);
        }
      }
      for (const l of originalLines) {
        this._addCreaseLine(l);
      }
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

  matchesTarget(targetLine) {
    return this.getAllLines().some(l => l.equals(targetLine));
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
}
