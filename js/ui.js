// ui.js - ヒットテスト・モード管理・折り実行

import { Point, Segment, clipLineToSquare } from './geometry.js';

const HIT_POINT_PX = 14;
const HIT_LINE_PX = 8;

export class UI {
  constructor(game, renderer) {
    this.game = game;
    this.renderer = renderer;
    this.mode = 'line-to-line'; // 'line-to-line' | 'through-points' | 'point-to-point'
    this.selectedLines = [];
    this.selectedPoints = [];
    this.pendingBisectors = null; // 二等分線選択待ち
    this.onBeforeFold = null;     // アニメーション用
    this.onRedraw = null;
    this.onFoldAlongChange = null;

    this._bindCanvas();
    this._bindButtons();
  }

  _bindCanvas() {
    const c = this.renderer.canvas;
    c.addEventListener('click', (e) => this._onClick(e));
    c.addEventListener('mousemove', (e) => this._onMove(e));
    c.addEventListener('mouseleave', () => {
      this.renderer.hoveredLine = null;
      this.renderer.hoveredPoint = null;
      this.renderer.guideLine = null;
      this.redraw();
    });
  }

  _bindButtons() {
    const by = (id) => document.getElementById(id);
    by('btn-line-to-line')?.addEventListener('click', () => this.setMode('line-to-line'));
    by('btn-through-points')?.addEventListener('click', () => this.setMode('through-points'));
    by('btn-point-to-point')?.addEventListener('click', () => this.setMode('point-to-point'));

    by('btn-unfold')?.addEventListener('click', () => {
      if (this.game.isAnimating) return;
      if (!this.game.paper.unfold()) return;
      this.renderer.activeFoldLine = this.game.paper.activeFold;
      if (this.onFoldAlongChange) this.onFoldAlongChange();
      this.redraw();
    });
    by('btn-undo')?.addEventListener('click', () => {
      if (this.game.isAnimating) return;
      this.game.paper.undo();
      this.renderer.activeFoldLine = this.game.paper.activeFold;
      if (this.onFoldAlongChange) this.onFoldAlongChange();
      this.clearSelection();
      this.redraw();
    });
    by('btn-reset')?.addEventListener('click', () => {
      if (this.game.isAnimating) return;
      this.game.resetPaper();
      this.renderer.activeFoldLine = null;
      if (this.onFoldAlongChange) this.onFoldAlongChange();
      this.clearSelection();
      this.redraw();
    });
  }

  setMode(mode) {
    this.mode = mode;
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    const id = mode === 'line-to-line' ? 'btn-line-to-line'
      : mode === 'through-points' ? 'btn-through-points' : 'btn-point-to-point';
    document.getElementById(id)?.classList.add('active');
    this.clearSelection();
    this._updateStatus();
  }

  clearSelection() {
    this.selectedLines = [];
    this.selectedPoints = [];
    this.pendingBisectors = null;
    this.renderer.highlightedLines = new Set();
    this.renderer.highlightedPoints = new Set();
  }

  _updateStatus() {
    const msg = document.getElementById('status-message');
    if (!msg) return;
    const fc = this.game.paper.foldStack.length;
    const prefix = fc > 0 ? `[折り畳み${fc}段] ` : '';
    let m;
    if (this.mode === 'line-to-line') {
      m = this.selectedLines.length === 0
        ? '辺合わせ: 1つ目の線を選択'
        : '辺合わせ: 2つ目の線を選択';
    } else if (this.mode === 'through-points') {
      m = this.selectedPoints.length === 0
        ? '2点通し: 1つ目の点を選択'
        : '2点通し: 2つ目の点を選択';
    } else {
      m = this.selectedPoints.length === 0
        ? '点合わせ: 1つ目の点を選択'
        : '点合わせ: 2つ目の点を選択';
    }
    msg.textContent = prefix + m;

    const unfoldBtn = document.getElementById('btn-unfold');
    if (unfoldBtn) unfoldBtn.disabled = fc === 0;
    const fcSpan = document.getElementById('fold-count');
    if (fcSpan) fcSpan.textContent = this.game.paper.getFoldCount();
  }

