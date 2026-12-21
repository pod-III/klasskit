/* ==========================================================================
   ROOMFORGE — REALISTIC TOP-DOWN ARCHITECTURAL ASSET RENDERER
   High-craft procedural floor tiles (128×128), ambient shading helpers,
   bespoke Konva v9 top-down vector furniture art for all 86 catalog items,
   and miniature SVG silhouettes for catalog cards.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1. COLOR, SHADING & SHADOW HELPERS
  ------------------------------------------------------------------ */
  function parseHex(hex) {
    if (!hex || typeof hex !== 'string') return [148, 163, 184];
    const clean = hex.trim().replace('#', '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16) || 0,
        parseInt(clean[1] + clean[1], 16) || 0,
        parseInt(clean[2] + clean[2], 16) || 0,
      ];
    }
    if (clean.length >= 6) {
      return [
        parseInt(clean.slice(0, 2), 16) || 0,
        parseInt(clean.slice(2, 4), 16) || 0,
        parseInt(clean.slice(4, 6), 16) || 0,
      ];
    }
    return [148, 163, 184];
  }

  function shadeHex(hex, percent) {
    const [r, g, b] = parseHex(hex);
    const t = percent >= 0 ? 255 : 0;
    const p = Math.min(1, Math.abs(percent));
    const nr = Math.round((t - r) * p + r);
    const ng = Math.round((t - g) * p + g);
    const nb = Math.round((t - b) * p + b);
    return `#${((1 << 24) + (nr << 16) + (ng << 8) + nb).toString(16).slice(1)}`;
  }

  function rgba(hex, alpha) {
    const [r, g, b] = parseHex(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function makeShadowOpts(blur = 8, ox = 3, oy = 4, alpha = 0.22) {
    return {
      shadowColor: `rgba(15,23,42,${alpha})`,
      shadowBlur: blur,
      shadowOffsetX: ox,
      shadowOffsetY: oy,
    };
  }

  /* ------------------------------------------------------------------
     2. PROCEDURAL 128×128 ARCHITECTURAL FLOOR TEXTURES
  ------------------------------------------------------------------ */
  function paintWoodPlanks(ctx, palette, seamColor, grainColor, plankH = 16) {
    const S = 128;
    const rows = S / plankH;
    const shifts = [0, 44, 22, 68, 12, 54, 30, 82];
    for (let r = 0; r < rows; r++) {
      const y = r * plankH;
      const base = palette[r % palette.length];
      ctx.fillStyle = base;
      ctx.fillRect(0, y, S, plankH);

      // Subtle bevel highlight & shadow per plank
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, y + 1, S, 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y + plankH - 1.5, S, 1.5);

      // Wood grain streaks
      ctx.strokeStyle = grainColor;
      ctx.lineWidth = 0.8;
      for (let g = 0; g < 3; g++) {
        const gy = y + 3.5 + g * 4.2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.3, gy + ((r + g) % 2 ? 1.4 : -1.2), S * 0.7, gy + ((r + g) % 2 ? -1 : 1.3), S, gy);
        ctx.stroke();
      }

      // Staggered cross seams
      ctx.strokeStyle = seamColor;
      ctx.lineWidth = 1;
      const sx1 = shifts[r % shifts.length];
      const sx2 = (sx1 + 64) % S;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5); ctx.lineTo(S, y + 0.5);
      ctx.moveTo(sx1, y); ctx.lineTo(sx1, y + plankH);
      ctx.moveTo(sx2, y); ctx.lineTo(sx2, y + plankH);
      ctx.stroke();

      // Occasional subtle wood knot
      if (r % 3 === 1) {
        const kx = (sx1 + 26) % S;
        ctx.fillStyle = 'rgba(92,58,33,0.14)';
        ctx.beginPath();
        ctx.ellipse(kx, y + plankH * 0.5, 4, 1.8, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const FLOOR_PAINTERS = {
    oak(ctx) {
      paintWoodPlanks(ctx, ['#e7d2b0', '#e0c79e', '#ebd9bc', '#ddc298'], 'rgba(130,98,60,0.34)', 'rgba(160,120,70,0.16)', 16);
    },
    walnut(ctx) {
      paintWoodPlanks(ctx, ['#9e7450', '#8d6443', '#a87d58', '#865e3e'], 'rgba(48,30,18,0.45)', 'rgba(58,36,20,0.22)', 16);
    },
    herringbone(ctx) {
      const S = 128;
      ctx.fillStyle = '#dec398';
      ctx.fillRect(0, 0, S, S);
      const tones = ['#e4cb9f', '#d5b586', '#dfc394', '#cfa976'];
      const bw = 32;
      const bh = 16;
      for (let gy = -32; gy < S + 32; gy += bh) {
        for (let gx = -32; gx < S + 32; gx += bw) {
          const idx = ((gx / bw) + (gy / bh) * 3) & 3;
          ctx.save();
          ctx.translate(gx + ((Math.floor(gy / bh) % 2) * 16), gy);
          ctx.rotate(((Math.floor(gx / bw) + Math.floor(gy / bh)) % 2 === 0) ? Math.PI / 4 : -Math.PI / 4);
          ctx.fillStyle = tones[Math.abs(idx)];
          ctx.fillRect(0, 0, 22, 11);
          ctx.strokeStyle = 'rgba(120,86,48,0.32)';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(0, 0, 22, 11);
          ctx.restore();
        }
      }
    },
    tile(ctx) {
      const S = 128;
      ctx.fillStyle = '#dde4ec'; // recessed grout base
      ctx.fillRect(0, 0, S, S);
      const tileSize = 32;
      for (let y = 0; y < S; y += tileSize) {
        for (let x = 0; x < S; x += tileSize) {
          const alt = ((x / tileSize) + (y / tileSize)) % 2 === 0;
          ctx.fillStyle = alt ? '#f8fafc' : '#f3f6f9';
          ctx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
          // Delicate ceramic glaze sheen
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(x + 2, y + 2, tileSize - 4, 2);
          // Subtle marble vein
          ctx.strokeStyle = 'rgba(148,163,184,0.16)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(x + 4, y + tileSize - 6);
          ctx.quadraticCurveTo(x + 16, y + (alt ? 10 : 22), x + tileSize - 4, y + 7);
          ctx.stroke();
        }
      }
    },
    checker(ctx) {
      const S = 128;
      ctx.fillStyle = '#94a3b8'; // grout
      ctx.fillRect(0, 0, S, S);
      const t = 32;
      for (let y = 0; y < S; y += t) {
        for (let x = 0; x < S; x += t) {
          const dark = ((x / t) + (y / t)) % 2 === 1;
          ctx.fillStyle = dark ? '#334155' : '#f5f2ea';
          ctx.fillRect(x + 1, y + 1, t - 2, t - 2);
          ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.5)';
          ctx.fillRect(x + 2, y + 2, t - 4, 2);
        }
      }
    },
    concrete(ctx) {
      const S = 128;
      ctx.fillStyle = '#cbd2d9';
      ctx.fillRect(0, 0, S, S);
      // Soft troweled cloud patches
      const patches = [[24, 30, 32], [86, 48, 38], [46, 98, 36], [108, 108, 28]];
      patches.forEach(([px, py, rad], i) => {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(71,85,105,0.06)';
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      });
      // Aggregate mineral speckles
      for (let i = 0; i < 120; i++) {
        const sx = (i * 37 + 11) % S;
        const sy = (i * 73 + 19) % S;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(51,65,85,0.12)';
        ctx.fillRect(sx, sy, (i % 2) + 1, (i % 2) + 1);
      }
      // Subtle expansion joint line
      ctx.strokeStyle = 'rgba(71,85,105,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, S - 1, S - 1);
    },
    carpet(ctx) {
      const S = 128;
      ctx.fillStyle = '#dfd8cc';
      ctx.fillRect(0, 0, S, S);
      // Woven loop pile grid
      for (let y = 0; y < S; y += 4) {
        for (let x = 0; x < S; x += 4) {
          const shift = ((x + y) / 4) % 2 === 0;
          ctx.fillStyle = shift ? 'rgba(110,98,82,0.09)' : 'rgba(255,252,245,0.22)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    vinyl(ctx) {
      const S = 128;
      ctx.fillStyle = '#d7ebe4';
      ctx.fillRect(0, 0, S, S);
      // Subtle terrazzo chips
      const chipColors = ['#b4d0c6', '#eef7f4', '#9ab8ae', '#e6dfd3'];
      for (let i = 0; i < 85; i++) {
        ctx.fillStyle = chipColors[i % chipColors.length];
        ctx.fillRect((i * 29 + 7) % S, (i * 53 + 3) % S, 2 + (i % 3), 2);
      }
      ctx.strokeStyle = 'rgba(100,140,126,0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, 63, 63); ctx.strokeRect(64.5, 0.5, 63, 63);
      ctx.strokeRect(0.5, 64.5, 63, 63); ctx.strokeRect(64.5, 64.5, 63, 63);
    },
    tatami(ctx) {
      const S = 128;
      ctx.fillStyle = '#dcd59e';
      ctx.fillRect(0, 0, S, S);
      // Fine woven igusa rush lines
      ctx.strokeStyle = 'rgba(130,122,68,0.18)';
      ctx.lineWidth = 1;
      for (let y = 0; y < S; y += 3) {
        ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(S, y + 0.5); ctx.stroke();
      }
      // Dark woven cloth borders (heri)
      ctx.strokeStyle = '#4f5436';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, S - 4, 60);
      ctx.strokeRect(2, 66, S - 4, 60);
    },
    blueprint(ctx) {
      const S = 128;
      ctx.fillStyle = '#0f2d56';
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(147,197,253,0.12)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i <= S; i += 16) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(147,197,253,0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0.5, 0.5, 63, 63); ctx.strokeRect(64.5, 0.5, 63, 63);
      ctx.strokeRect(0.5, 64.5, 63, 63); ctx.strokeRect(64.5, 64.5, 63, 63);
    },
    turf(ctx) {
      const S = 128;
      ctx.fillStyle = '#89ba7c';
      ctx.fillRect(0, 0, 64, S);
      ctx.fillStyle = '#97c78a';
      ctx.fillRect(64, 0, 64, S);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.11)' : 'rgba(34,72,28,0.12)';
        ctx.fillRect((i * 41) % S, (i * 67) % S, 1.5, 2.5);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, S); ctx.stroke();
    },
  };

  /* ------------------------------------------------------------------
     3. SHARED MICRO-PROP HELPERS
  ------------------------------------------------------------------ */
  function addWoodGrainLines(add, hw, hh, w, h, color = 'rgba(55,34,16,0.12)', horizontal = true) {
    if (horizontal) {
      for (let i = 1; i <= 3; i++) {
        const y = -hh + (h / 4) * i;
        add(new Konva.Line({ points: [-hw + 4, y, hw - 4, y + (i % 2 ? 1.5 : -1)], stroke: color, strokeWidth: 0.9 }));
      }
    } else {
      for (let i = 1; i <= 3; i++) {
        const x = -hw + (w / 4) * i;
        add(new Konva.Line({ points: [x, -hh + 4, x + (i % 2 ? 1 : -1.5), hh - 4], stroke: color, strokeWidth: 0.9 }));
      }
    }
  }

  function addThrowPillow(add, x, y, size, rot, color, stroke) {
    const hs = size / 2;
    add(new Konva.Rect({
      x: x - hs, y: y - hs, width: size, height: size * 0.82,
      rotation: rot, offsetX: 0, offsetY: 0,
      fill: color, stroke, strokeWidth: 1.1, cornerRadius: 4,
      shadowColor: 'rgba(0,0,0,0.2)', shadowBlur: 3, shadowOffsetX: 1, shadowOffsetY: 2,
    }));
    add(new Konva.Line({
      points: [x - hs * 0.55, y - hs * 0.1, x + hs * 0.55, y - hs * 0.1],
      rotation: rot, stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1,
    }));
  }

  function addCoffeeMug(add, x, y, color = '#f8fafc', stroke = '#334155') {
    add(new Konva.Circle({ x: x + 4.5, y: y, radius: 2.2, stroke: color, strokeWidth: 1.3 }));
    add(new Konva.Circle({ x, y, radius: 4.2, fill: color, stroke, strokeWidth: 1 }));
    add(new Konva.Circle({ x, y, radius: 2.7, fill: '#5c3d2e' }));
  }

  /* ------------------------------------------------------------------
     4. BESPOKE TOP-DOWN FURNITURE DRAWERS (COVERS ALL 86 ITEMS)
  ------------------------------------------------------------------ */
  const ITEM_DRAWERS = {
    /* --- SEATING --- */
    sofa(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.2);
      const deep = shadeHex(fill, -0.32);
      const lite = shadeHex(fill, 0.18);
      const armW = Math.max(10, Math.min(15, w * 0.11));
      const backH = Math.max(13, Math.min(20, h * 0.34));

      // Base frame + soft ambient shadow
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: dark, stroke, strokeWidth: 1.8, cornerRadius: 8, ...(ctx.shadow || {}) }));
      // Seat deck recessed
      const seats = Math.max(2, Math.round(w / 46));
      const innerW = w - armW * 2;
      const cw = innerW / seats;
      for (let i = 0; i < seats; i++) {
        const cx = -hw + armW + i * cw;
        add(new Konva.Rect({ x: cx + 1, y: -hh + backH - 1, width: cw - 2, height: h - backH - 2, fill, stroke, strokeWidth: 1.1, cornerRadius: 5 }));
        // Seat cushion highlight & front welt piping
        add(new Konva.Line({ points: [cx + 5, -hh + backH + 5, cx + cw - 5, -hh + backH + 5], stroke: lite, strokeWidth: 1.5, opacity: 0.45 }));
        add(new Konva.Line({ points: [cx + 4, hh - 6, cx + cw - 4, hh - 6], stroke: deep, strokeWidth: 1, opacity: 0.45 }));
      }
      // Plush curved backrest cushions
      for (let i = 0; i < seats; i++) {
        const cx = -hw + armW + i * cw;
        add(new Konva.Rect({ x: cx + 1, y: -hh + 2, width: cw - 2, height: backH, fill: shadeHex(fill, -0.1), stroke, strokeWidth: 1.1, cornerRadius: 6 }));
        // Subtle tuft dimple
        add(new Konva.Circle({ x: cx + cw * 0.5, y: -hh + backH * 0.52, radius: 1.6, fill: deep, opacity: 0.5 }));
      }
      // Rolled armrests
      add(new Konva.Rect({ x: -hw + 1, y: -hh + 2, width: armW, height: h - 4, fill: lite, stroke, strokeWidth: 1.3, cornerRadius: 6 }));
      add(new Konva.Rect({ x: hw - armW - 1, y: -hh + 2, width: armW, height: h - 4, fill: lite, stroke, strokeWidth: 1.3, cornerRadius: 6 }));
      // Angled throw pillows
      addThrowPillow(add, -hw + armW + 10, -hh + backH + 5, 13, -24, '#f8fafc', stroke);
      addThrowPillow(add, hw - armW - 10, -hh + backH + 5, 13, 24, '#f2cc8f', stroke);
    },

    sectional(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.2);
      const lite = shadeHex(fill, 0.16);
      const topH = h * 0.48;
      const sideW = w * 0.36;
      const back = 15;
      // L-body silhouette with shadow
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: topH, fill: dark, stroke, strokeWidth: 1.8, cornerRadius: 8, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw, y: -hh, width: sideW, height: h, fill: dark, stroke, strokeWidth: 1.8, cornerRadius: 8, ...(ctx.shadow || {}) }));
      // Fill inner corner seam
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: sideW - 3, height: topH - 2, fill }));
      // Back cushions along top & left
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: w - 4, height: back, fill: shadeHex(fill, -0.1), stroke, strokeWidth: 1.1, cornerRadius: 6 }));
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: back, height: h - 4, fill: shadeHex(fill, -0.1), stroke, strokeWidth: 1.1, cornerRadius: 6 }));
      // Chaise lounge seat cushion
      add(new Konva.Rect({ x: -hw + back + 1, y: -hh + back + 1, width: sideW - back - 5, height: h - back - 7, fill, stroke, strokeWidth: 1.1, cornerRadius: 5 }));
      // Main seat cushions
      const remW = w - sideW - 10;
      const cw = remW / 2;
      for (let i = 0; i < 2; i++) {
        add(new Konva.Rect({ x: -hw + sideW + i * cw, y: -hh + back + 1, width: cw - 2, height: topH - back - 5, fill, stroke, strokeWidth: 1.1, cornerRadius: 5 }));
      }
      // Arm caps
      add(new Konva.Rect({ x: hw - 12, y: -hh + 3, width: 10, height: topH - 6, fill: lite, stroke, strokeWidth: 1.2, cornerRadius: 5 }));
      add(new Konva.Rect({ x: -hw + 3, y: hh - 11, width: sideW - 6, height: 9, fill: lite, stroke, strokeWidth: 1.2, cornerRadius: 4 }));
      // Throw pillows
      addThrowPillow(add, -hw + back + 9, -hh + back + 9, 13, -35, '#f2cc8f', stroke);
      addThrowPillow(add, hw - 22, -hh + back + 7, 12, 22, '#f8fafc', stroke);
      addThrowPillow(add, -hw + back + 8, hh - 26, 12, -18, '#e07a5f', stroke);
    },

    armchair(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.2);
      const lite = shadeHex(fill, 0.16);
      const armW = Math.max(8, w * 0.18);
      const backH = Math.max(11, h * 0.28);
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: dark, stroke, strokeWidth: 1.8, cornerRadius: 9, ...(ctx.shadow || {}) }));
      // Seat cushion
      add(new Konva.Rect({ x: -hw + armW - 1, y: -hh + backH - 1, width: w - armW * 2 + 2, height: h - backH - 3, fill, stroke, strokeWidth: 1.1, cornerRadius: 5 }));
      add(new Konva.Line({ points: [-hw + armW + 4, -hh + backH + 5, hw - armW - 4, -hh + backH + 5], stroke: lite, strokeWidth: 1.4, opacity: 0.45 }));
      // Backrest & arms
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: w - 4, height: backH, fill: shadeHex(fill, -0.08), stroke, strokeWidth: 1.1, cornerRadius: 6 }));
      add(new Konva.Rect({ x: -hw + 1, y: -hh + 4, width: armW, height: h - 7, fill: lite, stroke, strokeWidth: 1.2, cornerRadius: 6 }));
      add(new Konva.Rect({ x: hw - armW - 1, y: -hh + 4, width: armW, height: h - 7, fill: lite, stroke, strokeWidth: 1.2, cornerRadius: 6 }));
      addThrowPillow(add, 0, -hh + backH + 6, 12, 16, '#f8fafc', stroke);
    },

    rocking(add, w, h, hw, hh, fill, stroke, ctx) {
      // Curved wood rocker runners peeking front & back
      add(new Konva.Rect({ x: -hw + 5, y: -hh, width: 5, height: h, fill: '#8b5e3c', stroke, strokeWidth: 1.1, cornerRadius: 2 }));
      add(new Konva.Rect({ x: hw - 10, y: -hh, width: 5, height: h, fill: '#8b5e3c', stroke, strokeWidth: 1.1, cornerRadius: 2 }));
      ITEM_DRAWERS.armchair(add, w - 4, h - 10, hw - 2, hh - 5, fill, stroke, ctx);
    },

    beanbag(add, w, h, hw, hh, fill, stroke, ctx) {
      const lite = shadeHex(fill, 0.2);
      const dark = shadeHex(fill, -0.18);
      add(new Konva.Ellipse({ x: 0, y: 0, radiusX: hw * 0.96, radiusY: hh * 0.94, fill, stroke, strokeWidth: 1.8, ...(ctx.shadow || {}) }));
      // Soft radial fabric pleats
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.3;
        add(new Konva.Line({
          points: [Math.cos(a) * hw * 0.22, Math.sin(a) * hh * 0.22, Math.cos(a) * hw * 0.86, Math.sin(a) * hh * 0.84],
          stroke: dark, strokeWidth: 1.1, opacity: 0.45,
        }));
      }
      add(new Konva.Ellipse({ x: -hw * 0.14, y: -hh * 0.16, radiusX: hw * 0.42, radiusY: hh * 0.38, fill: lite, opacity: 0.45 }));
      add(new Konva.Circle({ x: 0, y: hh * 0.08, radius: 4, fill: dark, opacity: 0.35 }));
    },

    chair(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.18);
      // Tapered wood frame / seat pad
      add(new Konva.Rect({ x: -hw * 0.82, y: -hh * 0.62, width: w * 0.82, height: h * 0.78, fill, stroke, strokeWidth: 1.5, cornerRadius: 5, ...(ctx.shadow || {}) }));
      // Cushion inset highlight
      add(new Konva.Rect({ x: -hw * 0.66, y: -hh * 0.44, width: w * 0.66, height: h * 0.5, fill: shadeHex(fill, 0.14), opacity: 0.55, cornerRadius: 4 }));
      // Curved backrest rail
      add(new Konva.Rect({ x: -hw * 0.88, y: -hh * 0.86, width: w * 0.88, height: Math.max(6, h * 0.25), fill: dark, stroke, strokeWidth: 1.4, cornerRadius: 5 }));
    },

    swivel(add, w, h, hw, hh, fill, stroke, ctx) {
      // 5-star caster base peeking underneath
      const r = Math.min(hw, hh) * 0.94;
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const ex = Math.cos(a) * r;
        const ey = Math.sin(a) * r;
        add(new Konva.Line({ points: [0, 0, ex, ey], stroke: '#334155', strokeWidth: 3, lineCap: 'round' }));
        add(new Konva.Circle({ x: ex, y: ey, radius: 2.8, fill: '#0f172a' }));
      }
      // Sculpted armrests
      add(new Konva.Rect({ x: -hw * 0.86, y: -hh * 0.34, width: 5.5, height: h * 0.5, fill: '#1e293b', stroke, strokeWidth: 1, cornerRadius: 3 }));
      add(new Konva.Rect({ x: hw * 0.86 - 5.5, y: -hh * 0.34, width: 5.5, height: h * 0.5, fill: '#1e293b', stroke, strokeWidth: 1, cornerRadius: 3 }));
      // Rounded ergonomic seat pan
      add(new Konva.Rect({ x: -hw * 0.68, y: -hh * 0.45, width: w * 0.68, height: h * 0.68, fill, stroke, strokeWidth: 1.6, cornerRadius: 8, ...(ctx.shadow || {}) }));
      // Curved mesh backrest
      add(new Konva.Rect({ x: -hw * 0.72, y: -hh * 0.76, width: w * 0.72, height: h * 0.28, fill: shadeHex(fill, -0.25), stroke, strokeWidth: 1.4, cornerRadius: 7 }));
    },

    stool(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh) * 0.82;
      // Chrome footrest ring peeking subtly
      add(new Konva.Circle({ x: 0, y: 0, radius: r + 2.2, stroke: '#94a3b8', strokeWidth: 1.4 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill, stroke, strokeWidth: 1.6, ...(ctx.shadow || {}) }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.76, stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1.1, dash: [3, 2] }));
      add(new Konva.Circle({ x: -r * 0.25, y: -r * 0.25, radius: r * 0.28, fill: 'rgba(255,255,255,0.18)' }));
    },

    bench(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: shadeHex(fill, -0.18), stroke, strokeWidth: 1.6, cornerRadius: 3, ...(ctx.shadow || {}) }));
      const slats = 3;
      const sh = (h - 6) / slats;
      for (let i = 0; i < slats; i++) {
        add(new Konva.Rect({ x: -hw + 2, y: -hh + 2 + i * (sh + 1), width: w - 4, height: sh - 1, fill: i % 2 ? shadeHex(fill, 0.08) : fill, stroke: shadeHex(fill, -0.35), strokeWidth: 0.7, cornerRadius: 1 }));
      }
      // Iron side brackets
      add(new Konva.Rect({ x: -hw + 8, y: -hh - 1, width: 4, height: h + 2, fill: '#334155', opacity: 0.65 }));
      add(new Konva.Rect({ x: hw - 12, y: -hh - 1, width: 4, height: h + 2, fill: '#334155', opacity: 0.65 }));
    },

    booth(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.25);
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 6, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: w - 4, height: h * 0.34, fill: dark, stroke, strokeWidth: 1.2, cornerRadius: 4 }));
      // Vertical channel tufting ribs
      for (let x = -hw + 12; x < hw - 8; x += 12) {
        add(new Konva.Line({ points: [x, -hh + 3, x, hh - 3], stroke: shadeHex(fill, -0.38), strokeWidth: 1.1, opacity: 0.55 }));
      }
    },

    /* --- BEDS & SLEEP --- */
    bed(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.22);
      const lite = shadeHex(fill, 0.22);
      // Frame & mattress
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke, strokeWidth: 1.8, cornerRadius: 6, ...(ctx.shadow || {}) }));
      // Upholstered tufted headboard
      add(new Konva.Rect({ x: -hw - 2, y: -hh, width: w + 4, height: 13, fill: '#3f3832', stroke, strokeWidth: 1.6, cornerRadius: 4 }));
      for (let x = -hw + 14; x < hw - 10; x += 16) {
        add(new Konva.Circle({ x, y: -hh + 6.5, radius: 1.5, fill: '#94a3b8', opacity: 0.5 }));
      }
      // Plump pillows with center crease
      const pCount = w >= 110 ? 2 : w >= 85 ? 2 : 1;
      const pw = (w - 22 - (pCount - 1) * 8) / pCount;
      const ph = Math.min(26, h * 0.19);
      for (let i = 0; i < pCount; i++) {
        const px = -hw + 11 + i * (pw + 8);
        add(new Konva.Rect({
          x: px, y: -hh + 17, width: pw, height: ph, fill: '#ffffff', stroke, strokeWidth: 1.2, cornerRadius: 6,
          shadowColor: 'rgba(15,23,42,0.16)', shadowBlur: 3, shadowOffsetY: 2,
        }));
        add(new Konva.Line({ points: [px + 6, -hh + 17 + ph * 0.5, px + pw - 6, -hh + 17 + ph * 0.5], stroke: '#cbd5e1', strokeWidth: 1 }));
        if (pCount === 2) {
          add(new Konva.Rect({ x: px + pw * 0.15, y: -hh + 17 + ph * 0.56, width: pw * 0.7, height: ph * 0.52, fill: lite, stroke, strokeWidth: 0.9, cornerRadius: 4 }));
        }
      }
      // Layered duvet with folded top sheet turnover
      const duvetY = -hh + h * 0.35;
      const duvetH = h * 0.63;
      add(new Konva.Rect({ x: -hw + 3, y: duvetY, width: w - 6, height: duvetH, fill, stroke, strokeWidth: 1.4, cornerRadius: 6 }));
      // Folded crisp white sheet edge + diagonal drape fold
      add(new Konva.Rect({ x: -hw + 3, y: duvetY, width: w - 6, height: 11, fill: '#f1f5f9', stroke, strokeWidth: 1, cornerRadius: 4 }));
      add(new Konva.Line({ points: [-hw + 8, duvetY + 18, hw - 8, duvetY + 15], stroke: dark, strokeWidth: 1.2, opacity: 0.35 }));
      add(new Konva.Line({ points: [-hw + 10, duvetY + 34, hw - 10, duvetY + 38], stroke: lite, strokeWidth: 1.2, opacity: 0.35 }));
      // Knit throw blanket runner across foot of bed
      add(new Konva.Rect({ x: -hw + 3, y: hh - h * 0.2, width: w - 6, height: h * 0.15, fill: dark, stroke, strokeWidth: 1, cornerRadius: 3 }));
    },

    bunk(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke: '#334155', strokeWidth: 2.2, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Safety guard rails
      add(new Konva.Line({ points: [-hw, -hh, -hw, hh], stroke: '#475569', strokeWidth: 4 }));
      add(new Konva.Line({ points: [hw, -hh, hw, hh - 28], stroke: '#475569', strokeWidth: 4 }));
      // Side steel ladder
      for (let i = 0; i < 4; i++) {
        const ly = hh - 28 + i * 7;
        add(new Konva.Line({ points: [hw - 4, ly, hw + 5, ly], stroke: '#1e293b', strokeWidth: 1.8 }));
      }
      // Corner posts
      [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].forEach(([cx, cy]) => {
        add(new Konva.Circle({ x: cx, y: cy, radius: 4, fill: '#1e293b', stroke: '#fff', strokeWidth: 1 }));
      });
      // Pillow & quilt
      add(new Konva.Rect({ x: -hw + 9, y: -hh + 10, width: w - 18, height: 22, fill: '#fff', stroke, strokeWidth: 1.1, cornerRadius: 5 }));
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 38, width: w - 8, height: h - 44, fill, stroke, strokeWidth: 1.3, cornerRadius: 4 }));
      add(new Konva.Line({ points: [-hw + 4, -hh + 48, hw - 4, -hh + 48], stroke: '#fff', strokeWidth: 3, opacity: 0.65 }));
    },

    crib(add, w, h, hw, hh, fill, stroke, ctx) {
      // Warm wood slat frame
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke: '#b08968', strokeWidth: 3.5, cornerRadius: 5, ...(ctx.shadow || {}) }));
      // Dowel slat ticks along sides
      for (let y = -hh + 8; y < hh - 6; y += 8) {
        add(new Konva.Circle({ x: -hw, y, radius: 1.8, fill: '#8d6e63' }));
        add(new Konva.Circle({ x: hw, y, radius: 1.8, fill: '#8d6e63' }));
      }
      // Baby pillow & pastel blanket
      add(new Konva.Rect({ x: -hw + 8, y: -hh + 8, width: w - 16, height: 15, fill: '#fff', stroke: '#cbd5e1', strokeWidth: 1, cornerRadius: 6 }));
      add(new Konva.Rect({ x: -hw + 5, y: -hh + 28, width: w - 10, height: h - 34, fill: '#dbeafe', stroke: '#93c5fd', strokeWidth: 1.1, cornerRadius: 4 }));
    },

    exambed(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#e2e8f0', stroke, strokeWidth: 1.8, cornerRadius: 5, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: h * 0.25, fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 1, cornerRadius: 4 }));
      // Sanitary paper roll strip
      add(new Konva.Rect({ x: -hw + 7, y: -hh + h * 0.28, width: w - 14, height: h * 0.65, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1, dash: [4, 2] }));
      add(new Konva.Rect({ x: -hw + 5, y: -hh + 2, width: w - 10, height: 8, fill: '#ffffff', stroke: '#94a3b8', strokeWidth: 1, cornerRadius: 3 }));
    },

    /* --- TABLES & DESKS --- */
    table(add, w, h, hw, hh, fill, stroke, ctx) {
      const lite = shadeHex(fill, 0.14);
      const dark = shadeHex(fill, -0.2);
      // Tabletop bevel + shadow
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 5, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 3, y: -hh + 3, width: w - 6, height: h - 6, stroke: lite, strokeWidth: 1.2, opacity: 0.45, cornerRadius: 3 }));
      addWoodGrainLines(add, hw, hh, w, h, rgba(dark, 0.25), w >= h);

      // Subtle contextual tabletop prop
      if (ctx.type === 'dining_table' || ctx.type === 'conference_table') {
        add(new Konva.Rect({ x: -hw + 14, y: -hh * 0.28, width: w - 28, height: h * 0.28, fill: 'rgba(255,255,255,0.28)', stroke: 'rgba(0,0,0,0.1)', strokeWidth: 0.8, cornerRadius: 2 }));
        add(new Konva.Circle({ x: 0, y: 0, radius: 6, fill: '#5f8f72', stroke: '#fff', strokeWidth: 1.2 }));
        add(new Konva.Circle({ x: 0, y: 0, radius: 2.5, fill: '#f2cc8f' }));
      } else if (ctx.type === 'coffee_table') {
        add(new Konva.Rect({ x: -hw * 0.55, y: -hh * 0.4, width: 16, height: 11, rotation: -8, fill: '#f8fafc', stroke: '#64748b', strokeWidth: 0.8 }));
        addCoffeeMug(add, hw * 0.4, hh * 0.1, '#ffffff', stroke);
      }
    },

    roundtable(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh);
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill, stroke, strokeWidth: 1.8, ...(ctx.shadow || {}) }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.86, stroke: shadeHex(fill, 0.2), strokeWidth: 1.3, opacity: 0.5 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.18, fill: '#f8fafc', stroke: '#94a3b8', strokeWidth: 1 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.09, fill: '#5f8f72' }));
    },

    desk(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      addWoodGrainLines(add, hw, hh, w, h, 'rgba(55,34,16,0.14)', true);
      // Desk mat
      add(new Konva.Rect({ x: -24, y: -hh + 10, width: 48, height: Math.max(18, h - 16), fill: 'rgba(30,41,59,0.22)', cornerRadius: 3 }));
      // Widescreen monitor + stand base
      add(new Konva.Rect({ x: -8, y: -hh + 4, width: 16, height: 6, fill: '#475569', stroke: '#1e293b', strokeWidth: 0.8, cornerRadius: 1 }));
      add(new Konva.Rect({ x: -19, y: -hh + 6, width: 38, height: 5.5, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1, cornerRadius: 2 }));
      // Mechanical keyboard + wireless mouse
      add(new Konva.Rect({ x: -15, y: -hh + 16, width: 26, height: 9, fill: '#f1f5f9', stroke: '#334155', strokeWidth: 0.9, cornerRadius: 2 }));
      for (let kx = -12; kx < 9; kx += 4) add(new Konva.Line({ points: [kx, -hh + 18, kx, -hh + 23], stroke: '#94a3b8', strokeWidth: 1.1 }));
      add(new Konva.Ellipse({ x: 17, y: -hh + 20.5, radiusX: 3.2, radiusY: 4.5, fill: '#e2e8f0', stroke: '#334155', strokeWidth: 0.9 }));
      // Coffee mug corner
      if (w >= 65) addCoffeeMug(add, hw - 12, -hh + 14, '#fef3c7', stroke);
    },

    gamingdesk(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#1e293b', stroke: '#0f172a', strokeWidth: 2, cornerRadius: 5, ...(ctx.shadow || {}) }));
      // Subtle RGB back-edge glow strip
      add(new Konva.Line({ points: [-hw + 6, -hh + 2, hw - 6, -hh + 2], stroke: '#38bdf8', strokeWidth: 2.5, opacity: 0.85 }));
      // Extended dark desk mat
      add(new Konva.Rect({ x: -hw + 10, y: -hh + 10, width: w - 20, height: h - 16, fill: '#0f172a', stroke: '#334155', strokeWidth: 0.9, cornerRadius: 3 }));
      // Dual angled monitors
      add(new Konva.Rect({ x: -32, y: -hh + 8, width: 28, height: 5, rotation: 8, fill: '#020617', stroke: '#38bdf8', strokeWidth: 1.1, cornerRadius: 1 }));
      add(new Konva.Rect({ x: 5, y: -hh + 12, width: 28, height: 5, rotation: -8, fill: '#020617', stroke: '#a855f7', strokeWidth: 1.1, cornerRadius: 1 }));
      // Compact RGB keyboard + mouse
      add(new Konva.Rect({ x: -16, y: -hh + 21, width: 26, height: 8, fill: '#334155', stroke: '#22d3ee', strokeWidth: 0.8, cornerRadius: 2 }));
      add(new Konva.Ellipse({ x: 18, y: -hh + 25, radiusX: 3.5, radiusY: 5, fill: '#334155', stroke: '#a855f7', strokeWidth: 0.9 }));
    },

    ldesk(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h * 0.42, fill, stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw, y: -hh, width: w * 0.42, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 2, y: -hh + 2, width: w * 0.42 - 3, height: h * 0.42 - 2, fill }));
      // Angled corner monitor
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 12, width: 32, height: 5.5, rotation: -45, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1, cornerRadius: 1 }));
      add(new Konva.Rect({ x: -hw + 18, y: -hh + 28, width: 22, height: 8, rotation: -45, fill: '#e2e8f0', stroke: '#334155', strokeWidth: 0.8 }));
      addCoffeeMug(add, hw - 16, -hh + 16, '#fff', stroke);
    },

    studentdesk(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.6, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Molded pencil groove
      add(new Konva.Line({ points: [-hw + 6, -hh + 6, hw - 6, -hh + 6], stroke: shadeHex(fill, -0.35), strokeWidth: 2, lineCap: 'round' }));
      // Open notebook
      add(new Konva.Rect({ x: -11, y: -hh + 10, width: 22, height: 15, fill: '#f8fafc', stroke: '#64748b', strokeWidth: 0.9, cornerRadius: 1 }));
      add(new Konva.Line({ points: [0, -hh + 10, 0, -hh + 25], stroke: '#94a3b8', strokeWidth: 0.9 }));
      // Tiny pencil
      add(new Konva.Line({ points: [14, -hh + 12, 17, -hh + 23], stroke: '#eab308', strokeWidth: 1.8, lineCap: 'round' }));
    },

    labbench(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke: '#0f172a', strokeWidth: 2, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Twin lab sink wells
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 8, width: 22, height: h - 16, fill: '#94a3b8', stroke: '#1e293b', strokeWidth: 1.1, cornerRadius: 3 }));
      add(new Konva.Circle({ x: -hw + 23, y: 0, radius: 2.5, fill: '#1e293b' }));
      // Twin brass gas valves
      add(new Konva.Circle({ x: 0, y: -6, radius: 3.5, fill: '#f59e0b', stroke: '#1e293b', strokeWidth: 0.9 }));
      add(new Konva.Circle({ x: 0, y: 6, radius: 3.5, fill: '#f59e0b', stroke: '#1e293b', strokeWidth: 0.9 }));
      // Glass beakers
      add(new Konva.Circle({ x: hw - 24, y: -5, radius: 6, fill: 'rgba(56,189,248,0.45)', stroke: '#e0f2fe', strokeWidth: 1.2 }));
      add(new Konva.Circle({ x: hw - 14, y: 7, radius: 5, fill: 'rgba(52,211,153,0.45)', stroke: '#e0f2fe', strokeWidth: 1.2 }));
    },

    workbench(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#c89b6e', stroke, strokeWidth: 2, cornerRadius: 3, ...(ctx.shadow || {}) }));
      addWoodGrainLines(add, hw, hh, w, h, 'rgba(92,58,33,0.28)', true);
      // Heavy iron bench vise clamped to left edge
      add(new Konva.Rect({ x: -hw + 6, y: hh - 10, width: 16, height: 14, fill: '#475569', stroke: '#0f172a', strokeWidth: 1.2, cornerRadius: 2 }));
      // Rolled blueprint sheet
      add(new Konva.Rect({ x: 4, y: -hh + 8, width: 32, height: 22, rotation: -6, fill: '#dbeafe', stroke: '#1d4ed8', strokeWidth: 0.9 }));
      // Tool silhouette
      add(new Konva.Line({ points: [-18, -6, -4, 4], stroke: '#64748b', strokeWidth: 3, lineCap: 'round' }));
    },

    island(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke, strokeWidth: 2, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Subtle marble veins
      add(new Konva.Line({ points: [-hw + 8, -hh + 8, -8, hh - 10, hw - 10, 4], stroke: '#cbd5e1', strokeWidth: 1.2, tension: 0.4 }));
      add(new Konva.Line({ points: [-hw + 24, hh - 6, 18, -hh + 10], stroke: '#e2e8f0', strokeWidth: 1.4 }));
      // Butcher block cutting board & bowl
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 10, width: 24, height: 16, fill: '#d4a373', stroke: '#8b5e3c', strokeWidth: 1, cornerRadius: 2 }));
      add(new Konva.Circle({ x: hw - 22, y: 0, radius: 10, fill: '#f1f5f9', stroke: '#94a3b8', strokeWidth: 1.2 }));
      add(new Konva.Circle({ x: hw - 25, y: -2, radius: 3.5, fill: '#ef4444' }));
      add(new Konva.Circle({ x: hw - 19, y: 2, radius: 3.5, fill: '#f59e0b' }));
      add(new Konva.Circle({ x: hw - 21, y: -4, radius: 3, fill: '#84cc16' }));
    },

    counter(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Front beveled overhang lip
      add(new Konva.Rect({ x: -hw, y: hh - 5, width: w, height: 5, fill: shadeHex(fill, -0.15), stroke, strokeWidth: 1 }));
      add(new Konva.Line({ points: [-hw + 6, -hh + 5, hw - 6, -hh + 5], stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1.5 }));
      // Subtle counter module joints
      for (let x = -hw + 36; x < hw - 16; x += 36) {
        add(new Konva.Line({ points: [x, -hh + 2, x, hh - 2], stroke: 'rgba(15,23,42,0.12)', strokeWidth: 1 }));
      }
    },

    cabinet(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 3, y: -hh + 3, width: w - 6, height: h - 6, stroke: shadeHex(fill, 0.2), strokeWidth: 1, opacity: 0.45 }));
      // Framed drawer fronts along bottom lip with metallic bar pulls
      const doors = Math.max(2, Math.round(w / 28));
      const dw = (w - 6) / doors;
      for (let i = 0; i < doors; i++) {
        const dx = -hw + 3 + i * dw;
        add(new Konva.Line({ points: [dx + dw * 0.3, hh - 1.5, dx + dw * 0.7, hh - 1.5], stroke: '#cbd5e1', strokeWidth: 2.4, lineCap: 'round' }));
        if (i > 0) add(new Konva.Line({ points: [dx, hh - 7, dx, hh], stroke: shadeHex(fill, -0.35), strokeWidth: 1 }));
      }
    },

    /* --- KITCHEN & APPLIANCES --- */
    stove(add, w, h, hw, hh, fill, stroke, ctx) {
      // Stainless deck
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#cbd5e1', stroke, strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Recessed black enamel cooktop well
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: h - 13, fill: '#1e293b', stroke: '#475569', strokeWidth: 1, cornerRadius: 2 }));
      // 4 cast-iron burner grates with cross-arms
      const bx = hw * 0.42;
      const by = (h - 14) * 0.24;
      const cy = -4;
      const r = Math.min(w, h) * 0.16;
      [[-bx, cy - by], [bx, cy - by], [-bx, cy + by], [bx, cy + by]].forEach(([x, y], idx) => {
        const br = idx === 0 ? r * 1.12 : r * 0.92;
        add(new Konva.Circle({ x, y, radius: br, stroke: '#94a3b8', strokeWidth: 1.5, fill: '#0f172a' }));
        add(new Konva.Line({ points: [x - br, y, x + br, y], stroke: '#64748b', strokeWidth: 1.2 }));
        add(new Konva.Line({ points: [x, y - br, x, y + br], stroke: '#64748b', strokeWidth: 1.2 }));
        add(new Konva.Circle({ x, y, radius: br * 0.34, fill: '#475569' }));
      });
      // Front control knob rail
      for (let i = 0; i < 4; i++) {
        add(new Konva.Circle({ x: -hw + 9 + i * ((w - 18) / 3), y: hh - 4.5, radius: 2.3, fill: '#0f172a', stroke: '#94a3b8', strokeWidth: 0.8 }));
      }
    },

    fridge(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#e2e8f0', stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Brushed steel subtle highlight streak
      add(new Konva.Rect({ x: -hw + 3, y: -hh + 3, width: w * 0.35, height: h - 10, fill: 'rgba(255,255,255,0.45)' }));
      // Double-door French seam
      add(new Konva.Line({ points: [0, hh - 7, 0, hh], stroke: '#475569', strokeWidth: 1.5 }));
      // Vertical grab handles peeking over front lip
      add(new Konva.Rect({ x: -7, y: hh - 3, width: 4, height: 5, fill: '#64748b', stroke: '#1e293b', strokeWidth: 0.7, cornerRadius: 2 }));
      add(new Konva.Rect({ x: 3, y: hh - 3, width: 4, height: 5, fill: '#64748b', stroke: '#1e293b', strokeWidth: 0.7, cornerRadius: 2 }));
      // Rear hinge caps
      add(new Konva.Rect({ x: -hw + 3, y: -hh, width: 6, height: 3, fill: '#64748b' }));
      add(new Konva.Rect({ x: hw - 9, y: -hh, width: 6, height: 3, fill: '#64748b' }));
    },

    sink(add, w, h, hw, hh, fill, stroke, ctx) {
      const isKitchen = ctx.type === 'kitchen_sink';
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: isKitchen ? '#cbd5e1' : '#f8fafc', stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      if (isKitchen) {
        // Double stainless basin
        const bw = (w - 18) / 2;
        add(new Konva.Rect({ x: -hw + 6, y: -hh + 9, width: bw, height: h - 15, fill: '#94a3b8', stroke: '#475569', strokeWidth: 1.1, cornerRadius: 4 }));
        add(new Konva.Rect({ x: -hw + 12 + bw, y: -hh + 9, width: bw, height: h - 15, fill: '#94a3b8', stroke: '#475569', strokeWidth: 1.1, cornerRadius: 4 }));
        add(new Konva.Circle({ x: -hw + 6 + bw / 2, y: 2, radius: 3, fill: '#1e293b' }));
        add(new Konva.Circle({ x: -hw + 12 + bw * 1.5, y: 2, radius: 3, fill: '#1e293b' }));
      } else {
        // Oval porcelain vanity basin
        add(new Konva.Ellipse({ x: 0, y: 2, radiusX: hw * 0.62, radiusY: hh * 0.54, fill: '#dbeafe', stroke: '#64748b', strokeWidth: 1.3 }));
        add(new Konva.Circle({ x: 0, y: 2, radius: 3, fill: '#475569' }));
      }
      // Chrome gooseneck faucet + hot/cold handles
      add(new Konva.Circle({ x: -7, y: -hh + 6, radius: 2, fill: '#ef4444' }));
      add(new Konva.Circle({ x: 7, y: -hh + 6, radius: 2, fill: '#3b82f6' }));
      add(new Konva.Line({ points: [0, -hh + 4, 0, -hh + 15], stroke: '#f8fafc', strokeWidth: 3.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [0, -hh + 4, 0, -hh + 15], stroke: '#475569', strokeWidth: 1.5, lineCap: 'round' }));
    },

    espresso(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke: '#0f172a', strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Top stainless cup warmer with porcelain espresso cups
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: h * 0.54, fill: '#cbd5e1', stroke: '#475569', strokeWidth: 1, cornerRadius: 2 }));
      addCoffeeMug(add, -10, -hh + 11, '#fff', stroke);
      addCoffeeMug(add, 2, -hh + 11, '#fff', stroke);
      addCoffeeMug(add, 14, -hh + 11, '#fef3c7', stroke);
      // Dual portafilter handles sticking forward
      add(new Konva.Line({ points: [-8, hh - 4, -8, hh + 5], stroke: '#0f172a', strokeWidth: 3.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [8, hh - 4, 8, hh + 5], stroke: '#0f172a', strokeWidth: 3.5, lineCap: 'round' }));
    },

    displaycase(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f0f9ff', stroke: '#475569', strokeWidth: 2, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Pastry shelves inside glass
      const treats = ['#f59e0b', '#e07a5f', '#f472b6', '#d4a373', '#fde68a', '#fb7185'];
      for (let i = 0; i < 6; i++) {
        const tx = -hw + 12 + i * ((w - 24) / 5);
        add(new Konva.Circle({ x: tx, y: -5, radius: 5, fill: treats[i % treats.length], stroke: '#78350f', strokeWidth: 0.7 }));
        add(new Konva.Circle({ x: tx, y: 7, radius: 4.5, fill: treats[(i + 2) % treats.length], stroke: '#78350f', strokeWidth: 0.7 }));
      }
      // Diagonal glass glare streak
      add(new Konva.Line({ points: [-hw + 8, hh - 4, -hw + 24, -hh + 4], stroke: 'rgba(255,255,255,0.8)', strokeWidth: 3 }));
      add(new Konva.Line({ points: [4, hh - 4, 20, -hh + 4], stroke: 'rgba(255,255,255,0.6)', strokeWidth: 2 }));
    },

    microwave(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#e2e8f0', stroke, strokeWidth: 1.6, cornerRadius: 3, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 6, y: -hh + 5, width: w * 0.56, height: h - 10, fill: '#1e293b', stroke: '#64748b', strokeWidth: 1, cornerRadius: 2 }));
      add(new Konva.Rect({ x: -hw + w * 0.65, y: -hh + 6, width: w * 0.22, height: h - 12, fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 0.9 }));
    },

    cooler(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh);
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f1f5f9', stroke, strokeWidth: 1.6, cornerRadius: 5, ...(ctx.shadow || {}) }));
      add(new Konva.Circle({ x: 0, y: -1, radius: r * 0.68, fill: '#7dd3fc', stroke: '#0284c7', strokeWidth: 1.4, opacity: 0.8 }));
      add(new Konva.Circle({ x: -r * 0.2, y: -r * 0.2, radius: r * 0.22, fill: 'rgba(255,255,255,0.65)' }));
      add(new Konva.Circle({ x: -4, y: hh - 2, radius: 2, fill: '#ef4444' }));
      add(new Konva.Circle({ x: 4, y: hh - 2, radius: 2, fill: '#3b82f6' }));
    },

    /* --- BATH & LAUNDRY --- */
    bathtub(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke, strokeWidth: 2, cornerRadius: 10, ...(ctx.shadow || {}) }));
      // Sculpted oval inner cavity with aqua depth
      add(new Konva.Rect({ x: -hw + 7, y: -hh + 7, width: w - 14, height: h - 14, fill: '#dbeafe', stroke: '#94a3b8', strokeWidth: 1.3, cornerRadius: Math.min(w, h) * 0.38 }));
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 11, width: w - 24, height: h - 22, fill: '#e0f2fe', opacity: 0.7, cornerRadius: Math.min(w, h) * 0.34 }));
      // Drain + chrome faucet end
      add(new Konva.Circle({ x: hw - 18, y: 0, radius: 3.5, fill: '#475569', stroke: '#e2e8f0', strokeWidth: 1 }));
      add(new Konva.Rect({ x: hw - 8, y: -6, width: 6, height: 12, fill: '#94a3b8', stroke: '#334155', strokeWidth: 0.9, cornerRadius: 2 }));
    },

    shower(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f0f9ff', stroke: '#334155', strokeWidth: 2, cornerRadius: 3 }));
      // Subtle floor slope drainage lines
      add(new Konva.Line({ points: [-hw + 4, -hh + 4, hw - 4, hh - 4], stroke: '#94a3b8', strokeWidth: 1, dash: [4, 4] }));
      add(new Konva.Line({ points: [hw - 4, -hh + 4, -hw + 4, hh - 4], stroke: '#94a3b8', strokeWidth: 1, dash: [4, 4] }));
      // Square brushed steel center drain grate
      add(new Konva.Rect({ x: -6, y: -6, width: 12, height: 12, fill: '#cbd5e1', stroke: '#475569', strokeWidth: 1.2, cornerRadius: 1 }));
      add(new Konva.Line({ points: [-4, -2, 4, -2], stroke: '#334155', strokeWidth: 1 }));
      add(new Konva.Line({ points: [-4, 2, 4, 2], stroke: '#334155', strokeWidth: 1 }));
      // Chrome showerhead rosette at top edge
      add(new Konva.Circle({ x: 0, y: -hh + 9, radius: 5, fill: '#94a3b8', stroke: '#1e293b', strokeWidth: 1.1 }));
      // Frosted glass corner shelf
      add(new Konva.Line({ points: [-hw + 2, -hh + 18, -hw + 18, -hh + 2], stroke: '#38bdf8', strokeWidth: 2.2 }));
    },

    toilet(add, w, h, hw, hh, fill, stroke, ctx) {
      // Porcelain cistern tank
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h * 0.3, fill: '#f8fafc', stroke, strokeWidth: 1.7, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Chrome dual-flush button
      add(new Konva.Circle({ x: 0, y: -hh + h * 0.15, radius: 3.5, fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 0.9 }));
      // Elongated bowl + seat rim
      add(new Konva.Ellipse({ x: 0, y: h * 0.15, radiusX: hw * 0.84, radiusY: hh * 0.62, fill: '#ffffff', stroke, strokeWidth: 1.7 }));
      add(new Konva.Ellipse({ x: 0, y: h * 0.17, radiusX: hw * 0.56, radiusY: hh * 0.42, fill: '#e0f2fe', stroke: '#94a3b8', strokeWidth: 1.1 }));
      add(new Konva.Ellipse({ x: -2, y: h * 0.1, radiusX: hw * 0.24, radiusY: hh * 0.15, fill: 'rgba(255,255,255,0.8)' }));
    },

    washer(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Front loading glass door curve peeking subtly
      add(new Konva.Circle({ x: 0, y: 2, radius: Math.min(hw, hh) * 0.56, fill: '#bae6fd', stroke: '#475569', strokeWidth: 2.2 }));
      add(new Konva.Circle({ x: 0, y: 2, radius: Math.min(hw, hh) * 0.38, fill: '#7dd3fc', opacity: 0.45 }));
      // Top dispenser & dial
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 3, width: 10, height: 5, fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 0.7 }));
      add(new Konva.Circle({ x: hw - 8, y: -hh + 5.5, radius: 2.5, fill: '#334155' }));
    },

    basket(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh) * 0.88;
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill: '#c8a16f', stroke: '#785028', strokeWidth: 2, ...(ctx.shadow || {}) }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.76, fill: '#f1f5f9', stroke: '#92673a', strokeWidth: 1.3 }));
      add(new Konva.Ellipse({ x: -2, y: -2, radiusX: r * 0.46, radiusY: r * 0.32, rotation: 22, fill: '#e2e8f0' }));
    },

    rack(add, w, h, hw, hh, fill, stroke) {
      add(new Konva.Line({ points: [-hw + 3, -3, hw - 3, -3], stroke: '#94a3b8', strokeWidth: 3, lineCap: 'round' }));
      add(new Konva.Line({ points: [-hw + 3, 4, hw - 3, 4], stroke: '#94a3b8', strokeWidth: 3, lineCap: 'round' }));
      add(new Konva.Rect({ x: -hw * 0.55, y: -6, width: w * 0.38, height: 12, fill: '#bae6fd', stroke, strokeWidth: 1, cornerRadius: 2 }));
    },

    /* --- STORAGE & WALL FIXTURES --- */
    wardrobe(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.9, cornerRadius: 3, ...(ctx.shadow || {}) }));
      addWoodGrainLines(add, hw, hh, w, h, rgba(shadeHex(fill, -0.35), 0.25), true);
      // Double door bevels + metal knobs along front lip
      add(new Konva.Line({ points: [0, -hh + 3, 0, hh], stroke: shadeHex(fill, -0.38), strokeWidth: 1.4 }));
      add(new Konva.Circle({ x: -6, y: hh - 3, radius: 2, fill: '#cbd5e1', stroke: '#334155', strokeWidth: 0.7 }));
      add(new Konva.Circle({ x: 6, y: hh - 3, radius: 2, fill: '#cbd5e1', stroke: '#334155', strokeWidth: 0.7 }));
    },

    bookshelf(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: shadeHex(fill, -0.18), stroke, strokeWidth: 1.8, cornerRadius: 2, ...(ctx.shadow || {}) }));
      const palette = ['#e07a5f', '#3d5a80', '#81b29a', '#f2cc8f', '#b5838d', '#c87d55', '#475569'];
      let x = -hw + 3;
      let idx = 0;
      while (x < hw - 5) {
        const bw = 4 + ((idx * 3) % 5);
        const bh = h - 6 - ((idx * 5) % 4);
        add(new Konva.Rect({
          x, y: -hh + 3 + ((h - 6 - bh) * 0.5), width: Math.min(bw, hw - 3 - x), height: bh,
          fill: palette[idx % palette.length], stroke: 'rgba(15,23,42,0.28)', strokeWidth: 0.6,
        }));
        x += bw + 1;
        idx++;
      }
    },

    lockers(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 2, ...(ctx.shadow || {}) }));
      const count = Math.max(3, Math.round(w / 24));
      const lw = w / count;
      for (let i = 0; i < count; i++) {
        const lx = -hw + i * lw;
        if (i > 0) add(new Konva.Line({ points: [lx, -hh, lx, hh], stroke: '#0f172a', strokeWidth: 1.2 }));
        // Top louver vents
        add(new Konva.Line({ points: [lx + 4, hh - 7, lx + lw - 4, hh - 7], stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1.2 }));
        add(new Konva.Line({ points: [lx + 4, hh - 4, lx + lw - 4, hh - 4], stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1.2 }));
      }
    },

    tv(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      addWoodGrainLines(add, hw, hh, w, h, 'rgba(255,255,255,0.08)', true);
      // Thin beveled flatscreen panel with screen sheen
      const tvW = Math.max(24, w - 18);
      add(new Konva.Rect({ x: -tvW / 2, y: -hh + 5, width: tvW, height: 7, fill: '#020617', stroke: '#38bdf8', strokeWidth: 1.1, cornerRadius: 2 }));
      add(new Konva.Line({ points: [-tvW * 0.3, -hh + 7, tvW * 0.1, -hh + 7], stroke: 'rgba(186,230,253,0.55)', strokeWidth: 1.5 }));
      // Flanking mini speakers
      add(new Konva.Circle({ x: -hw + 6, y: 2, radius: 3, fill: '#475569', stroke: '#94a3b8', strokeWidth: 0.7 }));
      add(new Konva.Circle({ x: hw - 6, y: 2, radius: 3, fill: '#475569', stroke: '#94a3b8', strokeWidth: 0.7 }));
    },

    board(add, w, h, hw, hh, fill, stroke) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f8fafc', stroke: '#475569', strokeWidth: 1.8, cornerRadius: 2 }));
      // Aluminum marker tray ledge + tiny dry-erase markers
      add(new Konva.Line({ points: [-hw + 8, hh + 1, hw - 8, hh + 1], stroke: '#94a3b8', strokeWidth: 2 }));
      add(new Konva.Rect({ x: -12, y: hh - 1, width: 7, height: 2.5, fill: '#ef4444' }));
      add(new Konva.Rect({ x: -2, y: hh - 1, width: 7, height: 2.5, fill: '#2563eb' }));
      add(new Konva.Rect({ x: 8, y: hh - 1, width: 7, height: 2.5, fill: '#1e293b' }));
    },

    mirror(add, w, h, hw, hh) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#bae6fd', stroke: '#64748b', strokeWidth: 1.6, cornerRadius: 2 }));
      add(new Konva.Line({ points: [-hw + 6, -hh + 1.5, hw - 6, hh - 1.5], stroke: 'rgba(255,255,255,0.85)', strokeWidth: 2 }));
    },

    acoustic(add, w, h, hw, hh, fill, stroke) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke, strokeWidth: 1.2, cornerRadius: 2 }));
      for (let x = -hw + 5; x < hw - 2; x += 6) {
        add(new Konva.Line({ points: [x, -hh + 1, x, hh - 1], stroke: '#64748b', strokeWidth: 1.8 }));
      }
    },

    partition(add, w, h, hw, hh) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#64748b', stroke: '#1e293b', strokeWidth: 1.6, cornerRadius: 1 }));
      add(new Konva.Line({ points: [-hw + 4, 0, hw - 4, 0], stroke: '#cbd5e1', strokeWidth: 1.5 }));
    },

    /* --- TECH, MUSIC & SPECIALTY --- */
    piano(add, w, h, hw, hh, fill, stroke, ctx) {
      // Glossy ebony cabinet + subtle highlight sheen
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#1e293b', stroke: '#020617', strokeWidth: 2, cornerRadius: 3, ...(ctx.shadow || {}) }));
      add(new Konva.Line({ points: [-hw + 6, -hh + 6, hw - 6, -hh + 6], stroke: 'rgba(255,255,255,0.2)', strokeWidth: 2 }));
      // Open sheet music stand page
      add(new Konva.Rect({ x: -16, y: -hh + 9, width: 32, height: 8, fill: '#f8fafc', stroke: '#94a3b8', strokeWidth: 0.7 }));
      // Full white & accurately grouped black piano keys
      add(new Konva.Rect({ x: -hw + 5, y: hh - 14, width: w - 10, height: 11, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 1 }));
      const keyW = 5.5;
      const pattern = [1, 1, 0, 1, 1, 1, 0];
      let ki = 0;
      for (let x = -hw + 8; x < hw - 10; x += keyW) {
        add(new Konva.Line({ points: [x, hh - 14, x, hh - 3], stroke: '#cbd5e1', strokeWidth: 0.5 }));
        if (pattern[ki % pattern.length]) {
          add(new Konva.Rect({ x: x + keyW * 0.65, y: hh - 14, width: 3.1, height: 6.5, fill: '#0f172a' }));
        }
        ki++;
      }
    },

    drums(add, w, h, hw, hh, fill, stroke, ctx) {
      // Brass ride & crash cymbals with metallic rings
      const cymbal = (x, y, r) => {
        add(new Konva.Circle({ x, y, radius: r, fill: '#eab308', stroke: '#854d0e', strokeWidth: 1.4, ...(ctx.shadow || {}) }));
        add(new Konva.Circle({ x, y, radius: r * 0.62, stroke: '#fef08a', strokeWidth: 0.9, opacity: 0.6 }));
        add(new Konva.Circle({ x, y, radius: 2.5, fill: '#334155' }));
      };
      // Bass drum shell peeking forward
      add(new Konva.Rect({ x: -16, y: -hh + 8, width: 32, height: 22, fill: shadeHex(fill, -0.15), stroke, strokeWidth: 1.8, cornerRadius: 6, ...(ctx.shadow || {}) }));
      // Rack toms + floor tom + crisp snare
      add(new Konva.Circle({ x: -10, y: -6, radius: 10, fill: '#f8fafc', stroke: fill, strokeWidth: 2.5 }));
      add(new Konva.Circle({ x: 10, y: -6, radius: 9, fill: '#f8fafc', stroke: fill, strokeWidth: 2.5 }));
      add(new Konva.Circle({ x: -hw * 0.58, y: 12, radius: 13, fill: '#f8fafc', stroke: '#475569', strokeWidth: 2 }));
      add(new Konva.Circle({ x: hw * 0.56, y: 10, radius: 14, fill: '#f8fafc', stroke: fill, strokeWidth: 2.5 }));
      cymbal(-hw * 0.65, -hh * 0.35, 13);
      cymbal(hw * 0.68, -hh * 0.3, 15);
      cymbal(-hw * 0.72, 2, 10);
    },

    amp(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#1e293b', stroke: '#020617', strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Top carry handle
      add(new Konva.Rect({ x: -9, y: -3, width: 18, height: 6, fill: '#334155', stroke: '#94a3b8', strokeWidth: 0.9, cornerRadius: 2 }));
      // Front chrome knob strip
      for (let i = 0; i < 4; i++) add(new Konva.Circle({ x: -hw + 8 + i * 7, y: hh - 4.5, radius: 1.8, fill: '#e2e8f0' }));
    },

    easel(add, w, h, hw, hh) {
      // Wooden A-frame tripod legs
      add(new Konva.Line({ points: [0, -hh + 6, -hw + 6, hh - 4], stroke: '#8b5e3c', strokeWidth: 3.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [0, -hh + 6, hw - 6, hh - 4], stroke: '#8b5e3c', strokeWidth: 3.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [0, -hh + 6, 0, hh - 2], stroke: '#a47148', strokeWidth: 3 }));
      // Angled canvas board ledge
      add(new Konva.Rect({ x: -hw + 5, y: 2, width: w - 10, height: 6, fill: '#f8fafc', stroke: '#334155', strokeWidth: 1.2 }));
      // Tiny paint palette swatches
      add(new Konva.Circle({ x: 8, y: -5, radius: 6, fill: '#fef3c7', stroke: '#78350f', strokeWidth: 0.9 }));
      add(new Konva.Circle({ x: 6, y: -7, radius: 1.6, fill: '#ef4444' }));
      add(new Konva.Circle({ x: 10, y: -4, radius: 1.6, fill: '#3b82f6' }));
    },

    treadmill(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke: '#0f172a', strokeWidth: 2, cornerRadius: 6, ...(ctx.shadow || {}) }));
      // Textured grip running belt + center alignment stripe
      add(new Konva.Rect({ x: -hw + 8, y: -hh + 24, width: w - 16, height: h - 30, fill: '#111827', stroke: '#64748b', strokeWidth: 1, cornerRadius: 2 }));
      add(new Konva.Line({ points: [0, -hh + 28, 0, hh - 10], stroke: '#334155', strokeWidth: 1.2, dash: [6, 4] }));
      // Console dashboard hood & cupholders
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: 16, fill: '#475569', stroke: '#0f172a', strokeWidth: 1.2, cornerRadius: 4 }));
      add(new Konva.Rect({ x: -11, y: -hh + 7, width: 22, height: 9, fill: '#0ea5e9', opacity: 0.85, cornerRadius: 2 }));
      // Padded side handrails
      add(new Konva.Line({ points: [-hw + 3, -hh + 18, -hw + 3, -hh + 46], stroke: '#cbd5e1', strokeWidth: 3.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [hw - 3, -hh + 18, hw - 3, -hh + 46], stroke: '#cbd5e1', strokeWidth: 3.5, lineCap: 'round' }));
    },

    weightbench(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: h - 8, fill: '#475569', stroke: '#0f172a', strokeWidth: 1.4, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Stitched black leather pad
      add(new Konva.Rect({ x: -10, y: -hh + 10, width: 20, height: h - 20, fill: '#1e293b', stroke: '#0f172a', strokeWidth: 1.2, cornerRadius: 4 }));
      // Chrome barbell + heavy steel weight plates
      add(new Konva.Line({ points: [-hw - 8, -hh + 20, hw + 8, -hh + 20], stroke: '#cbd5e1', strokeWidth: 3, lineCap: 'round' }));
      add(new Konva.Rect({ x: -hw - 8, y: -hh + 10, width: 6, height: 20, fill: '#111827', stroke: '#475569', strokeWidth: 1, cornerRadius: 2 }));
      add(new Konva.Rect({ x: hw + 2, y: -hh + 10, width: 6, height: 20, fill: '#111827', stroke: '#475569', strokeWidth: 1, cornerRadius: 2 }));
    },

    dumbbells(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke: '#0f172a', strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      const count = 6;
      const step = (w - 14) / (count - 1);
      for (let i = 0; i < count; i++) {
        const dx = -hw + 7 + i * step;
        const size = 4 + i * 0.7;
        add(new Konva.Line({ points: [dx, -6, dx, 6], stroke: '#cbd5e1', strokeWidth: 2 }));
        add(new Konva.Circle({ x: dx, y: -6, radius: size, fill: '#0f172a', stroke: '#64748b', strokeWidth: 0.7 }));
        add(new Konva.Circle({ x: dx, y: 6, radius: size, fill: '#0f172a', stroke: '#64748b', strokeWidth: 0.7 }));
      }
    },

    cart(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#f1f5f9', stroke: '#475569', strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 4, y: -hh + 4, width: w - 8, height: h - 8, stroke: '#cbd5e1', strokeWidth: 1.2 }));
      add(new Konva.Rect({ x: -10, y: -6, width: 14, height: 11, fill: '#fef3c7', stroke: '#92400e', strokeWidth: 0.8 }));
      add(new Konva.Circle({ x: 10, y: 2, radius: 4, fill: '#38bdf8', stroke: '#0284c7', strokeWidth: 0.8 }));
    },

    server(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#0f172a', stroke: '#334155', strokeWidth: 2, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Perforated top ventilation grid
      for (let y = -hh + 6; y < hh - 10; y += 6) {
        add(new Konva.Line({ points: [-hw + 6, y, hw - 6, y], stroke: '#1e293b', strokeWidth: 2.5, dash: [4, 2] }));
      }
      // Glowing front LED status bar
      add(new Konva.Circle({ x: -hw + 8, y: hh - 5, radius: 2, fill: '#22c55e' }));
      add(new Konva.Circle({ x: -hw + 14, y: hh - 5, radius: 2, fill: '#22c55e' }));
      add(new Konva.Circle({ x: -hw + 20, y: hh - 5, radius: 2, fill: '#38bdf8' }));
    },

    printer(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#334155', stroke: '#0f172a', strokeWidth: 1.8, cornerRadius: 3, ...(ctx.shadow || {}) }));
      // Glass heated build plate
      add(new Konva.Rect({ x: -hw + 6, y: -hh + 6, width: w - 12, height: h - 12, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1 }));
      // Gantry X-rail & print head
      add(new Konva.Line({ points: [-hw + 3, 0, hw - 3, 0], stroke: '#cbd5e1', strokeWidth: 3 }));
      add(new Konva.Rect({ x: -5, y: -5, width: 10, height: 10, fill: '#f97316', stroke: '#1e293b', strokeWidth: 1, cornerRadius: 1 }));
    },

    arcade(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke: '#0f172a', strokeWidth: 2, cornerRadius: 4, ...(ctx.shadow || {}) }));
      // Recessed glowing screen
      add(new Konva.Rect({ x: -hw + 6, y: -hh + 6, width: w - 12, height: h * 0.45, fill: '#0ea5e9', stroke: '#0f172a', strokeWidth: 1.5, cornerRadius: 2 }));
      // Joystick & colorful arcade buttons
      add(new Konva.Circle({ x: -8, y: hh - 10, radius: 3.5, fill: '#ef4444', stroke: '#fff', strokeWidth: 0.9 }));
      add(new Konva.Circle({ x: 6, y: hh - 12, radius: 2.2, fill: '#22c55e' }));
      add(new Konva.Circle({ x: 12, y: hh - 10, radius: 2.2, fill: '#facc15' }));
      add(new Konva.Circle({ x: 6, y: hh - 7, radius: 2.2, fill: '#3b82f6' }));
    },

    car(add, w, h, hw, hh, fill, stroke, ctx) {
      const dark = shadeHex(fill, -0.25);
      const lite = shadeHex(fill, 0.24);
      // 4 tires subtly peeking from wheel arches
      [[-hw - 1, -hh + h * 0.2], [hw - 4, -hh + h * 0.2], [-hw - 1, hh - h * 0.26], [hw - 4, hh - h * 0.26]].forEach(([tx, ty]) => {
        add(new Konva.Rect({ x: tx, y: ty, width: 5, height: 22, fill: '#0f172a', cornerRadius: 2 }));
      });
      // Sculpted aerodynamic car body
      add(new Konva.Rect({ x: -hw + 3, y: -hh, width: w - 6, height: h, fill, stroke: '#0f172a', strokeWidth: 2, cornerRadius: 20, ...(ctx.shadow || {}) }));
      // Hood contour lines
      add(new Konva.Line({ points: [-hw + 14, -hh + 14, -hw + 18, -hh + h * 0.22], stroke: dark, strokeWidth: 1.5, opacity: 0.55 }));
      add(new Konva.Line({ points: [hw - 14, -hh + 14, hw - 18, -hh + h * 0.22], stroke: dark, strokeWidth: 1.5, opacity: 0.55 }));
      // Side wing mirrors
      add(new Konva.Ellipse({ x: -hw - 1, y: -hh + h * 0.29, radiusX: 5, radiusY: 3.5, fill, stroke: '#0f172a', strokeWidth: 1.2 }));
      add(new Konva.Ellipse({ x: hw + 1, y: -hh + h * 0.29, radiusX: 5, radiusY: 3.5, fill, stroke: '#0f172a', strokeWidth: 1.2 }));
      // Panoramic dark tinted windshield & rear glass
      add(new Konva.Rect({ x: -hw + 10, y: -hh + h * 0.22, width: w - 20, height: h * 0.16, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1, cornerRadius: 7 }));
      add(new Konva.Line({ points: [-hw + 18, -hh + h * 0.24, -4, -hh + h * 0.36], stroke: 'rgba(186,230,253,0.45)', strokeWidth: 4 }));
      add(new Konva.Rect({ x: -hw + 12, y: -hh + h * 0.64, width: w - 24, height: h * 0.12, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 0.9, cornerRadius: 6 }));
      // Metallic roof highlight cap
      add(new Konva.Rect({ x: -hw + 12, y: -hh + h * 0.38, width: w - 24, height: h * 0.26, fill: lite, opacity: 0.4, stroke: dark, strokeWidth: 1, cornerRadius: 8 }));
      // Warm LED headlights & crimson taillight bars
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 2, width: 16, height: 5, fill: '#fef9c3', stroke: '#854d0e', strokeWidth: 0.6, cornerRadius: 2 }));
      add(new Konva.Rect({ x: hw - 28, y: -hh + 2, width: 16, height: 5, fill: '#fef9c3', stroke: '#854d0e', strokeWidth: 0.6, cornerRadius: 2 }));
      add(new Konva.Rect({ x: -hw + 12, y: hh - 6, width: 18, height: 4.5, fill: '#ef4444', stroke: '#7f1d1d', strokeWidth: 0.6, cornerRadius: 2 }));
      add(new Konva.Rect({ x: hw - 30, y: hh - 6, width: 18, height: 4.5, fill: '#ef4444', stroke: '#7f1d1d', strokeWidth: 0.6, cornerRadius: 2 }));
    },

    bike(add, w, h, hw, hh, fill, stroke, ctx) {
      // Narrow rubber tires
      add(new Konva.Rect({ x: -2.5, y: -hh + 2, width: 5, height: h * 0.34, fill: '#0f172a', cornerRadius: 2, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -2.5, y: hh - h * 0.36, width: 5, height: h * 0.34, fill: '#0f172a', cornerRadius: 2 }));
      // Frame top tube
      add(new Konva.Line({ points: [0, -hh + 14, 0, hh - 16], stroke: fill, strokeWidth: 3.5, lineCap: 'round' }));
      // Swept handlebars with grips
      add(new Konva.Line({ points: [-hw + 2, -hh + 20, hw - 2, -hh + 20], stroke: '#334155', strokeWidth: 3, lineCap: 'round' }));
      add(new Konva.Line({ points: [-hw + 2, -hh + 20, -hw + 7, -hh + 20], stroke: '#0f172a', strokeWidth: 4.5, lineCap: 'round' }));
      add(new Konva.Line({ points: [hw - 7, -hh + 20, hw - 2, -hh + 20], stroke: '#0f172a', strokeWidth: 4.5, lineCap: 'round' }));
      // Contoured saddle
      add(new Konva.Ellipse({ x: 0, y: hh * 0.25, radiusX: 6, radiusY: 11, fill: '#1e293b', stroke: '#475569', strokeWidth: 0.8 }));
    },

    clothingrack(add, w, h, hw, hh) {
      add(new Konva.Line({ points: [-hw + 4, 0, hw - 4, 0], stroke: '#94a3b8', strokeWidth: 3, lineCap: 'round' }));
      add(new Konva.Circle({ x: -hw + 4, y: 0, radius: 3, fill: '#475569' }));
      add(new Konva.Circle({ x: hw - 4, y: 0, radius: 3, fill: '#475569' }));
      const palette = ['#e07a5f', '#3d5a80', '#81b29a', '#f2cc8f', '#b5838d', '#f8fafc', '#1e293b'];
      const count = 6;
      const step = (w - 16) / (count - 1);
      for (let i = 0; i < count; i++) {
        const cx = -hw + 8 + i * step;
        add(new Konva.Rect({ x: cx - 3, y: -hh + 2, width: 6, height: h - 4, rotation: (i % 2 ? 12 : -10), fill: palette[i % palette.length], stroke: '#334155', strokeWidth: 0.8, cornerRadius: 2 }));
      }
    },

    mannequin(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh);
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.72, fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 1.4, ...(ctx.shadow || {}) }));
      add(new Konva.Ellipse({ x: 0, y: 0, radiusX: r * 0.9, radiusY: r * 0.42, fill, stroke, strokeWidth: 1.4 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.34, fill: '#f8fafc', stroke, strokeWidth: 1.2 }));
    },

    /* --- RUGS & DECOR --- */
    rug(add, w, h, hw, hh, fill, stroke) {
      const dark = shadeHex(fill, -0.2);
      const lite = shadeHex(fill, 0.25);
      // Hand-knotted fringe tassels along both short ends
      for (let y = -hh + 6; y < hh - 4; y += 7) {
        add(new Konva.Line({ points: [-hw - 4, y, -hw, y], stroke: '#e5e0d5', strokeWidth: 1.4 }));
        add(new Konva.Line({ points: [hw, y, hw + 4, y], stroke: '#e5e0d5', strokeWidth: 1.4 }));
      }
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke: dark, strokeWidth: 1.5, cornerRadius: 3 }));
      // Layered woven outer border
      add(new Konva.Rect({ x: -hw + 7, y: -hh + 7, width: Math.max(4, w - 14), height: Math.max(4, h - 14), stroke: 'rgba(255,255,255,0.68)', strokeWidth: 2, cornerRadius: 2 }));
      add(new Konva.Rect({ x: -hw + 12, y: -hh + 12, width: Math.max(4, w - 24), height: Math.max(4, h - 24), stroke: dark, strokeWidth: 1, dash: [6, 3], opacity: 0.45 }));
      // Subtle geometric center diamond medallion
      if (w >= 90 && h >= 60) {
        add(new Konva.Line({ points: [0, -hh * 0.42, hw * 0.34, 0, 0, hh * 0.42, -hw * 0.34, 0], closed: true, fill: lite, opacity: 0.35, stroke: dark, strokeWidth: 1 }));
      }
    },

    roundrug(add, w, h, hw, hh, fill, stroke) {
      const r = Math.min(hw, hh);
      const dark = shadeHex(fill, -0.22);
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill, stroke: dark, strokeWidth: 1.6 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.82, stroke: 'rgba(255,255,255,0.72)', strokeWidth: 2, dash: [5, 3] }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.54, stroke: dark, strokeWidth: 1.2, opacity: 0.45 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.25, fill: 'rgba(255,255,255,0.35)' }));
    },

    playmat(add, w, h, hw, hh, fill, stroke) {
      const colors = ['#fde68a', '#bae6fd', '#fecdd3', '#bbf7d0'];
      const cols = 4;
      const rows = 3;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          add(new Konva.Rect({
            x: -hw + c * cw, y: -hh + r * ch, width: cw, height: ch,
            fill: colors[(r + c) % colors.length], stroke: 'rgba(30,41,59,0.2)', strokeWidth: 1,
          }));
        }
      }
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, stroke, strokeWidth: 1.4, cornerRadius: 4 }));
    },

    yogamat(add, w, h, hw, hh, fill, stroke) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke: shadeHex(fill, -0.25), strokeWidth: 1.4, cornerRadius: 5 }));
      // Embossed alignment center line
      add(new Konva.Line({ points: [0, -hh + 10, 0, hh - 10], stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1.5, dash: [5, 5] }));
      // Rolled end edge
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: 8, fill: shadeHex(fill, -0.18), stroke: shadeHex(fill, -0.35), strokeWidth: 1, cornerRadius: 4 }));
    },

    plant(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh);
      const dark = shadeHex(fill, -0.28);
      const lite = shadeHex(fill, 0.24);
      // Terracotta rim + rich dark potting soil bed
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.52, fill: '#b86b4b', stroke: '#7c3f26', strokeWidth: 1.6, ...(ctx.shadow || {}) }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.41, fill: '#4a3222' }));
      // Layer 1: deep outer fronds
      for (let i = 0; i < 7; i++) {
        const deg = i * (360 / 7);
        const rad = (deg * Math.PI) / 180;
        add(new Konva.Ellipse({
          x: Math.cos(rad) * r * 0.46, y: Math.sin(rad) * r * 0.46,
          radiusX: r * 0.52, radiusY: r * 0.21, rotation: deg, fill: dark, stroke: '#1b4332', strokeWidth: 0.9,
        }));
      }
      // Layer 2: vibrant mid-leaves with center vein
      for (let i = 0; i < 5; i++) {
        const deg = i * 72 + 24;
        const rad = (deg * Math.PI) / 180;
        const lx = Math.cos(rad) * r * 0.34;
        const ly = Math.sin(rad) * r * 0.34;
        add(new Konva.Ellipse({ x: lx, y: ly, radiusX: r * 0.42, radiusY: r * 0.18, rotation: deg, fill, stroke: '#1b4332', strokeWidth: 0.8 }));
        add(new Konva.Line({ points: [0, 0, Math.cos(rad) * r * 0.64, Math.sin(rad) * r * 0.64], stroke: 'rgba(255,255,255,0.35)', strokeWidth: 0.8 }));
      }
      // Layer 3: sunlit young top shoots
      for (let i = 0; i < 3; i++) {
        const deg = i * 120 + 10;
        const rad = (deg * Math.PI) / 180;
        add(new Konva.Ellipse({
          x: Math.cos(rad) * r * 0.18, y: Math.sin(rad) * r * 0.18,
          radiusX: r * 0.28, radiusY: r * 0.12, rotation: deg, fill: lite,
        }));
      }
      add(new Konva.Circle({ x: 0, y: 0, radius: 2.2, fill: '#d9f99d' }));
    },

    lamp(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh);
      // Warm ambient light glow halo on floor
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 1.15, fill: 'rgba(253,224,71,0.16)' }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.82, fill: '#fef3c7', stroke: '#b45309', strokeWidth: 1.5, ...(ctx.shadow || {}) }));
      // Pleated linen shade spokes
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        add(new Konva.Line({ points: [Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], stroke: 'rgba(180,83,9,0.28)', strokeWidth: 0.9 }));
      }
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.25, fill: '#fbbf24', stroke: '#b45309', strokeWidth: 1 }));
    },

    fan(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh) * 0.88;
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill: 'rgba(241,245,249,0.85)', stroke: '#475569', strokeWidth: 1.8, ...(ctx.shadow || {}) }));
      // 5 translucent curved fan blades
      for (let i = 0; i < 5; i++) {
        const deg = i * 72;
        const rad = (deg * Math.PI) / 180;
        add(new Konva.Ellipse({ x: Math.cos(rad) * r * 0.42, y: Math.sin(rad) * r * 0.42, radiusX: r * 0.34, radiusY: r * 0.16, rotation: deg + 18, fill: '#94a3b8', opacity: 0.72 }));
      }
      // Protective wire grille center cap
      add(new Konva.Circle({ x: 0, y: 0, radius: r * 0.24, fill: '#cbd5e1', stroke: '#334155', strokeWidth: 1.1 }));
    },

    bin(add, w, h, hw, hh, fill, stroke, ctx) {
      const r = Math.min(hw, hh) * 0.82;
      add(new Konva.Rect({ x: -3.5, y: r - 2, width: 7, height: 4, fill: '#334155', cornerRadius: 1 }));
      add(new Konva.Circle({ x: 0, y: 0, radius: r, fill: '#94a3b8', stroke: '#334155', strokeWidth: 1.6, ...(ctx.shadow || {}) }));
      add(new Konva.Line({ points: [-r + 2, -2, r - 2, -2], stroke: '#e2e8f0', strokeWidth: 1.4 }));
    },

    fireplace(add, w, h, hw, hh, fill, stroke, ctx) {
      // Stone/brick hearth apron
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill: '#8b453c', stroke: '#3f1f1a', strokeWidth: 2, cornerRadius: 2, ...(ctx.shadow || {}) }));
      for (let x = -hw + 12; x < hw - 6; x += 14) {
        add(new Konva.Line({ points: [x, -hh, x, -hh + 8], stroke: '#d6ccc2', strokeWidth: 1.1, opacity: 0.55 }));
      }
      // Recessed dark firebox cavity
      add(new Konva.Rect({ x: -hw + 14, y: -hh + 6, width: w - 28, height: h - 10, fill: '#1c1917', stroke: '#57534e', strokeWidth: 1.4 }));
      // Stacked charred logs
      add(new Konva.Rect({ x: -16, y: 0, width: 32, height: 6, rotation: 8, fill: '#5c3a21', cornerRadius: 2 }));
      add(new Konva.Rect({ x: -14, y: -2, width: 28, height: 5.5, rotation: -12, fill: '#451a03', cornerRadius: 2 }));
      // Glowing ember flame core
      add(new Konva.Circle({ x: 0, y: 2, radius: 9, fill: 'rgba(249,115,22,0.75)' }));
      add(new Konva.Circle({ x: 0, y: 2, radius: 4.8, fill: '#fde047' }));
    },

    default(add, w, h, hw, hh, fill, stroke, ctx) {
      add(new Konva.Rect({ x: -hw, y: -hh, width: w, height: h, fill, stroke, strokeWidth: 1.8, cornerRadius: 4, ...(ctx.shadow || {}) }));
      add(new Konva.Rect({ x: -hw + 3, y: -hh + 3, width: w - 6, height: h - 6, stroke: 'rgba(255,255,255,0.4)', strokeWidth: 1, cornerRadius: 2 }));
    },
  };

  const DRAW_ALIAS = {
    rocking_chair: 'rocking',
    round_table: 'roundtable',
    teacher_desk: 'desk',
    student_desk: 'studentdesk',
    kitchen_sink: 'sink',
    ksink: 'sink',
    vanity: 'sink',
    roundrug: 'roundrug',
    play_mat: 'playmat',
    yoga_mat: 'yogamat',
    office_chair: 'swivel',
    bar_stool: 'stool',
    floor_lamp: 'lamp',
    trash_bin: 'bin',
    lab_bench: 'labbench',
    display_case: 'displaycase',
    weight_bench: 'weightbench',
    dumbbell_rack: 'dumbbells',
    clothing_rack: 'clothingrack',
    proj_screen: 'board',
    water_cooler: 'cooler',
    laundry_basket: 'basket',
    towel_rack: 'rack',
    gaming_desk: 'gamingdesk',
  };

  function getDrawer(drawKey) {
    const resolved = DRAW_ALIAS[drawKey] || drawKey;
    return ITEM_DRAWERS[resolved] || ITEM_DRAWERS.default;
  }

  /* ------------------------------------------------------------------
     5. MINIATURE SVG THUMBNAILS FOR CATALOG CARDS
  ------------------------------------------------------------------ */
  function getCatalogThumbSvg(item) {
    const c = item.color || '#94a3b8';
    const d = DRAW_ALIAS[item.draw] || item.draw;
    const s = '#1e293b';
    const inner = (() => {
      switch (d) {
        case 'sofa':
        case 'sectional':
          return `<rect x="3" y="4" width="34" height="18" rx="4" fill="${c}" stroke="${s}" stroke-width="1.6"/>
                  <rect x="6" y="6" width="28" height="6" rx="2" fill="rgba(0,0,0,.18)"/>
                  <rect x="4" y="8" width="4" height="12" rx="1.5" fill="rgba(255,255,255,.28)"/>
                  <rect x="32" y="8" width="4" height="12" rx="1.5" fill="rgba(255,255,255,.28)"/>`;
        case 'bed':
        case 'bunk':
        case 'crib':
          return `<rect x="8" y="2" width="24" height="22" rx="3" fill="#f8fafc" stroke="${s}" stroke-width="1.6"/>
                  <rect x="8" y="2" width="24" height="4" rx="1" fill="#475569"/>
                  <rect x="11" y="7" width="8" height="4.5" rx="1.5" fill="#fff" stroke="${s}" stroke-width=".9"/>
                  <rect x="21" y="7" width="8" height="4.5" rx="1.5" fill="#fff" stroke="${s}" stroke-width=".9"/>
                  <rect x="9.5" y="13" width="21" height="10" rx="1.5" fill="${c}" stroke="${s}" stroke-width=".9"/>`;
        case 'roundtable':
        case 'roundrug':
        case 'beanbag':
        case 'stool':
          return `<circle cx="20" cy="13" r="10" fill="${c}" stroke="${s}" stroke-width="1.6"/>
                  <circle cx="20" cy="13" r="6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        case 'plant':
          return `<circle cx="20" cy="13" r="5" fill="#b86b4b" stroke="${s}" stroke-width="1.2"/>
                  <ellipse cx="20" cy="6" rx="3" ry="5.5" fill="${c}" stroke="#1b4332" stroke-width=".8"/>
                  <ellipse cx="27" cy="13" rx="5.5" ry="3" fill="${c}" stroke="#1b4332" stroke-width=".8"/>
                  <ellipse cx="13" cy="13" rx="5.5" ry="3" fill="${c}" stroke="#1b4332" stroke-width=".8"/>
                  <ellipse cx="20" cy="20" rx="3" ry="5" fill="${c}" stroke="#1b4332" stroke-width=".8"/>`;
        case 'car':
          return `<rect x="11" y="2" width="18" height="22" rx="6" fill="${c}" stroke="${s}" stroke-width="1.6"/>
                  <rect x="13" y="6" width="14" height="4.5" rx="1.5" fill="#0f172a"/>
                  <rect x="13.5" y="15.5" width="13" height="3.5" rx="1.2" fill="#0f172a"/>`;
        case 'stove':
          return `<rect x="7" y="3" width="26" height="20" rx="2.5" fill="#cbd5e1" stroke="${s}" stroke-width="1.6"/>
                  <circle cx="14" cy="9" r="3" fill="#0f172a"/><circle cx="26" cy="9" r="3" fill="#0f172a"/>
                  <circle cx="14" cy="17" r="3" fill="#0f172a"/><circle cx="26" cy="17" r="3" fill="#0f172a"/>`;
        case 'piano':
          return `<rect x="5" y="4" width="30" height="18" rx="2.5" fill="#1e293b" stroke="#020617" stroke-width="1.5"/>
                  <rect x="7" y="15" width="26" height="5.5" fill="#fff"/>
                  <rect x="10" y="15" width="2" height="3.2" fill="#0f172a"/><rect x="15" y="15" width="2" height="3.2" fill="#0f172a"/>
                  <rect x="22" y="15" width="2" height="3.2" fill="#0f172a"/><rect x="27" y="15" width="2" height="3.2" fill="#0f172a"/>`;
        case 'desk':
        case 'gamingdesk':
          return `<rect x="5" y="4" width="30" height="18" rx="2.5" fill="${c}" stroke="${s}" stroke-width="1.5"/>
                  <rect x="12" y="6" width="16" height="3" rx="1" fill="#0f172a" stroke="#38bdf8" stroke-width=".7"/>
                  <rect x="14" y="12" width="12" height="4" rx="1" fill="#f1f5f9"/>`;
        case 'toilet':
          return `<rect x="13" y="2" width="14" height="6" rx="1.5" fill="#f8fafc" stroke="${s}" stroke-width="1.3"/>
                  <ellipse cx="20" cy="15.5" rx="6.5" ry="7.5" fill="#fff" stroke="${s}" stroke-width="1.3"/>
                  <ellipse cx="20" cy="16" rx="3.8" ry="4.8" fill="#dbeafe"/>`;
        case 'bathtub':
          return `<rect x="4" y="4" width="32" height="18" rx="5" fill="#f8fafc" stroke="${s}" stroke-width="1.5"/>
                  <rect x="8" y="8" width="24" height="10" rx="5" fill="#dbeafe" stroke="#64748b" stroke-width="1"/>`;
        case 'sink':
          return `<rect x="6" y="4" width="28" height="18" rx="2.5" fill="#e2e8f0" stroke="${s}" stroke-width="1.5"/>
                  <ellipse cx="20" cy="14" rx="7" ry="5" fill="#bae6fd" stroke="#475569" stroke-width="1"/>`;
        case 'rug':
        case 'playmat':
        case 'yogamat':
          return `<rect x="4" y="4" width="32" height="18" rx="2" fill="${c}" stroke="${s}" stroke-width="1.2"/>
                  <rect x="8" y="8" width="24" height="10" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        case 'bookshelf':
          return `<rect x="5" y="7" width="30" height="12" rx="1.5" fill="${c}" stroke="${s}" stroke-width="1.4"/>
                  <rect x="8" y="9" width="4" height="8" fill="#e07a5f"/><rect x="13" y="9" width="3" height="8" fill="#3d5a80"/>
                  <rect x="17" y="9" width="4" height="8" fill="#81b29a"/><rect x="22" y="9" width="4" height="8" fill="#f2cc8f"/>
                  <rect x="27" y="9" width="4" height="8" fill="#b5838d"/>`;
        case 'chair':
        case 'swivel':
        case 'armchair':
          return `<rect x="11" y="5" width="18" height="16" rx="4" fill="${c}" stroke="${s}" stroke-width="1.5"/>
                  <rect x="12" y="5" width="16" height="5" rx="2" fill="rgba(0,0,0,.22)"/>`;
        default:
          return `<rect x="6" y="4" width="28" height="18" rx="3.5" fill="${c}" stroke="${s}" stroke-width="1.6"/>
                  <rect x="9" y="7" width="22" height="12" rx="2" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1"/>`;
      }
    })();
    return `<svg width="40" height="26" viewBox="0 0 40 26" aria-hidden="true">${inner}</svg>`;
  }

  window.RoomForgeAssets = {
    FLOOR_PAINTERS,
    ITEM_DRAWERS,
    DRAW_ALIAS,
    getDrawer,
    getCatalogThumbSvg,
    shadeHex,
    rgba,
    makeShadowOpts,
  };
})();
