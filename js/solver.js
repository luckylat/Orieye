// solver.js - Web Worker管理 + ソルバーインターフェース

export class Solver {
  constructor() {
    this.worker = null;
    this.cache = new Map();
    this.pending = null;
  }

  _ensureWorker() {
    if (!this.worker) {
      this.worker = new Worker('./js/solver-worker.js');
    }
  }

  solve(puzzle) {
    // If puzzle has pre-computed minFolds, use it directly
    if (puzzle.minFolds !== undefined && puzzle.minFolds >= 0) {
      return Promise.resolve({ minFolds: puzzle.minFolds, found: true });
    }

    // For multi-target puzzles without pre-computed minFolds, skip solver
    const targets = puzzle.targets || (puzzle.target ? [puzzle.target] : []);
    if (targets.length !== 1) {
      return Promise.resolve({ minFolds: -1, found: false });
    }

    const t = targets[0];
    const key = `${t.p1.x},${t.p1.y}-${t.p2.x},${t.p2.y}`;

    if (this.cache.has(key)) {
      return Promise.resolve(this.cache.get(key));
    }

    this._ensureWorker();

    return new Promise((resolve) => {
      this.worker.onmessage = (e) => {
        const { type, result } = e.data;
        if (type === 'result') {
          this.cache.set(key, result);
          resolve(result);
        }
      };

      this.worker.postMessage({
        type: 'solve',
        data: { p1: t.p1, p2: t.p2, maxDepth: 7 }
      });
    });
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
