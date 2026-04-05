// test-paper.js - paper.js のテスト

import { Point, Line } from '../js/geometry.js';
import { Paper } from '../js/paper.js';
import { describe, it, assert } from './test-runner.js';

describe('Paper - 初期状態', () => {
  it('初期状態で4辺がある', () => {
    const paper = new Paper();
    assert.equal(paper.edges.length, 4);
    assert.equal(paper.edgeLines.length, 4);
  });

  it('初期状態で4つの角点がある', () => {
    const paper = new Paper();
    assert.equal(paper.points.length, 4);
  });

  it('初期状態で折り線は0本', () => {
    const paper = new Paper();
    assert.equal(paper.creases.length, 0);
    assert.equal(paper.creaseLines.length, 0);
  });

  it('初期状態で折り回数は0', () => {
    const paper = new Paper();
    assert.equal(paper.getFoldCount(), 0);
  });

  it('getAllLines: 初期は4辺のみ', () => {
    const paper = new Paper();
    assert.equal(paper.getAllLines().length, 4);
  });

  it('getAllSegments: 初期は4辺のみ', () => {
    const paper = new Paper();
    assert.equal(paper.getAllSegments().length, 4);
  });
});

describe('Paper - addCrease', () => {
  it('折り線を追加できる', () => {
    const paper = new Paper();
    const line = new Line(1, 0, -0.5); // x=0.5
    assert.isTrue(paper.addCrease(line));
    assert.equal(paper.creases.length, 1);
    assert.equal(paper.creaseLines.length, 1);
  });

  it('折り回数が増える', () => {
    const paper = new Paper();
    paper.addCrease(new Line(1, 0, -0.5));
    assert.equal(paper.getFoldCount(), 1);
  });

  it('同じ線は追加できない', () => {
    const paper = new Paper();
    const line = new Line(1, 0, -0.5);
    assert.isTrue(paper.addCrease(line));
    assert.isFalse(paper.addCrease(line));
    assert.equal(paper.getFoldCount(), 1);
  });

  it('既存の辺と同じ線は追加できない', () => {
    const paper = new Paper();
    // y=0 は下辺と同じ
    const line = new Line(0, 1, 0);
    assert.isFalse(paper.addCrease(line));
    assert.equal(paper.getFoldCount(), 0);
  });

  it('正方形外の線は追加できない', () => {
    const paper = new Paper();
    const line = new Line(0, 1, -5); // y=5
    assert.isFalse(paper.addCrease(line));
  });

  it('交点が参照点に追加される', () => {
    const paper = new Paper();
    const initialPoints = paper.points.length;
    paper.addCrease(new Line(1, 0, -0.5)); // x=0.5
    // x=0.5 は4辺すべてと交わるが、上辺・下辺との交点のみ新規
    assert.ok(paper.points.length > initialPoints);
  });

  it('複数の折り線を追加できる', () => {
    const paper = new Paper();
    paper.addCrease(new Line(1, 0, -0.5));   // x=0.5
    paper.addCrease(new Line(0, 1, -0.5));   // y=0.5
    assert.equal(paper.creases.length, 2);
    assert.equal(paper.getFoldCount(), 2);
  });
});

describe('Paper - foldLineToLine', () => {
  it('平行な辺の中線を作成', () => {
    const paper = new Paper();
    const leftEdge = paper.edgeLines[3];  // left: x=0
    const rightEdge = paper.edgeLines[1]; // right: x=1
    const result = paper.foldLineToLine(leftEdge, rightEdge);
    assert.notNull(result);
    assert.equal(paper.getFoldCount(), 1);
    // 中線は x=0.5
    assert.isTrue(paper.creaseLines[0].containsPoint(new Point(0.5, 0)));
  });

  it('同じ線はnullを返す', () => {
    const paper = new Paper();
    const edge = paper.edgeLines[0];
    const result = paper.foldLineToLine(edge, edge);
    assert.isNull(result);
  });

  it('交差する辺は二等分線の配列を返す', () => {
    const paper = new Paper();
    const bottomEdge = paper.edgeLines[0]; // bottom: y=0
    const leftEdge = paper.edgeLines[3];   // left: x=0
    const result = paper.foldLineToLine(bottomEdge, leftEdge);
    // 結果は配列（二等分線候補）
    assert.ok(Array.isArray(result));
    assert.ok(result.length > 0);
  });
});

describe('Paper - foldThroughPoints', () => {
  it('2点を通る折り線を作成', () => {
    const paper = new Paper();
    const p1 = new Point(0, 0);
    const p2 = new Point(1, 1);
    const result = paper.foldThroughPoints(p1, p2);
    assert.notNull(result);
    assert.equal(paper.getFoldCount(), 1);
  });

  it('同じ点はnullを返す', () => {
    const paper = new Paper();
    const p = new Point(0.5, 0.5);
    assert.isNull(paper.foldThroughPoints(p, p));
  });
});

describe('Paper - foldPointToPoint', () => {
  it('2点の垂直二等分線を作成', () => {
    const paper = new Paper();
    const p1 = new Point(0, 0);
    const p2 = new Point(1, 0);
    const result = paper.foldPointToPoint(p1, p2);
    assert.notNull(result);
    assert.equal(paper.getFoldCount(), 1);
    // 垂直二等分線は x=0.5
    assert.isTrue(paper.creaseLines[0].containsPoint(new Point(0.5, 0)));
  });

  it('同じ点はnullを返す', () => {
    const paper = new Paper();
    const p = new Point(0.5, 0.5);
    assert.isNull(paper.foldPointToPoint(p, p));
  });
});

