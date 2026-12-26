import * as THREE from 'three';

// =========================================================================
// @PLAYFUL_ISOMETRIC_VECTOR — LINELESS SMOOTH GRADIENT SHADER & HELPERS
// Candy-bright solid fills, smooth linear gradients, zero dark outlines!
// =========================================================================
export const PAL_LINE = 0x5a6b9c;     // Slate Shadow Blue (soft UI/shadow role)
export const PAL_SHADOW = 0x5a6b9c;   // Slate Shadow Blue offset shadows
export const PAL_PRIMARY = 0x1eb2b8;  // Bright Teal
export const PAL_SECONDARY = 0x4fc3f7;// Sky Blue
export const PAL_ACCENT = 0xf46197;   // Candy Pink
export const PAL_WARM = 0xffd94a;     // Sunny Yellow
export const PAL_WOOD = 0xe3b17e;     // Warm light wood
export const PAL_WOOD_DK = 0xa97b5b;  // Soft warm wood trim
export const PAL_CREAM = 0xf7f7f5;    // Warm Cream studio background
const INK_COLOR = PAL_SHADOW;

export const GRAD_PRESETS = {
  pinkYellow:    ['#DC487C', '#F2B844'],
  cyanPurple:    ['#3BA4E0', '#7B68D6'],
  tealMint:      ['#1798A0', '#58C8AE'],
  orangeMagenta: ['#E67E44', '#D94B80'],
  skyBlue:       ['#3D9EE0', '#7EC8F0'],
  lavenderIce:   ['#6F6AD1', '#A6A6EC'],
  peachGold:     ['#E67E50', '#F0C156'],
  mintEmerald:   ['#35B88B', '#7DCE65'],
  coralPink:     ['#E05E86', '#F092AE'],
  amberCream:    ['#E69F3D', '#F2CE74'],
  aquaSky:       ['#22ABAE', '#58BAE8'],
};

export const sharedUniforms = {
  uLightDir:   { value: new THREE.Vector3(0.44, 0.80, 0.42).normalize() },
  uLightColor: { value: new THREE.Color('#FFF8EE') },
  uBright:     { value: 0.86 },
  uShadeMix:   { value: 0.62 },
  uLampTint:   { value: new THREE.Color('#FFE8A6') },
  uLampAmount: { value: 0.0 },
};

const VECTOR_VERT = /* glsl */ `
  #include <fog_pars_vertex>
  uniform vec2 uUvRepeat;
  uniform vec2 uUvOffset;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv * uUvRepeat + uUvOffset;
    vLocalPos = position;
    vec4 wp = vec4(position, 1.0);
    vec3 wn = normal;
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      wn = mat3(instanceMatrix) * wn;
    #endif
    wp = modelMatrix * wp;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * wn);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const VECTOR_FRAG = /* glsl */ `
  #include <fog_pars_fragment>
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform vec3 uGradAxis;
  uniform float uGradMin;
  uniform float uGradMax;
  uniform float uGradAmt;
  uniform float uGloss;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform float uBright;
  uniform float uShadeMix;
  uniform vec3 uLampTint;
  uniform float uLampAmount;
  uniform float uOpacity;
  uniform float uUseMap;
  uniform float uUseEmissive;
  uniform float uGlowStrength;
  uniform sampler2D uMap;
  uniform sampler2D uEmissiveMap;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    // Smooth per-object linear gradient across walls, roofs & props
    float gCoord = dot(vLocalPos, uGradAxis);
    float gT = clamp((gCoord - uGradMin) / max(0.001, uGradMax - uGradMin), 0.0, 1.0);
    vec3 base = mix(uColor, uColor2, gT * uGradAmt);
    float alpha = uOpacity;
    if (uUseMap > 0.5) {
      vec4 texel = texture2D(uMap, vUv);
      base *= texel.rgb;
      alpha *= texel.a;
    }
    if (alpha < 0.02) discard;

    // Grounded isometric lighting with clear 3-plane face separation & cool slate-blue shadows
    float ndl = dot(N, normalize(uLightDir));
    float up = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    float lit = smoothstep(-0.28, 0.62, ndl);
    vec3 shadowTint = base * vec3(0.46, 0.50, 0.72);
    vec3 shadeCol = mix(base, shadowTint, clamp(uShadeMix * 1.15, 0.0, 0.92));
    vec3 litCol = base * mix(vec3(1.0), uLightColor, 0.42) * uBright;
    vec3 col = mix(shadeCol, litCol, 0.08 + 0.80 * lit + 0.12 * up);
    if (N.y > 0.65) col *= 1.06;
    if (N.y < -0.50) col *= 0.62;

    // Subtle specular sheen on glass, roofs & vehicles
    if (uGloss > 0.001) {
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 H = normalize(normalize(uLightDir) + V);
      col += vec3(1.0) * pow(max(dot(N, H), 0.0), 26.0) * uGloss * 0.16;
    }

    if (uGlowStrength > 0.001) {
      col = mix(col, uLampTint, clamp(uGlowStrength * (0.20 + uLampAmount * 0.60), 0.0, 0.86));
    }
    if (uUseEmissive > 0.5 && uLampAmount > 0.001) {
      float em = texture2D(uEmissiveMap, vUv).r;
      col = mix(col, uLampTint, clamp(em * uLampAmount * 0.86, 0.0, 0.90));
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

// Soft Slate Shadow Blue (#5A6B9C) radial contact shadow texture
function makeSoftShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(54, 66, 108, 0.44)');
  g.addColorStop(0.55, 'rgba(64, 78, 122, 0.20)');
  g.addColorStop(1.0, 'rgba(64, 78, 122, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
export const texSoftShadow = makeSoftShadowTex();
const unitPlaneGeo = new THREE.PlaneGeometry(2, 2);
const shadowMatCache = new Map();

export function addSoftContactShadow(x, y, z, rx, rz, parent, opacity = 0.58) {
  const key = opacity.toFixed(2);
  let mat = shadowMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: texSoftShadow,
      transparent: true,
      opacity: Number(key),
      depthWrite: false,
    });
    shadowMatCache.set(key, mat);
  }
  const m = new THREE.Mesh(unitPlaneGeo, mat);
  m.scale.set(rx, rz, 1);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.03, z);
  m.raycast = () => {};
  m.userData.isDecor = true;
  if (parent) parent.add(m);
  return m;
}

// World-space smooth diagonal gradient material for roads (rich Sky -> Slate-Lavender -> Dusty-Rose -> Warm-Sand)
export function createGradientRoadMat() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uLightColor: sharedUniforms.uLightColor,
        uBright:     sharedUniforms.uBright,
        uC0:         { value: new THREE.Color('#4F98D9') }, // Rich Sky Blue
        uC1:         { value: new THREE.Color('#7E8CC9') }, // Slate Lavender
        uC2:         { value: new THREE.Color('#C87FA1') }, // Dusty Rose Pink
        uC3:         { value: new THREE.Color('#D49E76') }, // Warm Sandstone
      },
    ]),
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uLightColor;
      uniform float uBright;
      uniform vec3 uC0;
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform vec3 uC3;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        float t = clamp((vWorldPos.x * 0.62 + vWorldPos.z * 0.58 + 160.0) / 330.0, 0.0, 1.0);
        vec3 col;
        if (t < 0.33)      col = mix(uC0, uC1, t / 0.33);
        else if (t < 0.68) col = mix(uC1, uC2, (t - 0.33) / 0.35);
        else               col = mix(uC2, uC3, (t - 0.68) / 0.32);
        if (vWorldNormal.y < 0.5) col *= 0.72;
        col *= mix(vec3(1.0), uLightColor, 0.35) * (uBright * 0.94);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Keep exported line material aliases for safety, unused in lineless mode
export const inkLineMat = new THREE.LineBasicMaterial({ color: '#5A6B9C', transparent: true, opacity: 0.0 });
export const softLineMat = inkLineMat;
export const thinOutlineMat = new THREE.MeshBasicMaterial({ visible: false });

