/* Happy House — Konva Theme Palette Resolver, Color Helpers & Expressive Buddy Factory */
window.HappyHouseKonvaArt = (function () {
  'use strict';

  const { BUDDY_COLORS } = window.HappyHouseConfig;

  function parseRgb(raw, fallback) {
    if (!raw) return fallback;
    const s = String(raw).trim();
    if (s.startsWith('#')) {
      let hex = s.slice(1);
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
      const n = parseInt(hex, 16);
      if (!Number.isFinite(n)) return fallback;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (m) return [Math.round(Number(m[1])), Math.round(Number(m[2])), Math.round(Number(m[3]))];
    const parts = s.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every(Number.isFinite)) {
      return [Math.round(parts[0]), Math.round(parts[1]), Math.round(parts[2])];
    }
    return fallback;
  }

  function rgbStr(rgb, alpha = 1) {
    const r = Math.max(0, Math.min(255, Math.round(rgb[0])));
    const g = Math.max(0, Math.min(255, Math.round(rgb[1])));
    const b = Math.max(0, Math.min(255, Math.round(rgb[2])));
    return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
  }

  function mix(c1, c2, t) {
    const a = Array.isArray(c1) ? c1 : parseRgb(c1, [128, 128, 128]);
    const b = Array.isArray(c2) ? c2 : parseRgb(c2, [128, 128, 128]);
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function rgba(color, alpha) {
    return rgbStr(Array.isArray(color) ? color : parseRgb(color, [0, 0, 0]), alpha);
  }

  function darken(color, t = 0.2) {
    return rgbStr(mix(color, [18, 16, 22], t));
  }

  function lighten(color, t = 0.22) {
    return rgbStr(mix(color, [255, 252, 245], t));
  }

  function readThemePalette() {
    const cs = getComputedStyle(document.documentElement);
    const get = (k, fb) => cs.getPropertyValue(k).trim() || fb;
    const isDark = document.documentElement.classList.contains('dark');

    const lineRgb = parseRgb(get('--border-primary', get('--line', '#1B3168')), [27, 49, 104]);
    const lineMutedRgb = parseRgb(get('--border-secondary', get('--line-muted', '#DED6C6')), [222, 214, 198]);
    const cardRgb = parseRgb(get('--surface-card', '#FFFFFF'), [255, 255, 255]);
    const surfaceRgb = parseRgb(get('--bg-tertiary', '#EFE9DC'), [239, 233, 220]);
    const canvasRgb = parseRgb(get('--bg-primary', '#FAF7F0'), [250, 247, 240]);
    const inkRgb = parseRgb(get('--text-primary', '#152039'), [21, 32, 57]);
    const inkMutedRgb = parseRgb(get('--text-secondary', '#4B5873'), [75, 88, 115]);
    const shadowRgb = parseRgb(get('--shadow-color', '#1B3168'), lineRgb);

    const pinkRgb = parseRgb(get('--color-pink', '#C2512C'), [194, 81, 44]);
    const orangeRgb = parseRgb(get('--color-orange', '#A85C22'), [168, 92, 34]);
    const greenRgb = parseRgb(get('--color-green', '#E5A229'), [229, 162, 41]);
    const blueRgb = parseRgb(get('--color-blue', '#26468F'), [38, 70, 143]);

    const onPink = get('--on-pink', '#FFFFFF');
    const onOrange = get('--on-orange', '#FFFFFF');
    const onGreen = get('--on-green', '#152039');
    const onBlue = get('--on-blue', '#FFFFFF');

    // Cozy warm wood derived gently from surface + orange
    const woodBase = isDark ? mix(surfaceRgb, [92, 62, 42], 0.55) : mix([214, 174, 126], surfaceRgb, 0.32);
    const woodLight = isDark ? mix(woodBase, [245, 222, 188], 0.14) : mix(woodBase, [255, 245, 225], 0.36);
    const woodDark = isDark ? mix(woodBase, [15, 14, 18], 0.35) : mix(woodBase, [110, 72, 38], 0.35);
    const wallWarm = isDark ? mix(cardRgb, [28, 36, 56], 0.25) : mix(cardRgb, [255, 248, 232], 0.55);
    const wallLoft = isDark ? mix(cardRgb, [36, 44, 68], 0.25) : mix(cardRgb, [255, 244, 222], 0.42);
    const wainscot = isDark ? mix(surfaceRgb, woodBase, 0.28) : mix(surfaceRgb, [238, 224, 198], 0.45);

    return {
      isDark,
      line: rgbStr(lineRgb),
      lineRgb,
      lineMuted: rgbStr(lineMutedRgb),
      shadow: rgbStr(shadowRgb),
      shadowRgb,
      card: rgbStr(cardRgb),
      cardRgb,
      surface: rgbStr(surfaceRgb),
      surfaceRgb,
      canvas: rgbStr(canvasRgb),
      ink: rgbStr(inkRgb),
      inkMuted: rgbStr(inkMutedRgb),
      pink: rgbStr(pinkRgb),
      pinkRgb,
      orange: rgbStr(orangeRgb),
      orangeRgb,
      green: rgbStr(greenRgb),
      greenRgb,
      blue: rgbStr(blueRgb),
      blueRgb,
      onPink,
      onOrange,
      onGreen,
      onBlue,
      wood: rgbStr(woodBase),
      woodLight: rgbStr(woodLight),
      woodDark: rgbStr(woodDark),
      wallWarm: rgbStr(wallWarm),
      wallLoft: rgbStr(wallLoft),
      wainscot: rgbStr(wainscot),
      roofLight: rgbStr(mix(pinkRgb, [255, 245, 235], isDark ? 0.14 : 0.22)),
      roofDark: rgbStr(mix(pinkRgb, [20, 14, 20], 0.24)),
      gableLight: rgbStr(mix(greenRgb, [255, 250, 235], isDark ? 0.1 : 0.18)),
      gableDark: rgbStr(mix(greenRgb, [20, 18, 12], 0.18)),
      trimLight: rgbStr(mix(orangeRgb, [255, 245, 225], isDark ? 0.12 : 0.2)),
      trimDark: rgbStr(mix(orangeRgb, [30, 18, 10], 0.2)),
      sofaLight: rgbStr(mix(greenRgb, [255, 255, 248], isDark ? 0.08 : 0.18)),
      sofaDark: rgbStr(mix(greenRgb, [20, 26, 20], 0.24)),
      fenceFill: isDark ? rgbStr(mix(surfaceRgb, [200, 212, 226], 0.28)) : '#FDFBF6',
      fenceShade: isDark ? rgbStr(mix(surfaceRgb, [14, 18, 28], 0.2)) : '#E9E2D4',
      grassLight: isDark ? '#255240' : '#8CE29E',
      grassMid: isDark ? '#1D4233' : '#6FD184',
      grassFront: isDark ? '#173528' : '#58BE6F',
      grassShade: isDark ? '#11291F' : '#45A95D',
      stoneLight: isDark ? '#546175' : '#EAE4D7',
      stoneDark: isDark ? '#3B4556' : '#CFC7B8',
      gold: '#FDE047',
      goldWarm: '#FBBF24',
      cheek: '#FB7185'
    };
  }

  function getWeatherSkyColors(weather, isDark) {
    if (weather === 'rainy') {
      return isDark
        ? { top: '#0B1324', mid: '#18263B', bot: '#293B50', cloud: '#4E6075', cloudShade: '#364659', windowTop: '#162436', windowBot: '#293E57', hillBack: '#1B3430', hillMid: '#152B27', hillFront: '#102420' }
        : { top: '#5B7692', mid: '#7E98B0', bot: '#B9CBD6', cloud: '#DDE6EE', cloudShade: '#B2C3D1', windowTop: '#647E96', windowBot: '#99B2C4', hillBack: '#6E9A8A', hillMid: '#588675', hillFront: '#467362' };
    }
    if (weather === 'breezy') {
      return isDark
        ? { top: '#0E243B', mid: '#1A3E5C', bot: '#2E566E', cloud: '#8BA5BD', cloudShade: '#5D7791', windowTop: '#1A3A59', windowBot: '#2D5978', hillBack: '#204A3B', hillMid: '#193C30', hillFront: '#143227' }
        : { top: '#5BBFE8', mid: '#A8E2FA', bot: '#E7F8FF', cloud: '#F8FBFF', cloudShade: '#D3E5F2', windowTop: '#76CAF0', windowBot: '#C9ECFC', hillBack: '#83D9A3', hillMid: '#64C783', hillFront: '#4FB46D' };
    }
    // Sunny (default)
    return isDark
      ? { top: '#11223F', mid: '#1E3C66', bot: '#3A4F73', cloud: '#94A9C4', cloudShade: '#627896', windowTop: '#1A3256', windowBot: '#334E73', hillBack: '#234D3C', hillMid: '#1C4031', hillFront: '#163327' }
      : { top: '#64C9F7', mid: '#B9ECFF', bot: '#FFF5D1', cloud: '#FFFFFF', cloudShade: '#DCEBF5', windowTop: '#8BD9FA', windowBot: '#FFF3CC', hillBack: '#94E6A2', hillMid: '#6ED484', hillFront: '#56BF6E' };
  }

  // Helper: 5-point star polygon vertices around (cx, cy)
  function starPoints(cx, cy, outerR, innerR, points = 5) {
    const pts = [];
    const step = Math.PI / points;
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = i * step - Math.PI / 2;
      pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    return pts;
  }

  // Helper: 4-point sparkle diamond path
  function drawDiamondStar(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.closePath();
  }

  // Draw species ears / crest / sprout / horns onto the buddy head
  function addSpeciesTop(group, sp, p, ink) {
    switch (sp) {
      case 'bear':
        [28, 72].forEach(ex => {
          group.add(new Konva.Circle({ x: ex, y: 24, radius: 11.2, fill: p.body, stroke: ink, strokeWidth: 3.1 }));
          group.add(new Konva.Circle({ x: ex, y: 24, radius: 5.2, fill: p.belly }));
        });
        break;
      case 'bunny':
        group.add(new Konva.Ellipse({ x: 36, y: 17, radiusX: 7.4, radiusY: 15.5, rotation: -11, fill: p.body, stroke: ink, strokeWidth: 3.1 }));
        group.add(new Konva.Ellipse({ x: 36, y: 17, radiusX: 3.2, radiusY: 9.2, rotation: -11, fill: p.belly }));
        group.add(new Konva.Ellipse({ x: 64, y: 17, radiusX: 7.4, radiusY: 15.5, rotation: 11, fill: p.body, stroke: ink, strokeWidth: 3.1 }));
        group.add(new Konva.Ellipse({ x: 64, y: 17, radiusX: 3.2, radiusY: 9.2, rotation: 11, fill: p.belly }));
        break;
      case 'sprout':
        group.add(new Konva.Line({ points: [50, 27, 50, 12], stroke: ink, strokeWidth: 3.3, lineCap: 'round' }));
        group.add(new Konva.Path({ data: 'M50 16 Q32 3 28 16 Q39 25 50 16 Z', fill: '#4ADE80', stroke: ink, strokeWidth: 2.7, lineJoin: 'round' }));
        group.add(new Konva.Path({ data: 'M50 14 Q68 1 72 14 Q61 23 50 14 Z', fill: '#86EFAC', stroke: ink, strokeWidth: 2.7, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [47, 15, 34, 13], stroke: '#15803D', strokeWidth: 1.4, opacity: 0.65 }));
        group.add(new Konva.Line({ points: [53, 13, 66, 11], stroke: '#15803D', strokeWidth: 1.4, opacity: 0.65 }));
        break;
      case 'dino':
        group.add(new Konva.Line({ points: [35, 28, 42, 10, 49, 25], closed: true, fill: p.accent, stroke: ink, strokeWidth: 2.9, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [48, 25, 56, 8, 63, 26], closed: true, fill: p.accent, stroke: ink, strokeWidth: 2.9, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [60, 28, 70, 14, 73, 33], closed: true, fill: p.accent, stroke: ink, strokeWidth: 2.9, lineJoin: 'round' }));
        break;
      case 'star':
        group.add(new Konva.Line({ points: [50, 26, 50, 14], stroke: ink, strokeWidth: 3.1 }));
        group.add(new Konva.Line({ points: starPoints(50, 13, 10.5, 4.6, 5), closed: true, fill: '#FDE047', stroke: ink, strokeWidth: 2.4, lineJoin: 'round' }));
        group.add(new Konva.Circle({ x: 47, y: 11, radius: 1.8, fill: '#FFFFFF', opacity: 0.85 }));
        break;
      case 'frog':
        [34, 66].forEach(ex => {
          group.add(new Konva.Circle({ x: ex, y: 27, radius: 10.2, fill: p.body, stroke: ink, strokeWidth: 3.1 }));
          group.add(new Konva.Arc({ x: ex, y: 27, innerRadius: 5, outerRadius: 7.5, angle: 120, rotation: 210, fill: '#FFFFFF', opacity: 0.35 }));
        });
        break;
      case 'owl':
        group.add(new Konva.Line({ points: [23, 31, 19, 13, 39, 24], closed: true, fill: p.accent, stroke: ink, strokeWidth: 2.9, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [77, 31, 81, 13, 61, 24], closed: true, fill: p.accent, stroke: ink, strokeWidth: 2.9, lineJoin: 'round' }));
        break;
      default: // cat
        group.add(new Konva.Line({ points: [24, 38, 22, 11, 42, 26], closed: true, fill: p.body, stroke: ink, strokeWidth: 3.1, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [26.5, 33, 25.5, 18.5, 37, 27], closed: true, fill: p.belly }));
        group.add(new Konva.Line({ points: [76, 38, 78, 11, 58, 26], closed: true, fill: p.body, stroke: ink, strokeWidth: 3.1, lineJoin: 'round' }));
        group.add(new Konva.Line({ points: [73.5, 33, 74.5, 18.5, 63, 27], closed: true, fill: p.belly }));
        break;
    }
  }

  function addAccessory(group, acc, ink, pal) {
    switch (acc) {
      case 'party-hat': {
        const g = new Konva.Group({ y: -3 });
        g.add(new Konva.Line({ points: [35, 29, 50, 2, 65, 29], closed: true, fill: pal.pink, stroke: ink, strokeWidth: 2.6, lineJoin: 'round' }));
        g.add(new Konva.Line({ points: [41, 20, 59, 20], stroke: '#FDE047', strokeWidth: 3, lineCap: 'round' }));
        g.add(new Konva.Line({ points: [45, 12, 55, 12], stroke: '#FFFFFF', strokeWidth: 2, opacity: 0.75, lineCap: 'round' }));
        g.add(new Konva.Circle({ x: 50, y: 2, radius: 4.5, fill: '#FDE047', stroke: ink, strokeWidth: 2 }));
        group.add(g);
        break;
      }
      case 'bow': {
        const g = new Konva.Group({ x: 65, y: 24, rotation: 14 });
        g.add(new Konva.Path({ data: 'M0 0 C-10 -9 -12 8 0 2 Z', fill: pal.pink, stroke: ink, strokeWidth: 2.2, lineJoin: 'round' }));
        g.add(new Konva.Path({ data: 'M0 0 C10 -9 12 8 0 2 Z', fill: pal.pink, stroke: ink, strokeWidth: 2.2, lineJoin: 'round' }));
        g.add(new Konva.Circle({ x: 0, y: 1, radius: 3.1, fill: '#FDE047', stroke: ink, strokeWidth: 1.8 }));
        group.add(g);
        break;
      }
      case 'crown': {
        const g = new Konva.Group({ y: -2 });
        g.add(new Konva.Line({ points: [34, 27, 36, 11, 44, 20, 50, 8, 56, 20, 64, 11, 66, 27], closed: true, fill: '#FDE047', stroke: ink, strokeWidth: 2.5, lineJoin: 'round' }));
        g.add(new Konva.Circle({ x: 50, y: 21, radius: 2.4, fill: pal.pink }));
        g.add(new Konva.Circle({ x: 41, y: 22, radius: 1.7, fill: pal.blue }));
        g.add(new Konva.Circle({ x: 59, y: 22, radius: 1.7, fill: pal.blue }));
        group.add(g);
        break;
      }
      case 'glasses': {
        const g = new Konva.Group();
        [39, 61].forEach(gx => {
          g.add(new Konva.Circle({ x: gx, y: 49, radius: 9.2, fill: 'rgba(255,255,255,0.28)', stroke: ink, strokeWidth: 2.5 }));
          g.add(new Konva.Line({ points: [gx - 4.5, 45, gx - 1, 42.5], stroke: '#FFFFFF', strokeWidth: 1.8, lineCap: 'round', opacity: 0.75 }));
        });
        g.add(new Konva.Line({ points: [48.2, 49, 51.8, 49], stroke: ink, strokeWidth: 2.5 }));
        group.add(g);
        break;
      }
      case 'scarf': {
        const g = new Konva.Group();
        g.add(new Konva.Path({ data: 'M27 65 Q50 72 73 65 L71 74 Q50 80 29 74 Z', fill: pal.orange, stroke: ink, strokeWidth: 2.4, lineJoin: 'round' }));
        g.add(new Konva.Line({ points: [34, 70, 66, 70], stroke: '#FEF08A', strokeWidth: 1.6, dash: [5, 5], opacity: 0.85 }));
        const tail = new Konva.Group({ x: 56, y: 71, name: 'scarfTail' });
        tail.add(new Konva.Path({ data: 'M0 0 L8 13 L-2 12 L-4 1 Z', fill: pal.orange, stroke: ink, strokeWidth: 2.2, lineJoin: 'round' }));
        tail.add(new Konva.Line({ points: [0, 7, 5, 8], stroke: '#FEF08A', strokeWidth: 1.8 }));
        g.add(tail);
        group.add(g);
        break;
      }
      case 'leaf': {
        const g = new Konva.Group({ x: 64, y: 21, rotation: -18 });
        g.add(new Konva.Path({ data: 'M0 7 Q9 -7 18 2 Q8 13 0 7 Z', fill: '#4ADE80', stroke: ink, strokeWidth: 2.1, lineJoin: 'round' }));
        g.add(new Konva.Line({ points: [1, 7, 14, 3], stroke: '#166534', strokeWidth: 1.3 }));
        group.add(g);
        break;
      }
      default:
        break;
    }
  }

  function addMoodArms(parent, mood, p, ink) {
    const leftPivot = new Konva.Group({ x: 24, y: 55, name: 'armL' });
    const rightPivot = new Konva.Group({ x: 76, y: 55, name: 'armR' });

    const buildArm = (pivot, pts) => {
      pivot.add(new Konva.Shape({
        sceneFunc: (ctx, shape) => {
          ctx.beginPath();
          ctx.moveTo(pts[0], pts[1]);
          ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
          ctx.lineCap = 'round';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 7.4;
          ctx.stroke();
          ctx.strokeStyle = p.body;
          ctx.lineWidth = 3.4;
          ctx.stroke();
        }
      }));
    };

    if (mood === 'happy') {
      buildArm(leftPivot, [0, 0, -14, -13, -9, -22]);
      buildArm(rightPivot, [0, 0, 14, -13, 9, -22]);
    } else if (mood === 'yard') {
      buildArm(leftPivot, [0, 3, -9, 9, -6, 17]);
      buildArm(rightPivot, [0, 3, 9, 9, 6, 17]);
    } else {
      buildArm(leftPivot, [0, 5, -6, 13, 2, 16]);
      buildArm(rightPivot, [0, 5, 6, 13, -2, 16]);
    }

    parent.add(leftPivot);
    parent.add(rightPivot);
  }

  function addMoodFace(parent, mood, ink) {
    const eyes = new Konva.Group({ x: 50, y: 49, name: 'eyes' });
    if (mood === 'happy') {
      eyes.add(new Konva.Path({ x: -50, y: -49, data: 'M34 49 Q39 41.5 44 49', stroke: ink, strokeWidth: 3.3, lineCap: 'round' }));
      eyes.add(new Konva.Path({ x: -50, y: -49, data: 'M56 49 Q61 41.5 66 49', stroke: ink, strokeWidth: 3.3, lineCap: 'round' }));
      parent.add(new Konva.Ellipse({ x: 32, y: 56, radiusX: 4.8, radiusY: 3, fill: '#FB7185', opacity: 0.72 }));
      parent.add(new Konva.Ellipse({ x: 68, y: 56, radiusX: 4.8, radiusY: 3, fill: '#FB7185', opacity: 0.72 }));
      parent.add(new Konva.Path({ data: 'M40.5 55 Q50 68 59.5 55 Z', fill: '#FB7185', stroke: ink, strokeWidth: 2.5, lineJoin: 'round' }));
      parent.add(new Konva.Path({ data: 'M43 56 Q50 58.6 57 56', stroke: '#FFFFFF', strokeWidth: 2, lineCap: 'round' }));
      parent.add(new Konva.Arc({ x: 50, y: 61, innerRadius: 0, outerRadius: 4.2, angle: 180, rotation: 0, fill: '#F43F5E', opacity: 0.55 }));
    } else if (mood === 'yard') {
      [-11, 11].forEach(ox => {
        eyes.add(new Konva.Circle({ x: ox, y: 0, radius: 4.4, fill: ink }));
        eyes.add(new Konva.Circle({ x: ox - 1.4, y: -1.5, radius: 1.5, fill: '#FFFFFF' }));
        eyes.add(new Konva.Circle({ x: ox + 1.2, y: 1.3, radius: 0.7, fill: '#FFFFFF', opacity: 0.7 }));
      });
      parent.add(new Konva.Ellipse({ x: 32, y: 56, radiusX: 4.2, radiusY: 2.6, fill: '#FB7185', opacity: 0.48 }));
      parent.add(new Konva.Ellipse({ x: 68, y: 56, radiusX: 4.2, radiusY: 2.6, fill: '#FB7185', opacity: 0.48 }));
      parent.add(new Konva.Path({ data: 'M44 56 Q50 61.5 56 56', stroke: ink, strokeWidth: 2.8, lineCap: 'round' }));
    } else {
      eyes.add(new Konva.Path({ x: -50, y: -49, data: 'M34 50 Q39 54.5 44 50', stroke: ink, strokeWidth: 3.1, lineCap: 'round' }));
      eyes.add(new Konva.Path({ x: -50, y: -49, data: 'M56 50 Q61 54.5 66 50', stroke: ink, strokeWidth: 3.1, lineCap: 'round' }));
      parent.add(new Konva.Ellipse({ x: 33, y: 55, radiusX: 3.8, radiusY: 2.2, fill: '#FB7185', opacity: 0.38 }));
      parent.add(new Konva.Ellipse({ x: 67, y: 55, radiusX: 3.8, radiusY: 2.2, fill: '#FB7185', opacity: 0.38 }));
      parent.add(new Konva.Circle({ x: 50, y: 59, radius: 2.5, fill: ink }));
    }
    parent.add(eyes);
  }

  /**
   * Builds a rich Konva.Group for a student buddy centered on its feet anchor (0, 0).
   * Logical character drawing box spans roughly [-50, 50] x [-92, 8] before scaling.
   */
  function createBuddyGroup(student, pal, buddySize, stampsMeta) {
    const mood = student.zone === 'house' ? 'happy' : (student.zone === 'recharge' ? 'recharge' : 'yard');
    const p = BUDDY_COLORS[(student.colorIdx || 0) % BUDDY_COLORS.length];
    const ink = pal.line;
    const scale = buddySize / 92;
    const acc = student.accessory || 'none';
    const isBehindHat = acc === 'party-hat' || acc === 'crown';

    const root = new Konva.Group({ name: 'buddyRoot' });

    // Soft ground contact shadow (stays grounded during hops!)
    const shadow = new Konva.Ellipse({
      x: 0,
      y: -1,
      radiusX: 25 * scale,
      radiusY: 6.2 * scale,
      fill: rgba(pal.shadowRgb, pal.isDark ? 0.45 : 0.2),
      name: 'groundShadow'
    });
    root.add(shadow);

    // Lantern Countdown Ring behind body when in Calm Corner
    let lanternRing = null;
    let lanternHalo = null;
    let timerPill = null;
    let timerText = null;
    if (mood === 'recharge') {
      const r = 43 * scale;
      lanternHalo = new Konva.Circle({
        x: 0,
        y: -41 * scale,
        radius: r + 5 * scale,
        fill: rgba(pal.greenRgb, 0),
        name: 'lanternHalo'
      });
      root.add(lanternHalo);

      const track = new Konva.Circle({
        x: 0,
        y: -41 * scale,
        radius: r,
        stroke: pal.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.88)',
        strokeWidth: 5.5,
        name: 'lanternTrack'
      });
      root.add(track);

      lanternRing = new Konva.Arc({
        x: 0,
        y: -41 * scale,
        innerRadius: r - 2.6,
        outerRadius: r + 2.6,
        angle: 10,
        rotation: -90,
        fill: pal.pink,
        name: 'lanternProgress'
      });
      root.add(lanternRing);
    }

    // Animated body rig (pivoted at feet (50, 91) in local 100x100 space)
    const bodyRig = new Konva.Group({
      x: 0,
      y: 0,
      offsetX: 50,
      offsetY: 91,
      scaleX: scale,
      scaleY: scale,
      name: 'bodyRig'
    });

    // Little feet
    bodyRig.add(new Konva.Ellipse({ x: 38, y: 84, radiusX: 7.8, radiusY: 5.2, fill: p.accent, stroke: ink, strokeWidth: 3 }));
    bodyRig.add(new Konva.Ellipse({ x: 62, y: 84, radiusX: 7.8, radiusY: 5.2, fill: p.accent, stroke: ink, strokeWidth: 3 }));

    addMoodArms(bodyRig, mood, p, ink);
    addSpeciesTop(bodyRig, student.species || 'cat', p, ink);
    if (isBehindHat) addAccessory(bodyRig, acc, ink, pal);

    // Chubby rounded torso with crisp ink border
    bodyRig.add(new Konva.Rect({
      x: 22,
      y: 25,
      width: 56,
      height: 58,
      cornerRadius: 27,
      fillLinearGradientStartPoint: { x: 26, y: 24 },
      fillLinearGradientEndPoint: { x: 74, y: 84 },
      fillLinearGradientColorStops: [0, lighten(p.body, 0.2), 0.55, p.body, 1, darken(p.body, 0.08)],
      stroke: ink,
      strokeWidth: 3.4
    }));

    // Glossy soft highlight arc on forehead
    bodyRig.add(new Konva.Arc({
      x: 38,
      y: 38,
      innerRadius: 7,
      outerRadius: 11,
      angle: 68,
      rotation: 205,
      fill: '#FFFFFF',
      opacity: 0.42
    }));

    // Soft belly patch
    bodyRig.add(new Konva.Ellipse({ x: 50, y: 70, radiusX: 16.5, radiusY: 11.2, fill: p.belly, opacity: 0.96 }));

    addMoodFace(bodyRig, mood, ink);
    if (!isBehindHat) addAccessory(bodyRig, acc, ink, pal);
    root.add(bodyRig);

    // Timer pill bottom-right in Calm Corner
    if (mood === 'recharge') {
      timerPill = new Konva.Group({ x: 26 * scale, y: -14 * scale, name: 'timerPill' });
      const bg = new Konva.Rect({ x: -20, y: -9, width: 40, height: 18, cornerRadius: 7, fill: pal.orange, stroke: ink, strokeWidth: 1.8, name: 'timerBg' });
      timerText = new Konva.Text({
        x: -20, y: -5.5, width: 40, align: 'center',
        text: '60s',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 9.5,
        fontStyle: 'bold',
        fill: pal.onOrange,
        name: 'timerText'
      });
      timerPill.add(bg, timerText);
      root.add(timerPill);
    }

    // Spotlight ring (triggered by Call Next)
    const spotlight = new Konva.Ring({
      x: 0,
      y: -44 * scale,
      innerRadius: 44 * scale,
      outerRadius: 50 * scale,
      fill: pal.gold,
      opacity: 0,
      name: 'spotlightRing'
    });
    root.add(spotlight);

    // Crisp Cheer Star Pill (top-right when cheers > 0)
    const cheers = student.cheers || 0;
    const starGroup = new Konva.Group({
      x: 34 * scale,
      y: -74 * scale,
      visible: cheers > 0,
      name: 'starPill'
    });
    const starLabel = new Konva.Text({
      text: `★ ${cheers}`,
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: 9.5,
      fontStyle: 'bold',
      fill: pal.onOrange,
      padding: 0,
      name: 'starText'
    });
    const starW = Math.max(28, starLabel.width() + 10);
    starGroup.add(new Konva.Rect({
      x: -starW / 2 + 1.5, y: -7.5, width: starW, height: 16, cornerRadius: 99,
      fill: pal.shadow, opacity: 0.9, name: 'starShadow'
    }));
    starGroup.add(new Konva.Rect({
      x: -starW / 2, y: -9, width: starW, height: 16, cornerRadius: 99,
      fill: pal.orange, stroke: ink, strokeWidth: 1.8, name: 'starBg'
    }));
    starLabel.position({ x: -starW / 2, y: -5.5 });
    starLabel.width(starW);
    starLabel.align('center');
    starGroup.add(starLabel);
    root.add(starGroup);

    // Soft-Brutalism Pill Name Tag anchored cleanly below feet
    const fontSize = Math.max(9.5, Math.min(12, Math.round(buddySize * 0.175)));
    const rawName = String(student.name || 'Student');
    const displayName = rawName.length > 10 ? rawName.slice(0, 9) + '…' : rawName;
    const nameMeasure = new Konva.Text({
      text: displayName,
      fontFamily: 'Fredoka, sans-serif',
      fontSize,
      fontStyle: '700',
      fill: pal.ink
    });
    const pillW = Math.max(38, Math.min(96, Math.ceil(nameMeasure.width() + 16)));
    const pillH = Math.round(fontSize + 7);
    const pillY = 1;

    const nameGroup = new Konva.Group({ y: pillY, name: 'nameTag' });
    nameGroup.add(new Konva.Rect({
      x: -pillW / 2 + 1.5, y: 1.5, width: pillW, height: pillH, cornerRadius: 99, fill: pal.shadow
    }));
    nameGroup.add(new Konva.Rect({
      x: -pillW / 2, y: 0, width: pillW, height: pillH, cornerRadius: 99, fill: pal.card, stroke: ink, strokeWidth: 2
    }));
    nameMeasure.position({ x: -pillW / 2, y: Math.round((pillH - fontSize) / 2) - 0.5 });
    nameMeasure.width(pillW);
    nameMeasure.align('center');
    nameGroup.add(nameMeasure);
    root.add(nameGroup);

    // Earned stamp emoji row beneath name tag
    const stamps = student.stamps || {};
    const icons = [];
    for (let i = 0; i < stampsMeta.length; i++) {
      const st = stampsMeta[i];
      if ((stamps[st.id] || 0) > 0) icons.push(st.emoji);
    }
    if (icons.length > 0) {
      const rowText = new Konva.Text({
        x: -44,
        y: pillY + pillH + 2,
        width: 88,
        align: 'center',
        text: icons.join(''),
        fontSize: 10,
        name: 'stampRow'
      });
      root.add(rowText);
    }

    return {
      root,
      bodyRig,
      shadow,
      spotlight,
      lanternRing,
      lanternHalo,
      timerPill,
      timerText,
      starGroup,
      starLabel,
      mood,
      scale,
      phase: ((student.colorIdx || 0) * 1.15 + (rawName.charCodeAt(0) || 0) * 0.37) % (Math.PI * 2)
    };
  }

  return {
    parseRgb,
    rgbStr,
    mix,
    rgba,
    darken,
    lighten,
    readThemePalette,
    getWeatherSkyColors,
    starPoints,
    drawDiamondStar,
    createBuddyGroup
  };
})();
