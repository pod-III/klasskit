import * as THREE from 'three';
import {
  GRAD_PRESETS,
  PAL_ACCENT,
  PAL_PRIMARY,
  PAL_SECONDARY,
  PAL_SHADOW,
  PAL_WARM,
  addSoftContactShadow,
  gradMat,
  makeBalcony,
  makeBikeSymbolTex,
  makeFloatingIconPlaque,
  makeGradientTree,
  makeHvacUnit,
  makeRoofParapet,
  makeRoofPlanter,
  makeRooftopPergola,
  makeRoundedBox,
  makeSolarArray,
  vectorMat,
} from './buildings.js';

// =========================================================================
// EXPANDED @PLAYFUL_ISOMETRIC_VECTOR NEIGHBORHOODS & STREETSCAPE
// Surrounds the 30 core landmarks with candy-bright apartments, solar
// offices, curved corner shops, pocket parks, kiosks, bike lanes, traffic
// signals, benches, and floating 3D rounded-square icon plaques.
// =========================================================================

function addApartmentTower(parent, makeWindowMat, opts) {
  const {
    x, z, w = 13, h = 18, d = 11,
    grad = GRAD_PRESETS.pinkYellow,
    rows = 4, cols = 3,
    roofKind = 'garden', // 'garden' | 'solar' | 'pergola' | 'hvac'
    balconies = true,
    awningTex = null,
    curved = false,
  } = opts;

  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Soft off-white podium base
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.8, 0.5, d + 0.8),
    vectorMat('#DDE0EC')
  );
  plinth.position.y = 0.25;
  g.add(plinth);

  // Main candy-gradient recessed-window tower
  const body = makeRoundedBox(w, h, d, curved ? Math.min(w, d) * 0.36 : 1.15, {
    wall: grad[0],
    topHex: grad[1],
    rows,
    cols,
    winHex: '#FFF6D6',
    capColor: grad[1],
  }, makeWindowMat);
  body.position.y = 0.5;
  g.add(body);

  // Crisp roof parapet rim
  makeRoofParapet(w, d, 0.85, grad[1], g, 0, 0.5 + h, 0);

  // Projecting translucent balconies along front & side
  if (balconies && h >= 12) {
    const levels = rows >= 4 ? [0.34, 0.60, 0.84] : [0.45, 0.78];
    levels.forEach((f, idx) => {
      const bx = (idx % 2 === 0 ? -1 : 1) * (w * 0.22);
      makeBalcony(Math.min(4.2, w * 0.34), 1.6, '#FFFFFF', g, bx, 0.5 + h * f, d / 2 + 0.65, grad[1]);
    });
  }

  // Ground-floor striped awning
  if (awningTex) {
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w * 0.65, 8.2), 0.28, 2.3),
      vectorMat('#FFFFFF', { map: awningTex })
    );
    aw.position.set(0, 3.6, d / 2 + 1.0);
    aw.rotation.x = 0.26;
    g.add(aw);
  }

  // Playful rooftop features
  const ry = 0.5 + h + 0.05;
  if (roofKind === 'solar') {
    makeSolarArray(2, Math.max(1, Math.floor(d / 6)), g, 0, ry, 0);
  } else if (roofKind === 'pergola') {
    makeRooftopPergola(Math.min(w - 2.6, 7.2), Math.min(d - 2.6, 5.4), '#1EB2B8', g, 0, ry, 0);
    makeRoofPlanter(Math.min(w - 3.2, 5.6), 1.5, g, 0, ry, d / 2 - 1.6);
  } else if (roofKind === 'hvac') {
    const ph = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, 2.4, d * 0.32), gradMat(grad[0], grad[1], -1.2, 1.2));
    ph.position.set(-w * 0.18, ry + 1.2, -d * 0.16);
    g.add(ph);
    makeHvacUnit(g, w * 0.22, ry, d * 0.15);
  } else {
    // Rooftop garden with lush planters & mini teardrop trees
    makeRoofPlanter(Math.max(3.5, w - 3.4), 1.8, g, 0, ry, -d / 2 + 1.8);
    makeRoofPlanter(Math.max(3.5, w - 3.4), 1.8, g, 0, ry, d / 2 - 1.8);
    const t = makeGradientTree('teardrop', 0.52, '#1A969C', '#74C980');
    t.position.set(w * 0.22, ry, 0);
    g.add(t);
  }

  addSoftContactShadow(0.8, 0.04, 0.8, w * 0.62, d * 0.62, g, 0.28);
  parent.add(g);
  return {
    minX: x - w / 2 - 1.1,
    maxX: x + w / 2 + 1.1,
    minZ: z - d / 2 - 1.1,
    maxZ: z + d / 2 + 1.1,
  };
}