const matCache = new Map();
export function vectorMat(color, opts = null) {
  const o = opts || null;
  const opacity = o && o.opacity !== undefined ? o.opacity : 1.0;
  const map = o?.map || null;
  const emissiveMap = o?.emissiveMap || null;
  const glow = o && o.glowStrength !== undefined ? o.glowStrength : 0.0;
  const gloss = o && o.gloss !== undefined ? o.gloss : 0.0;
  const side = o && o.side !== undefined ? o.side : THREE.FrontSide;
  const transparent = Boolean(o?.transparent) || opacity < 1.0;
  const depthWrite = o && o.depthWrite !== undefined ? o.depthWrite : !transparent;
  const hasGrad = o && o.color2 !== undefined;
  const color2 = hasGrad ? o.color2 : color;
  const gradAmt = hasGrad ? (o.gradAmt !== undefined ? o.gradAmt : 1.0) : 0.0;
  const gradMin = o && o.gradMin !== undefined ? o.gradMin : -6.0;
  const gradMax = o && o.gradMax !== undefined ? o.gradMax : 10.0;
  const gx = o?.gradAxis ? o.gradAxis[0] : 0;
  const gy = o?.gradAxis ? o.gradAxis[1] : 1;
  const gz = o?.gradAxis ? o.gradAxis[2] : 0;
  const cHex = typeof color === 'number' ? color.toString(16).padStart(6, '0') : String(color);
  const c2Hex = typeof color2 === 'number' ? color2.toString(16).padStart(6, '0') : String(color2);
  const key = `${cHex}|${c2Hex}|${gradAmt.toFixed(2)}|${gradMin.toFixed(1)}|${gradMax.toFixed(1)}|${gx},${gy},${gz}|${gloss.toFixed(2)}|${map ? map.uuid : ''}|${emissiveMap ? emissiveMap.uuid : ''}|${opacity.toFixed(2)}|${glow.toFixed(2)}|${side}|${transparent ? 1 : 0}|${depthWrite ? 1 : 0}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uColor:        { value: new THREE.Color(color) },
          uColor2:       { value: new THREE.Color(color2) },
          uGradAxis:     { value: new THREE.Vector3(gx, gy, gz) },
          uGradMin:      { value: gradMin },
          uGradMax:      { value: gradMax },
          uGradAmt:      { value: gradAmt },
          uGloss:        { value: gloss },
          uLightDir:     sharedUniforms.uLightDir,
          uLightColor:   sharedUniforms.uLightColor,
          uBright:       sharedUniforms.uBright,
          uShadeMix:     sharedUniforms.uShadeMix,
          uLampTint:     sharedUniforms.uLampTint,
          uLampAmount:   sharedUniforms.uLampAmount,
          uOpacity:      { value: opacity },
          uUseMap:       { value: map ? 1.0 : 0.0 },
          uUseEmissive:  { value: emissiveMap ? 1.0 : 0.0 },
          uGlowStrength: { value: glow },
          uMap:          { value: map || texSoftShadow },
          uEmissiveMap:  { value: emissiveMap || texSoftShadow },
          uUvRepeat:     { value: map ? map.repeat : new THREE.Vector2(1, 1) },
          uUvOffset:     { value: map ? map.offset : new THREE.Vector2(0, 0) },
        },
      ]),
      vertexShader: VECTOR_VERT,
      fragmentShader: VECTOR_FRAG,
      fog: true,
      transparent,
      depthWrite,
      side,
    });
    // Keep shared lighting uniforms and texture UV transform referenced by identity so live updates propagate!
    mat.uniforms.uLightDir = sharedUniforms.uLightDir;
    mat.uniforms.uLightColor = sharedUniforms.uLightColor;
    mat.uniforms.uBright = sharedUniforms.uBright;
    mat.uniforms.uShadeMix = sharedUniforms.uShadeMix;
    mat.uniforms.uLampTint = sharedUniforms.uLampTint;
    mat.uniforms.uLampAmount = sharedUniforms.uLampAmount;
    if (map) {
      mat.uniforms.uUvRepeat.value = map.repeat;
      mat.uniforms.uUvOffset.value = map.offset;
    }
    matCache.set(key, mat);
  }
  return mat;
}

export function gradMat(colorA, colorB, min = 0, max = 12, opts = null) {
  return vectorMat(colorA, { color2: colorB, gradMin: min, gradMax: max, gradAmt: 1.0, ...(opts || {}) });
}

// Compatibility alias: lineless smooth gradient shader everywhere!
export function toon(color, opts = null) {
  return vectorMat(color, opts);
}

// Lineless @playful_isometric_vector: no dark ink outlines or contour hulls!
export function addThinContour(mesh) {
  return mesh;
}

export function addInk(mesh) {
  return mesh;
}

export function makeLathe(pts, segs, color, x, y, z, parent, opts = null) {
  const vecs = pts.map(([r, yVal]) => new THREE.Vector2(Math.max(0.002, r), yVal));
  const m = new THREE.Mesh(new THREE.LatheGeometry(vecs, segs), vectorMat(color, opts));
  m.position.set(x, y, z);
  if (!opts?.noEdge && !opts?.transparent) addInk(m, 34, Boolean(opts?.softEdge));
  if (parent) parent.add(m);
  return m;
}

export function makeTube(pts, radius, tubularSegs, radialSegs, color, parent, opts = null) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false), vectorMat(color, opts));
  if (!opts?.noEdge && !opts?.transparent && radius >= 0.14) addInk(m, 38, true);
  if (parent) parent.add(m);
  return m;
}

export function makeExtrude(shape, depth, bevel, color, x, y, z, parent, opts = null) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 1 : 0,
    curveSegments: 14,
  });
  geo.center();
  const m = new THREE.Mesh(geo, vectorMat(color, opts));
  m.position.set(x, y, z);
  if (!opts?.noEdge && !opts?.transparent) addInk(m, 34, Boolean(opts?.softEdge));
  if (parent) parent.add(m);
  return m;
}

// Reusable pointed flat leaf blade geometry for palms & sculpted bushes
const leafBladeShape = new THREE.Shape();
leafBladeShape.moveTo(0, 0);
leafBladeShape.quadraticCurveTo(0.45, 0.85, 0.42, 2.1);
leafBladeShape.quadraticCurveTo(0.22, 3.05, 0, 3.6);
leafBladeShape.quadraticCurveTo(-0.22, 3.05, -0.42, 2.1);
leafBladeShape.quadraticCurveTo(-0.45, 0.85, 0, 0);
export const leafBladeGeo = new THREE.ExtrudeGeometry(leafBladeShape, {
  depth: 0.12,
  bevelEnabled: false,
  curveSegments: 8,
});
leafBladeGeo.rotateX(Math.PI / 2);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function makeRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Coastal beach slope shared between terrain mesh and beach props
export const BEACH_Z0 = 82;
export const BEACH_DEPTH = 46;
export const BEACH_HALF_W = 68;
export function beachY(worldZ) {
  const t = clamp((worldZ - BEACH_Z0) / BEACH_DEPTH, 0, 1);
  return lerp(0.14, -1.1, t);
}

// =========================================================================
// PROCEDURAL CANVAS TEXTURES
// =========================================================================
export function makeTex(w, h, fn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createTextures() {
  return {
    grass: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#58AA70';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64) % 2 ? '#5CB075' : '#55A66D';
        ctx.fillRect(x, 0, 64, h);
      }
    }, 48, 24),
    water: makeTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2B96D4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (let y = 18; y < h; y += 28) {
        for (let x = (y % 56 === 18 ? 0 : 28); x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 16, y - 6, x + 32, y);
          ctx.stroke();
        }
      }
    }, 78, 40),
    asphalt: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#8A98BC';
      ctx.fillRect(0, 0, w, h);
    }, 2, 2),
    pitch: makeTex(512, 256, (ctx, w, h) => {
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 ? '#5AC997' : '#4BB886';
        ctx.fillRect(i * (w / 10), 0, w / 10, h);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.beginPath(); ctx.moveTo(w / 2, 20); ctx.lineTo(w / 2, h - 20); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(20, h / 2 - 42, 52, 84);
      ctx.strokeRect(w - 72, h / 2 - 42, 52, 84);
    }),
    court: makeTex(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#F5A66B';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 10); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(10, h / 2 - 28, 38, 56);
      ctx.strokeRect(w - 48, h / 2 - 28, 38, 56);
    }),
    helipad: makeTex(128, 128, (ctx) => {
      ctx.fillStyle = '#2EC2B8';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#F46197';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(64, 64, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(42, 34, 12, 60);
      ctx.fillRect(74, 34, 12, 60);
      ctx.fillRect(42, 58, 44, 12);
    }),
    lighthouse: makeTex(128, 256, (ctx) => {
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = (y / 32) % 2 ? '#FAFBFD' : '#F46197';
        ctx.fillRect(0, y, 128, 32);
      }
    }),
    runway: makeTex(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#7585AD';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FAFBFD';
      for (let y = 10; y < h - 10; y += 16) {
        ctx.fillRect(10, y, 24, 9);
        ctx.fillRect(w - 34, y, 24, 9);
      }
      for (let x = 68; x < w - 68; x += 36) {
        ctx.fillRect(x, h / 2 - 3, 20, 6);
      }
      ctx.font = 'bold 28px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('09', 54, h / 2);
      ctx.fillText('27', w - 54, h / 2);
    }),
    awningCoral: makeTex(128, 64, (ctx) => {
      for (let x = 0; x < 128; x += 16) {
        ctx.fillStyle = (x / 16) % 2 ? '#FFFFFF' : '#F46197';
        ctx.fillRect(x, 0, 16, 64);
      }
    }),
    awningTeal: makeTex(128, 64, (ctx) => {
      for (let x = 0; x < 128; x += 16) {
        ctx.fillStyle = (x / 16) % 2 ? '#FFFFFF' : '#2EC2B8';
        ctx.fillRect(x, 0, 16, 64);
      }
    }),
    gateStripe: makeTex(128, 32, (ctx) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 128, 32);
      ctx.fillStyle = '#F46197';
      for (let x = -32; x < 160; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 16, 0);
        ctx.lineTo(x + 32, 32); ctx.lineTo(x + 16, 32);
        ctx.closePath();
        ctx.fill();
      }
    }),
    corrugated: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(75,91,143,0.14)';
      for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 5, h);
    }),
    clockFace: makeTex(128, 128, (ctx) => {
      ctx.fillStyle = '#FAFBFD';
      ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4B5B8F'; ctx.lineWidth = 8; ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
        ctx.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
        ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
        ctx.stroke();
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 34); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(88, 64); ctx.stroke();
    }),
    crops: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#9C6D41';
      ctx.fillRect(0, 0, w, h);
      for (let y = 10; y < h; y += 22) {
        ctx.fillStyle = '#4C8F3D';
        ctx.fillRect(0, y, w, 10);
      }
    }),
    policeShield: makeTex(128, 128, (ctx) => {
      ctx.clearRect(0, 0, 128, 128);
      ctx.fillStyle = '#F7D154';
      ctx.strokeStyle = '#4B5B8F';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(64, 12); ctx.lineTo(110, 30); ctx.lineTo(100, 84);
      ctx.lineTo(64, 116); ctx.lineTo(28, 84); ctx.lineTo(18, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#54BDF4';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(40, 62); ctx.lineTo(64, 42); ctx.lineTo(88, 62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(40, 82); ctx.lineTo(64, 62); ctx.lineTo(88, 82); ctx.stroke();
    }),
  };
}

// =========================================================================
// REUSABLE FRAMED SIGN, WINDOW FACADE & SCULPTURAL GEOMETRY HELPERS
// =========================================================================
export function makeSign(text, bg = '#1EB2B8', fg = '#FFFFFF', w = 10, h = 2.2) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  // Smooth playful gradient banner fill (zero dark border stroke!)
  const g = ctx.createLinearGradient(0, 0, 512, 112);
  g.addColorStop(0, bg);
  g.addColorStop(1, bg === '#ffd93d' ? '#FFAE5C' : bg === '#2dd4bf' ? '#4FC3F7' : bg === '#ff6b6b' || bg === '#ff5a5f' ? '#F46197' : bg === '#2563eb' ? '#8B7EF7' : '#85E6CE');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 100, 22);
  ctx.fill();
  ctx.fillStyle = fg === '#1e293b' ? '#2E3A63' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = 48;
  ctx.font = `bold ${fs}px Fredoka, Arial, sans-serif`;
  while (ctx.measureText(text).width > 448 && fs > 20) {
    fs -= 3;
    ctx.font = `bold ${fs}px Fredoka, Arial, sans-serif`;
  }
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Rounded signage: thick crisp white frame + solid Slate Shadow Blue offset backing
  const frameShape = new THREE.Shape();
  const fw = w + 0.72;
  const fh = h + 0.72;
  const r = Math.min(0.55, fh * 0.28);
  frameShape.moveTo(-fw / 2 + r, -fh / 2);
  frameShape.lineTo(fw / 2 - r, -fh / 2);
  frameShape.quadraticCurveTo(fw / 2, -fh / 2, fw / 2, -fh / 2 + r);
  frameShape.lineTo(fw / 2, fh / 2 - r);
  frameShape.quadraticCurveTo(fw / 2, fh / 2, fw / 2 - r, fh / 2);
  frameShape.lineTo(-fw / 2 + r, fh / 2);
  frameShape.quadraticCurveTo(-fw / 2, fh / 2, -fw / 2, fh / 2 - r);
  frameShape.lineTo(-fw / 2, -fh / 2 + r);
  frameShape.quadraticCurveTo(-fw / 2, -fh / 2, -fw / 2 + r, -fh / 2);

  const g3 = new THREE.Group();
  const fGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.26, bevelEnabled: false });
  fGeo.center();
  const backSlab = new THREE.Mesh(fGeo, vectorMat(PAL_SHADOW));
  backSlab.position.set(0.22, -0.22, -0.18);
  backSlab.raycast = () => {};
  const frameSlab = new THREE.Mesh(fGeo, vectorMat('#FFFFFF'));
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  face.position.z = 0.145;
  const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  faceBack.rotation.y = Math.PI;
  faceBack.position.z = -0.145;
  g3.add(backSlab, frameSlab, face, faceBack);
  return g3;
}

// Crisp white bicycle icon texture for gradient road bike lanes
export function makeBikeSymbolTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Rear & front wheels
  ctx.beginPath(); ctx.arc(34, 86, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(94, 86, 20, 0, Math.PI * 2); ctx.stroke();
  // Frame
  ctx.beginPath();
  ctx.moveTo(34, 86); ctx.lineTo(60, 56); ctx.lineTo(84, 56); ctx.lineTo(62, 86); ctx.closePath();
  ctx.moveTo(60, 56); ctx.lineTo(54, 44);
  ctx.moveTo(84, 56); ctx.lineTo(94, 86);
  ctx.moveTo(84, 56); ctx.lineTo(79, 42); ctx.lineTo(92, 42);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Architectural realism micro-kit: balconies, solar arrays, pergolas, HVAC, parapets, 4 tree styles & floating icon plaques
export function makeBalcony(w = 3.2, d = 1.6, railCol = '#FFFFFF', parent, x = 0, y = 0, z = 0, floorCol = '#FCE2E8') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), vectorMat(floorCol));
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, 0.16), vectorMat(railCol, { opacity: 0.86, transparent: true }));
  railFront.position.set(0, 0.56, d / 2 - 0.08);
  const railCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, 0.22), vectorMat('#FFFFFF'));
  railCap.position.set(0, 1.0, d / 2 - 0.08);
  [-w / 2 + 0.08, w / 2 - 0.08].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, d), vectorMat(railCol, { opacity: 0.82, transparent: true }));
    side.position.set(sx, 0.56, 0);
    g.add(side);
  });
  g.add(slab, railFront, railCap);
  if (parent) parent.add(g);
  return g;
}

let cachedSolarTex = null;
function getSolarTex() {
  if (cachedSolarTex) return cachedSolarTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#547EE8');
  g.addColorStop(1, '#3BA8E8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 32); ctx.lineTo(128, i * 32); ctx.stroke();
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  cachedSolarTex = new THREE.CanvasTexture(c);
  cachedSolarTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSolarTex;
}

export function makeSolarArray(cols = 2, rows = 2, parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const pMat = vectorMat('#FFFFFF', { map: getSolarTex(), gloss: 0.9 });
  const legMat = vectorMat('#DCE5F5');
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = (c - (cols - 1) / 2) * 3.1;
      const pz = (r - (rows - 1) / 2) * 2.8;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 2.2), pMat);
      panel.position.set(px, 0.72, pz);
      panel.rotation.x = 0.34;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), legMat);
      leg.position.set(px, 0.32, pz + 0.35);
      g.add(panel, leg);
    }
  }
  if (parent) parent.add(g);
  return g;
}

export function makeRooftopPergola(w = 6.5, d = 5.0, col = '#1EB2B8', parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const pMat = vectorMat(col);
  const h = 2.9;
  [[-w / 2 + 0.2, -d / 2 + 0.2], [w / 2 - 0.2, -d / 2 + 0.2], [-w / 2 + 0.2, d / 2 - 0.2], [w / 2 - 0.2, d / 2 - 0.2]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.24), pMat);
    post.position.set(px, h / 2, pz);
    g.add(post);
  });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), vectorMat(col, { opacity: 0.36, transparent: true }));
  rim.position.y = h;
  g.add(rim);
  for (let i = -2; i <= 2; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, 0.22), pMat);
    beam.position.set(0, h + 0.08, i * (d / 5.2));
    g.add(beam);
  }
  // Tiny patio table & chairs underneath
  const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 12), vectorMat('#FFFFFF'));
  tbl.position.y = 0.9;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.9, 6), pMat);
  stem.position.y = 0.45;
  g.add(tbl, stem);
  if (parent) parent.add(g);
  return g;
}

export function makeHvacUnit(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.5), vectorMat('#DDE7F5'));
  box.position.y = 0.55;
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 12), vectorMat('#89A2C9'));
  fan.position.set(-0.35, 1.14, 0);
  const fan2 = fan.clone();
  fan2.position.x = 0.48;
  g.add(box, fan, fan2);
  if (parent) parent.add(g);
  return g;
}

export function makeRoofParapet(w, d, h = 0.75, col = '#FFFFFF', parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const mat = vectorMat(col);
  const t = 0.48;
  const n = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat); n.position.set(0, h / 2, -d / 2 + t / 2);
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat); s.position.set(0, h / 2, d / 2 - t / 2);
  const e = new THREE.Mesh(new THREE.BoxGeometry(t, h, d - t * 2), mat); e.position.set(w / 2 - t / 2, h / 2, 0);
  const we = new THREE.Mesh(new THREE.BoxGeometry(t, h, d - t * 2), mat); we.position.set(-w / 2 + t / 2, h / 2, 0);
  g.add(n, s, e, we);
  if (parent) parent.add(g);
  return g;
}

export function makeRoofPlanter(w, d, parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), vectorMat('#E4E6F0'));
  rim.position.y = 0.21;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.46, d - 0.3), vectorMat('#4EA876'));
  soil.position.y = 0.24;
  g.add(rim, soil);
  const count = Math.max(1, Math.floor(Math.max(w, d) / 2.2));
  const shrubMat = gradMat('#1A949A', '#6CC982', -1.0, 1.0);
  const sGeo = new THREE.SphereGeometry(0.68, 10, 8);
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * (Math.max(w, d) - 1.2) / Math.max(1, count - 1 || 1);
    const sh = new THREE.Mesh(sGeo, shrubMat);
    sh.position.set(w >= d ? (count === 1 ? 0 : off) : 0, 0.9, w < d ? (count === 1 ? 0 : off) : 0);
    sh.scale.set(1, 1.15, 1);
    g.add(sh);
  }
  if (parent) parent.add(g);
  return g;
}

// 4 playful lineless gradient tree silhouettes inspired by @playful_isometric_vector
export function makeGradientTree(kind = 'teardrop', s = 1, colA = '#1EB2B8', colB = '#9CEAA0') {
  const g = new THREE.Group();
  const trunkMat = gradMat('#9B765B', '#D8B08C', 0, 3 * s);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.38 * s, 2.5 * s, 8), trunkMat);
  trunk.position.y = 1.25 * s;
  g.add(trunk);

  if (kind === 'pine') {
    [[0, 2.8, 2.1, 3.0], [0, 4.5, 1.65, 2.7], [0, 6.0, 1.15, 2.4]].forEach(([, py, r, h]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 10), gradMat(colA, colB, -h * 0.5 * s, h * 0.5 * s));
      cone.position.y = py * s;
      g.add(cone);
    });
  } else if (kind === 'faceted') {
    const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.05 * s, 0), gradMat(colA, colB, -2 * s, 2 * s));
    cr.position.y = 3.9 * s;
    cr.scale.set(1.05, 1.0, 1.05);
    g.add(cr);
  } else if (kind === 'puff') {
    const mat = gradMat(colA, colB, -1.6 * s, 1.8 * s);
    const sp = new THREE.SphereGeometry(1, 12, 10);
    [[0, 3.85, 0, 1.55], [-1.0, 3.35, 0.35, 1.12], [1.0, 3.45, -0.25, 1.08], [0.15, 4.75, 0.15, 1.0]].forEach(([px, py, pz, r]) => {
      const pf = new THREE.Mesh(sp, mat);
      pf.position.set(px * s, py * s, pz * s);
      pf.scale.set(r * s, r * 0.9 * s, r * s);
      g.add(pf);
    });
  } else {
    // Classic rounded teardrop lollipop silhouette
    const drop = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.05 * s, 0),
      new THREE.Vector2(1.18 * s, 0.35 * s),
      new THREE.Vector2(1.68 * s, 1.35 * s),
      new THREE.Vector2(1.42 * s, 2.55 * s),
      new THREE.Vector2(0.75 * s, 3.55 * s),
      new THREE.Vector2(0.03 * s, 4.25 * s),
    ], 14), gradMat(colA, colB, 0, 4.25 * s));
    drop.position.y = 2.0 * s;
    g.add(drop);
  }
  addSoftContactShadow(0.3 * s, 0.02, 0.3 * s, 2.1 * s, 1.9 * s, g, 0.42);
  return g;
}

// Floating rounded-square 3D vector icon plaque (thick white border + #5A6B9C offset shadow)
function drawPlaqueIcon(ctx, kind, colA, colB) {
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createLinearGradient(16, 16, 112, 112);
  g.addColorStop(0, colA);
  g.addColorStop(1, colB);
  ctx.fillStyle = g;
  ctx.strokeStyle = g;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'park') {
    ctx.beginPath(); ctx.arc(46, 56, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(82, 48, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(42, 72, 8, 28);
    ctx.fillRect(78, 60, 8, 40);
  } else if (kind === 'cafe') {
    ctx.beginPath(); ctx.roundRect(30, 52, 54, 44, [6, 6, 22, 22]); ctx.fill();
    ctx.beginPath(); ctx.arc(86, 72, 13, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillRect(26, 98, 66, 8);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(46, 40); ctx.quadraticCurveTo(50, 28, 46, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 40); ctx.quadraticCurveTo(68, 28, 64, 20); ctx.stroke();
  } else if (kind === 'city') {
    ctx.beginPath(); ctx.roundRect(24, 34, 36, 70, 6); ctx.fill();
    ctx.beginPath(); ctx.roundRect(66, 50, 38, 54, 6); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    for (let r = 0; r < 3; r++) {
      ctx.fillRect(32, 44 + r * 16, 8, 9);
      ctx.fillRect(44, 44 + r * 16, 8, 9);
    }
    for (let r = 0; r < 2; r++) {
      ctx.fillRect(74, 62 + r * 16, 8, 9);
      ctx.fillRect(88, 62 + r * 16, 8, 9);
    }
  } else if (kind === 'train') {
    ctx.beginPath(); ctx.roundRect(34, 26, 60, 64, 14); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(44, 38, 40, 24, 6); ctx.fill();
    ctx.beginPath(); ctx.arc(48, 76, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(80, 76, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = g;
    ctx.beginPath(); ctx.moveTo(42, 92); ctx.lineTo(30, 108); ctx.moveTo(86, 92); ctx.lineTo(98, 108); ctx.stroke();
  } else if (kind === 'plane') {
    ctx.beginPath();
    ctx.moveTo(64, 22); ctx.lineTo(74, 52); ctx.lineTo(108, 72); ctx.lineTo(108, 82);
    ctx.lineTo(74, 72); ctx.lineTo(72, 96); ctx.lineTo(84, 106); ctx.lineTo(44, 106);
    ctx.lineTo(56, 96); ctx.lineTo(54, 72); ctx.lineTo(20, 82); ctx.lineTo(20, 72);
    ctx.lineTo(54, 52); ctx.closePath(); ctx.fill();
  } else if (kind === 'anchor') {
    ctx.beginPath(); ctx.arc(64, 32, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 42); ctx.lineTo(64, 98); ctx.moveTo(42, 58); ctx.lineTo(86, 58); ctx.stroke();
    ctx.beginPath(); ctx.arc(64, 72, 30, 0.25, Math.PI - 0.25); ctx.stroke();
  } else if (kind === 'umbrella') {
    ctx.beginPath(); ctx.arc(64, 62, 36, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(64, 62); ctx.lineTo(64, 98); ctx.stroke();
  } else if (kind === 'bag') {
    ctx.beginPath(); ctx.roundRect(30, 44, 68, 58, 10); ctx.fill();
    ctx.beginPath(); ctx.arc(64, 44, 16, Math.PI, 0); ctx.stroke();
  } else if (kind === 'health') {
    ctx.beginPath(); ctx.roundRect(50, 26, 28, 76, 8); ctx.fill();
    ctx.beginPath(); ctx.roundRect(26, 50, 76, 28, 8); ctx.fill();
  } else if (kind === 'book') {
    ctx.beginPath(); ctx.roundRect(24, 32, 38, 66, 6); ctx.fill();
    ctx.beginPath(); ctx.roundRect(66, 32, 38, 66, 6); ctx.fill();
  } else {
    // sports star/ball
    ctx.beginPath(); ctx.arc(64, 64, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(32, 64); ctx.lineTo(96, 64); ctx.moveTo(64, 32); ctx.lineTo(64, 96); ctx.stroke();
  }
}

export function makeFloatingIconPlaque(kind, colA = '#1EB2B8', colB = '#4FC3F7', size = 8.4) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  drawPlaqueIcon(c.getContext('2d'), kind, colA, colB);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const s = new THREE.Shape();
  const h = size / 2;
  const r = size * 0.24;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);

  const g = new THREE.Group();
  const extrudeGeo = new THREE.ExtrudeGeometry(s, { depth: size * 0.14, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.22, bevelSegments: 2 });
  extrudeGeo.center();
  // Offset solid muted Slate Shadow Blue backing slab (signature @playful_isometric_vector look!)
  const back = new THREE.Mesh(extrudeGeo, vectorMat(PAL_SHADOW));
  back.position.set(size * 0.11, -size * 0.08, -size * 0.12);
  back.raycast = () => {};
  const whiteSlab = new THREE.Mesh(extrudeGeo, vectorMat('#FFFFFF'));
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.78, size * 0.78), faceMat);
  face.position.z = size * 0.07 + 0.28;
  const faceB = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.78, size * 0.78), faceMat);
  faceB.rotation.y = Math.PI;
  faceB.position.z = -(size * 0.07 + 0.28);
  g.add(back, whiteSlab, face, faceB);
  g.userData.isDecor = true;
  return g;
}

function makeClockDisc(radius, tex) {
  const m = addInk(new THREE.Mesh(
    new THREE.CircleGeometry(radius, 18),
    new THREE.MeshBasicMaterial({ map: tex })
  ));
  return m;
}

export function createWindowFactory(windowGlowMats) {
  const winCache = new Map();
  return function makeWindowMat(baseHex, rows = 2, cols = 4, winHex = '#FFF5D6', topHex = null) {
    const key = `${baseHex}|${topHex || ''}|${rows}|${cols}|${winHex}`;
    let cached = winCache.get(key);
    if (cached) return cached;

    const w = 256;
    const h = Math.max(128, rows * 64);
    const dc = document.createElement('canvas'); dc.width = w; dc.height = h;
    const ctx = dc.getContext('2d');
    const ec = document.createElement('canvas'); ec.width = w; ec.height = h;
    const ectx = ec.getContext('2d');

    // Smooth vertical linear gradient wall backdrop (lineless candy vector!)
    const wallGrad = ctx.createLinearGradient(0, h, 0, 0);
    wallGrad.addColorStop(0, baseHex);
    wallGrad.addColorStop(1, topHex || baseHex);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft pastel horizontal floor band divider
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let r = 1; r < rows; r++) {
      ctx.fillRect(0, (r * h) / rows - 3, w, 5);
    }
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = cw * 0.21;
        const py = rh * 0.22;
        const x = c * cw + px;
        const y = r * rh + py;
        const ww = cw - px * 2;
        const wh = rh - py * 2;
        // Stronger recessed top-inner shadow for crisp readable windows
        ctx.fillStyle = 'rgba(42,54,94,0.38)';
        ctx.beginPath();
        ctx.roundRect(x - 2, y - 3, ww + 4, wh + 4, 6);
        ctx.fill();
        // Rich window glass gradient so windows pop cleanly against bright/pastel facades
        const wg = ctx.createLinearGradient(x, y, x + ww, y + wh);
        wg.addColorStop(0, '#E8F3FA');
        wg.addColorStop(0.28, winHex === '#8ce0ff' ? '#5FBCE8' : '#E8D2A2');
        wg.addColorStop(1, winHex === '#8ce0ff' ? '#4A89BD' : '#C8AE82');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.roundRect(x, y, ww, wh, 5);
        ctx.fill();
        // Crisp diagonal white gloss sheen
        ctx.fillStyle = 'rgba(255,255,255,0.44)';
        ctx.beginPath();
        ctx.moveTo(x + ww * 0.16, y + wh);
        ctx.lineTo(x + ww * 0.44, y);
        ctx.lineTo(x + ww * 0.62, y);
        ctx.lineTo(x + ww * 0.34, y + wh);
        ctx.closePath();
        ctx.fill();
        // Clean light sill
        ctx.fillStyle = 'rgba(240,242,248,0.92)';
        ctx.fillRect(x - 3, y + wh + 1, ww + 6, 4);

        ectx.fillStyle = '#FFFFFF';
        ectx.beginPath();
        ectx.roundRect(x, y, ww, wh, 5);
        ectx.fill();
      }
    }
    const map = new THREE.CanvasTexture(dc);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const em = new THREE.CanvasTexture(ec);
    em.colorSpace = THREE.SRGBColorSpace;
    cached = vectorMat(0xffffff, {
      map,
      emissiveMap: em,
      gloss: 0.25,
    });
    windowGlowMats.push(cached);
    winCache.set(key, cached);
    return cached;
  };
}

// Re-projects ExtrudeGeometry UVs cleanly per dominant face axis and separates
// triangles into 3 material groups: 0 = top/bottom caps, 1 = ±X walls, 2 = ±Z walls.
function normalizeBoxExtrudeGeometry(rawGeo, w, h, d) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const triCount = Math.floor(pos.count / 3);

  const buckets = [[], [], []]; // caps, x-walls, z-walls
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const nx = nrm.getX(i0) + nrm.getX(i0 + 1) + nrm.getX(i0 + 2);
    const ny = nrm.getY(i0) + nrm.getY(i0 + 1) + nrm.getY(i0 + 2);
    const nz = nrm.getZ(i0) + nrm.getZ(i0 + 1) + nrm.getZ(i0 + 2);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    if (ay > 0.65 * Math.max(ax, az, 0.001) && ay > ax && ay > az) {
      buckets[0].push(t);
    } else if (ax > az) {
      buckets[1].push(t);
    } else {
      buckets[2].push(t);
    }
  }

  const newPos = new Float32Array(pos.count * 3);
  const newNrm = new Float32Array(nrm.count * 3);
  const newUv = new Float32Array(uv.count * 2);
  let cursor = 0;
  geo.clearGroups();

  for (let gIdx = 0; gIdx < 3; gIdx++) {
    const start = cursor;
    const tris = buckets[gIdx];
    for (let bi = 0; bi < tris.length; bi++) {
      const base = tris[bi] * 3;
      const nx = nrm.getX(base) + nrm.getX(base + 1) + nrm.getX(base + 2);
      const nz = nrm.getZ(base) + nrm.getZ(base + 1) + nrm.getZ(base + 2);
      for (let v = 0; v < 3; v++) {
        const src = base + v;
        const x = pos.getX(src);
        const y = pos.getY(src);
        const z = pos.getZ(src);
        newPos[cursor * 3] = x;
        newPos[cursor * 3 + 1] = y;
        newPos[cursor * 3 + 2] = z;
        newNrm[cursor * 3] = nrm.getX(src);
        newNrm[cursor * 3 + 1] = nrm.getY(src);
        newNrm[cursor * 3 + 2] = nrm.getZ(src);

        let u, vv;
        if (gIdx === 0) {
          u = (x + w / 2) / w;
          vv = (z + d / 2) / d;
        } else if (gIdx === 1) {
          u = nx >= 0 ? (d / 2 - z) / d : (z + d / 2) / d;
          vv = y / h;
        } else {
          u = nz >= 0 ? (x + w / 2) / w : (w / 2 - x) / w;
          vv = y / h;
        }
        newUv[cursor * 2] = clamp(u, 0, 1);
        newUv[cursor * 2 + 1] = clamp(vv, 0, 1);
        cursor++;
      }
    }
    if (tris.length > 0) {
      geo.addGroup(start, tris.length * 3, gIdx);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(newNrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
  return geo;
}

// Exact outer bounds: x in [-w/2, w/2], y in [0, h], z in [-d/2, d/2]
export function makeRoundedBox(w, h, d, r, matOrSpec, makeWindowMat) {
  const bevel = Math.min(0.16, h * 0.14, w * 0.08, d * 0.08);
  const iw = Math.max(0.2, w - bevel * 2);
  const id = Math.max(0.2, d - bevel * 2);
  const ih = Math.max(0.1, h - bevel * 2);
  const rr = Math.min(Math.max(0.05, r - bevel), iw * 0.45, id * 0.45);
  const hw = iw / 2;
  const hd = id / 2;

  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hd);
  s.lineTo(hw - rr, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + rr);
  s.lineTo(hw, hd - rr); s.quadraticCurveTo(hw, hd, hw - rr, hd);
  s.lineTo(-hw + rr, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - rr);
  s.lineTo(-hw, -hd + rr); s.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);

  const rawGeo = new THREE.ExtrudeGeometry(s, {
    depth: ih,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  rawGeo.rotateX(-Math.PI / 2);
  rawGeo.translate(0, bevel, 0);

  let mat = matOrSpec;
  let geo = rawGeo;
  if (matOrSpec && !matOrSpec.isMaterial && matOrSpec.wall && makeWindowMat) {
    const { wall, rows = 2, cols = 4, winHex = '#FFF6D6', capColor } = matOrSpec;
    const autoTop = matOrSpec.topHex || `#${new THREE.Color(wall).lerp(new THREE.Color('#FFF0B8'), 0.42).getHexString()}`;
    const sideCols = matOrSpec.sideCols || Math.max(1, Math.round(cols * (d / w)));
    geo = normalizeBoxExtrudeGeometry(rawGeo, w, h, d);
    const capMat = toon(capColor ?? autoTop);
    const sideMat = makeWindowMat(wall, rows, sideCols, winHex, autoTop);
    const frontMat = makeWindowMat(wall, rows, cols, winHex, autoTop);
    mat = [capMat, sideMat, frontMat];
  }

  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return addInk(m, 34);
}

