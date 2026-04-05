// main.js - エントリポイント・画面遷移管理

import { Game } from './game.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { Solver } from './solver.js';
import { PUZZLES, getPuzzlesByDifficulty, getPuzzleById, Difficulty } from './puzzle.js';
import { Tutorial } from './tutorial.js';

class App {
  constructor() {
    this.game = new Game();
    this.solver = new Solver();
    this.renderer = null;
    this.ui = null;
    this.currentScreen = null;
    this.tutorial = new Tutorial();

    this._bindGlobalEvents();
    this.showScreen('title');
  }

  _bindGlobalEvents() {
    // Title screen
    document.getElementById('btn-start').addEventListener('click', () => {
      this.showScreen('level-select');
    });

    // Level select - difficulty tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._renderPuzzleList(btn.dataset.difficulty);
      });
    });

    // Back buttons
    document.getElementById('btn-back-to-title').addEventListener('click', () => {
      this.showScreen('title');
    });
    document.getElementById('btn-back-to-levels').addEventListener('click', () => {
      this.showScreen('level-select');
    });

    // Result screen buttons
    document.getElementById('btn-retry').addEventListener('click', () => {
      if (this.game.currentPuzzle) {
        this._startPuzzle(this.game.currentPuzzle);
      }
    });
    document.getElementById('btn-next-puzzle').addEventListener('click', () => {
      this._goToNextPuzzle();
    });
    document.getElementById('btn-result-back').addEventListener('click', () => {
      this.showScreen('level-select');
    });
  }

  showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(`screen-${screenId}`).classList.add('active');
    this.currentScreen = screenId;

    if (screenId === 'level-select') {
      const activeTab = document.querySelector('.tab-btn.active');
      this._renderPuzzleList(activeTab ? activeTab.dataset.difficulty : Difficulty.EASY);
    }
  }

  _renderPuzzleList(difficulty) {
    const container = document.getElementById('puzzle-list');
    const puzzles = getPuzzlesByDifficulty(difficulty);
    const progress = Game.loadProgress();

    container.innerHTML = '';
    for (const puzzle of puzzles) {
      const prog = progress[puzzle.id];
      const card = document.createElement('div');
      card.className = 'puzzle-card' + (prog?.cleared ? ' cleared' : '');
      card.innerHTML = `
        <div class="puzzle-card-name">${puzzle.name}</div>
        <div class="puzzle-card-info">
          ${prog ? this._renderStars(prog.stars) : '<span class="puzzle-card-unsolved">未クリア</span>'}
        </div>
        ${prog ? `<div class="puzzle-card-best">ベスト: ${prog.folds}回</div>` : ''}
      `;
      card.addEventListener('click', () => this._startPuzzle(puzzle));
      container.appendChild(card);
    }
  }

  _renderStars(count) {
    let html = '';
    for (let i = 0; i < 5; i++) {
      html += i < count ? '<span class="star filled">&#9733;</span>' : '<span class="star">&#9734;</span>';
    }
    return html;
  }

  _startPuzzle(puzzle) {
    this.showScreen('game');

    // Initialize renderer if not already
    const canvas = document.getElementById('game-canvas');
    if (!this.renderer) {
      this.renderer = new Renderer(canvas);
    } else {
      this.renderer.resize();
    }

    // Load puzzle
    this.game.loadPuzzle(puzzle);

    // Set up callbacks
    this.game.onClearCallback = (result) => this._onClear(result);
    this.game.onFoldCallback = () => {
      if (this.ui) this.ui.redraw();
    };

    // Initialize UI
    if (this.ui) {
      this.ui.game = this.game;
      this.ui.renderer = this.renderer;
      this.ui._clearFoldAlong();
      this.ui.clearSelection();
      this.ui.setMode('line-to-line');
    } else {
      this.ui = new UI(this.game, this.renderer);
    }

    this.ui.redraw();

    // Show puzzle name
    document.getElementById('puzzle-name').textContent = puzzle.name;
  }

  async _onClear(result) {
    // Save progress
    Game.saveProgress(result.puzzleId, result);

    let minFolds = result.minFolds;
    try {
      const puzzle = getPuzzleById(result.puzzleId);
      if (puzzle) {
        const solverResult = await this.solver.solve(puzzle);
        if (solverResult?.found) {
          minFolds = solverResult.minFolds;
        }
      }
    } catch (e) {
      console.error('Solver error:', e);
    }

    // Recompute stars with solver result
    const diff = result.folds - minFolds;
    let stars;
    if (diff <= 0) stars = 5;
    else if (diff === 1) stars = 4;
    else if (diff === 2) stars = 3;
    else if (diff === 3) stars = 2;
    else stars = 1;

    // Show result screen after a short delay
    setTimeout(() => {
      document.getElementById('result-puzzle-name').textContent = result.puzzleName;
      document.getElementById('result-folds').textContent = result.folds;
      document.getElementById('result-min-folds').textContent = minFolds >= 0 ? minFolds : '?';
      document.getElementById('result-stars').innerHTML = this._renderStars(stars);

      // Check if there's a next puzzle
      const allPuzzles = PUZZLES;
      const idx = allPuzzles.findIndex(p => p.id === result.puzzleId);
      const hasNext = idx >= 0 && idx < allPuzzles.length - 1;
      document.getElementById('btn-next-puzzle').style.display = hasNext ? '' : 'none';

      this.showScreen('result');
    }, 600);
  }

  _goToNextPuzzle() {
    const allPuzzles = PUZZLES;
    const idx = allPuzzles.findIndex(p => p.id === this.game.currentPuzzle?.id);
    if (idx >= 0 && idx < allPuzzles.length - 1) {
      this._startPuzzle(allPuzzles[idx + 1]);
    }
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
