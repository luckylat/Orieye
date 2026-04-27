// renderer.js - Canvas 2D 描画
// 論理座標 → Canvas。Y 軸反転して描画。viewBounds 内を pad 付きで内接させる。

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.highlightedLines = new Set();   // Line[] (どのラインがハイライトされているか)
    this.highlightedPoints = new Set();  // Point[]
    this.hoveredLine = null;
    this.hoveredPoint = null;
    this.guideLine = null;
    this.activeFoldLine = null;
    this.viewBounds = { minX: 0, minY: 0, maxX: 1, maxY: 1 };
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
    // 論理座標 -> ピクセル
    // viewBounds の長辺をキャンバス内 (size - 2*pad) px に収める
    const pad = 20;
    const b = this.viewBounds;
    const w = b.maxX - b.minX, h = b.maxY - b.minY;
    const s = this.size - pad * 2;
    const scale = s / Math.max(w, h);
    const offX = pad + (s - w * scale) / 2;
    const offY = pad + (s - h * scale) / 2;
    return {
      x: offX + (p.x - b.minX) * scale,
      y: offY + (b.maxY - p.y) * scale
    };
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

  // 3Dビューの上に重ねる透明オーバーレイとして、
  // インタラクション表示（ガイド/ホバー/選択/参照点）のみを描画する
  // disp 座標で描くので、折り紙が単位正方形外にはみ出した位置でも視覚化される。
  render(paper, _targetSegments = [], _matched = []) {
    this.viewBounds = paper.getViewBounds();
    this.clear();
    const disp = paper.getDisplayables();

    // ガイド線（折り軸プレビュー）— Line.equals 一致する disp segments を全部描く
    if (this.guideLine) {
      const matchedSegs = disp.segments.filter(s => s.line.equals(this.guideLine));
      if (matchedSegs.length > 0) {
        for (const s of matchedSegs) {
          this._drawSegment(s.disp.p1, s.disp.p2, { color: '#a05ed0', width: 2, dash: [4, 4] });
        }
      } else if (this.guideLine._seg) {
        // 既存折り目に無いガイド: 単位正方形クリップ版を描く
        this._drawSegment(this.guideLine._seg.p1, this.guideLine._seg.p2, {
          color: '#a05ed0', width: 2, dash: [4, 4]
        });
      }
    }
    // ホバー線
    if (this.hoveredLine) {
      for (const s of disp.segments) {
        if (s.line.equals(this.hoveredLine)) {
          this._drawSegment(s.disp.p1, s.disp.p2, { color: '#369', width: 4 });
        }
      }
    }
    // 選択済み線
    for (const ln of this.highlightedLines) {
      for (const s of disp.segments) {
        if (s.line.equals(ln)) {
          this._drawSegment(s.disp.p1, s.disp.p2, { color: '#39f', width: 4 });
        }
      }
    }
    // 参照点
    for (const { disp: d } of disp.points) {
      this._drawPoint(d, { color: '#555', radius: 3 });
    }
    // ホバー点
    if (this.hoveredPoint) {
      for (const { orig, disp: d } of disp.points) {
        if (orig.equals(this.hoveredPoint)) {
          this._drawPoint(d, { color: '#39f', radius: 6 });
        }
      }
    }
    // 選択済み点
    for (const sel of this.highlightedPoints) {
      for (const { orig, disp: d } of disp.points) {
        if (orig.equals(sel)) {
          this._drawPoint(d, { color: '#39f', radius: 6 });
        }
      }
    }
  }
}