describe('Paper - undo', () => {
  it('折りを1回戻せる', () => {
    const paper = new Paper();
    paper.addCrease(new Line(1, 0, -0.5));
    assert.equal(paper.getFoldCount(), 1);
    assert.isTrue(paper.undo());
    assert.equal(paper.getFoldCount(), 0);
    assert.equal(paper.creases.length, 0);
  });

  it('複数回戻せる', () => {
    const paper = new Paper();
    paper.addCrease(new Line(1, 0, -0.5));
    paper.addCrease(new Line(0, 1, -0.5));
    assert.equal(paper.getFoldCount(), 2);
    paper.undo();
    assert.equal(paper.getFoldCount(), 1);
    assert.equal(paper.creases.length, 1);
    paper.undo();
    assert.equal(paper.getFoldCount(), 0);
    assert.equal(paper.creases.length, 0);
  });

  it('何もない状態でundoはfalse', () => {
    const paper = new Paper();
    assert.isFalse(paper.undo());
  });

  it('undo後にpointsも復元される', () => {
    const paper = new Paper();
    const initialPoints = paper.points.length;
    paper.addCrease(new Line(1, 0, -0.5));
    const afterFoldPoints = paper.points.length;
    assert.ok(afterFoldPoints > initialPoints);
    paper.undo();
    assert.equal(paper.points.length, initialPoints);
  });
});

describe('Paper - matchesTarget', () => {
  it('辺はターゲットとマッチする', () => {
    const paper = new Paper();
    // bottom edge line: y=0
    const target = new Line(0, 1, 0);
    assert.isTrue(paper.matchesTarget(target));
  });

  it('折り線はターゲットとマッチする', () => {
    const paper = new Paper();
    const line = new Line(1, 0, -0.5);
    paper.addCrease(line);
    assert.isTrue(paper.matchesTarget(line));
  });

  it('存在しない線はマッチしない', () => {
    const paper = new Paper();
    const line = new Line(1, 0, -0.5);
    assert.isFalse(paper.matchesTarget(line));
  });
});

describe('Paper - 折り重ね (fold-and-reflect)', () => {
  it('activeFoldを設定できる', () => {
    const paper = new Paper();
    const axis = new Line(1, 0, -0.5);
    paper.setActiveFold(axis);
    assert.notNull(paper.activeFold);
    assert.isTrue(paper.activeFold.equals(axis));
  });

  it('activeFoldをクリアできる', () => {
    const paper = new Paper();
    paper.setActiveFold(new Line(1, 0, -0.5));
    paper.clearActiveFold();
    assert.isNull(paper.activeFold);
  });

  it('折り重ね: 折り線と反射線が同時に追加される', () => {
    const paper = new Paper();
    // x=0.5 を折り軸に設定
    const axis = new Line(1, 0, -0.5);
    paper.addCrease(axis); // まず軸を作成
    paper.setActiveFold(axis);

    // x=0.25 を追加 → x=0.75 も反射で追加されるべき
    const line = new Line(1, 0, -0.25);
    paper.addCrease(line);

    // x=0.25 と x=0.75 両方存在するはず
    assert.isTrue(paper.lineExists(new Line(1, 0, -0.25)));
    assert.isTrue(paper.lineExists(new Line(1, 0, -0.75)));
  });

  it('折り重ね: 折り回数は1操作として数える', () => {
    const paper = new Paper();
    const axis = new Line(1, 0, -0.5);
    paper.addCrease(axis);
    paper.setActiveFold(axis);

    const countBefore = paper.getFoldCount();
    paper.addCrease(new Line(1, 0, -0.25));
    // 反射含めて1操作
    assert.equal(paper.getFoldCount(), countBefore + 1);
  });

  it('折り重ね: undoで反射線も一緒に戻る', () => {
    const paper = new Paper();
    const axis = new Line(1, 0, -0.5);
    paper.addCrease(axis);
    paper.setActiveFold(axis);

    paper.addCrease(new Line(1, 0, -0.25));
    assert.isTrue(paper.lineExists(new Line(1, 0, -0.75)));

    paper.undo();
    assert.isFalse(paper.lineExists(new Line(1, 0, -0.25)));
    assert.isFalse(paper.lineExists(new Line(1, 0, -0.75)));
  });

  it('折り重ね: y=0.5軸で水平線を反射', () => {
    const paper = new Paper();
    const axis = new Line(0, 1, -0.5);
    paper.addCrease(axis);
    paper.setActiveFold(axis);

    // y=0.25 を追加 → y=0.75 も反射で追加
    paper.addCrease(new Line(0, 1, -0.25));
    assert.isTrue(paper.lineExists(new Line(0, 1, -0.75)));
  });
});

describe('Paper - reset', () => {
  it('リセットで初期状態に戻る', () => {
    const paper = new Paper();
    paper.addCrease(new Line(1, 0, -0.5));
    paper.addCrease(new Line(0, 1, -0.5));
    paper.setActiveFold(new Line(1, 0, -0.5));

    paper.reset();
    assert.equal(paper.creases.length, 0);
    assert.equal(paper.getFoldCount(), 0);
    assert.equal(paper.history.length, 0);
    assert.isNull(paper.activeFold);
    assert.equal(paper.points.length, 4);
  });
});
