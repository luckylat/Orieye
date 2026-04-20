// test-paper.js

import { Point, Line } from '../js/geometry.js';
import { Paper } from '../js/paper.js';
import { describe, it, assert } from './test-runner.js';

describe('Paper - 初期状態', () => {
  it('4辺がある', () => {
    const p = new Paper();
    assert.equal(p.edges.length, 4);
    assert.equal(p.edgeLines.length, 4);
  });
  it('4角点', () => {
    assert.equal(new Paper().points.length, 4);
  });
  it('折り目0本、折り回数0', () => {
    const p = new Paper();
    assert.equal(p.creases.length, 0);
    assert.equal(p.getFoldCount(), 0);
  });
});

describe('Paper - addCrease', () => {
  it('折り目を追加できる', () => {
    const p = new Paper();
    assert.isTrue(p.addCrease(new Line(1, 0, -0.5)));
    assert.equal(p.creases.length, 1);
    assert.equal(p.getFoldCount(), 1);
  });
  it('同じ線は追加できない', () => {
    const p = new Paper();
    const l = new Line(1, 0, -0.5);
    p.addCrease(l);
    assert.isFalse(p.addCrease(l));
    assert.equal(p.getFoldCount(), 1);
  });
  it('正方形外の線は追加できない', () => {
    assert.isFalse(new Paper().addCrease(new Line(0, 1, -5)));
  });
});

describe('Paper - 折り軸計算 (addCrease しない)', () => {
  it('foldLineToLine 平行: 中線1本', () => {
    const p = new Paper();
    const result = p.foldLineToLine(p.edgeLines[3], p.edgeLines[1]);
    assert.notNull(result);
    assert.equal(result.length, 1);
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldLineToLine 交差: 二等分線候補', () => {
    const p = new Paper();
    const result = p.foldLineToLine(p.edgeLines[0], p.edgeLines[3]);
    assert.ok(Array.isArray(result));
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldLineToLine 同一線は null', () => {
    const p = new Paper();
    assert.isNull(p.foldLineToLine(p.edgeLines[0], p.edgeLines[0]));
  });
  it('foldThroughPoints は Line を返す（addCrease しない）', () => {
    const p = new Paper();
    const l = p.foldThroughPoints(new Point(0, 0), new Point(1, 1));
    assert.notNull(l);
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldPointToPoint 垂直二等分線', () => {
    const p = new Paper();
    const l = p.foldPointToPoint(new Point(0, 0), new Point(1, 0));
    assert.isTrue(l.equals(new Line(1, 0, -0.5)));
  });
});

describe('Paper - performFold (空スタック)', () => {
  it('1本のクリース追加、foldStack に push', () => {
    const p = new Paper();
    const l = new Line(1, 0, -0.5);
    assert.isTrue(p.performFold(l, 1));
    assert.equal(p.creases.length, 1);
    assert.equal(p.foldStack.length, 1);
    assert.equal(p.getFoldCount(), 1);
    assert.isTrue(p.lineExists(l));
  });
});

describe('Paper - performFold (ミラー生成)', () => {
  it('x=0.5 折り後 x=0.25 を折ると x=0.75 もできる', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // 右半分を左に折る
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.25)));
    assert.isTrue(p.lineExists(new Line(1, 0, -0.75)));
    assert.equal(p.foldStack.length, 2);
    assert.equal(p.getFoldCount(), 2);
  });
  it('ミラー生成しても1操作としてカウント', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    const before = p.getFoldCount();
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.equal(p.getFoldCount(), before + 1);
  });
});

describe('Paper - undo', () => {
  it('performFold 後に undo で全クリースが戻る', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.performFold(new Line(1, 0, -0.25), 1);
    p.undo();
    assert.isFalse(p.lineExists(new Line(1, 0, -0.25)));
    assert.isFalse(p.lineExists(new Line(1, 0, -0.75)));
    assert.isTrue(p.lineExists(new Line(1, 0, -0.5)));
    assert.equal(p.foldStack.length, 1);
    assert.equal(p.getFoldCount(), 1);
  });
  it('空状態で undo は false', () => {
    assert.isFalse(new Paper().undo());
  });
});

describe('Paper - unfold', () => {
  it('foldStack を pop するがクリースは残す', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    const creases = p.creases.length;
    const fc = p.getFoldCount();
    assert.isTrue(p.unfold());
    assert.equal(p.foldStack.length, 0);
    assert.equal(p.creases.length, creases);
    assert.equal(p.getFoldCount(), fc);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.5)));
  });
  it('空スタックで unfold は false', () => {
    assert.isFalse(new Paper().unfold());
  });
  it('unfold 後の performFold はミラー生成しない', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.unfold();
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.25)));
    assert.isFalse(p.lineExists(new Line(1, 0, -0.75)));
  });
  it('unfold 後の undo で foldStack が長くならない', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.performFold(new Line(1, 0, -0.25), 1);
    p.unfold();
    p.unfold();
    assert.equal(p.foldStack.length, 0);
    p.undo();
    assert.equal(p.foldStack.length, 0);
  });
});

describe('Paper - matchesTarget / reset', () => {
  it('辺がターゲットとマッチ', () => {
    assert.isTrue(new Paper().matchesTarget(new Line(0, 1, 0)));
  });
  it('reset で初期状態に戻る', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.reset();
    assert.equal(p.creases.length, 0);
    assert.equal(p.foldStack.length, 0);
    assert.equal(p.getFoldCount(), 0);
    assert.equal(p.points.length, 4);
  });
});
