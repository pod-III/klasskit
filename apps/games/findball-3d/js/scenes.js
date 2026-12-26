/**
 * Magic Cups 3D — Shared Tabletop Slab & 6 Static Lively Diorama Scenes
 * Bright, clean flat-vector props inspired by legacy bg-1..bg-6.
 * Zero ambient animation — crisp static silhouettes framing the cups cleanly.
 */
import * as THREE from 'three';
import { SCENE_THEMES, TABLE_METRICS } from './config.js';

function makePottedPlant(kit, x, y, z, parent, scale = 1, potColor = '#E3835B') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Turned terracotta pot
  const potPts = [
    [0.24, 0],
    [0.32, 0.42],
    [0.35, 0.46],
    [0.35, 0.56],
    [0.28, 0.56]
  ];
  kit.makeLathe(potPts, 18, potColor, 0, 0, 0, g);
  kit.makeCyl(0.28, 0.28, 0.04, 16, '#7C5846', 0, 0.50, 0, g, { noEdge: true });

  // Pointed curved flat leaf blades
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.18, 0.22, 0, 0.66);
  leafShape.quadraticCurveTo(-0.18, 0.22, 0, 0);
  const leafCols = ['#6DA84F', '#84BA5A', '#569140', '#9BC150'];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leaf = kit.makeExtrude(leafShape, 0.025, 0, leafCols[i % leafCols.length], 0, 0.52, 0, g, { center: false });
    leaf.rotation.y = a;
    leaf.rotation.x = 0.42 + (i % 2) * 0.18;
  }
  parent.add(g);
  return g;
}

function makeBookRow(kit, x, y, z, parent, colors, w = 0.14, h = 0.56, d = 0.34) {
  let cx = x;
  colors.forEach((col, i) => {
    const bh = h + ((i * 7) % 3) * 0.05;
    kit.makeBox(w, bh, d, col, cx + w / 2, y + bh / 2, z, parent);
    cx += w + 0.02;
  });
}

function makeParkTree(kit, x, y, z, parent, scale = 1, canopyCol = '#6DA84F') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Flared trunk
  kit.makeLathe(
    [[0.46, 0], [0.28, 0.7], [0.24, 2.2], [0.22, 3.0]],
    14,
    '#9B6B47',
    0,
    0,
    0,
    g
  );
  // Spreading branches
  kit.makeTube([[0.05, 2.1, 0], [-0.85, 3.0, 0.2]], 0.11, 8, 6, '#9B6B47', g);
  kit.makeTube([[0.05, 2.3, 0], [0.9, 3.1, -0.15]], 0.11, 8, 6, '#9B6B47', g);

  // Layered canopies
  kit.makeSphere(1.35, canopyCol, 0, 3.7, 0, g, { scale: [1.18, 0.85, 0.92], segs: 16 });
  kit.makeSphere(1.02, '#82BC59', -0.95, 3.3, 0.25, g, { scale: [1.05, 0.82, 0.88], segs: 14 });
  kit.makeSphere(0.96, '#5D9943', 0.96, 3.25, -0.15, g, { scale: [1.04, 0.80, 0.86], segs: 14 });
  kit.makeSphere(0.76, '#9BC150', 0.1, 4.35, 0.25, g, { scale: [1.1, 0.72, 0.8], segs: 14, noEdge: true });
  parent.add(g);
  return g;
}

