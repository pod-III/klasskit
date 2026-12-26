/**
 * Magic Cups 3D — Clean Flat Canvas2D Texture Generators
 * Zero noisy gradients or film grain — crisp flat-vector patterns honoring
 * KlassKit's 3d-app-aesthetic-approach skill and legacy Magic Cups motifs.
 */
import * as THREE from 'three';

function finalizeTex(canvas, { repeatX = 1, repeatY = 1, flipY = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = flipY;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawStar(ctx, cx, cy, outerR, innerR, pts, color) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (Math.PI * i) / pts - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawPlanet(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, r * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Front half ring highlight
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.52, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function createTextureLibrary() {
  const cache = new Map();

  function getOrCreate(key, factory) {
    if (!cache.has(key)) cache.set(key, factory());
    return cache.get(key);
  }

  // Crafted flat wooden tabletop planks with staggered butt joints, subtle knots & bevel highlights
  function woodPlanks(baseHex = '#DFB37B', altHex = '#D7A870', seamHex = '#9B6F46') {
    return getOrCreate(`wood:${baseHex}`, () => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');
      const planks = 6;
      const ph = c.height / planks;
      const shadeTones = [baseHex, altHex, baseHex, altHex, baseHex, altHex];
      for (let i = 0; i < planks; i++) {
        const y0 = i * ph;
        ctx.fillStyle = shadeTones[i % shadeTones.length];
        ctx.fillRect(0, y0, c.width, ph);

        // Soft upper plank bevel highlight strip for crafted depth
        ctx.fillStyle = 'rgba(255, 248, 228, 0.18)';
        ctx.fillRect(0, y0 + 3, c.width, 5);

        // Clean flat grain ribbons
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 82, 42, 0.085)' : 'rgba(130, 82, 42, 0.06)';
        const gy = y0 + ph * 0.32 + ((i * 19) % 14);
        ctx.fillRect(0, gy, c.width, 5);
        ctx.fillRect(0, gy + 16, c.width, 3);

        // Staggered vertical plank butt-joint
        const jx = ((i * 317 + 180) % (c.width - 120)) + 60;
        ctx.fillStyle = seamHex;
        ctx.globalAlpha = 0.48;
        ctx.fillRect(jx, y0, 3, ph);
        ctx.globalAlpha = 1;

        // Subtle flat oval wood knot on alternating planks
        if (i % 2 === 1) {
          const kx = ((i * 421 + 140) % (c.width - 200)) + 100;
          const ky = y0 + ph * 0.56;
          ctx.fillStyle = 'rgba(130, 82, 42, 0.12)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 22, 8, 0.04, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(130, 82, 42, 0.10)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 10, 4, 0.04, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clean plank seam
        ctx.fillStyle = seamHex;
        ctx.fillRect(0, y0, c.width, 3);
      }
      ctx.fillStyle = seamHex;
      ctx.fillRect(0, c.height - 3, c.width, 3);
      return finalizeTex(c, { repeatX: 2, repeatY: 1 });
    });
  }

  // Star Cup wrap — crisp cream ground with cheerful colorful stars, dots & tiny ringed planets
  function starCupWrap() {
    return getOrCreate('star-cup', () => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FBF4E2';
      ctx.fillRect(0, 0, c.width, c.height);

      const colors = ['#F7CE46', '#F46197', '#54BDF4', '#F48A3E', '#6DC47E'];
      const stars = [
        [95, 110, 32, 0], [230, 175, 26, 2], [370, 96, 36, 3], [520, 162, 28, 1],
        [670, 108, 34, 0], [820, 180, 25, 4], [945, 112, 32, 2],
        [150, 310, 35, 1], [310, 380, 30, 0], [455, 290, 32, 4], [610, 365, 36, 3],
        [755, 295, 28, 1], [895, 370, 34, 0], [60, 410, 26, 3], [985, 295, 24, 1],
        [430, 445, 22, 2], [790, 442, 26, 4], [215, 448, 22, 3]
      ];
      stars.forEach(([x, y, r, ci]) => {
        drawStar(ctx, x, y, r, r * 0.45, 5, colors[ci]);
      });

      const planets = [
        [290, 105, 18, '#62B0DF'], [715, 415, 20, '#62B0DF'],
        [525, 360, 15, '#F46197'], [90, 225, 16, '#62B0DF']
      ];
      planets.forEach(([x, y, r, col]) => drawPlanet(ctx, x, y, r, col));

      const dots = [
        [165, 150, '#F46197'], [440, 195, '#F7CE46'], [600, 120, '#62B0DF'],
        [875, 125, '#F48A3E'], [255, 275, '#F7CE46'], [380, 235, '#F46197'],
        [680, 235, '#F7CE46'], [845, 275, '#62B0DF'], [115, 370, '#F48A3E'],
        [520, 435, '#F46197'], [940, 440, '#6DC47E'], [360, 455, '#62B0DF']
      ];
      dots.forEach(([x, y, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
      });

      return finalizeTex(c);
    });
  }

  // Waffle Cone crisp diamond lattice
  function waffleLattice() {
    return getOrCreate('waffle', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#EBB76C';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle diamond face pockets
      const step = 64;
      ctx.strokeStyle = '#C9833C';
      ctx.lineWidth = 10;
      for (let i = -512; i <= 1024; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 512, 512);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - 512, 512);
        ctx.stroke();
      }
      ctx.strokeStyle = '#F7D294';
      ctx.lineWidth = 4;
      for (let i = -512; i <= 1024; i += step) {
        ctx.beginPath();
        ctx.moveTo(i + 2, 0);
        ctx.lineTo(i + 514, 512);
        ctx.stroke();
      }
      return finalizeTex(c, { repeatX: 2, repeatY: 1 });
    });
  }

  // Teacup flat scroll frieze band matching cup-10.webp
  function teacupWrap() {
    return getOrCreate('teacup', () => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FBF2DC';
      ctx.fillRect(0, 0, c.width, c.height);

      // Upper & lower golden terracotta stripes
      ctx.fillStyle = '#DA9449';
      ctx.fillRect(0, 68, c.width, 32);
      ctx.fillRect(0, 412, c.width, 32);
      ctx.fillStyle = '#B56E2E';
      ctx.fillRect(0, 100, c.width, 6);
      ctx.fillRect(0, 406, c.width, 6);

      // Repeating flat scroll fleur motifs
      ctx.strokeStyle = '#C97B3A';
      ctx.fillStyle = '#C97B3A';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      const count = 8;
      const cell = c.width / count;
      for (let i = 0; i < count; i++) {
        const cx = (i + 0.5) * cell;
        const cy = 256;
        // Center petal diamond
        ctx.beginPath();
        ctx.moveTo(cx, cy - 68);
        ctx.quadraticCurveTo(cx + 24, cy - 18, cx, cy + 16);
        ctx.quadraticCurveTo(cx - 24, cy - 18, cx, cy - 68);
        ctx.fill();

        // Twin side curls
        [-1, 1].forEach((dir) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy + 16);
          ctx.bezierCurveTo(cx + dir * 24, cy + 64, cx + dir * 56, cy + 28, cx + dir * 44, cy - 18);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(cx + dir * 8, cy - 12);
          ctx.quadraticCurveTo(cx + dir * 32, cy - 52, cx + dir * 38, cy - 30);
          ctx.stroke();
        });
      }
      return finalizeTex(c);
    });
  }

  // Barrel hazard badge matching legacy cup-7.webp (crisp geometric biohazard triad)
  function barrelBadge() {
    return getOrCreate('barrel-badge', () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#F2CE6B';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#4B5B8F';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, 244, 244);

      ctx.save();
      ctx.translate(128, 134);
      // Outer rings of the 3 biohazard lobes
      ctx.fillStyle = '#333742';
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 48, 0, Math.PI * 2);
        ctx.fill();
      }
      // Inner cutouts forming crisp crescents
      ctx.fillStyle = '#F2CE6B';
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 53, Math.sin(a) * 53, 35, 0, Math.PI * 2);
        ctx.fill();
      }
      // Connecting center ring
      ctx.strokeStyle = '#333742';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      // Center gap & radial notches
      ctx.fillStyle = '#F2CE6B';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F2CE6B';
      ctx.lineWidth = 9;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
        ctx.stroke();
      }
      ctx.restore();
      return finalizeTex(c);
    });
  }

  // Party hat 4-color vertical stripes (gold/orange, green, pink, sky-blue)
  function partyHatStripes() {
    return getOrCreate('party-stripes', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');
      const cols = ['#F4AA44', '#7AB95C', '#EC6683', '#5AA2D8', '#F4AA44', '#7AB95C', '#EC6683', '#5AA2D8'];
      const w = c.width / cols.length;
      cols.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(i * w, 0, w + 1, c.height);
        if (i % 4 === 0) {
          ctx.fillStyle = '#F9CE7B';
          ctx.fillRect(i * w + w * 0.35, 0, w * 0.25, c.height);
        }
      });
      return finalizeTex(c);
    });
  }

  // Chalkboard texture (plain classroom or cute kids doodle)
  function chalkboardTex(cozy = false) {
    return getOrCreate(`chalk:${cozy ? 'cozy' : 'class'}`, () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3F6F5B';
      ctx.fillRect(0, 0, 512, 256);

      // Subtle clean diagonal sheen band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(130, 0);
      ctx.lineTo(40, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();

      if (cozy) {
        // Cute yellow sun chalk doodle on right
        ctx.strokeStyle = '#F8DA78';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(420, 86, 26, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(420 + Math.cos(a) * 34, 86 + Math.sin(a) * 34);
          ctx.lineTo(420 + Math.cos(a) * 48, 86 + Math.sin(a) * 48);
          ctx.stroke();
        }
        // Smiling eyes
        ctx.fillStyle = '#F8DA78';
        ctx.beginPath();
        ctx.arc(412, 82, 3, 0, Math.PI * 2);
        ctx.arc(428, 82, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(420, 88, 9, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        // Pink chalk heart bottom-left
        ctx.strokeStyle = '#F5A3B7';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(86, 206);
        ctx.bezierCurveTo(60, 182, 60, 158, 86, 174);
        ctx.bezierCurveTo(112, 158, 112, 182, 86, 206);
        ctx.stroke();
      }
      return finalizeTex(c);
    });
  }

  // Classroom poster ("Be Kind / Be Curious / Be You!")
  function posterTex(variant = 'kind') {
    return getOrCreate(`poster:${variant}`, () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 320;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FCF9F0';
      ctx.fillRect(0, 0, 256, 320);

      if (variant === 'kind') {
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px Fredoka, Nunito, sans-serif';
        ctx.fillStyle = '#4E9EC9';
        ctx.fillText('Be Kind', 128, 88);
        ctx.fillStyle = '#E69A42';
        ctx.fillText('Be Curious', 128, 152);
        ctx.fillStyle = '#6FA658';
        ctx.fillText('Be You!', 128, 214);
        ctx.fillStyle = '#EA7B8B';
        ctx.beginPath();
        ctx.moveTo(128, 276);
        ctx.bezierCurveTo(96, 250, 96, 226, 128, 244);
        ctx.bezierCurveTo(160, 226, 160, 250, 128, 276);
        ctx.fill();
      } else if (variant === 'rainbow') {
        const arcs = ['#EC6B7E', '#F5AF4B', '#6FA658', '#56AEE0'];
        arcs.forEach((col, i) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.arc(128, 232, 92 - i * 20, Math.PI, 0);
          ctx.stroke();
        });
      } else {
        // Flower easel painting
        ctx.strokeStyle = '#6DA84F';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(128, 260);
        ctx.lineTo(128, 146);
        ctx.stroke();
        ctx.fillStyle = '#6DA84F';
        ctx.beginPath();
        ctx.ellipse(98, 224, 24, 11, -0.4, 0, Math.PI * 2);
        ctx.ellipse(158, 212, 24, 11, 0.4, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.fillStyle = '#F46197';
          ctx.beginPath();
          ctx.arc(128 + Math.cos(a) * 38, 130 + Math.sin(a) * 38, 22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F7D154';
        ctx.beginPath();
        ctx.arc(128, 130, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      return finalizeTex(c);
    });
  }

  // Royal Castle wall stone courses
  function stoneWallTex() {
    return getOrCreate('stone-wall', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#B9B0A4';
      ctx.fillRect(0, 0, 512, 512);
      const rows = 8;
      const rh = 512 / rows;
      const cols = 4;
      const cw = 512 / cols;
      const tones = ['#C6BDB0', '#BDB3A7', '#CFC7BA', '#B4ABA0'];
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let k = -1; k <= cols; k++) {
          ctx.fillStyle = tones[(r * 3 + k + 8) % tones.length];
          ctx.fillRect(k * cw + offset + 3, r * rh + 3, cw - 6, rh - 6);
        }
      }
      return finalizeTex(c, { repeatX: 3, repeatY: 2 });
    });
  }

  // Castle hanging banner crest
  function bannerTex(variant = 'blue') {
    return getOrCreate(`banner:${variant}`, () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 384;
      const ctx = c.getContext('2d');
      const isBlue = variant === 'blue';
      ctx.fillStyle = isBlue ? '#4D8EC2' : '#CE4C44';
      ctx.fillRect(0, 0, 256, 384);
      ctx.strokeStyle = '#E6B94E';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, 232, 360);

      // Stylized gold shield emblem
      ctx.fillStyle = '#E6B94E';
      if (isBlue) {
        drawStar(ctx, 128, 175, 62, 28, 8, '#E6B94E');
      } else {
        // Fleur-de-lis simplified crisp vector
        ctx.beginPath();
        ctx.moveTo(128, 92);
        ctx.quadraticCurveTo(164, 152, 128, 226);
        ctx.quadraticCurveTo(92, 152, 128, 92);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(86, 176, 34, 18, -0.55, 0, Math.PI * 2);
        ctx.ellipse(170, 176, 34, 18, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(88, 212, 80, 16);
      }
      return finalizeTex(c);
    });
  }

  function wallClockTex() {
    return getOrCreate('clock', () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FCFBF6';
      ctx.beginPath();
      ctx.arc(128, 128, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4B5B8F';
      ctx.lineWidth = 10;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
        ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
        ctx.stroke();
      }
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128, 62);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(182, 118);
      ctx.stroke();
      ctx.fillStyle = '#4B5B8F';
      ctx.beginPath();
      ctx.arc(128, 128, 10, 0, Math.PI * 2);
      ctx.fill();
      return finalizeTex(c);
    });
  }

  function dispose() {
    cache.forEach((tex) => tex.dispose());
    cache.clear();
  }

  return {
    woodPlanks,
    starCupWrap,
    waffleLattice,
    teacupWrap,
    barrelBadge,
    partyHatStripes,
    chalkboardTex,
    posterTex,
    stoneWallTex,
    bannerTex,
    wallClockTex,
    dispose
  };
}
