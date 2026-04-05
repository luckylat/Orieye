// test-game.js - game.js のテスト

import { Point, Line } from '../js/geometry.js';
import { Game } from '../js/game.js';
import { describe, it, assert } from './test-runner.js';

// テスト用のパズルデータ
const singleTargetPuzzle = {
  id: 1,
  name: 'テスト: 縦半分',
  targets: [
    { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } }
  ],
  minFolds: 1
};

const multiTargetPuzzle = {
  id: 2,
  name: 'テスト: 十字',
  targets: [
    { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
    { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } }
  ],
  minFolds: 2
};

const legacySingleTargetPuzzle = {
  id: 3,
  name: 'テスト: レガシー形式',
  target: { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
  minFolds: 1
};

describe('Game - loadPuzzle', () => {
  it('パズルをロードできる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    assert.equal(game.currentPuzzle, singleTargetPuzzle);
    assert.isFalse(game.isCleared);
  });

  it('ターゲット線が正しく設定される', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    assert.equal(game.targetLines.length, 1);
    assert.equal(game.targetSegments.length, 1);
  });

  it('複数ターゲットが正しく設定される', () => {
    const game = new Game();
    game.loadPuzzle(multiTargetPuzzle);
    assert.equal(game.targetLines.length, 2);
    assert.equal(game.targetSegments.length, 2);
  });

  it('レガシー形式(target単体)をサポート', () => {
    const game = new Game();
    game.loadPuzzle(legacySingleTargetPuzzle);
    assert.equal(game.targetLines.length, 1);
  });

  it('ロード時にpaperがリセットされる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    game.paper.addCrease(new Line(0, 1, -0.5));
    game.loadPuzzle(singleTargetPuzzle);
    assert.equal(game.paper.creases.length, 0);
  });
});

describe('Game - 折り操作', () => {
  it('foldThroughPoints: 2点を通る折り線', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    const result = game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.notNull(result);
    assert.equal(game.paper.getFoldCount(), 1);
  });

  it('foldPointToPoint: 垂直二等分線', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    const result = game.foldPointToPoint(new Point(0, 0), new Point(1, 0));
    assert.notNull(result);
    assert.equal(game.paper.getFoldCount(), 1);
  });

  it('onFoldCallbackが呼ばれる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    let called = false;
    game.onFoldCallback = () => { called = true; };
    game.foldThroughPoints(new Point(0, 0), new Point(1, 1));
    assert.isTrue(called);
  });
});

describe('Game - checkClear', () => {
  it('単一ターゲット: 折り線がマッチするとクリア', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    // x=0.5 を直接作成
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.isTrue(game.isCleared);
  });

  it('単一ターゲット: マッチしない場合クリアではない', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    // y=0.5 を作成（ターゲットは x=0.5）
    game.foldThroughPoints(new Point(0, 0.5), new Point(1, 0.5));
    assert.isFalse(game.isCleared);
  });

  it('複数ターゲット: すべてマッチするとクリア', () => {
    const game = new Game();
    game.loadPuzzle(multiTargetPuzzle);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.isFalse(game.isCleared);
    game.foldThroughPoints(new Point(0, 0.5), new Point(1, 0.5));
    assert.isTrue(game.isCleared);
  });

  it('複数ターゲット: 一部だけではクリアではない', () => {
    const game = new Game();
    game.loadPuzzle(multiTargetPuzzle);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.isFalse(game.isCleared);
  });

  it('onClearCallbackが呼ばれる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    let result = null;
    game.onClearCallback = (r) => { result = r; };
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.notNull(result);
    assert.equal(result.puzzleId, 1);
    assert.equal(result.folds, 1);
  });
});

describe('Game - getMatchedCount', () => {
  it('マッチ数が正しい', () => {
    const game = new Game();
    game.loadPuzzle(multiTargetPuzzle);
    assert.equal(game.getMatchedCount(), 0);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.equal(game.getMatchedCount(), 1);
    game.foldThroughPoints(new Point(0, 0.5), new Point(1, 0.5));
    assert.equal(game.getMatchedCount(), 2);
  });
});

describe('Game - undo', () => {
  it('折りを戻せる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    assert.isTrue(game.isCleared);
    game.undo();
    assert.isFalse(game.isCleared);
    assert.equal(game.paper.getFoldCount(), 0);
  });

  it('何もない状態でundoはfalse', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    assert.isFalse(game.undo());
  });
});

describe('Game - resetPaper', () => {
  it('紙をリセットできる', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    game.resetPaper();
    assert.isFalse(game.isCleared);
    assert.equal(game.paper.getFoldCount(), 0);
    assert.equal(game.paper.creases.length, 0);
  });
});

describe('Game - getResult', () => {
  it('最適解なら5つ星', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    const result = game.getResult();
    assert.equal(result.stars, 5);
    assert.isTrue(result.isPerfect);
    assert.equal(result.folds, 1);
    assert.equal(result.minFolds, 1);
  });

  it('+1回なら4つ星', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    // 余分な折り
    game.foldThroughPoints(new Point(0, 0), new Point(1, 1));
    // ターゲット折り
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));
    const result = game.getResult();
    assert.equal(result.stars, 4);
    assert.equal(result.folds, 2);
  });

  it('+4回以上なら1つ星', () => {
    const game = new Game();
    game.loadPuzzle(singleTargetPuzzle);
    game.foldThroughPoints(new Point(0, 0), new Point(1, 1));       // 対角線
    game.foldThroughPoints(new Point(0, 1), new Point(1, 0));       // 逆対角線
    game.foldThroughPoints(new Point(0, 0.5), new Point(1, 0.5));   // y=0.5
    game.foldThroughPoints(new Point(0.25, 0), new Point(0.25, 1)); // x=0.25
    game.foldThroughPoints(new Point(0.5, 0), new Point(0.5, 1));   // x=0.5 (ターゲット)
    const result = game.getResult();
    assert.equal(result.folds, 5);
    assert.equal(result.stars, 1);
  });
});

describe('Game - saveProgress / loadProgress', () => {
  it('進捗を保存・読み込みできる', () => {
    // クリーンアップ
    localStorage.removeItem('orieye_progress');

    const result = { folds: 2, stars: 4, cleared: true };
    Game.saveProgress(99, result);

    const progress = Game.loadProgress();
    assert.notNull(progress[99]);
    assert.equal(progress[99].folds, 2);
    assert.equal(progress[99].stars, 4);
    assert.isTrue(progress[99].cleared);

    // クリーンアップ
    localStorage.removeItem('orieye_progress');
  });

  it('より良いスコアで上書きされる', () => {
    localStorage.removeItem('orieye_progress');

    Game.saveProgress(99, { folds: 3, stars: 3, cleared: true });
    Game.saveProgress(99, { folds: 2, stars: 4, cleared: true });

    const progress = Game.loadProgress();
    assert.equal(progress[99].folds, 2);

    localStorage.removeItem('orieye_progress');
  });

  it('悪いスコアでは上書きされない', () => {
    localStorage.removeItem('orieye_progress');

    Game.saveProgress(99, { folds: 2, stars: 4, cleared: true });
    Game.saveProgress(99, { folds: 5, stars: 1, cleared: true });

    const progress = Game.loadProgress();
    assert.equal(progress[99].folds, 2);

    localStorage.removeItem('orieye_progress');
  });
});
