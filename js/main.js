// main.js - エントリポイント・画面遷移
// 2Dキャンバスは透明なヒットテスト層として常時重ね、視覚表示は3Dのみ

import { Game } from './game.js';
import { Renderer } from './renderer.js?v=3';
import { UI } from './ui.js?v=2';
import { Renderer3D } from './renderer3d.js?v=3';
import { getPuzzlesByDifficulty, Difficulty } from './puzzle.js';
import { clipLineToSquare } from './geometry.js';

class App {
  constructor() {
    this.game = new Game();
    this.renderer = null;
    this.ui = null;
    this.renderer3d = null;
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

  _render3D() {
    if (!this.renderer3d || !this.game.currentPuzzle) return;
    const matched = this.game.targetLines.map(t => this.game.paper.matchesTarget(t));
    this.renderer3d.render(this.game.paper, this.game.targetSegments, matched);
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
      this._render3D();
    };
    if (!this.ui) this.ui = new UI(this.game, this.renderer);
    else {
      this.ui.game = this.game;
      this.ui.renderer = this.renderer;
      this.ui.clearSelection();
      this.ui.setMode('line-to-line');
    }

    // 3D アニメーションのフック: performFold 前にアニメを再生
    this.ui.onBeforeFold = async (line, paper, foldSide) => {
      if (!this.renderer3d) return;
      const seg = clipLineToSquare(line);
      if (!seg) return;
      const matched = this.game.targetLines.map(t => paper.matchesTarget(t));
      await this.renderer3d.animateFold(seg, line, paper, this.game.targetSegments, matched,
        { foldSide, stayFolded: true, duration: 500 });
    };
    this.ui.onFoldAlongChange = () => this._render3D();

    document.getElementById('puzzle-name').textContent = puzzle.name;
    this.ui.redraw();
    requestAnimationFrame(() => {
      const container3d = document.getElementById('canvas-3d');
      if (!this.renderer3d) this.renderer3d = new Renderer3D(container3d);
      else this.renderer3d.resize();
      this._render3D();
    });
  }

  _onClear(result) {
    Game.saveProgress(result.puzzleId, result);
    setTimeout(() => {
      document.getElementById('result-puzzle-name').textContent = result.puzzleName;
      document.getElementById('result-folds').textContent = result.folds;
      document.getElementById('result-min-folds').textContent = result.minFolds >= 0 ? result.minFolds : '?';
      document.getElementById('result-stars').innerHTML = this._stars(result.stars);
      this.showScreen('result');
    }, 600);
  }
}

function boot() { window.__app = new App(); }
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
