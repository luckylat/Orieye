// puzzle.js - パズル定義

import { Line, Point } from './geometry.js';

export const Difficulty = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

// target は Line 定義に変換可能なオブジェクト:
//  - { type: 'line', a, b, c }
//  - { type: 'twoPoints', p1: [x,y], p2: [x,y] }
function parseTarget(t) {
  if (t.type === 'twoPoints') {
    return Line.fromTwoPoints(new Point(t.p1[0], t.p1[1]), new Point(t.p2[0], t.p2[1]));
  }
  return new Line(t.a, t.b, t.c);
}

export const PUZZLES = [
  {
    id: 'e1',
    name: '縦半分',
    difficulty: Difficulty.EASY,
    targets: [{ type: 'line', a: 1, b: 0, c: -0.5 }]
  },
  {
    id: 'e2',
    name: '横半分',
    difficulty: Difficulty.EASY,
    targets: [{ type: 'line', a: 0, b: 1, c: -0.5 }]
  },
  {
    id: 'e3',
    name: '対角線',
    difficulty: Difficulty.EASY,
    targets: [{ type: 'twoPoints', p1: [0, 0], p2: [1, 1] }]
  },
  {
    id: 'm1',
    name: '十字',
    difficulty: Difficulty.MEDIUM,
    targets: [
      { type: 'line', a: 1, b: 0, c: -0.5 },
      { type: 'line', a: 0, b: 1, c: -0.5 }
    ]
  },
  {
    id: 'm2',
    name: '両対角',
    difficulty: Difficulty.MEDIUM,
    targets: [
      { type: 'twoPoints', p1: [0, 0], p2: [1, 1] },
      { type: 'twoPoints', p1: [0, 1], p2: [1, 0] }
    ]
  },
  {
    id: 'h1',
    name: '四分割+対角',
    difficulty: Difficulty.HARD,
    targets: [
      { type: 'line', a: 1, b: 0, c: -0.5 },
      { type: 'line', a: 0, b: 1, c: -0.5 },
      { type: 'twoPoints', p1: [0, 0], p2: [1, 1] }
    ]
  }
];

export function getPuzzlesByDifficulty(d) {
  return PUZZLES.filter(p => p.difficulty === d);
}

export function getPuzzleById(id) {
  return PUZZLES.find(p => p.id === id);
}

// パズルの target 定義 → Line[]
export function getTargetLines(puzzle) {
  return puzzle.targets.map(parseTarget);
}
