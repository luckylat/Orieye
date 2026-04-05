// geometry.js - 幾何計算モジュール

const EPS = 1e-9;

export class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  equals(other) {
    return Math.abs(this.x - other.x) < EPS && Math.abs(this.y - other.y) < EPS;
  }

  distanceTo(other) {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  midpoint(other) {
    return new Point((this.x + other.x) / 2, (this.y + other.y) / 2);
  }

  clone() {
    return new Point(this.x, this.y);
  }

  reflectOver(line) {
    // Reflect this point over the given line (ax + by + c = 0)
    const { a, b, c } = line;
    const d = a * this.x + b * this.y + c;
    const ab2 = a * a + b * b;
    return new Point(
      this.x - 2 * a * d / ab2,
      this.y - 2 * b * d / ab2
    );
  }

  distanceToLine(line) {
    const { a, b, c } = line;
    return Math.abs(a * this.x + b * this.y + c) / Math.sqrt(a * a + b * b);
  }

  isOnSegment(seg) {
    // Check if this point lies on the segment
    const d1 = this.distanceTo(seg.p1);
    const d2 = this.distanceTo(seg.p2);
    const segLen = seg.p1.distanceTo(seg.p2);
    return Math.abs(d1 + d2 - segLen) < EPS;
  }

  toString() {
    return `(${this.x.toFixed(6)}, ${this.y.toFixed(6)})`;
  }
}

// Line in ax + by + c = 0 form (normalized so that a^2 + b^2 = 1)
export class Line {
  constructor(a, b, c) {
    const norm = Math.sqrt(a * a + b * b);
    this.a = a / norm;
    this.b = b / norm;
    this.c = c / norm;
  }

  static fromTwoPoints(p1, p2) {
    // (y1 - y2)x + (x2 - x1)y + (x1*y2 - x2*y1) = 0
    const a = p1.y - p2.y;
    const b = p2.x - p1.x;
    const c = p1.x * p2.y - p2.x * p1.y;
    return new Line(a, b, c);
  }

  isParallelTo(other) {
    // Two lines are parallel if their normals are parallel
    const cross = this.a * other.b - this.b * other.a;
    return Math.abs(cross) < EPS;
  }

  equals(other) {
    // Same line if parallel and same c (after normalization and sign)
    if (!this.isParallelTo(other)) return false;
    // Check if they represent the same line
    // Since normalized, either (a,b,c) ≈ (a',b',c') or ≈ (-a',-b',-c')
    if (Math.abs(this.a - other.a) < EPS && Math.abs(this.b - other.b) < EPS) {
      return Math.abs(this.c - other.c) < EPS;
    }
    if (Math.abs(this.a + other.a) < EPS && Math.abs(this.b + other.b) < EPS) {
      return Math.abs(this.c + other.c) < EPS;
    }
    return false;
  }

  intersection(other) {
    const det = this.a * other.b - other.a * this.b;
    if (Math.abs(det) < EPS) return null; // parallel
    const x = (this.b * other.c - other.b * this.c) / det;
    const y = (other.a * this.c - this.a * other.c) / det;
    return new Point(x, y);
  }

  // Get midline between two parallel lines
  static midline(line1, line2) {
    if (!line1.isParallelTo(line2)) return null;
    // Ensure same normal direction
    const dot = line1.a * line2.a + line1.b * line2.b;
    const c2 = dot > 0 ? line2.c : -line2.c;
    const a2 = dot > 0 ? line2.a : -line2.a;
    const b2 = dot > 0 ? line2.b : -line2.b;
    return new Line(
      line1.a + a2,
      line1.b + b2,
      line1.c + c2
    );
  }

  // Get angle bisectors between two intersecting lines
  static angleBisectors(line1, line2) {
    if (line1.isParallelTo(line2)) return [];
    // Two bisectors: (a1x+b1y+c1)/|n1| ± (a2x+b2y+c2)/|n2| = 0
    // Since lines are normalized, |n| = 1
    const bisector1 = new Line(
      line1.a + line2.a,
      line1.b + line2.b,
      line1.c + line2.c
    );
    const bisector2 = new Line(
      line1.a - line2.a,
      line1.b - line2.b,
      line1.c - line2.c
    );
    return [bisector1, bisector2];
  }