export function makeGabledRoof(w, h, d, overhang, mat) {
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: hd * 2, bevelEnabled: false });
  geo.translate(0, 0, -hd);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return addInk(m, 30);
}

export function makeGambrelRoof(w, h, d, mat) {
  const hw = w / 2 + 0.6;
  const hd = d / 2 + 0.6;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0); s.lineTo(hw, 0);
  s.lineTo(hw * 0.72, h * 0.58); s.lineTo(0, h);
  s.lineTo(-hw * 0.72, h * 0.58); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: hd * 2, bevelEnabled: false });
  geo.translate(0, 0, -hd);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return addInk(m, 30);
}

export function makeHipRoof(w, h, d, mat) {
  const g = new THREE.ConeGeometry(Math.max(w, d) * 0.72, h, 4);
  g.rotateY(Math.PI / 4);
  g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, mat);
  m.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  m.castShadow = true;
  m.receiveShadow = true;
  return addInk(m, 30);
}

function makeClassicalPediment(w, h, d, mat) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return addInk(m, 30);
}

function makeBarrelVault(radius, length, mat, ribMat, ribCount = 5, opts = {}) {
  const { openEnded = true, endMat = null } = opts;
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(radius, radius, length, 18, 1, true, 0, Math.PI);
  geo.rotateZ(Math.PI / 2);
  const shellMat = openEnded && !mat.side ? mat.clone() : mat;
  if (openEnded && shellMat.side !== THREE.DoubleSide) shellMat.side = THREE.DoubleSide;
  const shell = new THREE.Mesh(geo, shellMat);
  shell.castShadow = true;
  g.add(addInk(shell, 35));

  for (let i = 0; i < ribCount; i++) {
    const x = ribCount === 1 ? 0 : -length / 2 + (i / (ribCount - 1)) * length;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.14, 0.24, 6, 18, Math.PI), ribMat);
    rib.rotation.y = Math.PI / 2;
    rib.position.x = x;
    g.add(rib);
  }

  // Watertight arched end-caps when closed
  if (!openEnded && endMat) {
    const capShape = new THREE.Shape();
    capShape.absarc(0, 0, radius, 0, Math.PI, false);
    capShape.closePath();
    const capGeo = new THREE.ShapeGeometry(capShape, 18);
    [-length / 2, length / 2].forEach((ex, i) => {
      const cap = new THREE.Mesh(capGeo, endMat);
      cap.rotation.y = i === 0 ? -Math.PI / 2 : Math.PI / 2;
      cap.position.x = ex;
      g.add(cap);
    });
  }
  return g;
}

