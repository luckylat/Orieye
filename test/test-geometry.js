// test-geometry.js - geometry.js のテスト

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare } from '../js/geometry.js';
import { describe, it, assert } from './test-runner.js';

// === Point ===

describe('Point', () => {
  it('equals: 同じ座標は等しい', () => {
    const a = new Point(0.5, 0.5);
    const b = new Point(0.5, 0.5);
    assert.isTrue(a.equals(b));
  });

  it('equals: 微小差は等しい', () => {
    const a = new Point(0.5, 0.5);
    const b = new Point(0.5 + 1e-12, 0.5 - 1e-12);
    assert.isTrue(a.equals(b));
  });

  it('equals: 異なる座標は等しくない', () => {
    const a = new Point(0, 0);
    const b = new Point(1, 1);
    assert.isFalse(a.equals(b));
  });

  it('distanceTo: (0,0)-(1,0) = 1', () => {
    assert.near(new Point(0, 0).distanceTo(new Point(1, 0)), 1);
  });

  it('distanceTo: (0,0)-(1,1) = sqrt(2)', () => {
    assert.near(new Point(0, 0).distanceTo(new Point(1, 1)), Math.SQRT2);
  });

  it('midpoint: (0,0)と(1,1)の中点は(0.5,0.5)', () => {
    const mid = new Point(0, 0).midpoint(new Point(1, 1));
    assert.near(mid.x, 0.5);
    assert.near(mid.y, 0.5);
  });

  it('clone: 複製は同じ値で別オブジェクト', () => {
    const a = new Point(0.3, 0.7);
    const b = a.clone();
    assert.isTrue(a.equals(b));
    assert.isFalse(a === b);
  });

  it('reflectOver: x軸(y=0)で反射', () => {
    // y=0 line: 0x + 1y + 0 = 0
    const line = new Line(0, 1, 0);
    const p = new Point(0.5, 0.3);
    const r = p.reflectOver(line);
    assert.near(r.x, 0.5);
    assert.near(r.y, -0.3);
  });

  it('reflectOver: x=0.5で反射', () => {
    // x=0.5 line: 1x + 0y - 0.5 = 0
    const line = new Line(1, 0, -0.5);
    const p = new Point(0.25, 0.5);
    const r = p.reflectOver(line);
    assert.near(r.x, 0.75);
    assert.near(r.y, 0.5);
  });

  it('reflectOver: 対角線y=xで反射', () => {
    // y=x => x - y = 0 => a=1, b=-1, c=0
    const line = new Line(1, -1, 0);
    const p = new Point(0.2, 0.8);
    const r = p.reflectOver(line);
    assert.near(r.x, 0.8);
    assert.near(r.y, 0.2);
  });

  it('distanceToLine: 原点からy=1までの距離は1', () => {
    // y=1 => 0x + 1y - 1 = 0
    const line = new Line(0, 1, -1);
    assert.near(new Point(0, 0).distanceToLine(line), 1);
  });

  it('isOnSegment: 線分上の点', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 0));
    assert.isTrue(new Point(0.5, 0).isOnSegment(seg));
  });

  it('isOnSegment: 線分外の点', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 0));
    assert.isFalse(new Point(1.5, 0).isOnSegment(seg));
  });
});

// === Line ===