function buildClassroomScene(group, kit, texLib, sideX) {
  // Back wall & sky-blue wainscoting
  kit.makeBox(48, 12, 0.35, '#F2ECDC', 0, 3.2, -5.8, group, { noEdge: true, castShadow: false, receiveShadow: true, roughness: 0.92 });
  kit.makeBox(48, 2.3, 0.42, '#99BED1', 0, -1.35, -5.75, group, { noEdge: true, castShadow: false, receiveShadow: true, roughness: 0.85 });
  // Wood wainscot cap trim
  kit.makeBox(48, 0.14, 0.46, '#C8A57E', 0, -0.16, -5.72, group);

  // Hero green chalkboard framed in warm oak (lowered slightly so clock stays 100% framed)
  kit.makeBox(7.0, 3.05, 0.22, '#B68556', 0, 1.98, -5.52, group, { strongEdge: true });
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.58, 2.65),
    kit.mat('#FFFFFF', { map: texLib.chalkboardTex(false) })
  );
  board.position.set(0, 1.98, -5.38);
  board.raycast = () => {};
  group.add(board);
  // Chalk tray + chalk sticks + blue eraser
  kit.makeBox(7.05, 0.16, 0.42, '#B68556', 0, 0.42, -5.36, group);
  kit.makeBox(0.32, 0.06, 0.07, '#FBFBF8', -1.2, 0.53, -5.32, group, { noEdge: true });
  kit.makeBox(0.28, 0.06, 0.07, '#F2B5C1', 0.45, 0.53, -5.32, group, { noEdge: true });
  kit.makeBox(0.54, 0.12, 0.22, '#698EB5', 1.35, 0.56, -5.32, group);

  // Round wall clock centered cleanly above board
  kit.makeCyl(0.48, 0.48, 0.14, 24, '#6A97BA', 0, 3.68, -5.38, group).rotation.x = Math.PI / 2;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.40, 24),
    kit.mat('#FFFFFF', { map: texLib.wallClockTex() })
  );
  clockFace.position.set(0, 3.68, -5.29);
  clockFace.raycast = () => {};
  group.add(clockFace);

  // Left poster ("Be Kind / Be Curious / Be You!") with Slate-Blue backing offset
  kit.makeBox(1.92, 2.38, 0.08, '#5A6B9C', -sideX + 0.08, 2.48, -5.56, group, { noEdge: true });
  kit.makeBox(1.88, 2.34, 0.1, '#FFFFFF', -sideX, 2.54, -5.48, group);
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(1.74, 2.18),
    kit.mat('#FFFFFF', { map: texLib.posterTex('kind') })
  );
  poster.position.set(-sideX, 2.54, -5.42);
  poster.raycast = () => {};
  group.add(poster);

  // Left side desk + books + plant
  kit.makeBox(2.4, 0.20, 1.1, '#C99B69', -sideX - 0.35, -0.35, -4.95, group);
  kit.makeBox(2.2, 1.4, 0.95, '#B28252', -sideX - 0.35, -1.15, -5.0, group);
  makeBookRow(kit, -sideX - 0.1, -0.25, -4.9, group, ['#F7CE46', '#E57C6A', '#5D9CC7', '#7CB564'], 0.18, 0.72, 0.44);
  makePottedPlant(kit, -sideX - 0.95, -0.25, -4.85, group, 0.95, '#F2EEE5');

  // Left sunlit window with diagonal crisp glass reflections & outside foliage
  kit.makeBox(2.2, 3.3, 0.18, '#B8E0F4', -sideX - 2.6, 2.55, -5.52, group);
  kit.makeSphere(0.95, '#8BC068', -sideX - 2.95, 1.35, -5.45, group, { scale: [1.2, 0.72, 0.2], segs: 12, noEdge: true });
  // Crisp white diagonal window pane sheen strips
  const wSheen = kit.makeBox(0.32, 3.1, 0.04, '#FFFFFF', -sideX - 2.85, 2.55, -5.41, group, { opacity: 0.35, transparent: true, noEdge: true });
  wSheen.rotation.z = -0.32;
  kit.makeBox(2.45, 0.16, 0.28, '#D7BF9E', -sideX - 2.6, 4.22, -5.45, group);
  kit.makeBox(2.45, 0.18, 0.30, '#D7BF9E', -sideX - 2.6, 0.88, -5.42, group);
  kit.makeBox(0.12, 3.3, 0.24, '#D7BF9E', -sideX - 2.6, 2.55, -5.45, group);
  kit.makeBox(2.2, 0.12, 0.24, '#D7BF9E', -sideX - 2.6, 2.55, -5.45, group);

  // Subtle static warm sunlight shaft sweeping across back wall from left window
  const sunBeam = kit.makeBox(3.4, 7.6, 0.04, '#FFF7DF', -sideX - 0.8, 1.55, -5.24, group, {
    opacity: 0.14,
    transparent: true,
    noEdge: true,
    unlit: true
  });
  sunBeam.rotation.z = -0.34;
  // Baseboard molding trim along bottom of wainscoting
  kit.makeBox(48, 0.22, 0.48, '#C9BDA5', 0, -2.42, -5.70, group, { noEdge: true });

  // Right cork bulletin board + sticky notes
  kit.makeBox(2.48, 2.68, 0.14, '#6A97BA', sideX, 2.65, -5.52, group);
  kit.makeBox(2.22, 2.42, 0.10, '#CF9C6A', sideX, 2.65, -5.46, group);
  kit.makeBox(0.68, 0.72, 0.04, '#FCFBF5', sideX - 0.48, 3.12, -5.39, group);
  kit.makeBox(0.48, 0.48, 0.04, '#F7DE7B', sideX + 0.56, 3.06, -5.39, group);
  kit.makeBox(0.56, 0.58, 0.04, '#A8D6F0', sideX - 0.44, 2.08, -5.39, group);
  kit.makeBox(0.66, 0.78, 0.04, '#F6B8CA', sideX + 0.44, 2.04, -5.39, group);

  // Right bookcase + 3D globe
  kit.makeBox(2.4, 2.1, 0.95, '#C89865', sideX + 0.8, -0.82, -5.05, group);
  makeBookRow(kit, sideX - 0.05, -0.25, -4.75, group, ['#5A9CC9', '#EC6E78', '#74AE5D', '#F3B84E', '#8E72C4'], 0.20, 0.78, 0.46);
  // Turned globe atop bookcase
  kit.makeCyl(0.28, 0.36, 0.12, 16, '#5A6B9C', sideX + 1.0, 0.28, -4.95, group);
  kit.makeCyl(0.05, 0.05, 0.48, 10, '#5A6B9C', sideX + 1.0, 0.54, -4.95, group, { noEdge: true });
  kit.makeSphere(0.52, '#54BDF4', sideX + 1.0, 1.02, -4.95, group, { segs: 18 });
  kit.makeSphere(0.26, '#7AB95C', sideX + 0.86, 1.08, -4.55, group, { scale: [1.1, 0.85, 0.5], segs: 12, noEdge: true });
}

