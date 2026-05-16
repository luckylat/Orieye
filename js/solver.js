// solver.js - 最短手数 IDDFS ソルバー
// 戦略: 各 region の反射チェーンを順適用した「preimage 候補折り軸」+ bisector
//        で有効な fold 線を絞り込み、IDDFS で最小手数を求める。

import { Line } from './geometry.js';
import { Paper } from './paper.js?v=6';
import { computeFoldedRegions } from './split-geometry.js';

/**
 * ターゲット線群を全て満たす最小折り数を返す (IDDFS)。
 * @param {Line[]} targetLines
 * @param {number} maxDepth  探索上限 (default 5)
 * @returns {number}  見つからない場合は -1
 */
export function computeMinFolds(targetLines, maxDepth = 5) {
  if (targetLines.length === 0) return 0;
  const paper = new Paper();
  for (let d = 0; d <= maxDepth; d++) {
    if (_dfs(paper, targetLines, d)) return d;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// 内部: IDDFS 本体
// ---------------------------------------------------------------------------

function _solved(paper, targets) {
  return targets.every(t => paper.matchesTarget(t));
}

function _dfs(paper, targets, rem) {
  if (_solved(paper, targets)) return true;
  if (rem === 0) return false;

  for (const line of _candidates(paper, targets)) {
    if (!paper.canFold(line)) continue;
    for (const side of [1, -1]) {
      paper.performFold(line, side);
      const ok = _dfs(paper, targets, rem - 1);
      paper.undo();
      if (ok) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 候補折り軸の生成
//
// 鍵となるアイデア:
//   display-space で線 L を折ると、反射チェーン [r0,r1,...,rk] を持つ region では
//   原紙に crease T = reflect(reflect(L, rk), ..., r0) が生まれる。
//   つまり crease T を作りたければ L = r0(r1(...rk(T))) を折ればよい。
//   各ターゲット線に対してこの "preimage" を候補に加えることで、
//   「1折りで複数 crease を同時に作れる」手順を発見できる。
// ---------------------------------------------------------------------------

function _candidates(paper, targets) {
  const seen = new Map();
  const add = (line) => {
    const key = `${line.a.toFixed(8)},${line.b.toFixed(8)},${line.c.toFixed(8)}`;
    if (!seen.has(key)) seen.set(key, line);
  };

  // 1. ターゲット線を直接 fold 候補に
  for (const t of targets) add(t);

  // 2. 各 region の反射チェーンを順適用した preimage
  //    region.reflections は [r0, r1, ...] で「原紙 → 表示」の順。
  //    display line L → original crease = apply(reverse, L)
  //    したがって target T を作りたい display L = apply(forward, T)
  for (const { reflections } of computeFoldedRegions(paper.foldStack)) {
    for (const t of targets) {
      let line = t;
      for (const r of reflections) line = Line.reflectLine(line, r);
      add(line);
    }
  }

  // 3. ターゲット線ペアの角の二等分線 / 中線
  //    「どちらでもない第3の線」で折って両ターゲットを層で生成するケースに対応
  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      const [l1, l2] = [targets[i], targets[j]];
      if (l1.isParallelTo(l2)) {
        const mid = Line.midline(l1, l2);
        if (mid) add(mid);
      } else {
        for (const b of Line.angleBisectors(l1, l2)) add(b);
      }
    }
  }

  return [...seen.values()];
}