describe('Line', () => {
  it('正規化: a^2+b^2=1', () => {
    const line = new Line(3, 4, 5);
    assert.near(line.a * line.a + line.b * line.b, 1);
  });

  it('fromTwoPoints: (0,0)-(1,0) は y=0', () => {
    const line = Line.fromTwoPoints(new Point(0, 0), new Point(1, 0));
    // y=0 => a=0, b=±1, c=0
    assert.near(Math.abs(line.b), 1);
    assert.near(line.c, 0);
  });

  it('fromTwoPoints: (0,0)-(0,1) は x=0', () => {
    const line = Line.fromTwoPoints(new Point(0, 0), new Point(0, 1));
    assert.near(Math.abs(line.a), 1);
    assert.near(line.c, 0);
  });

  it('isParallelTo: 平行な線', () => {
    const l1 = new Line(0, 1, 0);    // y=0
    const l2 = new Line(0, 1, -1);   // y=1
    assert.isTrue(l1.isParallelTo(l2));
  });

  it('isParallelTo: 交差する線', () => {
    const l1 = new Line(1, 0, 0);    // x=0
    const l2 = new Line(0, 1, 0);    // y=0
    assert.isFalse(l1.isParallelTo(l2));
  });

  it('equals: 同じ線', () => {
    const l1 = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    const l2 = Line.fromTwoPoints(new Point(0.5, 0.5), new Point(1, 1));
    assert.isTrue(l1.equals(l2));
  });

  it('equals: 逆方向でも同じ', () => {
    const l1 = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    const l2 = Line.fromTwoPoints(new Point(1, 1), new Point(0, 0));
    assert.isTrue(l1.equals(l2));
  });

  it('equals: 平行だが異なる線', () => {
    const l1 = new Line(0, 1, 0);    // y=0
    const l2 = new Line(0, 1, -1);   // y=1
    assert.isFalse(l1.equals(l2));
  });

  it('intersection: 直交する線の交点', () => {
    const l1 = new Line(1, 0, -0.5);   // x=0.5
    const l2 = new Line(0, 1, -0.5);   // y=0.5
    const p = l1.intersection(l2);
    assert.notNull(p);
    assert.near(p.x, 0.5);
    assert.near(p.y, 0.5);
  });

  it('intersection: 平行な線は交点なし', () => {
    const l1 = new Line(0, 1, 0);
    const l2 = new Line(0, 1, -1);
    assert.isNull(l1.intersection(l2));
  });

  it('midline: 平行線の中線', () => {
    const l1 = new Line(1, 0, 0);     // x=0
    const l2 = new Line(1, 0, -1);    // x=1
    const mid = Line.midline(l1, l2);
    assert.notNull(mid);
    assert.isTrue(mid.containsPoint(new Point(0.5, 0)));
    assert.isTrue(mid.containsPoint(new Point(0.5, 1)));
  });

  it('midline: 水平線の中線', () => {
    const l1 = new Line(0, 1, 0);     // y=0
    const l2 = new Line(0, 1, -1);    // y=1
    const mid = Line.midline(l1, l2);
    assert.notNull(mid);
    assert.isTrue(mid.containsPoint(new Point(0, 0.5)));
  });

  it('angleBisectors: 直交する線には2本の二等分線', () => {
    const l1 = new Line(1, 0, 0);     // x=0
    const l2 = new Line(0, 1, 0);     // y=0
    const bis = Line.angleBisectors(l1, l2);
    assert.equal(bis.length, 2);
    // 二等分線は y=x と y=-x
    const hasDiag = bis.some(b => b.containsPoint(new Point(0.5, 0.5)));
    const hasAntiDiag = bis.some(b => b.containsPoint(new Point(0.5, -0.5)));
    assert.isTrue(hasDiag, '対角線 y=x が含まれるべき');
    assert.isTrue(hasAntiDiag, '反対角線 y=-x が含まれるべき');
  });

  it('angleBisectors: 平行線には二等分線なし', () => {
    const l1 = new Line(0, 1, 0);
    const l2 = new Line(0, 1, -1);
    const bis = Line.angleBisectors(l1, l2);
    assert.equal(bis.length, 0);
  });

  it('perpendicularBisector: (0,0)と(1,0)の垂直二等分線はx=0.5', () => {
    const bis = Line.perpendicularBisector(new Point(0, 0), new Point(1, 0));
    assert.isTrue(bis.containsPoint(new Point(0.5, 0)));
    assert.isTrue(bis.containsPoint(new Point(0.5, 1)));
  });

  it('perpendicularBisector: (0,0)と(1,1)の垂直二等分線', () => {
    const bis = Line.perpendicularBisector(new Point(0, 0), new Point(1, 1));
    assert.isTrue(bis.containsPoint(new Point(0.5, 0.5)));
    // 垂直二等分線は y=-x+1
    assert.isTrue(bis.containsPoint(new Point(0, 1)));
    assert.isTrue(bis.containsPoint(new Point(1, 0)));
  });

  it('reflectLine: x=0.5軸でx=0.25を反射するとx=0.75', () => {
    const mirror = new Line(1, 0, -0.5);      // x=0.5
    const line = new Line(1, 0, -0.25);         // x=0.25
    const reflected = Line.reflectLine(line, mirror);
    assert.isTrue(reflected.containsPoint(new Point(0.75, 0)));
    assert.isTrue(reflected.containsPoint(new Point(0.75, 1)));
  });

  it('reflectLine: 対角線y=xで水平線y=0.3を反射', () => {
    const mirror = new Line(1, -1, 0);          // y=x
    const line = new Line(0, 1, -0.3);           // y=0.3
    const reflected = Line.reflectLine(line, mirror);
    // 反射結果は x=0.3
    assert.isTrue(reflected.containsPoint(new Point(0.3, 0)));
    assert.isTrue(reflected.containsPoint(new Point(0.3, 0.5)));
  });

  it('containsPoint: 線上の点', () => {
    const line = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    assert.isTrue(line.containsPoint(new Point(0.5, 0.5)));
  });

  it('containsPoint: 線外の点', () => {
    const line = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    assert.isFalse(line.containsPoint(new Point(0.5, 0.3)));
  });
});