function addPastelVilla(parent, x, z, grad = GRAD_PRESETS.peachGold, roofColor = '#F46197') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const w = 9.5, h = 6.2, d = 8.4;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    gradMat(grad[0], grad[1], -h / 2, h / 2)
  );
  body.position.y = h / 2 + 0.2;
  g.add(body);
  // Crisp white eaves trim + pitched hip roof
  const eaves = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.35, d + 0.6), vectorMat('#FFFFFF'));
  eaves.position.y = h + 0.32;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.6, 4), gradMat(roofColor, '#FFD95E', -1.8, 1.8));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 1, 0.94);
  roof.position.y = h + 2.25;
  g.add(eaves, roof);
  // Glowing window & door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.25), vectorMat('#FFFFFF'));
  door.position.set(0, 1.45, d / 2 + 0.08);
  const winMat = vectorMat('#FFF7DC', { gloss: 0.4 });
  [-2.6, 2.6].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 0.2), winMat);
    win.position.set(wx, 3.4, d / 2 + 0.06);
    g.add(win);
  });
  g.add(door);
  addSoftContactShadow(0.6, 0.04, 0.6, 6.2, 5.6, g, 0.28);
  parent.add(g);
  return { minX: x - 5.8, maxX: x + 5.8, minZ: z - 5.2, maxZ: z + 5.2 };
}

function addBoardwalkKiosk(parent, x, z, grad, awningTex) {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 4.0), gradMat(grad[0], grad[1], -1.7, 1.7));
  base.position.y = 1.7;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 1.2), vectorMat('#FFFFFF'));
  counter.position.set(0, 1.45, 2.2);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.26, 2.2), vectorMat('#FFFFFF', { map: awningTex }));
  aw.position.set(0, 3.2, 2.1);
  aw.rotation.x = 0.24;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 4.6), vectorMat('#FFFFFF'));
  cap.position.y = 3.6;
  g.add(base, counter, aw, cap);
  addSoftContactShadow(0.3, 0.02, 0.3, 3.6, 2.8, g, 0.32);
  parent.add(g);
}

function addTrafficSignal(parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.4, 6), vectorMat(PAL_SHADOW));
  pole.position.y = 2.7;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.6), vectorMat('#FFFFFF'));
  head.position.set(0, 5.2, 0);
  const lGeo = new THREE.CircleGeometry(0.22, 10);
  [
    [0.56, '#F46197'],
    [0.0, '#FFD94A'],
    [-0.56, '#4AD9A8'],
  ].forEach(([dy, col]) => {
    const l = new THREE.Mesh(lGeo, new THREE.MeshBasicMaterial({ color: col }));
    l.position.set(0, 5.2 + dy, 0.32);
    const lb = l.clone();
    lb.position.z = -0.32;
    lb.rotation.y = Math.PI;
    g.add(l, lb);
  });
  g.add(pole, head);
  parent.add(g);
}

function addBench(parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.18, z);
  g.rotation.y = ry;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 0.9), vectorMat('#E6B27B'));
  seat.position.y = 0.72;
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 0.16), vectorMat('#F2C58E'));
  back.position.set(0, 1.15, -0.36);
  [-1.3, 1.3].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.8), vectorMat(PAL_SHADOW));
    leg.position.set(lx, 0.36, 0);
    g.add(leg);
  });
  g.add(seat, back);
  parent.add(g);
}

function addPlazaSlab(parent, x0, x1, z0, z1, colA = '#D5D8E6', colB = '#E5E7F0') {
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(x1 - x0, 0.36, z1 - z0),
    gradMat(colA, colB, -0.18, 0.18)
  );
  slab.position.set((x0 + x1) / 2, 0.0, (z0 + z1) / 2);
  parent.add(slab);
}