function makeDome(radius, drumH, mat, trimMat, ribCount = 8) {
  const g = new THREE.Group();
  if (drumH > 0) {
    const drum = addInk(new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius, drumH, 16), trimMat));
    drum.position.y = drumH / 2;
    g.add(drum);
  }
  const dome = addInk(new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat), 40);
  dome.position.y = drumH;
  dome.castShadow = true;
  g.add(dome);
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.06, 0.1, 4, 12, Math.PI * 0.5), trimMat);
    rib.rotation.y = a;
    rib.position.y = drumH;
    g.add(rib);
  }
  const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, radius * 0.65, 6), trimMat);
  fin.position.y = drumH + radius + radius * 0.2;
  g.add(fin);
  return g;
}

// Twin-arch facade for Fire Station (solid back wall so bays are recessed, not see-through!)
function makeTwinArchWall(w, h, d, archW, archH, bayGap, mat) {
  const hw = w / 2;
  const aw = archW / 2;
  const c1 = -bayGap / 2 - aw;
  const c2 = bayGap / 2 + aw;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(c1 - aw, 0);
  s.lineTo(c1 - aw, archH - aw);
  s.absarc(c1, archH - aw, aw, Math.PI, 0, true);
  s.lineTo(c1 + aw, 0);
  s.lineTo(c2 - aw, 0);
  s.lineTo(c2 - aw, archH - aw);
  s.absarc(c2, archH - aw, aw, Math.PI, 0, true);
  s.lineTo(c2 + aw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, h);
  s.lineTo(-hw, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return addInk(m, 32);
}

function makeTurret(r, h, roofH, wallMat, roofMat) {
  const g = new THREE.Group();
  const cyl = addInk(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 14), wallMat));
  cyl.position.y = h / 2;
  cyl.castShadow = true;
  g.add(cyl);
  const cone = addInk(new THREE.Mesh(new THREE.ConeGeometry(r * 1.24, roofH, 14), roofMat));
  cone.position.y = h + roofH / 2;
  cone.castShadow = true;
  g.add(cone);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 8, 8), roofMat);
  fin.position.y = h + roofH + 0.15;
  g.add(fin);
  return g;
}

function makeAwning(w, d, tilt, tex) {
  const m = addInk(new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), toon(0xffffff, { map: tex })));
  m.rotation.x = tilt;
  return m;
}

function makeColonnade(count, span, h, r, mat) {
  const g = new THREE.Group();
  const shaftGeo = new THREE.CylinderGeometry(r * 0.88, r, h, 10);
  const capGeo = new THREE.BoxGeometry(r * 2.5, 0.32, r * 2.5);
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? 0 : -span / 2 + (i / (count - 1)) * span;
    const col = new THREE.Mesh(shaftGeo, mat);
    col.position.set(x, h / 2, 0);
    col.castShadow = true;
    g.add(col);
    const cap = new THREE.Mesh(capGeo, mat);
    cap.position.set(x, h, 0);
    g.add(cap);
  }
  return g;
}

function makeMiniVehicle(color, kind = 'car') {
  const g = new THREE.Group();
  const len = kind === 'fire' ? 5.6 : kind === 'bus' ? 6.4 : kind === 'amb' ? 5.0 : 3.6;
  const wid = kind === 'fire' || kind === 'bus' || kind === 'amb' ? 2.15 : 1.85;
  const hgt = kind === 'bus' ? 1.85 : kind === 'fire' || kind === 'amb' ? 1.6 : 0.95;
  const body = addInk(new THREE.Mesh(new THREE.BoxGeometry(wid, hgt, len), toon(color)));
  body.position.y = 0.45 + hgt / 2;
  body.castShadow = true;
  g.add(body);
  if (kind === 'car') {
    const cab = addInk(new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, 0.72, len * 0.52), toon(0xfffdf7)));
    cab.position.set(0, 1.55, -0.1);
    g.add(cab);
  } else if (kind === 'fire') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.3, len + 0.04), toon(0xffffff));
    stripe.position.y = 1.05;
    g.add(stripe);
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, len * 0.65), toon(0xe2e8f0));
    ladder.position.set(0, 2.2, -0.4);
    g.add(ladder);
    const siren = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.4), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    siren.position.set(0, 2.2, len * 0.3);
    g.add(siren);
  } else if (kind === 'amb') {
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.28), toon(0xff3b30));
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.8), toon(0xff3b30));
    [-wid / 2 - 0.02, wid / 2 + 0.02].forEach((cx) => {
      const c1 = cross1.clone(); c1.position.set(cx, 1.35, -0.4);
      const c2 = cross2.clone(); c2.position.set(cx, 1.35, -0.4);
      g.add(c1, c2);
    });
  } else if (kind === 'bus') {
    const win = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.05, 0.62, len * 0.82), toon(0x8ce0ff));
    win.position.set(0, 1.65, 0);
    g.add(win);
  }
  const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 8);
  const wMat = toon(INK_COLOR);
  [[-wid / 2, len * 0.3], [wid / 2, len * 0.3], [-wid / 2, -len * 0.3], [wid / 2, -len * 0.3]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wGeo, wMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.42, wz);
    g.add(w);
  });
  return g;
}

function makeFarmAnimal(kind = 'cow') {
  const g = new THREE.Group();
  const isCow = kind === 'cow';
  const body = addInk(new THREE.Mesh(new THREE.BoxGeometry(isCow ? 1.1 : 0.85, isCow ? 0.9 : 0.72, isCow ? 1.8 : 1.3), toon(isCow ? 0xfffdf7 : 0xf1f5f9)));
  body.position.y = isCow ? 0.95 : 0.72;
  g.add(body);
  if (isCow) {
    const spot = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.42, 0.6), toon(0x5A6B9C));
    spot.position.set(0, 1.0, 0.15);
    g.add(spot);
  }
  const head = addInk(new THREE.Mesh(new THREE.BoxGeometry(isCow ? 0.68 : 0.52, isCow ? 0.6 : 0.5, isCow ? 0.68 : 0.55), toon(isCow ? 0xffe0bd : 0x5A6B9C)));
  head.position.set(0, isCow ? 1.2 : 0.95, isCow ? 1.05 : 0.75);
  g.add(head);
  const legGeo = new THREE.BoxGeometry(0.22, isCow ? 0.6 : 0.42, 0.22);
  const legMat = toon(0x5A6B9C);
  [[-0.32, 0.55], [0.32, 0.55], [-0.32, -0.55], [0.32, -0.55]].forEach(([lx, lz]) => {
    const l = new THREE.Mesh(legGeo, legMat);
    l.position.set(lx, isCow ? 0.3 : 0.21, lz * (isCow ? 1 : 0.7));
    g.add(l);
  });
  return g;
}

export function makeCartoonTree(s = 1, col = 0x1eb2b8) {
  const styles = ['teardrop', 'pine', 'faceted', 'puff'];
  const idx = Math.abs(Math.round(col * 7 + s * 13)) % 4;
  return makeGradientTree(styles[idx], s, '#1EB2B8', '#9CEAA0');
}

export function makePalmTree(s = 1) {
  const g = new THREE.Group();
  // Smooth curved trunk tube + subtle rings
  makeTube(
    [[0, 0, 0], [0.25 * s, 2.2 * s, 0.1 * s], [0.65 * s, 4.4 * s, 0.15 * s], [0.95 * s, 6.2 * s, 0.1 * s]],
    0.34 * s, 10, 7, 0xc29263, g, { softEdge: true }
  );
  // 7 fanned flat curved palm fronds using reusable leafBladeGeo
  const frondMatA = vectorMat(0x6da84f);
  const frondMatB = vectorMat(0x9bc150);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(leafBladeGeo, i % 2 ? frondMatA : frondMatB);
    frond.position.set(0.95 * s, 6.15 * s, 0.1 * s);
    frond.scale.set(1.15 * s, 1.0 * s, 1.15 * s);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = a;
    frond.rotation.x = 0.28 + (i % 2) * 0.12;
    g.add(frond);
  }
  // Coconuts tucked under crown
  const cocoGeo = new THREE.SphereGeometry(0.26 * s, 6, 6);
  const cocoMat = vectorMat(0x8f644c);
  [[0.7, 5.85, 0.3], [1.18, 5.8, -0.05], [0.92, 5.75, 0.25]].forEach(([cx, cy, cz]) => {
    const c = new THREE.Mesh(cocoGeo, cocoMat);
    c.position.set(cx * s, cy * s, cz * s);
    g.add(c);
  });
  addSoftContactShadow(0.3 * s, 0.05, 0, 2.4 * s, 2.0 * s, g, 0.45);
  return g;
}

function makeSupportColumn(x, z, bottomY, topY, r = 0.24, color = 0x5A6B9C) {
  const h = Math.max(0.2, topY - bottomY);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), toon(color));
  m.position.set(x, bottomY + h / 2, z);
  m.castShadow = true;
  return m;
}

