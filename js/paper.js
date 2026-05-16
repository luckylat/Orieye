// paper.js - 折り紙の状態管理
// 4辺 + 折り目 + 参照点 + 履歴 + foldStack

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare, EPS } from './geometry.js';
import { computeFoldedRegions, lineIntersectsPolygon, clipLineToPolygon, reflectPointAcrossLine, pointInConvexPolygon, intersectSegmentsAlongLine } from './split-geometry.js';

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
  // gesture: 任意。{type:'pp'|'tp'|'ll', ...} を渡すと export 時にその情報で復元できる
  performFold(line, foldSide = 1, gesture = null) {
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

    this.foldStack.push(gesture ? { line, foldSide, gesture } : { line, foldSide });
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
  // 既存クリース線と一致する候補も返す（既存折り目に沿って再度折る操作を許可）
  foldLineToLine(line1, line2) {
    if (line1.equals(line2)) return null;
    if (line1.isParallelTo(line2)) {
      const mid = Line.midline(line1, line2);
      if (mid && clipLineToSquare(mid)) return [mid];
      return null;
    } else {
      const bisectors = Line.angleBisectors(line1, line2);
      const valid = [];
      for (const b of bisectors) {
        if (clipLineToSquare(b)) valid.push(b);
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

  // ヒットテスト用の表示位置リスト
  // 各リージョンに各原紙点/各原紙セグメントを反射で写し、{ orig, disp } ペアで返す。
  // 原紙が単位正方形外にはみ出している場合でも、disp 座標で当たり判定できるようにする。
  // points: [{ orig: Point, disp: {x,y}, regionIndex: number }]
  // segments: [{ orig: Segment, line: Line, disp: {p1,p2}, regionIndex: number }]
  // regionIndex はレイヤー優先度（大きいほど上）。
  getDisplayables() {
    const regions = computeFoldedRegions(this.foldStack);
    const points = [];
    const segments = [];
    const allSegs = this.getAllSegments();
    const allLines = this.getAllLines();
    for (let r = 0; r < regions.length; r++) {
      const region = regions[r];
      // 表示座標のリージョン頂点を原紙座標に逆変換
      let origVerts = region.verts;
      for (let i = region.reflections.length - 1; i >= 0; i--) {
        origVerts = origVerts.map(v => reflectPointAcrossLine(v, region.reflections[i]));
      }
      const fwd = (p) => {
        let q = { x: p.x, y: p.y };
        for (const m of region.reflections) q = reflectPointAcrossLine(q, m);
        return q;
      };
      // 点
      for (const p of this.points) {
        if (!pointInConvexPolygon(p, origVerts)) continue;
        points.push({ orig: p, disp: fwd(p), regionIndex: r });
      }
      // セグメント
      for (let i = 0; i < allSegs.length; i++) {
        const line = allLines[i];
        const seg = allSegs[i];
        const lineInRegion = clipLineToPolygon(line, origVerts);
        if (!lineInRegion) continue;
        const segInRegion = intersectSegmentsAlongLine(seg, lineInRegion);
        if (!segInRegion) continue;
        segments.push({
          orig: seg,
          line,
          disp: { p1: fwd(segInRegion.p1), p2: fwd(segInRegion.p2) },
          regionIndex: r
        });
      }
    }
    return { points, segments };
  }

  // 折り後の表示領域を覆う bounding box を返す（はみ出した分も含む）
  // 折り紙が単位正方形 [0,1]² の外に出ても、bounds はそれを内包する。
  getViewBounds() {
    const regions = computeFoldedRegions(this.foldStack);
    let minX = 0, minY = 0, maxX = 1, maxY = 1;
    for (const r of regions) {
      for (const v of r.verts) {
        if (v.x < minX) minX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.x > maxX) maxX = v.x;
        if (v.y > maxY) maxY = v.y;
      }
    }
    return { minX, minY, maxX, maxY };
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
  // 各エントリ形式（空白区切り）:
  //   pp <p1> <p2> <foldSide>      点合わせ（垂直二等分線）
  //   tp <p1> <p2> <foldSide>      2点通し
  //   ll <line1> <line2> <idx> <foldSide>   辺合わせ（idx=0|1 二等分線選択）
  //   L  <line> <foldSide>         生 line equation フォールバック
  // <p>:    "x,y"   (有理数なら "n/d"、整数なら整数、その他は小数)
  // <line>: "a,b,c"
  // エントリ間は ";" 区切り。
  exportFoldStack() {
    return this.foldStack.map(serializeEntry).join(';');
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
      try {
        replayEntry(this, entries[i].trim());
      } catch (e) {
        return { ok: false, applied, error: `entry ${i}: ${e.message}` };
      }
      applied++;
    }
    return { ok: true, applied };
  }
}

// --- 文字列フォーマッタ ---

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// 無平方数リスト（Axiom 1-3 の折り操作で現れる代数的数をカバー）
const SQUAREFREE = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17];

// 数値を「整数 / n/d / p√q/r」で厳密表現
// 例: 0.5 → '1/2', 0.7071... → '√2/2', -0.3536... → '-√2/4'
function fmtRat(x, eps = 1e-9) {
  if (Math.abs(x) < eps) return '0';
  if (Number.isInteger(x)) return String(x);
  // 有理数分数を試す
  for (const d of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 20]) {
    const n = Math.round(x * d);
    if (Math.abs(x * d - n) < eps && n !== 0) {
      const g = gcd(Math.abs(n), d);
      return (n / g) + '/' + (d / g);
    }
  }
  // p√q/r 形式（小さな無平方数 q について試す）
  for (const q of SQUAREFREE) {
    const sqrtQ = Math.sqrt(q);
    const rat = x / sqrtQ; // x = (n/d)√q のとき rat = n/d（有理数）
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 20]) {
      const n = Math.round(rat * d);
      if (n === 0) continue;
      if (Math.abs(rat * d - n) < eps) {
        const g = gcd(Math.abs(n), d);
        const pn = n / g, pd = d / g;
        const sign = pn < 0 ? '-' : '';
        const absPn = Math.abs(pn);
        const numPart = absPn === 1 ? `√${q}` : `${absPn}√${q}`;
        return pd === 1 ? `${sign}${numPart}` : `${sign}${numPart}/${pd}`;
      }
    }
  }
  return Number(x.toPrecision(15)).toString();
}

