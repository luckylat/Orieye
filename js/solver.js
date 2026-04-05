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
    const key = `${puzzle.target.p1.x},${puzzle.target.p1.y}-${puzzle.target.p2.x},${puzzle.target.p2.y}`;

    // Check cache
    if (this.cache.has(key)) {
      return Promise.resolve(this.cache.get(key));
    }

    // If puzzle has pre-computed minFolds, use it
    if (puzzle.minFolds !== undefined && puzzle.minFolds >= 0) {
      const result = { minFolds: puzzle.minFolds, found: true };
      this.cache.set(key, result);
      return Promise.resolve(result);
    }

    this._ensureWorker();

    return new Promise((resolve) => {
      this.worker.onmessage = (e) => {
        const { type, result, depth, queueSize } = e.data;
        if (type === 'result') {
          this.cache.set(key, result);
          resolve(result);
        }
      };

      this.worker.postMessage({
        type: 'solve',
        data: {
          p1: puzzle.target.p1,
          p2: puzzle.target.p2,
          maxDepth: 7
        }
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
