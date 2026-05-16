// renderer3d.js - Three.js による3D折り紙レンダラ
// v2 ミニマル実装：折り畳み状態の静的表示 + 折りアニメーション

import * as THREE from 'three';
import { splitPolygonAlongLine, computeFoldedRegions } from './split-geometry.js';

const PAPER_FRONT    = 0xfef9e7; // クリーム（表）
const PAPER_BACK     = 0xb94f5e; // 濃いローズ（裏）— 表との区別を明確に
const CREASE_DEFAULT = 0x999999; // 通常折り目
const CREASE_ACTIVE  = 0x3b82f6; // 最新折り目（青）
const TARGET_MATCHED = 0x22aa44; // 達成済みターゲット
const TARGET_PENDING = 0xdd3333; // 未達成ターゲット
const LAYER_Z = 0.002;           // レイヤー間の z オフセット

export class Renderer3D {
  constructor(container) {
    this.container = container;
    this.isAnimating = false;
    this.animationId = null;

    this.scene = new THREE.Scene();
    this.paperGroup = new THREE.Group();
    this.lineGroup = new THREE.Group();
    this.scene.add(this.paperGroup);
    this.scene.add(this.lineGroup);

    // Lights
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dir = new THREE.DirectionalLight(0xffffff, 0.6);
    dir.position.set(1, 1, 3);
    this.scene.add(dir);

    // Orthographic camera centered on (0.5, 0.5)
    this.camera = new THREE.OrthographicCamera(-0.7, 0.7, 0.7, -0.7, 0.1, 100);
    this.camera.position.set(0.5, 0.5, 2);
    this.camera.lookAt(0.5, 0.5, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setClearColor(0xf4efe4, 1);
    container.appendChild(this.renderer.domElement);

    this.resize();
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const size = Math.min(rect.width, rect.height);
    if (size <= 0) return;
    this.renderer.setSize(size, size);
    this.size = size;
    this._applyViewBounds(this._lastBounds || { minX: 0, minY: 0, maxX: 1, maxY: 1 });
    this._draw();
  }

  // 2D の _px と一致するスケールでカメラ frustum を設定
  // viewBounds の中心にカメラを置き、長辺を size - 2*pad px に収める
  _applyViewBounds(b) {
    this._lastBounds = b;
    const size = this.size || Math.min(this.container.clientWidth, this.container.clientHeight);
    if (!size || size <= 0) return;
    const pad = 20;
    const w = b.maxX - b.minX, h = b.maxY - b.minY;
    const max = Math.max(w, h);
    // 2D _px と同等: scale = (size - 2*pad) / max  → world unit per ピクセル
    // frustum half = canvas半分 / scale (world units)
    const half = max * size / (2 * (size - 2 * pad));
    this.camera.left = -half;
    this.camera.right = half;
    this.camera.top = half;
    this.camera.bottom = -half;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    this.camera.position.set(cx, cy, 2);
    this.camera.lookAt(cx, cy, 0);
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this._cancel();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }

  _cancel() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.animationId = null;
    this.isAnimating = false;
  }

  _draw() {
    this.renderer.render(this.scene, this.camera);
  }

  // === メッシュ構築 ===

  _clearGroup(group) {
    while (group.children.length > 0) {
      const c = group.children[0];
      c.geometry?.dispose();
      c.material?.dispose();
      group.remove(c);
    }
  }

