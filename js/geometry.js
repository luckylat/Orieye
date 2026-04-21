// geometry.js - 幾何プリミティブ
// 直線表現: ax + by + c = 0 を a^2+b^2=1 に正規化
// 単位正方形: [0,1] x [0,1]

export const EPS = 1e-9;

export class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
  equals(other, eps = EPS) {
    return Math.abs(this.x - other.x) < eps && Math.abs(this.y - other.y) < eps;
  }
  distance(other) {
    return Math.hypot(this.x - other.x, this.y - other.y);
  }
}

export class Line {
  // 内部的に a^2+b^2=1 に正規化する
  constructor(a, b, c) {
    const n = Math.hypot(a, b);
    if (n < EPS) throw new Error('degenerate line (a=b=0)');
    // 符号規約: a > 0、a==0 なら b > 0 とする
    let sign = 1;
    if (a < -EPS) sign = -1;
    else if (Math.abs(a) < EPS && b < -EPS) sign = -1;
    this.a = (a / n) * sign;
    this.b = (b / n) * sign;
    this.c = (c / n) * sign;
  }

  equals(other, eps = 1e-7) {
    return Math.abs(this.a - other.a) < eps &&
           Math.abs(this.b - other.b) < eps &&
           Math.abs(this.c - other.c) < eps;
  }

  // 符号付き距離 (ax+by+c)
  signedDistance(p) {
    return this.a * p.x + this.b * p.y + this.c;
  }

  containsPoint(p, eps = 1e-7) {
    return Math.abs(this.signedDistance(p)) < eps;
  }

  isParallelTo(other, eps = 1e-7) {
    // 法線が平行（符号規約で同じ向き）⇒ a,b が一致
    return Math.abs(this.a - other.a) < eps && Math.abs(this.b - other.b) < eps;
  }

  // 2直線の交点（平行なら null）
  intersection(other) {
    const det = this.a * other.b - other.a * this.b;
    if (Math.abs(det) < EPS) return null;
    const x = (-this.c * other.b + other.c * this.b) / det;
    const y = (-this.a * other.c + other.a * this.c) / det;
    return new Point(x, y);
  }

  reflectPoint(p) {
    const d = this.signedDistance(p);
    return new Point(p.x - 2 * d * this.a, p.y - 2 * d * this.b);
  }

  // mirror 直線に対して line を反射
  static reflectLine(line, mirror) {
    // line 上の2点を取って mirror で反射し、2点から新しい直線を作る
    let p1, p2;
    if (Math.abs(line.b) > EPS) {
      p1 = new Point(0, -line.c / line.b);
      p2 = new Point(1, -(line.a + line.c) / line.b);
    } else {
      p1 = new Point(-line.c / line.a, 0);
      p2 = new Point(-line.c / line.a, 1);
    }
    const q1 = mirror.reflectPoint(p1);
    const q2 = mirror.reflectPoint(p2);
    return Line.fromTwoPoints(q1, q2);
  }

  static fromTwoPoints(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    // 法線 (a,b) = (-dy, dx)（+90°回転）
    const a = -dy;
    const b = dx;
    const c = -(a * p1.x + b * p1.y);
    return new Line(a, b, c);
  }

  static perpendicularBisector(p1, p2) {
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const a = p2.x - p1.x;
    const b = p2.y - p1.y;
    const c = -(a * mx + b * my);
    return new Line(a, b, c);
  }

  // 平行 2 直線の中線（平行でなければ null）
  static midline(l1, l2) {
    if (!l1.isParallelTo(l2)) return null;
    return new Line(l1.a, l1.b, (l1.c + l2.c) / 2);
  }

  // 2 直線の角の二等分線 2 本
  static angleBisectors(l1, l2) {
    return [
      new Line(l1.a + l2.a, l1.b + l2.b, l1.c + l2.c),
      new Line(l1.a - l2.a, l1.b - l2.b, l1.c - l2.c)
    ];
  }
}

export class Segment {
  constructor(p1, p2) {
    this.p1 = p1;
    this.p2 = p2;
    this._line = null;
  }
  get line() {
    if (!this._line) this._line = Line.fromTwoPoints(this.p1, this.p2);
    return this._line;
  }
  midpoint() {
    return new Point((this.p1.x + this.p2.x) / 2, (this.p1.y + this.p2.y) / 2);
  }
}

export function isInUnitSquare(p, eps = 1e-9) {
  return p.x >= -eps && p.x <= 1 + eps && p.y >= -eps && p.y <= 1 + eps;
}

// 直線を単位正方形でクリップして Segment を返す。完全に外なら null
export function clipLineToSquare(line) {
  // 各辺との交点を求め、unit square 内にあるものを列挙
  const edges = [
    [new Point(0, 0), new Point(1, 0)], // bottom y=0
    [new Point(1, 0), new Point(1, 1)], // right x=1
    [new Point(1, 1), new Point(0, 1)], // top y=1
    [new Point(0, 1), new Point(0, 0)]  // left x=0
  ];
  const pts = [];
  for (const [a, b] of edges) {
    const edgeLine = Line.fromTwoPoints(a, b);
    const pt = line.intersection(edgeLine);
    if (!pt) continue;
    // 辺のパラメータ範囲内か
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2;
    if (t >= -1e-9 && t <= 1 + 1e-9) pts.push(pt);
  }
  if (pts.length < 2) return null;
  // 重複除去
  const uniq = [];
  for (const p of pts) {
    if (!uniq.some(q => p.equals(q, 1e-7))) uniq.push(p);
  }
  if (uniq.length < 2) return null;
  // 最も離れた2点を選ぶ
  let best = [uniq[0], uniq[1]];
  let bestD = uniq[0].distance(uniq[1]);
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      const d = uniq[i].distance(uniq[j]);
      if (d > bestD) { bestD = d; best = [uniq[i], uniq[j]]; }
    }
  }
  if (bestD < EPS) return null;
  return new Segment(best[0], best[1]);
}
