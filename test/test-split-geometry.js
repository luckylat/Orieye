// test-split-geometry.js

import { Line } from '../js/geometry.js';
import {
  splitPolygonAlongLine, computeFoldedRegions,
  lineIntersectsPolygon, reflectPointOverLine, isOnEdge
} from '../js/split-geometry.js';
import { describe, it, assert } from './test-runner.js';

const sq = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
];

describe('splitPolygonAlongLine', () => {
  it('正方形を x=0.5 で分割', () => {
    const { pos, neg } = splitPolygonAlongLine(sq, new Line(1, 0, -0.5));
    assert.equal(pos.length, 4);
    assert.equal(neg.length, 4);
  });
  it('外側の直線は一方が空', () => {
    const { pos, neg } = splitPolygonAlongLine(sq, new Line(1, 0, -2));
    assert.ok(pos.length === 0 || neg.length === 0);
  });
});

describe('lineIntersectsPolygon', () => {
  it('中央を通る線は true', () => {
    assert.isTrue(lineIntersectsPolygon(new Line(1, 0, -0.5), sq));
  });
  it('外側の線は false', () => {
    assert.isFalse(lineIntersectsPolygon(new Line(1, 0, -2), sq));
  });
  it('右半分ポリゴンに x=0.3 は false', () => {
    const right = [{x:0.5,y:0},{x:1,y:0},{x:1,y:1},{x:0.5,y:1}];
    assert.isFalse(lineIntersectsPolygon(new Line(1, 0, -0.3), right));
  });
});

describe('reflectPointOverLine', () => {
  it('y=x で (1,0) → (0,1)', () => {
    const r = reflectPointOverLine({x:1,y:0}, {x:0,y:0}, {x:1,y:1});
    assert.near(r.x, 0);
    assert.near(r.y, 1);
  });
});

describe('isOnEdge', () => {
  it('線分の中点は内部点 → true', () => {
    assert.isTrue(isOnEdge({x:0.5,y:0}, {x:0,y:0}, {x:1,y:0}));
  });
  it('端点は false', () => {
    assert.isFalse(isOnEdge({x:0,y:0}, {x:0,y:0}, {x:1,y:0}));
  });
});

describe('computeFoldedRegions', () => {
  it('空スタック: 単位正方形1リージョン', () => {
    const r = computeFoldedRegions([]);
    assert.equal(r.length, 1);
    assert.isFalse(r[0].flipped);
    assert.equal(r[0].reflections.length, 0);
  });
  it('1回折り(x=0.5, foldSide=1): 2リージョン', () => {
    const line = new Line(1, 0, -0.5);
    const r = computeFoldedRegions([{ line, foldSide: 1 }]);
    assert.equal(r.length, 2);
    // 片方は flipped=false(reflections=0), もう片方は flipped=true(reflections=[line])
    const chains = r.map(x => x.reflections.length).sort();
    assert.equal(chains[0], 0);
    assert.equal(chains[1], 1);
  });
  it('2回折り: reflections チェインが伸びる', () => {
    const l1 = new Line(1, 0, -0.5);
    const l2 = new Line(0, 1, -0.5);
    const r = computeFoldedRegions([
      { line: l1, foldSide: 1 },
      { line: l2, foldSide: 1 }
    ]);
    const max = Math.max(...r.map(x => x.reflections.length));
    assert.equal(max, 2);
  });
});
