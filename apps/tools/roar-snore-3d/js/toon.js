/**
 * Voice Meter 3D — Shared Chunky Toon Three.js r170 Kit
 * Provides crisp 3-step cel shading (NearestFilter), dark BackSide ink outlines,
 * reusable SVG-path extrusion plates, tapered tubes, and safe GPU disposal.
 */
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createToonKit() {
  // 3-step cel ramp; NearestFilter keeps chunky bands sharp in Three.js r170.
  const grad = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  grad.magFilter = THREE.NearestFilter;
  grad.minFilter = THREE.NearestFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;

  const toonCache = new Map();
  const flatCache = new Map();

  const ink = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    side: THREE.BackSide
  });
  ink.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normalize(normal) * 0.035;'
    );
  };
  ink.customProgramCacheKey = () => 'kk-roar-toon-ink-v1';

  const dk = flat(0x1e293b);

  function mat(color) {
    if (!toonCache.has(color)) {
      toonCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: grad }));
    }
    return toonCache.get(color);
  }

  function flat(color, opacity = 1) {
    const key = `${color}_${opacity}`;
    if (!flatCache.has(key)) {
      flatCache.set(
        key,
        new THREE.MeshBasicMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1
        })
      );
    }
    return flatCache.get(key);
  }

  function add(parent, geo, material, x = 0, y = 0, z = 0, line = true) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    if (line) {
      const outline = new THREE.Mesh(geo, ink);
      mesh.add(outline);
    }
    return mesh;
  }

  function group(parent, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  function ball(a, b = a, c = a) {
    const g = new THREE.SphereGeometry(1, 32, 24);
    g.scale(a, b, c);
    return g;
  }

  function cone(r, h) {
    return new THREE.ConeGeometry(r, h, 12);
  }

  function taper(pts, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])));
    const geo = new THREE.TubeGeometry(curve, 32, 1, 12);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i <= 32; i++) {
      const o = curve.getPointAt(i / 32);
      const r = r0 + ((r1 - r0) * i) / 32;
      for (let j = 0; j <= 12; j++) {
        const k = i * 13 + j;
        v.fromBufferAttribute(pos, k).sub(o).multiplyScalar(r).add(o);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Reuses flat SVG path commands (M, L, C) so extruded wings/ears preserve crisp toon silhouettes.
   */
  function plate(parent, d, ox, oy, material) {
    const shape = new THREE.Shape();
    const tokens = d.match(/[MLC]|-?\d+(?:\.\d+)?/g) || [];
    let i = 0;
    let cmd = 'M';
    const nextPt = () => [(Number(tokens[i++]) - ox) / 100, (oy - Number(tokens[i++])) / 100];

    while (i < tokens.length) {
      if (/[MLC]/.test(tokens[i])) cmd = tokens[i++];
      if (cmd === 'M') {
        const [x, y] = nextPt();
        shape.moveTo(x, y);
      } else if (cmd === 'L') {
        const [x, y] = nextPt();
        shape.lineTo(x, y);
      } else {
        const [cx1, cy1] = nextPt();
        const [cx2, cy2] = nextPt();
        const [x, y] = nextPt();
        shape.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
      }
    }

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
    const mesh = add(parent, extrudeGeo, material, 0, 0, 0, false);

    const pts = shape
      .getPoints(16)
      .map((p) => V(p.x, p.y, 0.035))
      .filter((p, idx, arr) => idx === 0 || p.distanceTo(arr[idx - 1]) > 0.001);

    const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.05), 120, 0.035, 6, true);
    add(mesh, rimGeo, dk, 0, 0, 0, false);
    return mesh;
  }

  function isSharedMaterial(material) {
    if (material === ink) return true;
    for (const m of toonCache.values()) {
      if (m === material) return true;
    }
    for (const m of flatCache.values()) {
      if (m === material) return true;
    }
    return false;
  }

  function disposeObject(root) {
    if (!root) return;
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();

    root.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m || isSharedMaterial(m)) return;
          materials.add(m);
          if (m.map && m.map !== grad) textures.add(m.map);
        });
      }
    });

    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }

  function disposeKit() {
    toonCache.forEach((m) => m.dispose());
    toonCache.clear();
    flatCache.forEach((m) => m.dispose());
    flatCache.clear();
    ink.dispose();
    grad.dispose();
  }

  return {
    grad,
    ink,
    dk,
    mat,
    flat,
    add,
    group,
    ball,
    cone,
    taper,
    plate,
    disposeObject,
    disposeKit
  };
}
