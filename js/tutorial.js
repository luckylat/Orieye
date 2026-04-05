// tutorial.js - チュートリアルモーダル管理

export class Tutorial {
  constructor() {
    this.overlay = document.getElementById('tutorial-overlay');
    this.currentPage = 0;
    this.totalPages = 6;

    this._bind();
    this._drawAllDiagrams();
  }

  _bind() {
    document.getElementById('btn-help').addEventListener('click', () => this.open());
    document.getElementById('btn-tutorial-close').addEventListener('click', () => this.close());
    document.getElementById('btn-tutorial-prev').addEventListener('click', () => this.prevPage());
    document.getElementById('btn-tutorial-next').addEventListener('click', () => this.nextPage());

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    document.addEventListener('keydown', (e) => {
      if (!this.overlay.classList.contains('active')) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowRight') this.nextPage();
      if (e.key === 'ArrowLeft') this.prevPage();
    });
  }

  open() {
    this.currentPage = 0;
    this._showPage(0);
    this.overlay.classList.add('active');
  }

  close() {
    this.overlay.classList.remove('active');
  }

  nextPage() {
    if (this.currentPage < this.totalPages - 1) {
      this._showPage(this.currentPage + 1);
    } else {
      this.close();
    }
  }

  prevPage() {
    if (this.currentPage > 0) {
      this._showPage(this.currentPage - 1);
    }
  }

  _showPage(index) {
    this.currentPage = index;
    document.querySelectorAll('.tutorial-page').forEach(p => p.classList.remove('active'));
    document.querySelector(`.tutorial-page[data-page="${index}"]`).classList.add('active');

    document.getElementById('tutorial-current-page').textContent = index + 1;

    const prevBtn = document.getElementById('btn-tutorial-prev');
    const nextBtn = document.getElementById('btn-tutorial-next');
    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === this.totalPages - 1 ? '閉じる' : '次へ';
  }

  // === Diagram drawing ===

  _drawAllDiagrams() {
    const canvases = document.querySelectorAll('.tutorial-canvas');
    for (const canvas of canvases) {
      const type = canvas.dataset.diagram;
      const ctx = canvas.getContext('2d');
      const s = canvas.width;
      this._drawDiagram(ctx, s, type);
    }
  }

  _drawDiagram(ctx, size, type) {
    const pad = 20;
    const ps = size - pad * 2; // paper size
    const ox = pad;
    const oy = pad;

    // Draw paper background
    ctx.fillStyle = '#fef9e7';
    ctx.fillRect(ox, oy, ps, ps);

    // Draw paper border
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, ps, ps);

