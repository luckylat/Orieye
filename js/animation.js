// animation.js - 2D疑似3D折りアニメーション

export class FoldAnimation {
  constructor(renderer) {
    this.renderer = renderer;
    this.isAnimating = false;
    this.animationId = null;
  }

  // Animate a fold along a crease line
  // foldSeg: the crease segment being folded
  // paper: Paper state BEFORE the fold (for drawing the "before" state)
  // side: which side folds over (-1 or 1)
  // duration: animation duration in ms
  animate(foldSeg, paper, targetSeg, side = 1, duration = 400) {
    return new Promise((resolve) => {
      if (this.isAnimating) {
        resolve();
        return;
      }

      this.isAnimating = true;
      const startTime = performance.now();
      const ctx = this.renderer.ctx;

      const tick = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Ease-out cubic
        const t = 1 - Math.pow(1 - progress, 3);
        const angle = t * Math.PI; // 0 to PI (180 degrees)

        // Render base paper
        this.renderer.render(paper, targetSeg);

        // Draw fold effect overlay
        this._drawFoldEffect(ctx, foldSeg, angle, side);

        if (progress < 1) {
          this.animationId = requestAnimationFrame(tick);
        } else {
          this.isAnimating = false;
          this.animationId = null;
          resolve();
        }
      };

      this.animationId = requestAnimationFrame(tick);
    });
  }

  _drawFoldEffect(ctx, foldSeg, angle, side) {
    const r = this.renderer;
    const p1 = r.toCanvas(foldSeg.p1.x, foldSeg.p1.y);
    const p2 = r.toCanvas(foldSeg.p2.x, foldSeg.p2.y);

    // Compute fold line angle on canvas
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lineAngle = Math.atan2(dy, dx);

    ctx.save();

    // Translate to fold line midpoint
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    ctx.translate(mx, my);
    ctx.rotate(lineAngle);

    // Draw a shadow along the fold line to simulate 3D depth
    const foldLen = Math.sqrt(dx * dx + dy * dy);
    const shadowIntensity = Math.sin(angle) * 0.3;

    // Shadow on the fold line
    const gradient = ctx.createLinearGradient(0, -20, 0, 20);
    gradient.addColorStop(0, `rgba(0,0,0,0)`);
    gradient.addColorStop(0.5, `rgba(0,0,0,${shadowIntensity})`);
    gradient.addColorStop(1, `rgba(0,0,0,0)`);

    ctx.fillStyle = gradient;
    ctx.fillRect(-foldLen / 2, -20, foldLen, 40);

    // Draw a highlight line at the crease
    ctx.strokeStyle = `rgba(74, 144, 217, ${0.5 + Math.sin(angle) * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-foldLen / 2, 0);
    ctx.lineTo(foldLen / 2, 0);
    ctx.stroke();

    ctx.restore();
  }

  cancel() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.isAnimating = false;
  }
}