  // 凸多角形 → BufferGeometry（fan triangulation）
  _polyGeometry(verts) {
    const geom = new THREE.BufferGeometry();
    if (verts.length < 3) return geom;
    const positions = new Float32Array(verts.length * 3);
    for (let i = 0; i < verts.length; i++) {
      positions[i * 3] = verts[i].x;
      positions[i * 3 + 1] = verts[i].y;
      positions[i * 3 + 2] = 0;
    }
    const indices = [];
    for (let i = 1; i < verts.length - 1; i++) indices.push(0, i, i + 1);
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  // 16進カラーを t 倍暗くする（0≤t≤1）
  _darken(hex, t) {
    const r = Math.round(((hex >> 16) & 0xff) * (1 - t));
    const g = Math.round(((hex >> 8)  & 0xff) * (1 - t));
    const b = Math.round((hex & 0xff) * (1 - t));
    return (r << 16) | (g << 8) | b;
  }

  // 表・裏の Mesh を2枚作る
  // layerIndex / totalLayers: 下層ほど暗く（重なりの視覚化）
  _meshPair(geom, flipped = false, layerIndex = 0, totalLayers = 1) {
    // 下層ほど最大 15% 暗くする
    const shadow = totalLayers > 1 ? 0.15 * (1 - layerIndex / (totalLayers - 1)) : 0;
    const frontBase = flipped ? PAPER_BACK : PAPER_FRONT;
    const backBase  = flipped ? PAPER_FRONT : PAPER_BACK;
    const mf = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({
      color: this._darken(frontBase, shadow), side: THREE.FrontSide, roughness: 0.8
    }));
    const mb = new THREE.Mesh(geom.clone(), new THREE.MeshStandardMaterial({
      color: this._darken(backBase, shadow), side: THREE.BackSide, roughness: 0.8
    }));
    return [mf, mb];
  }

