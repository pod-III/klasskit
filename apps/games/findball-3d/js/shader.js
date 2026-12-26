/**
 * Magic Cups 3D — Flat-Vector 3-Plane Isometric Rendering Kit
 * Implements KlassKit's 3d-app-aesthetic-approach skill:
 *   - Pure solid flat colors + stepped 3-plane directional contrast (no fuzzy gradients)
 *   - Subtle Slate-Blue (#4B5B8F) crease EdgesGeometry & BackSide thin contours
 *   - Multi-part sculpted geometry helpers (makeLathe, makeTube, makeExtrude, makeBox, makeCyl)
 *   - Radial Slate-Blue contact shadow planes & clean GPU disposal
 */
import * as THREE from 'three';

const OUTLINE_COLOR = '#4B5B8F';
const SOFT_OUTLINE_COLOR = '#5A6B9C';

const VECTOR_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VECTOR_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform float uBright;
  uniform float uShadeMix;
  uniform vec3 uLampTint;
  uniform float uLampAmount;
  uniform float uOpacity;
  uniform float uUseMap;
  uniform sampler2D uMap;
  uniform float uGlowStrength;

  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    vec3 base = uColor;
    float alpha = uOpacity;
    if (uUseMap > 0.5) {
      vec4 texel = texture2D(uMap, vUv);
      base *= texel.rgb;
      alpha *= texel.a;
    }
    if (alpha < 0.02) discard;

    // Stepped flat 3-plane shading: bright top, crisp mid front, cool Slate-Blue shaded side
    float ndl = dot(N, normalize(uLightDir));
    float isTop = step(0.62, N.y);
    float isBot = step(N.y, -0.55);
    float isLit = step(0.22, ndl);

    vec3 col = base * mix(vec3(1.0), uLightColor, 0.45) * uBright;
    if (isTop > 0.5) {
      col *= 1.05;
    } else if (isBot > 0.5) {
      col = mix(col, base * vec3(0.70, 0.76, 0.92), 0.55);
    } else if (isLit < 0.5) {
      col = mix(col, base * vec3(0.76, 0.81, 0.95), uShadeMix * 1.45);
    } else {
      col *= 0.96;
    }

    if (uGlowStrength > 0.001) {
      col = mix(col, uLampTint, clamp(uGlowStrength * (0.18 + uLampAmount * 0.62), 0.0, 0.86));
    }

    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

export function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(90, 107, 156, 0.95)');
  g.addColorStop(0.58, 'rgba(90, 107, 156, 0.68)');
  g.addColorStop(0.84, 'rgba(90, 107, 156, 0.22)');
  g.addColorStop(1.0, 'rgba(90, 107, 156, 0.0)');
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
    uBright:     { value: 1.01 },
    uShadeMix:   { value: 0.34 },
    uLampTint:   { value: new THREE.Color('#FFE6AE') },
    uLampAmount: { value: 0.0 }
  };

  const texSoftShadow = createSoftShadowTexture();
  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);

  const edgeLineMat = new THREE.LineBasicMaterial({
    color: OUTLINE_COLOR,
    transparent: true,
    opacity: 0.42
  });
  const edgeLineSoftMat = new THREE.LineBasicMaterial({
    color: SOFT_OUTLINE_COLOR,
    transparent: true,
    opacity: 0.28
  });
  const thinOutlineMat = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.46,
    depthWrite: false
  });

  const edgeGeoCache = new WeakMap();
  const matCache = new Map();
  const shadowMatCache = new Map();

  function setMood(isDark) {
    if (isDark) {
      sharedUniforms.uLightColor.value.set('#E2EBFF');
      sharedUniforms.uBright.value = 0.90;
      sharedUniforms.uShadeMix.value = 0.42;
      sharedUniforms.uLampAmount.value = 0.16;
    } else {
      sharedUniforms.uLightColor.value.set('#FFFBF2');
      sharedUniforms.uBright.value = 1.01;
      sharedUniforms.uShadeMix.value = 0.34;
      sharedUniforms.uLampAmount.value = 0.0;
    }
  }

  function mat(color, opts = null) {
    const opacity = opts && opts.opacity !== undefined ? opts.opacity : 1.0;
    const map = opts?.map || null;
    const glow = opts && opts.glowStrength !== undefined ? opts.glowStrength : 0.0;
    const side = opts && opts.side !== undefined ? opts.side : THREE.FrontSide;
    const transparent = Boolean(opts?.transparent) || opacity < 1;
    const depthWrite = opts && opts.depthWrite !== undefined ? opts.depthWrite : !transparent;
    const key = `${color}|${map ? map.uuid : ''}|${opacity.toFixed(2)}|${glow.toFixed(2)}|${side}|${transparent ? 1 : 0}|${depthWrite ? 1 : 0}`;
    let cached = matCache.get(key);
    if (!cached) {
      cached = new THREE.ShaderMaterial({
        uniforms: {
          uColor:        { value: new THREE.Color(color) },
          uLightDir:     sharedUniforms.uLightDir,
          uLightColor:   sharedUniforms.uLightColor,
          uBright:       sharedUniforms.uBright,
          uShadeMix:     sharedUniforms.uShadeMix,
          uLampTint:     sharedUniforms.uLampTint,
          uLampAmount:   sharedUniforms.uLampAmount,
          uOpacity:      { value: opacity },
          uUseMap:       { value: map ? 1.0 : 0.0 },
          uMap:          { value: map || texSoftShadow },
          uGlowStrength: { value: glow }
        },
        vertexShader: VECTOR_VERT,
        fragmentShader: VECTOR_FRAG,
        transparent,
        depthWrite,
        side
      });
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
    lines.name = 'outline';
    mesh.add(lines);
  }

  function addThinContour(mesh, scale = 1.045) {
    const hull = new THREE.Mesh(mesh.geometry, thinOutlineMat);
    hull.scale.setScalar(scale);
    hull.raycast = () => {};
    hull.name = 'outline';
    mesh.add(hull);
  }

  function addMesh(geo, color, x = 0, y = 0, z = 0, parent = null, opts = null) {
    const m = new THREE.Mesh(geo, mat(color, opts));
    m.position.set(x, y, z);
    const skipOutline = Boolean(opts?.noEdge) || Boolean(opts?.transparent);
    if (!skipOutline) {
      if (opts?.contour || geo.type === 'SphereGeometry') {
        addThinContour(m, opts?.contourScale || 1.045);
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