// === Segment ===

describe('Segment', () => {
  it('length: (0,0)-(1,0) の長さは1', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 0));
    assert.near(seg.length(), 1);
  });

  it('midpoint: (0,0)-(1,1) の中点は(0.5,0.5)', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 1));
    const mid = seg.midpoint();
    assert.near(mid.x, 0.5);
    assert.near(mid.y, 0.5);
  });

  it('equals: 同じ端点', () => {
    const s1 = new Segment(new Point(0, 0), new Point(1, 1));
    const s2 = new Segment(new Point(0, 0), new Point(1, 1));
    assert.isTrue(s1.equals(s2));
  });

  it('equals: 逆順の端点', () => {
    const s1 = new Segment(new Point(0, 0), new Point(1, 1));
    const s2 = new Segment(new Point(1, 1), new Point(0, 0));
    assert.isTrue(s1.equals(s2));
  });

  it('containsPoint: 中点はセグメント上', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 0));
    assert.isTrue(seg.containsPoint(new Point(0.5, 0)));
  });

  it('containsPoint: セグメント外', () => {
    const seg = new Segment(new Point(0, 0), new Point(1, 0));
    assert.isFalse(seg.containsPoint(new Point(0.5, 0.5)));
  });
});

// === clipLineToSquare ===

describe('clipLineToSquare', () => {
  it('水平線y=0.5をクリップ', () => {
    const line = new Line(0, 1, -0.5);
    const seg = clipLineToSquare(line);
    assert.notNull(seg);
    assert.near(seg.length(), 1);
  });

  it('垂直線x=0.5をクリップ', () => {
    const line = new Line(1, 0, -0.5);
    const seg = clipLineToSquare(line);
    assert.notNull(seg);
    assert.near(seg.length(), 1);
  });

  it('対角線y=xをクリップ', () => {
    const line = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    const seg = clipLineToSquare(line);
    assert.notNull(seg);
    assert.near(seg.length(), Math.SQRT2);
  });

  it('単位正方形外の線はnull', () => {
    const line = new Line(0, 1, -5); // y=5
    const seg = clipLineToSquare(line);
    assert.isNull(seg);
  });

  it('辺上の線をクリップ', () => {
    const line = new Line(0, 1, 0); // y=0 (下辺)
    const seg = clipLineToSquare(line);
    assert.notNull(seg);
  });
});

// === isInUnitSquare ===

describe('isInUnitSquare', () => {
  it('中心(0.5,0.5)は内部', () => {
    assert.isTrue(isInUnitSquare(new Point(0.5, 0.5)));
  });

  it('角(0,0)は内部', () => {
    assert.isTrue(isInUnitSquare(new Point(0, 0)));
  });

  it('外部(2,2)は外', () => {
    assert.isFalse(isInUnitSquare(new Point(2, 2)));
  });

  it('外部(-0.5,0.5)は外', () => {
    assert.isFalse(isInUnitSquare(new Point(-0.5, 0.5)));
  });
});