function buildCozyKidsScene(group, kit, texLib, sideX) {
  kit.makeBox(48, 12, 0.35, '#A9D0E5', 0, 3.2, -5.8, group, { noEdge: true, castShadow: false, receiveShadow: true, roughness: 0.90 });
  kit.makeBox(48, 0.24, 0.44, '#F5F2EA', 0, -0.9, -5.72, group);

  // Hero chalkboard with cute sun & heart chalk doodles
  kit.makeBox(6.8, 3.4, 0.22, '#BD8B58', 0, 2.35, -5.52, group, { strongEdge: true });
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.38, 2.98),
    kit.mat('#FFFFFF', { map: texLib.chalkboardTex(true) })
  );
  board.position.set(0, 2.35, -5.38);
  board.raycast = () => {};
  group.add(board);
  kit.makeBox(6.85, 0.15, 0.40, '#BD8B58', 0, 0.62, -5.36, group);

  // Colorful pennant bunting lowered into crisp view across upper right
  const buntingCols = ['#F7D154', '#EC6E78', '#8B72C4', '#54BDF4', '#F46197', '#7AB95C'];
  const penShape = new THREE.Shape();
  penShape.moveTo(-0.30, 0.30);
  penShape.lineTo(0.30, 0.30);
  penShape.lineTo(0, -0.32);
  penShape.closePath();
  kit.makeTube([[1.2, 3.92, -5.2], [4.2, 3.55, -5.2], [7.2, 3.88, -5.2]], 0.028, 14, 6, '#5A6B9C', group, { noEdge: true });
  buntingCols.forEach((col, i) => {
    const px = 2.0 + i * 0.85;
    const py = 3.38 + Math.abs(i - 2.5) * 0.08;
    kit.makeExtrude(penShape, 0.04, 0, col, px, py, -5.18, group);
  });

  // Left cute rainbow poster + toy cubby + teddy bear silhouette
  kit.makeBox(1.52, 1.82, 0.06, '#FFFFFF', -sideX + 0.1, 2.7, -5.50, group);
  const rainP = new THREE.Mesh(
    new THREE.PlaneGeometry(1.40, 1.70),
    kit.mat('#FFFFFF', { map: texLib.posterTex('rainbow') })
  );
  rainP.position.set(-sideX + 0.1, 2.7, -5.45);
  rainP.raycast = () => {};
  group.add(rainP);

  // Toy cubby shelf
  kit.makeBox(2.9, 1.6, 1.0, '#D4A570', -sideX - 0.1, -0.15, -4.95, group);
  kit.makeBox(2.6, 1.2, 0.92, '#B68452', -sideX - 0.1, -0.18, -4.85, group, { noEdge: true });
  makeBookRow(kit, -sideX - 1.15, -0.18, -4.55, group, ['#8E72C4', '#F7CE46', '#7AB95C', '#54BDF4'], 0.20, 0.65, 0.40);
  // Friendly teddy bear on shelf
  const tx = -sideX - 0.72;
  kit.makeSphere(0.42, '#C88D5B', tx, 0.98, -4.75, group, { segs: 16 });
  kit.makeSphere(0.36, '#C88D5B', tx, 1.54, -4.75, group, { segs: 16 });
  kit.makeSphere(0.13, '#C88D5B', tx - 0.26, 1.82, -4.75, group, { segs: 12 });
  kit.makeSphere(0.13, '#C88D5B', tx + 0.26, 1.82, -4.75, group, { segs: 12 });
  kit.makeSphere(0.16, '#E8C59B', tx, 1.46, -4.46, group, { scale: [1.1, 0.85, 0.6], segs: 12, noEdge: true });
  kit.makeSphere(0.06, '#EC6E78', tx, 1.22, -4.42, group, { scale: [1.8, 0.7, 0.5], segs: 10, noEdge: true });

  // Right wooden A-frame easel with flower painting + star/round pillows + leafy plant
  const ex = sideX + 0.15;
  kit.makeBox(1.56, 1.86, 0.12, '#BA8855', ex, 0.88, -4.85, group);
  // Real easel tripod legs supporting the frame
  kit.makeBox(0.12, 1.25, 0.12, '#A57446', ex - 0.54, -0.32, -4.82, group).rotation.z = 0.12;
  kit.makeBox(0.12, 1.25, 0.12, '#A57446', ex + 0.54, -0.32, -4.82, group).rotation.z = -0.12;
  const paint = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 1.66),
    kit.mat('#FFFFFF', { map: texLib.posterTex('flower') })
  );
  paint.position.set(ex, 0.88, -4.77);
  paint.raycast = () => {};
  group.add(paint);

  // Cute plush star & round floor cushions spaced cleanly away from plant
  const starS = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.56 : 0.30;
    if (i === 0) starS.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starS.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starS.closePath();
  kit.makeExtrude(starS, 0.22, 0.07, '#F9DB68', sideX + 1.38, 0.34, -4.32, group);
  kit.makeSphere(0.42, '#6AC0EC', sideX + 2.02, 0.20, -4.08, group, { scale: [1.05, 0.85, 0.68], segs: 16 });
  makePottedPlant(kit, sideX + 2.65, -0.35, -4.95, group, 1.30, '#C99562');
}

