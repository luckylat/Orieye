// test-game.js

import { Game } from '../js/game.js';
import { PUZZLES, getPuzzlesByDifficulty, getPuzzleById, Difficulty } from '../js/puzzle.js';
import { Line } from '../js/geometry.js';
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
