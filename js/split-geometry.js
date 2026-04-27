// split-geometry.js - 3D折り / 折り重ね用の幾何計算
// ポリゴン分割、点反射、折り畳みリージョン計算

import { Line, EPS } from './geometry.js';

// 点 p が線分 seg 上か
export function isOnEdge(p, a, b, eps = 1e-9) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const cross = (p.x - a.x) * dy - (p.y - a.y) * dx;
  if (Math.abs(cross) > eps) return false;
  const len2 = dx * dx + dy * dy;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return t > eps && t < 1 - eps;
}

// 点 p を line (a,b,c) で反射
export function reflectPointOverLine(p, axisP1, axisP2) {
  const line = Line.fromTwoPoints(axisP1, axisP2);
  const d = line.a * p.x + line.b * p.y + line.c;
  return { x: p.x - 2 * d * line.a, y: p.y - 2 * d * line.b };
}

// 凸ポリゴン verts を直線 lineEq (a,b,c) で分割
// 戻り: { pos: 頂点配列(正側), neg: 頂点配列(負側) }
export function splitPolygonAlongLine(verts, lineEq) {
  if (verts.length < 3) return { pos: [], neg: [] };
  const pos = [], neg = [];
  const signs = verts.map(v => lineEq.a * v.x + lineEq.b * v.y + lineEq.c);
  for (let i = 0; i < verts.length; i++) {
    const j = (i + 1) % verts.length;
    const si = signs[i], sj = signs[j];
    const vi = verts[i], vj = verts[j];
    if (si > -EPS) pos.push(vi);
    if (si < EPS) neg.push(vi);
    // 辺 i→j が線を跨ぐ場合、交点を両側に追加
    if ((si > EPS && sj < -EPS) || (si < -EPS && sj > EPS)) {
      const t = si / (si - sj);
      const ipt = { x: vi.x + t * (vj.x - vi.x), y: vi.y + t * (vj.y - vi.y) };
      pos.push(ipt);
      neg.push(ipt);
    }
  }
  return { pos, neg };
}

// 直線 lineEq を凸ポリゴン verts でクリップ
// 戻り: { p1: {x,y}, p2: {x,y} } または null
export function clipLineToPolygon(lineEq, verts) {
  if (verts.length < 3) return null;
  const pts = [];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i], b = verts[(i + 1) % verts.length];
    const sa = lineEq.a * a.x + lineEq.b * a.y + lineEq.c;
    const sb = lineEq.a * b.x + lineEq.b * b.y + lineEq.c;
    if (Math.abs(sa) < EPS) pts.push({ x: a.x, y: a.y });
    if ((sa > EPS && sb < -EPS) || (sa < -EPS && sb > EPS)) {
      const t = sa / (sa - sb);
      pts.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    }
  }
  if (pts.length < 2) return null;
  const uniq = [];
  for (const p of pts) {
    if (!uniq.some(q => Math.abs(p.x - q.x) < 1e-7 && Math.abs(p.y - q.y) < 1e-7)) uniq.push(p);
  }
  if (uniq.length < 2) return null;
  // 最も離れた2点
  let best = [uniq[0], uniq[1]];
  let bestD = Math.hypot(uniq[0].x - uniq[1].x, uniq[0].y - uniq[1].y);
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      const d = Math.hypot(uniq[i].x - uniq[j].x, uniq[i].y - uniq[j].y);
      if (d > bestD) { bestD = d; best = [uniq[i], uniq[j]]; }
    }
  }
  if (bestD < EPS) return null;
  return { p1: best[0], p2: best[1] };
}

// 点 p を line で反射 (a^2+b^2=1 正規化済み前提)
export function reflectPointAcrossLine(p, line) {
  const d = line.a * p.x + line.b * p.y + line.c;
  return { x: p.x - 2 * d * line.a, y: p.y - 2 * d * line.b };
}