function buildSunnyBeachScene(group, kit, _texLib, sideX) {
  // Bright horizon sky backing (unlit so it stays crisp and never darkens)
  kit.makeBox(48, 12, 0.3, '#BDE4F8', 0, 4.0, -14.0, group, { noEdge: true, unlit: true });
  // Crisp soft pastel sun disc & halo in upper sky
  kit.makeSphere(1.15, '#FFF5C4', -2.6, 5.2, -13.4, group, { scale: [1, 1, 0.25], segs: 16, noEdge: true, unlit: true });
  kit.makeSphere(1.85, '#FFF9DC', -2.6, 5.2, -13.5, group, { scale: [1, 1, 0.2], segs: 16, opacity: 0.32, transparent: true, noEdge: true, unlit: true });
  // Distant tropical island headland on right horizon
  kit.makeSphere(3.4, '#88B978', 8.8, -0.78, -12.6, group, { scale: [1.75, 0.26, 0.55], segs: 14, noEdge: true });
  kit.makeSphere(2.2, '#73A662', 11.4, -0.68, -12.2, group, { scale: [1.35, 0.28, 0.50], segs: 12, noEdge: true });
  // Distant flat fluffy clouds
  [[-6.5, 4.6], [-2.2, 5.2], [4.8, 4.9], [9.2, 4.3]].forEach(([cx, cy], i) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, -12.8);
    kit.makeSphere(0.95, '#F9FDFF', 0, 0, 0, cg, { scale: [1.6, 0.75, 0.45], segs: 14, noEdge: true });
    kit.makeSphere(0.72, '#F9FDFF', -0.95, -0.15, 0.1, cg, { scale: [1.3, 0.65, 0.45], segs: 12, noEdge: true });
    kit.makeSphere(0.78, '#F9FDFF', 0.92, -0.12, 0.1, cg, { scale: [1.3, 0.65, 0.45], segs: 12, noEdge: true });
    if (i % 2 === 1) cg.scale.setScalar(0.78);
    group.add(cg);
  });

  // Layered turquoise ocean planes + white foam strips
  kit.makeBox(48, 0.5, 8.5, '#3CA6D4', 0, -0.95, -9.8, group, { noEdge: true });
  kit.makeBox(48, 0.5, 4.0, '#62CCE2', 0, -0.90, -6.2, group, { noEdge: true });
  kit.makeBox(48, 0.12, 0.48, '#F2FAFC', 0, -0.64, -4.45, group, { noEdge: true });
  // Sandy beach ground behind table
  kit.makeBox(48, 0.65, 4.8, '#F2DBA6', 0, -0.82, -3.2, group, { noEdge: true });

  // Left curved palm tree scaled so full canopy frames cleanly inside viewport
  const px = -sideX - 0.55;
  kit.makeTube(
    [[px, -0.6, -4.4], [px + 0.25, 0.8, -4.4], [px + 0.65, 2.0, -4.25], [px + 0.95, 2.85, -4.1]],
    0.22,
    14,
    8,
    '#B5855A',
    group
  );
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.42, 0.7, 0, 2.05);
  frondShape.quadraticCurveTo(-0.42, 0.7, 0, 0);
  for (let i = 0; i < 6; i++) {
    const frond = kit.makeExtrude(frondShape, 0.04, 0, i % 2 === 0 ? '#7EB459' : '#96C761', px + 0.95, 2.82, -4.1, group, { center: false });
    frond.rotation.order = 'YXZ';
    frond.rotation.y = (i * Math.PI * 2) / 6 + 0.25;
    frond.rotation.x = 1.15;
  }
  // Coconuts tucked right under palm crown
  [[-0.18, 2.58, 0.14], [0.16, 2.56, 0.16], [0.02, 2.50, 0.20]].forEach(([cx, cy, cz]) => {
    kit.makeSphere(0.16, '#87593B', px + 0.95 + cx, cy, -4.1 + cz, group, { segs: 10, noEdge: true });
  });
  // Beach rocks & coral hibiscus flower
  kit.makeSphere(0.68, '#B6A28B', px + 1.15, -0.32, -3.9, group, { scale: [1.3, 0.72, 0.8], segs: 12 });
  kit.makeSphere(0.28, '#F27C8E', px + 0.25, 0.02, -3.6, group, { scale: [1.1, 0.9, 0.4], segs: 10 });

  // Right striped coral/white beach umbrella (crisp 8 alternating cone wedges)
  const ux = sideX + 0.65;
  kit.makeCyl(0.08, 0.09, 2.9, 10, '#C69766', ux, 0.9, -4.3, group);
  const segCount = 8;
  const arc = (Math.PI * 2) / segCount;
  for (let i = 0; i < segCount; i++) {
    const slice = new THREE.ConeGeometry(1.95, 0.96, 2, 1, true, i * arc, arc + 0.01);
    kit.addMesh(slice, i % 2 === 0 ? '#EB7C73' : '#FAF6EE', ux, 2.28, -4.3, group, {
      side: THREE.DoubleSide,
      strongEdge: false
    });
  }
  kit.makeSphere(0.11, '#E09D58', ux, 2.78, -4.3, group, { segs: 10 });

  // Teal lounge chair & upright surfboard
  kit.makeBox(1.5, 0.22, 0.85, '#62B0C4', ux - 1.15, -0.15, -3.85, group);
  const back = kit.makeBox(0.95, 0.16, 0.82, '#62B0C4', ux - 0.50, 0.35, -3.85, group);
  back.rotation.z = 0.88;
  const board = kit.makeSphere(0.42, '#F2D9A2', ux + 1.05, 0.85, -3.65, group, { scale: [0.95, 3.0, 0.22], segs: 14 });
  board.rotation.z = -0.16;
  kit.makeBox(0.17, 2.2, 0.21, '#62B0C4', ux + 1.05, 0.85, -3.63, group, { noEdge: true }).rotation.z = -0.16;
}

