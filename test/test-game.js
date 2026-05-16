// test-game.js

import { Game } from '../js/game.js';
import { PUZZLES, getPuzzlesByDifficulty, getPuzzleById, Difficulty } from '../js/puzzle.js';
import { Line } from '../js/geometry.js';
import { computeMinFolds } from '../js/solver.js';
import { describe, it, assert } from './test-runner.js';

describe('Puzzle - データ', () => {
  it('難易度別に取れる', () => {
    assert.ok(getPuzzlesByDifficulty(Difficulty.EASY).length > 0);
    assert.ok(getPuzzlesByDifficulty(Difficulty.HARD).length > 0);
  });
  it('id で取れる', () => {
    assert.notNull(getPuzzleById('e1'));
    assert.isNull(getPuzzleById('nope') ?? null);
  });
});

describe('Game - loadPuzzle', () => {
  it('targetLines が設定される', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES[0]);
    assert.ok(g.targetLines.length > 0);
    assert.equal(g.targetSegments.length, g.targetLines.length);
  });
  it('reset されて初期状態になる', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES[0]);
    g.paper.performFold(new Line(1, 0, -0.3), 1);
    g.loadPuzzle(PUZZLES[0]);
    assert.equal(g.paper.getFoldCount(), 0);
  });
});

describe('Game - isCleared', () => {
  it('ターゲット達成で true', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES[0]); // e1: x=0.5
    assert.isFalse(g.isCleared());
    g.paper.performFold(new Line(1, 0, -0.5), 1);
    assert.isTrue(g.isCleared());
  });
  it('未達成で false', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES[0]);
    g.paper.performFold(new Line(1, 0, -0.3), 1);
    assert.isFalse(g.isCleared());
  });
});

describe('Game - onFold コールバック', () => {
  it('クリア時に onClearCallback が呼ばれる', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES[0]);
    let called = null;
    g.onClearCallback = r => called = r;
    g.paper.performFold(new Line(1, 0, -0.5), 1);
    g.onFold();
    assert.notNull(called);
    assert.equal(called.puzzleId, 'e1');
    assert.equal(called.folds, 1);
  });
});

describe('Solver - computeMinFolds', () => {
  it('ターゲット無しは 0', () => {
    assert.equal(computeMinFolds([]), 0);
  });
  it('e1 縦半分: 最短 1 手', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'e1'));
    assert.equal(g.minFolds, 1);
  });
  it('m1 十字: 最短 2 手', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'm1'));
    assert.equal(g.minFolds, 2);
  });
  it('m2 両対角: 最短 2 手', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'm2'));
    assert.equal(g.minFolds, 2);
  });
  it('h1 四分割+対角: 各折りは現在の紙形状分しか crease を作れないため最短 3 手', () => {
    // 折り畳み後の fold は partial crease しか作れず、
    // x=0.5, y=0.5, y=x を全て完全カバーするには 3 fold 必要
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'h1'));
    assert.equal(g.minFolds, 3);
  });
  it('最短手数と同数で折れば 5★', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'e1')); // minFolds=1
    g.paper.performFold(new Line(1, 0, -0.5), 1);
    const r = g.buildResult();
    assert.equal(r.minFolds, 1);
    assert.equal(r.folds, 1);
    assert.equal(r.stars, 5);
  });
  it('最短+1手で 4★', () => {
    const g = new Game();
    g.loadPuzzle(PUZZLES.find(p => p.id === 'e1')); // minFolds=1
    g.paper.performFold(new Line(0, 1, -0.5), 1);  // 余分な1折り (y=0.5)
    g.paper.performFold(new Line(1, 0, -0.5), 1);  // ターゲット達成 (x=0.5)
    const r = g.buildResult();
    assert.equal(r.folds, 2);
    assert.equal(r.stars, 4); // diff=1 → 4★
  });
});

describe('Game - progress 保存/読込', () => {
  it('保存できる', () => {
    localStorage.removeItem('orieye_progress');
    Game.saveProgress('test', { stars: 3, folds: 5, puzzleId: 'test' });
    const p = Game.loadProgress();
    assert.equal(p.test?.stars, 3);
    assert.equal(p.test?.folds, 5);
  });
  it('より良いスコアのみ上書き', () => {
    localStorage.removeItem('orieye_progress');
    Game.saveProgress('x', { stars: 3, folds: 5 });
    Game.saveProgress('x', { stars: 2, folds: 10 });
    assert.equal(Game.loadProgress().x.stars, 3);
    Game.saveProgress('x', { stars: 4, folds: 3 });
    assert.equal(Game.loadProgress().x.stars, 4);
  });
});