// 凸ポリゴン (CCW/CW どちらでも) の内部または辺上に点があるか
export function pointInConvexPolygon(p, verts, eps = 1e-9) {
  if (verts.length < 3) return false;
  let allNonNeg = true, allNonPos = true;
  for (let i = 0; i < verts.length; i++) {
    const j = (i + 1) % verts.length;
    const cross = (verts[j].x - verts[i].x) * (p.y - verts[i].y) -
                  (verts[j].y - verts[i].y) * (p.x - verts[i].x);
    if (cross > eps) allNonPos = false;
    if (cross < -eps) allNonNeg = false;
  }
  return allNonNeg || allNonPos;
}

// 同一直線上の 2 セグメント seg1, seg2 の重なり区間を返す
// seg1 の方向ベクトルでパラメータ化して [lo, hi] の交差区間を計算
export function intersectSegmentsAlongLine(seg1, seg2, eps = 1e-9) {
  const dx = seg1.p2.x - seg1.p1.x, dy = seg1.p2.y - seg1.p1.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < eps) return null;
  const projT = (p) => ((p.x - seg1.p1.x) * dx + (p.y - seg1.p1.y) * dy) / len2;
  const t1a = projT(seg1.p1), t1b = projT(seg1.p2);
  const t2a = projT(seg2.p1), t2b = projT(seg2.p2);
  const lo = Math.max(Math.min(t1a, t1b), Math.min(t2a, t2b));
  const hi = Math.min(Math.max(t1a, t1b), Math.max(t2a, t2b));
  if (hi - lo < 1e-7) return null;
  return {
    p1: { x: seg1.p1.x + lo * dx, y: seg1.p1.y + lo * dy },
    p2: { x: seg1.p1.x + hi * dx, y: seg1.p1.y + hi * dy }
  };
}

// 直線 lineEq が凸ポリゴン verts の内部を横断するか
export function lineIntersectsPolygon(lineEq, verts) {
  if (verts.length < 3) return false;
  let hasPos = false, hasNeg = false;
  for (const v of verts) {
    const s = lineEq.a * v.x + lineEq.b * v.y + lineEq.c;
    if (s > EPS) hasPos = true;
    else if (s < -EPS) hasNeg = true;
  }
  return hasPos && hasNeg;
}

// foldStack の累積状態から平面表示上のリージョン群を返す
// 各 region: { verts, flipped, reflections: Line[] }
// reflections は「原紙座標 → 表示座標」の反射変換列
export function computeFoldedRegions(foldStack) {
  let regions = [{
    verts: [
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
    ],
    flipped: false,
    reflections: []
  }];

  for (const { line, foldSide } of foldStack) {
    const staticRegions = [];
    const foldRegions = [];
    for (const region of regions) {
      const { pos, neg } = splitPolygonAlongLine(region.verts, line);
      // foldSide=+1 なら正側を折る(反射)、負側は残す
      // foldSide=-1 なら負側を折る、正側は残す
      const staticPoly = foldSide === 1 ? neg : pos;
      const foldPoly = foldSide === 1 ? pos : neg;

      if (staticPoly.length >= 3) {
        staticRegions.push({
          verts: staticPoly,
          flipped: region.flipped,
          reflections: region.reflections
        });
      }
      if (foldPoly.length >= 3) {
        // 折られた側は line で反射。反射は winding 順を反転させるため、
        // 法線が正しく +Z 向きになるよう reverse() で戻す
        const reflected = foldPoly.map(v => {
          const d = line.a * v.x + line.b * v.y + line.c;
          return { x: v.x - 2 * d * line.a, y: v.y - 2 * d * line.b };
        });
        reflected.reverse();
        foldRegions.push({
          verts: reflected,
          flipped: !region.flipped,
          reflections: [...region.reflections, line]
        });
      }
    }
    // 物理的な折り畳みで fold 側のレイヤー順が反転する
    foldRegions.reverse();
    regions = [...staticRegions, ...foldRegions];
  }

  return regions;
}