export function buildNeighborhood(scene, { Tex, makeWindowMat, aabbs }) {
  const group = new THREE.Group();
  group.name = 'expanded-neighborhood';
  scene.add(group);
  const iconPlaques = [];

  // -----------------------------------------------------------------------
  // 1. SIDEWALK SUPER-BLOCK SLABS FOR NEW OUTER DISTRICTS
  // -----------------------------------------------------------------------
  // East Column (x: 137.5 .. 174.5)
  addPlazaSlab(group, 137.5, 174.5, -70.5, -33.5, '#D4D6E6', '#E4E5F0');
  addPlazaSlab(group, 137.5, 174.5, -18.5, 18.5, '#DDD8DC', '#EBE6E8');
  addPlazaSlab(group, 137.5, 174.5, 33.5, 70.5, '#59B682', '#78CC96'); // East Pocket Park
  // West Column (x: -174.5 .. -137.5, skipping Farm at z in [-18, 18])
  addPlazaSlab(group, -174.5, -137.5, -70.5, -33.5, '#D4D6E6', '#E4E5F0');
  addPlazaSlab(group, -174.5, -137.5, 33.5, 70.5, '#64B882', '#82CC96');
  // North Row South of Railway (z: -102.5 .. -85.5, skipping Train Station x in [26..78])
  addPlazaSlab(group, -174.5, -137.5, -102.5, -85.5, '#64B882', '#82CC96');
  addPlazaSlab(group, -122.5, -85.5, -102.5, -85.5, '#D2DCEB', '#E3EAF4');
  addPlazaSlab(group, -70.5, -33.5, -102.5, -85.5, '#59B682', '#78CC96');
  addPlazaSlab(group, -18.5, 18.5, -102.5, -85.5, '#DCD8D8', '#EAE6E6');
  addPlazaSlab(group, 85.5, 122.5, -102.5, -85.5, '#D6D4E5', '#E5E4F0');
  addPlazaSlab(group, 137.5, 174.5, -102.5, -85.5, '#DDD6D8', '#EBE5E6');
  // North Hills District (z: -174 .. -138, east of Airport runway)
  addPlazaSlab(group, 30, 74, -174, -138, '#59B682', '#78CC96'); // North Pine Park
  addPlazaSlab(group, 84, 126, -174, -138, '#D6D4E5', '#E5E4F0');
  addPlazaSlab(group, 136, 174, -174, -138, '#DCD8D8', '#EAE6E6');

  // -----------------------------------------------------------------------
  // 2. EAST DISTRICT — Solar Offices, Candy Apartments & Corner Bakery
  // -----------------------------------------------------------------------
  // NE block (-70..-34)
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 147, z: -58, w: 14, h: 20, d: 13, grad: GRAD_PRESETS.cyanPurple, rows: 5, cols: 3, roofKind: 'solar',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 165, z: -46, w: 13, h: 15, d: 14, grad: GRAD_PRESETS.tealMint, rows: 4, cols: 3, roofKind: 'pergola', awningTex: Tex.awningTeal,
  }));
  // East Central (-18..18)
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 148, z: -8, w: 13, h: 17, d: 12, grad: GRAD_PRESETS.pinkYellow, rows: 4, cols: 3, roofKind: 'garden', curved: true, awningTex: Tex.awningCoral,
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 165, z: 7, w: 13, h: 23, d: 13, grad: GRAD_PRESETS.lavenderIce, rows: 5, cols: 3, roofKind: 'hvac',
  }));
  // SE East Pocket Park & Lofts (34..70)
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 164, z: 45, w: 13, h: 16, d: 12, grad: GRAD_PRESETS.peachGold, rows: 4, cols: 3, roofKind: 'pergola', awningTex: Tex.awningCoral,
  }));
  // Curved winding park path + fountain + trees + benches
  const epPath = new THREE.Mesh(new THREE.BoxGeometry(16, 0.16, 3.2), vectorMat('#DFCCA4'));
  epPath.position.set(149, 0.2, 56);
  const epPath2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 18), vectorMat('#DFCCA4'));
  epPath2.position.set(148, 0.2, 52);
  group.add(epPath, epPath2);
  const epFnt = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 16), vectorMat('#E4E6F0'));
  epFnt.position.set(148, 0.45, 56);
  const epWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.18, 16), vectorMat('#2E9ED8', { gloss: 0.8 }));
  epWater.position.set(148, 0.82, 56);
  group.add(epFnt, epWater);
  [[142, 42, 'pine'], [153, 41, 'teardrop'], [143, 64, 'faceted'], [161, 63, 'puff'], [169, 62, 'pine']].forEach(([tx, tz, k], i) => {
    const t = makeGradientTree(k, 1.05 + (i % 2) * 0.16, i % 2 ? '#1A969C' : '#26A67E', '#7AC980');
    t.position.set(tx, 0.18, tz);
    group.add(t);
  });
  addBench(group, 154, 52, Math.PI / 2);
  addBench(group, 142, 54, -Math.PI / 2);

  // -----------------------------------------------------------------------
  // 3. WEST DISTRICT — Meadow Apartments, Pastel Villas & Community Garden
  // -----------------------------------------------------------------------
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: -148, z: -56, w: 14, h: 16, d: 13, grad: GRAD_PRESETS.orangeMagenta, rows: 4, cols: 3, roofKind: 'garden', curved: true,
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: -165, z: -45, w: 13, h: 19, d: 12, grad: GRAD_PRESETS.skyBlue, rows: 4, cols: 3, roofKind: 'solar',
  }));
  // SW Pastel Villas & Community Garden
  aabbs.push(addPastelVilla(group, -148, 44, GRAD_PRESETS.peachGold, '#F46197'));
  aabbs.push(addPastelVilla(group, -165, 59, GRAD_PRESETS.mintEmerald, '#4FC3F7'));
  [[-164, 42, 'teardrop'], [-146, 61, 'pine'], [-155, 52, 'faceted']].forEach(([tx, tz, k], i) => {
    const t = makeGradientTree(k, 1.12, '#1A969C', '#74C980');
    t.position.set(tx, 0.18, tz);
    group.add(t);
  });
  addBench(group, -155, 64, 0);

  // -----------------------------------------------------------------------
  // 4. NORTH ROW (SOUTH OF RAILWAY) — Station Plaza, Offices & Pines
  // -----------------------------------------------------------------------
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: -104, z: -94, w: 20, h: 11, d: 11, grad: GRAD_PRESETS.aquaSky, rows: 2, cols: 5, roofKind: 'solar', balconies: false,
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: -6, z: -94, w: 12, h: 17, d: 10, grad: GRAD_PRESETS.pinkYellow, rows: 4, cols: 3, roofKind: 'garden',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 10, z: -94, w: 12, h: 14, d: 10, grad: GRAD_PRESETS.tealMint, rows: 3, cols: 3, roofKind: 'pergola',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 96, z: -94, w: 12, h: 18, d: 10, grad: GRAD_PRESETS.lavenderIce, rows: 4, cols: 3, roofKind: 'hvac',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 112, z: -94, w: 12, h: 13, d: 10, grad: GRAD_PRESETS.peachGold, rows: 3, cols: 3, roofKind: 'solar',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 156, z: -94, w: 18, h: 16, d: 11, grad: GRAD_PRESETS.coralPink, rows: 4, cols: 4, roofKind: 'pergola', curved: true, awningTex: Tex.awningCoral,
  }));
  // North Park Pine Strips
  [[-168, -94, 'pine'], [-156, -95, 'teardrop'], [-144, -93, 'faceted'], [-62, -94, 'pine'], [-50, -93, 'puff'], [-40, -95, 'teardrop']].forEach(([tx, tz, k], i) => {
    const t = makeGradientTree(k, 1.05 + (i % 3) * 0.14, '#1A969C', '#76C972');
    t.position.set(tx, 0.18, tz);
    group.add(t);
  });

  // -----------------------------------------------------------------------
  // 5. NORTH HILLS DISTRICT (z: -174 .. -138, east of Airport runway)
  // -----------------------------------------------------------------------
  // North Pine Reserve
  [[38, -162, 'pine'], [48, -148, 'teardrop'], [56, -165, 'faceted'], [66, -152, 'pine'], [42, -146, 'puff'], [62, -160, 'teardrop']].forEach(([tx, tz, k], i) => {
    const t = makeGradientTree(k, 1.2 + (i % 2) * 0.25, '#1A969C', '#74C980');
    t.position.set(tx, 0.18, tz);
    group.add(t);
  });
  addBench(group, 52, -154, 0);
  // Skyline Apartments & Eco Solar Campus
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 96, z: -158, w: 15, h: 24, d: 13, grad: GRAD_PRESETS.cyanPurple, rows: 6, cols: 3, roofKind: 'solar',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 116, z: -150, w: 13, h: 18, d: 12, grad: GRAD_PRESETS.pinkYellow, rows: 4, cols: 3, roofKind: 'garden',
  }));
  aabbs.push(addApartmentTower(group, makeWindowMat, {
    x: 148, z: -158, w: 16, h: 14, d: 13, grad: GRAD_PRESETS.tealMint, rows: 3, cols: 4, roofKind: 'solar', curved: true,
  }));
  aabbs.push(addPastelVilla(group, 165, -148, GRAD_PRESETS.amberCream, '#4FC3F7'));

  // -----------------------------------------------------------------------
  // 6. COASTAL BOARDWALK KIOSKS
  // -----------------------------------------------------------------------
  addBoardwalkKiosk(group, -156, 87.2, GRAD_PRESETS.coralPink, Tex.awningCoral);
  addBoardwalkKiosk(group, -66, 87.2, GRAD_PRESETS.tealMint, Tex.awningTeal);
  addBoardwalkKiosk(group, 66, 87.2, GRAD_PRESETS.amberCream, Tex.awningCoral);
  addBoardwalkKiosk(group, 156, 87.2, GRAD_PRESETS.skyBlue, Tex.awningTeal);

  // -----------------------------------------------------------------------
  // 7. STREETSCAPE: TRAFFIC SIGNALS & WHITE BIKE-LANE DECALS
  // -----------------------------------------------------------------------
  [
    [-130, -26], [-78, 26], [-26, 26], [26, -26], [26, 26],
    [78, -26], [78, 26], [130, -26], [130, 26], [26, 78], [-26, 78],
  ].forEach(([ix, iz]) => {
    addTrafficSignal(group, ix + 6.3, iz + 6.3, Math.PI * 0.25);
  });

  const bikeTex = makeBikeSymbolTex();
  const bikeDecalMat = new THREE.MeshBasicMaterial({
    map: bikeTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const bikeGeo = new THREE.PlaneGeometry(3.2, 3.2);
  [
    [-104, 29.2, 0], [-52, 29.2, 0], [0, 29.2, 0], [52, 29.2, 0], [104, 29.2, 0], [156, 29.2, 0],
    [-104, 81.2, 0], [0, 81.2, 0], [104, 81.2, 0], [156, 81.2, 0],
    [-52, -22.8, 0], [52, -22.8, 0], [104, -22.8, 0], [156, -22.8, 0],
    [29.2, 0, Math.PI / 2], [81.2, 0, Math.PI / 2], [133.2, 0, Math.PI / 2], [-133.2, 0, Math.PI / 2],
  ].forEach(([bx, bz, ry]) => {
    const m = new THREE.Mesh(bikeGeo, bikeDecalMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = ry;
    m.position.set(bx, 0.125, bz);
    m.raycast = () => {};
    m.userData.isDecor = true;
    group.add(m);
  });

  // Extra street trees lining the new outer avenues
  [[178, -62], [178, 0], [178, 56], [-178, -60], [-178, 54], [20, -134], [90, -134], [150, -134]].forEach(([tx, tz], i) => {
    const t = makeGradientTree(i % 2 ? 'teardrop' : 'pine', 0.92, '#1A969C', '#74C980');
    t.position.set(tx, 0.1, tz);
    group.add(t);
  });

  // -----------------------------------------------------------------------
  // 7B. STREETSCAPE REALISM: FLOWER PLANTERS, BINS, SEESAW & BEACH LOUNGERS
  // -----------------------------------------------------------------------
  function addFlowerBed(x, z, w = 5.2, d = 2.0) {
    const fb = new THREE.Group();
    fb.position.set(x, 0.18, z);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), vectorMat('#E4E6F0'));
    rim.position.y = 0.22;
    const turf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.35, 0.5, d - 0.35), vectorMat('#4EA876'));
    turf.position.y = 0.24;
    fb.add(rim, turf);
    const fCols = ['#F46197', '#FFD94A', '#4FC3F7', '#B89EFF'];
    const fGeo = new THREE.SphereGeometry(0.32, 8, 8);
    for (let i = 0; i < 5; i++) {
      const fl = new THREE.Mesh(fGeo, vectorMat(fCols[i % fCols.length]));
      fl.position.set((i - 2) * ((w - 1.2) / 4), 0.62, ((i % 2) * 2 - 1) * (d * 0.16));
      fb.add(fl);
    }
    group.add(fb);
  }
  [
    [-12, 14, 5.4, 2.0], [12, 14, 5.4, 2.0], [-42, -12, 4.8, 1.8],
    [142, 37, 4.6, 1.8], [160, 68, 4.8, 1.8], [-152, 66, 5.0, 1.8],
    [42, -142, 5.2, 2.0], [64, -142, 5.2, 2.0],
  ].forEach(([fx, fz, fw, fd]) => addFlowerBed(fx, fz, fw, fd));

  // Sidewalk pastel trash/recycling bins & mailboxes
  const binGeo = new THREE.CylinderGeometry(0.38, 0.32, 1.15, 10);
  [[-19, 20], [19, 20], [72, 20], [124, 20], [-72, 84], [20, 84], [80, 84], [142, 84]].forEach(([bx, bz], i) => {
    const bin = new THREE.Mesh(binGeo, gradMat(i % 2 ? '#1EB2B8' : '#4FC3F7', '#FFFFFF', -0.5, 0.6));
    bin.position.set(bx, 0.72, bz);
    group.add(bin);
  });

  // Playful Park Seesaw near playground slide & swing set
  const seesaw = new THREE.Group();
  seesaw.position.set(-12, 0.25, 10.5);
  const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 3), vectorMat('#4FC3F7'));
  fulcrum.position.y = 0.45;
  const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 0.65), gradMat('#F46197', '#FFD94A', -2.2, 2.2));
  plank.position.y = 0.95;
  plank.rotation.z = 0.16;
  seesaw.add(fulcrum, plank);
  group.add(seesaw);

  // Pastel wooden beach loungers flanking the umbrellas on the sandy cove
  [[-21.5, 107.2, 0], [-5.5, 111.2, 0.15], [12.5, 110.2, -0.15], [28.5, 112.2, 0]].forEach(([lx, lz, ry]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.08, lz);
    lg.rotation.y = ry;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 3.0), vectorMat('#FFFFFF'));
    bed.position.y = 0.36;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.25), vectorMat('#F46197'));
    back.position.set(0, 0.68, -1.25);
    back.rotation.x = 0.58;
    lg.add(bed, back);
    group.add(lg);
  });

  // Surfboard rack by East Boardwalk kiosk
  const rack = new THREE.Group();
  rack.position.set(60, 0.2, 89.2);
  [['#F46197', -0.9], ['#FFD94A', 0], ['#1EB2B8', 0.9]].forEach(([col, dx]) => {
    const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 2.2, 4, 8), vectorMat(col));
    board.position.set(dx, 1.5, 0);
    board.rotation.z = 0.08;
    board.scale.set(1, 1, 0.24);
    rack.add(board);
  });
  group.add(rack);

  // -----------------------------------------------------------------------
  // 8. FLOATING 3D ROUNDED-SQUARE ICON PLAQUES (Signature Reference Detail!)
  // -----------------------------------------------------------------------
  const plaqueDefs = [
    { kind: 'park',     x: -26,  y: 26, z: 0,    a: '#1EB2B8', b: '#5CE0A0' },
    { kind: 'cafe',     x: 52,   y: 30, z: 55.5, a: '#1EB2B8', b: '#4AD9A8' },
    { kind: 'city',     x: 52,   y: 62, z: -9.5, a: '#4FC3F7', b: '#9F8CF7' },
    { kind: 'train',    x: 52,   y: 32, z: -93,  a: '#F46197', b: '#FFAE5C' },
    { kind: 'plane',    x: -78,  y: 36, z: -154, a: '#4FC3F7', b: '#1EB2B8' },
    { kind: 'anchor',   x: -104, y: 36, z: 106,  a: '#1EB2B8', b: '#4FC3F7' },
    { kind: 'umbrella', x: 0,    y: 22, z: 108,  a: '#F46197', b: '#FFD94A' },
    { kind: 'bag',      x: -104, y: 27, z: 36.5, a: '#F46197', b: '#FF9E6E' },
    { kind: 'health',   x: 104,  y: 28, z: -9.5, a: '#F46197', b: '#4FC3F7' },
    { kind: 'city',     x: 156,  y: 36, z: -8,   a: '#1EB2B8', b: '#9F8CF7' },
    { kind: 'park',     x: 148,  y: 24, z: 56,   a: '#1EB2B8', b: '#9CEAA0' },
    { kind: 'book',     x: 0,    y: 30, z: -52,  a: '#4FC3F7', b: '#1EB2B8' },
  ];
  plaqueDefs.forEach((pd, idx) => {
    const pq = makeFloatingIconPlaque(pd.kind, pd.a, pd.b, 8.6);
    pq.position.set(pd.x, pd.y, pd.z);
    pq.rotation.y = -0.35; // gently angled toward the default isometric hero camera
    group.add(pq);
    iconPlaques.push({ g: pq, baseY: pd.y, ph: idx * 0.72 });
  });

  return { group, iconPlaques };
}