function buildCityParkScene(group, kit, _texLib, sideX) {
  kit.makeBox(48, 12, 0.3, '#B7E1F4', 0, 4.0, -14.0, group, { noEdge: true, unlit: true });
  // Distant pastel flat-vector city skyline with subtle sunlit cloud puffs
  [[-6.8, 5.2], [1.4, 5.6], [7.8, 4.9]].forEach(([cx, cy]) => {
    kit.makeSphere(0.85, '#F9FDFF', cx, cy, -13.2, group, { scale: [1.6, 0.65, 0.35], segs: 12, noEdge: true });
    kit.makeSphere(0.65, '#F9FDFF', cx + 0.85, cy - 0.1, -13.1, group, { scale: [1.3, 0.58, 0.35], segs: 10, noEdge: true });
  });
  const towers = [
    [-8.5, 4.8, 1.8], [-6.2, 3.4, 1.6], [-4.2, 5.4, 1.4], [-1.5, 3.2, 1.7],
    [1.8, 4.6, 1.5], [4.0, 3.8, 1.9], [6.8, 5.0, 1.6], [9.2, 3.6, 1.8]
  ];
  towers.forEach(([tx, th, tw], i) => {
    kit.makeBox(tw, th, 0.6, i % 2 === 0 ? '#A8C9DC' : '#96BBD0', tx, th / 2 - 0.5, -12.4, group, { noEdge: true });
  });

  // Lush rolling green lawn & warm gravel park path
  kit.makeBox(48, 0.8, 12.5, '#92C767', 0, -0.82, -8.2, group, { noEdge: true });
  kit.makeBox(16.0, 0.14, 3.2, '#DBC39E', 0, -0.36, -4.6, group, { noEdge: true });

  // Flanking park trees
  makeParkTree(kit, -sideX - 0.9, -0.45, -4.2, group, 1.15, '#6DA84F');
  makeParkTree(kit, sideX + 1.1, -0.45, -4.3, group, 1.12, '#6DA84F');

  // Shrubs with tiny flat yellow blossoms
  [[-sideX - 0.1, -3.8], [-sideX - 2.1, -3.7], [sideX - 0.1, -3.9], [sideX + 2.2, -3.7]].forEach(([sx, sz]) => {
    kit.makeSphere(0.75, '#72B052', sx, 0.02, sz, group, { scale: [1.35, 0.78, 0.85], segs: 12 });
    kit.makeSphere(0.11, '#F7D154', sx - 0.25, 0.24, sz + 0.55, group, { segs: 8, noEdge: true });
    kit.makeSphere(0.10, '#F4A261', sx + 0.28, 0.16, sz + 0.56, group, { segs: 8, noEdge: true });
  });

  // Left vintage dark slate lamp post lowered cleanly inside viewport
  const lx = -sideX + 0.65;
  kit.makeCyl(0.24, 0.34, 0.28, 12, '#4A5564', lx, -0.25, -4.55, group);
  kit.makeCyl(0.08, 0.12, 2.15, 10, '#4A5564', lx, 0.95, -4.55, group);
  kit.makeCyl(0.26, 0.16, 0.42, 6, '#FAF3CB', lx, 2.22, -4.55, group, { strongEdge: true, emissive: '#FFE8A3', emissiveIntensity: 0.85, castShadow: false });
  // Static soft warm lantern halo
  kit.makeSphere(0.62, '#FFF3B8', lx, 2.24, -4.55, group, { opacity: 0.26, transparent: true, segs: 12, noEdge: true, unlit: true });
  kit.makeCyl(0.02, 0.36, 0.26, 6, '#4A5564', lx, 2.54, -4.55, group);

  // Right slatted wooden park bench
  const bx = sideX - 0.45;
  kit.makeBox(2.35, 0.14, 0.68, '#C88950', bx, 0.26, -4.5, group);
  kit.makeBox(2.35, 0.22, 0.12, '#C88950', bx, 0.74, -4.82, group);
  kit.makeBox(2.35, 0.22, 0.12, '#C88950', bx, 1.02, -4.84, group);
  [-0.95, 0.95].forEach((ox) => {
    kit.makeBox(0.12, 0.78, 0.16, '#4A5564', bx + ox, -0.08, -4.25, group);
    kit.makeBox(0.12, 1.48, 0.16, '#4A5564', bx + ox, 0.28, -4.82, group);
  });
}

function buildMarsBaseScene(group, kit, _texLib, sideX) {
  // Bright pastel lilac-peach sky + subtle flat static stars & shooting star streak
  kit.makeBox(48, 12, 0.3, '#A699C2', 0, 4.0, -14.0, group, { noEdge: true, unlit: true });
  kit.makeBox(48, 5.2, 0.28, '#D7A8BD', 0, 1.2, -13.85, group, { noEdge: true, unlit: true });
  [[-7.8, 4.8], [-5.2, 5.6], [-0.4, 5.0], [2.4, 4.3], [5.8, 5.4], [8.2, 4.5], [3.6, 5.8]].forEach(([sx, sy]) => {
    kit.makeSphere(0.08, '#FFF7E0', sx, sy, -13.4, group, { segs: 8, noEdge: true, unlit: true });
  });
  const streak = kit.makeBox(2.2, 0.06, 0.04, '#FFF7E0', 4.6, 4.8, -13.3, group, { opacity: 0.55, transparent: true, noEdge: true, unlit: true });
  streak.rotation.z = 0.28;

  // Ringed teal planet + coral moon framed cleanly inside upper Mars sky
  const planet = new THREE.Group();
  planet.position.set(-4.3, 3.0, -12.0);
  planet.rotation.z = 0.26;
  kit.makeSphere(1.05, '#82C8CE', 0, 0, 0, planet, { segs: 20, contourScale: 1.03 });
  const ring = kit.addMesh(new THREE.TorusGeometry(1.78, 0.11, 8, 36), '#A7DDE0', 0, 0, 0, planet, { noEdge: true });
  ring.rotation.x = Math.PI / 2.25;
  group.add(planet);
  kit.makeSphere(0.58, '#E29E9D', -1.2, 2.55, -12.4, group, { segs: 16, noEdge: true });

  // Terracotta Martian plains & canyon mesas
  kit.makeBox(48, 0.9, 12.0, '#D98556', 0, -0.82, -8.2, group, { noEdge: true });
  [[-9.0, 2.5, 2.6], [-5.2, 1.7, 2.8], [5.8, 2.2, 2.8], [8.8, 3.1, 3.2]].forEach(([mx, mh, mw], i) => {
    kit.makeCyl(mw * 0.42, mw * 0.72, mh, 7, i % 2 === 0 ? '#C27A7D' : '#CC8268', mx, mh / 2 - 0.5, -10.5, group);
  });

  // Left retro rocket ship grounded firmly on Martian plain
  const rx = -sideX - 0.35;
  kit.makeLathe(
    [[0.44, -0.05], [0.66, 0.55], [0.62, 1.38], [0.36, 2.08], [0.04, 2.58]],
    20,
    '#F5ECD8',
    rx,
    0,
    -4.6,
    group
  );
  kit.makeLathe([[0.36, 2.05], [0.04, 2.59]], 18, '#E37A48', rx, 0, -4.6, group);
  kit.makeSphere(0.22, '#6CC0D6', rx, 1.24, -3.98, group, { scale: [1, 1, 0.45], segs: 14 });
  [-1, 1].forEach((dir) => {
    const fin = kit.makeBox(0.14, 0.92, 0.55, '#E37A48', rx + dir * 0.66, 0.14, -4.6, group);
    fin.rotation.z = dir * -0.24;
  });

  // Right domed Mars research habitat
  const hx = sideX + 0.35;
  kit.makeCyl(1.52, 1.62, 0.85, 18, '#EFE9DB', hx, 0.08, -4.9, group);
  kit.makeSphere(1.26, '#76C9D4', hx, 0.56, -4.9, group, { scale: [1.05, 0.78, 1.0], segs: 20 });
  kit.makeCyl(0.24, 0.24, 0.14, 16, '#62B0C4', hx - 0.5, 0.22, -3.38, group).rotation.x = Math.PI / 2;
  // Antenna dish
  kit.makeCyl(0.04, 0.05, 0.7, 8, '#8C97A6', hx - 0.18, 1.72, -4.9, group, { noEdge: true });
  kit.makeLathe([[0.04, 0], [0.36, 0.16]], 14, '#EFE9DB', hx - 0.18, 2.04, -4.9, group).rotation.z = -0.5;

  // Solar panel array beside habitat + lavender crystal cluster
  kit.makeCyl(0.05, 0.06, 0.65, 8, '#7A8698', hx - 2.1, -0.05, -4.4, group, { noEdge: true });
  const panel = kit.makeBox(1.35, 0.07, 0.85, '#4A8EC2', hx - 2.1, 0.32, -4.4, group);
  panel.rotation.x = 0.42;
  // Soft pastel ambient glow behind crystals
  kit.makeSphere(0.75, '#DEC0FA', hx + 1.48, 0.38, -3.65, group, { opacity: 0.28, transparent: true, segs: 12, noEdge: true, unlit: true });
  [[hx + 1.45, 0.45, 0.92], [hx + 1.72, 0.28, 0.62], [hx + 1.24, 0.22, 0.56]].forEach(([cx, cy, ch], i) => {
    const crys = kit.makeCyl(0.02, 0.18, ch, 6, i === 0 ? '#CE9AF0' : '#A978DE', cx, cy - 0.15, -3.55, group);
    crys.rotation.z = (i - 1) * 0.25;
  });
}

