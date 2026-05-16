// ui.js - ヒットテスト・モード管理・折り実行

import { Point, Line, Segment, clipLineToSquare } from './geometry.js';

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
  // 戻り: { point, dispPoint, line, dispSeg }
  //   point/line: 原紙の Point/Line（識別用）
  //   dispPoint/dispSeg: 表示座標（折り計算用）
  _hitTest(px, py) {
    const paper = this.game.paper;
    const disp = paper.getDisplayables();
    let bestPoint = null, bestDispPoint = null, bestPointD = HIT_POINT_PX;
    for (let i = disp.points.length - 1; i >= 0; i--) {
      const { orig, disp: dp } = disp.points[i];
      const a = this.renderer._px(dp);
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < bestPointD) { bestPointD = d; bestPoint = orig; bestDispPoint = dp; }
    }
    let bestLine = null, bestLineD = HIT_LINE_PX, bestDispSeg = null;
    for (let i = disp.segments.length - 1; i >= 0; i--) {
      const { line, disp: ds } = disp.segments[i];
      const segUnit = new Segment(new Point(ds.p1.x, ds.p1.y), new Point(ds.p2.x, ds.p2.y));
      const d = this.renderer.distanceToSegment(segUnit, px, py);
      if (d < bestLineD) { bestLineD = d; bestLine = line; bestDispSeg = segUnit; }
    }
    if (bestLine) bestLine._seg = bestDispSeg;
    return { point: bestPoint, dispPoint: bestDispPoint, line: bestLine, dispSeg: bestDispSeg };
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
        if (this.selectedLines.length === 1) {
          const firstSel = this.selectedLines[0];
          const firstDispLine = Line.fromTwoPoints(firstSel.dispSeg.p1, firstSel.dispSeg.p2);
          const hitDispLine = Line.fromTwoPoints(hit.dispSeg.p1, hit.dispSeg.p2);
          if (!firstDispLine.equals(hitDispLine)) {
            const candidates = this.game.paper.foldLineToLine(firstDispLine, hitDispLine);
            if (candidates && candidates.length > 0) {
              // canFold で絞って有効な最初の候補をガイド表示
              const validCands = candidates.filter(c => this.game.paper.canFold(c));
              if (validCands.length > 0) this.renderer.guideLine = validCands[0];
            }
          }
        }
      }
    } else {
      if (hit.point) {
        this.renderer.hoveredPoint = hit.point;
        if (this.selectedPoints.length === 1) {
          const first = this.selectedPoints[0];
          const samePos = Math.abs(first.disp.x - hit.dispPoint.x) < 1e-9 &&
                          Math.abs(first.disp.y - hit.dispPoint.y) < 1e-9;
          if (!samePos) {
            const dispP1 = new Point(first.disp.x, first.disp.y);
            const dispP2 = new Point(hit.dispPoint.x, hit.dispPoint.y);
            let line = null;
            if (this.mode === 'through-points') {
              line = this.game.paper.foldThroughPoints(dispP1, dispP2);
            } else {
              line = this.game.paper.foldPointToPoint(dispP1, dispP2);
            }
            if (line) this.renderer.guideLine = line;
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
      let best = null, bestD = Infinity, bestIdx = -1;
      const cands = this.pendingBisectors.candidates;
      for (let i = 0; i < cands.length; i++) {
        const seg = clipLineToSquare(cands[i]);
        if (!seg) continue;
        const d = this.renderer.distanceToSegment(seg, px, py);
        if (d < bestD) { bestD = d; best = cands[i]; bestIdx = i; }
      }
      const { firstDispLine, secondDispLine, firstMid } = this.pendingBisectors;
      this.pendingBisectors = null;
      if (best) {
        const gesture = { type: 'll', l1: { a: firstDispLine.a, b: firstDispLine.b, c: firstDispLine.c },
                          l2: { a: secondDispLine.a, b: secondDispLine.b, c: secondDispLine.c }, idx: bestIdx };
        await this._doFold(best, firstMid, gesture);
      }
      return;
    }

    const hit = this._hitTest(px, py);

    if (this.mode === 'line-to-line') {
      if (!hit.line) return;
      if (this.selectedLines.length === 0) {
        this.selectedLines.push({ line: hit.line, dispSeg: hit.dispSeg });
        this.renderer.highlightedLines = new Set([hit.line]);
      } else {
        const firstSel = this.selectedLines[0];
        const firstDispLine = Line.fromTwoPoints(firstSel.dispSeg.p1, firstSel.dispSeg.p2);
        const secondDispLine = Line.fromTwoPoints(hit.dispSeg.p1, hit.dispSeg.p2);
        if (firstDispLine.equals(secondDispLine)) return;
        const candidates = this.game.paper.foldLineToLine(firstDispLine, secondDispLine);
        const firstMid = new Point(
          (firstSel.dispSeg.p1.x + firstSel.dispSeg.p2.x) / 2,
          (firstSel.dispSeg.p1.y + firstSel.dispSeg.p2.y) / 2
        );
        this.selectedLines = [];
        this.renderer.highlightedLines = new Set();
        if (!candidates || candidates.length === 0) {
          this._setStatus('折り線を計算できません。');
          return;
        }
        // 現在の紙形状を横切らない候補を除外（→ 不要な3クリックを防ぐ）
        const validCands = candidates.filter(c => this.game.paper.canFold(c));
        if (validCands.length === 0) {
          this._setStatus('折り線を計算できません。');
          return;
        }
        if (validCands.length === 1) {
          // 有効候補1つ → 直接折る（import 用に元リストでの index を記録）
          const origIdx = candidates.indexOf(validCands[0]);
          const gesture = { type: 'll', l1: { a: firstDispLine.a, b: firstDispLine.b, c: firstDispLine.c },
                            l2: { a: secondDispLine.a, b: secondDispLine.b, c: secondDispLine.c },
                            idx: origIdx >= 0 ? origIdx : 0 };
          await this._doFold(validCands[0], firstMid, gesture);
        } else {
          // 有効候補が複数 → 3クリックで選択（validCands の順は candidates と同じなので idx 互換）
          this.pendingBisectors = { candidates: validCands, firstDispLine, secondDispLine, firstMid };
          this._setStatus('候補が複数あります。作りたい折り軸に近い位置をクリック');
        }
      }
    } else {
      if (!hit.point) return;
      if (this.selectedPoints.length === 0) {
        this.selectedPoints.push({ orig: hit.point, disp: hit.dispPoint });
        this.renderer.highlightedPoints = new Set([hit.point]);
      } else {
        const first = this.selectedPoints[0];
        const samePos = Math.abs(first.disp.x - hit.dispPoint.x) < 1e-9 &&
                        Math.abs(first.disp.y - hit.dispPoint.y) < 1e-9;
        if (samePos) return;
        const dispP1 = new Point(first.disp.x, first.disp.y);
        const dispP2 = new Point(hit.dispPoint.x, hit.dispPoint.y);
        const type = this.mode === 'through-points' ? 'tp' : 'pp';
        let line = null;
        if (type === 'tp') {
          line = this.game.paper.foldThroughPoints(dispP1, dispP2);
        } else {
          line = this.game.paper.foldPointToPoint(dispP1, dispP2);
        }
        this.selectedPoints = [];
        this.renderer.highlightedPoints = new Set();
        if (!line) {
          this._setStatus('折り線を計算できません。');
          return;
        }
        const gesture = { type, p1: { x: dispP1.x, y: dispP1.y }, p2: { x: dispP2.x, y: dispP2.y } };
        await this._doFold(line, dispP1, gesture);
      }
    }
    this._updateStatus();
    this.redraw();
  }

  // 最初に選んだ辺/点が折り線のどちら側かで、折る方向 (+1/-1) を決める
  // → 1番目の選択側が折られる(上に重なる) のが直感的な動き
  // firstRefDispPoint: 表示座標の参照点（点モードでは disp 点、線モードでは disp 線分の中点）
  _computeFoldSide(foldLine, firstRefDispPoint) {
    if (!firstRefDispPoint) return 1;
    const s = foldLine.a * firstRefDispPoint.x + foldLine.b * firstRefDispPoint.y + foldLine.c;
    return s > 0 ? 1 : -1;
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
