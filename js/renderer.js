// renderer.js - Canvas描画

import { clipLineToSquare } from './geometry.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.padding = 40;
    this.paperSize = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.guideLine = null;
    this.activeFoldLine = null;
    this.highlightedLines = [];
    this.highlightedPoints = [];
    this.hoveredLine = null;
    this.hoveredPoint = null;
    this.resize();
  }

  resize() {
    const container = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const availW = rect.width - this.padding * 2;
    const availH = rect.height - this.padding * 2;
    this.paperSize = Math.min(availW, availH);
    this.offsetX = (rect.width - this.paperSize) / 2;
    this.offsetY = (rect.height - this.paperSize) / 2;
  }

  // Convert paper coordinates [0,1] to canvas pixel coordinates
  toCanvas(x, y) {
    return {
      x: this.offsetX + x * this.paperSize,
      y: this.offsetY + (1 - y) * this.paperSize  // flip Y
    };
  }

  // Convert canvas pixel coordinates to paper coordinates [0,1]
  toPaper(canvasX, canvasY) {
    return {
      x: (canvasX - this.offsetX) / this.paperSize,
      y: 1 - (canvasY - this.offsetY) / this.paperSize
    };
  }

  clear() {
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
  }

  drawPaper() {
    const ctx = this.ctx;
    const tl = this.toCanvas(0, 1);
    ctx.fillStyle = '#fef9e7';
    ctx.shadowColor = 'rgba(0,0,0,0.15)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 4;
    ctx.fillRect(tl.x, tl.y, this.paperSize, this.paperSize);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  drawEdges() {
    const ctx = this.ctx;
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2.5;
    const corners = [[0,0],[1,0],[1,1],[0,1]];
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = corners[i];
      const [x2, y2] = corners[(i + 1) % 4];
      const a = this.toCanvas(x1, y1);
      const b = this.toCanvas(x2, y2);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  drawSegment(seg, color, lineWidth, dash = []) {
    const ctx = this.ctx;
    const a = this.toCanvas(seg.p1.x, seg.p1.y);
    const b = this.toCanvas(seg.p2.x, seg.p2.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawCreases(paper) {
    for (let i = 0; i < paper.creases.length; i++) {
      const seg = paper.creases[i];
      const line = paper.creaseLines[i];
      const isHighlighted = this.highlightedLines.some(l => l.equals(line));
      const isHovered = this.hoveredLine && this.hoveredLine.equals(line);

      let color = '#4a90d9';
      let width = 1.5;
      if (isHighlighted) { color = '#e67e22'; width = 3; }
      if (isHovered) { color = '#2ecc71'; width = 2.5; }

      this.drawSegment(seg, color, width);
    }
  }

  drawEdgeHighlights(paper) {
    for (let i = 0; i < paper.edgeLines.length; i++) {
      const line = paper.edgeLines[i];
      const seg = paper.edges[i];
      const isHighlighted = this.highlightedLines.some(l => l.equals(line));
      const isHovered = this.hoveredLine && this.hoveredLine.equals(line);

      if (isHighlighted) {
        this.drawSegment(seg, '#e67e22', 4);
      } else if (isHovered) {
        this.drawSegment(seg, '#2ecc71', 3.5);
      }
    }
  }

  drawTargets(targetSegs, matchedLines) {
    if (!targetSegs || targetSegs.length === 0) return;
    const ctx = this.ctx;
    for (let i = 0; i < targetSegs.length; i++) {
      const seg = targetSegs[i];
      const matched = matchedLines ? matchedLines[i] : false;
      const color = matched ? '#2ecc71' : '#e74c3c';
      this.drawSegment(seg, color, 3, matched ? [] : [8, 6]);

      for (const p of [seg.p1, seg.p2]) {
        const cp = this.toCanvas(p.x, p.y);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPoints(paper) {
    const ctx = this.ctx;
    for (const p of paper.points) {
      const cp = this.toCanvas(p.x, p.y);
      const isHighlighted = this.highlightedPoints.some(q => q.equals(p));
      const isHovered = this.hoveredPoint && this.hoveredPoint.equals(p);

      let radius = 3;
      let fillColor = '#7f8c8d';

      if (isHighlighted) { radius = 6; fillColor = '#e67e22'; }
      else if (isHovered) { radius = 5; fillColor = '#2ecc71'; }

      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, radius, 0, Math.PI * 2);
      ctx.fill();

      if (isHighlighted || isHovered) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  render(paper, targetSegs, matchedLines) {
    this.clear();
    this.drawPaper();
    this.drawEdgeHighlights(paper);
    this.drawCreases(paper);
    this.drawActiveFold(paper);
    this.drawGuideLine();
    this.drawTargets(targetSegs, matchedLines);
    this.drawEdges();
    this.drawPoints(paper);
  }

  drawGuideLine() {
    if (!this.guideLine) return;
    const seg = clipLineToSquare(this.guideLine);
    if (!seg) return;
    this.drawSegment(seg, '#9b59b6', 2, [6, 4]);
  }

  drawActiveFold(paper) {
    if (!this.activeFoldLine) return;
    // Find the segment for the active fold line
    const allLines = paper.getAllLines();
    const allSegs = paper.getAllSegments();
    for (let i = 0; i < allLines.length; i++) {
      if (allLines[i].equals(this.activeFoldLine)) {
        this.drawSegment(allSegs[i], '#f39c12', 4, [4, 3]);
        return;
      }
    }
  }

  setHighlights(lines, points) {
    this.highlightedLines = lines || [];
    this.highlightedPoints = points || [];
  }

  setHover(line, point) {
    this.hoveredLine = line || null;
    this.hoveredPoint = point || null;
  }

  // Find the closest line to a canvas position
  findClosestLine(paper, canvasX, canvasY, maxDist = 15) {
    let closest = null;
    let minDist = Infinity;

    const allSegments = paper.getAllSegments();
    const allLines = paper.getAllLines();

    for (let i = 0; i < allSegments.length; i++) {
      const seg = allSegments[i];
      const dist = this._distToSegmentCanvas(canvasX, canvasY, seg);
      if (dist < minDist) {
        minDist = dist;
        closest = { line: allLines[i], segment: seg, index: i };
      }
    }

    return minDist <= maxDist ? closest : null;
  }

  // Find the closest point to a canvas position
  findClosestPoint(paper, canvasX, canvasY, maxDist = 20) {
    let closest = null;
    let minDist = Infinity;

    for (const p of paper.points) {
      const cp = this.toCanvas(p.x, p.y);
      const dx = canvasX - cp.x;
      const dy = canvasY - cp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) {
        minDist = dist;
        closest = p;
      }
    }

    return minDist <= maxDist ? closest : null;
  }

  _distToSegmentCanvas(cx, cy, seg) {
    const a = this.toCanvas(seg.p1.x, seg.p1.y);
    const b = this.toCanvas(seg.p2.x, seg.p2.y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
      const ddx = cx - a.x;
      const ddy = cy - a.y;
      return Math.sqrt(ddx * ddx + ddy * ddy);
    }
    let t = ((cx - a.x) * dx + (cy - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const ddx = cx - px;
    const ddy = cy - py;
    return Math.sqrt(ddx * ddx + ddy * ddy);
  }
}
