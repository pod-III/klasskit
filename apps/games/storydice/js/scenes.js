/**
 * Story Dice 3D — 4 Handcrafted Static Flat-Vector Diorama Tabletops
 * Strictly follows 3d-app-aesthetic-approach:
 *   - Solid flat color blocking, cutaway slab rim + Slate-Blue offset shadow slab
 *   - Multi-part sculpted props (lathed pots/mugs, curved leaf blades, stacked books, pine trees)
 *   - Clean felt/wood rolling tray so dice always read with high contrast
 *   - ZERO ambient animation (bit-for-bit identical idle screenshots)
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SCENES } from './config.js';

function createLeafGeo(len = 0.42, wid = 0.14) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid, len * 0.42, 0, len);
  s.quadraticCurveTo(-wid, len * 0.42, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  g.rotateX(-Math.PI * 0.34);
  return g;
}

function buildPottedPlant(kit, x, y, z, parent, potColor = '#E3835B', leafColor = '#6DA84F') {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Turned terracotta pot profile
  const pts = [
    [0.01, 0],
    [0.34, 0],
    [0.44, 0.50],
    [0.49, 0.52],
    [0.49, 0.64],
    [0.40, 0.64],
    [0.38, 0.52]
  ];
  kit.makeLathe(pts, 16, potColor, 0, 0, 0, g);
  // Dark soil disc
  kit.makeCyl(0.39, 0.39, 0.04, 14, '#5A3E32', 0, 0.56, 0, g, { noEdge: true });
  kit.makeContactShadow(1.25, 1.25, 0, 0.012, 0, g, 0.48);

  // Fanned curved leaf blades (no sphere-on-stick!)
  const leafGeo = createLeafGeo(0.54, 0.18);
  const leafCount = 7;
  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2 + 0.25;
    const lg = new THREE.Group();
    lg.position.set(Math.cos(angle) * 0.08, 0.58, Math.sin(angle) * 0.08);
    lg.rotation.y = angle;
    const col = i % 2 === 0 ? leafColor : '#9BC150';
    const lm = new THREE.Mesh(leafGeo, kit.mat(col, { side: THREE.DoubleSide }));
    lm.rotation.z = (i % 3 === 0 ? 0.15 : -0.1);
    lm.raycast = () => {};
    lg.add(lm);
    g.add(lg);
  }
  parent.add(g);
  return g;
}

function buildBookStack(kit, x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const books = [
    { w: 1.8, h: 0.30, d: 1.25, cover: '#F46197', pages: '#FAF6EE', ry: 0.18 },
    { w: 1.62, h: 0.26, d: 1.15, cover: '#54BDF4', pages: '#FFFDF7', ry: -0.14 },
    { w: 1.48, h: 0.24, d: 1.05, cover: '#F7D154', pages: '#FAF6EE', ry: 0.09 }
  ];
  let cy = 0;
  books.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(0, cy + b.h / 2, 0);
    bg.rotation.y = b.ry;
    // Outer cover
    kit.makeBox(b.w, b.h, b.d, b.cover, 0, 0, 0, bg);
    // Crisp page block inset on front/right
    kit.makeBox(b.w * 0.94, b.h * 0.72, b.d * 0.94, b.pages, 0.06, 0, 0.04, bg, { noEdge: true });
    // Spine stripe accent
    kit.makeBox(0.08, b.h * 0.98, b.d * 1.01, '#FFFFFF', -b.w / 2 + 0.18, 0, 0, bg, { noEdge: true });
    g.add(bg);
    cy += b.h;
  });
  kit.makeContactShadow(2.4, 1.85, 0, 0.012, 0, g, 0.45);
  parent.add(g);
}

function buildPencilCup(kit, x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const pts = [
    [0.01, 0], [0.36, 0], [0.40, 0.88], [0.34, 0.88], [0.31, 0.12], [0.01, 0.12]
  ];
  kit.makeLathe(pts, 16, '#54BDF4', 0, 0, 0, g);
  kit.makeContactShadow(1.1, 1.1, 0, 0.012, 0, g, 0.46);

  const pencils = [
    { col: '#F46197', ox: -0.11, oz: 0.05, rx: 0.16, rz: 0.18 },
    { col: '#F7D154', ox: 0.09, oz: -0.08, rx: -0.12, rz: -0.22 },
    { col: '#2EC2B8', ox: 0.04, oz: 0.11, rx: 0.22, rz: -0.08 }
  ];
  pencils.forEach((p) => {
    const pg = new THREE.Group();
    pg.position.set(p.ox, 0.85, p.oz);
    pg.rotation.set(p.rx, 0, p.rz);
    kit.makeCyl(0.065, 0.065, 0.72, 6, p.col, 0, 0.12, 0, pg, { noEdge: true });
    kit.makeCyl(0.065, 0.008, 0.20, 6, '#F2D2B6', 0, 0.58, 0, pg, { noEdge: true });
    kit.makeCyl(0.025, 0.006, 0.08, 6, '#4B5B8F', 0, 0.65, 0, pg, { noEdge: true });
    g.add(pg);
  });
  parent.add(g);
}

function buildTeacup(kit, x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Saucer
  kit.makeLathe([[0.01, 0], [0.42, 0], [0.58, 0.09], [0.55, 0.12], [0.36, 0.05]], 18, '#FFFFFF', 0, 0, 0, g);
  // Cup body
  kit.makeLathe([[0.01, 0.06], [0.24, 0.06], [0.34, 0.42], [0.36, 0.52], [0.31, 0.52], [0.29, 0.42]], 18, '#F46197', 0, 0, 0, g);
  // Warm tea disc inside
  kit.makeCyl(0.28, 0.28, 0.03, 14, '#B56E40', 0, 0.44, 0, g, { noEdge: true });
  // Curved handle tube
  kit.makeTube([[0.30, 0.40, 0], [0.50, 0.38, 0], [0.50, 0.20, 0], [0.28, 0.16, 0]], 0.045, 10, 8, '#F46197', g);
  kit.makeContactShadow(1.4, 1.4, 0, 0.012, 0, g, 0.44);
  parent.add(g);
}

function buildPineTree(kit, x, y, z, scale, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  kit.makeCyl(0.14, 0.20, 0.65, 8, '#8F644C', 0, 0.32, 0, g);
  kit.makeCyl(0.02, 0.78, 0.95, 7, '#4D8A3A', 0, 0.95, 0, g);
  kit.makeCyl(0.02, 0.62, 0.85, 7, '#6DA84F', 0, 1.50, 0, g);
  kit.makeCyl(0.02, 0.44, 0.72, 7, '#9BC150', 0, 1.98, 0, g);
  kit.makeContactShadow(1.6, 1.6, 0, 0.012, 0, g, 0.40);
  parent.add(g);
}

function buildSlabBase(kit, w, d, topColor, rimColor, parent) {
  const slabH = 0.56;
  // Crisp Slate-Blue offset shadow slab under the tabletop diorama
  const offShadow = kit.makeBox(w + 0.1, 0.14, d + 0.1, '#5A6B9C', 0.28, -slabH - 0.18, 0.28, parent, {
    noEdge: true,
    transparent: true,
    opacity: 0.36
  });
  offShadow.raycast = () => {};

  // Deep slate-indigo underside block
  const baseGeo = new RoundedBoxGeometry(w, slabH, d, 2, 0.18);
  const under = new THREE.Mesh(baseGeo, kit.mat('#5A6B9C'));
  under.position.set(0, -slabH / 2 - 0.02, 0);
  under.raycast = () => {};
  parent.add(under);
  kit.addEdgeLines(under, false, 34);

  // Colored top deck surface sitting cleanly at y = 0
  const deckH = 0.18;
  const deckGeo = new RoundedBoxGeometry(w + 0.22, deckH, d + 0.22, 2, 0.14);
  const deck = new THREE.Mesh(deckGeo, kit.mat(topColor));
  deck.position.set(0, -deckH / 2, 0);
  deck.raycast = () => {};
  parent.add(deck);
  kit.addEdgeLines(deck, true, 34);

  // Subtle rim trim strip on front edge for crisp isometric layering
  if (rimColor) {
    kit.makeBox(w + 0.22, 0.08, 0.12, rimColor, 0, -deckH - 0.02, (d + 0.16) / 2, parent, { noEdge: true });
  }
}

function buildRollingTray(kit, w, d, feltColor, rimColor, parent) {
  const g = new THREE.Group();
  const frameH = 0.26;
  const rimT = 0.28;

  // Inner felt rolling surface sitting cleanly at y = 0.015
  kit.makeBox(w, 0.03, d, feltColor, 0, 0.015, 0, g, { noEdge: true });

  // Outer tray perimeter frame
  const fbGeo = new RoundedBoxGeometry(w + rimT * 2, frameH, rimT, 2, 0.07);
  const lrGeo = new RoundedBoxGeometry(rimT, frameH, d + rimT * 2, 2, 0.07);

  const rimMat = kit.mat(rimColor);
  const back = new THREE.Mesh(fbGeo, rimMat);
  back.position.set(0, frameH / 2, -(d + rimT) / 2);
  kit.addEdgeLines(back, true);
  g.add(back);

  const front = new THREE.Mesh(fbGeo, rimMat);
  front.position.set(0, frameH / 2, (d + rimT) / 2);
  kit.addEdgeLines(front, true);
  g.add(front);

  const left = new THREE.Mesh(lrGeo, rimMat);
  left.position.set(-(w + rimT) / 2, frameH / 2, 0);
  kit.addEdgeLines(left, true);
  g.add(left);

  const right = new THREE.Mesh(lrGeo, rimMat);
  right.position.set((w + rimT) / 2, frameH / 2, 0);
  kit.addEdgeLines(right, true);
  g.add(right);

  // Brass corner rivets (tiny, skip outlines)
  const rivetX = (w + rimT) / 2;
  const rivetZ = (d + rimT) / 2;
  [[-rivetX, -rivetZ], [rivetX, -rivetZ], [-rivetX, rivetZ], [rivetX, rivetZ]].forEach(([rx, rz]) => {
    kit.makeCyl(0.055, 0.055, 0.04, 10, '#F7D154', rx, frameH + 0.015, rz, g, { noEdge: true });
  });

  parent.add(g);
  return { trayGroup: g, innerW: w, innerD: d, floorY: 0.03 };
}

function buildDeskProps(kit, parent) {
  buildBookStack(kit, -5.85, 0, -2.5, parent);
  buildPencilCup(kit, 5.75, 0, -2.45, parent);
  buildPottedPlant(kit, 5.85, 0, 1.9, parent, '#E3835B', '#6DA84F');

  // Subtle decorative ruler resting along back-left edge
  const ruler = kit.makeBox(3.4, 0.06, 0.42, '#F7D154', -2.4, 0.03, -4.05, parent);
  ruler.rotation.y = -0.08;
  for (let i = -3; i <= 3; i++) {
    kit.makeBox(0.03, 0.02, 0.16, '#4B5B8F', i * 0.42, 0.04, 0.1, ruler, { noEdge: true });
  }
}

function buildCampfireProps(kit, parent) {
  buildPineTree(kit, -5.9, 0, -2.6, 1.05, parent);
  buildPineTree(kit, -5.1, 0, -3.7, 0.78, parent);
  buildPineTree(kit, 5.85, 0, -2.7, 1.1, parent);
  buildPineTree(kit, 5.4, 0, 2.5, 0.72, parent);

  // River stones edging the back campfire corner
  const stonePositions = [[-3.8, -3.95], [-3.1, -4.15], [3.3, -4.0], [4.1, -3.75], [5.85, 0.5]];
  stonePositions.forEach(([sx, sz], i) => {
    kit.makeSphere(0.32 + (i % 2) * 0.09, i % 2 === 0 ? '#A5B4CE' : '#C2CEE0', sx, 0.12, sz, parent, {
      scale: [1.25, 0.58, 1.0]
    });
  });

  // Mini static campfire lantern on front-left corner
  const lg = new THREE.Group();
  lg.position.set(-5.75, 0, 1.9);
  kit.makeCyl(0.28, 0.34, 0.14, 8, '#4B5B8F', 0, 0.07, 0, lg);
  kit.makeCyl(0.22, 0.22, 0.44, 8, '#FFD94A', 0, 0.36, 0, lg, { glowStrength: 0.45 });
  kit.makeCyl(0.10, 0.32, 0.18, 8, '#F46197', 0, 0.67, 0, lg);
  kit.makeContactShadow(0.9, 0.9, 0, 0.012, 0, lg, 0.45);
  parent.add(lg);
}

function buildCloudStudioProps(kit, parent) {
  // Static chunky flat clouds flanking the studio diorama
  const makeCloud = (cx, cy, cz, s) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(s);
    kit.makeSphere(0.65, '#FFFFFF', 0, 0, 0, cg, { scale: [1.3, 0.72, 0.85] });
    kit.makeSphere(0.48, '#FFFFFF', -0.62, -0.1, 0.05, cg, { scale: [1.1, 0.68, 0.8] });
    kit.makeSphere(0.50, '#FFFFFF', 0.62, -0.08, -0.05, cg, { scale: [1.15, 0.7, 0.8] });
    parent.add(cg);
  };
  makeCloud(-5.8, 0.8, -3.0, 1.0);
  makeCloud(5.8, 1.1, -2.6, 0.95);
  makeCloud(5.4, 0.2, 2.2, 0.72);

  // Playful pastel wooden toy blocks
  const b1 = kit.makeBox(0.85, 0.85, 0.85, '#F46197', -5.7, 0.425, 1.8, parent);
  b1.rotation.y = 0.28;
  const b2 = kit.makeBox(0.68, 0.68, 0.68, '#F7D154', -5.25, 0.34, 2.55, parent);
  b2.rotation.y = -0.35;
  kit.makeContactShadow(1.6, 1.6, -5.5, 0.012, 2.1, parent, 0.36);

  // Crisp paper airplane resting statically on back-left
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.7);
  shape.lineTo(-0.55, -0.5);
  shape.lineTo(0, -0.22);
  shape.lineTo(0.55, -0.5);
  shape.closePath();
  const plane = kit.makeExtrude(shape, 0.05, 0.01, '#FFFFFF', -1.8, 0.14, -4.15, parent);
  plane.rotation.set(Math.PI / 2, 0, -0.42);
}

function buildBookshopProps(kit, parent) {
  buildBookStack(kit, -5.75, 0, -2.4, parent);
  buildTeacup(kit, 5.7, 0, 1.6, parent);
  buildPottedPlant(kit, 5.75, 0, -2.55, parent, '#2EC2B8', '#6DA84F');

  // Sculpted brass reading lamp (static, warm flat shade)
  const lamp = new THREE.Group();
  lamp.position.set(-5.7, 0, 1.9);
  kit.makeCyl(0.45, 0.52, 0.14, 16, '#E5B267', 0, 0.07, 0, lamp);
  kit.makeTube([[0, 0.12, 0], [-0.25, 1.05, 0], [0.22, 1.72, 0]], 0.07, 12, 8, '#E5B267', lamp);
  kit.makeLathe([[0.12, 0], [0.28, -0.10], [0.46, -0.38], [0.42, -0.40], [0.24, -0.14]], 16, '#F46197', 0.25, 1.75, 0, lamp, {
    glowStrength: 0.28
  });
  kit.makeContactShadow(1.3, 1.3, 0, 0.012, 0, lamp, 0.45);
  parent.add(lamp);
}

export function createSceneEnvironment(scene, kit) {
  let root = null;
  let activeSceneId = null;

  function build(sceneId = 'desk', isDark = false) {
    const def = SCENES.find((s) => s.id === sceneId) || SCENES[0];
    scene.background = new THREE.Color(isDark ? def.bgDark : def.bgLight);

    if (activeSceneId === def.id && root) {
      return { floorY: 0.03, trayW: 9.2, trayD: 6.2 };
    }
    if (root) {
      scene.remove(root);
      kit.disposeObject(root);
      root = null;
    }

    activeSceneId = def.id;
    root = new THREE.Group();
    root.name = `storydice-scene-${def.id}`;

    // Main diorama slab (generous width for up to 9 dice + side props)
    buildSlabBase(kit, 13.6, 9.2, def.tableColor, def.trayRim, root);

    // Central raised felt rolling tray
    const tray = buildRollingTray(kit, 9.2, 6.2, def.trayColor, def.trayRim, root);

    // Scene-specific crafted flat-vector props framing the tray (never obstructing dice!)
    if (def.id === 'desk') buildDeskProps(kit, root);
    else if (def.id === 'campfire') buildCampfireProps(kit, root);
    else if (def.id === 'clouds') buildCloudStudioProps(kit, root);
    else if (def.id === 'bookshop') buildBookshopProps(kit, root);

    scene.add(root);
    return { floorY: tray.floorY, trayW: tray.innerW, trayD: tray.innerD };
  }

  function dispose() {
    if (root) {
      scene.remove(root);
      kit.disposeObject(root);
      root = null;
    }
  }

  return {
    build,
    dispose
  };
}