function buildRoyalCastleScene(group, kit, texLib, sideX) {
  // Bright warm limestone castle wall (still crisp & readable!)
  kit.makeBox(48, 12, 0.35, '#FFFFFF', 0, 3.2, -5.8, group, {
    map: texLib.stoneWallTex(),
    noEdge: true,
    castShadow: false,
    receiveShadow: true,
    roughness: 0.92
  });

  // Castle flagstone floor plinth grounding props cleanly
  kit.makeBox(48, 0.8, 12.0, '#9E968B', 0, -0.82, -8.2, group, { noEdge: true });

  // Arched Gothic diamond-pane window
  const wx = -1.65;
  kit.makeBox(2.25, 3.0, 0.25, '#A79F94', wx, 2.08, -5.56, group);
  kit.makeBox(1.88, 2.66, 0.18, '#B8DEF0', wx, 2.08, -5.48, group);
  kit.makeBox(0.12, 2.66, 0.24, '#5A6B9C', wx, 2.08, -5.42, group, { noEdge: true });
  kit.makeBox(1.88, 0.12, 0.24, '#5A6B9C', wx, 2.08, -5.42, group, { noEdge: true });
  kit.makeBox(2.45, 0.22, 0.42, '#C7BEB1', wx, 0.68, -5.42, group);

  // Left blue lion banner & Right red fleur-de-lis banner lowered into full view
  [[-sideX + 0.1, 'blue'], [2.5, 'red']].forEach(([bx, variant]) => {
    kit.makeCyl(0.065, 0.065, 1.82, 10, '#C89B4D', bx, 3.56, -5.36, group).rotation.z = Math.PI / 2;
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.50, 2.15),
      kit.mat('#FFFFFF', { map: texLib.bannerTex(variant), side: THREE.DoubleSide })
    );
    cloth.position.set(bx, 2.45, -5.36);
    cloth.raycast = () => {};
    group.add(cloth);
  });

  // Wall sconce torch between window & red banner (static warm halo + glowing flame)
  kit.makeCyl(0.06, 0.08, 0.62, 10, '#8A674A', 0.45, 2.12, -5.38, group);
  kit.makeSphere(0.64, '#FFE39C', 0.45, 2.62, -5.38, group, { opacity: 0.26, transparent: true, segs: 12, noEdge: true, unlit: true });
  kit.makeSphere(0.17, '#F7B442', 0.45, 2.58, -5.38, group, { scale: [0.85, 1.5, 0.6], segs: 12, noEdge: true, unlit: true });
  kit.makeSphere(0.095, '#FFF1A6', 0.45, 2.52, -5.34, group, { scale: [0.8, 1.35, 0.5], segs: 10, noEdge: true, unlit: true });

  // Grounded heraldic curved shield + barrel with sword hilt
  const sx = -sideX - 0.55;
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.56, 0.72);
  shieldShape.lineTo(0.56, 0.72);
  shieldShape.lineTo(0.54, 0.05);
  shieldShape.quadraticCurveTo(0.45, -0.58, 0, -0.78);
  shieldShape.quadraticCurveTo(-0.45, -0.58, -0.54, 0.05);
  shieldShape.closePath();
  kit.makeExtrude(shieldShape, 0.12, 0.02, '#4D8EC2', sx, 0.36, -4.65, group);
  kit.makeBox(0.13, 1.38, 0.17, '#D8AD4C', sx, 0.36, -4.60, group, { noEdge: true });
  kit.makeBox(1.06, 0.13, 0.17, '#D8AD4C', sx, 0.52, -4.60, group, { noEdge: true });

  kit.makeCyl(0.46, 0.48, 1.12, 16, '#A67247', sx + 1.1, 0.12, -4.55, group);
  kit.makeBox(0.08, 0.72, 0.04, '#D6DCE3', sx + 1.0, 0.92, -4.5, group);
  kit.makeBox(0.42, 0.08, 0.10, '#C89B4D', sx + 1.0, 1.05, -4.5, group);

  // Right trestle table with rolled parchment map & stacked books + arched oak door
  const tx = 2.55;
  kit.makeBox(2.85, 0.18, 1.15, '#A9784D', tx, 0.28, -4.72, group);
  kit.makeBox(0.24, 0.85, 0.85, '#8A5E3B', tx - 1.05, -0.18, -4.72, group);
  kit.makeBox(0.24, 0.85, 0.85, '#8A5E3B', tx + 1.05, -0.18, -4.72, group);
  kit.makeBox(1.65, 0.06, 0.88, '#F4E4C0', tx - 0.35, 0.40, -4.68, group);
  kit.makeBox(0.68, 0.18, 0.52, '#BD4D44', tx + 0.9, 0.46, -4.72, group);
  kit.makeBox(0.62, 0.16, 0.48, '#90A24C', tx + 0.9, 0.62, -4.72, group);

  // Arched wooden oak door with iron bands & ring pull grounded cleanly
  const dx = sideX + 0.65;
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-1.02, -1.65);
  doorShape.lineTo(1.02, -1.65);
  doorShape.lineTo(1.02, 0.65);
  doorShape.absarc(0, 0.65, 1.02, 0, Math.PI, false);
  doorShape.closePath();
  kit.makeExtrude(doorShape, 0.22, 0.02, '#9D6C43', dx, 1.18, -5.52, group);
  kit.makeBox(2.02, 0.12, 0.26, '#5D6570', dx, 0.35, -5.42, group, { noEdge: true });
  kit.makeBox(2.02, 0.12, 0.26, '#5D6570', dx, 1.48, -5.42, group, { noEdge: true });
  kit.addMesh(new THREE.TorusGeometry(0.18, 0.04, 8, 18), '#4B5563', dx - 0.48, 0.92, -5.36, group, { noEdge: true });
}

