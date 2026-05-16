// test-paper.js

import { Point, Line } from '../js/geometry.js';
import { Paper } from '../js/paper.js';
import { describe, it, assert } from './test-runner.js';

describe('Paper - 初期状態', () => {
  it('4辺がある', () => {
    const p = new Paper();
    assert.equal(p.edges.length, 4);
    assert.equal(p.edgeLines.length, 4);
  });
  it('4角点', () => {
    assert.equal(new Paper().points.length, 4);
  });
  it('折り目0本、折り回数0', () => {
    const p = new Paper();
    assert.equal(p.creases.length, 0);
    assert.equal(p.getFoldCount(), 0);
  });
});

describe('Paper - addCrease', () => {
  it('折り目を追加できる', () => {
    const p = new Paper();
    assert.isTrue(p.addCrease(new Line(1, 0, -0.5)));
    assert.equal(p.creases.length, 1);
    assert.equal(p.getFoldCount(), 1);
  });
  it('同じ線は追加できない', () => {
    const p = new Paper();
    const l = new Line(1, 0, -0.5);
    p.addCrease(l);
    assert.isFalse(p.addCrease(l));
    assert.equal(p.getFoldCount(), 1);
  });
  it('正方形外の線は追加できない', () => {
    assert.isFalse(new Paper().addCrease(new Line(0, 1, -5)));
  });
});

describe('Paper - 折り軸計算 (addCrease しない)', () => {
  it('foldLineToLine 平行: 中線1本', () => {
    const p = new Paper();
    const result = p.foldLineToLine(p.edgeLines[3], p.edgeLines[1]);
    assert.notNull(result);
    assert.equal(result.length, 1);
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldLineToLine 交差: 二等分線候補', () => {
    const p = new Paper();
    const result = p.foldLineToLine(p.edgeLines[0], p.edgeLines[3]);
    assert.ok(Array.isArray(result));
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldLineToLine 同一線は null', () => {
    const p = new Paper();
    assert.isNull(p.foldLineToLine(p.edgeLines[0], p.edgeLines[0]));
  });
  it('foldThroughPoints は Line を返す（addCrease しない）', () => {
    const p = new Paper();
    const l = p.foldThroughPoints(new Point(0, 0), new Point(1, 1));
    assert.notNull(l);
    assert.equal(p.getFoldCount(), 0);
  });
  it('foldPointToPoint 垂直二等分線', () => {
    const p = new Paper();
    const l = p.foldPointToPoint(new Point(0, 0), new Point(1, 0));
    assert.isTrue(l.equals(new Line(1, 0, -0.5)));
  });
});

describe('Paper - performFold (空スタック)', () => {
  it('1本のクリース追加、foldStack に push', () => {
    const p = new Paper();
    const l = new Line(1, 0, -0.5);
    assert.isTrue(p.performFold(l, 1));
    assert.equal(p.creases.length, 1);
    assert.equal(p.foldStack.length, 1);
    assert.equal(p.getFoldCount(), 1);
    assert.isTrue(p.lineExists(l));
  });
});

describe('Paper - performFold (ミラー生成)', () => {
  it('x=0.5 折り後 x=0.25 を折ると x=0.75 もできる', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // 右半分を左に折る
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.25)));
    assert.isTrue(p.lineExists(new Line(1, 0, -0.75)));
    assert.equal(p.foldStack.length, 2);
    assert.equal(p.getFoldCount(), 2);
  });
  it('ミラー生成しても1操作としてカウント', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    const before = p.getFoldCount();
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.equal(p.getFoldCount(), before + 1);
  });
});

describe('Paper - undo', () => {
  it('performFold 後に undo で全クリースが戻る', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.performFold(new Line(1, 0, -0.25), 1);
    p.undo();
    assert.isFalse(p.lineExists(new Line(1, 0, -0.25)));
    assert.isFalse(p.lineExists(new Line(1, 0, -0.75)));
    assert.isTrue(p.lineExists(new Line(1, 0, -0.5)));
    assert.equal(p.foldStack.length, 1);
    assert.equal(p.getFoldCount(), 1);
  });
  it('空状態で undo は false', () => {
    assert.isFalse(new Paper().undo());
  });
});

