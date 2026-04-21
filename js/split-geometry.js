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
