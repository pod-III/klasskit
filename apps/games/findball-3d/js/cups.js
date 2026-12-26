/**
 * Magic Cups 3D — 10 Realistic Hollow Procedural 3D Cups & Glossy Flat Ball
 * All cups sit inverted with open bottom rims flush at y = 0 so lifting & tilting
 * reveals real hollow interiors and the ball underneath.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TABLE_METRICS } from './config.js';

function createHollowShell(kit, outerPts, segs, outerColor, innerColor, parent, opts = {}) {
  const thickness = opts.thickness ?? 0.055;
  const outerMesh = kit.makeLathe(outerPts, segs, outerColor, 0, 0, 0, parent, {
    map: opts.map || null,
    side: THREE.DoubleSide,
    strongEdge: Boolean(opts.strongEdge),
    edgeAngle: opts.edgeAngle || 34,
    roughness: opts.roughness,
    metalness: opts.metalness
  });

  // Slightly inset dark-tinted hollow cavity so tilted peeks read clearly in 3D
  const innerPts = outerPts
    .map(([r, y], idx) => {
      const nr = Math.max(0.002, r - thickness);
      const ny = idx === outerPts.length - 1 ? Math.max(0.04, y - thickness) : Math.max(0.005, y);
      return [nr, ny];
    });
  // Cap inner ceiling
  const topY = innerPts[innerPts.length - 1][1];
  innerPts.push([0.002, topY]);

  kit.makeLathe(innerPts, Math.max(16, segs - 4), innerColor, 0, 0, 0, parent, {
    side: THREE.DoubleSide,
    noEdge: true,
    roughness: opts.innerRoughness ?? 0.88,
    metalness: opts.innerMetalness ?? (opts.metalness ? opts.metalness * 0.6 : 0.02)
  });

  return outerMesh;
}

function addRolledLip(kit, r, tubeR, y, color, parent) {
  const geo = new THREE.TorusGeometry(r, tubeR, 10, 32);
  const mesh = kit.addMesh(geo, color, 0, y, 0, parent, { edgeAngle: 50 });
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function makeStarShape(outerR, innerR, pts = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < pts * 2; i++) {
    const a = (Math.PI * i) / pts - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function buildStarCup(body, kit, texLib) {
  const pts = [
    [0.80, 0.04],
    [0.74, 0.42],
    [0.68, 0.80],
    [0.62, 1.18],
    [0.57, 1.56]
  ];
  createHollowShell(kit, pts, 32, '#FFFFFF', '#E6DEC9', body, {
    map: texLib.starCupWrap(),
    thickness: 0.055,
    strongEdge: true
  });
  // Solid flat base cap on top (inverted cup bottom)
  kit.makeCyl(0.57, 0.57, 0.04, 32, '#F7EED7', 0, 1.56, 0, body, { strongEdge: true });
  // Recessed inner bottom lip ring at top
  addRolledLip(kit, 0.53, 0.032, 1.575, '#9A463B', body);
  // Crisp burgundy rolled lip resting flush on tabletop
  addRolledLip(kit, 0.81, 0.045, 0.045, '#9A463B', body);
  return { height: 1.62, radius: 0.86, shadowScale: [1.96, 1.96] };
}

function buildTrafficCone(body, kit) {
  // Extruded square rubber base WITH circular hole so lifted cone looks genuinely hollow
  const baseShape = new THREE.Shape();
  const hs = 0.78;
  const cr = 0.12;
  baseShape.moveTo(-hs + cr, -hs);
  baseShape.lineTo(hs - cr, -hs);
  baseShape.quadraticCurveTo(hs, -hs, hs, -hs + cr);
  baseShape.lineTo(hs, hs - cr);
  baseShape.quadraticCurveTo(hs, hs, hs - cr, hs);
  baseShape.lineTo(-hs + cr, hs);
  baseShape.quadraticCurveTo(-hs, hs, -hs, hs - cr);
  baseShape.lineTo(-hs, -hs + cr);
  baseShape.quadraticCurveTo(-hs, -hs, -hs + cr, -hs);

  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.61, 0, Math.PI * 2, true);
  baseShape.holes.push(hole);

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
    curveSegments: 18
  });
  baseGeo.rotateX(Math.PI / 2);
  kit.addMesh(baseGeo, '#5D636E', 0, 0.16, 0, body, { strongEdge: true });

  // 4 corner bolt dimples (skip outlines on micro-details)
  [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(([bx, bz]) => {
    kit.makeCyl(0.048, 0.048, 0.03, 12, '#3D424D', bx, 0.18, bz, body, { noEdge: true });
  });

  // Tapered orange cone (hollow interior)
  const conePts = [
    [0.64, 0.15],
    [0.52, 0.64],
    [0.39, 1.18],
    [0.25, 1.72],
    [0.20, 1.90]
  ];
  createHollowShell(kit, conePts, 28, '#F2863C', '#C45F24', body, { thickness: 0.048 });

  // Crisp white reflective sleeve band
  kit.makeCyl(0.355, 0.505, 0.62, 28, '#F7F8FA', 0, 1.02, 0, body, { openEnded: true, strongEdge: true });
  // Small orange collar rim at very top
  addRolledLip(kit, 0.185, 0.036, 1.90, '#EA7C33', body);
  // Subtle recessed dark top cap inside collar
  kit.makeCyl(0.17, 0.17, 0.03, 20, '#BF5B22', 0, 1.88, 0, body, { noEdge: true });
  return { height: 1.96, radius: 0.88, shadowScale: [2.15, 2.15] };
}

function buildPartyHat(body, kit, texLib) {
  const pts = [
    [0.84, 0.03],
    [0.67, 0.52],
    [0.49, 1.02],
    [0.31, 1.50],
    [0.14, 1.92],
    [0.06, 2.08]
  ];
  createHollowShell(kit, pts, 32, '#FFFFFF', '#EBDDC8', body, {
    map: texLib.partyHatStripes(),
    thickness: 0.048
  });
  addRolledLip(kit, 0.845, 0.032, 0.032, '#EC6683', body);

  // Symmetric fluffy pastel sky-blue pom-pom atop (clean scalloped cloud ring)
  kit.makeSphere(0.22, '#92C9F2', 0, 2.24, 0, body, { segs: 18, noEdge: true });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    kit.makeSphere(0.11, i % 2 === 0 ? '#84C0EC' : '#A4D4F5', Math.cos(a) * 0.16, 2.24 + Math.sin(a) * 0.16, 0.02, body, {
      segs: 12,
      contourScale: 1.08
    });
  }
  return { height: 2.48, radius: 0.86, shadowScale: [1.98, 1.98] };
}

function buildMagicHat(body, kit) {
  // Inverted top hat: wide curved brim on top (y ~ 0.14? No, match cup-4.webp — brim rests on tabletop!)
  // Wait: cup-4.webp sits RIGHT on its wide brim at bottom, flared crown going UP with ribbon near bottom!
  // Let's keep that exact iconic silhouette — brim flush on table, hollow crown inside!
  const brimPts = [
    [0.98, 0.12],
    [0.94, 0.03],
    [0.68, 0.03],
    [0.64, 0.03]
  ];
  kit.makeLathe(brimPts, 36, '#5E92B8', 0, 0, 0, body, { side: THREE.DoubleSide, strongEdge: true });
  addRolledLip(kit, 0.98, 0.042, 0.095, '#5181A5', body);

  // Subtle curved crown flaring outward toward the top
  const crownPts = [
    [0.62, 0.08],
    [0.63, 0.56],
    [0.67, 1.08],
    [0.74, 1.56],
    [0.78, 1.78]
  ];
  createHollowShell(kit, crownPts, 32, '#6BA0C7', '#426B8C', body, {
    thickness: 0.055,
    strongEdge: true
  });
  // Solid inverted hat bottom cap recessed slightly inside top rim
  kit.makeCyl(0.73, 0.72, 0.04, 32, '#5A8EB5', 0, 1.70, 0, body, { strongEdge: true });
  addRolledLip(kit, 0.78, 0.035, 1.78, '#5181A5', body);

  // Layered coral-pink & amber ribbon band hugging lower crown
  kit.makeCyl(0.648, 0.638, 0.34, 32, '#EB7D8E', 0, 0.34, 0, body, { strongEdge: true });
  kit.makeCyl(0.653, 0.648, 0.11, 32, '#F5AA44', 0, 0.33, 0, body, { noEdge: true });

  // Extruded 4-leaf green clover charm mounted front-right on ribbon
  const cloverGroup = new THREE.Group();
  cloverGroup.position.set(0.28, 0.36, 0.62);
  cloverGroup.rotation.y = 0.42;
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.11, 0.06, 0.14, 0.19, 0.05, 0.21);
  leafShape.quadraticCurveTo(0, 0.17, -0.05, 0.21);
  leafShape.bezierCurveTo(-0.14, 0.19, -0.11, 0.06, 0, 0);
  for (let i = 0; i < 4; i++) {
    const petal = kit.makeExtrude(leafShape, 0.035, 0.01, '#84BA62', 0, 0, 0, cloverGroup, { center: false });
    petal.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
  }
  kit.makeTube([[0, -0.02, 0.02], [-0.04, -0.16, 0.03], [-0.08, -0.22, 0.03]], 0.018, 6, 6, '#5D923F', cloverGroup, { noEdge: true });
  body.add(cloverGroup);

  return { height: 1.84, radius: 1.00, shadowScale: [2.26, 2.26] };
}

function buildFlowerPot(body, kit) {
  const pts = [
    [0.80, 0.03],
    [0.77, 0.42],
    [0.72, 0.86],
    [0.67, 1.30],
    [0.63, 1.56]
  ];
  createHollowShell(kit, pts, 32, '#E28C78', '#B86452', body, {
    thickness: 0.065,
    strongEdge: true,
    roughness: 0.86,
    metalness: 0.02
  });
  // Solid inverted base top face with centered drainage-hole recess
  kit.makeCyl(0.625, 0.625, 0.05, 32, '#E79A87', 0, 1.55, 0, body, { strongEdge: true });
  addRolledLip(kit, 0.60, 0.04, 1.56, '#D67B66', body);
  kit.makeCyl(0.14, 0.14, 0.03, 20, '#8A483B', 0, 1.58, 0, body, { strongEdge: true });

  // Raised sage-green collar band
  kit.makeCyl(0.79, 0.81, 0.30, 32, '#9FC998', 0, 0.72, 0, body, { strongEdge: true });
  addRolledLip(kit, 0.815, 0.03, 0.04, '#D67B66', body);

  // Cute front sky-blue 5-petal flower decal
  const flower = new THREE.Group();
  flower.position.set(-0.22, 0.34, 0.77);
  flower.rotation.y = -0.28;
  flower.rotation.x = -0.10;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    kit.makeSphere(0.11, '#84C6EC', Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0, flower, {
      scale: [1.0, 1.0, 0.38],
      segs: 12,
      noEdge: false,
      contourScale: 1.06
    });
  }
  kit.makeSphere(0.085, '#F7D154', 0, 0, 0.025, flower, { scale: [1, 1, 0.5], segs: 12, noEdge: true });
  kit.makeTube([[0.02, 0.18, -0.01], [0.06, 0.34, 0], [0.09, 0.44, 0]], 0.018, 6, 6, '#5A934B', flower, { noEdge: true });
  body.add(flower);

  return { height: 1.62, radius: 0.86, shadowScale: [1.96, 1.96] };
}

function buildGiftBox(body, kit) {
  // Hollow open-bottom cube built cleanly with proud overhanging lid & crisp non-overlapping ribbons
  const w = 1.40;
  const h = 1.18;
  const t = 0.07;
  const boxCol = '#F6CE79';
  const innerCol = '#BA8F40';

  // Outer hollow skirt walls (overlap slightly inside corners without Z-fighting seams)
  kit.makeBox(w, h, t, boxCol, 0, h / 2, w / 2 - t / 2, body, { strongEdge: true });
  kit.makeBox(w, h, t, boxCol, 0, h / 2, -w / 2 + t / 2, body, { strongEdge: true });
  kit.makeBox(t, h, w - t * 2 - 0.004, boxCol, -w / 2 + t / 2, h / 2, 0, body, { noEdge: true });
  kit.makeBox(t, h, w - t * 2 - 0.004, boxCol, w / 2 - t / 2, h / 2, 0, body, { noEdge: true });
  // Dark recessed ceiling panel inside box
  kit.makeBox(w - t * 2, 0.05, w - t * 2, innerCol, 0, h - 0.04, 0, body, { noEdge: true });

  // Slightly overhanging gift lid
  const lidGeo = new RoundedBoxGeometry(1.52, 0.34, 1.52, 2, 0.04);
  kit.addMesh(lidGeo, '#F9DA92', 0, h - 0.02, 0, body, { strongEdge: true });

  // Sky-blue cross ribbon straps sitting cleanly proud of box & lid
  const ribCol = '#75A6CC';
  kit.makeBox(0.28, h + 0.17, 1.46, ribCol, 0, (h - 0.04) / 2, 0, body, { noEdge: true });
  kit.makeBox(1.46, h + 0.17, 0.28, ribCol, 0, (h - 0.04) / 2, 0, body, { noEdge: true });
  // Lid cross ribbon wraps
  kit.makeBox(0.30, 0.37, 1.58, '#6B9CC2', 0, h - 0.015, 0, body, { strongEdge: true });
  kit.makeBox(1.58, 0.37, 0.30, '#6B9CC2', 0, h - 0.015, 0, body, { strongEdge: true });

  // Sculpted twin-loop 3D bow & knot on top
  const bowY = h + 0.17;
  kit.makeSphere(0.11, '#5D8FB5', 0, bowY + 0.04, 0, body, { scale: [1.15, 0.85, 0.9], segs: 14 });
  [-1, 1].forEach((dir) => {
    kit.makeTube(
      [
        [dir * 0.04, bowY + 0.04, 0],
        [dir * 0.28, bowY + 0.34, 0.06],
        [dir * 0.48, bowY + 0.28, 0.0],
        [dir * 0.34, bowY + 0.04, -0.05],
        [dir * 0.05, bowY + 0.02, 0]
      ],
      0.068,
      18,
      8,
      '#84B5DB',
      body
    );
    kit.makeTube(
      [
        [dir * 0.06, bowY + 0.01, 0.06],
        [dir * 0.32, bowY - 0.01, 0.18],
        [dir * 0.56, bowY - 0.03, 0.26]
      ],
      0.042,
      10,
      6,
      '#75A6CC',
      body
    );
  });

  return { height: 1.80, radius: 0.94, shadowScale: [2.25, 2.25] };
}

function buildMetalBarrel(body, kit, texLib) {
  const pts = [
    [0.74, 0.02],
    [0.74, 0.52],
    [0.74, 1.06],
    [0.74, 1.56]
  ];
  createHollowShell(kit, pts, 32, '#9EA6AD', '#636B73', body, {
    thickness: 0.05,
    strongEdge: true,
    roughness: 0.36,
    metalness: 0.68
  });
  // Solid top drum lid with slight rim lip + tiny bung cap
  kit.makeCyl(0.71, 0.71, 0.05, 32, '#A7B0B7', 0, 1.54, 0, body, { strongEdge: true });
  addRolledLip(kit, 0.745, 0.042, 0.042, '#737B84', body);
  addRolledLip(kit, 0.745, 0.042, 1.58, '#737B84', body);
  // Two middle raised rolling hoops
  addRolledLip(kit, 0.75, 0.038, 0.52, '#7D858E', body);
  addRolledLip(kit, 0.75, 0.038, 1.06, '#7D858E', body);
  // Top bung cap collar
  kit.makeCyl(0.14, 0.14, 0.10, 20, '#8A929A', 0, 1.61, 0, body, { strongEdge: true });
  kit.makeCyl(0.09, 0.09, 0.04, 16, '#5D656E', 0, 1.65, 0, body, { noEdge: true });

  // Curved front yellow hazard badge plate matching cup-7.webp (rotated cleanly toward +Z)
  const badgeGeo = new THREE.CylinderGeometry(0.768, 0.768, 0.48, 16, 1, true, -0.38, 0.76);
  kit.addMesh(badgeGeo, '#FFFFFF', 0, 0.79, 0, body, {
    map: texLib.barrelBadge(),
    side: THREE.DoubleSide,
    noEdge: true
  });

  return { height: 1.68, radius: 0.82, shadowScale: [1.92, 1.92] };
}

function buildWaffleCone(body, kit, texLib) {
  const pts = [
    [0.82, 0.03],
    [0.74, 0.34],
    [0.61, 0.74],
    [0.46, 1.18],
    [0.31, 1.60],
    [0.18, 1.96],
    [0.10, 2.08]
  ];
  createHollowShell(kit, pts, 30, '#FFFFFF', '#C68542', body, {
    map: texLib.waffleLattice(),
    thickness: 0.048
  });
  // Rounded waffle top tip
  kit.makeSphere(0.13, '#EBB76C', 0, 2.05, 0, body, { scale: [1, 0.9, 1], segs: 16 });
  // Lower raised collar ring & base lip matching cup-8.webp
  addRolledLip(kit, 0.72, 0.055, 0.42, '#DDA056', body);
  addRolledLip(kit, 0.82, 0.048, 0.048, '#D29248', body);

  return { height: 2.18, radius: 0.88, shadowScale: [2.04, 2.04] };
}

function buildGoldChalice(body, kit) {
  // Inverted ornate goblet: wide hollow dome base -> collared stem -> shallow upturned foot dish
  const domePts = [
    [0.86, 0.03],
    [0.84, 0.24],
    [0.77, 0.48],
    [0.64, 0.72],
    [0.46, 0.88],
    [0.24, 0.97]
  ];
  createHollowShell(kit, domePts, 32, '#F2C14E', '#B88424', body, {
    thickness: 0.055,
    strongEdge: true,
    roughness: 0.24,
    metalness: 0.78
  });
  addRolledLip(kit, 0.86, 0.04, 0.04, '#D69C2C', body);
  addRolledLip(kit, 0.80, 0.035, 0.24, '#DCAA38', body);

  // Encircle dome with alternating 3D ruby-red & sapphire-blue cabochon gems
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
    const isRuby = i % 2 === 0;
    const gr = isRuby ? 0.115 : 0.088;
    const gx = Math.sin(a) * 0.765;
    const gz = Math.cos(a) * 0.765;
    const gemGroup = new THREE.Group();
    gemGroup.position.set(gx, 0.43, gz);
    gemGroup.rotation.y = a;
    // Gold bezel ring
    kit.makeCyl(gr * 1.18, gr * 1.18, 0.06, 16, '#C98E26', 0, 0, 0, gemGroup, { noEdge: true, roughness: 0.24, metalness: 0.78 })
      .rotation.x = Math.PI / 2;
    kit.makeSphere(gr, isRuby ? '#D9435A' : '#3E84D4', 0, 0, 0.03, gemGroup, {
      scale: [0.92, 1.12, 0.56],
      segs: 12,
      noEdge: false,
      contourScale: 1.06,
      roughness: 0.12,
      metalness: 0.18
    });
    body.add(gemGroup);
  }

  // Tapered collared stem
  const stemPts = [
    [0.34, 0.94],
    [0.22, 1.04],
    [0.19, 1.18],
    [0.28, 1.28],
    [0.20, 1.38],
    [0.25, 1.54],
    [0.36, 1.62]
  ];
  kit.makeLathe(stemPts, 28, '#F2C14E', 0, 0, 0, body, { strongEdge: true, roughness: 0.24, metalness: 0.78 });
  addRolledLip(kit, 0.28, 0.032, 1.28, '#D89F2D', body);

  // Shallow upturned base dish on top
  const dishPts = [
    [0.32, 1.60],
    [0.56, 1.69],
    [0.72, 1.82],
    [0.70, 1.86],
    [0.50, 1.76],
    [0.08, 1.73]
  ];
  kit.makeLathe(dishPts, 32, '#F6CC64', 0, 0, 0, body, { side: THREE.DoubleSide, strongEdge: true, roughness: 0.24, metalness: 0.78 });
  addRolledLip(kit, 0.72, 0.034, 1.84, '#D89F2D', body);

  return { height: 1.90, radius: 0.90, shadowScale: [2.10, 2.10] };
}

function buildTeacup(body, kit, texLib) {
  const pts = [
    [0.86, 0.03],
    [0.84, 0.28],
    [0.79, 0.56],
    [0.70, 0.84],
    [0.56, 1.04],
    [0.44, 1.14]
  ];
  // Rotate patterned teacup slightly so a fleur-de-lis motif centers nicely in front
  const tcShell = createHollowShell(kit, pts, 32, '#FFFFFF', '#E6DBC2', body, {
    map: texLib.teacupWrap(),
    thickness: 0.055,
    strongEdge: true,
    roughness: 0.24,
    metalness: 0.05
  });
  tcShell.rotation.y = Math.PI / 8;
  addRolledLip(kit, 0.865, 0.036, 0.036, '#C8803F', body);

  // Raised porcelain foot ring on top
  kit.makeCyl(0.45, 0.48, 0.16, 28, '#FAF0D6', 0, 1.20, 0, body, { strongEdge: true });
  addRolledLip(kit, 0.45, 0.028, 1.28, '#D9944B', body);

  // Curved sculpted C-handle facing right (+X)
  kit.makeTube(
    [
      [0.64, 0.86, 0],
      [0.98, 0.88, 0],
      [1.14, 0.62, 0],
      [1.06, 0.34, 0],
      [0.78, 0.30, 0]
    ],
    0.072,
    22,
    10,
    '#F9EFD7',
    body
  );

  return { height: 1.34, radius: 1.04, shadowScale: [2.04, 2.04] };
}

const BUILDERS = {
  1: buildStarCup,
  2: buildTrafficCone,
  3: buildPartyHat,
  4: buildMagicHat,
  5: buildFlowerPot,
  6: buildGiftBox,
  7: buildMetalBarrel,
  8: buildWaffleCone,
  9: buildGoldChalice,
  10: buildTeacup
};

export function createCup(id, styleIndex, kit, texLib) {
  const scale = TABLE_METRICS.cupScale || 1;
  const root = new THREE.Group();
  root.name = `cup-root-${id}`;
  root.scale.setScalar(scale);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `cup-body-${id}`;
  root.add(bodyGroup);

  const builder = BUILDERS[styleIndex] || BUILDERS[1];
  const metrics = builder(bodyGroup, kit, texLib);

  // Subtle grounded AO contact shadow (real directional shadow handles the cast silhouette)
  const shadowMesh = kit.makeContactShadow(
    metrics.shadowScale[0],
    metrics.shadowScale[1],
    0,
    0.009,
    0,
    root,
    0.22
  );

  // Generous invisible raycast cylinder covering full cup footprint
  const hitGeo = new THREE.CylinderGeometry(metrics.radius * 0.96, metrics.radius * 1.04, metrics.height + 0.18, 12);
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = (metrics.height + 0.18) / 2;
  hitMesh.userData.cupId = id;
  hitMesh.name = `cup-hit-${id}`;
  root.add(hitMesh);

  return {
    id,
    root,
    bodyGroup,
    shadowMesh,
    hitMesh,
    height: metrics.height,
    radius: metrics.radius,
    labelAnchorY: (metrics.height + 0.34) * scale,
    baseShadowScale: metrics.shadowScale
  };
}

export function createBall(colorHex, kit) {
  const r = TABLE_METRICS.ballRadius;
  const root = new THREE.Group();
  root.name = 'hidden-ball';
  root.visible = false;

  const ballMatOpts = { roughness: 0.18, metalness: 0.08 };
  const sphere = kit.makeSphere(r, colorHex, 0, r, 0, root, {
    segs: 24,
    contourScale: 1.04,
    ...ballMatOpts
  });

  // Crisp flat white glossy highlight cap sitting cleanly proud of sphere surface
  const shineGeo = new THREE.CircleGeometry(r * 0.22, 16);
  const shineMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.52, depthWrite: false });
  const shine = new THREE.Mesh(shineGeo, shineMat);
  const nx = -0.34;
  const ny = 0.42;
  const nz = 0.84;
  const nl = Math.hypot(nx, ny, nz);
  const px = (nx / nl) * r * 1.032;
  const py = r + (ny / nl) * r * 1.032;
  const pz = (nz / nl) * r * 1.032;
  shine.position.set(px, py, pz);
  shine.lookAt(px * 2, r + (py - r) * 2, pz * 2);
  shine.raycast = () => {};
  root.add(shine);

  const shadowMesh = kit.makeContactShadow(r * 2.55, r * 2.2, 0, 0.012, 0, root, 0.24);
  shadowMesh.renderOrder = 2;

  function setColor(nextHex) {
    sphere.material = kit.mat(nextHex, ballMatOpts);
  }

  return { root, sphere, shine, shadowMesh, setColor };
}