describe('Paper - unfold 後の再折り', () => {
  it('unfold 後に line-to-line で同じ折りの候補を再取得できる', () => {
    const p = new Paper();
    const cands1 = p.foldLineToLine(p.edgeLines[3], p.edgeLines[1]);
    assert.notNull(cands1);
    assert.equal(cands1.length, 1);
    p.performFold(cands1[0], 1);
    p.unfold();
    // 既に creaseLines に midline があるが、line-to-line は再候補を返すべき
    const cands2 = p.foldLineToLine(p.edgeLines[3], p.edgeLines[1]);
    assert.notNull(cands2);
    assert.equal(cands2.length, 1);
  });

  it('unfold 後に交差ペアの二等分線候補も再取得できる', () => {
    const p = new Paper();
    const cands1 = p.foldLineToLine(p.edgeLines[0], p.edgeLines[3]);
    assert.notNull(cands1);
    assert.ok(cands1.length >= 1);
    p.performFold(cands1[0], 1);
    p.unfold();
    const cands2 = p.foldLineToLine(p.edgeLines[0], p.edgeLines[3]);
    assert.notNull(cands2);
    assert.equal(cands2.length, cands1.length, '候補本数は unfold 前後で同じ');
  });

  it('unfold 後に同じ折りを再実行 → foldStack/foldCount は再増加する', () => {
    const p = new Paper();
    const line = new Line(1, 0, -0.5);
    p.performFold(line, 1);
    p.unfold();
    assert.equal(p.foldStack.length, 0);
    p.performFold(line, 1);
    assert.equal(p.foldStack.length, 1);
    assert.equal(p.getFoldCount(), 2);
  });
});

describe('Paper - unfold', () => {
  it('foldStack を pop するがクリースは残す', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    const creases = p.creases.length;
    const fc = p.getFoldCount();
    assert.isTrue(p.unfold());
    assert.equal(p.foldStack.length, 0);
    assert.equal(p.creases.length, creases);
    assert.equal(p.getFoldCount(), fc);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.5)));
  });
  it('空スタックで unfold は false', () => {
    assert.isFalse(new Paper().unfold());
  });
  it('unfold 後の performFold はミラー生成しない', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.unfold();
    p.performFold(new Line(1, 0, -0.25), 1);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.25)));
    assert.isFalse(p.lineExists(new Line(1, 0, -0.75)));
  });
  it('unfold 後の undo で foldStack が長くならない', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.performFold(new Line(1, 0, -0.25), 1);
    p.unfold();
    p.unfold();
    assert.equal(p.foldStack.length, 0);
    p.undo();
    assert.equal(p.foldStack.length, 0);
  });
});

describe('Paper - matchesTarget / reset', () => {
  it('辺がターゲットとマッチ', () => {
    assert.isTrue(new Paper().matchesTarget(new Line(0, 1, 0)));
  });
  it('reset で初期状態に戻る', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.reset();
    assert.equal(p.creases.length, 0);
    assert.equal(p.foldStack.length, 0);
    assert.equal(p.getFoldCount(), 0);
    assert.equal(p.points.length, 4);
  });
});

describe('Paper - getDisplayables (はみ出した点を含む表示位置)', () => {
  it('foldStack 空: 全点・全セグメントが原紙位置と同じ disp を返す', () => {
    const p = new Paper();
    const d = p.getDisplayables();
    assert.equal(d.points.length, 4);
    for (const { orig, disp } of d.points) {
      assert.ok(Math.abs(orig.x - disp.x) < 1e-9 && Math.abs(orig.y - disp.y) < 1e-9);
    }
    // 4 辺セグメントがリージョン1つから出てくる
    assert.equal(d.segments.length, 4);
  });

  it('y=0.3 で foldSide=1 折り後、上半分が単位正方形外 (y<0) に出る', () => {
    const p = new Paper();
    p.performFold(new Line(0, 1, -0.3), 1); // 正側 y>0.3 が折られて反射 → y<0.3 へ
    const d = p.getDisplayables();
    // 元の (0,1) は折られた領域に属する → disp は (0, 0.3-(1-0.3)) = (0, -0.4)
    const out01 = d.points.find(x => x.orig.x === 0 && x.orig.y === 1);
    assert.notNull(out01);
    assert.ok(Math.abs(out01.disp.x - 0) < 1e-7);
    assert.ok(Math.abs(out01.disp.y - (-0.4)) < 1e-7);

    // 元の (1,1) も同様に (1, -0.4)
    const out11 = d.points.find(x => x.orig.x === 1 && x.orig.y === 1);
    assert.notNull(out11);
    assert.ok(Math.abs(out11.disp.y - (-0.4)) < 1e-7);
  });

  it('折られていない静的領域の点は disp が原紙位置と一致', () => {
    const p = new Paper();
    p.performFold(new Line(0, 1, -0.3), 1);
    const d = p.getDisplayables();
    // (0,0) は静的領域 (y<0.3) に属する → disp = orig
    const stays = d.points.find(x => x.orig.x === 0 && x.orig.y === 0 &&
                                       Math.abs(x.disp.x - 0) < 1e-9 && Math.abs(x.disp.y - 0) < 1e-9);
    assert.notNull(stays);
  });

  it('境界上の点は両領域にエントリができる', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // x=0.5 で右が折られる
    const d = p.getDisplayables();
    // 折り目上の点 (0.5, 0) は両領域の境界上 → 両方に出る
    const halfBottom = d.points.filter(x =>
      Math.abs(x.orig.x - 0.5) < 1e-9 && Math.abs(x.orig.y - 0) < 1e-9);
    assert.equal(halfBottom.length, 2);
  });
});