    switch (type) {
      case 'overview':
        this._diagramOverview(ctx, ox, oy, ps);
        break;
      case 'line-to-line':
        this._diagramLineToLine(ctx, ox, oy, ps);
        break;
      case 'through-points':
        this._diagramThroughPoints(ctx, ox, oy, ps);
        break;
      case 'point-to-point':
        this._diagramPointToPoint(ctx, ox, oy, ps);
        break;
      case 'fold-along':
        this._diagramFoldAlong(ctx, ox, oy, ps);
        break;
    }
  }

  _diagramOverview(ctx, ox, oy, ps) {
    // Target line (red dashed)
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + ps / 2, oy);
    ctx.lineTo(ox + ps / 2, oy + ps);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target endpoint dots
    ctx.fillStyle = '#e74c3c';
    for (const y of [oy, oy + ps]) {
      ctx.beginPath();
      ctx.arc(ox + ps / 2, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arrow and label
    ctx.fillStyle = '#aaa';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ターゲット', ox + ps / 2 + 10, oy + ps / 2 - 5);

    // Arrow
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + ps / 2 + 8, oy + ps / 2);
    ctx.lineTo(ox + ps / 2 + 3, oy + ps / 2);
    ctx.stroke();
  }

  _diagramLineToLine(ctx, ox, oy, ps) {
    // Highlight left edge (orange)
    ctx.strokeStyle = '#e67e22';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox, oy + ps);
    ctx.stroke();

    // Label "1"
    ctx.fillStyle = '#e67e22';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', ox - 10, oy + ps / 2 + 4);

    // Highlight right edge (orange)
    ctx.strokeStyle = '#e67e22';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ox + ps, oy);
    ctx.lineTo(ox + ps, oy + ps);
    ctx.stroke();

    // Label "2"
    ctx.fillText('2', ox + ps + 10, oy + ps / 2 + 4);

    // Result crease (blue)
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + ps / 2, oy);
    ctx.lineTo(ox + ps / 2, oy + ps);
    ctx.stroke();

    // Arrow from edges to crease
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    // Left arrow
    ctx.beginPath();
    ctx.moveTo(ox + 6, oy + ps * 0.3);
    ctx.lineTo(ox + ps / 2 - 6, oy + ps * 0.3);
    ctx.stroke();
    // Right arrow
    ctx.beginPath();
    ctx.moveTo(ox + ps - 6, oy + ps * 0.3);
    ctx.lineTo(ox + ps / 2 + 6, oy + ps * 0.3);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  _diagramThroughPoints(ctx, ox, oy, ps) {
    const p1 = { x: ox, y: oy };
    const p2 = { x: ox + ps, y: oy + ps };

    // Highlight points (orange)
    ctx.fillStyle = '#e67e22';
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Labels
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', p1.x + 12, p1.y + 14);
    ctx.fillText('2', p2.x - 12, p2.y - 8);

    // Result crease (blue diagonal)
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  _diagramPointToPoint(ctx, ox, oy, ps) {
    const p1 = { x: ox, y: oy + ps };       // bottom-left
    const p2 = { x: ox + ps, y: oy + ps };  // bottom-right

    // Highlight points (orange)
    ctx.fillStyle = '#e67e22';
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Labels
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', p1.x + 10, p1.y - 8);
    ctx.fillText('2', p2.x - 10, p2.y - 8);

    // Dashed line between points
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Result crease: perpendicular bisector (blue vertical at x=0.5)
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + ps / 2, oy);
    ctx.lineTo(ox + ps / 2, oy + ps);
    ctx.stroke();

    // Label
    ctx.fillStyle = '#4a90d9';
    ctx.font = '10px sans-serif';
    ctx.fillText('垂直二等分線', ox + ps / 2, oy - 5);
  }

  _diagramFoldAlong(ctx, ox, oy, ps) {
    // Fold axis (orange dashed - x=0.5)
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ox + ps / 2, oy);
    ctx.lineTo(ox + ps / 2, oy + ps);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label axis
    ctx.fillStyle = '#f39c12';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('折り軸', ox + ps / 2, oy - 5);

    // Crease at x=0.25 (blue)
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + ps * 0.25, oy);
    ctx.lineTo(ox + ps * 0.25, oy + ps);
    ctx.stroke();

    // Reflected crease at x=0.75 (blue, slightly different to show it's auto-created)
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + ps * 0.75, oy);
    ctx.lineTo(ox + ps * 0.75, oy + ps);
    ctx.stroke();

    // Mirror arrows
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    const arrowY = oy + ps * 0.6;
    ctx.beginPath();
    ctx.moveTo(ox + ps * 0.25, arrowY);
    ctx.lineTo(ox + ps * 0.75, arrowY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrow head
    ctx.fillStyle = '#aaa';
    ctx.beginPath();
    ctx.moveTo(ox + ps * 0.75, arrowY);
    ctx.lineTo(ox + ps * 0.75 - 5, arrowY - 3);
    ctx.lineTo(ox + ps * 0.75 - 5, arrowY + 3);
    ctx.fill();

    // Labels
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4a90d9';
    ctx.fillText('折り目', ox + ps * 0.25, oy + ps + 14);
    ctx.fillStyle = '#aaa';
    ctx.fillText('自動反射', ox + ps * 0.75, oy + ps + 14);
  }
}