// =========================================================================
// BUILD ALL 30 SCULPTURAL BUILDINGS (ONE CLEAN LOOKUP TABLE)
// =========================================================================
export function buildAllPlaces(scene, places, ctx) {
  const { Tex, makeWindowMat } = ctx;
  const clickTargets = [];
  const aabbs = [];
  const anim = {
    spinMeshes: [],
    lightbarMats: [],
    sailboats: [],
    duckies: [],
    steamPuffs: [],
    fountainSpray: null,
    windmillSails: null,
    lighthouseBeam: null,
    radarBar: null,
    gantryTrolley: null,
    gantryHoist: null,
    skyBeaconMat: null,
  };

  function addBox(parent, w, h, d, r, specOrMat, x = 0, y = 0, z = 0) {
    const m = makeRoundedBox(w, h, d, r, specOrMat, makeWindowMat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function addSign(parent, text, bg, fg, w, h, x, y, z, ry = 0) {
    const sg = makeSign(text, bg, fg, w, h);
    sg.position.set(x, y, z);
    sg.rotation.y = ry;
    parent.add(sg);
    return sg;
  }

  const BUILDERS = {
    stadium(g) {
      const bowl = addInk(new THREE.Mesh(
        new THREE.CylinderGeometry(36, 32, 8.6, 28, 1, true),
        toon(0xff6b6b, { side: THREE.DoubleSide })
      ));
      bowl.scale.set(1.18, 1, 0.56);
      bowl.position.y = 4.5;
      g.add(bowl);

      // Stepped cream seating rim
      const rim = addInk(new THREE.Mesh(
        new THREE.TorusGeometry(33, 1.8, 8, 32),
        toon(0xfff3de)
      ));
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1.22, 0.58, 1);
      rim.position.y = 8.7;
      g.add(rim);

      const pitch = new THREE.Mesh(new THREE.BoxGeometry(58, 0.34, 24), toon(0xffffff, { map: Tex.pitch }));
      pitch.position.y = 0.32;
      pitch.receiveShadow = true;
      g.add(pitch);

      // White arched steel canopies resting on columns north & south
      [-17, 17].forEach((cz) => {
        const can = addInk(new THREE.Mesh(
          new THREE.CylinderGeometry(7.2, 7.2, 48, 12, 1, true, 0, Math.PI),
          toon(0xffffff, { side: THREE.DoubleSide })
        ));
        can.rotation.z = Math.PI / 2;
        can.scale.set(0.32, 1, 1);
        can.position.set(0, 9.2, cz);
        g.add(can);
        [-20, 0, 20].forEach((px) => g.add(makeSupportColumn(px, cz, 8.2, 9.4, 0.35, 0x64748b)));
      });

      [[-34, -14], [34, -14], [-34, 14], [34, 14]].forEach(([fx, fz]) => {
        g.add(makeSupportColumn(fx, fz, 0.2, 18, 0.42, 0x5A6B9C));
        const hd = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 1.0), new THREE.MeshBasicMaterial({ color: 0xfff8cc })));
        hd.position.set(fx, 18.6, fz);
        hd.lookAt(0, 0, 0);
        g.add(hd);
      });
      // Mount sign cleanly on the coral outer bowl face below the white canopy
      addSign(g, 'STADIUM', '#ffd93d', '#1e293b', 16, 2.8, 0, 5.8, 20.6, 0);
    },

    university(g) {
      addBox(g, 10, 9, 26, 0.8, { wall: '#f6d7b0', rows: 2, cols: 2, sideCols: 5 }, -10, 0.2, 0);
      addBox(g, 10, 9, 26, 0.8, { wall: '#f6d7b0', rows: 2, cols: 2, sideCols: 5 }, 10, 0.2, 0);
      addBox(g, 26, 9, 10, 0.8, { wall: '#e27d60', rows: 2, cols: 5, sideCols: 2 }, 0, 0.2, -9);

      // Pitched caps on east wing + domed library on west wing
      const eRoof = makeGabledRoof(10, 2.8, 26, 0.5, toon(0x2dd4bf));
      eRoof.position.set(10, 9.2, 0);
      g.add(eRoof);
      const wDome = makeDome(4.8, 2.0, toon(0x2dd4bf), toon(0xfff3de), 8);
      wDome.position.set(-10, 9.2, 0);
      g.add(wDome);

      // Bell tower with clock faces
      const bell = makeTurret(3.2, 16, 5.5, toon(0xfff3de), toon(0x2dd4bf));
      bell.position.set(0, 0.2, -9);
      g.add(bell);
      const cf = makeClockDisc(1.5, Tex.clockFace);
      cf.position.set(0, 13.6, -5.7);
      g.add(cf);

      // Quad fountain & cross paths
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 18), toon(0xfff3de));
      p1.position.set(0, 0.25, 5);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 3.2), toon(0xfff3de));
      p2.position.set(0, 0.25, 5);
      g.add(p1, p2);
      const fnt = addInk(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.85, 14), toon(0x38bdf8)));
      fnt.position.set(0, 0.6, 5);
      g.add(fnt);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.8, 8), new THREE.MeshBasicMaterial({ color: 0xc2f0ff, transparent: true, opacity: 0.85 }));
      jet.position.set(0, 2.2, 5);
      g.add(jet);

      addSign(g, 'UNIVERSITY', '#2dd4bf', '#1e293b', 16, 2.8, 0, 10.6, -3.8, 0);
    },

    bus_station(g) {
      // Round ticket rotunda with clean solid roof cap (no windows on top!)
      const rotSide = makeWindowMat('#2dd4bf', 1, 5);
      const rotCap = toon(0xfffdf7);
      const rot = addInk(new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.2, 6.0, 16), [rotSide, rotCap, rotCap]));
      rot.position.set(-7.5, 3.2, 0);
      rot.castShadow = true;
      g.add(rot);
      const rDome = makeDome(5.0, 0, toon(0xffa756), toon(0xfffdf7), 8);
      rDome.position.set(-7.5, 6.2, 0);
      g.add(rDome);

      // Gull-wing canopy properly supported by steel columns
      const gull = makeBarrelVault(5.2, 18, toon(0xffa756), toon(INK_COLOR), 4, { openEnded: true });
      gull.position.set(3.5, 5.6, -0.8);
      gull.scale.set(1, 0.42, 1.15);
      g.add(gull);
      [[-3.8, -5.8], [3.5, -5.8], [10.8, -5.8], [-3.8, 4.2], [3.5, 4.2], [10.8, 4.2]].forEach(([px, pz]) => {
        g.add(makeSupportColumn(px, pz, 0.2, 5.8, 0.28, 0x5A6B9C));
      });
      // Painted bus bay lane markers on the apron
      [-1, 5, 11].forEach((bx) => {
        const bay = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 7.2), new THREE.MeshBasicMaterial({ color: 0xffd93d, polygonOffset: true, polygonOffsetFactor: -1 }));
        bay.rotation.x = -Math.PI / 2;
        bay.position.set(bx, 0.25, -1);
        g.add(bay);
      });
      // Sign mounted solidly on north steel frame rising from canopy
      const beam = addInk(new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.6, 0.45), toon(0x5A6B9C)));
      beam.position.set(3.5, 7.9, -6.5);
      g.add(beam);
      [-3.5, 10.5].forEach((sx) => g.add(makeSupportColumn(sx, -6.5, 5.8, 7.2, 0.22, 0x5A6B9C)));
      addSign(g, 'BUS STATION', '#ffa756', '#1e293b', 15, 2.4, 3.5, 7.9, -6.78, Math.PI);
    },

    car_park(g) {
      for (let lv = 0; lv < 3; lv++) {
        addBox(g, 24, 1.0, 13, 1.2, toon(lv % 2 ? 0xe2e8f0 : 0x95f2b3), 0, 0.2 + lv * 3.8, 0);
        // Low edge parapet on upper decks
        if (lv > 0) {
          const par = addInk(new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.7, 0.45), toon(0x64748b)));
          par.position.set(0, 1.55 + lv * 3.8, 6.2);
          g.add(par);
        }
      }
      // Columns back & front supporting every floor
      const frontCols = makeColonnade(4, 20, 8.2, 0.45, toon(0x64748b));
      frontCols.position.set(0, 0.2, 5.2);
      const backCols = makeColonnade(4, 20, 8.2, 0.45, toon(0x64748b));
      backCols.position.set(0, 0.2, -5.2);
      g.add(frontCols, backCols);

      // Sloped exterior ramp + stair core penthouse
      const ramp = addInk(new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.6, 3.8), toon(0x94a3b8)));
      ramp.position.set(-6.5, 2.6, 0);
      ramp.rotation.z = 0.36;
      g.add(ramp);
      addBox(g, 5.2, 11.4, 5.2, 0.6, toon(0x22c55e), 9.2, 0.2, -3.5);

      // Parked cars on decks & entry barrier
      [[-4, 1.2, 1, 0xff6b6b], [3, 5.0, 0, 0x5cc8ff], [-5, 8.8, 2, 0xffd93d]].forEach(([cx, cy, cz, col]) => {
        const mc = makeMiniVehicle(col, 'car');
        mc.position.set(cx, cy, cz);
        mc.rotation.y = Math.PI / 2;
        g.add(mc);
      });
      const gatePost = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), toon(0xffd93d)));
      gatePost.position.set(-8, 1.1, 7.2);
      const gateArm = addInk(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 0.24), toon(0xffffff, { map: Tex.gateStripe })));
      gateArm.position.set(-5.9, 1.65, 7.2);
      g.add(gatePost, gateArm);

      addSign(g, 'P  CAR PARK', '#22c55e', '#ffffff', 12, 2.6, 0, 10.3, 6.2, 0);
    },

    fire_station(g) {
      // Twin arched bays front facade + solid back building interior
      const front = makeTwinArchWall(18, 9.6, 3.2, 5.2, 5.2, 2.2, toon(0xff5a5f));
      front.position.set(-3, 0.2, -4.9);
      g.add(front);
      addBox(g, 18, 9.6, 9.8, 0.6, { wall: '#e2494e', rows: 2, cols: 4, sideCols: 2, capColor: '#b91c1c' }, -3, 0.2, 1.6);

      // Dark garage interiors recessed behind arches
      const bayMat = toon(0x4B5B8F);
      [-6.7, 0.7].forEach((bx) => {
        const recess = new THREE.Mesh(new THREE.BoxGeometry(5.0, 4.9, 0.4), bayMat);
        recess.position.set(bx, 2.65, -3.4);
        g.add(recess);
      });

      // Hose tower with siren dome
      const tw = makeTurret(3.0, 14.5, 4.0, toon(0xef4444), toon(INK_COLOR));
      tw.position.set(9.4, 0.2, -1);
      g.add(tw);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd93d }));
      beacon.position.set(9.4, 19.2, -1);
      g.add(beacon);

      // Fire engine parked facing Station Blvd (north = -Z)
      const truck = makeMiniVehicle(0xdc2626, 'fire');
      truck.position.set(-6.7, 0.22, -6.2);
      truck.rotation.y = Math.PI;
      g.add(truck);

      addSign(g, 'FIRE STATION', '#ff5a5f', '#ffffff', 15, 2.6, -3, 10.6, -6.5, Math.PI);
    },

    police_station(g) {
      addBox(g, 24, 7.6, 12, 1.4, { wall: '#7ec8ff', rows: 2, cols: 5, sideCols: 2, capColor: '#fffdf7' }, 0, 0.2, 0);
      // Solid parapet cornice so sign mounts cleanly
      const parapet = addInk(new THREE.Mesh(new THREE.BoxGeometry(24.4, 1.6, 12.4), toon(0xfffdf7)));
      parapet.position.set(0, 8.2, 0);
      g.add(parapet);

      const dm = makeDome(4.2, 1.8, toon(0x2563eb), toon(0xfffdf7), 8);
      dm.position.set(0, 9.0, 0);
      g.add(dm);

      const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: Tex.policeShield, transparent: true }));
      sh.position.set(0, 4.8, 6.15);
      g.add(sh);

      const lr = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      const lb = new THREE.MeshBasicMaterial({ color: 0x2563eb });
      anim.lightbarMats.push({ r: lr, b: lb });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 0.9), lr);
      b1.position.set(-0.85, 15.6, 0);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 0.9), lb);
      b2.position.set(0.85, 15.6, 0);
      g.add(b1, b2);

      addSign(g, 'POLICE STATION', '#2563eb', '#ffffff', 15, 2.4, 0, 8.3, 6.4, 0);
    },

    sports_centre(g) {
      const vault = makeBarrelVault(6.4, 22, toon(0x22d3ee), toon(0xff6b6b), 5, {
        openEnded: false,
        endMat: toon(0xfff3de),
      });
      vault.position.set(-1.5, 0.2, 1.0);
      g.add(vault);

      // Flat entrance foyer vestibule facing North Market St (-Z) for clean sign mounting
      addBox(g, 14, 5.8, 4.5, 0.6, { wall: '#fff3de', rows: 1, cols: 3, sideCols: 1, capColor: '#ff6b6b' }, -1.5, 0.2, -5.2);
      addSign(g, 'SPORTS CENTRE', '#ff6b6b', '#ffffff', 12.6, 2.1, -1.5, 4.55, -7.55, Math.PI);

      // Mini outdoor basketball half-court on the side
      const court = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 5.8), toon(0xffffff, { map: Tex.court }));
      court.rotation.x = -Math.PI / 2;
      court.position.set(9.8, 0.25, 1.5);
      g.add(court);
    },

    gym(g) {
      addBox(g, 22, 8.0, 12, 1.5, { wall: '#2dd4bf', rows: 2, cols: 4, sideCols: 2, capColor: '#0f766e' }, 0, 0.2, 0);
      // Support stanchions grounding the giant rooftop dumbbell!
      [-2.8, 2.8].forEach((sx) => g.add(makeSupportColumn(sx, 2, 8.2, 10.6, 0.34, 0x4B5B8F)));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 9.2, 8), toon(INK_COLOR));
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 10.6, 2);
      g.add(bar);
      [-4.2, 4.2].forEach((bx) => {
        const wt = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.4, 12), toon(0xff6b6b)));
        wt.rotation.z = Math.PI / 2;
        wt.position.set(bx, 10.6, 2);
        g.add(wt);
      });
      const aw = makeAwning(10, 2.2, 0.24, Tex.awningTeal);
      aw.position.set(0, 3.0, 6.8);
      g.add(aw);
      addSign(g, 'GYM', '#ff6b6b', '#ffffff', 9, 2.4, 0, 6.8, 6.2, 0);
    },

    park(g) {
      // Winding stone paths
      const pathA = new THREE.Mesh(new THREE.BoxGeometry(66, 0.14, 3.2), toon(0xfde68a));
      pathA.position.set(-2, 0.2, 0);
      const pathB = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 24), toon(0xfde68a));
      pathB.position.set(4, 0.2, 0);
      g.add(pathA, pathB);

      // Duck pond
      const pond = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 0.22, 24), toon(0x38bdf8));
      pond.position.set(-20, 0.22, 0);
      g.add(pond);
      [[-23.5, -3.2], [-17, 3.8]].forEach(([dx, dz], i) => {
        const d = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), toon(0xffd93d)));
        d.position.set(dx, 0.65, dz);
        g.add(d);
        anim.duckies.push({ g: d, ph: i * 1.9 });
      });

      // Arched wooden footbridge with curved tube handrails
      const archGeo = new THREE.CylinderGeometry(6.8, 6.8, 4.6, 16, 1, false, 0, Math.PI);
      archGeo.rotateZ(Math.PI / 2);
      const bridge = addInk(new THREE.Mesh(archGeo, toon(PAL_WOOD)));
      bridge.scale.set(1, 0.34, 1);
      bridge.rotation.y = Math.PI / 2;
      bridge.position.set(-20, 0.25, 0);
      g.add(bridge);
      [-2.15, 2.15].forEach((rx) => {
        const railPts = [];
        for (let k = -5; k <= 5; k++) {
          const rz = k * 1.1;
          const dy = 0.25 + Math.sqrt(Math.max(0, 6.8 * 6.8 - rz * rz)) * 0.34;
          railPts.push([-20 + rx, dy + 1.2, rz]);
        }
        makeTube(railPts, 0.14, 14, 6, PAL_ACCENT, g, { noEdge: true });
        [-5.2, -2.6, 0, 2.6, 5.2].forEach((rz) => {
          const deckY = 0.25 + Math.sqrt(Math.max(0, 6.8 * 6.8 - rz * rz)) * 0.34;
          g.add(makeSupportColumn(-20 + rx, rz, deckY, deckY + 1.2, 0.11, PAL_ACCENT));
        });
      });

      // Turned 2-tier flat-vector fountain with sculpted bowls
      makeLathe(
        [[5.9, 0.2], [6.0, 0.95], [5.4, 1.05], [5.2, 0.72], [0.02, 0.72]],
        20, 0xFAFBFD, 4, 0, 0, g, { softEdge: true }
      );
      const fWater = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 5.15, 0.16, 20), vectorMat(0x54BDF4));
      fWater.position.set(4, 0.86, 0);
      makeLathe(
        [[0.75, 0.86], [0.52, 1.65], [2.15, 2.05], [2.25, 2.25], [1.85, 2.25], [0.1, 1.9]],
        16, 0xFFFFFF, 4, 0, 0, g, { softEdge: true }
      );
      g.add(fWater);
      anim.fountainSpray = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 3.6, 10),
        vectorMat(0xB8ECFF, { transparent: true, opacity: 0.78, noEdge: true })
      );
      anim.fountainSpray.position.set(4, 3.9, 0);
      g.add(anim.fountainSpray);
      addSoftContactShadow(4, 0.18, 0, 6.8, 6.8, g, 0.48);

      // Gazebo
      const gaz = makeDome(4.2, 0.5, toon(0xffd93d), toon(0xfffdf7), 6);
      gaz.position.set(22, 3.3, 0);
      g.add(gaz);
      [0, 1, 2, 3, 4, 5].forEach((i) => {
        const a = (i / 6) * Math.PI * 2;
        g.add(makeSupportColumn(22 + Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0.2, 3.4, 0.22, 0xfffdf7));
      });
      const gDeck = addInk(new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.4, 12), toon(0xfff3de)));
      gDeck.position.set(22, 0.35, 0);
      g.add(gDeck);

      // Playground slide
      const plPlat = addInk(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, 2.8), toon(0x5cc8ff)));
      plPlat.position.set(16, 2.8, 8);
      [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([px, pz]) => {
        g.add(makeSupportColumn(16 + px, 8 + pz, 0.2, 2.8, 0.16, 0x4B5B8F));
      });
      const chute = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 4.8), toon(0xff6b6b)));
      chute.position.set(16, 1.5, 11.2);
      chute.rotation.x = 0.54;
      g.add(plPlat, chute);

      [[-34, -10], [-30, 12], [-4, -12], [16, -12], [32, 10]].forEach(([tx, tz], i) => {
        const t = makeCartoonTree(1.1, [0x4be37d, 0x2ec46b, 0xffd93d, 0xff9ebb][i % 4]);
        t.position.set(tx, 0.18, tz);
        g.add(t);
      });
    },

    bus_stop(g) {
      const back = addInk(new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 0.32), toon(0x2dd4bf)));
      back.position.set(0, 1.85, -1.3);
      g.add(back);
      // Side glass panels & front support posts
      [-3.5, 3.5].forEach((sx) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 2.8), toon(0x8ce0ff, { transparent: true, opacity: 0.72 }));
        side.position.set(sx, 1.8, 0);
        g.add(side);
        g.add(makeSupportColumn(sx, 1.3, 0.2, 3.5, 0.16, 0x4B5B8F));
      });
      // Wooden bench
      const bench = addInk(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 0.9), toon(0xd97706)));
      bench.position.set(0, 1.0, -0.5);
      g.add(bench);
      const roof = makeBarrelVault(1.85, 7.6, toon(0x5cc8ff), toon(INK_COLOR), 3, { openEnded: true });
      roof.position.set(0, 3.5, 0);
      roof.scale.set(1, 0.45, 1);
      g.add(roof);
      g.add(makeSupportColumn(4.6, 0.8, 0.2, 4.6, 0.14, 0x4B5B8F));
      const badge = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 14), toon(0x2563eb)));
      badge.rotation.x = Math.PI / 2;
      badge.position.set(4.6, 4.8, 0.8);
      g.add(badge);
    },

    skyscraper(g) {
      // 3-tier Art-Deco stepped glass tower with crisp window grids
      addBox(g, 20, 7, 15, 1.2, { wall: '#5cc8ff', rows: 2, cols: 5, sideCols: 4, winHex: '#e0f9ff', capColor: '#cbd5e1' }, 0, 0.2, 0);
      addBox(g, 16, 21, 13, 1.4, { wall: '#7bdff2', rows: 6, cols: 4, sideCols: 3, winHex: '#e0f9ff', capColor: '#cbd5e1' }, 0, 7.2, 0);
      addBox(g, 12, 12, 10, 1.2, { wall: '#5cc8ff', rows: 3, cols: 3, sideCols: 3, winHex: '#e0f9ff', capColor: '#cbd5e1' }, 0, 28.2, 0);
      const dm = makeDome(5.0, 0, toon(0x2563eb), toon(0xfffdf7), 8);
      dm.position.set(0, 40.2, 0);
      g.add(dm);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.45, 4.2, 8), toon(0xe2e8f0));
      spire.position.set(0, 47.0, 0);
      g.add(spire);
      anim.skyBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      const bk = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), anim.skyBeaconMat);
      bk.position.set(0, 49.4, 0);
      g.add(bk);
      addSign(g, 'SKYSCRAPER', '#5cc8ff', '#1e293b', 15, 2.5, 0, 5.2, -7.7, Math.PI);
    },

    bank(g) {
      addBox(g, 22, 8.6, 11, 0.8, { wall: '#fef3c7', rows: 2, cols: 4, sideCols: 2, capColor: '#f5e6c4' }, 0, 0.2, -0.5);
      // Entrance steps & fluted columns
      const steps = addInk(new THREE.Mesh(new THREE.BoxGeometry(18, 0.55, 3.2), toon(0xf1f5f9)));
      steps.position.set(0, 0.4, 6.2);
      g.add(steps);
      const cols = makeColonnade(6, 16, 6.8, 0.45, toon(0xfffdf7));
      cols.position.set(0, 0.65, 6.0);
      g.add(cols);

      // Classical entablature frieze + triangular pediment (sign sits cleanly on frieze!)
      const frieze = addInk(new THREE.Mesh(new THREE.BoxGeometry(18.6, 2.0, 3.2), toon(0xfffdf7)));
      frieze.position.set(0, 8.3, 5.8);
      g.add(frieze);
      const ped = makeClassicalPediment(19.2, 2.8, 3.4, toon(0xfde68a));
      ped.position.set(0, 9.3, 5.8);
      g.add(ped);

      const dm = makeDome(4.8, 1.5, toon(0xffd93d), toon(0xfffdf7), 8);
      dm.position.set(0, 8.8, -0.8);
      g.add(dm);

      // Spinning gold coin cleanly perched above pediment peak on a pedestal (zero sign overlap!)
      const coinPed = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.0, 8), toon(0xfffdf7));
      coinPed.position.set(0, 12.2, 5.8);
      g.add(coinPed);
      const coin = addInk(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.58, 16), toon(0xffd93d)));
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, 14.2, 5.8);
      g.add(coin);
      anim.spinMeshes.push(coin);

      addSign(g, 'BANK', '#ffd93d', '#1e293b', 9.5, 1.85, 0, 8.3, 7.55, 0);
    },

    hospital(g) {
      addBox(g, 24, 11, 10, 1.4, { wall: '#ffffff', rows: 3, cols: 5, sideCols: 2, winHex: '#a0e7ff', capColor: '#e2e8f0' }, 0, 0.2, 0);
      addBox(g, 10, 13, 15, 1.4, { wall: '#f0fdfa', rows: 3, cols: 2, sideCols: 3, winHex: '#a0e7ff', capColor: '#e2e8f0' }, 0, 0.2, 0);

      // Helipad with crisp rim
      const padRim = addInk(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.36, 20), toon(0x94a3b8)));
      padRim.position.set(0, 13.38, 0);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), toon(0xffffff, { map: Tex.helipad }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, 13.58, 0);
      g.add(padRim, pad);

      // 3D Red Cross emblem facing North Market St (-Z)
      const rcV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.35), toon(0xff3b30));
      const rcH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.35), toon(0xff3b30));
      rcV.position.set(0, 11.2, -7.65);
      rcH.position.set(0, 11.2, -7.65);
      g.add(rcV, rcH);

      // Covered ambulance bay & parked ambulance
      const amb = makeMiniVehicle(0xffffff, 'amb');
      amb.position.set(8.2, 0.22, -6.5);
      amb.rotation.y = Math.PI;
      g.add(amb);

      addSign(g, 'HOSPITAL', '#ff5a5f', '#ffffff', 13, 2.3, 0, 8.2, -7.65, Math.PI);
    },

    school(g) {
      addBox(g, 24, 8.0, 11, 0.8, { wall: '#ffe066', rows: 2, cols: 5, sideCols: 2, capColor: '#facc15' }, 0, 0.2, 0);
      const rf = makeGabledRoof(24, 4.2, 11, 0.8, toon(0xe27d60));
      rf.position.set(0, 8.2, 0);
      g.add(rf);
      const bell = makeTurret(2.0, 4.4, 2.8, toon(0xfffdf7), toon(INK_COLOR));
      bell.position.set(0, 10.6, 0);
      g.add(bell);
      const cf = makeClockDisc(1.0, Tex.clockFace);
      cf.position.set(0, 13.0, 2.08);
      g.add(cf);

      // Mini yellow school bus parked by entrance
      const bus = makeMiniVehicle(0xffd93d, 'bus');
      bus.position.set(-8.5, 0.22, 7.6);
      bus.rotation.y = Math.PI / 2;
      g.add(bus);

      addSign(g, 'SCHOOL', '#ffd93d', '#1e293b', 12, 2.4, 0, 6.8, 5.7, 0);
    },

    shopping_centre(g) {
      addBox(g, 26, 8.0, 12, 1.5, { wall: '#ffd2b3', rows: 2, cols: 5, sideCols: 2, capColor: '#f5cba7' }, 0, 0.2, 0);
      const vault = makeBarrelVault(4.2, 20, toon(0x8ce0ff, { transparent: true, opacity: 0.78 }), toon(0xff6b6b), 5, {
        openEnded: false,
        endMat: toon(0x8ce0ff, { transparent: true, opacity: 0.78 }),
      });
      vault.position.set(0, 8.2, 0);
      g.add(vault);

      // North parapet wall framing the sign cleanly above the striped awning
      const par = addInk(new THREE.Mesh(new THREE.BoxGeometry(19.5, 2.6, 0.7), toon(0xfff3de)));
      par.position.set(0, 9.4, -5.9);
      g.add(par);
      const aw = makeAwning(20, 2.4, 0.22, Tex.awningCoral);
      aw.position.set(0, 3.2, -7.0);
      aw.rotation.y = Math.PI;
      g.add(aw);
      addSign(g, 'SHOPPING CENTRE', '#ff9ebb', '#1e293b', 18, 2.2, 0, 9.4, -6.35, Math.PI);
    },

    hotel(g) {
      // Main tower with curved balcony bands
      addBox(g, 20, 17, 11, 1.8, { wall: '#ffd2b3', rows: 4, cols: 4, sideCols: 2, winHex: '#8ce0ff', capColor: '#fff3de' }, 0, 0.2, -2.0);
      [4.4, 8.6, 12.8].forEach((by) => {
        const bal = addInk(new THREE.Mesh(new THREE.BoxGeometry(16, 0.55, 1.2), toon(0xfffdf7)));
        bal.position.set(0, by, 3.8);
        g.add(bal);
      });
      const dm = makeDome(4.8, 0, toon(0x2dd4bf), toon(0xfffdf7), 8);
      dm.position.set(0, 17.2, -2.0);
      g.add(dm);

      // Ground-level stepped sun-terrace pool out front (zero clipping into dome!)
      const terrace = addInk(new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 6.2), toon(0xfff3de)));
      terrace.position.set(0, 0.5, 5.8);
      const pool = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.2, 3.8), toon(0x22d3ee));
      pool.position.set(0, 0.82, 5.9);
      g.add(terrace, pool);
      [-6.8, 6.8].forEach((ux) => {
        g.add(makeSupportColumn(ux, 6.0, 0.8, 2.8, 0.1, 0xfffdf7));
        const umb = addInk(new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.8, 8), toon(0xff6b6b)));
        umb.position.set(ux, 2.9, 6.0);
        g.add(umb);
      });

      addSign(g, 'HOTEL', '#2dd4bf', '#1e293b', 11, 2.4, 0, 15.8, 3.7, 0);
    },

    museum(g) {
      addBox(g, 24, 8.0, 12, 0.8, { wall: '#fff3de', rows: 1, cols: 5, sideCols: 2, winHex: '#bae6fd', capColor: '#e5d5b7' }, 0, 0.2, 0.4);
      const cols = makeColonnade(6, 18, 6.8, 0.46, toon(0xffffff));
      cols.position.set(0, 0.2, -6.5);
      g.add(cols);
      // Decorative south pilasters so Museum looks finished from every 360° angle
      const backCols = makeColonnade(5, 18, 7.6, 0.32, toon(0xe5d5b7));
      backCols.position.set(0, 0.2, 6.55);
      g.add(backCols);

      // Classical frieze & pediment framing the north facade cleanly
      const frieze = addInk(new THREE.Mesh(new THREE.BoxGeometry(20, 2.0, 2.8), toon(0xfffdf7)));
      frieze.position.set(0, 7.9, -6.1);
      g.add(frieze);
      const ped = makeClassicalPediment(20.6, 2.6, 3.0, toon(0xe5d5b7));
      ped.position.set(0, 8.9, -6.1);
      g.add(ped);

      const dm = makeDome(5.4, 1.8, toon(0xf1f5f9), toon(0xd9c5a0), 8);
      dm.position.set(0, 8.2, 0.4);
      g.add(dm);

      // Spinning sculpture mounted on stone plinth pedestal
      const artPed = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 1.2, 10), toon(0xd9c5a0)));
      artPed.position.set(0, 0.8, -9.8);
      g.add(artPed);
      const art = addInk(new THREE.Mesh(new THREE.TorusKnotGeometry(1.2, 0.35, 36, 8), toon(0xffa756)));
      art.position.set(0, 2.8, -9.8);
      g.add(art);
      anim.spinMeshes.push(art);

      addSign(g, 'MUSEUM', '#ffd93d', '#1e293b', 12, 1.85, 0, 7.9, -7.65, Math.PI);
    },

    tourist_info(g) {
      // Rotated Math.PI / 8 so flat walls face N/S/E/W cleanly
      const oct = addInk(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 5.5, 8), toon(0xffd93d)));
      oct.rotation.y = Math.PI / 8;
      oct.position.y = 2.9;
      g.add(oct);
      const rf = makeHipRoof(10.8, 3.8, 10.8, toon(0x2563eb));
      rf.position.y = 5.65;
      g.add(rf);
      g.add(makeSupportColumn(0, 0, 9.2, 10.2, 0.28, 0xfffdf7));
      const infoBall = addInk(new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), toon(0x2563eb)));
      infoBall.position.y = 11.15;
      g.add(infoBall);
      addSign(g, 'TOURIST INFO', '#2563eb', '#ffffff', 8.0, 1.7, 0, 3.8, 4.7, 0);
    },

    cinema(g) {
      addBox(g, 22, 9.5, 12, 1.6, { wall: '#b69cff', rows: 2, cols: 4, sideCols: 2, capColor: '#8b5cf6' }, 0, 0.2, 0);
      // Tall vertical Art-Deco fin extending above roof
      const fin = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.2, 15, 2.4), toon(0xff6b6b)));
      fin.position.set(0, 7.7, -5.8);
      g.add(fin);

      // Front marquee canopy with warm round sphere bulbs
      const marq = addInk(new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.1, 2.6), toon(0xffd93d)));
      marq.position.set(0, 4.4, -7.0);
      g.add(marq);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
      const bulbGeo = new THREE.SphereGeometry(0.32, 8, 8);
      for (let i = -3; i <= 3; i++) {
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(i * 2.1, 3.85, -8.1);
        g.add(bulb);
      }

      // Overflowing striped popcorn bucket on roof
      const pop = addInk(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.3, 3.8, 10), toon(0xffffff, { map: Tex.awningCoral })));
      pop.position.set(-7, 11.6, 0);
      const kernMat = toon(0xfff8cc);
      [[0, 2.1, 0], [-0.9, 1.9, 0.6], [0.8, 1.95, -0.5], [0.6, 1.85, 0.8], [-0.6, 1.9, -0.7]].forEach(([kx, ky, kz]) => {
        const k = new THREE.Mesh(new THREE.SphereGeometry(0.75, 7, 7), kernMat);
        k.position.set(kx, ky, kz);
        pop.add(k);
      });
      g.add(pop);
      anim.spinMeshes.push(pop);

      // Sign cleanly in front of vertical fin (zero clipping!)
      addSign(g, 'CINEMA', '#ff6b6b', '#ffffff', 12, 2.4, 0, 10.2, -7.25, Math.PI);
    },

    theatre(g) {
      addBox(g, 24, 10, 12, 1.2, { wall: '#e04f5f', rows: 2, cols: 4, sideCols: 2, capColor: '#b91c1c' }, 0, 0.2, 0);
      const dm = makeDome(6.0, 1.5, toon(0xffd93d), toon(0xfffdf7), 10);
      dm.position.set(0, 10.2, 0);
      g.add(dm);
      // Gold facade pilasters + crimson carpet steps
      const pilasters = makeColonnade(4, 16, 7.6, 0.36, toon(0xffd93d));
      pilasters.position.set(0, 0.2, 6.2);
      g.add(pilasters);
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 3.2), toon(0xdc2626));
      carpet.position.set(0, 0.28, 7.2);
      g.add(carpet);
      const aw = makeAwning(16, 2.4, 0.2, Tex.awningCoral);
      aw.position.set(0, 3.4, 7.0);
      g.add(aw);
      addSign(g, 'THEATRE / THEATER', '#ffd93d', '#1e293b', 18, 2.5, 0, 8.6, 6.3, 0);
    },

    bookshop(g) {
      addBox(g, 18, 8.5, 11, 0.8, { wall: '#f6d7b0', rows: 2, cols: 3, sideCols: 2, capColor: '#10b981' }, -2, 0.2, 0);
      const rf = makeGabledRoof(18, 4.4, 11, 0.8, toon(0x10b981));
      rf.position.set(-2, 8.7, 0);
      g.add(rf);
      const tur = makeTurret(3.0, 10.5, 4.2, toon(0xfff3de), toon(0x5A6B9C));
      tur.position.set(8.2, 0.2, -2);
      g.add(tur);

      // Actual open 3D storybook on roof cradle!
      const bookGrp = new THREE.Group();
      bookGrp.position.set(-2, 13.7, 0);
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 3.4, 8), toon(0xb91c1c));
      spine.rotation.x = Math.PI / 2;
      bookGrp.add(spine);
      [-1, 1].forEach((side) => {
        const cov = addInk(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.26, 3.4), toon(0xff6b6b)));
        cov.position.set(side * 1.25, 0.36, 0);
        cov.rotation.z = side * 0.26;
        const page = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 3.0), toon(0xfffdf7));
        page.position.set(side * 1.2, 0.56, 0);
        page.rotation.z = side * 0.26;
        bookGrp.add(cov, page);
      });
      g.add(bookGrp);
      anim.spinMeshes.push(bookGrp);

      addSign(g, 'BOOKSHOP', '#10b981', '#ffffff', 13, 2.4, -2, 7.2, -5.75, Math.PI);
    },

    cafe(g) {
      // Cylindrical body with solid cap top/bottom so zero windows on roof!
      const wallMat = makeWindowMat('#fff3de', 2, 5);
      const capMat = toon(0xfff3de);
      const cyl = addInk(new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.2, 8.5, 16), [wallMat, capMat, capMat]));
      cyl.position.y = 4.45;
      cyl.castShadow = true;
      const cone = addInk(new THREE.Mesh(new THREE.ConeGeometry(7.3, 4.6, 16), toon(0xff6b6b)));
      cone.position.y = 11.0;
      cone.castShadow = true;
      g.add(cyl, cone);

      const aw = makeAwning(12, 2.2, 0.24, Tex.awningTeal);
      aw.position.set(0, 3.1, 6.7);
      g.add(aw);

      // Sidewalk bistro tables
      [-4.2, 4.2].forEach((tx) => {
        g.add(makeSupportColumn(tx, 7.6, 0.2, 1.4, 0.1, 0x5A6B9C));
        const top = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.16, 12), toon(0xfffdf7)));
        top.position.set(tx, 1.45, 7.6);
        g.add(top);
      });

      // Sculpted lathed giant coffee cup + saucer + smooth CatmullRom handle
      const cupGrp = new THREE.Group();
      cupGrp.position.set(0, 13.4, 0);
      makeLathe(
        [[1.4, 0], [2.2, 0.18], [2.7, 0.42], [2.5, 0.48], [1.65, 0.24], [0.02, 0.2]],
        18, 0xFFFFFF, 0, 0, 0, cupGrp, { softEdge: true }
      );
      makeLathe(
        [[1.38, 0.26], [1.58, 1.2], [1.92, 2.7], [1.98, 3.05], [1.72, 3.05], [1.52, 2.75], [0.02, 2.72]],
        18, 0xF46197, 0, 0, 0, cupGrp, { softEdge: true }
      );
      const coffeeTop = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.08, 16), vectorMat(0x8F644C));
      coffeeTop.position.y = 2.78;
      cupGrp.add(coffeeTop);
      makeTube(
        [[1.65, 2.55, 0], [2.55, 2.45, 0], [2.62, 1.45, 0], [1.52, 0.85, 0]],
        0.24, 14, 8, 0xFFFFFF, cupGrp, { softEdge: true }
      );
      g.add(cupGrp);
      anim.spinMeshes.push(cupGrp);

      addSign(g, 'CAFÉ', '#2dd4bf', '#1e293b', 9, 2.2, 0, 7.2, 6.3, 0);
    },

    post_office(g) {
      addBox(g, 22, 8.0, 12, 0.8, { wall: '#5c9dff', rows: 2, cols: 4, sideCols: 2, capColor: '#b4533c' }, 0, 0.2, 0);
      const rf = makeHipRoof(23, 4.2, 13, toon(0xb4533c));
      rf.position.set(0, 8.2, 0);
      g.add(rf);
      const cup = makeTurret(2.2, 3.8, 2.6, toon(0xfffdf7), toon(INK_COLOR));
      cup.position.set(0, 11.2, 0);
      g.add(cup);
      const cf = makeClockDisc(1.1, Tex.clockFace);
      cf.position.set(0, 13.4, -2.28);
      cf.rotation.y = Math.PI;
      g.add(cf);

      // Crimson postbox out front
      const box = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.5, 10), toon(0xff3b30)));
      box.position.set(8.5, 1.45, -7.2);
      const cap = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(0x4B5B8F)));
      cap.position.set(8.5, 2.65, -7.2);
      g.add(box, cap);

      addSign(g, 'POST OFFICE', '#2563eb', '#ffffff', 14, 2.4, 0, 7.0, -6.2, Math.PI);
    },

    restaurant(g) {
      addBox(g, 22, 7.5, 12, 1.0, { wall: '#ffb07c', rows: 2, cols: 4, sideCols: 2, capColor: '#d96b43' }, 0, 0.2, -0.8);
      const rf = makeGabledRoof(22, 4.0, 12, 0.8, toon(0xd96b43));
      rf.position.set(0, 7.7, -0.8);
      g.add(rf);
      const ch = addInk(new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.2, 2.4), toon(0x94a3b8)));
      ch.position.set(-8, 10.6, -2.4);
      g.add(ch);
      // Static sculpted steam puffs (zero drift when idle!)
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.75 + s * 0.22, 9, 8),
          vectorMat(0xFAFBFD, { transparent: true, opacity: 0.78 - s * 0.14 })
        );
        sp.position.set(-8 + s * 0.9, 15.6 + s * 1.9, -2.4);
        g.add(sp);
        anim.steamPuffs.push({ m: sp, bx: -8 + 104, by: 15.2, bz: -2.4 + 55.5, ph: s / 3, local: true });
      }

      // Timber outdoor pergola + glowing round string-light bulbs
      [-9, -3, 3, 9].forEach((px) => {
        g.add(makeSupportColumn(px, 7.2, 0.2, 4.2, 0.18, 0x92400e));
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 2.8), toon(0x92400e));
        beam.position.set(px, 4.2, 6.2);
        g.add(beam);
      });
      const rail = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.28, 0.28), toon(0x92400e));
      rail.position.set(0, 4.2, 7.2);
      g.add(rail);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
      const bulbGeo = new THREE.SphereGeometry(0.26, 8, 8);
      for (let bx = -7.5; bx <= 7.5; bx += 3) {
        const b = new THREE.Mesh(bulbGeo, bulbMat);
        b.position.set(bx, 3.9, 7.2);
        g.add(b);
      }

      addSign(g, 'RESTAURANT', '#ff6b6b', '#ffffff', 14, 2.4, 0, 6.8, 5.4, 0);
    },

    airport(g) {
      // Concrete tarmac apron linking terminal to runway
      const tarmac = new THREE.Mesh(new THREE.BoxGeometry(110, 0.16, 40), toon(0x64748b));
      tarmac.position.set(-2, 0.06, -12);
      tarmac.receiveShadow = true;
      g.add(tarmac);

      // Wave-roof glass terminal with watertight arched ends
      const term = makeBarrelVault(7.0, 34, toon(0x8ce0ff, { transparent: true, opacity: 0.84 }), toon(0xffffff), 6, {
        openEnded: false,
        endMat: toon(0xe0f2fe),
      });
      term.position.set(2, 0.2, 0);
      g.add(term);

      // Proper flared ATC control tower with canted observation cab
      const shaft = addInk(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.9, 14, 12), toon(0xfffdf7)));
      shaft.position.set(-20, 7.2, 2);
      const cab = addInk(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 2.9, 3.6, 12), toon(0x38bdf8, { transparent: true, opacity: 0.88 })));
      cab.position.set(-20, 16.0, 2);
      const roof = addInk(new THREE.Mesh(new THREE.ConeGeometry(4.5, 1.8, 12), toon(0x5be49b)));
      roof.position.set(-20, 18.7, 2);
      g.add(shaft, cab, roof);
      anim.radarBar = addInk(new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.6, 0.8), toon(0xff6b6b)));
      anim.radarBar.position.set(-20, 20.1, 2);
      g.add(anim.radarBar);

      // Windsock cone on mast
      g.add(makeSupportColumn(24, -6, 0.2, 9.5, 0.16, 0xfffdf7));
      const sock = addInk(new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.4, 8, 1, true), toon(0xff6b6b, { side: THREE.DoubleSide })));
      sock.rotation.z = -Math.PI / 2;
      sock.position.set(25.8, 9.2, -6);
      g.add(sock);

      // Runway 09 / 27
      const rwy = new THREE.Mesh(new THREE.BoxGeometry(180, 0.14, 18), new THREE.MeshBasicMaterial({ map: Tex.runway }));
      rwy.position.set(-2, 0.18, -18);
      g.add(rwy);

      // Parked passenger airliner on tarmac
      const jet = new THREE.Group();
      jet.position.set(34, 2.2, -10);
      jet.rotation.y = -0.35;
      const fuse = addInk(new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 10, 6, 12), toon(0xffffff)));
      fuse.rotation.x = Math.PI / 2;
      const wings = addInk(new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.35, 2.6), toon(0x5cc8ff)));
      wings.position.set(0, -0.3, -0.5);
      const tail = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 2.4), toon(0xff6b6b)));
      tail.position.set(0, 1.9, -5.0);
      const tWing = addInk(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 1.4), toon(0x5cc8ff)));
      tWing.position.set(0, 0.4, -5.2);
      jet.add(fuse, wings, tail, tWing);
      g.add(jet);

      addSign(g, 'AIRPORT', '#5cc8ff', '#1e293b', 16, 3.0, 2, 8.2, 7.6, 0);
    },

    train_station(g) {
      // Open-ended curved glass train shed centered directly on RAIL_Z (-110 => local -17)
      // openEnded: true ensures the train glides straight through with ZERO blocking end walls!
      const shed = makeBarrelVault(9.5, 42, toon(0x9BE3FF, { transparent: true, opacity: 0.72 }), toon(PAL_PRIMARY), 7, {
        openEnded: true,
      });
      shed.position.set(0, 0.2, -17);
      g.add(shed);

      // Raised passenger platforms flanking rails (safe clearance outside z = -17 ± 2.8)
      [-23.2, -10.8].forEach((pz) => {
        const plat = addInk(new THREE.Mesh(new THREE.BoxGeometry(42, 0.85, 5.2), toon(0xe2e8f0)));
        plat.position.set(0, 0.45, pz);
        plat.receiveShadow = true;
        g.add(plat);
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(42, 0.55), new THREE.MeshBasicMaterial({ color: 0xffd93d }));
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(0, 0.89, pz + (pz < -17 ? 2.1 : -2.1));
        g.add(strip);
      });

      // Covered concourse canopy bridging the gap between shed (-8.2) and headhouse (-4)
      const bridgeRoof = addInk(new THREE.Mesh(new THREE.BoxGeometry(28, 0.7, 7.0), toon(PAL_PRIMARY)));
      bridgeRoof.position.set(0, 6.2, -6.5);
      g.add(bridgeRoof);

      // Main headhouse + twin clock turrets
      addBox(g, 28, 10, 12, 1.0, { wall: '#ffd166', rows: 2, cols: 5, sideCols: 2, capColor: '#f59e0b' }, 0, 0.2, 2);
      [-16, 16].forEach((tx) => {
        const tur = makeTurret(3.2, 15, 4.8, toon(0xfff3de), toon(0xff5a5f));
        tur.position.set(tx, 0.2, 2);
        g.add(tur);
        const cf = makeClockDisc(1.5, Tex.clockFace);
        cf.position.set(tx, 12.6, 5.3);
        g.add(cf);
      });

      addSign(g, 'TRAIN STATION', '#ffd93d', '#1e293b', 20, 3.0, 0, 10.6, 8.2, 0);
    },

    farm(g) {
      // Red gambrel barn with white X-braced doors
      const barn = addInk(new THREE.Mesh(new THREE.BoxGeometry(18, 9, 13), toon(0xff5a5f)));
      barn.position.set(-6, 4.7, -5);
      barn.castShadow = true;
      const gb = makeGambrelRoof(18, 6.5, 13, toon(0x8d5b4c));
      gb.position.set(-6, 9.2, -5);
      const doorFrame = addInk(new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 0.4), toon(0xfffdf7)));
      doorFrame.position.set(-6, 2.8, 1.6);
      const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.2, 0.5), toon(0x991b1b));
      x1.position.set(-6, 2.8, 1.66);
      x1.rotation.z = 0.85;
      const x2 = x1.clone();
      x2.rotation.z = -0.85;
      g.add(barn, gb, doorFrame, x1, x2);

      // Silo
      const silo = makeTurret(3.2, 14, 3.2, toon(0xe2e8f0), toon(0x94a3b8));
      silo.position.set(8, 0.2, -7);
      g.add(silo);

      // Windmill with conical cap, axle hub & 4 sails
      const wm = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.5, 15, 8), toon(0xc69c6d)));
      wm.position.set(12, 7.7, 8);
      const wmCap = addInk(new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 8), toon(0x92400e)));
      wmCap.position.set(12, 16.3, 8);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.6, 8), toon(INK_COLOR));
      axle.rotation.x = Math.PI / 2;
      axle.position.set(12, 14.5, 9.0);
      g.add(wm, wmCap, axle);
      anim.windmillSails = new THREE.Group();
      anim.windmillSails.position.set(12, 14.5, 9.9);
      for (let k = 0; k < 4; k++) {
        const bl = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.4, 0.22), toon(0xfffdf7)));
        bl.rotation.z = (k * Math.PI) / 2;
        anim.windmillSails.add(bl);
      }
      g.add(anim.windmillSails);

      // Small glass greenhouse
      const gh = addInk(new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 5.2), toon(0xa7f3d0, { transparent: true, opacity: 0.72 })));
      gh.position.set(-10, 2.0, 9.2);
      const ghRoof = makeGabledRoof(8, 1.8, 5.2, 0.25, toon(0xd1fae5, { transparent: true, opacity: 0.78 }));
      ghRoof.position.set(-10, 3.8, 9.2);
      g.add(gh, ghRoof);

      // Striped crop field
      const field = new THREE.Mesh(new THREE.PlaneGeometry(11, 8.5), toon(0xffffff, { map: Tex.crops }));
      field.rotation.x = -Math.PI / 2;
      field.position.set(2, 0.25, 9.5);
      g.add(field);

      // Pasture fence + cute blocky cow & sheep
      const fenceMat = toon(0xfffdf7);
      for (let fx = -16; fx <= 16; fx += 4) {
        const fp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.6, 0.35), fenceMat);
        fp.position.set(fx, 0.85, 15.8);
        g.add(fp);
      }
      const fRail = new THREE.Mesh(new THREE.BoxGeometry(32.2, 0.24, 0.2), fenceMat);
      fRail.position.set(0, 1.3, 15.8);
      g.add(fRail);

      const cow = makeFarmAnimal('cow');
      cow.position.set(12.5, 0.2, 0.5);
      cow.rotation.y = -0.6;
      const sheep = makeFarmAnimal('sheep');
      sheep.position.set(8.5, 0.2, 2.8);
      sheep.rotation.y = 0.8;
      g.add(cow, sheep);

      addSign(g, 'FARM', '#ffd93d', '#1e293b', 11, 2.6, -6, 8.6, 1.9, 0);
    },

    harbour(g) {
      // Rocky headland + timber pier supported on pilings over OPEN OCEAN
      const rock = addInk(new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.8, 3.2, 10), toon(0x94a3b8)));
      rock.position.set(-14, -0.4, 4);
      g.add(rock);

      const pier = addInk(new THREE.Mesh(new THREE.BoxGeometry(40, 1.0, 11.5), toon(0xc69c6d)));
      pier.position.set(0, -0.1, -8);
      pier.receiveShadow = true;
      g.add(pier);
      // Floating finger dock extending into harbour basin
      const finger = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.65, 14), toon(0xd4a373)));
      finger.position.set(6, -0.35, 4);
      g.add(finger);

      // Timber pilings & bollards
      [-16, -6, 4, 14].forEach((px) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.4, 8), toon(0x78350f));
        pile.position.set(px, -0.9, -2.5);
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.7, 8), toon(INK_COLOR));
        bol.position.set(px, 0.7, -3.1);
        g.add(pile, bol);
      });

      // Lighthouse with gallery balcony, glass lantern room & struts
      const lh = addInk(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.8, 20, 14), toon(0xffffff, { map: Tex.lighthouse })));
      lh.position.set(-14, 11.0, 4);
      const gal = addInk(new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.7, 0.38, 14), toon(INK_COLOR)));
      gal.position.set(-14, 21.1, 4);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 2.6, 12), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.85 }));
      lantern.position.set(-14, 22.6, 4);
      const cap = addInk(new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 12), toon(0xff5a5f)));
      cap.position.set(-14, 25.0, 4);
      g.add(lh, gal, lantern, cap);
      [0, 1, 2, 3].forEach((i) => {
        const a = (i / 4) * Math.PI * 2;
        g.add(makeSupportColumn(-14 + Math.cos(a) * 1.9, 4 + Math.sin(a) * 1.9, 21.2, 23.9, 0.1, INK_COLOR));
      });

      anim.lighthouseBeam = new THREE.Group();
      anim.lighthouseBeam.position.set(-14, 22.6, 4);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(5.5, 34, 12, 1, true),
        beamMat
      );
      cone.rotation.z = -Math.PI / 2;
      cone.position.x = 17;
      anim.lighthouseBeam.add(cone);
      anim.lighthouseBeamMat = beamMat;
      anim.lighthouseBeam.visible = false;
      g.add(anim.lighthouseBeam);

      // 3 sculpted sailboats floating cleanly in open ocean with pointed extruded bows
      const hullShape = new THREE.Shape();
      hullShape.moveTo(-2.7, -1.1);
      hullShape.lineTo(1.4, -1.15);
      hullShape.quadraticCurveTo(2.7, -0.55, 3.25, 0);
      hullShape.quadraticCurveTo(2.7, 0.55, 1.4, 1.15);
      hullShape.lineTo(-2.7, 1.1);
      hullShape.closePath();

      [[0, 5], [12, 7], [22, 3]].forEach(([bx, bz], i) => {
        const sb = new THREE.Group();
        sb.position.set(bx, -0.22, bz);
        const hull = makeExtrude(hullShape, 1.05, 0.08, [0xF46197, 0xF7D154, 0x2EC2B8][i], 0, 0, 0, sb, { softEdge: true });
        hull.rotation.x = Math.PI / 2;
        const cabin = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 1.45), vectorMat(0xFAFBFD)), 34, true);
        cabin.position.set(-0.6, 0.85, 0);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.5, 6), vectorMat(0x8F644C));
        mast.position.set(0.35, 3.1, 0);
        const sailShape = new THREE.Shape();
        sailShape.moveTo(0, 0);
        sailShape.lineTo(2.4, 0.25);
        sailShape.quadraticCurveTo(0.85, 2.8, 0.05, 4.9);
        sailShape.closePath();
        const sail = makeExtrude(sailShape, 0.08, 0, 0xFFFFFF, 1.35, 3.1, 0, sb, { softEdge: true });
        sail.rotation.y = 0.18;
        sb.add(cabin, mast);
        addSoftContactShadow(0.2, -0.42, 0, 3.4, 1.7, sb, 0.42);
        g.add(sb);
        anim.sailboats.push({ g: sb, ph: i * 1.6 });
      });
    },

    beach(g, place) {
      // Every beach prop queries exact beachY(worldZ) so nothing floats or sinks!
      [[-24, -1, 0xff6b6b], [-8, 3, 0x5cc8ff], [10, 2, 0xffd93d], [26, 4, 0x5be49b]].forEach(([ux, uz, col]) => {
        const sy = beachY(place.z + uz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.8, 6), toon(0xfffdf7));
        pole.position.set(ux, sy + 2.1, uz);
        const umb = addInk(new THREE.Mesh(new THREE.ConeGeometry(4.0, 1.8, 8), toon(col)));
        umb.position.set(ux, sy + 4.4, uz);
        const towel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 4.0), toon(col));
        towel.position.set(ux + 1.8, sy + 0.08, uz + 1.0);
        g.add(pole, umb, towel);
      });

      [[-34, -10], [34, -10]].forEach(([px, pz]) => {
        const pm = makePalmTree(1.05);
        pm.position.set(px, beachY(place.z + pz) - 0.18, pz);
        g.add(pm);
      });

      // Lifeguard tower on 4 wooden stilts with deck, ladder & red pitched roof!
      const lx = -16, lz = -7;
      const ly = beachY(place.z + lz);
      [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([sx, sz]) => {
        g.add(makeSupportColumn(lx + sx, lz + sz, ly - 0.4, ly + 3.2, 0.18, 0x92400e));
      });
      const deck = addInk(new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 4.8), toon(0xd97706)));
      deck.position.set(lx, ly + 3.25, lz);
      const cabin = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.4), toon(0xfffdf7)));
      cabin.position.set(lx, ly + 4.8, lz);
      const lgRoof = makeHipRoof(4.6, 1.8, 4.6, toon(0xff5a5f));
      lgRoof.position.set(lx, ly + 6.2, lz);
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.8, 0.18), toon(0x78350f));
      ladder.position.set(lx, ly + 1.5, lz - 2.2);
      ladder.rotation.x = 0.25;
      g.add(deck, cabin, lgRoof, ladder);
    },

    port(g) {
      // Concrete seawall quay meeting deep open ocean (beach stops at x = +68!)
      const quay = addInk(new THREE.Mesh(new THREE.BoxGeometry(46, 2.4, 20), toon(0xcbd5e1)));
      quay.position.set(0, -0.8, -5);
      quay.receiveShadow = true;
      g.add(quay);

      // Stacked corrugated shipping containers
      [[4, 1.8, -7, 0xffd93d], [10, 1.8, -7, 0xff6b6b], [16, 1.8, -7, 0x22d3ee], [10, 4.6, -7, 0x5be49b]].forEach(([cx, cy, cz, col]) => {
        const ct = addInk(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 3.2), toon(col, { map: Tex.corrugated })));
        ct.position.set(cx, cy, cz);
        ct.castShadow = true;
        g.add(ct);
      });

      // Red & yellow gantry crane with legs, boom beam, hoist trolley & hanging container
      [-10, 6].forEach((lx) => {
        const leg = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.4, 16, 1.4), toon(0xff5a5f)));
        leg.position.set(lx, 8.2, 2);
        const foot = addInk(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 3.2), toon(0x5A6B9C)));
        foot.position.set(lx, 0.6, 2);
        g.add(leg, foot);
      });
      const beam = addInk(new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 2.2), toon(0xffd93d)));
      beam.position.set(-2, 16.5, 2);
      g.add(beam);

      anim.gantryTrolley = new THREE.Group();
      anim.gantryTrolley.position.set(-2, 15.2, 2);
      const trolley = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.6), toon(0x2563eb)));
      const cable1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.2, 0.14), toon(INK_COLOR));
      cable1.position.set(-1.6, -3.2, 0);
      const cable2 = cable1.clone();
      cable2.position.x = 1.6;
      const lifted = addInk(new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 2.6), toon(0x5cc8ff, { map: Tex.corrugated })));
      lifted.position.set(0, -6.2, 0);
      anim.gantryTrolley.add(trolley, cable1, cable2, lifted);
      g.add(anim.gantryTrolley);

      // Cargo freighter floating cleanly in deep ocean with bow, bridge, funnel & deck containers
      const ship = new THREE.Group();
      ship.position.set(2, -0.3, 14);
      const hull = addInk(new THREE.Mesh(new THREE.BoxGeometry(26, 4.0, 9), toon(0x5A6B9C)));
      const bow = addInk(new THREE.Mesh(new THREE.ConeGeometry(4.5, 6.2, 4), toon(0x5A6B9C)));
      bow.rotation.z = -Math.PI / 2;
      bow.rotation.x = Math.PI / 4;
      bow.position.set(16, 0, 0);
      bow.scale.set(1, 0.72, 1.42);
      const br = addInk(new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.8, 7), toon(0xffffff)));
      br.position.set(-8.5, 4.4, 0);
      const funnel = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 2.8, 10), toon(0xff5a5f)));
      funnel.position.set(-10.2, 8.0, 0);
      const dc1 = addInk(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.0), toon(0xffd93d, { map: Tex.corrugated })));
      dc1.position.set(1.5, 3.2, -1.8);
      const dc2 = addInk(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.0), toon(0xff6b6b, { map: Tex.corrugated })));
      dc2.position.set(1.5, 3.2, 1.8);
      const dc3 = addInk(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.0), toon(0x5be49b, { map: Tex.corrugated })));
      dc3.position.set(7.4, 3.2, 0);
      ship.add(hull, bow, br, funnel, dc1, dc2, dc3);
      g.add(ship);
    },
  };

  const skipApron = new Set(['beach', 'park', 'bus_stop', 'harbour', 'port']);
  const skipPlinth = new Set(['beach', 'park', 'harbour', 'port', 'bus_stop']);
  const skipAabb = new Set(['beach', 'park', 'bus_stop']);

  for (const p of places) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);

    if (!skipApron.has(p.id)) {
      const dx = p.rx - p.x;
      const dz = p.rz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2 && dist < 35) {
        const ap = new THREE.Mesh(
          new THREE.BoxGeometry(Math.abs(dx) > 2 ? dist : 6.2, 0.16, Math.abs(dz) > 2 ? dist : 6.2),
          toon(0xe2e8f0)
        );
        ap.position.set(dx / 2, 0.11, dz / 2);
        ap.receiveShadow = true;
        g.add(ap);
      }
    }

    if (!skipPlinth.has(p.id)) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.8, 0.67, p.d + 0.8), toon(0xdbe2ea));
      plinth.position.y = -0.115;
      plinth.receiveShadow = true;
      g.add(plinth);
    }

    const fn = BUILDERS[p.id];
    if (fn) fn(g, p);

      // Add lush rooftop details & floating vector icon plaques on hero landmarks
      if (p.id === 'skyscraper') {
        makeSolarArray(2, 1, g, 0, 40.3, 0);
        makeHvacUnit(g, -4, 40.3, 2);
      } else if (p.id === 'hotel') {
        makeRooftopPergola(7.5, 4.5, '#1EB2B8', g, -5, 17.3, -2);
        makeRoofPlanter(8, 1.8, g, 4, 17.3, 2);
      } else if (p.id === 'hospital') {
        makeSolarArray(2, 1, g, -7.5, 11.3, 0);
        makeHvacUnit(g, 7.5, 11.3, -1);
      } else if (p.id === 'shopping_centre') {
        makeRoofPlanter(8, 2.2, g, -7, 8.3, 4);
        makeRoofPlanter(8, 2.2, g, 7, 8.3, 4);
      } else if (p.id === 'park') {
        // Extra playful park details: slatted wood benches, swing set & seesaw!
        [[-8, -10, 0], [16, -9, Math.PI / 2], [28, 11, Math.PI]].forEach(([bx, bz, ry]) => {
          const b = new THREE.Group();
          b.position.set(bx, 0.25, bz);
          b.rotation.y = ry;
          const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 0.9), vectorMat('#E6B27B'));
          seat.position.y = 0.72;
          const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 0.16), vectorMat('#F2C58E'));
          back.position.set(0, 1.15, -0.36);
          [-1.3, 1.3].forEach((lx) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.8), vectorMat(PAL_SHADOW));
            leg.position.set(lx, 0.36, 0);
            b.add(leg);
          });
          b.add(seat, back);
          g.add(b);
        });
        // Playful swing set
        const sw = new THREE.Group();
        sw.position.set(24, 0.25, 9.5);
        const frMat = vectorMat('#F46197');
        [-2.2, 2.2].forEach((sx) => {
          const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 6), frMat);
          l1.position.set(sx, 2.0, -0.65); l1.rotation.x = 0.28;
          const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 6), frMat);
          l2.position.set(sx, 2.0, 0.65); l2.rotation.x = -0.28;
          sw.add(l1, l2);
        });
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.8, 6), frMat);
        topBar.rotation.z = Math.PI / 2; topBar.position.y = 3.9;
        sw.add(topBar);
        [-0.85, 0.85].forEach((sx) => {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.45), vectorMat('#FFD94A'));
          seat.position.set(sx, 1.2, 0);
          const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.7, 0.06), vectorMat(PAL_SHADOW));
          r1.position.set(sx - 0.35, 2.55, 0);
          const r2 = r1.clone(); r2.position.x = sx + 0.35;
          sw.add(seat, r1, r2);
        });
        g.add(sw);
      } else if (p.id === 'beach') {
        // Beach volleyball court
        const vc = new THREE.Mesh(new THREE.BoxGeometry(10, 0.08, 6.2), vectorMat('#FFEBB0'));
        vc.position.set(22, beachY(p.z - 6) + 0.06, -6);
        const net = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 6.4), vectorMat('#FFFFFF', { opacity: 0.72, transparent: true }));
        net.position.set(22, beachY(p.z - 6) + 1.3, -6);
        g.add(vc, net);
        [-3.2, 3.2].forEach((nz) => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 6), vectorMat('#FFFFFF'));
          pole.position.set(22, beachY(p.z - 6) + 1.2, -6 + nz);
          g.add(pole);
        });
      }

    g.traverse((ch) => {
      if (ch.isMesh && !ch.userData.isDecor) {
        ch.userData.buildingId = p.id;
        clickTargets.push(ch);
      }
    });
    if (!skipPlinth.has(p.id)) {
      addSoftContactShadow(0.6, -0.02, 0.6, p.w * 0.56, p.d * 0.56, g, 0.28);
    }
    scene.add(g);

    if (!skipAabb.has(p.id)) {
      aabbs.push({
        minX: p.x - p.w / 2 - 1.2,
        maxX: p.x + p.w / 2 + 1.2,
        minZ: p.z - p.d / 2 - 1.2,
        maxZ: p.z + p.d / 2 + 1.2,
      });
    }
  }

  return { clickTargets, aabbs, anim };
}