describe('Paper - matchesTarget セグメント被覆判定', () => {
  it('単一の全長クリースが target を被覆する', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // x=0.5
    assert.isTrue(p.matchesTarget(new Line(1, 0, -0.5)));
  });

  it('部分クリースのみだと未被覆 (h1 バグ回帰)', () => {
    // (0,1)→(1,0) で対角線 y=x を折り、その状態で (1,1)→(1,0) を折ると
    // y=0.5 と x=0.5 の line は記録されるが、それぞれ半分しかセグメントが無い
    const p = new Paper();
    const l1 = p.foldPointToPoint(new Point(0, 1), new Point(1, 0));
    p.performFold(l1, -1); // 左上が下右へ折られる
    const l2 = p.foldPointToPoint(new Point(1, 1), new Point(1, 0));
    p.performFold(l2, 1);

    // 対角線は full
    const diag = new Line(1, -1, 0);
    assert.isTrue(p.matchesTarget(diag));

    // x=0.5, y=0.5 は半分のみで未被覆
    assert.isFalse(p.matchesTarget(new Line(1, 0, -0.5)));
    assert.isFalse(p.matchesTarget(new Line(0, 1, -0.5)));
  });

  it('複数の半分セグメントが結合して target を被覆できる (m1 十字)', () => {
    // line-to-line で midline x=0.5 を折る → static + folded から各半分が y=0.5 上にできる
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // 縦 midline
    p.performFold(new Line(0, 1, -0.5), 1); // 横 midline (折り後の状態で実行)
    // 縦は1回目で full、横は半分2つで full coverage されるはず
    assert.isTrue(p.matchesTarget(new Line(1, 0, -0.5)));
    assert.isTrue(p.matchesTarget(new Line(0, 1, -0.5)));
  });

  it('単位正方形外の target は false', () => {
    const p = new Paper();
    assert.isFalse(p.matchesTarget(new Line(1, 0, -2)));
  });
});

describe('Paper - canFold', () => {
  it('foldStack 空: 単位正方形を横切る line は true', () => {
    const p = new Paper();
    assert.isTrue(p.canFold(new Line(1, 0, -0.5)));
  });
  it('foldStack 空: 単位正方形外の line は false', () => {
    const p = new Paper();
    assert.isFalse(p.canFold(new Line(1, 0, -2)));
  });
  it('折り後: 残った物理形状を横切る line は true', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // 右半分が左半分に折られる (foldSide=1 で正側=右が折る)
    // 残る物理形状は左半分 [0, 0.5] か、折り重なって右半分が左に来た状態
    // x=0.25 は左半分を横切る
    assert.isTrue(p.canFold(new Line(1, 0, -0.25)));
  });
  it('折り後: 物理形状の外を横切る line は false', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1); // 右半分が折り畳まれて左に
    // 物理的な紙は左半分のみ。x=0.75 は左半分の外なので折れない
    assert.isFalse(p.canFold(new Line(1, 0, -0.75)));
  });
});

