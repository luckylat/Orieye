// ui.js - UI操作・イベント管理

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
    this.bisectorChoices = null; // when line-to-line gives 2 bisectors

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
      this.clearSelection();
      this.redraw();
    });

    // Canvas events
    const canvas = this.renderer.canvas;
    canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
    canvas.addEventListener('click', (e) => this._onClick(e));
    canvas.addEventListener('mouseleave', () => {
      this.renderer.setHover(null, null);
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
    this.bisectorChoices = null;
    this.renderer.setHighlights([], []);
    this.updateStatus();
  }

  _getCanvasPos(e) {
    const rect = this.renderer.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _onMouseMove(e) {
    if (this.game.isCleared || this.game.isAnimating) return;
    const pos = this._getCanvasPos(e);
    const paper = this.game.paper;

    if (this.currentMode === FoldMode.LINE_TO_LINE) {
      const hit = this.renderer.findClosestLine(paper, pos.x, pos.y);
      this.renderer.setHover(hit ? hit.line : null, null);
    } else {
      const hit = this.renderer.findClosestPoint(paper, pos.x, pos.y);
      this.renderer.setHover(null, hit);
    }
    this.redraw();
  }

  _onClick(e) {
    if (this.game.isCleared || this.game.isAnimating) return;
    const pos = this._getCanvasPos(e);
    const paper = this.game.paper;

    if (this.bisectorChoices) {
      this._handleBisectorChoice(pos);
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
      this._executeFoldLineToLine(this.selection[0], this.selection[1]);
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

  _executeFoldLineToLine(line1, line2) {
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
        // Only one valid bisector
        this.game.paper.addCrease(result[0]);
        this.game.onFold();
        this.clearSelection();
        this.redraw();
        return;
      }
      // Two bisectors - let user choose
      this.bisectorChoices = result;
      this.setStatusMessage('2つの二等分線があります。選択してください。');
      this.redraw();
      return;
    }

    // Single result (midline of parallel lines)
    this.game.onFold();
    this.clearSelection();
    this.redraw();
  }

  _handleBisectorChoice(pos) {
    const paper = this.game.paper;
    // Temporarily show both bisectors and let user click the one they want
    // Find which bisector is closer to the click
    let minDist = Infinity;
    let chosen = null;
    for (const bisLine of this.bisectorChoices) {
      const seg = paper.creases.find((_, i) => paper.creaseLines[i]?.equals(bisLine));
      if (seg) continue; // already added somehow
      // Compute distance to bisector line
      const { clipLineToSquare } = { clipLineToSquare: null };
      // Use inline distance calculation
      const { a, b, c } = bisLine;
      const pp = this.renderer.toPaper(pos.x, pos.y);
      const dist = Math.abs(a * pp.x + b * pp.y + c);
      if (dist < minDist) {
        minDist = dist;
        chosen = bisLine;
      }
    }

    if (chosen) {
      this.game.paper.addCrease(chosen);
      this.game.onFold();
    }
    this.bisectorChoices = null;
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

    if (this.bisectorChoices) return;

    const modeNames = {
      [FoldMode.LINE_TO_LINE]: '辺合わせ',
      [FoldMode.THROUGH_POINTS]: '2点通し',
      [FoldMode.POINT_TO_POINT]: '点合わせ'
    };

    const modeName = modeNames[this.currentMode];
    const isLineMode = this.currentMode === FoldMode.LINE_TO_LINE;
    const target = isLineMode ? '線' : '点';

    if (this.selection.length === 0) {
      this.setStatusMessage(`${modeName}モード: 1つ目の${target}を選択`);
    } else {
      this.setStatusMessage(`${modeName}モード: 2つ目の${target}を選択`);
    }
  }

  setStatusMessage(msg) {
    this.statusEl.textContent = msg;
  }

  redraw() {
    this.renderer.render(this.game.paper, this.game.targetSegment);
    this.updateStatus();

    // Draw bisector choices as preview
    if (this.bisectorChoices) {
      const { clipLineToSquare } = window.__geometry || {};
      // We'll draw them inline
      for (const bisLine of this.bisectorChoices) {
        this._drawBisectorPreview(bisLine);
      }
    }
  }

  _drawBisectorPreview(line) {
    // Draw a preview of a potential bisector
    const { a, b, c } = line;
    // Clip to square manually
    const points = [];
    if (Math.abs(b) > 1e-9) {
      const y0 = -c / b;
      if (y0 >= -1e-9 && y0 <= 1 + 1e-9) points.push({ x: 0, y: Math.max(0, Math.min(1, y0)) });
      const y1 = -(a + c) / b;
      if (y1 >= -1e-9 && y1 <= 1 + 1e-9) points.push({ x: 1, y: Math.max(0, Math.min(1, y1)) });
    }
    if (Math.abs(a) > 1e-9) {
      const x0 = -c / a;
      if (x0 >= -1e-9 && x0 <= 1 + 1e-9) points.push({ x: Math.max(0, Math.min(1, x0)), y: 0 });
      const x1 = -(b + c) / a;
      if (x1 >= -1e-9 && x1 <= 1 + 1e-9) points.push({ x: Math.max(0, Math.min(1, x1)), y: 1 });
    }

    // Deduplicate
    const unique = [];
    for (const p of points) {
      if (!unique.some(q => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9)) {
        unique.push(p);
      }
    }

    if (unique.length >= 2) {
      const ctx = this.renderer.ctx;
      const pa = this.renderer.toCanvas(unique[0].x, unique[0].y);
      const pb = this.renderer.toCanvas(unique[1].x, unique[1].y);
      ctx.strokeStyle = '#9b59b6';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
