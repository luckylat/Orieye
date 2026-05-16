// main.js - エントリポイント・画面遷移
// 2Dキャンバスは透明なヒットテスト層として常時重ね、視覚表示は3Dのみ

import { Game } from './game.js?v=3';
import { Renderer } from './renderer.js?v=5';
import { UI } from './ui.js?v=5';
import { Renderer3D } from './renderer3d.js?v=5';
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

    this._bindDebugPanel();
  }

  _bindDebugPanel() {
    const panel = document.getElementById('debug-panel');
    const toggle = document.getElementById('btn-debug-toggle');
    const exportEl = document.getElementById('debug-export');
    const importEl = document.getElementById('debug-import');
    const copyBtn = document.getElementById('btn-debug-copy');
    const applyBtn = document.getElementById('btn-debug-apply');
    const statusEl = document.getElementById('debug-status');
    if (!panel || !toggle) return;

    const setStatus = (msg, kind = '') => {
      statusEl.textContent = msg;
      statusEl.className = 'debug-status' + (kind ? ' ' + kind : '');
    };

    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) this._refreshDebugExport();
    });
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(exportEl.value);
        setStatus('コピーしました', 'ok');
      } catch (e) {
        exportEl.select();
        setStatus('クリップボード不可: 手動でコピーしてください', 'error');
      }
    });
    applyBtn?.addEventListener('click', () => {
      if (!this.game.currentPuzzle) {
        setStatus('パズルを開いてください', 'error');
        return;
      }
      if (this.game.isAnimating) return;
      const str = (importEl.value || '').trim();
      // 入力前にパズルをロードし直す（target を再取得・進捗を初期化）
      this.game.loadPuzzle(this.game.currentPuzzle);
      const r = this.game.paper.importFoldStack(str);
      if (!r.ok) {
        setStatus(`エラー: ${r.error} (適用 ${r.applied} 件)`, 'error');
      } else {
        setStatus(`適用 ${r.applied} 件`, 'ok');
      }
      if (this.ui) {
        this.ui.renderer.activeFoldLine = this.game.paper.activeFold;
        this.ui.clearSelection();
        this.ui.redraw();
      }
      this._render3D();
      this._refreshDebugExport();
      // import 適用後にクリア判定
      if (this.game.isCleared()) {
        const res = this.game.buildResult();
        if (this.game.onClearCallback) this.game.onClearCallback(res);
      }
    });
  }

  _refreshDebugExport() {
    const exportEl = document.getElementById('debug-export');
    if (!exportEl) return;
    exportEl.value = this.game.paper.exportFoldStack();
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
      this._refreshDebugExport();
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
    this.ui.onFoldAlongChange = () => {
      this._render3D();
      this._refreshDebugExport();
    };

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