  // Perpendicular bisector of segment between two points
  static perpendicularBisector(p1, p2) {
    const mid = p1.midpoint(p2);
    // Direction of p1->p2 is (dx, dy), normal is (dx, dy)
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    // Line: dx*(x - mid.x) + dy*(y - mid.y) = 0
    // => dx*x + dy*y - (dx*mid.x + dy*mid.y) = 0
    return new Line(dx, dy, -(dx * mid.x + dy * mid.y));
  }

  // Reflect a line over another line (mirror)
  static reflectLine(lineToReflect, mirrorLine) {
    const { a, b, c } = lineToReflect;
    let p1, p2;
    if (Math.abs(b) > EPS) {
      p1 = new Point(0, -c / b);
      p2 = new Point(1, -(a + c) / b);
    } else {
      p1 = new Point(-c / a, 0);
      p2 = new Point(-c / a, 1);
    }
    const r1 = p1.reflectOver(mirrorLine);
    const r2 = p2.reflectOver(mirrorLine);
    return Line.fromTwoPoints(r1, r2);
  }

  containsPoint(p) {
    return Math.abs(this.a * p.x + this.b * p.y + this.c) < EPS;
  }

  // Get direction vector of the line
  direction() {
    return new Point(-this.b, this.a);
  }

  // Get normal vector of the line
  normal() {
    return new Point(this.a, this.b);
  }
}

// Segment: a line segment with two endpoints
export class Segment {
  constructor(p1, p2) {
    this.p1 = p1;
    this.p2 = p2;
    this.line = Line.fromTwoPoints(p1, p2);
  }

  length() {
    return this.p1.distanceTo(this.p2);
  }

  midpoint() {
    return this.p1.midpoint(this.p2);
  }

  equals(other) {
    return (this.p1.equals(other.p1) && this.p2.equals(other.p2)) ||
           (this.p1.equals(other.p2) && this.p2.equals(other.p1));
  }

  containsPoint(p) {
    if (!this.line.containsPoint(p)) return false;
    return p.isOnSegment(this);
  }
}

// Clip a line to the unit square [0,1]x[0,1], returning a Segment or null
export function clipLineToSquare(line) {
  const { a, b, c } = line;
  const points = [];

  // Intersect with x = 0: a*0 + b*y + c = 0 => y = -c/b
  if (Math.abs(b) > EPS) {
    const y = -c / b;
    if (y > -EPS && y < 1 + EPS) {
      points.push(new Point(0, Math.max(0, Math.min(1, y))));
    }
  }
  // Intersect with x = 1: a + b*y + c = 0 => y = -(a+c)/b
  if (Math.abs(b) > EPS) {
    const y = -(a + c) / b;
    if (y > -EPS && y < 1 + EPS) {
      points.push(new Point(1, Math.max(0, Math.min(1, y))));
    }
  }
  // Intersect with y = 0: a*x + c = 0 => x = -c/a
  if (Math.abs(a) > EPS) {
    const x = -c / a;
    if (x > -EPS && x < 1 + EPS) {
      points.push(new Point(Math.max(0, Math.min(1, x)), 0));
    }
  }
  // Intersect with y = 1: a*x + b + c = 0 => x = -(b+c)/a
  if (Math.abs(a) > EPS) {
    const x = -(b + c) / a;
    if (x > -EPS && x < 1 + EPS) {
      points.push(new Point(Math.max(0, Math.min(1, x)), 1));
    }
  }

  // Deduplicate points
  const unique = [];
  for (const p of points) {
    if (!unique.some(q => p.equals(q))) {
      unique.push(p);
    }
  }

  if (unique.length >= 2) {
    return new Segment(unique[0], unique[1]);
  }
  return null;
}

// Check if a point is inside (or on boundary of) unit square
export function isInUnitSquare(p) {
  return p.x > -EPS && p.x < 1 + EPS && p.y > -EPS && p.y < 1 + EPS;
}
