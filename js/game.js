// game.js - ゲームロジック

import { Point, Line, Segment } from './geometry.js';
import { Paper } from './paper.js';

export class Game {
  constructor() {
    this.paper = new Paper();
    this.currentPuzzle = null;
    this.targetLine = null;
    this.targetSegment = null;
    this.isCleared = false;
    this.isAnimating = false;
    this.foldHistory = [];
    this.onClearCallback = null;
    this.onFoldCallback = null;
  }

  loadPuzzle(puzzle) {
    this.paper.reset();
    this.currentPuzzle = puzzle;
    this.isCleared = false;
    this.foldHistory = [];

    const p1 = new Point(puzzle.target.p1.x, puzzle.target.p1.y);
    const p2 = new Point(puzzle.target.p2.x, puzzle.target.p2.y);
    this.targetLine = Line.fromTwoPoints(p1, p2);
    this.targetSegment = new Segment(p1, p2);
  }

  // Called after any fold operation
  onFold() {
    this.foldHistory.push(this.paper.getFoldCount());
    this.checkClear();
    if (this.onFoldCallback) this.onFoldCallback();
  }

  checkClear() {
    if (!this.targetLine) return false;
    if (this.paper.matchesTarget(this.targetLine)) {
      this.isCleared = true;
      if (this.onClearCallback) {
        this.onClearCallback(this.getResult());
      }
      return true;
    }
    return false;
  }

  foldThroughPoints(p1, p2) {
    const result = this.paper.foldThroughPoints(p1, p2);
    if (result) this.onFold();
    return result;
  }

  foldPointToPoint(p1, p2) {
    const result = this.paper.foldPointToPoint(p1, p2);
    if (result) this.onFold();
    return result;
  }

  undo() {
    if (this.paper.undo()) {
      this.foldHistory.pop();
      // Re-check clear status (might un-clear)
      this.isCleared = this.targetLine ? this.paper.matchesTarget(this.targetLine) : false;
      return true;
    }
    return false;
  }

  resetPaper() {
    this.paper.reset();
    this.foldHistory = [];
    this.isCleared = false;
  }

  getResult() {
    const folds = this.paper.getFoldCount();
    const minFolds = this.currentPuzzle ? this.currentPuzzle.minFolds : 1;
    const diff = folds - minFolds;

    let stars;
    if (diff <= 0) stars = 5;
    else if (diff === 1) stars = 4;
    else if (diff === 2) stars = 3;
    else if (diff === 3) stars = 2;
    else stars = 1;

    return {
      puzzleId: this.currentPuzzle?.id,
      puzzleName: this.currentPuzzle?.name,
      folds,
      minFolds,
      stars,
      isPerfect: diff <= 0
    };
  }

  // Save progress to localStorage
  static saveProgress(puzzleId, result) {
    const key = 'orieye_progress';
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    const existing = data[puzzleId];
    if (!existing || result.folds < existing.folds) {
      data[puzzleId] = {
        folds: result.folds,
        stars: result.stars,
        cleared: true
      };
    }
    localStorage.setItem(key, JSON.stringify(data));
  }

  static loadProgress() {
    const key = 'orieye_progress';
    return JSON.parse(localStorage.getItem(key) || '{}');
  }

  static getProgressForPuzzle(puzzleId) {
    const progress = Game.loadProgress();
    return progress[puzzleId] || null;
  }
}
