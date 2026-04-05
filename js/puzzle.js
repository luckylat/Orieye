// puzzle.js - パズル定義

export const Difficulty = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

// Each puzzle defines target endpoints on the unit square edges
// p1, p2: {x, y} coordinates on the square boundary
// minFolds: pre-computed optimal solution
export const PUZZLES = [
  // === EASY (1-2 folds) ===
  {
    id: 1,
    name: '真ん中で折る（縦）',
    difficulty: Difficulty.EASY,
    target: { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
    minFolds: 1,
    hint: '左右の辺を合わせてみよう'
  },
  {
    id: 2,
    name: '真ん中で折る（横）',
    difficulty: Difficulty.EASY,
    target: { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } },
    minFolds: 1,
    hint: '上下の辺を合わせてみよう'
  },
  {
    id: 3,
    name: '対角線',
    difficulty: Difficulty.EASY,
    target: { p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 } },
    minFolds: 1,
    hint: '対角の頂点を通す折りを使おう'
  },
  {
    id: 4,
    name: 'もう一つの対角線',
    difficulty: Difficulty.EASY,
    target: { p1: { x: 0, y: 1 }, p2: { x: 1, y: 0 } },
    minFolds: 1,
    hint: '対角の頂点を通す折りを使おう'
  },
  {
    id: 5,
    name: '4分の1（縦）',
    difficulty: Difficulty.EASY,
    target: { p1: { x: 0.25, y: 0 }, p2: { x: 0.25, y: 1 } },
    minFolds: 2,
    hint: 'まず半分に折り、次に辺と折り目を合わせよう'
  },

  // === MEDIUM (3-4 folds) ===
  {
    id: 6,
    name: '8分の3（縦）',
    difficulty: Difficulty.MEDIUM,
    target: { p1: { x: 0.375, y: 0 }, p2: { x: 0.375, y: 1 } },
    minFolds: 3,
    hint: '1/2 → 1/4 → 3/8 の順で構成しよう'
  },
  {
    id: 7,
    name: '斜めの線',
    difficulty: Difficulty.MEDIUM,
    target: { p1: { x: 0.5, y: 0 }, p2: { x: 0, y: 0.5 } },
    minFolds: 2,
    hint: 'まず中点を作り、2点を通す折りで繋げよう'
  },
  {
    id: 8,
    name: '4分の1の斜線',
    difficulty: Difficulty.MEDIUM,
    target: { p1: { x: 0.25, y: 0 }, p2: { x: 0, y: 0.25 } },
    minFolds: 3,
    hint: '1/4の位置を作ってから2点を通す折りを使おう'
  },
  {
    id: 9,
    name: '中央交差',
    difficulty: Difficulty.MEDIUM,
    target: { p1: { x: 0.25, y: 0 }, p2: { x: 0.75, y: 1 } },
    minFolds: 3,
    hint: '1/4 と 3/4 の位置を作ろう'
  },
  {
    id: 10,
    name: '4分の3（横）',
    difficulty: Difficulty.MEDIUM,
    target: { p1: { x: 0, y: 0.75 }, p2: { x: 1, y: 0.75 } },
    minFolds: 2,
    hint: '半分に折ってから上辺と折り目を合わせよう'
  },

  // === HARD (4+ folds) ===
  {
    id: 11,
    name: '8分の1の斜線',
    difficulty: Difficulty.HARD,
    target: { p1: { x: 0.125, y: 0 }, p2: { x: 0, y: 0.125 } },
    minFolds: 4,
    hint: '1/8の位置を構成してから繋げよう'
  },
  {
    id: 12,
    name: '複雑な斜線',
    difficulty: Difficulty.HARD,
    target: { p1: { x: 0.25, y: 0 }, p2: { x: 1, y: 0.75 } },
    minFolds: 3,
    hint: '1/4 と 3/4 をそれぞれ作ろう'
  },
  {
    id: 13,
    name: '16分の5',
    difficulty: Difficulty.HARD,
    target: { p1: { x: 0.3125, y: 0 }, p2: { x: 0.3125, y: 1 } },
    minFolds: 4,
    hint: '1/2 → 1/4 → 3/8 → 5/16 の順で構成'
  },
  {
    id: 14,
    name: '対角の4分の1',
    difficulty: Difficulty.HARD,
    target: { p1: { x: 0.5, y: 0 }, p2: { x: 1, y: 0.25 } },
    minFolds: 3,
    hint: '中点と1/4を構成して繋げよう'
  },
  {
    id: 15,
    name: '8分の5の交差線',
    difficulty: Difficulty.HARD,
    target: { p1: { x: 0.625, y: 0 }, p2: { x: 0, y: 0.625 } },
    minFolds: 4,
    hint: '5/8の位置を構成してから2点を通す折りで'
  },

  // === MULTI-TARGET ===
  {
    id: 16,
    name: '十字',
    difficulty: Difficulty.EASY,
    targets: [
      { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
      { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } }
    ],
    minFolds: 2,
    hint: '縦と横に半分ずつ折ろう'
  },
  {
    id: 17,
    name: 'X字',
    difficulty: Difficulty.EASY,
    targets: [
      { p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 } },
      { p1: { x: 0, y: 1 }, p2: { x: 1, y: 0 } }
    ],
    minFolds: 2,
    hint: '2本の対角線を引こう'
  },
  {
    id: 18,
    name: '格子',
    difficulty: Difficulty.MEDIUM,
    targets: [
      { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
      { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } },
      { p1: { x: 0.25, y: 0 }, p2: { x: 0.25, y: 1 } },
      { p1: { x: 0.75, y: 0 }, p2: { x: 0.75, y: 1 } }
    ],
    minFolds: 3,
    hint: '折り重ねを使えば少ない手数で作れる'
  },
  {
    id: 19,
    name: '米印',
    difficulty: Difficulty.HARD,
    targets: [
      { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
      { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } },
      { p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 } },
      { p1: { x: 0, y: 1 }, p2: { x: 1, y: 0 } }
    ],
    minFolds: 3,
    hint: '折り重ねを活用しよう'
  }
];

export function getPuzzlesByDifficulty(difficulty) {
  return PUZZLES.filter(p => p.difficulty === difficulty);
}

export function getPuzzleById(id) {
  return PUZZLES.find(p => p.id === id);
}