const SCENE_BUILDERS = {
  1: buildClassroomScene,
  2: buildCozyKidsScene,
  3: buildSunnyBeachScene,
  4: buildCityParkScene,
  5: buildMarsBaseScene,
  6: buildRoyalCastleScene
};

const FLOOR_COLORS = {
  1: '#DBD2BE', // Classroom light floor
  2: '#DCE7EE', // Cozy kids pale blue-cream floor
  3: '#EED7A5', // Sunny beach sand
  4: '#89BE62', // City park lawn
  5: '#D48255', // Mars plain
  6: '#9B9387'  // Castle flagstone
};

export function createSceneEnvironment(parentScene, kit, texLib) {
  const envGroup = new THREE.Group();
  envGroup.name = 'environment';
  parentScene.add(envGroup);

  const tableGroup = new THREE.Group();
  tableGroup.name = 'tabletop';
  envGroup.add(tableGroup);

  const guideGroup = new THREE.Group();
  guideGroup.name = 'table-guides';
  envGroup.add(guideGroup);

  let backdropGroup = null;
  let activeSceneIdx = 1;
  let activeTableWidth = TABLE_METRICS.getTableWidth('triangle', 3);
  let isDarkMood = false;

  function applySkyColor() {
    const meta = SCENE_THEMES[activeSceneIdx - 1] || SCENE_THEMES[0];
    parentScene.background = new THREE.Color(isDarkMood ? meta.skyDark : meta.skyDay);
  }

  function rebuildTable() {
    while (tableGroup.children.length) {
      const child = tableGroup.children[0];
      tableGroup.remove(child);
      kit.disposeObject(child);
    }
    const meta = SCENE_THEMES[activeSceneIdx - 1] || SCENE_THEMES[0];
    const w = activeTableWidth;
    const d = TABLE_METRICS.depth;
    const t = TABLE_METRICS.thickness;

    // Bigger, deeper wood tabletop slab sitting strictly so top surface === y = 0
    const topGeo = new THREE.BoxGeometry(w, t, d);
    const woodTex = texLib.woodPlanks(meta.tableTop, meta.tableEdge, meta.tableApron);
    woodTex.wrapS = THREE.RepeatWrapping;
    woodTex.wrapT = THREE.RepeatWrapping;
    woodTex.repeat.set(Math.max(2, Math.round(w / 7)), 2);
    woodTex.needsUpdate = true;
    kit.addMesh(topGeo, '#FFFFFF', 0, -t / 2, 0, tableGroup, {
      map: woodTex,
      strongEdge: true,
      roughness: 0.56,
      metalness: 0.03,
      castShadow: true,
      receiveShadow: true
    });

    // Subtle crafted edge molding lip around the table perimeter
    kit.makeBox(w + 0.14, 0.11, d + 0.14, meta.tableEdge, 0, -t + 0.04, 0, tableGroup, {
      strongEdge: true
    });

    // Crisp thick wooden front apron + sturdy grounded legs + stretchers + floor shadows
    kit.makeBox(w - 0.24, 0.42, d - 0.34, meta.tableApron, 0, -t - 0.21, -0.06, tableGroup, {
      strongEdge: true
    });
    const legH = 2.65;
    const lx = w / 2 - 1.1;
    const lz = d / 2 - 1.1;
    const floorY = -t - 0.42 - legH;
    [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]].forEach(([x, z]) => {
      kit.makeBox(0.66, legH, 0.66, meta.tableApron, x, -t - 0.42 - legH / 2, z, tableGroup, {
        strongEdge: true
      });
    });
    // Cross leg stretchers for authentic sturdy classroom table craft
    kit.makeBox(lx * 2, 0.24, 0.28, meta.tableApron, 0, floorY + 0.65, -lz, tableGroup);
    kit.makeBox(0.28, 0.24, lz * 2, meta.tableApron, -lx, floorY + 0.65, 0, tableGroup);
    kit.makeBox(0.28, 0.24, lz * 2, meta.tableApron, lx, floorY + 0.65, 0, tableGroup);

    // Subtle corner-framing static ambient props FAR outside the play zone (never touch cups!)
    const px = w / 2 - 1.45;
    const pz = -d / 2 + 1.15;
    if (activeSceneIdx === 1) {
      // Classroom: tidy mini book stack + pencil cup far top-left/right corners
      kit.makeBox(1.15, 0.16, 0.85, '#54BDF4', -px, 0.08, pz, tableGroup);
      kit.makeBox(1.02, 0.15, 0.76, '#F46197', -px + 0.05, 0.23, pz + 0.02, tableGroup);
      kit.makeCyl(0.26, 0.22, 0.56, 14, '#F7D154', px, 0.28, pz, tableGroup);
      kit.makeCyl(0.04, 0.04, 0.46, 8, '#EC6E78', px - 0.08, 0.58, pz, tableGroup, { noEdge: true }).rotation.z = 0.22;
      kit.makeCyl(0.04, 0.04, 0.48, 8, '#54BDF4', px + 0.08, 0.60, pz, tableGroup, { noEdge: true }).rotation.z = -0.18;
    } else if (activeSceneIdx === 2) {
      // Cozy Kids: playful wooden alphabet blocks at far corners
      kit.makeBox(0.48, 0.48, 0.48, '#F7D154', -px, 0.24, pz, tableGroup);
      kit.makeBox(0.44, 0.44, 0.44, '#F46197', -px + 0.52, 0.22, pz + 0.12, tableGroup);
      kit.makeBox(0.46, 0.46, 0.46, '#54BDF4', px, 0.23, pz, tableGroup);
    } else if (activeSceneIdx === 3) {
      // Sunny Beach: flat coral starfish & smooth beach pebble
      kit.makeSphere(0.32, '#E9D9C2', -px, 0.10, pz, tableGroup, { scale: [1.3, 0.5, 0.9], segs: 12 });
      kit.makeSphere(0.28, '#F28B72', px, 0.06, pz, tableGroup, { scale: [1.4, 0.35, 1.4], segs: 10 });
    } else if (activeSceneIdx === 4) {
      // City Park: cute tiny succulent pot & pebble
      makePottedPlant(kit, -px, 0, pz, tableGroup, 0.68, '#E3835B');
      kit.makeSphere(0.26, '#B0B8C0', px, 0.10, pz, tableGroup, { scale: [1.3, 0.6, 0.95], segs: 12 });
    } else if (activeSceneIdx === 5) {
      // Mars Base: tiny lavender crystal sample & rover puck
      kit.makeCyl(0.02, 0.16, 0.58, 6, '#C58BF2', -px, 0.29, pz, tableGroup);
      kit.makeCyl(0.26, 0.28, 0.14, 16, '#8894A4', px, 0.07, pz, tableGroup);
    } else if (activeSceneIdx === 6) {
      // Royal Castle: brass candle & rolled parchment scroll
      kit.makeCyl(0.18, 0.24, 0.12, 14, '#D9A741', -px, 0.06, pz, tableGroup);
      kit.makeCyl(0.09, 0.09, 0.42, 12, '#FCF6E3', -px, 0.33, pz, tableGroup);
      kit.makeSphere(0.09, '#F7B442', -px, 0.62, pz, tableGroup, { scale: [0.8, 1.5, 0.7], segs: 10, noEdge: true, unlit: true });
      kit.makeCyl(0.12, 0.12, 0.95, 12, '#F2E0B6', px, 0.12, pz, tableGroup).rotation.z = Math.PI / 2;
    }

    // Grounded room / outdoor floor beneath table so zero empty void shows on High/Angle
    const floorCol = FLOOR_COLORS[activeSceneIdx] || FLOOR_COLORS[1];
    kit.makeBox(80, 0.3, 46, floorCol, 0, floorY - 0.15, -4.0, tableGroup, {
      noEdge: true,
      castShadow: false,
      receiveShadow: true,
      roughness: 0.88,
      metalness: 0.02
    });
    kit.makeContactShadow(w + 1.8, d + 1.6, 0, floorY + 0.02, 0.12, tableGroup, 0.16);
  }

  function rebuildBackdrop() {
    if (backdropGroup) {
      envGroup.remove(backdropGroup);
      kit.disposeObject(backdropGroup);
      backdropGroup = null;
    }
    backdropGroup = new THREE.Group();
    backdropGroup.name = `backdrop-${activeSceneIdx}`;
    // Push the entire set back & scale larger so table & cups feel realistically sized in a big room!
    // Slightly lowered Y keeps clocks, bunting, palm canopy & castle banners framed cleanly.
    backdropGroup.position.set(0, -0.55, -3.1);
    backdropGroup.scale.set(1.28, 1.18, 1.15);
    envGroup.add(backdropGroup);

    const sideX = Math.max(5.1, (activeTableWidth / 1.30) * 0.42);
    const builder = SCENE_BUILDERS[activeSceneIdx] || SCENE_BUILDERS[1];
    builder(backdropGroup, kit, texLib, sideX);
    applySkyColor();
  }

  function setFormationGuides() {
    while (guideGroup.children.length) {
      const child = guideGroup.children[0];
      guideGroup.remove(child);
      kit.disposeObject(child);
    }
  }

  function setScene(index) {
    const safeIdx = Math.min(SCENE_THEMES.length, Math.max(1, parseInt(index, 10) || 1));
    activeSceneIdx = safeIdx;
    rebuildTable();
    rebuildBackdrop();
  }

  function setTableWidth(width) {
    const clamped = Math.max(17.6, width);
    if (Math.abs(clamped - activeTableWidth) < 0.05) return;
    activeTableWidth = clamped;
    rebuildTable();
    rebuildBackdrop();
  }

  function setMood(isDark) {
    isDarkMood = Boolean(isDark);
    kit.setMood(isDarkMood);
    applySkyColor();
  }

  function dispose() {
    if (backdropGroup) {
      envGroup.remove(backdropGroup);
      kit.disposeObject(backdropGroup);
    }
    kit.disposeObject(guideGroup);
    kit.disposeObject(tableGroup);
    parentScene.remove(envGroup);
  }

  return {
    setScene,
    setTableWidth,
    setFormationGuides,
    setMood,
    dispose
  };
}
