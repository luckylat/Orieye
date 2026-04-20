// renderer.js - Canvas 2D 描画
// 論理座標 [0,1]x[0,1] → Canvas。Y 軸反転して描画

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.highlightedLines = new Set();
    this.highlightedPoints = new Set();
    this.hoveredLine = null;
    this.hoveredPoint = null;
    this.guideLine = null;     // Line: ガイド表示用
    this.activeFoldLine = null;// 折り重ね軸（通常は最上層の fold）
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(rect.width, rect.height);
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.canvas.style.width = size + 'px';
    this.canvas.style.height = size + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = size;
  }

  _px(p) {
    // 論理座標 -> ピクセル（余白 padding、Y 反転）
    const pad = 20;
    const s = this.size - pad * 2;
    return { x: pad + p.x * s, y: pad + (1 - p.y) * s };
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _drawSegment(p1, p2, style) {
    const a = this._px(p1), b = this._px(p2);
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = style.color || '#333';
    ctx.lineWidth = style.width || 2;
    if (style.dash) ctx.setLineDash(style.dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  _drawPoint(p, style) {
    const px = this._px(p);
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = style.color || '#555';
    ctx.beginPath();
    ctx.arc(px.x, px.y, style.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 論理座標 (p) がピクセル座標 (ax, ay) から半径 r_px 内にあるか
  hitTestPoint(p, px, py, rpx) {
    const a = this._px(p);
    const dx = a.x - px, dy = a.y - py;
    return dx * dx + dy * dy < rpx * rpx;
  }

  // 線と (px, py) の距離（px 単位）
  distanceToSegment(seg, px, py) {
    const a = this._px(seg.p1), b = this._px(seg.p2);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) {
      return Math.hypot(a.x - px, a.y - py);
    }
    let t = ((px - a.x) * dx + (py - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const x = a.x + t * dx, y = a.y + t * dy;
    return Math.hypot(x - px, y - py);
  }

  render(paper, targetSegments = [], matched = []) {
    this.clear();
    // 背景
    this.ctx.fillStyle = '#fffef8';
    const pad = 20, s = this.size - pad * 2;
    this.ctx.fillRect(pad, pad, s, s);

    // 辺
    for (const e of paper.edges) {
      this._drawSegment(e.p1, e.p2, { color: '#222', width: 3 });
    }
    // 折り目
    for (let i = 0; i < paper.creases.length; i++) {
      const c = paper.creases[i];
      const isActive = this.activeFoldLine &&
        paper.creaseLines[i] && paper.creaseLines[i].equals(this.activeFoldLine);
      this._drawSegment(c.p1, c.p2, {
        color: isActive ? '#a05ed0' : '#888',
        width: isActive ? 3 : 2
      });
    }
    // ターゲット
    for (let i = 0; i < targetSegments.length; i++) {
      const seg = targetSegments[i];
      if (!seg) continue;
      this._drawSegment(seg.p1, seg.p2, {
        color: matched[i] ? '#2a7' : '#e33',
        width: 3,
        dash: matched[i] ? null : [6, 6]
      });
    }
    // ガイド線
    if (this.guideLine) {
      const seg = this.guideLine._seg;
      if (seg) this._drawSegment(seg.p1, seg.p2, {
        color: '#a05ed0', width: 2, dash: [4, 4]
      });
    }
    // ホバー線
    if (this.hoveredLine && this.hoveredLine._seg) {
      this._drawSegment(this.hoveredLine._seg.p1, this.hoveredLine._seg.p2, {
        color: '#369', width: 4
      });
    }
    // ハイライト線
    for (const seg of this.highlightedLines) {
      this._drawSegment(seg.p1, seg.p2, { color: '#39f', width: 4 });
    }
    // 参照点
    for (const p of paper.points) {
      this._drawPoint(p, { color: '#555', radius: 3 });
    }
    // ホバー点
    if (this.hoveredPoint) {
      this._drawPoint(this.hoveredPoint, { color: '#39f', radius: 6 });
    }
    // ハイライト点
    for (const p of this.highlightedPoints) {
      this._drawPoint(p, { color: '#39f', radius: 6 });
    }
  }
}
