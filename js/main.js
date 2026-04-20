// main.js - エントリポイント・画面遷移

import { Game } from './game.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { PUZZLES, getPuzzlesByDifficulty, Difficulty } from './puzzle.js';

class App {
  constructor() {
    this.game = new Game();
    this.renderer = null;
    this.ui = null;
    this._bind();
    this.showScreen('title');
  }

  _bind() {
    document.getElementById('btn-start').addEventListener('click', () => this.showScreen('level-select'));

    document.querySelectorAll('.tab-btn').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        this._renderList(b.dataset.difficulty);
      });
    });

    document.getElementById('btn-back-to-title').addEventListener('click', () => this.showScreen('title'));
    document.getElementById('btn-back-to-levels').addEventListener('click', () => this.showScreen('level-select'));
    document.getElementById('btn-retry')?.addEventListener('click', () => {
      if (this.game.currentPuzzle) this._startPuzzle(this.game.currentPuzzle);
    });
    document.getElementById('btn-result-back')?.addEventListener('click', () => this.showScreen('level-select'));
  }

  showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + id).classList.add('active');
    if (id === 'level-select') {
      const tab = document.querySelector('.tab-btn.active') || document.querySelector('.tab-btn');
      if (tab) {
        tab.classList.add('active');
        this._renderList(tab.dataset.difficulty || Difficulty.EASY);
      }
    }
  }

  _renderList(difficulty) {
    const container = document.getElementById('puzzle-list');
    container.innerHTML = '';
    const progress = Game.loadProgress();
    for (const p of getPuzzlesByDifficulty(difficulty)) {
      const prog = progress[p.id];
      const card = document.createElement('div');
      card.className = 'puzzle-card' + (prog?.cleared ? ' cleared' : '');
      card.innerHTML = `
        <div class="puzzle-card-name">${p.name}</div>
        <div class="puzzle-card-info">
          ${prog ? this._stars(prog.stars) : '<span class="unsolved">未クリア</span>'}
        </div>
        ${prog ? `<div class="puzzle-card-best">ベスト: ${prog.folds}回</div>` : ''}
      `;
      card.addEventListener('click', () => this._startPuzzle(p));
      container.appendChild(card);
    }
  }

  _stars(n) {
    let h = '';
    for (let i = 0; i < 5; i++) {
      h += i < n ? '<span class="star filled">★</span>' : '<span class="star">☆</span>';
    }
    return h;
  }

  _startPuzzle(puzzle) {
    this.showScreen('game');
    const canvas = document.getElementById('game-canvas');
    if (!this.renderer) this.renderer = new Renderer(canvas);
    else this.renderer.resize();
    this.game.loadPuzzle(puzzle);
    this.game.onClearCallback = (r) => this._onClear(r);
    this.game.onFoldCallback = () => {
      if (this.ui) this.ui.redraw();
    };
    if (!this.ui) this.ui = new UI(this.game, this.renderer);
    else {
      this.ui.game = this.game;
      this.ui.renderer = this.renderer;
      this.ui.clearSelection();
      this.ui.setMode('line-to-line');
    }
    document.getElementById('puzzle-name').textContent = puzzle.name;
    this.ui.redraw();
  }

  _onClear(result) {
    Game.saveProgress(result.puzzleId, result);
    setTimeout(() => {
      document.getElementById('result-puzzle-name').textContent = result.puzzleName;
      document.getElementById('result-folds').textContent = result.folds;
      document.getElementById('result-min-folds').textContent = result.minFolds >= 0 ? result.minFolds : '?';
      document.getElementById('result-stars').innerHTML = this._stars(result.stars);
      this.showScreen('result');
    }, 400);
  }
}

window.addEventListener('DOMContentLoaded', () => new App());
