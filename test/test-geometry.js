// test-geometry.js

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare } from '../js/geometry.js';
import { describe, it, assert } from './test-runner.js';

describe('Point', () => {
  it('equals: 同一点はtrue', () => {
    assert.isTrue(new Point(0.5, 0.5).equals(new Point(0.5, 0.5)));
  });
  it('equals: 異なる点はfalse', () => {
    assert.isFalse(new Point(0, 0).equals(new Point(1, 0)));
  });
  it('distance: (0,0)-(3,4)=5', () => {
    assert.near(new Point(0, 0).distance(new Point(3, 4)), 5);
  });
});

describe('Line - 生成と正規化', () => {
  it('x=0.5 を作れる', () => {
    const l = new Line(1, 0, -0.5);
    assert.isTrue(l.containsPoint(new Point(0.5, 0)));
    assert.isTrue(l.containsPoint(new Point(0.5, 1)));
  });
  it('同じ直線を異なるスケールで作っても equals', () => {
    const a = new Line(1, 0, -0.5);
    const b = new Line(2, 0, -1);
    assert.isTrue(a.equals(b));
  });
  it('符号反転しても equals', () => {
    const a = new Line(1, 0, -0.5);
    const b = new Line(-1, 0, 0.5);
    assert.isTrue(a.equals(b));
  });
});

describe('Line - fromTwoPoints', () => {
  it('(0,0)→(1,1) は y=x', () => {
    const l = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    assert.isTrue(l.containsPoint(new Point(0.5, 0.5)));
    assert.isTrue(l.containsPoint(new Point(0, 0)));
    assert.isTrue(l.containsPoint(new Point(1, 1)));
  });
});

describe('Line - intersection', () => {
  it('交差する2直線の交点', () => {
    const l1 = new Line(1, 0, -0.5); // x=0.5
    const l2 = new Line(0, 1, -0.5); // y=0.5
    const p = l1.intersection(l2);
    assert.notNull(p);
    assert.near(p.x, 0.5);
    assert.near(p.y, 0.5);
  });
  it('平行な2直線の交点はnull', () => {
    const l1 = new Line(1, 0, -0.5);
    const l2 = new Line(1, 0, -0.3);
    assert.isNull(l1.intersection(l2));
  });
});

describe('Line - isParallelTo', () => {
  it('平行はtrue', () => {
    assert.isTrue(new Line(1, 0, 0).isParallelTo(new Line(1, 0, -1)));
  });
  it('直交はfalse', () => {
    assert.isFalse(new Line(1, 0, 0).isParallelTo(new Line(0, 1, 0)));
  });
});

describe('Line - reflectPoint', () => {
  it('x=0.5 で (0,0) を反射 → (1,0)', () => {
    const l = new Line(1, 0, -0.5);
    const r = l.reflectPoint(new Point(0, 0));
    assert.near(r.x, 1);
    assert.near(r.y, 0);
  });
  it('y=x で (1,0) を反射 → (0,1)', () => {
    const l = Line.fromTwoPoints(new Point(0, 0), new Point(1, 1));
    const r = l.reflectPoint(new Point(1, 0));
    assert.near(r.x, 0);
    assert.near(r.y, 1);
  });
});

describe('Line - reflectLine', () => {
  it('x=0.5 で x=0.25 を反射 → x=0.75', () => {
    const mirror = new Line(1, 0, -0.5);
    const line = new Line(1, 0, -0.25);
    const r = Line.reflectLine(line, mirror);
    assert.isTrue(r.equals(new Line(1, 0, -0.75)));
  });
});

describe('Line - perpendicularBisector', () => {
  it('(0,0)-(1,0) の垂直二等分線は x=0.5', () => {
    const l = Line.perpendicularBisector(new Point(0, 0), new Point(1, 0));
    assert.isTrue(l.equals(new Line(1, 0, -0.5)));
  });
});

describe('Line - midline', () => {
  it('x=0 と x=1 の中線は x=0.5', () => {
    const m = Line.midline(new Line(1, 0, 0), new Line(1, 0, -1));
    assert.isTrue(m.equals(new Line(1, 0, -0.5)));
  });
  it('非平行はnull', () => {
    const m = Line.midline(new Line(1, 0, 0), new Line(0, 1, 0));
    assert.isNull(m);
  });
});

describe('Line - angleBisectors', () => {
  it('x=0 と y=0 の二等分線は2本', () => {
    const bs = Line.angleBisectors(new Line(1, 0, 0), new Line(0, 1, 0));
    assert.equal(bs.length, 2);
    // y=x と y=-x のどちらか
    const has = (l) => bs.some(b => b.equals(l));
    assert.isTrue(has(Line.fromTwoPoints(new Point(0, 0), new Point(1, 1))));
    assert.isTrue(has(Line.fromTwoPoints(new Point(0, 0), new Point(1, -1))));
  });
});

describe('isInUnitSquare', () => {
  it('(0.5,0.5) は内側', () => {
    assert.isTrue(isInUnitSquare(new Point(0.5, 0.5)));
  });
  it('(1.5,0.5) は外側', () => {
    assert.isFalse(isInUnitSquare(new Point(1.5, 0.5)));
  });
  it('(0,0) は境界でtrue', () => {
    assert.isTrue(isInUnitSquare(new Point(0, 0)));
  });
});

describe('clipLineToSquare', () => {
  it('x=0.5 → (0.5,0)-(0.5,1)', () => {
    const seg = clipLineToSquare(new Line(1, 0, -0.5));
    assert.notNull(seg);
    const xs = [seg.p1.x, seg.p2.x];
    const ys = [seg.p1.y, seg.p2.y].sort();
    assert.near(xs[0], 0.5); assert.near(xs[1], 0.5);
    assert.near(ys[0], 0); assert.near(ys[1], 1);
  });
  it('対角線 y=x → (0,0)-(1,1)', () => {
    const seg = clipLineToSquare(Line.fromTwoPoints(new Point(0, 0), new Point(1, 1)));
    assert.notNull(seg);
  });
  it('単位正方形外の線はnull', () => {
    // y=5
    assert.isNull(clipLineToSquare(new Line(0, 1, -5)));
  });
});

describe('Segment', () => {
  it('line getter で直線取得', () => {
    const s = new Segment(new Point(0, 0), new Point(1, 1));
    assert.isTrue(s.line.containsPoint(new Point(0.5, 0.5)));
  });
});