describe('Paper - foldLineToLine + canFold 絞り込み（3クリック削減）', () => {
  // 2回折り畳んだ後、2つの折り目軸の二等分線候補のうち
  // 現在の紙形状を横切るのが1本だけになるケースを確認する。
  // UI では canFold フィルタを掛けることで3クリックを2クリックに削減できる。
  it('2段折り後: 折り目軸どうしの bisector 候補は2本だが canFold を通るのは1本', () => {
    const p = new Paper();
    // fold1: x=0.5 軸で正側(右半分)を左に折る → 物理形状: x∈[0,0.5]
    p.performFold(new Line(1, 0, -0.5), 1);
    // fold2: y=0.5 軸で正側(上半分)を下に折る → 物理形状: x∈[0,0.5], y∈[0,0.5]
    p.performFold(new Line(0, 1, -0.5), 1);

    // 2つの折り目軸を l1=y=0.5, l2=x=0.5 として二等分線候補を取得
    // → 交差する2直線なので候補は2本: y=x と x+y=1
    const cands = p.foldLineToLine(new Line(0, 1, -0.5), new Line(1, 0, -0.5));
    assert.notNull(cands);
    assert.equal(cands.length, 2, '元の候補は2本');

    // canFold フィルタ: x+y=1 は物理形状の隅に接するだけ → false
    //                  y=x   は物理形状を対角に横断 → true
    const validCands = cands.filter(c => p.canFold(c));
    assert.equal(validCands.length, 1, 'canFold を通る候補は1本のみ');
  });

  it('2段折り後: canFold を通る候補の origIdx が元リストの正しい位置を指す', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    p.performFold(new Line(0, 1, -0.5), 1);
    const cands = p.foldLineToLine(new Line(0, 1, -0.5), new Line(1, 0, -0.5));
    const validCands = cands.filter(c => p.canFold(c));
    assert.equal(validCands.length, 1);
    const origIdx = cands.indexOf(validCands[0]);
    assert.ok(origIdx >= 0, '有効候補は元リストに存在する');
    // import 時に同じ index で再現できることを確認
    const p2 = new Paper();
    p2.importFoldStack(
      `L 1,0,-1/2 1;L 0,1,-1/2 1;ll 0,1,-1/2 1,0,-1/2 ${origIdx} 1`
    );
    // 3つ目の fold が apply されていれば foldCount === 3
    assert.equal(p2.getFoldCount(), 3, 'import で origIdx の fold が再現できる');
  });
});

describe('Paper - performFold per-region クリッピング', () => {
  it('foldStack 非空時、pre-image はリージョンポリゴンでクリップされる', () => {
    // h1 シーケンス: 対角線 y=x → 横 y=0.5
    const p = new Paper();
    const l1 = p.foldPointToPoint(new Point(0, 1), new Point(1, 0));
    p.performFold(l1, -1);
    const l2 = p.foldPointToPoint(new Point(1, 1), new Point(1, 0));
    p.performFold(l2, 1);
    // creases: 対角線 + y=0.5 の半分 + x=0.5 の半分 = 計3
    assert.equal(p.creases.length, 3);
    // どのセグメントも単位正方形の半分以下の長さ (対角線除く)
    let foundHalfYHalf = false, foundHalfXHalf = false;
    for (let i = 0; i < p.creaseLines.length; i++) {
      const line = p.creaseLines[i];
      const seg = p.creases[i];
      const len = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y);
      if (line.equals(new Line(0, 1, -0.5))) {
        // y=0.5 の半分
        assert.ok(Math.abs(len - 0.5) < 1e-7, 'y=0.5 segment length should be 0.5');
        foundHalfYHalf = true;
      }
      if (line.equals(new Line(1, 0, -0.5))) {
        assert.ok(Math.abs(len - 0.5) < 1e-7, 'x=0.5 segment length should be 0.5');
        foundHalfXHalf = true;
      }
    }
    assert.isTrue(foundHalfYHalf);
    assert.isTrue(foundHalfXHalf);
  });
});