function parseRat(s) {
  const t = s.trim();
  // √q または p√q/r 形式（例: √2/2, -3√5/4, √7）
  const m = t.match(/^(-?)(\d*)√(\d+)(?:\/(\d+))?$/);
  if (m) {
    const sign  = m[1] === '-' ? -1 : 1;
    const coeff = m[2] === '' ? 1 : Number(m[2]);
    const q     = Number(m[3]);
    const denom = m[4] ? Number(m[4]) : 1;
    if (!Number.isFinite(q) || denom === 0) throw new Error(`bad sqrt expr: "${t}"`);
    return sign * coeff * Math.sqrt(q) / denom;
  }
  if (t.includes('/')) {
    const [n, d] = t.split('/').map(Number);
    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
      throw new Error(`bad rational: "${t}"`);
    }
    return n / d;
  }
  const v = Number(t);
  if (!Number.isFinite(v)) throw new Error(`bad number: "${t}"`);
  return v;
}

function fmtPt(p) { return `${fmtRat(p.x ?? p[0])},${fmtRat(p.y ?? p[1])}`; }
function fmtLine(l) { return `${fmtRat(l.a)},${fmtRat(l.b)},${fmtRat(l.c)}`; }

function parsePt(s) {
  const parts = s.split(',');
  if (parts.length !== 2) throw new Error(`bad point: "${s}"`);
  return new Point(parseRat(parts[0]), parseRat(parts[1]));
}

function parseLine(s) {
  const parts = s.split(',');
  if (parts.length !== 3) throw new Error(`bad line: "${s}"`);
  return new Line(parseRat(parts[0]), parseRat(parts[1]), parseRat(parts[2]));
}

function serializeEntry({ line, foldSide, gesture }) {
  if (gesture) {
    if (gesture.type === 'pp') {
      return `pp ${fmtPt(gesture.p1)} ${fmtPt(gesture.p2)} ${foldSide}`;
    }
    if (gesture.type === 'tp') {
      return `tp ${fmtPt(gesture.p1)} ${fmtPt(gesture.p2)} ${foldSide}`;
    }
    if (gesture.type === 'll') {
      return `ll ${fmtLine(gesture.l1)} ${fmtLine(gesture.l2)} ${gesture.idx} ${foldSide}`;
    }
  }
  return `L ${fmtLine(line)} ${foldSide}`;
}

function replayEntry(paper, entry) {
  // 旧フォーマット (a,b,c,foldSide) も受理
  if (!/^(pp|tp|ll|L)\s/.test(entry) && entry.split(',').length === 4) {
    const [a, b, c, fs] = entry.split(',').map(Number);
    if (![a, b, c, fs].every(Number.isFinite)) throw new Error('bad legacy entry');
    paper.performFold(new Line(a, b, c), fs >= 0 ? 1 : -1);
    return;
  }
  const tokens = entry.split(/\s+/);
  const type = tokens[0];
  if (type === 'pp') {
    if (tokens.length !== 4) throw new Error('pp expects 3 args');
    const p1 = parsePt(tokens[1]), p2 = parsePt(tokens[2]);
    const fs = Number(tokens[3]);
    const line = paper.foldPointToPoint(p1, p2);
    if (!line) throw new Error('pp: same point');
    paper.performFold(line, fs >= 0 ? 1 : -1, { type: 'pp', p1: { x: p1.x, y: p1.y }, p2: { x: p2.x, y: p2.y } });
  } else if (type === 'tp') {
    if (tokens.length !== 4) throw new Error('tp expects 3 args');
    const p1 = parsePt(tokens[1]), p2 = parsePt(tokens[2]);
    const fs = Number(tokens[3]);
    const line = paper.foldThroughPoints(p1, p2);
    if (!line) throw new Error('tp: same point');
    paper.performFold(line, fs >= 0 ? 1 : -1, { type: 'tp', p1: { x: p1.x, y: p1.y }, p2: { x: p2.x, y: p2.y } });
  } else if (type === 'll') {
    if (tokens.length !== 5) throw new Error('ll expects 4 args');
    const l1 = parseLine(tokens[1]), l2 = parseLine(tokens[2]);
    const idx = Number(tokens[3]), fs = Number(tokens[4]);
    const cands = paper.foldLineToLine(l1, l2);
    if (!cands || cands.length === 0) throw new Error('ll: no bisector candidates');
    const chosen = cands[Math.min(idx, cands.length - 1)];
    paper.performFold(chosen, fs >= 0 ? 1 : -1, { type: 'll', l1: { a: l1.a, b: l1.b, c: l1.c }, l2: { a: l2.a, b: l2.b, c: l2.c }, idx });
  } else if (type === 'L') {
    if (tokens.length !== 3) throw new Error('L expects 2 args');
    const line = parseLine(tokens[1]);
    const fs = Number(tokens[2]);
    paper.performFold(line, fs >= 0 ? 1 : -1);
  } else {
    throw new Error(`unknown type "${type}"`);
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