  // regionCount: 現在のレイヤー数（線をその上に描くため）
  _rebuildLines(paper, targetSegs, matched, regionCount = 1) {
    this._clearGroup(this.lineGroup);
    // 紙の全レイヤーの上に線を描く
    const topZ    = (regionCount + 1) * LAYER_Z;
    const activeZ = topZ + 0.001; // 最新折り目はさらに上
    const targetZ = topZ + 0.002; // ターゲット線は最前面

    // 最新の折り目（foldStack の末尾）
    const activeEntry = paper.foldStack.length > 0
      ? paper.foldStack[paper.foldStack.length - 1] : null;

    const add = (p1, p2, color, dashed = false, z = topZ) => {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(p1.x, p1.y, z),
        new THREE.Vector3(p2.x, p2.y, z)
      ]);
      const mat = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.05, gapSize: 0.03 })
        : new THREE.LineBasicMaterial({ color });
      const ln = new THREE.Line(g, mat);
      if (dashed) ln.computeLineDistances();
      this.lineGroup.add(ln);
    };

    // getDisplayables() で表示座標のセグメントを取得
    // → 折り畳まれた後も crease が正しい表示位置に描かれる
    const disp = paper.getDisplayables();
    for (const { line, disp: ds } of disp.segments) {
      const isEdge = paper.edgeLines.some(el => el.equals(line));
      if (isEdge) {
        add(ds.p1, ds.p2, 0x333333);
      } else {
        const isActive = activeEntry && line.equals(activeEntry.line);
        add(ds.p1, ds.p2,
          isActive ? CREASE_ACTIVE : CREASE_DEFAULT,
          false,
          isActive ? activeZ : topZ);
      }
    }

    // ターゲット線
    if (targetSegs) {
      for (let i = 0; i < targetSegs.length; i++) {
        const seg = targetSegs[i];
        if (!seg) continue;
        const col = matched?.[i] ? TARGET_MATCHED : TARGET_PENDING;
        add(seg.p1, seg.p2, col, !matched?.[i], targetZ);
      }
    }
  }

  // === 描画API ===

  // 折り畳み無し or 折り畳み済みの静的表示
  render(paper, targetSegs, matched) {
    this._cancel();
    this._clearGroup(this.paperGroup);
    this._applyViewBounds(paper.getViewBounds());
    const regions = computeFoldedRegions(paper.foldStack);
    for (let i = 0; i < regions.length; i++) {
      const g = this._polyGeometry(regions[i].verts);
      if (!g.attributes.position) continue;
      for (const m of this._meshPair(g, regions[i].flipped, i, regions.length)) {
        m.position.z = i * LAYER_Z;
        this.paperGroup.add(m);
      }
    }
    this._rebuildLines(paper, targetSegs, matched, regions.length);
    this._draw();
  }

  // === 折りアニメーション ===
  //
  // 入力:
  //   foldSeg: 折り軸の線分 (p1, p2 は Point)
  //   foldLine: 折り軸の Line ({a, b, c})
  //   paper: foldStack が **新しい折りを追加する前の** 状態
  //   foldSide: +1 = 正側を折る, -1 = 負側を折る
  //   stayFolded: true なら 0→π で止まる, false なら 0→π→0
  //
  // 内部処理:
  //   1. 現在の foldStack から リージョン群を計算
  //   2. 各リージョンを foldLine で分割 → static/fold
  //   3. static は paperGroup に追加（既存の z-stack 位置）
  //   4. fold は pivotGroup に追加（軸中点周りに回転）
  //   5. requestAnimationFrame で angle を更新
  async animateFold(foldSeg, foldLine, paper, targetSegs, matched,
                    { foldSide = 1, stayFolded = true, duration = 500 } = {}) {
    if (this.isAnimating) return;
    this.isAnimating = true;
    this._clearGroup(this.paperGroup);
    const regions0 = computeFoldedRegions(paper.foldStack);
    this._rebuildLines(paper, targetSegs, matched, regions0.length);

    // アニメ前/後の両方の bounds を計算し、union を表示範囲に使う
    const preBounds = paper.getViewBounds();
    paper.foldStack.push({ line: foldLine, foldSide });
    const postBounds = paper.getViewBounds();
    paper.foldStack.pop();
    const unionBounds = {
      minX: Math.min(preBounds.minX, postBounds.minX),
      minY: Math.min(preBounds.minY, postBounds.minY),
      maxX: Math.max(preBounds.maxX, postBounds.maxX),
      maxY: Math.max(preBounds.maxY, postBounds.maxY)
    };
    this._applyViewBounds(unionBounds);

    const regions = computeFoldedRegions(paper.foldStack);

    // 折り軸の幾何情報
    const p1 = new THREE.Vector3(foldSeg.p1.x, foldSeg.p1.y, 0);
    const p2 = new THREE.Vector3(foldSeg.p2.x, foldSeg.p2.y, 0);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const axis = p2.clone().sub(p1).normalize();

    const pivot = new THREE.Group();
    pivot.position.copy(mid);

    const foldMeshes = []; // [{ geom, flipped }]
    const foldVertsAll = [];

    for (let i = 0; i < regions.length; i++) {
      const r = regions[i];
      const { pos, neg } = splitPolygonAlongLine(r.verts, foldLine);
      const staticPoly = foldSide === 1 ? neg : pos;
      const foldPoly = foldSide === 1 ? pos : neg;

      if (staticPoly.length >= 3) {
        const g = this._polyGeometry(staticPoly);
        if (g.attributes.position) {
          for (const m of this._meshPair(g, r.flipped, i, regions.length)) {
            m.position.z = i * LAYER_Z;
            this.paperGroup.add(m);
          }
        }
      }
      if (foldPoly.length >= 3) {
        foldMeshes.push({ geom: this._polyGeometry(foldPoly), flipped: r.flipped, origIndex: i });
        foldVertsAll.push(...foldPoly);
      }
    }

    // 折られる層は順序が反転する（物理的に裏返る）
    foldMeshes.reverse();
    for (let j = 0; j < foldMeshes.length; j++) {
      const { geom, flipped, origIndex } = foldMeshes[j];
      if (!geom.attributes.position) continue;
      for (const m of this._meshPair(geom, flipped, origIndex, regions.length)) {
        m.position.z = (regions.length + j) * LAYER_Z;
        m.position.sub(mid);
        pivot.add(m);
      }
    }
    this.paperGroup.add(pivot);

    // 回転方向: fold 領域の重心が軸のどちら側か
    const rotSign = this._rotSign(axis, foldVertsAll, mid);

    return new Promise(resolve => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min((now - start) / duration, 1);
        const angle = stayFolded
          ? (1 - Math.pow(1 - t, 2)) * Math.PI     // ease-out 0→π
          : Math.sin(t * Math.PI) * Math.PI;       // 0→π→0
        pivot.rotation.set(0, 0, 0);
        pivot.rotateOnAxis(axis, rotSign * angle);
        this._draw();
        if (t < 1) {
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

  _rotSign(axis, foldVerts, mid) {
    if (foldVerts.length === 0) return 1;
    let cx = 0, cy = 0;
    for (const v of foldVerts) { cx += v.x; cy += v.y; }
    cx /= foldVerts.length; cy /= foldVerts.length;
    const to = new THREE.Vector3(cx - mid.x, cy - mid.y, 0);
    const cross = new THREE.Vector3().crossVectors(axis, to);
    return cross.z > 0 ? 1 : -1;
  }
}
