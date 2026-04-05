// ui.js - UI操作・イベント管理

import { Line, clipLineToSquare } from './geometry.js';

export const FoldMode = {
  LINE_TO_LINE: 'line-to-line',
  THROUGH_POINTS: 'through-points',
  POINT_TO_POINT: 'point-to-point'
};

export class UI {
  constructor(game, renderer) {
    this.game = game;
    this.renderer = renderer;
    this.currentMode = FoldMode.LINE_TO_LINE;
    this.selection = []; // selected lines or points

    this._bindElements();
    this._bindEvents();
    this.updateStatus();
  }

  _bindElements() {
    this.modeButtons = {
      [FoldMode.LINE_TO_LINE]: document.getElementById('btn-line-to-line'),
      [FoldMode.THROUGH_POINTS]: document.getElementById('btn-through-points'),
      [FoldMode.POINT_TO_POINT]: document.getElementById('btn-point-to-point')
    };
    this.btnUndo = document.getElementById('btn-undo');
    this.btnReset = document.getElementById('btn-reset');
    this.btnFoldAlong = document.getElementById('btn-fold-along');
    this.statusEl = document.getElementById('status-message');
    this.foldCountEl = document.getElementById('fold-count');
  }

  _bindEvents() {
    // Mode buttons
    for (const [mode, btn] of Object.entries(this.modeButtons)) {
      btn.addEventListener('click', () => this.setMode(mode));
    }

    // Undo / Reset
    this.btnUndo.addEventListener('click', () => {
      this.game.undo();
      this.clearSelection();
      this.redraw();
    });

    this.btnReset.addEventListener('click', () => {
      this.game.resetPaper();
      this._clearFoldAlong();
      this.clearSelection();
      this.redraw();
    });

    // Fold-along toggle
    this.btnFoldAlong.addEventListener('click', () => this._toggleFoldAlong());

    // Canvas events
    const canvas = this.renderer.canvas;
    canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
    canvas.addEventListener('click', (e) => this._onClick(e));
    canvas.addEventListener('mouseleave', () => {
      this.renderer.setHover(null, null);
      this.renderer.guideLine = null;
      this.redraw();
    });

    // Resize
    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.redraw();
    });
  }

  setMode(mode) {
    this.currentMode = mode;
    this.clearSelection();
    for (const [m, btn] of Object.entries(this.modeButtons)) {
      btn.classList.toggle('active', m === mode);
    }
    this.updateStatus();
    this.redraw();
  }

  clearSelection() {
    this.selection = [];
    this.renderer.setHighlights([], []);
    this.updateStatus();
  }

  _clearFoldAlong() {
    this.game.paper.clearActiveFold();
    this.btnFoldAlong.classList.remove('active');
    this.renderer.activeFoldLine = null;
    this._foldAlongSelecting = false;
  }

  _toggleFoldAlong() {
    if (this._foldAlongSelecting) {
      // Cancel fold-along selection
      this._foldAlongSelecting = false;
      this.clearSelection();
      this.redraw();
    } else if (this.game.paper.activeFold) {
      // Deactivate fold-along
      this.game.paper.clearActiveFold();
      this.btnFoldAlong.classList.remove('active');
      this.renderer.activeFoldLine = null;
      this.clearSelection();
      this.redraw();
    } else {
      // Enter fold-along selection mode
      this._foldAlongSelecting = true;
      this.clearSelection();
      this.setStatusMessage('折り重ね: 折る軸の線を選択');
      this.redraw();
    }
  }

  _selectFoldAlongLine(pos) {
    const hit = this.renderer.findClosestLine(this.game.paper, pos.x, pos.y);
    if (!hit) return;
    this.game.paper.setActiveFold(hit.line);
    this.btnFoldAlong.classList.add('active');
    this.renderer.activeFoldLine = hit.line;
    this._foldAlongSelecting = false;
    this.clearSelection();
    this.redraw();
  }

  _getCanvasPos(e) {
    const rect = this.renderer.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _onMouseMove(e) {
    if (this.game.isCleared || this.game.isAnimating) return;
    const pos = this._getCanvasPos(e);
    const paper = this.game.paper;
    let guideLine = null;

    if (this.currentMode === FoldMode.LINE_TO_LINE) {
      const hit = this.renderer.findClosestLine(paper, pos.x, pos.y);
      this.renderer.setHover(hit ? hit.line : null, null);

      // Guide line: preview the crease that would be created
      if (this.selection.length === 1 && hit && !this.selection[0].equals(hit.line)) {
        guideLine = this._computeGuide_LineToLine(this.selection[0], hit.line, pos);
      }
    } else {
      const hit = this.renderer.findClosestPoint(paper, pos.x, pos.y);
      this.renderer.setHover(null, hit);

      // Guide line: preview the crease for point modes
      if (this.selection.length === 1 && hit && !this.selection[0].equals(hit)) {
        if (this.currentMode === FoldMode.THROUGH_POINTS) {
          guideLine = Line.fromTwoPoints(this.selection[0], hit);
        } else {
          guideLine = Line.perpendicularBisector(this.selection[0], hit);
        }
      }
    }

    this.renderer.guideLine = guideLine;
    this.redraw();
  }

  // Compute which bisector would be chosen based on cursor position
  _computeGuide_LineToLine(line1, line2, canvasPos) {
    if (line1.isParallelTo(line2)) {
      return Line.midline(line1, line2);
    }
    const bisectors = Line.angleBisectors(line1, line2);
    const valid = bisectors.filter(b => clipLineToSquare(b));
    if (valid.length === 0) return null;
    if (valid.length === 1) return valid[0];

    // Pick the one closer to cursor position
    const pp = this.renderer.toPaper(canvasPos.x, canvasPos.y);
    let minDist = Infinity;
    let chosen = null;
    for (const bis of valid) {
      const dist = Math.abs(bis.a * pp.x + bis.b * pp.y + bis.c);
      if (dist < minDist) {
        minDist = dist;
        chosen = bis;
      }
    }
    return chosen;
  }

  _onClick(e) {
    if (this.game.isCleared || this.game.isAnimating) return;
    const pos = this._getCanvasPos(e);
    const paper = this.game.paper;

    // Fold-along selection mode
    if (this._foldAlongSelecting) {
      this._selectFoldAlongLine(pos);
      return;
    }

    if (this.currentMode === FoldMode.LINE_TO_LINE) {
      this._handleLineSelect(pos, paper);
    } else {
      this._handlePointSelect(pos, paper);
    }
  }

  _handleLineSelect(pos, paper) {
    const hit = this.renderer.findClosestLine(paper, pos.x, pos.y);
    if (!hit) return;

    // Don't select the same line twice
    if (this.selection.length === 1 && this.selection[0].equals(hit.line)) return;

    this.selection.push(hit.line);
    this.renderer.setHighlights(this.selection, []);
    this.updateStatus();
    this.redraw();

    if (this.selection.length === 2) {
      this._executeFoldLineToLine(this.selection[0], this.selection[1], pos);
    }
  }

  _handlePointSelect(pos, paper) {
    const hit = this.renderer.findClosestPoint(paper, pos.x, pos.y);
    if (!hit) return;

    // Don't select the same point twice
    if (this.selection.length === 1 && this.selection[0].equals(hit)) return;

    this.selection.push(hit);
    this.renderer.setHighlights([], this.selection);
    this.updateStatus();
    this.redraw();

    if (this.selection.length === 2) {
      if (this.currentMode === FoldMode.THROUGH_POINTS) {
        this.game.foldThroughPoints(this.selection[0], this.selection[1]);
      } else {
        this.game.foldPointToPoint(this.selection[0], this.selection[1]);
      }
      this.clearSelection();
      this.redraw();
    }
  }

  _executeFoldLineToLine(line1, line2, clickPos) {
    const result = this.game.paper.foldLineToLine(line1, line2);

    if (result === null) {
      this.setStatusMessage('同じ線です。別の線を選んでください。');
      this.clearSelection();
      return;
    }

    if (Array.isArray(result)) {
      if (result.length === 0) {
        this.setStatusMessage('新しい折り目は作れません。');
        this.clearSelection();
        return;
      }
      if (result.length === 1) {
        this.game.paper.addCrease(result[0]);
        this.game.onFold();
        this.clearSelection();
        this.redraw();
        return;
      }
      // Two bisectors - auto-select the one closer to the click position
      const pp = this.renderer.toPaper(clickPos.x, clickPos.y);
      let minDist = Infinity;
      let chosen = null;
      for (const bis of result) {
        const dist = Math.abs(bis.a * pp.x + bis.b * pp.y + bis.c);
        if (dist < minDist) {
          minDist = dist;
          chosen = bis;
        }
      }
      if (chosen) {
        this.game.paper.addCrease(chosen);
        this.game.onFold();
      }
      this.clearSelection();
      this.redraw();
      return;
    }

    // Single result (midline of parallel lines)
    this.game.onFold();
    this.clearSelection();
    this.redraw();
  }

  updateStatus() {
    const foldCount = this.game.paper.getFoldCount();
    this.foldCountEl.textContent = foldCount;

    if (this.game.isCleared) {
      this.setStatusMessage('クリア！');
      return;
    }

    const modeNames = {
      [FoldMode.LINE_TO_LINE]: '辺合わせ',
      [FoldMode.THROUGH_POINTS]: '2点通し',
      [FoldMode.POINT_TO_POINT]: '点合わせ'
    };

    const modeName = modeNames[this.currentMode];
    const isLineMode = this.currentMode === FoldMode.LINE_TO_LINE;
    const target = isLineMode ? '線' : '点';

    const foldPrefix = this.game.paper.activeFold ? '[折り重ね中] ' : '';
    const matched = this.game.targetLines.length > 1
      ? ` (${this.game.getMatchedCount()}/${this.game.targetLines.length})`
      : '';

    if (this._foldAlongSelecting) {
      this.setStatusMessage('折り重ね: 折る軸の線を選択');
    } else if (this.selection.length === 0) {
      this.setStatusMessage(`${foldPrefix}${modeName}モード: 1つ目の${target}を選択${matched}`);
    } else {
      this.setStatusMessage(`${foldPrefix}${modeName}モード: 2つ目の${target}を選択${matched}`);
    }
  }

  setStatusMessage(msg) {
    this.statusEl.textContent = msg;
  }

  redraw() {
    const matched = this.game.targetLines.map(tl => this.game.paper.matchesTarget(tl));
    this.renderer.render(this.game.paper, this.game.targetSegments, matched);
    this.updateStatus();
  }
}