  // マウス位置（pixel）で最も近い点と線を探す
  // 表示位置(displayables)で距離判定し、原紙の Point/Line を返す。
  // 折り紙が単位正方形外にはみ出した位置からも当たる。
  _hitTest(px, py) {
    const paper = this.game.paper;
    const disp = paper.getDisplayables();
    // レイヤーが上のもの優先 → 後から見たものを優先するため逆順走査し、
    // 距離が同等の場合は最後に見た（=上層の）ものを採用
    let bestPoint = null, bestPointD = HIT_POINT_PX;
    for (let i = disp.points.length - 1; i >= 0; i--) {
      const { orig, disp: dp } = disp.points[i];
      const a = this.renderer._px(dp);
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < bestPointD) { bestPointD = d; bestPoint = orig; }
    }
    let bestLine = null, bestLineD = HIT_LINE_PX;
    let bestDispSeg = null;
    for (let i = disp.segments.length - 1; i >= 0; i--) {
      const { line, disp: ds } = disp.segments[i];
      const segUnit = new Segment(new Point(ds.p1.x, ds.p1.y), new Point(ds.p2.x, ds.p2.y));
      const d = this.renderer.distanceToSegment(segUnit, px, py);
      if (d < bestLineD) { bestLineD = d; bestLine = line; bestDispSeg = segUnit; }
    }
    if (bestLine) bestLine._seg = bestDispSeg;
    return { point: bestPoint, line: bestLine };
  }

  _pxFromEvent(e) {
    const r = this.renderer.canvas.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  }

  _onMove(e) {
    if (this.game.isAnimating) return;
    const { px, py } = this._pxFromEvent(e);
    const hit = this._hitTest(px, py);
    this.renderer.hoveredLine = null;
    this.renderer.hoveredPoint = null;
    this.renderer.guideLine = null;

    if (this.mode === 'line-to-line') {
      if (hit.line) {
        this.renderer.hoveredLine = hit.line;
        // 2本目候補なら折り軸を guide 表示
        if (this.selectedLines.length === 1 && !this.selectedLines[0].equals(hit.line)) {
          const candidates = this.game.paper.foldLineToLine(this.selectedLines[0], hit.line);
          if (candidates && candidates.length > 0) {
            const c = candidates[0];
            c._seg = clipLineToSquare(c);
            this.renderer.guideLine = c;
          }
        }
      }
    } else {
      if (hit.point) {
        this.renderer.hoveredPoint = hit.point;
        if (this.selectedPoints.length === 1 && !this.selectedPoints[0].equals(hit.point)) {
          let line = null;
          if (this.mode === 'through-points') {
            line = this.game.paper.foldThroughPoints(this.selectedPoints[0], hit.point);
          } else {
            line = this.game.paper.foldPointToPoint(this.selectedPoints[0], hit.point);
          }
          if (line) {
            line._seg = clipLineToSquare(line);
            if (line._seg) this.renderer.guideLine = line;
          }
        }
      }
    }
    if (this.onRedraw) this.onRedraw();
    this.redraw();
  }

  async _onClick(e) {
    if (this.game.isAnimating) return;
    const { px, py } = this._pxFromEvent(e);

    // 二等分線候補から選ぶ状態
    if (this.pendingBisectors) {
      // クリック位置に最も近い候補を採用
      let best = null, bestD = Infinity, bestIdx = -1;
      const cands = this.pendingBisectors.candidates;
      for (let i = 0; i < cands.length; i++) {
        const seg = clipLineToSquare(cands[i]);
        if (!seg) continue;
        const d = this.renderer.distanceToSegment(seg, px, py);
        if (d < bestD) { bestD = d; best = cands[i]; bestIdx = i; }
      }
      const { firstSel, secondSel } = this.pendingBisectors;
      this.pendingBisectors = null;
      if (best) {
        const gesture = { type: 'll', l1: { a: firstSel.a, b: firstSel.b, c: firstSel.c },
                          l2: { a: secondSel.a, b: secondSel.b, c: secondSel.c }, idx: bestIdx };
        await this._doFold(best, firstSel, gesture);
      }
      return;
    }

    const hit = this._hitTest(px, py);

    if (this.mode === 'line-to-line') {
      if (!hit.line) return;
      if (this.selectedLines.length === 0) {
        this.selectedLines.push(hit.line);
        this.renderer.highlightedLines = new Set([hit.line]);
      } else {
        const first = this.selectedLines[0];
        if (first.equals(hit.line)) return;
        const candidates = this.game.paper.foldLineToLine(first, hit.line);
        this.selectedLines = [];
        this.renderer.highlightedLines = new Set();
        if (!candidates || candidates.length === 0) {
          this._setStatus('折り線を計算できません。');
          return;
        }
        if (candidates.length === 1) {
          const gesture = { type: 'll', l1: { a: first.a, b: first.b, c: first.c },
                            l2: { a: hit.line.a, b: hit.line.b, c: hit.line.c }, idx: 0 };
          await this._doFold(candidates[0], first, gesture);
        } else {
          this.pendingBisectors = { candidates, firstSel: first, secondSel: hit.line };
          this._setStatus('候補が複数あります。作りたい折り軸に近い位置をクリック');
        }
      }
    } else {
      if (!hit.point) return;
      if (this.selectedPoints.length === 0) {
        this.selectedPoints.push(hit.point);
        this.renderer.highlightedPoints = new Set([hit.point]);
      } else {
        const first = this.selectedPoints[0];
        if (first.equals(hit.point)) return;
        let line = null;
        const type = this.mode === 'through-points' ? 'tp' : 'pp';
        if (type === 'tp') {
          line = this.game.paper.foldThroughPoints(first, hit.point);
        } else {
          line = this.game.paper.foldPointToPoint(first, hit.point);
        }
        this.selectedPoints = [];
        this.renderer.highlightedPoints = new Set();
        if (!line) {
          this._setStatus('折り線を計算できません。');
          return;
        }
        const gesture = { type, p1: { x: first.x, y: first.y }, p2: { x: hit.point.x, y: hit.point.y } };
        await this._doFold(line, first, gesture);
      }
    }
    this._updateStatus();
    this.redraw();
  }

  // 最初に選んだ辺/点が折り線のどちら側かで、折る方向 (+1/-1) を決める
  // → 1番目の選択側が折られる(上に重なる) のが直感的な動き
  _computeFoldSide(foldLine, firstSel) {
    if (!firstSel) return 1;
    // Point: 座標の符号で判定
    if (firstSel.x !== undefined && firstSel.y !== undefined) {
      const s = foldLine.a * firstSel.x + foldLine.b * firstSel.y + foldLine.c;
      return s > 0 ? 1 : -1;
    }
    // Line: 対応するセグメント中点の符号で判定
    const paper = this.game.paper;
    const allLines = paper.getAllLines();
    const allSegs = paper.getAllSegments();
    for (let i = 0; i < allLines.length; i++) {
      if (allLines[i].equals(firstSel)) {
        const mid = allSegs[i].midpoint();
        const s = foldLine.a * mid.x + foldLine.b * mid.y + foldLine.c;
        return s > 0 ? 1 : -1;
      }
    }
    return 1;
  }

  async _doFold(line, firstSel, gesture = null) {
    const foldSide = this._computeFoldSide(line, firstSel);
    // 物理的に折れない(現在の紙形状を横切らない)折りは拒否
    if (!this.game.paper.canFold(line)) {
      this.clearSelection();
      this.redraw();
      this._setStatus('その折り線は現在の紙を横切っていません。');
      return;
    }
    if (this.onBeforeFold) {
      this.game.isAnimating = true;
      try { await this.onBeforeFold(line, this.game.paper, foldSide); }
      finally { this.game.isAnimating = false; }
    }
    this.game.paper.performFold(line, foldSide, gesture);
    this.renderer.activeFoldLine = line;
    if (this.onFoldAlongChange) this.onFoldAlongChange();
    this.game.onFold();
    this.clearSelection();
    this._updateStatus();
    this.redraw();
  }

  _setStatus(msg) {
    const s = document.getElementById('status-message');
    if (s) s.textContent = msg;
  }

  redraw() {
    this.renderer.render(this.game.paper, this.game.targetSegments,
      this.game.targetLines.map(t => this.game.paper.matchesTarget(t)));
    this._updateStatus();
  }
}
