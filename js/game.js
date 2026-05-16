// game.js - ゲームロジック（ターゲット判定・スコア・進捗保存）

import { Paper } from './paper.js?v=6';
import { clipLineToSquare } from './geometry.js';
import { getTargetLines } from './puzzle.js';
import { computeMinFolds } from './solver.js?v=1';

const STORAGE_KEY = 'orieye_progress';

export class Game {
  constructor() {
    this.paper = new Paper();
    this.currentPuzzle = null;
    this.targetLines = [];
    this.targetSegments = [];
    this.minFolds = -1;       // ソルバーが計算した最短手数
    this.isAnimating = false;
    this.onClearCallback = null;
    this.onFoldCallback = null;
  }

  loadPuzzle(puzzle) {
    this.currentPuzzle = puzzle;
    this.paper.reset();
    this.targetLines = getTargetLines(puzzle);
    this.targetSegments = this.targetLines.map(l => clipLineToSquare(l));
    this.minFolds = computeMinFolds(this.targetLines);
  }

  // UI / Paper 層からクリーク発生時に呼ばれる
  onFold() {
    if (this.onFoldCallback) this.onFoldCallback();
    if (this.isCleared()) {
      const r = this.buildResult();
      if (this.onClearCallback) this.onClearCallback(r);
    }
  }

  isCleared() {
    return this.targetLines.length > 0 &&
      this.targetLines.every(t => this.paper.matchesTarget(t));
  }

  buildResult() {
    const folds = this.paper.getFoldCount();
    const minFolds = this.minFolds;
    const diff = minFolds >= 0 ? folds - minFolds : 0;
    let stars;
    if (minFolds < 0) stars = 3;
    else if (diff <= 0) stars = 5;
    else if (diff === 1) stars = 4;
    else if (diff === 2) stars = 3;
    else if (diff === 3) stars = 2;
    else stars = 1;
    return {
      puzzleId: this.currentPuzzle.id,
      puzzleName: this.currentPuzzle.name,
      folds, minFolds, stars
    };
  }

  resetPaper() {
    this.paper.reset();
  }

  static loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  static saveProgress(puzzleId, result) {
    const all = Game.loadProgress();
    const prev = all[puzzleId];
    // より良いスコアのみ上書き（星数 > 折り数少 > 新規）
    const better = !prev ||
      result.stars > prev.stars ||
      (result.stars === prev.stars && result.folds < prev.folds);
    if (better) {
      all[puzzleId] = {
        cleared: true,
        stars: result.stars,
        folds: result.folds
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    }
  }
}
