/**
 * Magic Cups 3D — Lit PBR Rendering Kit with Soft Shadows & Subtle Crease Outlines
 *   - Physically-based MeshStandardMaterial supporting real directional & hemisphere shadows
 *   - Per-material roughness, metalness, emissive, and unlit support (skies, halos, flames)
 *   - Subtle Slate-Blue (#4B5B8F) crease EdgesGeometry & BackSide contours (no shadow casting)
 *   - Soft radial AO contact shadow planes & clean GPU disposal
 */
import * as THREE from 'three';

const OUTLINE_COLOR = '#4B5B8F';
const SOFT_OUTLINE_COLOR = '#5A6B9C';

export function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(38, 48, 76, 0.72)');
  g.addColorStop(0.50, 'rgba(46, 58, 92, 0.42)');
  g.addColorStop(0.82, 'rgba(58, 72, 110, 0.14)');
  g.addColorStop(1.0, 'rgba(58, 72, 110, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVectorKit() {
  const sharedUniforms = {
    uLightDir:   { value: new THREE.Vector3(0.42, 0.68, 0.72).normalize() },
    uLightColor: { value: new THREE.Color('#FFFBF2') },
    uBright:     { value: 1.0 },
    uShadeMix:   { value: 0.34 },
    uLampTint:   { value: new THREE.Color('#FFE6AE') },
    uLampAmount: { value: 0.0 }
  };

  const texSoftShadow = createSoftShadowTexture();
  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);

  const edgeLineMat = new THREE.LineBasicMaterial({
    color: OUTLINE_COLOR,
    transparent: true,
    opacity: 0.24
  });
  const edgeLineSoftMat = new THREE.LineBasicMaterial({
    color: SOFT_OUTLINE_COLOR,
    transparent: true,
    opacity: 0.14
  });
  const thinOutlineMat = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.26,
    depthWrite: false
  });

  const edgeGeoCache = new WeakMap();
  const matCache = new Map();
  const shadowMatCache = new Map();

  function setMood(isDark) {
    if (isDark) {
      sharedUniforms.uLightColor.value.set('#E2EBFF');
      sharedUniforms.uBright.value = 0.88;
      sharedUniforms.uShadeMix.value = 0.42;
      sharedUniforms.uLampAmount.value = 0.18;
      edgeLineMat.opacity = 0.28;
      edgeLineSoftMat.opacity = 0.18;
      thinOutlineMat.opacity = 0.30;
    } else {
      sharedUniforms.uLightColor.value.set('#FFFBF2');
      sharedUniforms.uBright.value = 1.0;
      sharedUniforms.uShadeMix.value = 0.34;
      sharedUniforms.uLampAmount.value = 0.0;
      edgeLineMat.opacity = 0.24;
      edgeLineSoftMat.opacity = 0.14;
      thinOutlineMat.opacity = 0.26;
    }
  }

  function mat(color, opts = null) {
    const opacity = opts && opts.opacity !== undefined ? opts.opacity : 1.0;
    const map = opts?.map || null;
    const side = opts && opts.side !== undefined ? opts.side : THREE.FrontSide;
    const transparent = Boolean(opts?.transparent) || opacity < 1;
    const depthWrite = opts && opts.depthWrite !== undefined ? opts.depthWrite : !transparent;
    const unlit = Boolean(opts?.unlit);
    const roughness = opts && opts.roughness !== undefined ? opts.roughness : 0.72;
    const metalness = opts && opts.metalness !== undefined ? opts.metalness : 0.04;
    const emissive = opts?.emissive || null;
    const emissiveIntensity = opts && opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : (emissive ? 0.65 : 0.0);
    const envMapIntensity = opts && opts.envMapIntensity !== undefined ? opts.envMapIntensity : 1.0;

    const key = [
      unlit ? 'U' : 'S',
      color,
      map ? map.uuid : '',
      opacity.toFixed(2),
      side,
      transparent ? 1 : 0,
      depthWrite ? 1 : 0,
      roughness.toFixed(2),
      metalness.toFixed(2),
      emissive || '',
      emissiveIntensity.toFixed(2),
      envMapIntensity.toFixed(2)
    ].join('|');

    let cached = matCache.get(key);
    if (!cached) {
      if (unlit) {
        cached = new THREE.MeshBasicMaterial({
          color: new THREE.Color(color),
          map,
          opacity,
          transparent,
          depthWrite,
          side
        });
      } else {
        cached = new THREE.MeshStandardMaterial({
          color: new THREE.Color(color),
          map,
          opacity,
          transparent,
          depthWrite,
          side,
          roughness,
          metalness,
          emissive: emissive ? new THREE.Color(emissive) : new THREE.Color('#000000'),
          emissiveIntensity,
          envMapIntensity
        });
      }
      matCache.set(key, cached);
    }
    return cached;
  }

  function addEdgeLines(mesh, strong = false, angle = 34) {
    if (!mesh?.geometry) return;
    let eGeo;
    if (angle === 34) {
      eGeo = edgeGeoCache.get(mesh.geometry);
      if (!eGeo) {
        eGeo = new THREE.EdgesGeometry(mesh.geometry, 34);
        edgeGeoCache.set(mesh.geometry, eGeo);
      }
    } else {
      eGeo = new THREE.EdgesGeometry(mesh.geometry, angle);
    }
    const lines = new THREE.LineSegments(eGeo, strong ? edgeLineMat : edgeLineSoftMat);
    lines.raycast = () => {};
    lines.castShadow = false;
    lines.receiveShadow = false;
    lines.name = 'outline';
    mesh.add(lines);
  }

  function addThinContour(mesh, scale = 1.04) {
    const hull = new THREE.Mesh(mesh.geometry, thinOutlineMat);
    hull.scale.setScalar(scale);
    hull.raycast = () => {};
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.name = 'outline';
    mesh.add(hull);
  }

  function addMesh(geo, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const m = new THREE.Mesh(geo, mat(color, opts));
    m.position.set(x, y, z);
    const isTransparent = Boolean(opts?.transparent) || (opts?.opacity !== undefined && opts.opacity < 1);
    const isUnlit = Boolean(opts?.unlit);
    m.castShadow = opts?.castShadow !== undefined ? Boolean(opts.castShadow) : (!isTransparent && !isUnlit);
    m.receiveShadow = opts?.receiveShadow !== undefined ? Boolean(opts.receiveShadow) : (!isTransparent && !isUnlit);

    const skipOutline = Boolean(opts?.noEdge) || isTransparent || isUnlit;
    if (!skipOutline) {
      if (opts?.contour || geo.type === 'SphereGeometry') {
        addThinContour(m, opts?.contourScale || 1.032);
      } else {
        addEdgeLines(m, Boolean(opts?.strongEdge), opts?.edgeAngle || 34);
      }
    }
    if (opts?.castRay === false) m.raycast = () => {};
    if (parent) parent.add(m);
    return m;
  }

  function makeBox(w, h, d, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const geo = new THREE.BoxGeometry(w, h, d);
    return addMesh(geo, color, x, y, z, parent, opts);
  }

  function makeCyl(rt, rb, h, segs, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, segs, 1, Boolean(opts?.openEnded));
    return addMesh(geo, color, x, y, z, parent, opts);
  }

  function makeSphere(r, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const wSegs = opts?.segs || 24;
    const hSegs = Math.max(12, Math.round(wSegs * 0.72));
    const geo = new THREE.SphereGeometry(r, wSegs, hSegs);
    if (opts?.scale) geo.scale(opts.scale[0], opts.scale[1], opts.scale[2]);
    return addMesh(geo, color, x, y, z, parent, { ...opts, contour: opts?.noEdge ? false : true });
  }

  function makeLathe(pts, segs, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const vecs = pts.map(([r, yVal]) => new THREE.Vector2(Math.max(0.002, r), yVal));
    const geo = new THREE.LatheGeometry(vecs, segs);
    return addMesh(geo, color, x, y, z, parent, opts);
  }

  function makeTube(pts, radius, tubularSegs, radialSegs, color, parent = null, opts = null) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), Boolean(opts?.closed));
    const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, Boolean(opts?.closed));
    const m = addMesh(geo, color, 0, 0, 0, parent, { ...opts, edgeAngle: opts?.edgeAngle || 48 });
    return m;
  }

  function makeExtrude(shape, depth, bevel, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: bevel > 0 ? 1 : 0,
      curveSegments: 14
    });
    if (opts?.center !== false) geo.center();
    return addMesh(geo, color, x, y, z, parent, opts);
  }

  function makeContactShadow(w, d, x = 0, y = 0.009, z = 0, parent = null, opacity = 0.56) {
    const key = opacity.toFixed(2);
    let sm = shadowMatCache.get(key);
    if (!sm) {
      sm = new THREE.MeshBasicMaterial({
        map: texSoftShadow,
        transparent: true,
        opacity: Number(key),
        depthWrite: false
      });
      shadowMatCache.set(key, sm);
    }
    const m = new THREE.Mesh(unitPlaneGeo, sm);
    m.scale.set(w, d, 1);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.raycast = () => {};
    m.renderOrder = 1;
    if (parent) parent.add(m);
    return m;
  }

  function isSharedMaterial(m) {
    if (m === edgeLineMat || m === edgeLineSoftMat || m === thinOutlineMat) return true;
    for (const c of matCache.values()) if (c === m) return true;
    for (const s of shadowMatCache.values()) if (s === m) return true;
    return false;
  }

  function disposeObject(root, { keepGeometries = false } = {}) {
    if (!root) return;
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    root.traverse((obj) => {
      if (obj.geometry && obj.geometry !== unitPlaneGeo && !keepGeometries) {
        geos.add(obj.geometry);
        const cachedEdge = edgeGeoCache.get(obj.geometry);
        if (cachedEdge) {
          geos.add(cachedEdge);
          edgeGeoCache.delete(obj.geometry);
        }
      }
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        list.forEach((m) => {
          if (!m || isSharedMaterial(m)) return;
          mats.add(m);
          if (m.map && m.map !== texSoftShadow) texs.add(m.map);
        });
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  }

  function disposeKit() {
    matCache.forEach((m) => {
      if (m.uniforms?.uMap?.value && m.uniforms.uMap.value !== texSoftShadow) {
        // Textures are owned and disposed by textures.js cache
      }
      m.dispose();
    });
    matCache.clear();
    shadowMatCache.forEach((m) => m.dispose());
    shadowMatCache.clear();
    edgeLineMat.dispose();
    edgeLineSoftMat.dispose();
    thinOutlineMat.dispose();
    texSoftShadow.dispose();
    unitPlaneGeo.dispose();
  }

  return {
    sharedUniforms,
    unitPlaneGeo,
    mat,
    addEdgeLines,
    addThinContour,
    addMesh,
    makeBox,
    makeCyl,
    makeSphere,
    makeLathe,
    makeTube,
    makeExtrude,
    makeContactShadow,
    setMood,
    disposeObject,
    disposeKit
  };
}