describe('Paper - export/import foldStack 往復', () => {
  it('空の foldStack', () => {
    const p = new Paper();
    assert.equal(p.exportFoldStack(), '');
    const r = p.importFoldStack('');
    assert.isTrue(r.ok);
    assert.equal(r.applied, 0);
  });
  it('gesture なし(performFold 直呼び) は L フォールバック形式で出力', () => {
    const p = new Paper();
    p.performFold(new Line(1, 0, -0.5), 1);
    const exported = p.exportFoldStack();
    assert.ok(exported.startsWith('L '), `expected starts with "L ", got: ${exported}`);
  });
  it('gesture 付き(pp) は分数形式で出力', () => {
    const p = new Paper();
    const l = p.foldPointToPoint(new Point(0, 0), new Point(1, 0));
    p.performFold(l, 1, { type: 'pp', p1: { x: 0, y: 0 }, p2: { x: 1, y: 0 } });
    const exported = p.exportFoldStack();
    assert.equal(exported, 'pp 0,0 1,0 1');
  });
  it('gesture 付き(tp) は分数形式で出力', () => {
    const p = new Paper();
    const l = p.foldThroughPoints(new Point(0, 0), new Point(1, 1));
    p.performFold(l, -1, { type: 'tp', p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 } });
    const exported = p.exportFoldStack();
    assert.equal(exported, 'tp 0,0 1,1 -1');
  });
  it('小数点座標も分数として出力 (1/2 など)', () => {
    const p = new Paper();
    const l = p.foldPointToPoint(new Point(0.5, 0), new Point(0.5, 1));
    p.performFold(l, 1, { type: 'pp', p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } });
    const exported = p.exportFoldStack();
    assert.equal(exported, 'pp 1/2,0 1/2,1 1');
  });
  it('単一エントリ(L)の往復で同じ文字列を再現', () => {
    const p1 = new Paper();
    p1.performFold(new Line(1, 0, -0.5), 1);
    const exported = p1.exportFoldStack();
    const p2 = new Paper();
    const r = p2.importFoldStack(exported);
    assert.isTrue(r.ok);
    assert.equal(r.applied, 1);
    assert.equal(p2.exportFoldStack(), exported);
    assert.equal(p2.foldStack.length, 1);
  });
  it('複数エントリ + foldSide 違いの往復', () => {
    const p1 = new Paper();
    p1.performFold(new Line(1, 0, -0.5), 1);
    p1.performFold(new Line(0, 1, -0.5), -1);
    const exported = p1.exportFoldStack();
    const p2 = new Paper();
    const r = p2.importFoldStack(exported);
    assert.isTrue(r.ok);
    assert.equal(r.applied, 2);
    assert.equal(p2.exportFoldStack(), exported);
    assert.equal(p2.foldStack[0].foldSide, 1);
    assert.equal(p2.foldStack[1].foldSide, -1);
  });
  it('h1 バグシーケンスを gesture 付きで往復、target 判定不変', () => {
    const p1 = new Paper();
    const l1 = p1.foldPointToPoint(new Point(0, 1), new Point(1, 0));
    p1.performFold(l1, -1, { type: 'pp', p1: { x: 0, y: 1 }, p2: { x: 1, y: 0 } });
    const l2 = p1.foldPointToPoint(new Point(1, 1), new Point(1, 0));
    p1.performFold(l2, 1, { type: 'pp', p1: { x: 1, y: 1 }, p2: { x: 1, y: 0 } });
    const exported = p1.exportFoldStack();
    // 全て分数/整数で、小数なし
    assert.isFalse(/\d\.\d/.test(exported), `should be rational only: ${exported}`);

    const p2 = new Paper();
    p2.importFoldStack(exported);
    assert.isTrue(p2.matchesTarget(new Line(1, -1, 0)));
    assert.isFalse(p2.matchesTarget(new Line(1, 0, -0.5)));
    assert.isFalse(p2.matchesTarget(new Line(0, 1, -0.5)));
  });
  it('旧形式 (a,b,c,foldSide) も読める', () => {
    const p = new Paper();
    const r = p.importFoldStack('1,0,-0.5,1');
    assert.isTrue(r.ok);
    assert.equal(r.applied, 1);
    assert.isTrue(p.lineExists(new Line(1, 0, -0.5)));
  });
  it('不正な入力はエラー報告', () => {
    const p = new Paper();
    const r = p.importFoldStack('foo bar baz');
    assert.isFalse(r.ok);
    assert.ok(typeof r.error === 'string');
  });
  it('replay: pp 座標は disp 扱いされる (折り後でも与えた値の perp bisector)', () => {
    const p = new Paper();
    // まず対角線で1段折る
    p.importFoldStack('pp 0,1 1,0 -1');
    // 続いて gesture pp (0,0.5) (0.5,1) を追加
    // import は与えた座標を「disp」として解釈し、それらの perp bisector を fold line とする
    const r = p.importFoldStack('pp 0,1 1,0 -1;pp 0,0.5 0.5,1 1');
    assert.isTrue(r.ok);
    const fold2 = p.foldStack[1].line;
    // perp bisector of (0, 0.5) と (0.5, 1):
    //   midpoint (0.25, 0.75), normal (0.5, 0.5), normalize → a=b=1/√2, c=-1/√2
    assert.ok(Math.abs(fold2.a - 0.70710678) < 1e-6, `a: ${fold2.a}`);
    assert.ok(Math.abs(fold2.b - 0.70710678) < 1e-6, `b: ${fold2.b}`);
    assert.ok(Math.abs(fold2.c - (-0.70710678)) < 1e-6, `c: ${fold2.c}`);
  });

  it('ll の入力線が無理数のとき √2/2 形式で出力される', () => {
    // 45° 線 (a=b=√2/2, c=-√2/4) を l1 として ll ジェスチャに直接渡す
    const p1 = new Paper();
    const line45   = new Line(Math.SQRT2/2, Math.SQRT2/2, -Math.SQRT2/4); // x+y=0.5
    const lineHalf = new Line(0, 1, -0.5);                                 // y=0.5
    const cands = p1.foldLineToLine(line45, lineHalf);
    assert.ok(cands && cands.length > 0);
    p1.performFold(cands[0], 1, {
      type: 'll',
      l1: { a: line45.a, b: line45.b, c: line45.c },
      l2: { a: lineHalf.a, b: lineHalf.b, c: lineHalf.c },
      idx: 0
    });
    const exported = p1.exportFoldStack();
    // l1 が無理数なので √ 表記が含まれる
    assert.ok(exported.includes('√'), `should contain √ notation, got: ${exported}`);
    // 小数が含まれないこと
    assert.isFalse(/\d\.\d/.test(exported), `should not contain decimals, got: ${exported}`);
    // import して fold line が一致すること（往復）
    const p2 = new Paper();
    const r = p2.importFoldStack(exported);
    assert.isTrue(r.ok, `import failed: ${r.error}`);
    assert.ok(Math.abs(p2.foldStack[0].line.a - cands[0].a) < 1e-9, `a: ${p2.foldStack[0].line.a}`);
    assert.ok(Math.abs(p2.foldStack[0].line.b - cands[0].b) < 1e-9, `b: ${p2.foldStack[0].line.b}`);
    assert.ok(Math.abs(p2.foldStack[0].line.c - cands[0].c) < 1e-9, `c: ${p2.foldStack[0].line.c}`);
  });

  it('ユーザー報告の4折りシーケンスが √ 表記で往復できる', () => {
    // 3折り後、2折り目が作った45°線を l1 に使う4折り目を追加
    const p1 = new Paper();
    p1.importFoldStack('ll 0,1,-1 0,1,0 0 1;ll 1,0,0 0,1,-1/2 0 -1;ll 1,0,-1 1,0,-1/2 0 1');
    // fold2 の折り線（45° = √2 係数）を l1 に使って4折り目を追加
    const line45   = p1.foldStack[1].line;     // √2/2, √2/2, -√2/4
    const lineHalf = new Line(0, 1, -0.5);     // y=0.5
    const cands = p1.foldLineToLine(line45, lineHalf);
    assert.ok(cands && cands.length > 0);
    p1.performFold(cands[0], -1, {
      type: 'll',
      l1: { a: line45.a, b: line45.b, c: line45.c },
      l2: { a: lineHalf.a, b: lineHalf.b, c: lineHalf.c },
      idx: 0
    });
    const exported = p1.exportFoldStack();
    assert.ok(exported.includes('√'), `should contain √, got: ${exported}`);
    assert.isFalse(/\d\.\d/.test(exported), `should have no decimals: ${exported}`);
    // import して全fold lineが一致
    const p2 = new Paper();
    const r = p2.importFoldStack(exported);
    assert.isTrue(r.ok, `re-import failed: ${r.error}`);
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(p1.foldStack[i].line.a - p2.foldStack[i].line.a) < 1e-9, `fold${i}.a`);
      assert.ok(Math.abs(p1.foldStack[i].line.c - p2.foldStack[i].line.c) < 1e-9, `fold${i}.c`);
    }
  });

  it('ll gesture (辺合わせ) の往復', () => {
    const p1 = new Paper();
    const cands = p1.foldLineToLine(p1.edgeLines[3], p1.edgeLines[1]);
    p1.performFold(cands[0], 1, {
      type: 'll',
      l1: { a: p1.edgeLines[3].a, b: p1.edgeLines[3].b, c: p1.edgeLines[3].c },
      l2: { a: p1.edgeLines[1].a, b: p1.edgeLines[1].b, c: p1.edgeLines[1].c },
      idx: 0
    });
    const exported = p1.exportFoldStack();
    assert.ok(exported.startsWith('ll '));
    const p2 = new Paper();
    const r = p2.importFoldStack(exported);
    assert.isTrue(r.ok);
    assert.equal(p2.exportFoldStack(), exported);
  });
});
