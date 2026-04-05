// paper.js - 折り紙の状態管理

import { Point, Line, Segment, clipLineToSquare, isInUnitSquare } from './geometry.js';

export class Paper {
  constructor() {
    this.reset();
  }

  reset() {
    // 4 corners of unit square
    this.corners = [
      new Point(0, 0),
      new Point(1, 0),
      new Point(1, 1),
      new Point(0, 1)
    ];

    // 4 edges as segments
    this.edges = [
      new Segment(this.corners[0], this.corners[1]), // bottom
      new Segment(this.corners[1], this.corners[2]), // right
      new Segment(this.corners[2], this.corners[3]), // top
      new Segment(this.corners[3], this.corners[0])  // left
    ];

    // Lines corresponding to edges
    this.edgeLines = this.edges.map(e => e.line);

    // Creases added by folding (as Segments clipped to square)
    this.creases = [];
    // The Line objects for creases (for intersection computations)
    this.creaseLines = [];

    // Reference points: corners + intersection points
    this.points = [...this.corners];

    // History stack for undo
    this.history = [];

    // Fold count (operations, not crease count - one fold can create multiple creases)
    this.foldCount = 0;

    // Active fold-along line (for fold-and-reflect)
    this.activeFold = null;
  }

  // Get all lines (edges + creases)
  getAllLines() {
    return [...this.edgeLines, ...this.creaseLines];
  }

  // Get all segments (edges + creases)
  getAllSegments() {
    return [...this.edges, ...this.creases];
  }

  // Check if a line already exists
  lineExists(line) {
    return this.getAllLines().some(l => l.equals(line));
  }

  // Internal: add a single crease line without incrementing fold count
  _addCreaseLine(line) {
    if (this.lineExists(line)) return false;

    const seg = clipLineToSquare(line);
    if (!seg) return false;

    this.creases.push(seg);
    this.creaseLines.push(line);

    // Compute intersections with all existing lines
    const allLines = this.getAllLines();
    for (let i = 0; i < allLines.length - 1; i++) {
      const existing = allLines[i];
      const pt = line.intersection(existing);
      if (pt && isInUnitSquare(pt) && !this.pointExists(pt)) {
        this.points.push(pt);
      }
    }

    // Also add the segment endpoints as reference points
    if (!this.pointExists(seg.p1)) this.points.push(seg.p1);
    if (!this.pointExists(seg.p2)) this.points.push(seg.p2);

    return true;
  }

  // Add a crease + reflections over activeFold, count as 1 fold operation
  addCrease(line) {
    // Save state for undo
    this.history.push({
      creaseCount: this.creases.length,
      pointCount: this.points.length,
      foldCount: this.foldCount
    });

    const added = this._addCreaseLine(line);

    // If there's an active fold, also add the reflection
    if (this.activeFold) {
      const reflected = Line.reflectLine(line, this.activeFold);
      if (reflected) {
        this._addCreaseLine(reflected);
      }
    }

    if (added) {
      this.foldCount++;
    } else {
      // Nothing was added, revert
      const state = this.history.pop();
      this.creases.length = state.creaseCount;
      this.creaseLines.length = state.creaseCount;
      this.points.length = state.pointCount;
      return false;
    }
    return true;
  }

  // Check if a point already exists in the reference points
  pointExists(p) {
    return this.points.some(q => p.equals(q));
  }

  // Undo the last fold operation (may remove multiple creases)
  undo() {
    if (this.history.length === 0) return false;
    const state = this.history.pop();
    this.creases.length = state.creaseCount;
    this.creaseLines.length = state.creaseCount;
    this.points.length = state.pointCount;
    this.foldCount = state.foldCount;
    return true;
  }

  // Set/clear the fold-along line for fold-and-reflect
  setActiveFold(line) {
    this.activeFold = line;
  }

  clearActiveFold() {
    this.activeFold = null;
  }

  // Fold operation 1: Line to Line (bisector)
  foldLineToLine(line1, line2) {
    if (line1.equals(line2)) return null;

    if (line1.isParallelTo(line2)) {
      const mid = Line.midline(line1, line2);
      if (mid && this.addCrease(mid)) return mid;
      return null;
    } else {
      const bisectors = Line.angleBisectors(line1, line2);
      // Return both bisectors for the player to choose, or add the one that
      // produces a crease inside the square. For now, try both.
      const added = [];
      for (const bis of bisectors) {
        const seg = clipLineToSquare(bis);
        if (seg && !this.lineExists(bis)) {
          added.push(bis);
        }
      }
      // If there are two valid bisectors, we need the user to choose.
      // For now, return the list. The UI will handle selection.
      return added;
    }
  }

  // Fold operation 2: Through two points
  foldThroughPoints(p1, p2) {
    if (p1.equals(p2)) return null;
    const line = Line.fromTwoPoints(p1, p2);
    if (this.addCrease(line)) return line;
    return null;
  }

  // Fold operation 3: Point to Point (perpendicular bisector)
  foldPointToPoint(p1, p2) {
    if (p1.equals(p2)) return null;
    const line = Line.perpendicularBisector(p1, p2);
    if (this.addCrease(line)) return line;
    return null;
  }

  // Check if target line matches any crease or edge
  matchesTarget(targetLine) {
    return this.getAllLines().some(l => l.equals(targetLine));
  }

  // Get the number of fold operations performed
  getFoldCount() {
    return this.foldCount;
  }
}
