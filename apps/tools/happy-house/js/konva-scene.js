/* Happy House — Full-Viewport Konva.js Living Diorama Scene Engine */
window.HappyHouseScene = (function () {
  'use strict';

  const C = window.HappyHouseConfig;
  const K = window.HappyHouseKonvaArt;

  const REDUCED_MOTION = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // =========================================================
  // UNIFIED RESPONSIVE LAYOUT (Single Source of Truth!)
  // Ground plane aligns House Foundation, Front Door, and Yard.
  // =========================================================
  function computeLayout(W, H, isPresenting, studentCount) {
    const compact = W < 900;
    const densitySize = studentCount <= 12
      ? clamp(Math.round(Math.min(W, H) * 0.095), 58, 76)
      : (studentCount <= 20
        ? clamp(Math.round(Math.min(W, H) * 0.076), 47, 60)
        : clamp(Math.round(Math.min(W, H) * 0.062), 38, 48));

    if (compact) {
      const padX = 12;
      const topPad = isPresenting ? 14 : 96;
      const roofH = 92;
      const houseW = W - padX * 2;
      const wallX = padX + 12;
      const wallW = houseW - 24;
      const loftH = 190;
      const livingH = 290;
      const houseX = padX;
      const houseY = topPad + 12;
      const loft = { x: wallX, y: houseY + roofH, w: wallW, h: loftH };
      const living = { x: wallX, y: loft.y + loftH, w: wallW, h: livingH };
      const foundationY = living.y + living.h;
      const door = { x: living.x + living.w - 64, y: living.y + living.h - 106, w: 54, h: 102 };
      const yard = { x: padX, y: foundationY + 28, w: W - padX * 2, h: 280, fenceY: foundationY + 28 };
      const rechargeRoofH = 42;
      const recharge = {
        x: padX,
        y: yard.y + yard.h + 18,
        w: W - padX * 2,
        h: 210,
        roofH: rechargeRoofH,
        interior: { x: padX + 10, y: yard.y + yard.h + 18 + rechargeRoofH, w: W - padX * 2 - 20, h: 210 - rechargeRoofH - 10 }
      };
      return {
        compact: true,
        W,
        H: Math.max(H, recharge.y + recharge.h + 36),
        horizonY: foundationY + 4,
        groundY: foundationY,
        buddySize: clamp(densitySize, 40, 56),
        skyOrb: { cx: W - 48, cy: isPresenting ? 46 : 126, r: 28 },
        house: {
          x: houseX, y: houseY, w: houseW, roofH, wallX, wallW, foundationY, foundationH: 14,
          loft, living, door,
          goalBanner: { x: living.x + living.w * 0.5, y: living.y + 24, maxW: living.w * 0.58 },
          progressBar: { x: living.x + 12, y: living.y + living.h - 24 }
        },
        yard: {
          ...yard,
          mailbox: { x: yard.x + 34, y: yard.y + yard.h - 56, w: 44, h: 60 },
          pinwheel: { x: yard.x + yard.w - 42, y: yard.y + 72 }
        },
        recharge
      };
    }

    const padX = Math.max(16, Math.round(W * 0.016));
    const topPad = isPresenting ? 16 : 74;
    const padBottom = 18;
    const usableW = W - padX * 2;
    const usableH = H - topPad - padBottom;
    const gap = Math.max(16, Math.round(W * 0.014));

    const houseW = Math.round(usableW * 0.648);
    const roofOverhang = 24;
    const wallW = houseW - roofOverhang * 2;
    const roofH = clamp(Math.round(usableH * 0.155), 88, 114);
    const foundationH = 16;

    const houseX = padX;
    const houseY = topPad + 8;
    const wallX = houseX + roofOverhang;
    const interiorH = usableH - roofH - foundationH - 8;
    const loftH = Math.round(interiorH * 0.39);
    const livingH = interiorH - loftH;

    const loft = { x: wallX, y: houseY + roofH, w: wallW, h: loftH };
    const living = { x: wallX, y: loft.y + loftH, w: wallW, h: livingH };
    const foundationY = living.y + living.h;

    const doorW = 66;
    const doorH = Math.min(108, Math.round(livingH * 0.34));
    const door = {
      x: living.x + living.w - doorW - 14,
      y: foundationY - doorH - 14,
      w: doorW,
      h: doorH
    };

    const lawnX = houseX + houseW + gap;
    const lawnW = W - padX - lawnX;
    const skyOrbR = 30;
    const skyOrb = {
      cx: W - padX - 48,
      cy: isPresenting ? 48 : Math.max(topPad + 36, 108),
      r: skyOrbR
    };

    // Calm Corner Gazebo perched peacefully on the upper hillside beside the loft,
    // while The Yard sits directly outside the Front Door on the exact same ground plane!
    const gazeboTopMin = skyOrb.cy + skyOrbR + 18;
    const rightColTop = clamp(Math.round(houseY + roofH * 0.88), gazeboTopMin, Math.round(H * 0.28));
    const yardH = clamp(Math.round(livingH * 1.01), 245, foundationY - rightColTop - 180);
    const yardY = foundationY - yardH;
    const yard = {
      x: lawnX - 10,
      y: yardY,
      w: lawnW + 10,
      h: yardH,
      fenceY: yardY - 6,
      // Mailbox tucked cleanly beside the picket fence on the left garden edge (clear of path stones & flowers!)
      mailbox: { x: lawnX + 18, y: yardY + 76, w: 46, h: 64 },
      pinwheel: { x: lawnX + lawnW - 38, y: yardY + 42 }
    };

    const rechargeRoofH = 44;
    const rechargeGap = 18;
    const rechargeY = Math.max(gazeboTopMin - 4, Math.min(rightColTop, yardY - rechargeGap - 186));
    const rechargeH = Math.max(150, yardY - rechargeGap - rechargeY);
    const recharge = {
      x: lawnX + 4,
      y: rechargeY,
      w: lawnW - 8,
      h: rechargeH,
      roofH: rechargeRoofH,
      interior: {
        x: lawnX + 12,
        y: rechargeY + rechargeRoofH,
        w: lawnW - 24,
        h: rechargeH - rechargeRoofH - 8
      }
    };

    return {
      compact: false,
      W,
      H,
      horizonY: yardY + 12,
      groundY: foundationY,
      buddySize: densitySize,
      skyOrb,
      house: {
        x: houseX, y: houseY, w: houseW, roofH, wallX, wallW, foundationY, foundationH,
        loft, living, door,
        goalBanner: { x: living.x + living.w * 0.52, y: living.y + 24, maxW: living.w * 0.44 },
        progressBar: { x: living.x + 14, y: foundationY - 22 }
      },
      yard,
      recharge
    };
  }

  // =========================================================
  // SCENE FACTORY
  // =========================================================
  function create(container, callbacks = {}) {
    let stage = null;
    let bgLayer, sceneAnimLayer, houseLayer, dropHighlightGroup, buddiesLayer, fxLayer;
    let anim = null;
    let pal = K.readThemePalette();
    let layout = null;
    let lastResizeKey = '';

    let sceneState = {
      weather: 'sunny',
      warmth: 0.4,
      isFullHouse: false,
      isPresenting: false,
      rechargeSec: 60,
      students: []
    };

    // Dynamic animated handles
    let animRefs = {
      sunRays: null,
      sunFace: null,
      sunGroup: null,
      sunHoverScale: 1,
      clouds: [],
      birds: [],
      butterflies: [],
      windLines: [],
      leaves: [],
      rainDrops: [],
      rainSplashes: [],
      stars: [],
      fireflies: [],
      smokePuffs: [],
      partyHearts: [],
      fairyBulbs: [],
      loftBulbs: [],
      fireOuter: null,
      fireMid: null,
      fireInner: null,
      lampGlow: null,
      atticGlow: null,
      clockMinHand: null,
      clockHourHand: null,
      dustMotes: [],
      grassTufts: [],
      pinwheel: null,
      puddles: [],
      doorPanel: null,
      doorOpenGlow: null,
      doorSwing: 0,
      doorSwingVel: 0,
      doorHover: false,
      mailboxFlag: null,
      mailboxFlagAngle: 0,
      mailboxFlagTarget: 0,
      mailboxGroup: null,
      mailboxBounce: 0,
      lanterns: [],
      plantBuds: [],
      plantGroup: null,
      sofaGroup: null,
      sofaBounce: 0,
      windowRain: []
    };

    let buddyMap = new Map(); // id -> { entry, student, targetX, targetY, x, y, hop, cheer, hover, spotlight, dragging }
    let particles = [];
    let ripples = [];
    let floatingEmbers = [];
    let dropZoneNodes = {};
    let activeDropZone = null;
    let dragId = null;
    let dragLastX = 0;
    let dragTilt = 0;
    let lastTimeSec = 0;
    let clockSec = 0;
    let globalPulse = 0;

    function getZoneRect(zoneKey) {
      if (!layout) return null;
      if (zoneKey === 'loft') return layout.house.loft;
      if (zoneKey === 'living') return layout.house.living;
      if (zoneKey === 'yard') return layout.yard;
      if (zoneKey === 'recharge') return layout.recharge.interior;
      return null;
    }

    function studentSpotToWorld(student) {
      const zKey = student.zone === 'house'
        ? (student.room === 'loft' ? 'loft' : 'living')
        : (student.zone === 'recharge' ? 'recharge' : 'yard');
      const r = getZoneRect(zKey);
      if (!r) return { x: 200, y: 200 };
      return {
        x: r.x + (clamp(student.spotX ?? 50, 8, 92) / 100) * r.w,
        y: r.y + (clamp(student.spotY ?? 72, 24, 92) / 100) * r.h
      };
    }

    // =========================================================
    // LAYER 1: SKY, SUN/MOON, ROLLING HILLS & DISTANT TREES
    // =========================================================
    function buildBackgroundLayer() {
      bgLayer.destroyChildren();
      animRefs.sunGroup = null;
      animRefs.sunRays = null;
      animRefs.sunFace = null;
      animRefs.stars = [];

      const { W, H, skyOrb, horizonY, groundY } = layout;
      const sky = K.getWeatherSkyColors(sceneState.weather, pal.isDark);

      // Static cached group (sky gradient + glow + hills + distant trees + meadow)
      const staticBg = new Konva.Group({ listening: false });

      // Luminous Multi-Stop Sky Gradient
      staticBg.add(new Konva.Rect({
        x: 0, y: 0, width: W, height: H,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: Math.max(260, horizonY + 120) },
        fillLinearGradientColorStops: [0, sky.top, 0.56, sky.mid, 1, sky.bot],
        listening: false
      }));

      // Subtle atmospheric horizon glow behind house in sunny light mode
      if (sceneState.weather === 'sunny' && !pal.isDark) {
        staticBg.add(new Konva.Circle({
          x: skyOrb.cx, y: skyOrb.cy, radius: Math.max(190, W * 0.2),
          fillRadialGradientStartPoint: { x: 0, y: 0 },
          fillRadialGradientStartRadius: 10,
          fillRadialGradientEndPoint: { x: 0, y: 0 },
          fillRadialGradientEndRadius: Math.max(190, W * 0.2),
          fillRadialGradientColorStops: [0, 'rgba(255,248,186,0.5)', 0.55, 'rgba(255,246,204,0.16)', 1, 'rgba(255,246,204,0)'],
          listening: false
        }));
      }

      // Far Rolling Hill
      const hillBaseY = Math.min(H - 120, groundY - Math.round((H - Math.min(horizonY, 340)) * 0.42));
      staticBg.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.moveTo(-10, H + 10);
          ctx.lineTo(-10, hillBaseY + 26);
          ctx.quadraticCurveTo(W * 0.22, hillBaseY - 76, W * 0.5, hillBaseY + 6);
          ctx.quadraticCurveTo(W * 0.78, hillBaseY + 72, W + 10, hillBaseY - 36);
          ctx.lineTo(W + 10, H + 10);
          ctx.closePath();
          ctx.fillStyle = sky.hillBack;
          ctx.fill();
        }
      }));

      // Tiny stylized distant storybook trees on far ridge
      const treeSpots = [0.06, 0.71, 0.76, 0.92, 0.955];
      treeSpots.forEach((tx, idx) => {
        const x = tx * W;
        const y = hillBaseY + (idx % 2 === 0 ? -12 : -4) + (tx > 0.8 ? -20 : 0);
        const r = 16 + (idx % 3) * 5;
        staticBg.add(new Konva.Rect({ x: x - 3, y: y + r * 0.4, width: 6, height: 18, fill: pal.woodDark, listening: false }));
        staticBg.add(new Konva.Circle({ x, y, radius: r, fill: sky.hillMid, stroke: K.rgba(pal.lineRgb, 0.35), strokeWidth: 1.8, listening: false }));
        staticBg.add(new Konva.Arc({ x: x - 4, y: y - 4, innerRadius: r * 0.52, outerRadius: r * 0.76, angle: 95, rotation: 205, fill: '#FFFFFF', opacity: pal.isDark ? 0.08 : 0.2, listening: false }));
      });

      // Mid Rolling Hill
      staticBg.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          const y = hillBaseY + 46;
          ctx.beginPath();
          ctx.moveTo(-10, H + 10);
          ctx.lineTo(-10, y + 8);
          ctx.quadraticCurveTo(W * 0.3, y - 54, W * 0.62, y + 18);
          ctx.quadraticCurveTo(W * 0.86, y + 60, W + 10, y - 14);
          ctx.lineTo(W + 10, H + 10);
          ctx.closePath();
          ctx.fillStyle = sky.hillMid;
          ctx.fill();
        }
      }));

      // Foreground Continuous Meadow Plane (anchors House, Yard, and Gazebo together!)
      const meadowY = Math.max(layout.house.loft.y + layout.house.loft.h * 0.62, layout.yard.y - 26);
      staticBg.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.moveTo(-10, H + 10);
          ctx.lineTo(-10, meadowY + 26);
          ctx.bezierCurveTo(W * 0.25, meadowY - 12, W * 0.62, meadowY + 22, W + 10, meadowY - 8);
          ctx.lineTo(W + 10, H + 10);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, meadowY, 0, H);
          grad.addColorStop(0, sky.hillFront);
          grad.addColorStop(1, K.darken(sky.hillFront, pal.isDark ? 0.22 : 0.14));
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }));

      // Subtle grass contour sheen below the house ground plane
      staticBg.add(new Konva.Rect({
        x: 0, y: groundY - 4, width: W, height: H - groundY + 12,
        fillLinearGradientStartPoint: { x: 0, y: groundY },
        fillLinearGradientEndPoint: { x: 0, y: H },
        fillLinearGradientColorStops: [0, K.rgba(K.parseRgb(sky.hillFront, [86, 191, 110]), 0.35), 1, K.darken(sky.hillFront, 0.28)],
        listening: false
      }));

      staticBg.cache({ x: 0, y: 0, width: W, height: H });
      bgLayer.add(staticBg);

      // Un-cached dynamic Stars (Dark mode or Full House Party)
      const showStars = pal.isDark || sceneState.isFullHouse;
      const starCount = 26;
      for (let i = 0; i < starCount; i++) {
        const sx = ((i * 197 + 41) % 97) / 100 * W;
        const sy = ((i * 89 + 17) % 44) / 100 * Math.min(horizonY, 340) + 18;
        const sr = 2 + (i % 3) * 1.1;
        const star = new Konva.Shape({
          x: sx, y: sy,
          opacity: showStars ? 0.55 + (i % 4) * 0.1 : 0,
          listening: false,
          sceneFunc: (ctx) => {
            K.drawDiamondStar(ctx, 0, 0, sr * 1.7);
            ctx.fillStyle = '#FEF08A';
            ctx.fill();
          }
        });
        star._phase = i * 0.9;
        animRefs.stars.push(star);
        bgLayer.add(star);
      }

      // Interactive Sun / Moon (un-cached so rays spin & pulse smoothly!)
      const orb = new Konva.Group({
        x: skyOrb.cx, y: skyOrb.cy,
        opacity: sceneState.weather === 'rainy' ? 0.45 : 1,
        name: 'skyOrb'
      });

      if (pal.isDark) {
        orb.add(new Konva.Circle({
          radius: skyOrb.r * 1.9,
          fillRadialGradientStartPoint: { x: 0, y: 0 },
          fillRadialGradientStartRadius: skyOrb.r * 0.5,
          fillRadialGradientEndPoint: { x: 0, y: 0 },
          fillRadialGradientEndRadius: skyOrb.r * 1.9,
          fillRadialGradientColorStops: [0, 'rgba(254,240,138,0.34)', 1, 'rgba(254,240,138,0)']
        }));
        orb.add(new Konva.Path({
          x: -skyOrb.r, y: -skyOrb.r,
          scaleX: skyOrb.r / 30, scaleY: skyOrb.r / 30,
          data: 'M42 4 A28 28 0 1 0 58 52 A22 22 0 1 1 42 4 Z',
          fill: '#FEF08A', stroke: pal.line, strokeWidth: 3, lineJoin: 'round'
        }));
        orb.add(new Konva.Circle({ x: -12, y: 2, radius: 3, fill: '#FDE047', opacity: 0.7 }));
        orb.add(new Konva.Circle({ x: -4, y: 12, radius: 2, fill: '#FDE047', opacity: 0.6 }));
      } else {
        const rays = new Konva.Group();
        const rayN = 10;
        for (let i = 0; i < rayN; i++) {
          const a = (i / rayN) * Math.PI * 2;
          const inner = skyOrb.r + 6;
          const outer = skyOrb.r + (i % 2 === 0 ? 17 : 12);
          rays.add(new Konva.Line({
            points: [
              Math.cos(a) * inner, Math.sin(a) * inner,
              Math.cos(a) * outer, Math.sin(a) * outer
            ],
            stroke: '#FDE047',
            strokeWidth: i % 2 === 0 ? 6 : 4.2,
            lineCap: 'round'
          }));
          rays.add(new Konva.Line({
            points: [
              Math.cos(a) * (inner + 1), Math.sin(a) * (inner + 1),
              Math.cos(a) * (outer - 1), Math.sin(a) * (outer - 1)
            ],
            stroke: pal.line,
            strokeWidth: 2,
            lineCap: 'round',
            opacity: 0.55
          }));
        }
        orb.add(rays);
        animRefs.sunRays = rays;

        const face = new Konva.Group();
        face.add(new Konva.Circle({
          radius: skyOrb.r,
          fillRadialGradientStartPoint: { x: -8, y: -10 },
          fillRadialGradientStartRadius: 4,
          fillRadialGradientEndPoint: { x: 0, y: 0 },
          fillRadialGradientEndRadius: skyOrb.r,
          fillRadialGradientColorStops: [0, '#FEF9C3', 0.55, '#FDE047', 1, '#FBBF24'],
          stroke: pal.line,
          strokeWidth: 3.4
        }));
        face.add(new Konva.Circle({ x: -8, y: -4, radius: 2.8, fill: pal.line }));
        face.add(new Konva.Circle({ x: 8, y: -4, radius: 2.8, fill: pal.line }));
        face.add(new Konva.Circle({ x: -9, y: -5, radius: 0.9, fill: '#FFFFFF' }));
        face.add(new Konva.Circle({ x: 7, y: -5, radius: 0.9, fill: '#FFFFFF' }));
        face.add(new Konva.Ellipse({ x: -14, y: 3, radiusX: 4.5, radiusY: 2.6, fill: '#FB7185', opacity: 0.55 }));
        face.add(new Konva.Ellipse({ x: 14, y: 3, radiusX: 4.5, radiusY: 2.6, fill: '#FB7185', opacity: 0.55 }));
        face.add(new Konva.Path({ data: 'M -8 5 Q 0 13 8 5', stroke: pal.line, strokeWidth: 2.6, lineCap: 'round' }));
        orb.add(face);
        animRefs.sunFace = face;
      }
      animRefs.sunGroup = orb;
      bgLayer.add(orb);
      bgLayer.batchDraw();
    }

    // =========================================================
    // LAYER 2: ATMOSPHERE (CLOUDS, BIRDS, BUTTERFLIES, WIND, RAIN)
    // =========================================================
    function createCloudShape(scale, sky) {
      const g = new Konva.Group({ scaleX: scale, scaleY: scale, name: 'cloud' });
      const drawCloud = (ctx) => {
        ctx.beginPath();
        ctx.moveTo(14, 48);
        ctx.lineTo(132, 48);
        ctx.bezierCurveTo(150, 48, 158, 36, 154, 22);
        ctx.bezierCurveTo(150, 9, 134, 6, 124, 14);
        ctx.bezierCurveTo(114, -4, 90, -10, 72, 4);
        ctx.bezierCurveTo(56, -8, 32, 2, 28, 19);
        ctx.bezierCurveTo(10, 16, -2, 29, 2, 40);
        ctx.bezierCurveTo(4, 46, 8, 48, 14, 48);
        ctx.closePath();
      };
      // Soft body + cool bottom cel band
      g.add(new Konva.Shape({
        sceneFunc: (ctx, shape) => {
          drawCloud(ctx);
          ctx.fillStyle = sky.cloud;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = sky.cloudShade;
          ctx.fillRect(-10, 34, 180, 20);
          ctx.restore();
          drawCloud(ctx);
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.fillStrokeShape(shape);
        },
        hitFunc: (ctx, shape) => {
          drawCloud(ctx);
          ctx.fillStrokeShape(shape);
        }
      }));
      g.on('click tap', () => {
        callbacks.onAmbientTap && callbacks.onAmbientTap('cloud');
        g._bounce = 1;
        const pos = g.getAbsolutePosition();
        spawnSparkles(pos.x + 70 * scale, pos.y + 20 * scale, 5, ['#FFFFFF', '#BAE6FD', '#FDE047']);
      });
      g.on('mouseenter', () => { stage.container().style.cursor = 'pointer'; });
      g.on('mouseleave', () => { stage.container().style.cursor = 'default'; });
      return g;
    }

    function buildAtmosphereLayer() {
      // Remove previous dynamic atmosphere items (smoke/rain/etc. rebuilt cleanly)
      sceneAnimLayer.destroyChildren();
      animRefs.clouds = [];
      animRefs.birds = [];
      animRefs.butterflies = [];
      animRefs.windLines = [];
      animRefs.leaves = [];
      animRefs.rainDrops = [];
      animRefs.rainSplashes = [];
      animRefs.fireflies = [];

      const { W, H } = layout;
      const sky = K.getWeatherSkyColors(sceneState.weather, pal.isDark);

      // 4 parallax storybook clouds (positioned cleanly across open sky bands)
      [
        { x: W * 0.14, y: 58, s: 0.82, spd: 12 },
        { x: W * 0.44, y: 38, s: 0.68, spd: 8.5 },
        { x: W * 0.72, y: 52, s: 0.78, spd: 10.5 },
        { x: W * 0.85, y: 112, s: 0.6, spd: 7 }
      ].forEach(cfg => {
        const cl = createCloudShape(cfg.s, sky);
        cl.position({ x: cfg.x, y: cfg.y });
        cl._baseY = cfg.y;
        cl._speed = cfg.spd;
        cl._scale = cfg.s;
        cl._bounce = 0;
        animRefs.clouds.push(cl);
        sceneAnimLayer.add(cl);
      });

      // Sunny: birds + drifting butterflies
      if (sceneState.weather === 'sunny') {
        for (let i = 0; i < 3; i++) {
          const bird = new Konva.Shape({
            x: (i * W * 0.34) % W,
            y: 66 + i * 26,
            listening: false,
            sceneFunc: (ctx) => {
              const flap = Math.sin(clockSec * 6.5 + i * 1.4) * 5;
              ctx.beginPath();
              ctx.moveTo(-14, flap);
              ctx.quadraticCurveTo(-7, -8 - flap * 0.4, 0, 2);
              ctx.quadraticCurveTo(7, -8 - flap * 0.4, 14, flap);
              ctx.strokeStyle = pal.line;
              ctx.lineWidth = 2.6;
              ctx.lineCap = 'round';
              ctx.stroke();
            }
          });
          bird._baseY = 66 + i * 26;
          bird._spd = 26 + i * 6;
          animRefs.birds.push(bird);
          sceneAnimLayer.add(bird);
        }
      }

      // Breezy: curved wind ribbons + tumbling leaves
      if (sceneState.weather === 'breezy') {
        for (let i = 0; i < 4; i++) {
          const wl = new Konva.Line({
            x: (i * W * 0.28) - 100,
            y: 74 + i * 64,
            points: [0, 8, 90, -10, 180, 12, 260, -4],
            tension: 0.45,
            stroke: pal.isDark ? 'rgba(224,242,254,0.45)' : 'rgba(255,255,255,0.85)',
            strokeWidth: i % 2 === 0 ? 4 : 3,
            lineCap: 'round',
            dash: [120, 400],
            dashOffset: i * 120,
            listening: false
          });
          wl._spd = 135 + i * 18;
          animRefs.windLines.push(wl);
          sceneAnimLayer.add(wl);
        }
        const leafColors = ['#84CC16', '#F59E0B', '#FB7185', '#FDE047'];
        for (let i = 0; i < 6; i++) {
          const leaf = new Konva.Path({
            x: (i * W) / 6,
            y: 80 + (i % 3) * 70,
            data: 'M-10 0 Q0 -11 12 0 Q0 11 -10 0 Z',
            fill: leafColors[i % leafColors.length],
            stroke: pal.line,
            strokeWidth: 1.8,
            listening: false
          });
          leaf._spd = 115 + (i % 3) * 24;
          leaf._baseY = leaf.y();
          leaf._phase = i * 1.1;
          animRefs.leaves.push(leaf);
          sceneAnimLayer.add(leaf);
        }
      }

      // Fireflies (Dark mode or Full House Party)
      for (let i = 0; i < 10; i++) {
        const ff = new Konva.Circle({
          x: layout.yard.x + 25 + ((i * 73) % Math.max(80, layout.yard.w - 40)),
          y: layout.recharge.y + 40 + ((i * 61) % Math.max(120, layout.groundY - layout.recharge.y - 40)),
          radius: 3.2,
          fill: '#FEF08A',
          shadowColor: '#FDE047',
          shadowBlur: 10,
          opacity: 0,
          listening: false
        });
        ff._bx = ff.x();
        ff._by = ff.y();
        ff._phase = i * 0.85;
        animRefs.fireflies.push(ff);
        sceneAnimLayer.add(ff);
      }

      // Rain streaks (in foreground overlay on fxLayer? Keep crisp on sceneAnimLayer behind UI but over sky)
      if (sceneState.weather === 'rainy') {
        const count = 44;
        for (let i = 0; i < count; i++) {
          const rx = Math.random() * (W + 160) - 40;
          const ry = Math.random() * H;
          const drop = new Konva.Line({
            points: [0, 0, -9, 24],
            x: rx, y: ry,
            stroke: pal.isDark ? 'rgba(186,230,253,0.52)' : 'rgba(224,242,254,0.85)',
            strokeWidth: 2.2,
            lineCap: 'round',
            listening: false
          });
          drop._spd = 480 + (i % 5) * 45;
          animRefs.rainDrops.push(drop);
          sceneAnimLayer.add(drop);
        }
      }
    }

    // =========================================================
    // LAYER 3: CUTAWAY HAPPY HOUSE, YARD & CALM CORNER GAZEBO
    // =========================================================
    function drawShingledRoof(parent, hx, hy, hw, roofH) {
      const overhang = 24;
      const topX1 = hx + Math.round(hw * 0.13);
      const topX2 = hx + Math.round(hw * 0.87);
      const roofTop = hy + 18;
      const eaveY = hy + roofH;

      // Brick chimney with mortar joints (framed in open sky between weather & action pills!)
      const chimX = hx + Math.round(hw * 0.805);
      const chimW = 42;
      const chimH = 42;
      const chimY = roofTop - 14;

      parent.add(new Konva.Rect({
        x: chimX + 4, y: chimY + 4, width: chimW, height: chimH, cornerRadius: 4,
        fill: K.rgba(pal.shadowRgb, 0.35), listening: false
      }));
      parent.add(new Konva.Rect({
        x: chimX, y: chimY, width: chimW, height: chimH, cornerRadius: 4,
        fillLinearGradientStartPoint: { x: chimX, y: chimY },
        fillLinearGradientEndPoint: { x: chimX + chimW, y: chimY },
        fillLinearGradientColorStops: [0, pal.roofLight, 0.65, pal.pink, 1, pal.roofDark],
        stroke: pal.line, strokeWidth: 3.4, listening: false
      }));
      // Brick mortar lines
      for (let r = 1; r <= 3; r++) {
        const my = chimY + r * 12 + 4;
        parent.add(new Konva.Line({ points: [chimX + 2, my, chimX + chimW - 2, my], stroke: K.rgba(pal.lineRgb, 0.25), strokeWidth: 1.5, listening: false }));
        const bx = chimX + (r % 2 === 0 ? 15 : 28);
        parent.add(new Konva.Line({ points: [bx, my - 12, bx, my], stroke: K.rgba(pal.lineRgb, 0.25), strokeWidth: 1.5, listening: false }));
      }
      // Chimney cap
      parent.add(new Konva.Rect({
        x: chimX - 6, y: chimY - 6, width: chimW + 12, height: 13, cornerRadius: 4,
        fill: pal.orange, stroke: pal.line, strokeWidth: 3.2, listening: false
      }));

      // Smoke & Party Heart anchor stored on chimney top
      animRefs._chimneyTop = { x: chimX + chimW / 2, y: chimY - 12 };

      // Main roof hard offset shadow
      parent.add(new Konva.Line({
        points: [hx + 10, eaveY + 6, topX1 + 6, roofTop + 6, topX2 + 6, roofTop + 6, hx + hw + 4, eaveY + 6],
        closed: true, fill: pal.shadow, opacity: pal.isDark ? 0.65 : 0.9, listening: false
      }));

      // Main roof trapezoid with scalloped shingle rows
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.moveTo(hx, eaveY);
          ctx.lineTo(topX1, roofTop);
          ctx.lineTo(topX2, roofTop);
          ctx.lineTo(hx + hw, eaveY);
          ctx.closePath();

          const g = ctx.createLinearGradient(0, roofTop, 0, eaveY);
          g.addColorStop(0, pal.roofLight);
          g.addColorStop(0.65, pal.pink);
          g.addColorStop(1, pal.roofDark);
          ctx.fillStyle = g;
          ctx.fill();

          // Clip scalloped shingle tiles inside roof
          ctx.save();
          ctx.clip();
          const rows = 4;
          const rowH = (eaveY - roofTop) / rows;
          ctx.strokeStyle = K.rgba(pal.lineRgb, pal.isDark ? 0.35 : 0.22);
          ctx.lineWidth = 2;
          for (let r = 1; r < rows; r++) {
            const ry = roofTop + r * rowH;
            ctx.beginPath();
            const step = 30;
            const offset = r % 2 === 0 ? 0 : step / 2;
            for (let sx = hx - step; sx < hx + hw + step; sx += step) {
              ctx.arc(sx + offset, ry - 4, step / 2, 0.15 * Math.PI, 0.85 * Math.PI);
            }
            ctx.stroke();
          }
          // Upper sunny rim highlight
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(hx, roofTop, hw, 10);
          ctx.restore();

          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
      }));

      // Center Attic Gable + Glowing Round Skylight
      const cx = hx + hw / 2;
      const gHalf = Math.min(108, Math.round(hw * 0.135));
      const gTop = roofTop - 16;

      parent.add(new Konva.Line({
        points: [cx - gHalf, eaveY, cx, gTop, cx + gHalf, eaveY],
        closed: true,
        fillLinearGradientStartPoint: { x: cx, y: gTop },
        fillLinearGradientEndPoint: { x: cx, y: eaveY },
        fillLinearGradientColorStops: [0, pal.gableLight, 0.7, pal.green, 1, pal.gableDark],
        stroke: pal.line, strokeWidth: 4, lineJoin: 'round', listening: false
      }));
      // Inner gable trim triangle
      parent.add(new Konva.Line({
        points: [cx - gHalf + 20, eaveY - 8, cx, gTop + 18, cx + gHalf - 20, eaveY - 8],
        closed: true,
        stroke: K.rgba(pal.cardRgb, 0.35), strokeWidth: 3, lineJoin: 'round', listening: false
      }));

      const skyR = Math.min(26, Math.round(roofH * 0.24));
      const skyY = eaveY - roofH * 0.38;
      animRefs.atticGlow = new Konva.Circle({
        x: cx, y: skyY, radius: skyR + 14,
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: skyR * 0.4,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: skyR + 14,
        fillRadialGradientColorStops: [0, 'rgba(254,240,138,0.85)', 1, 'rgba(254,240,138,0)'],
        opacity: clamp(0.2 + sceneState.warmth * 0.8, 0.2, 1),
        listening: false
      });
      parent.add(animRefs.atticGlow);
      parent.add(new Konva.Circle({
        x: cx, y: skyY, radius: skyR,
        fillRadialGradientStartPoint: { x: -4, y: -5 },
        fillRadialGradientStartRadius: 2,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: skyR,
        fillRadialGradientColorStops: [0, '#FEF9C3', 0.65, '#FDE047', 1, '#F59E0B'],
        stroke: pal.line, strokeWidth: 3.4, listening: false
      }));
      parent.add(new Konva.Line({ points: [cx, skyY - skyR, cx, skyY + skyR], stroke: pal.line, strokeWidth: 2.6, listening: false }));
      parent.add(new Konva.Line({ points: [cx - skyR, skyY, cx + skyR, skyY], stroke: pal.line, strokeWidth: 2.6, listening: false }));

      // Chunky Eave Fascia Beam
      parent.add(new Konva.Rect({
        x: hx - 6, y: eaveY - 8, width: hw + 12, height: 14, cornerRadius: 7,
        fillLinearGradientStartPoint: { x: 0, y: eaveY - 8 },
        fillLinearGradientEndPoint: { x: 0, y: eaveY + 6 },
        fillLinearGradientColorStops: [0, pal.trimLight, 1, pal.trimDark],
        stroke: pal.line, strokeWidth: 3.4, listening: false
      }));

      // Festoon Fairy Light Garland across the eave
      const segs = 5;
      const startX = hx + 20;
      const span = (hw - 40) / segs;
      const wirePts = [];
      for (let i = 0; i <= segs; i++) {
        const px = startX + i * span;
        wirePts.push(px, eaveY + 5);
        if (i < segs) {
          wirePts.push(px + span * 0.5, eaveY + 19);
        }
      }
      parent.add(new Konva.Line({ points: wirePts, tension: 0.45, stroke: pal.line, strokeWidth: 2, listening: false }));

      const bulbColors = ['#FDE047', pal.pink, '#4ADE80', '#38BDF8', pal.orange];
      animRefs.fairyBulbs = [];
      const bulbsTotal = 10;
      for (let i = 0; i < bulbsTotal; i++) {
        const t = (i + 0.5) / bulbsTotal;
        const bx = startX + t * (hw - 40);
        const sag = Math.abs(Math.sin(t * segs * Math.PI)) * 12;
        const by = eaveY + 7 + sag;
        const glow = new Konva.Circle({
          x: bx, y: by, radius: 11,
          fill: bulbColors[i % bulbColors.length],
          opacity: (pal.isDark || sceneState.isFullHouse || sceneState.weather === 'rainy') ? 0.32 : 0.08,
          listening: false
        });
        const bulb = new Konva.Circle({
          x: bx, y: by, radius: 5,
          fill: bulbColors[i % bulbColors.length],
          stroke: pal.line, strokeWidth: 1.7,
          listening: false
        });
        bulb._glow = glow;
        bulb._phase = i * 0.7;
        animRefs.fairyBulbs.push(bulb);
        parent.add(glow, bulb);
      }

      // Suppress unused warning
      void overhang;
    }

    function drawWindowWithSky(parent, wx, wy, ww, wh, cornerRadius, curtains) {
      const sky = K.getWeatherSkyColors(sceneState.weather, pal.isDark);
      const pane = new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.roundRect(wx, wy, ww, wh, cornerRadius);
          const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
          g.addColorStop(0, sky.windowTop);
          g.addColorStop(1, sky.windowBot);
          ctx.fillStyle = g;
          ctx.fill();

          ctx.save();
          ctx.clip();
          // Soft tiny cloud sliver in pane
          if (!pal.isDark) {
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.ellipse(wx + ww * 0.3, wy + wh * 0.32, ww * 0.24, wh * 0.09, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(wx + ww * 0.72, wy + wh * 0.24, 3, 0, Math.PI * 2);
            ctx.arc(wx + ww * 0.25, wy + wh * 0.35, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Subtle glass diagonal glare
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath();
          ctx.moveTo(wx + ww * 0.14, wy);
          ctx.lineTo(wx + ww * 0.38, wy);
          ctx.lineTo(wx + ww * 0.1, wy + wh);
          ctx.lineTo(wx - ww * 0.06, wy + wh);
          ctx.closePath();
          ctx.fill();

          // Cozy slanted rain streaks seen outside glass
          if (sceneState.weather === 'rainy') {
            ctx.strokeStyle = 'rgba(224,242,254,0.68)';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
              const rx = wx + ((i * 23 + 10) % ww);
              const ry = wy + ((i * 29) % wh);
              ctx.beginPath();
              ctx.moveTo(rx, ry);
              ctx.lineTo(rx - 6, ry + 16);
              ctx.stroke();
            }
          }
          ctx.restore();

          ctx.beginPath();
          ctx.roundRect(wx, wy, ww, wh, cornerRadius);
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3.4;
          ctx.stroke();
        }
      });
      parent.add(pane);

      // Mullion crossbars
      parent.add(new Konva.Line({ points: [wx + ww / 2, wy, wx + ww / 2, wy + wh], stroke: pal.line, strokeWidth: 2.5, listening: false }));
      parent.add(new Konva.Line({ points: [wx, wy + wh * 0.52, wx + ww, wy + wh * 0.52], stroke: pal.line, strokeWidth: 2.5, listening: false }));

      // Curtains with tie-backs
      if (curtains) {
        parent.add(new Konva.Path({
          x: wx, y: wy,
          data: `M0 0 H${ww * 0.25} Q${ww * 0.16} ${wh * 0.45} ${ww * 0.06} ${wh * 0.88} L0 ${wh * 0.94} Z`,
          fill: pal.pink, opacity: pal.isDark ? 0.8 : 0.88, stroke: pal.line, strokeWidth: 2.4, lineJoin: 'round', listening: false
        }));
        parent.add(new Konva.Path({
          x: wx + ww, y: wy,
          data: `M0 0 H${-ww * 0.25} Q${-ww * 0.16} ${wh * 0.45} ${-ww * 0.06} ${wh * 0.88} L0 ${wh * 0.94} Z`,
          fill: pal.pink, opacity: pal.isDark ? 0.8 : 0.88, stroke: pal.line, strokeWidth: 2.4, lineJoin: 'round', listening: false
        }));
        // Wooden curtain rod
        parent.add(new Konva.Line({
          points: [wx - 10, wy, wx + ww + 10, wy],
          stroke: pal.woodDark, strokeWidth: 4.5, lineCap: 'round', listening: false
        }));
        parent.add(new Konva.Circle({ x: wx - 11, y: wy, radius: 4, fill: pal.goldWarm, stroke: pal.line, strokeWidth: 1.6, listening: false }));
        parent.add(new Konva.Circle({ x: wx + ww + 11, y: wy, radius: 4, fill: pal.goldWarm, stroke: pal.line, strokeWidth: 1.6, listening: false }));
      }

      // Window sill
      parent.add(new Konva.Rect({
        x: wx - 8, y: wy + wh - 4, width: ww + 16, height: 10, cornerRadius: 4,
        fill: pal.orange, stroke: pal.line, strokeWidth: 2.6, listening: false
      }));
    }

    function drawLoftInterior(parent, r) {
      // Cozy wallpaper base + subtle vertical shiplap stripes
      parent.add(new Konva.Rect({ x: r.x, y: r.y, width: r.w, height: r.h, fill: pal.wallLoft, listening: false }));
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(r.x, r.y, r.w, r.h);
          ctx.clip();
          ctx.fillStyle = K.rgba(pal.lineRgb, pal.isDark ? 0.05 : 0.032);
          for (let sx = r.x; sx < r.x + r.w; sx += 28) {
            ctx.fillRect(sx, r.y, 14, r.h);
          }
          // Subtle warm ceiling beam rafters
          ctx.fillStyle = K.rgba(K.parseRgb(pal.wood, [190, 145, 95]), pal.isDark ? 0.25 : 0.3);
          ctx.fillRect(r.x, r.y, r.w, 12);
          ctx.restore();
        }
      }));

      // Overhead warm Edison string lights
      const wirePts = [];
      for (let i = 0; i <= 4; i++) {
        wirePts.push(r.x + 14 + (r.w - 28) * (i / 4), r.y + (i % 2 === 0 ? 15 : 32));
      }
      parent.add(new Konva.Line({ points: wirePts, tension: 0.45, stroke: K.rgba(pal.lineRgb, 0.55), strokeWidth: 1.8, listening: false }));
      animRefs.loftBulbs = [];
      [0.18, 0.34, 0.5, 0.66, 0.82].forEach((t, i) => {
        const bx = r.x + r.w * t;
        const by = r.y + 18 + Math.sin(t * Math.PI * 2) * 10;
        const halo = new Konva.Circle({ x: bx, y: by, radius: 13, fill: '#FEF08A', opacity: pal.isDark ? 0.3 : 0.16, listening: false });
        const b = new Konva.Circle({ x: bx, y: by, radius: 4.5, fill: '#FEF08A', stroke: pal.line, strokeWidth: 1.4, listening: false });
        b._glow = halo;
        b._phase = i * 1.3;
        animRefs.loftBulbs.push(b);
        parent.add(halo, b);
      });

      // Floorboards (bottom strip of loft)
      const floorH = Math.max(24, Math.round(r.h * 0.13));
      const floorY = r.y + r.h - floorH;

      // Left Bookshelf with colorful books, mini globe, trailing pothos plant
      const bsX = r.x + Math.round(r.w * 0.045);
      const bsW = Math.min(108, Math.round(r.w * 0.135));
      const bsH = Math.min(128, Math.round(r.h * 0.62));
      const bsY = floorY - bsH + 2;
      parent.add(new Konva.Rect({ x: bsX + 3, y: bsY + 3, width: bsW, height: bsH, cornerRadius: 6, fill: K.rgba(pal.shadowRgb, 0.2), listening: false }));
      parent.add(new Konva.Rect({ x: bsX, y: bsY, width: bsW, height: bsH, cornerRadius: 6, fill: pal.woodLight, stroke: pal.line, strokeWidth: 3, listening: false }));
      [0.33, 0.66].forEach(t => {
        const sy = bsY + bsH * t;
        parent.add(new Konva.Line({ points: [bsX, sy, bsX + bsW, sy], stroke: pal.line, strokeWidth: 2.6, listening: false }));
      });
      // Row 1 books
      const bookCols = [pal.pink, pal.blue, pal.green, pal.orange, '#FDE047'];
      const r1y = bsY + bsH * 0.33;
      [
        { ox: 8, w: 13, h: 28 }, { ox: 23, w: 11, h: 23 }, { ox: 36, w: 15, h: 30 },
        { ox: 55, w: 14, h: 25, rot: -10 }
      ].forEach((b, i) => {
        parent.add(new Konva.Rect({ x: bsX + b.ox, y: r1y - b.h, width: b.w, height: b.h, cornerRadius: 2, rotation: b.rot || 0, fill: bookCols[i % bookCols.length], stroke: pal.line, strokeWidth: 1.7, listening: false }));
      });
      // Mini globe on shelf 2
      const r2y = bsY + bsH * 0.66;
      parent.add(new Konva.Rect({ x: bsX + 9, y: r2y - 26, width: 14, height: 26, cornerRadius: 2, fill: pal.orange, stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Rect({ x: bsX + 25, y: r2y - 22, width: 13, height: 22, cornerRadius: 2, fill: pal.pink, stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Rect({ x: bsX + 41, y: r2y - 29, width: 14, height: 29, cornerRadius: 2, fill: '#FDE047', stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Line({ points: [bsX + bsW - 22, r2y - 2, bsX + bsW - 22, r2y - 8], stroke: pal.line, strokeWidth: 2, listening: false }));
      parent.add(new Konva.Circle({ x: bsX + bsW - 22, y: r2y - 16, radius: 9.5, fill: '#38BDF8', stroke: pal.line, strokeWidth: 1.8, listening: false }));
      parent.add(new Konva.Path({ x: bsX + bsW - 26, y: r2y - 20, data: 'M0 3 Q4 -1 6 5 Q2 9 0 3 Z', fill: '#4ADE80', listening: false }));
      // Bottom row books & storage basket
      const r3y = bsY + bsH - 2;
      parent.add(new Konva.Rect({ x: bsX + 10, y: r3y - 28, width: 18, height: 28, cornerRadius: 2, fill: pal.blue, stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Rect({ x: bsX + 31, y: r3y - 22, width: 13, height: 22, cornerRadius: 2, fill: pal.green, stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Rect({ x: bsX + bsW - 44, y: r3y - 24, width: 34, height: 24, cornerRadius: 5, fill: pal.orange, stroke: pal.line, strokeWidth: 1.8, listening: false }));
      // Trailing vine spilling over top-right edge of bookshelf
      parent.add(new Konva.Path({ x: bsX + bsW - 14, y: bsY - 12, data: 'M0 12 Q8 -4 18 4 Q10 18 0 12 Z', fill: '#4ADE80', stroke: pal.line, strokeWidth: 1.7, listening: false }));
      parent.add(new Konva.Path({ x: bsX + bsW - 6, y: bsY - 2, data: 'M0 0 Q10 14 4 32', stroke: '#15803D', strokeWidth: 2, fill: '', listening: false }));
      parent.add(new Konva.Circle({ x: bsX + bsW + 1, y: bsY + 14, radius: 4.5, fill: '#86EFAC', stroke: pal.line, strokeWidth: 1.5, listening: false }));
      parent.add(new Konva.Circle({ x: bsX + bsW - 2, y: bsY + 26, radius: 4, fill: '#4ADE80', stroke: pal.line, strokeWidth: 1.5, listening: false }));

      // Center Cozy Arched Window
      const winW = Math.min(138, Math.round(r.w * 0.175));
      const winH = Math.min(92, Math.round(r.h * 0.45));
      drawWindowWithSky(parent, r.x + (r.w - winW) / 2, r.y + Math.round(r.h * 0.2), winW, winH, [winW / 2, winW / 2, 10, 10], false);

      // Framed Poster on right loft wall
      const pX = r.x + r.w - 110;
      const pY = r.y + 38;
      parent.add(new Konva.Rect({ x: pX, y: pY, width: 64, height: 50, cornerRadius: 7, fill: pal.card, stroke: pal.line, strokeWidth: 2.6, listening: false }));
      parent.add(new Konva.Rect({ x: pX + 6, y: pY + 6, width: 52, height: 38, cornerRadius: 4, fill: K.rgba(pal.greenRgb, 0.25), listening: false }));
      parent.add(new Konva.Line({ points: K.starPoints(pX + 32, pY + 25, 11, 5, 5), closed: true, fill: '#FDE047', stroke: pal.line, strokeWidth: 1.6, lineJoin: 'round', listening: false }));

      // Cozy Beanbag Cushions
      [
        { cx: r.x + r.w * 0.30, fill: pal.blue },
        { cx: r.x + r.w * 0.71, fill: pal.pink }
      ].forEach(bb => {
        const bg = new Konva.Group({ x: bb.cx, y: floorY - 6, listening: false });
        bg.add(new Konva.Ellipse({ radiusX: 52, radiusY: 22, fill: bb.fill, opacity: pal.isDark ? 0.65 : 0.72, stroke: pal.line, strokeWidth: 2.8 }));
        bg.add(new Konva.Arc({ x: -12, y: -6, innerRadius: 12, outerRadius: 18, angle: 85, rotation: 210, fill: '#FFFFFF', opacity: 0.26 }));
        bg.add(new Konva.Line({ points: [-24, 6, 0, 11, 24, 6], tension: 0.4, stroke: K.rgba(pal.lineRgb, 0.28), strokeWidth: 1.8 }));
        parent.add(bg);
      });

      // Right Loft Potted Plant
      const plX = r.x + r.w - 64;
      const plY = floorY - 22;
      parent.add(new Konva.Path({ x: plX, y: plY - 26, data: 'M14 28 Q2 8 -6 0 Q14 4 19 24 Z', fill: '#4ADE80', stroke: pal.line, strokeWidth: 2, lineJoin: 'round', listening: false }));
      parent.add(new Konva.Path({ x: plX, y: plY - 26, data: 'M20 28 Q30 4 42 -2 Q32 16 24 28 Z', fill: '#86EFAC', stroke: pal.line, strokeWidth: 2, lineJoin: 'round', listening: false }));
      parent.add(new Konva.Line({ points: [plX + 4, plY, plX + 34, plY, plX + 30, plY + 24, plX + 8, plY + 24], closed: true, fill: pal.orange, stroke: pal.line, strokeWidth: 2.5, lineJoin: 'round', listening: false }));

      // Wooden Loft Floor with plank seams
      parent.add(new Konva.Rect({
        x: r.x, y: floorY, width: r.w, height: floorH,
        fillLinearGradientStartPoint: { x: 0, y: floorY },
        fillLinearGradientEndPoint: { x: 0, y: floorY + floorH },
        fillLinearGradientColorStops: [0, pal.woodLight, 1, pal.wood],
        stroke: pal.line, strokeWidth: 3.2, listening: false
      }));
      for (let lx = r.x + 64; lx < r.x + r.w; lx += 76) {
        parent.add(new Konva.Line({ points: [lx, floorY + 2, lx, floorY + floorH - 2], stroke: K.rgba(pal.lineRgb, 0.2), strokeWidth: 1.5, listening: false }));
      }
      // Subtle Ladder Rails hint leading down
      const ladX = r.x + r.w - 118;
      parent.add(new Konva.Line({ points: [ladX, floorY, ladX, floorY + floorH], stroke: pal.line, strokeWidth: 3, listening: false }));
      parent.add(new Konva.Line({ points: [ladX + 34, floorY, ladX + 34, floorY + floorH], stroke: pal.line, strokeWidth: 3, listening: false }));
      parent.add(new Konva.Line({ points: [ladX, floorY + floorH * 0.38, ladX + 34, floorY + floorH * 0.38], stroke: pal.line, strokeWidth: 2.4, listening: false }));
      parent.add(new Konva.Line({ points: [ladX, floorY + floorH * 0.72, ladX + 34, floorY + floorH * 0.72], stroke: pal.line, strokeWidth: 2.4, listening: false }));

      // Subtle Cozy Loft Badge tucked neatly on the floor beam (zero overlap with fairy lights!)
      const tag = new Konva.Group({ x: r.x + 12, y: floorY + Math.round((floorH - 20) / 2), listening: false });
      tag.add(new Konva.Rect({ width: 78, height: 20, cornerRadius: 99, fill: K.rgba(pal.cardRgb, 0.92), stroke: pal.line, strokeWidth: 2 }));
      tag.add(new Konva.Text({ x: 0, y: 4.5, width: 78, align: 'center', text: 'COZY LOFT', fontFamily: 'Fredoka, sans-serif', fontSize: 10, fontStyle: '700', fill: pal.ink }));
      parent.add(tag);
    }

    function drawLivingInterior(parent, r, door) {
      const floorH = Math.max(70, Math.round(r.h * 0.25));
      const floorY = r.y + r.h - floorH;
      const wainscotH = Math.round(r.h * 0.21);
      const wainscotY = floorY - wainscotH;

      // Upper warm wall
      parent.add(new Konva.Rect({ x: r.x, y: r.y, width: r.w, height: r.h, fill: pal.wallWarm, listening: false }));
      // Subtle vertical wallpaper stripe tint
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.fillStyle = K.rgba(pal.lineRgb, pal.isDark ? 0.04 : 0.025);
          for (let sx = r.x; sx < r.x + r.w; sx += 30) {
            ctx.fillRect(sx, r.y, 15, wainscotY - r.y);
          }
        }
      }));

      // Lower wainscoting beadboard paneling
      parent.add(new Konva.Rect({ x: r.x, y: wainscotY, width: r.w, height: wainscotH, fill: pal.wainscot, stroke: pal.lineMuted, strokeWidth: 2, listening: false }));
      for (let wx = r.x + 28; wx < r.x + r.w; wx += 32) {
        parent.add(new Konva.Line({ points: [wx, wainscotY + 4, wx, floorY - 2], stroke: K.rgba(pal.lineRgb, 0.14), strokeWidth: 1.5, listening: false }));
      }
      // Chair rail molding
      parent.add(new Konva.Rect({ x: r.x, y: wainscotY - 5, width: r.w, height: 8, fill: pal.woodLight, stroke: pal.line, strokeWidth: 2, listening: false }));

      // Diagonal Warm Sunbeams (Sunny Mode, light)
      if (sceneState.weather === 'sunny' && !pal.isDark) {
        parent.add(new Konva.Shape({
          listening: false,
          sceneFunc: (ctx) => {
            const g = ctx.createLinearGradient(r.x + r.w * 0.56, r.y, r.x + r.w * 0.3, floorY + 50);
            g.addColorStop(0, 'rgba(254,240,138,0.28)');
            g.addColorStop(0.65, 'rgba(254,240,138,0.12)');
            g.addColorStop(1, 'rgba(254,240,138,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(r.x + r.w * 0.62, r.y + 38);
            ctx.lineTo(r.x + r.w * 0.80, r.y + 38);
            ctx.lineTo(r.x + r.w * 0.52, r.y + r.h);
            ctx.lineTo(r.x + r.w * 0.28, r.y + r.h);
            ctx.closePath();
            ctx.fill();
          }
        }));
      }

      // Wood Plank Floorboards
      parent.add(new Konva.Rect({
        x: r.x, y: floorY, width: r.w, height: floorH,
        fillLinearGradientStartPoint: { x: 0, y: floorY },
        fillLinearGradientEndPoint: { x: 0, y: floorY + floorH },
        fillLinearGradientColorStops: [0, pal.woodLight, 0.5, pal.wood, 1, K.darken(pal.wood, 0.14)],
        stroke: pal.line, strokeWidth: 3.2, listening: false
      }));
      for (let i = 1; i <= 3; i++) {
        const py = floorY + (floorH / 4) * i;
        parent.add(new Konva.Line({ points: [r.x, py, r.x + r.w, py], stroke: K.rgba(pal.lineRgb, 0.2), strokeWidth: 1.7, listening: false }));
      }
      // Subtle floorboard staggered joints
      for (let row = 0; row < 4; row++) {
        const py = floorY + (floorH / 4) * row;
        const off = row % 2 === 0 ? 40 : 95;
        for (let px = r.x + off; px < r.x + r.w; px += 120) {
          parent.add(new Konva.Line({ points: [px, py, px, py + floorH / 4], stroke: K.rgba(pal.lineRgb, 0.13), strokeWidth: 1.4, listening: false }));
        }
      }

      // Big Cozy Braided Oval Rug with fringe
      const rugX = r.x + r.w * 0.46;
      const rugY = floorY + floorH * 0.5;
      const rugRX = Math.min(235, r.w * 0.28);
      const rugRY = Math.min(34, floorH * 0.36);
      // Fringe dots
      for (let a = -1; a <= 1; a += 2) {
        for (let j = -2; j <= 2; j++) {
          const fx = rugX + a * (rugRX + 5);
          const fy = rugY + j * 8;
          parent.add(new Konva.Line({ points: [rugX + a * (rugRX - 4), fy, fx, fy], stroke: pal.card, strokeWidth: 2.2, lineCap: 'round', listening: false }));
        }
      }
      parent.add(new Konva.Ellipse({ x: rugX, y: rugY + 2, radiusX: rugRX, radiusY: rugRY, fill: K.rgba(pal.shadowRgb, 0.16), listening: false }));
      parent.add(new Konva.Ellipse({ x: rugX, y: rugY, radiusX: rugRX, radiusY: rugRY, fill: K.rgba(pal.orangeRgb, pal.isDark ? 0.45 : 0.42), stroke: pal.line, strokeWidth: 2.8, listening: false }));
      parent.add(new Konva.Ellipse({ x: rugX, y: rugY, radiusX: rugRX * 0.78, radiusY: rugRY * 0.72, fill: K.rgba(pal.cardRgb, pal.isDark ? 0.24 : 0.55), stroke: pal.card, strokeWidth: 2, dash: [8, 6], listening: false }));
      parent.add(new Konva.Ellipse({ x: rugX, y: rugY, radiusX: rugRX * 0.46, radiusY: rugRY * 0.42, stroke: K.rgba(pal.pinkRgb, 0.45), strokeWidth: 2, listening: false }));

      // Tall Arched Curtain Window behind sofa/right
      const winW = Math.min(126, Math.round(r.w * 0.16));
      const winH = Math.min(118, Math.round(r.h * 0.36));
      drawWindowWithSky(parent, r.x + r.w * 0.65, r.y + Math.round(r.h * 0.15), winW, winH, 16, true);

      // Cozy Fireplace (interactive click!)
      const fpW = Math.min(118, Math.round(r.w * 0.145));
      const fpH = Math.min(144, Math.round(r.h * 0.45));
      const fpX = r.x + 28;
      const fpY = floorY - fpH + 6;
      const fpGroup = new Konva.Group({ name: 'fireplace' });

      // Warm radial hearth light scaled with house warmth
      const hearthGlow = new Konva.Circle({
        x: fpX + fpW / 2, y: fpY + fpH * 0.72, radius: fpW * (pal.isDark ? 2.15 : 1.55),
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: 10,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: fpW * (pal.isDark ? 2.15 : 1.55),
        fillRadialGradientColorStops: [0, pal.isDark ? 'rgba(251,146,60,0.52)' : 'rgba(251,146,60,0.42)', 0.5, 'rgba(254,240,138,0.18)', 1, 'rgba(254,240,138,0)'],
        opacity: clamp(0.28 + sceneState.warmth * 0.72, 0.28, 1),
        listening: false
      });
      parent.add(hearthGlow);

      // Surround brick body
      fpGroup.add(new Konva.Rect({ x: fpX, y: fpY + 14, width: fpW, height: fpH - 14, fill: K.mix(pal.pinkRgb, [196, 120, 96], 0.35), stroke: pal.line, strokeWidth: 3.2 }));
      fpGroup.add(new Konva.Rect({
        x: fpX, y: fpY + 14, width: fpW, height: fpH - 14,
        fill: pal.pink, opacity: pal.isDark ? 0.78 : 0.85, stroke: pal.line, strokeWidth: 3.2
      }));
      // Brick dashes
      for (let br = 1; br <= 4; br++) {
        const by = fpY + 14 + br * ((fpH - 22) / 5);
        fpGroup.add(new Konva.Line({ points: [fpX + 4, by, fpX + fpW - 4, by], stroke: K.rgba(pal.lineRgb, 0.2), strokeWidth: 1.5, listening: false }));
      }
      // Mantelpiece + Tiny Mantel Clock + Mini Succulent
      fpGroup.add(new Konva.Rect({ x: fpX - 10, y: fpY, width: fpW + 20, height: 16, cornerRadius: 5, fill: pal.orange, stroke: pal.line, strokeWidth: 3.2 }));
      // Clock
      const ckX = fpX + fpW * 0.5;
      const ckY = fpY - 18;
      fpGroup.add(new Konva.Circle({ x: ckX, y: ckY, radius: 17, fill: pal.woodLight, stroke: pal.line, strokeWidth: 2.8 }));
      fpGroup.add(new Konva.Circle({ x: ckX, y: ckY, radius: 12, fill: pal.card, stroke: pal.line, strokeWidth: 1.8 }));
      animRefs.clockHourHand = new Konva.Line({ x: ckX, y: ckY, points: [0, 0, 0, -6], stroke: pal.line, strokeWidth: 2.2, lineCap: 'round', listening: false });
      animRefs.clockMinHand = new Konva.Line({ x: ckX, y: ckY, points: [0, 0, 0, -9.5], stroke: pal.pink, strokeWidth: 1.6, lineCap: 'round', listening: false });
      fpGroup.add(animRefs.clockHourHand, animRefs.clockMinHand, new Konva.Circle({ x: ckX, y: ckY, radius: 2, fill: pal.line, listening: false }));
      // Mini succulent on left of mantel
      fpGroup.add(new Konva.Rect({ x: fpX + 10, y: fpY - 12, width: 16, height: 12, cornerRadius: 3, fill: pal.blue, stroke: pal.line, strokeWidth: 1.8 }));
      fpGroup.add(new Konva.Circle({ x: fpX + 18, y: fpY - 15, radius: 6, fill: '#4ADE80', stroke: pal.line, strokeWidth: 1.7 }));

      // Arched firebox opening
      const fx = fpX + fpW * 0.5;
      const fy = fpY + fpH;
      const fw = fpW * 0.6;
      fpGroup.add(new Konva.Shape({
        sceneFunc: (ctx, shape) => {
          ctx.beginPath();
          ctx.moveTo(fx - fw / 2, fy);
          ctx.lineTo(fx - fw / 2, fy - fpH * 0.36);
          ctx.arc(fx, fy - fpH * 0.36, fw / 2, Math.PI, 0, false);
          ctx.lineTo(fx + fw / 2, fy);
          ctx.closePath();
          ctx.fillStyle = '#1E1614';
          ctx.fill();
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStrokeShape(shape);
        }
      }));
      // Animated flame layers
      const fireBaseY = fy - 12;
      animRefs.fireOuter = new Konva.Path({
        x: fx, y: fireBaseY,
        data: 'M-24 0 Q-18 -38 0 -48 Q18 -38 24 0 Z',
        fill: '#F97316', listening: false
      });
      animRefs.fireMid = new Konva.Path({
        x: fx, y: fireBaseY,
        data: 'M-15 0 Q-10 -28 0 -36 Q10 -28 15 0 Z',
        fill: '#FBBF24', listening: false
      });
      animRefs.fireInner = new Konva.Path({
        x: fx, y: fireBaseY,
        data: 'M-8 0 Q-5 -18 0 -22 Q5 -18 8 0 Z',
        fill: '#FEF9C3', listening: false
      });
      fpGroup.add(animRefs.fireOuter, animRefs.fireMid, animRefs.fireInner);
      // Logs
      fpGroup.add(new Konva.Rect({ x: fx - 24, y: fy - 14, width: 48, height: 10, cornerRadius: 5, fill: '#78350F', stroke: pal.line, strokeWidth: 2 }));
      fpGroup.add(new Konva.Rect({ x: fx - 20, y: fy - 18, width: 32, height: 8, cornerRadius: 4, rotation: 10, fill: '#92400E', stroke: pal.line, strokeWidth: 1.8 }));
      fpGroup.on('click tap', () => {
        callbacks.onAmbientTap && callbacks.onAmbientTap('fireplace');
        for (let i = 0; i < 8; i++) {
          floatingEmbers.push({
            x: fx + (Math.random() - 0.5) * 28,
            y: fireBaseY - 14,
            vx: (Math.random() - 0.5) * 32,
            vy: -42 - Math.random() * 54,
            life: 0.7 + Math.random() * 0.5,
            maxLife: 1.2,
            r: 2 + Math.random() * 2.5
          });
        }
      });
      fpGroup.on('mouseenter', () => { stage.container().style.cursor = 'pointer'; });
      fpGroup.on('mouseleave', () => { stage.container().style.cursor = 'default'; });
      parent.add(fpGroup);

      // Arched Floor Lamp beside fireplace
      const lampX = fpX + fpW + 34;
      const lampTopY = fpY - 18;
      animRefs.lampGlow = new Konva.Path({
        x: lampX, y: lampTopY + 34,
        data: `M-18 0 L18 0 L68 ${floorY - lampTopY + 12} L-68 ${floorY - lampTopY + 12} Z`,
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: 8,
        fillRadialGradientEndPoint: { x: 0, y: 90 },
        fillRadialGradientEndRadius: 120,
        fillRadialGradientColorStops: [0, 'rgba(254,240,138,0.52)', 1, 'rgba(254,240,138,0)'],
        opacity: (pal.isDark || sceneState.weather === 'rainy') ? 0.85 : 0.25,
        listening: false
      });
      parent.add(animRefs.lampGlow);
      parent.add(new Konva.Line({ points: [lampX, lampTopY + 34, lampX, floorY + 2], stroke: pal.line, strokeWidth: 4, lineCap: 'round', listening: false }));
      parent.add(new Konva.Ellipse({ x: lampX, y: floorY + 4, radiusX: 16, radiusY: 5.5, fill: pal.orange, stroke: pal.line, strokeWidth: 2.4, listening: false }));
      parent.add(new Konva.Line({ points: [lampX - 18, lampTopY + 36, lampX - 10, lampTopY + 2, lampX + 10, lampTopY + 2, lampX + 18, lampTopY + 36], closed: true, fill: '#FEF08A', stroke: pal.line, strokeWidth: 2.8, lineJoin: 'round', listening: false }));

      // Plush Tufted Sofa (interactive bounce!)
      const sofaW = Math.min(268, Math.round(r.w * 0.34));
      const sofaX = r.x + r.w * 0.455 - sofaW / 2;
      const sofaY = floorY - 72;
      const sofa = new Konva.Group({ x: sofaX + sofaW / 2, y: floorY + 6, offsetX: sofaW / 2, offsetY: 78, name: 'sofa' });
      // Legs
      sofa.add(new Konva.Rect({ x: 14, y: 74, width: 10, height: 10, cornerRadius: 2, fill: pal.woodDark, stroke: pal.line, strokeWidth: 2 }));
      sofa.add(new Konva.Rect({ x: sofaW - 24, y: 74, width: 10, height: 10, cornerRadius: 2, fill: pal.woodDark, stroke: pal.line, strokeWidth: 2 }));
      // Backrest
      sofa.add(new Konva.Rect({
        x: 0, y: 0, width: sofaW, height: 58, cornerRadius: 18,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: 58 },
        fillLinearGradientColorStops: [0, pal.sofaLight, 0.7, pal.green, 1, pal.sofaDark],
        stroke: pal.line, strokeWidth: 3.2
      }));
      // Subtle tuft buttons on backrest
      [0.25, 0.5, 0.75].forEach(t => {
        sofa.add(new Konva.Circle({ x: sofaW * t, y: 26, radius: 3, fill: pal.sofaDark, opacity: 0.7 }));
      });
      // Rolled armrests
      sofa.add(new Konva.Rect({ x: -12, y: 26, width: 28, height: 52, cornerRadius: 13, fill: pal.green, stroke: pal.line, strokeWidth: 3.2 }));
      sofa.add(new Konva.Rect({ x: sofaW - 16, y: 26, width: 28, height: 52, cornerRadius: 13, fill: pal.green, stroke: pal.line, strokeWidth: 3.2 }));
      // Seat cushions
      sofa.add(new Konva.Rect({ x: 14, y: 42, width: (sofaW - 28) / 2 - 2, height: 36, cornerRadius: 10, fill: K.lighten(pal.green, 0.16), stroke: pal.line, strokeWidth: 2.6 }));
      sofa.add(new Konva.Rect({ x: 16 + (sofaW - 28) / 2, y: 42, width: (sofaW - 28) / 2 - 2, height: 36, cornerRadius: 10, fill: K.lighten(pal.green, 0.16), stroke: pal.line, strokeWidth: 2.6 }));
      // Angled colorful throw pillows
      sofa.add(new Konva.Rect({ x: 24, y: 14, width: 42, height: 34, cornerRadius: 10, rotation: -8, fill: pal.orange, stroke: pal.line, strokeWidth: 2.4 }));
      sofa.add(new Konva.Rect({ x: sofaW - 60, y: 10, width: 42, height: 34, cornerRadius: 10, rotation: 8, fill: pal.pink, stroke: pal.line, strokeWidth: 2.4 }));
      sofa.on('click tap', () => {
        callbacks.onAmbientTap && callbacks.onAmbientTap('sofa');
        animRefs.sofaBounce = 1;
      });
      sofa.on('mouseenter', () => { stage.container().style.cursor = 'pointer'; });
      sofa.on('mouseleave', () => { stage.container().style.cursor = 'default'; });
      animRefs.sofaGroup = sofa;
      parent.add(sofa);
      void sofaY;

      // Blooming Potted Plant next to Front Door (blooms fuller as --house-warmth rises!)
      const plX = door.x - 54;
      const plY = floorY - 12;
      const pl = new Konva.Group({ x: plX, y: plY, name: 'bloomPlant' });
      pl.add(new Konva.Path({ x: 0, y: -42, data: 'M16 44 Q2 14 -6 2 Q16 8 22 36 Z', fill: '#4ADE80', stroke: pal.line, strokeWidth: 2.2, lineJoin: 'round' }));
      pl.add(new Konva.Path({ x: 0, y: -42, data: 'M24 44 Q38 10 50 0 Q36 22 28 44 Z', fill: '#86EFAC', stroke: pal.line, strokeWidth: 2.2, lineJoin: 'round' }));
      pl.add(new Konva.Path({ x: 0, y: -42, data: 'M20 42 Q20 12 22 -8 Q30 14 26 42 Z', fill: '#22C55E', stroke: pal.line, strokeWidth: 2, lineJoin: 'round' }));
      animRefs.plantBuds = [];
      [
        { bx: 5, by: -26, col: pal.pink },
        { bx: 37, by: -30, col: '#FDE047' },
        { bx: 21, by: -44, col: '#FB7185' }
      ].forEach(b => {
        const bud = new Konva.Group({ x: b.bx, y: b.by, listening: false });
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          bud.add(new Konva.Circle({ x: Math.cos(a) * 4.2, y: Math.sin(a) * 4.2, radius: 3.4, fill: b.col, stroke: pal.line, strokeWidth: 1.2 }));
        }
        bud.add(new Konva.Circle({ radius: 2.8, fill: '#FEF9C3', stroke: pal.line, strokeWidth: 1 }));
        bud.scale({ x: 0.25 + sceneState.warmth * 0.85, y: 0.25 + sceneState.warmth * 0.85 });
        animRefs.plantBuds.push(bud);
        pl.add(bud);
      });
      pl.add(new Konva.Line({ points: [4, 0, 38, 0, 32, 28, 10, 28], closed: true, fill: pal.orange, stroke: pal.line, strokeWidth: 2.6, lineJoin: 'round' }));
      pl.add(new Konva.Rect({ x: 1, y: -4, width: 40, height: 8, cornerRadius: 3, fill: K.lighten(pal.orange, 0.14), stroke: pal.line, strokeWidth: 2.2 }));
      animRefs.plantGroup = pl;
      parent.add(pl);

      // Welcome Doormat drawn cleanly below the door panel threshold (after doorPanel!)

      // Arched Front Door Frame (interior dark doorway revealed when door swings open!)
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.roundRect(door.x - 4, door.y - 4, door.w + 8, door.h + 6, [door.w * 0.56, door.w * 0.56, 4, 4]);
          ctx.fillStyle = pal.woodLight;
          ctx.fill();
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.roundRect(door.x + 1, door.y + 1, door.w - 2, door.h - 2, [door.w * 0.5, door.w * 0.5, 3, 3]);
          ctx.fillStyle = '#FEF3C7';
          ctx.fill();
        }
      }));

      // Golden warm welcome glow when door opens
      animRefs.doorOpenGlow = new Konva.Circle({
        x: door.x + door.w / 2, y: door.y + door.h * 0.65, radius: door.w * 1.1,
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: 4,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: door.w * 1.1,
        fillRadialGradientColorStops: [0, 'rgba(254,240,138,0.65)', 1, 'rgba(254,240,138,0)'],
        opacity: 0,
        listening: false
      });
      parent.add(animRefs.doorOpenGlow);

      // Swinging Door Panel (pivoted on left hinge!)
      const dp = new Konva.Group({ x: door.x, y: door.y, name: 'doorPanel', listening: false });
      dp.add(new Konva.Rect({
        width: door.w, height: door.h, cornerRadius: [door.w * 0.5, door.w * 0.5, 4, 4],
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: door.w, y: door.h },
        fillLinearGradientColorStops: [0, K.lighten(pal.blue, 0.14), 1, K.darken(pal.blue, 0.14)],
        stroke: pal.line, strokeWidth: 3.2
      }));
      // Decorative inset lower panel
      dp.add(new Konva.Rect({ x: 10, y: door.h * 0.52, width: door.w - 20, height: door.h * 0.36, cornerRadius: 5, stroke: K.rgba(pal.lineRgb, 0.35), strokeWidth: 2 }));
      // Round porthole window
      dp.add(new Konva.Circle({ x: door.w / 2, y: door.h * 0.27, radius: Math.min(15, door.w * 0.23), fill: '#FEF08A', stroke: pal.line, strokeWidth: 2.6 }));
      dp.add(new Konva.Line({ points: [door.w / 2 - 5, door.h * 0.27 - 6, door.w / 2 - 1, door.h * 0.27 - 10], stroke: '#FFFFFF', strokeWidth: 2, lineCap: 'round' }));
      // Brass knob
      dp.add(new Konva.Circle({ x: door.w - 13, y: door.h * 0.58, radius: 5.5, fill: '#FDE047', stroke: pal.line, strokeWidth: 2 }));
      animRefs.doorPanel = dp;
      parent.add(dp);

      // Cute Brass Doorbell Badge
      const bellX = door.x - 14;
      const bellY = door.y + door.h * 0.48;
      parent.add(new Konva.Circle({ x: bellX + 1.5, y: bellY + 1.5, radius: 11.5, fill: pal.shadow, listening: false }));
      parent.add(new Konva.Circle({ x: bellX, y: bellY, radius: 11.5, fill: pal.card, stroke: pal.line, strokeWidth: 2.2, listening: false }));
      parent.add(new Konva.Text({ x: bellX - 11, y: bellY - 6.5, width: 22, align: 'center', text: '🔔', fontSize: 11, listening: false }));

      // Crisp Welcome Doormat right below the Front Door threshold
      const matW = Math.max(76, door.w + 10);
      const matX = door.x + door.w / 2 - matW / 2;
      const matY = door.y + door.h + 1;
      parent.add(new Konva.Rect({ x: matX, y: matY, width: matW, height: 13, cornerRadius: 5, fill: pal.orange, stroke: pal.line, strokeWidth: 2, listening: false }));
      parent.add(new Konva.Text({ x: matX, y: matY + 2, width: matW, align: 'center', text: 'WELCOME', fontFamily: 'Fredoka, sans-serif', fontSize: 8, fontStyle: '700', fill: pal.onOrange, listening: false }));
    }

    function drawConnectedYard(parent, yard, door) {
      // Charming Whitewashed Picket Fence along the horizon behind the yard
      const fY = yard.fenceY;
      parent.add(new Konva.Rect({ x: yard.x + 8, y: fY + 16, width: yard.w - 12, height: 8, fill: pal.fenceShade, stroke: pal.line, strokeWidth: 2.4, listening: false }));
      parent.add(new Konva.Rect({ x: yard.x + 8, y: fY + 42, width: yard.w - 12, height: 8, fill: pal.fenceShade, stroke: pal.line, strokeWidth: 2.4, listening: false }));

      const picketSpacing = 34;
      const count = Math.floor((yard.w - 20) / picketSpacing);
      for (let i = 0; i <= count; i++) {
        const px = yard.x + 12 + i * picketSpacing;
        parent.add(new Konva.Path({
          x: px, y: fY,
          data: 'M0 10 L9 0 L18 10 V62 H0 Z',
          fill: pal.fenceFill, stroke: pal.line, strokeWidth: 2.4, lineJoin: 'round', listening: false
        }));
        parent.add(new Konva.Line({ points: [px + 14, fY + 12, px + 14, fY + 60], stroke: pal.fenceShade, strokeWidth: 2.5, listening: false }));
      }

      // Lush rounded lawn surface card (softly integrated onto the meadow!)
      const groundBoxY = fY + 52;
      const groundBoxH = yard.y + yard.h - groundBoxY;
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.roundRect(yard.x + 8, groundBoxY, yard.w - 8, groundBoxH + 4, [18, 22, 20, 14]);
          const g = ctx.createLinearGradient(0, groundBoxY, 0, yard.y + yard.h);
          g.addColorStop(0, pal.isDark ? 'rgba(32,74,56,0.68)' : 'rgba(140,226,158,0.52)');
          g.addColorStop(1, pal.isDark ? 'rgba(20,52,38,0.88)' : 'rgba(84,190,108,0.68)');
          ctx.fillStyle = g;
          ctx.fill();
          ctx.strokeStyle = K.rgba(pal.lineRgb, pal.isDark ? 0.45 : 0.35);
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }));

      // Rounded Garden Bush behind fence right side
      const bx = yard.x + yard.w - 64;
      const by = fY + 50;
      parent.add(new Konva.Circle({ x: bx - 16, y: by + 6, radius: 18, fill: pal.grassMid, stroke: pal.line, strokeWidth: 2.4, listening: false }));
      parent.add(new Konva.Circle({ x: bx + 12, y: by + 8, radius: 15, fill: pal.grassFront, stroke: pal.line, strokeWidth: 2.4, listening: false }));
      parent.add(new Konva.Circle({ x: bx - 2, y: by - 4, radius: 18, fill: pal.grassLight, stroke: pal.line, strokeWidth: 2.4, listening: false }));

      // Rainy puddles (animated ripples in anim loop)
      animRefs.puddles = [];
      if (sceneState.weather === 'rainy') {
        [
          { x: yard.x + yard.w * 0.42, y: yard.y + yard.h * 0.72, rx: 34, ry: 11 },
          { x: yard.x + yard.w * 0.72, y: yard.y + yard.h * 0.56, rx: 24, ry: 8 }
        ].forEach((pd, i) => {
          const p = new Konva.Ellipse({
            x: pd.x, y: pd.y, radiusX: pd.rx, radiusY: pd.ry,
            fill: 'rgba(186,230,253,0.45)', stroke: K.rgba(pal.lineRgb, 0.35), strokeWidth: 1.8, listening: false
          });
          const ring = new Konva.Ellipse({
            x: pd.x, y: pd.y, radiusX: pd.rx * 0.3, radiusY: pd.ry * 0.3,
            stroke: '#FFFFFF', strokeWidth: 1.6, opacity: 0.7, listening: false
          });
          ring._maxRX = pd.rx * 0.85;
          ring._maxRY = pd.ry * 0.85;
          ring._phase = i * 1.4;
          animRefs.puddles.push(ring);
          parent.add(p, ring);
        });
      }

      // Cozy Porch Step bridging Front Door straight onto The Yard stepping-stone path!
      if (!layout.compact) {
        const px = door.x + door.w + 2;
        const py = door.y + door.h - 24;
        parent.add(new Konva.Rect({ x: px, y: py + 4, width: 32, height: 14, cornerRadius: 4, fill: pal.stoneDark, stroke: pal.line, strokeWidth: 2.4, listening: false }));
        parent.add(new Konva.Rect({ x: px - 2, y: py, width: 30, height: 8, cornerRadius: 3, fill: pal.stoneLight, stroke: pal.line, strokeWidth: 2, listening: false }));
      }

      // Curved Flagstone Stepping-Stone Path EXITING RIGHT FROM THE FRONT DOOR!
      const startX = layout.compact ? yard.x + 28 : door.x + door.w + 18;
      const startY = layout.compact ? groundBoxY + 46 : door.y + door.h - 14;
      const stones = layout.compact
        ? [
          { x: startX + 20, y: startY, rx: 20, ry: 10 },
          { x: startX + 76, y: startY + 12, rx: 22, ry: 10 },
          { x: startX + 138, y: startY + 26, rx: 20, ry: 10 },
          { x: startX + 198, y: startY + 42, rx: 22, ry: 10 }
        ]
        : [
          { x: startX + 24, y: startY - 4, rx: 22, ry: 11 },
          { x: startX + 78, y: startY - 14, rx: 24, ry: 11 },
          { x: startX + 136, y: startY - 26, rx: 22, ry: 10 },
          { x: startX + 198, y: startY - 36, rx: 24, ry: 11 },
          { x: startX + 262, y: startY - 42, rx: 21, ry: 10 }
        ];
      stones.forEach((st, i) => {
        parent.add(new Konva.Ellipse({ x: st.x + 2, y: st.y + 3, radiusX: st.rx, radiusY: st.ry, fill: pal.stoneDark, listening: false }));
        parent.add(new Konva.Ellipse({ x: st.x, y: st.y, radiusX: st.rx, radiusY: st.ry, fill: pal.stoneLight, stroke: pal.line, strokeWidth: 2.3, rotation: (i % 2 === 0 ? -5 : 6), listening: false }));
        parent.add(new Konva.Arc({ x: st.x - 4, y: st.y - 2, innerRadius: st.rx * 0.4, outerRadius: st.rx * 0.65, angle: 70, rotation: 210, fill: '#FFFFFF', opacity: 0.35, listening: false }));
      });

      // Wildflower clusters (clear of mailbox & stones; clickable!)
      [
        { x: yard.x + yard.w * 0.14, y: yard.y + yard.h * 0.72, col: pal.pink },
        { x: yard.x + yard.w * 0.87, y: yard.y + yard.h * 0.80, col: '#FDE047' },
        { x: yard.x + yard.w * 0.68, y: yard.y + yard.h * 0.30, col: '#FDE047' },
        { x: yard.x + yard.w * 0.42, y: yard.y + yard.h * 0.36, col: pal.pink }
      ].forEach(fl => {
        const fg = new Konva.Group({ x: fl.x, y: fl.y, name: 'flower' });
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          fg.add(new Konva.Circle({ x: Math.cos(a) * 5.2, y: Math.sin(a) * 5.2, radius: 4, fill: fl.col, stroke: pal.line, strokeWidth: 1.6 }));
        }
        fg.add(new Konva.Circle({ radius: 3.2, fill: pal.orange, stroke: pal.line, strokeWidth: 1.2 }));
        fg.on('click tap', () => {
          callbacks.onAmbientTap && callbacks.onAmbientTap('flower');
          const p = fg.getAbsolutePosition();
          spawnSparkles(p.x, p.y, 6, [fl.col, '#FEF08A', '#86EFAC']);
        });
        fg.on('mouseenter', () => { stage.container().style.cursor = 'pointer'; });
        fg.on('mouseleave', () => { stage.container().style.cursor = 'default'; });
        parent.add(fg);
      });

      // Spinning Pinwheel in upper-right yard corner
      const pw = yard.pinwheel;
      parent.add(new Konva.Line({ points: [pw.x, pw.y, pw.x, pw.y + 52], stroke: pal.line, strokeWidth: 3.4, lineCap: 'round', listening: false }));
      const blades = new Konva.Group({ x: pw.x, y: pw.y, listening: false });
      [
        { rot: 0, fill: pal.pink }, { rot: 90, fill: '#FDE047' },
        { rot: 180, fill: pal.blue }, { rot: 270, fill: pal.green }
      ].forEach(b => {
        blades.add(new Konva.Line({ points: [0, 0, -18, -6, -6, -18], closed: true, rotation: b.rot, fill: b.fill, stroke: pal.line, strokeWidth: 2, lineJoin: 'round' }));
      });
      blades.add(new Konva.Circle({ radius: 4, fill: pal.card, stroke: pal.line, strokeWidth: 2 }));
      animRefs.pinwheel = blades;
      parent.add(blades);

      // Kindness Mailbox standing along the garden path!
      const mb = yard.mailbox;
      const mg = new Konva.Group({ x: mb.x + mb.w / 2, y: mb.y + mb.h, offsetX: 30, offsetY: 78, name: 'mailbox', listening: false });
      mg.add(new Konva.Rect({ x: 25, y: 40, width: 10, height: 38, cornerRadius: 2, fill: pal.orange, stroke: pal.line, strokeWidth: 2.6 }));
      mg.add(new Konva.Path({ data: 'M10 42 V24 A18 18 0 0 1 46 24 V42 Z', fill: pal.blue, stroke: pal.line, strokeWidth: 2.8 }));
      mg.add(new Konva.Rect({ x: 22, y: 20, width: 26, height: 22, cornerRadius: 3, fill: K.lighten(pal.blue, 0.14), stroke: pal.line, strokeWidth: 2.6 }));
      // Flag pivoted at bottom of stem
      const flag = new Konva.Group({ x: 38, y: 25, rotation: 0 });
      flag.add(new Konva.Line({ points: [0, 0, 0, -18], stroke: pal.line, strokeWidth: 2.6, lineCap: 'round' }));
      flag.add(new Konva.Line({ points: [0, -18, 13, -14, 0, -9], closed: true, fill: pal.pink, stroke: pal.line, strokeWidth: 2, lineJoin: 'round' }));
      mg.add(flag);
      animRefs.mailboxFlag = flag;
      animRefs.mailboxGroup = mg;
      parent.add(mg);
    }

    function drawCalmCornerGazebo(parent, rc) {
      const { x, y, w, h, roofH, interior } = rc;

      // Ground shadow under timber deck
      parent.add(new Konva.Rect({ x: x + 6, y: y + roofH + 4, width: w - 8, height: h - roofH + 2, cornerRadius: 18, fill: pal.shadow, opacity: pal.isDark ? 0.5 : 0.8, listening: false }));

      // Interior trellis lattice backdrop for high readability
      parent.add(new Konva.Rect({
        x: interior.x - 2, y: interior.y - 2, width: interior.w + 4, height: interior.h + 10, cornerRadius: [0, 0, 18, 18],
        fill: pal.isDark ? K.rgba(pal.cardRgb, 0.92) : K.rgba(pal.surfaceRgb, 0.94),
        stroke: pal.line, strokeWidth: 3.2, listening: false
      }));
      // Subtle lattice diamond lines
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(interior.x, interior.y, interior.w, interior.h - 14, [0, 0, 14, 14]);
          ctx.clip();
          ctx.strokeStyle = K.rgba(pal.lineRgb, 0.08);
          ctx.lineWidth = 1.6;
          for (let dx = -interior.h; dx < interior.w + interior.h; dx += 26) {
            ctx.beginPath();
            ctx.moveTo(interior.x + dx, interior.y);
            ctx.lineTo(interior.x + dx + interior.h, interior.y + interior.h);
            ctx.moveTo(interior.x + dx + interior.h, interior.y);
            ctx.lineTo(interior.x + dx, interior.y + interior.h);
            ctx.stroke();
          }
          ctx.restore();
        }
      }));

      // Wooden deck floor
      const deckY = interior.y + interior.h - 18;
      parent.add(new Konva.Rect({
        x: interior.x - 2, y: deckY, width: interior.w + 4, height: 26, cornerRadius: [0, 0, 16, 16],
        fillLinearGradientStartPoint: { x: 0, y: deckY },
        fillLinearGradientEndPoint: { x: 0, y: deckY + 26 },
        fillLinearGradientColorStops: [0, pal.woodLight, 1, pal.wood],
        stroke: pal.line, strokeWidth: 3, listening: false
      }));

      // Three plush quilted floor cushions
      [
        { cx: interior.x + interior.w * 0.24, col: pal.blue },
        { cx: interior.x + interior.w * 0.50, col: pal.pink },
        { cx: interior.x + interior.w * 0.76, col: pal.green }
      ].forEach(c => {
        const cy = deckY + 4;
        parent.add(new Konva.Ellipse({ x: c.cx, y: cy + 2, radiusX: Math.min(48, interior.w * 0.145), radiusY: 16, fill: K.rgba(pal.shadowRgb, 0.15), listening: false }));
        parent.add(new Konva.Ellipse({ x: c.cx, y: cy, radiusX: Math.min(48, interior.w * 0.145), radiusY: 15, fill: c.col, opacity: pal.isDark ? 0.65 : 0.45, stroke: pal.line, strokeWidth: 2.2, listening: false }));
        parent.add(new Konva.Circle({ x: c.cx, y: cy, radius: 2.6, fill: pal.line, opacity: 0.4, listening: false }));
      });

      // Corner timber support posts & curved knee braces
      [interior.x + 2, interior.x + interior.w - 10].forEach((px, idx) => {
        parent.add(new Konva.Rect({ x: px, y: interior.y - 4, width: 8, height: interior.h + 12, fill: pal.woodLight, stroke: pal.line, strokeWidth: 2.4, listening: false }));
        const dir = idx === 0 ? 1 : -1;
        parent.add(new Konva.Line({ points: [px + 4, interior.y + 22, px + 4 + dir * 20, interior.y + 2], stroke: pal.line, strokeWidth: 3, lineCap: 'round', listening: false }));
      });

      // Swaying Hanging Glass Lanterns under awning
      animRefs.lanterns = [];
      [interior.x + interior.w * 0.18, interior.x + interior.w * 0.82].forEach((lx, i) => {
        const lg = new Konva.Group({ x: lx, y: interior.y - 2, listening: false });
        const glow = new Konva.Circle({
          x: 0, y: 24, radius: 28,
          fillRadialGradientStartPoint: { x: 0, y: 0 },
          fillRadialGradientStartRadius: 2,
          fillRadialGradientEndPoint: { x: 0, y: 0 },
          fillRadialGradientEndRadius: 28,
          fillRadialGradientColorStops: [0, 'rgba(254,240,138,0.58)', 1, 'rgba(254,240,138,0)'],
          opacity: (pal.isDark || sceneState.weather === 'rainy') ? 0.9 : 0.45
        });
        lg.add(glow);
        lg.add(new Konva.Line({ points: [0, 0, 0, 15], stroke: pal.line, strokeWidth: 2 }));
        lg.add(new Konva.Rect({ x: -7, y: 15, width: 14, height: 16, cornerRadius: 5, fill: '#FEF08A', stroke: pal.line, strokeWidth: 2 }));
        lg.add(new Konva.Line({ points: [-9, 16, 0, 11, 9, 16], closed: true, fill: pal.orange, stroke: pal.line, strokeWidth: 1.8 }));
        lg._phase = i * 2.1;
        animRefs.lanterns.push(lg);
        parent.add(lg);
      });

      // Scalloped Striped Canvas Gazebo Awning Roof
      const stripeCount = 7;
      const stripeW = w / stripeCount;
      parent.add(new Konva.Shape({
        listening: false,
        sceneFunc: (ctx) => {
          ctx.beginPath();
          ctx.roundRect(x, y, w, roofH, [18, 18, 4, 4]);
          ctx.save();
          ctx.clip();
          for (let i = 0; i < stripeCount; i++) {
            ctx.fillStyle = i % 2 === 0 ? pal.blue : K.lighten(pal.blue, 0.22);
            ctx.fillRect(x + i * stripeW, y, stripeW + 1, roofH);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(x, y, w, 10);
          ctx.restore();
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 3.4;
          ctx.stroke();

          // Scalloped awning edge
          ctx.beginPath();
          for (let i = 0; i < stripeCount; i++) {
            const sx = x + i * stripeW + stripeW / 2;
            ctx.moveTo(x + i * stripeW, y + roofH);
            ctx.arc(sx, y + roofH, stripeW / 2, Math.PI, 0, true);
          }
          ctx.fillStyle = pal.blue;
          ctx.fill();
          ctx.strokeStyle = pal.line;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }));
    }

    function buildHouseAndYardLayer() {
      houseLayer.destroyChildren();
      dropHighlightGroup = new Konva.Group({ listening: false });
      dropZoneNodes = {};

      const { house, yard, recharge } = layout;

      // Foundation plinth + shadow anchoring Happy House onto meadow
      houseLayer.add(new Konva.Rect({
        x: house.wallX + 6, y: house.foundationY - 2, width: house.wallW, height: house.foundationH + 4,
        cornerRadius: [0, 0, 12, 12], fill: K.rgba(pal.shadowRgb, 0.3), listening: false
      }));
      houseLayer.add(new Konva.Rect({
        x: house.wallX - 6, y: house.foundationY - 2, width: house.wallW + 12, height: house.foundationH,
        cornerRadius: [0, 0, 12, 12], fill: pal.stoneDark, stroke: pal.line, strokeWidth: 3.4, listening: false
      }));
      for (let fx = house.wallX + 42; fx < house.wallX + house.wallW; fx += 58) {
        houseLayer.add(new Konva.Line({ points: [fx, house.foundationY, fx, house.foundationY + house.foundationH - 3], stroke: K.rgba(pal.lineRgb, 0.28), strokeWidth: 2, listening: false }));
      }

      // Outer interior frame hard drop shadow
      houseLayer.add(new Konva.Rect({
        x: house.wallX + 7, y: house.loft.y + 4, width: house.wallW, height: house.loft.h + house.living.h,
        cornerRadius: [0, 0, 16, 16], fill: pal.shadow, opacity: pal.isDark ? 0.65 : 0.9, listening: false
      }));

      // Clipped interiors group
      const interiorClip = new Konva.Group({
        clipFunc: (ctx) => {
          ctx.beginPath();
          ctx.roundRect(house.wallX, house.loft.y, house.wallW, house.loft.h + house.living.h, [0, 0, 14, 14]);
        }
      });
      drawLoftInterior(interiorClip, house.loft);
      drawLivingInterior(interiorClip, house.living, house.door);
      houseLayer.add(interiorClip);

      // Thick cutaway timber outer border
      houseLayer.add(new Konva.Rect({
        x: house.wallX, y: house.loft.y, width: house.wallW, height: house.loft.h + house.living.h,
        cornerRadius: [0, 0, 14, 14], stroke: pal.line, strokeWidth: 4, listening: false
      }));

      // Shingled roof + chimney + gable + fairy lights
      drawShingledRoof(houseLayer, house.x, house.y, house.w, house.roofH);

      // Connected Front Yard (right bottom, level with door!)
      drawConnectedYard(houseLayer, yard, house.door);

      // Calm Corner Gazebo (upper right hillside)
      drawCalmCornerGazebo(houseLayer, recharge);

      // Animated swaying grass tufts along yard edges
      animRefs.grassTufts = [];
      [
        { x: house.wallX - 24, y: house.foundationY + 6 },
        { x: yard.x + yard.w * 0.14, y: yard.y + yard.h - 24 },
        { x: yard.x + yard.w * 0.72, y: yard.y + yard.h - 32 },
        { x: yard.x + yard.w * 0.92, y: yard.y + yard.h - 54 },
        { x: recharge.x - 16, y: recharge.y + recharge.h - 4 }
      ].forEach((gt, i) => {
        const g = new Konva.Path({
          x: gt.x, y: gt.y,
          data: 'M0 0 Q-6 -14 -12 -18 M0 0 Q0 -18 2 -24 M0 0 Q6 -14 12 -16',
          stroke: pal.grassLight, strokeWidth: 3.4, lineCap: 'round', listening: false
        });
        g._phase = i * 1.1;
        animRefs.grassTufts.push(g);
        houseLayer.add(g);
      });

      // Drop-zone animated dashed highlight overlays
      ['loft', 'living', 'yard', 'recharge'].forEach(key => {
        const r = getZoneRect(key);
        const hi = new Konva.Rect({
          x: r.x + 3, y: r.y + 3, width: r.w - 6, height: r.h - 6,
          cornerRadius: 14,
          fill: K.rgba(pal.orangeRgb, 0.16),
          stroke: pal.orange,
          strokeWidth: 4,
          dash: [12, 8],
          visible: false,
          listening: false
        });
        dropZoneNodes[key] = hi;
        dropHighlightGroup.add(hi);
      });
      houseLayer.add(dropHighlightGroup);
    }

    // =========================================================
    // BUDDIES SYNC & SMOOTH ARC-HOP TWEENS
    // =========================================================
    function sortBuddiesByDepth() {
      const entries = Array.from(buddyMap.values()).filter(b => b.id !== dragId);
      entries.sort((a, b) => a.y - b.y);
      entries.forEach((b, i) => {
        b.entry.root.zIndex(i);
      });
    }

    function syncStudents(students, opts = {}) {
      sceneState.students = students;
      const alive = new Set();

      students.forEach(s => {
        alive.add(s.id);
        const target = studentSpotToWorld(s);
        const sig = `${s.zone}|${s.room}|${s.species}|${s.colorIdx}|${s.accessory}|${s.name}|${s.cheers}|${JSON.stringify(s.stamps || {})}|${layout.buddySize}`;
        const existing = buddyMap.get(s.id);

        if (existing && existing.sig === sig && !opts.forceRebuild) {
          const movedFar = Math.hypot(target.x - existing.targetX, target.y - existing.targetY) > 12;
          existing.student = s;
          if (movedFar && !opts.instant) {
            existing.hop = {
              t: 0, dur: 0.48,
              fromX: existing.x, fromY: existing.y,
              toX: target.x, toY: target.y,
              arcH: Math.min(92, Math.max(28, Math.hypot(target.x - existing.x, target.y - existing.y) * 0.28))
            };
          } else if (opts.instant || !existing.hop) {
            existing.x = target.x;
            existing.y = target.y;
            existing.entry.root.position({ x: target.x, y: target.y });
          }
          existing.targetX = target.x;
          existing.targetY = target.y;
          return;
        }

        const prevX = existing ? existing.x : target.x;
        const prevY = existing ? existing.y : target.y;
        const prevMood = existing ? existing.student.zone : s.zone;
        if (existing) existing.entry.root.destroy();

        const entry = K.createBuddyGroup(s, pal, layout.buddySize, C.STAMPS);
        const startAtTarget = !existing || opts.instant || (existing.id === dragId);
        const startX = startAtTarget ? target.x : prevX;
        const startY = startAtTarget ? target.y : prevY;
        entry.root.position({ x: startX, y: startY });
        entry.root.listening(false); // Accessible proxies handle focus/click/drag seamlessly!
        buddiesLayer.add(entry.root);

        const rec = {
          id: s.id,
          sig,
          student: s,
          entry,
          x: startX,
          y: startY,
          targetX: target.x,
          targetY: target.y,
          hop: (!startAtTarget && Math.hypot(target.x - prevX, target.y - prevY) > 14) ? {
            t: 0,
            dur: prevMood !== s.zone ? 0.52 : 0.36,
            fromX: prevX, fromY: prevY,
            toX: target.x, toY: target.y,
            arcH: Math.min(100, Math.max(26, Math.hypot(target.x - prevX, target.y - prevY) * 0.28))
          } : null,
          cheer: 0,
          hover: false,
          spotlight: 0,
          scalePulse: 0
        };
        buddyMap.set(s.id, rec);
      });

      // Clean up removed buddies
      Array.from(buddyMap.keys()).forEach(id => {
        if (!alive.has(id)) {
          buddyMap.get(id).entry.root.destroy();
          buddyMap.delete(id);
        }
      });

      sortBuddiesByDepth();
      buddiesLayer.batchDraw();
    }

    function updateBuddyCheer(id, cheers) {
      const rec = buddyMap.get(id);
      if (!rec) return;
      rec.student.cheers = cheers;
      const g = rec.entry.starGroup;
      const lbl = rec.entry.starLabel;
      g.visible(cheers > 0);
      lbl.text(`★ ${cheers}`);
      const w = Math.max(28, lbl.width() + 10);
      const sh = g.findOne('.starShadow');
      const bg = g.findOne('.starBg');
      if (sh) { sh.x(-w / 2 + 1.5); sh.width(w); }
      if (bg) { bg.x(-w / 2); bg.width(w); }
      lbl.x(-w / 2);
      lbl.width(w);
      rec.cheer = 1;
      buddiesLayer.batchDraw();
    }

    function triggerBuddyCheer(id) {
      const rec = buddyMap.get(id);
      if (!rec) return;
      rec.cheer = 1;
      spawnSparkles(rec.x, rec.y - layout.buddySize * 0.72, 6, ['#FDE047', pal.orange, pal.pink, '#FFFFFF']);
    }

    function triggerBuddySpotlight(id) {
      const rec = buddyMap.get(id);
      if (!rec) return;
      rec.spotlight = 1;
      rec.cheer = 0.85;
    }

    function setBuddyHover(id, on) {
      const rec = buddyMap.get(id);
      if (rec) rec.hover = Boolean(on);
    }

    function getBuddyAnchor(id) {
      const rec = buddyMap.get(id);
      if (!rec) return null;
      return { x: rec.x, y: rec.y, size: layout.buddySize };
    }

    // =========================================================
    // DRAG & DROP PHYSICS IN KONVA
    // =========================================================
    function startBuddyDrag(id, clientX, clientY) {
      const rec = buddyMap.get(id);
      if (!rec) return;
      dragId = id;
      rec.hop = null;
      dragLastX = clientX;
      dragTilt = 0;
      rec.entry.root.moveTo(fxLayer);
      updateBuddyDrag(clientX, clientY);
    }

    function updateBuddyDrag(clientX, clientY) {
      if (!dragId) return;
      const rec = buddyMap.get(dragId);
      if (!rec) return;
      const box = container.getBoundingClientRect();
      const lx = clientX - box.left;
      const ly = clientY - box.top + layout.buddySize * 0.16;
      const vx = clientX - dragLastX;
      dragLastX = clientX;
      dragTilt = clamp(dragTilt * 0.7 + vx * 0.48, -14, 14);
      rec.x = lx;
      rec.y = ly;
      rec.entry.root.position({ x: lx, y: ly });
      rec.entry.bodyRig.rotation(dragTilt);
      rec.entry.bodyRig.scale({ x: rec.entry.scale * 1.14, y: rec.entry.scale * 1.14 });
      rec.entry.shadow.scale({ x: 1.32, y: 1.25 });
      rec.entry.shadow.opacity(0.22);

      const zoneKey = findDropZoneAtPoint(lx, ly);
      setActiveDropZone(zoneKey);
      fxLayer.batchDraw();
    }

    function endBuddyDrag(id) {
      const rec = buddyMap.get(id);
      dragId = null;
      setActiveDropZone(null);
      if (!rec) return;
      rec.entry.root.moveTo(buddiesLayer);
      rec.entry.bodyRig.rotation(0);
      rec.entry.bodyRig.scale({ x: rec.entry.scale, y: rec.entry.scale });
      rec.entry.shadow.scale({ x: 1, y: 1 });
      rec.entry.shadow.opacity(1);
      rec.scalePulse = 1;
      sortBuddiesByDepth();
      buddiesLayer.batchDraw();
    }

    function findDropZoneAtPoint(lx, ly) {
      if (!layout) return null;
      const checks = [
        ['loft', layout.house.loft],
        ['living', layout.house.living],
        ['recharge', layout.recharge],
        ['yard', layout.yard]
      ];
      for (let i = 0; i < checks.length; i++) {
        const [key, r] = checks[i];
        if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return key;
      }
      return null;
    }

    function setActiveDropZone(zoneKey) {
      if (activeDropZone === zoneKey) return;
      activeDropZone = zoneKey;
      Object.keys(dropZoneNodes).forEach(k => dropZoneNodes[k].visible(k === zoneKey));
      houseLayer.batchDraw();
    }

    // =========================================================
    // FX: SPARKLES, CONFETTI, DOORBELL CHIME, MAILBOX, SMOKE
    // =========================================================
    function spawnSparkles(x, y, count = 7, colors) {
      if (REDUCED_MOTION()) return;
      const palette = colors || ['#FDE047', pal.orange, pal.pink, '#38BDF8', '#4ADE80'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.45 - 0.22);
        const spd = 48 + Math.random() * 72;
        const r = 5 + Math.random() * 5;
        const shape = new Konva.Shape({
          x, y, listening: false,
          sceneFunc: (ctx) => {
            K.drawDiamondStar(ctx, 0, 0, r);
            ctx.fillStyle = palette[i % palette.length];
            ctx.fill();
            ctx.strokeStyle = pal.line;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        });
        fxLayer.add(shape);
        particles.push({ node: shape, x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 36, g: 140, rot: Math.random() * 360, vRot: (Math.random() - 0.5) * 260, life: 0, maxLife: 0.58 + Math.random() * 0.24 });
      }
    }

    function launchConfetti(count = 58) {
      if (REDUCED_MOTION()) return;
      const colors = [pal.pink, pal.orange, pal.green, pal.blue, '#FDE047', '#4ADE80'];
      for (let i = 0; i < count; i++) {
        const x = layout.W * (0.08 + Math.random() * 0.84);
        const y = -16 - Math.random() * 90;
        const shape = new Konva.Rect({
          x, y, width: 10 + Math.random() * 5, height: 6 + Math.random() * 4, cornerRadius: 2,
          fill: colors[i % colors.length], stroke: pal.line, strokeWidth: 1.4, listening: false
        });
        fxLayer.add(shape);
        particles.push({
          node: shape, x, y,
          vx: (Math.random() - 0.5) * 140,
          vy: 100 + Math.random() * 140,
          g: 170,
          wobble: Math.random() * Math.PI * 2,
          rot: Math.random() * 360,
          vRot: (Math.random() - 0.5) * 380,
          life: 0,
          maxLife: 1.85 + Math.random() * 0.9
        });
      }
    }

    function triggerDoorbellFX() {
      animRefs.doorSwingVel = 3.2;
      const cx = layout.house.door.x - 14;
      const cy = layout.house.door.y + layout.house.door.h * 0.48;
      for (let i = 0; i < 2; i++) {
        const ring = new Konva.Circle({ x: cx, y: cy, radius: 10, stroke: pal.orange, strokeWidth: 3.2, opacity: 0.9, listening: false });
        fxLayer.add(ring);
        ripples.push({ node: ring, life: -i * 0.16, maxLife: 0.65, maxR: 54 });
      }
      spawnSparkles(layout.house.door.x + layout.house.door.w * 0.5, layout.house.door.y + 34, 6);
    }

    function triggerMailboxFX() {
      animRefs.mailboxFlagTarget = animRefs.mailboxFlagTarget === 0 ? -90 : 0;
      animRefs.mailboxBounce = 1;
      spawnSparkles(layout.yard.mailbox.x + 24, layout.yard.mailbox.y + 12, 6, [pal.pink, '#FDE047', pal.blue]);
    }

    // =========================================================
    // UNIFIED 60FPS ANIMATION LOOP
    // =========================================================
    function startAnimationLoop() {
      if (anim) anim.stop();
      lastTimeSec = performance.now() / 1000;

      anim = new Konva.Animation((frame) => {
        if (!frame || document.hidden || !layout) return;
        const nowSec = performance.now() / 1000;
        const dt = Math.min(0.05, Math.max(0.001, nowSec - lastTimeSec));
        lastTimeSec = nowSec;
        clockSec += dt;
        const reduced = REDUCED_MOTION();
        const { W, H } = layout;

        // --- Atmosphere ---
        let atmDirty = false;
        if (animRefs.sunRays && !reduced) {
          animRefs.sunRays.rotate(dt * 12);
          atmDirty = true;
        }
        if (animRefs.sunGroup && !reduced) {
          const s = (1 + Math.sin(clockSec * 1.9) * 0.035) * animRefs.sunHoverScale;
          animRefs.sunGroup.scale({ x: s, y: s });
        }
        animRefs.stars.forEach(st => {
          const show = pal.isDark || sceneState.isFullHouse;
          st.opacity(show ? (reduced ? 0.8 : 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(clockSec * 2.4 + st._phase))) : 0);
        });
        if (pal.isDark || sceneState.isFullHouse || !reduced) bgLayer.batchDraw();

        // Clouds drift & playful bounce
        const cloudMult = sceneState.weather === 'breezy' ? 3.2 : (sceneState.weather === 'rainy' ? 1.4 : 1);
        animRefs.clouds.forEach(cl => {
          if (!reduced) {
            let nx = cl.x() + cl._speed * cloudMult * dt;
            if (nx > W + 40) nx = -180;
            cl.x(nx);
          }
          if (cl._bounce > 0) {
            cl._bounce = Math.max(0, cl._bounce - dt * 2.6);
            const sq = 1 + Math.sin(cl._bounce * Math.PI * 3) * cl._bounce * 0.14;
            cl.scale({ x: cl._scale * sq, y: cl._scale * (2 - sq) });
          } else {
            cl.scale({ x: cl._scale, y: cl._scale });
          }
          atmDirty = true;
        });

        animRefs.birds.forEach((b, i) => {
          if (reduced) return;
          let nx = b.x() + b._spd * dt;
          if (nx > W + 40) nx = -40;
          b.position({ x: nx, y: b._baseY + Math.sin(clockSec * 1.6 + i) * 10 });
          atmDirty = true;
        });

        animRefs.windLines.forEach((wl, i) => {
          if (reduced) return;
          let nx = wl.x() + wl._spd * dt;
          if (nx > W + 60) nx = -280;
          wl.x(nx);
          wl.dashOffset(wl.dashOffset() - dt * 160);
          wl.opacity(0.35 + 0.55 * (0.5 + 0.5 * Math.sin(clockSec * 1.4 + i)));
          atmDirty = true;
        });

        animRefs.leaves.forEach(lf => {
          if (reduced) return;
          let nx = lf.x() + lf._spd * dt;
          if (nx > W + 30) nx = -30;
          lf.position({ x: nx, y: lf._baseY + Math.sin(clockSec * 2.6 + lf._phase) * 24 });
          lf.rotate(dt * 150);
          atmDirty = true;
        });

        animRefs.rainDrops.forEach(dr => {
          if (reduced) return;
          let nx = dr.x() - dr._spd * 0.25 * dt;
          let ny = dr.y() + dr._spd * dt;
          if (ny > H + 30 || nx < -40) {
            ny = -30;
            nx = Math.random() * (W + 180) - 20;
          }
          dr.position({ x: nx, y: ny });
          atmDirty = true;
        });

        animRefs.fireflies.forEach(ff => {
          const active = pal.isDark || sceneState.isFullHouse;
          if (!active) { ff.opacity(0); return; }
          const glow = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(clockSec * 2.1 + ff._phase));
          ff.opacity(glow);
          if (!reduced) {
            ff.position({
              x: ff._bx + Math.sin(clockSec * 0.9 + ff._phase) * 16,
              y: ff._by + Math.cos(clockSec * 1.2 + ff._phase * 1.3) * 11
            });
          }
          atmDirty = true;
        });

        // Chimney smoke puffs & Party Hearts
        if (animRefs._chimneyTop && !reduced) {
          if (Math.random() < (sceneState.isFullHouse ? 0.08 : 0.045)) {
            const ct = animRefs._chimneyTop;
            if (sceneState.isFullHouse && Math.random() < 0.6) {
              const h = new Konva.Text({ x: ct.x - 8, y: ct.y, text: Math.random() < 0.5 ? '💛' : '💖', fontSize: 16, listening: false });
              sceneAnimLayer.add(h);
              animRefs.partyHearts.push({ node: h, x: ct.x - 8, y: ct.y, vx: 12 + Math.random() * 14, vy: -34 - Math.random() * 20, life: 0, maxLife: 1.9 });
            } else {
              const c = new Konva.Circle({ x: ct.x, y: ct.y, radius: 7 + Math.random() * 4, fill: pal.isDark ? '#CBD5E1' : '#FFFFFF', stroke: K.rgba(pal.lineRgb, 0.55), strokeWidth: 2, opacity: 0.78, listening: false });
              sceneAnimLayer.add(c);
              animRefs.smokePuffs.push({ node: c, x: ct.x, y: ct.y, vx: (sceneState.weather === 'breezy' ? 42 : 12) + Math.random() * 10, vy: -24 - Math.random() * 14, life: 0, maxLife: 2.2 });
            }
          }
        }
        [animRefs.smokePuffs, animRefs.partyHearts].forEach(arr => {
          for (let i = arr.length - 1; i >= 0; i--) {
            const p = arr[i];
            p.life += dt;
            if (p.life >= p.maxLife) { p.node.destroy(); arr.splice(i, 1); continue; }
            const k = p.life / p.maxLife;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.node.position({ x: p.x, y: p.y });
            if (arr === animRefs.smokePuffs) p.node.scale({ x: 0.7 + k * 1.1, y: 0.7 + k * 1.1 });
            p.node.opacity((1 - k) * 0.8);
            atmDirty = true;
          }
        });
        if (atmDirty) sceneAnimLayer.batchDraw();

        // --- House props & ambient motion ---
        let hDirty = false;
        const warmthScale = 0.5 + sceneState.warmth * 0.62;
        if (animRefs.fireOuter && !reduced) {
          const flick = Math.sin(clockSec * 11) * 0.08 + Math.cos(clockSec * 17) * 0.05;
          animRefs.fireOuter.scale({ x: warmthScale * (1 + flick * 0.6), y: warmthScale * (1 + flick) });
          animRefs.fireMid.scale({ x: warmthScale * (1 - flick * 0.5), y: warmthScale * (1 + flick * 1.2) });
          animRefs.fireInner.scale({ x: warmthScale, y: warmthScale * (1 - flick) });
          hDirty = true;
        }
        // Mantel clock ticks live!
        if (animRefs.clockHourHand && animRefs.clockMinHand) {
          const d = new Date();
          const minDeg = d.getMinutes() * 6 + d.getSeconds() * 0.1;
          const hrDeg = (d.getHours() % 12) * 30 + d.getMinutes() * 0.5;
          animRefs.clockMinHand.rotation(minDeg);
          animRefs.clockHourHand.rotation(hrDeg);
          hDirty = true;
        }
        // Twinkling fairy lights
        const glowLights = pal.isDark || sceneState.isFullHouse || sceneState.weather === 'rainy';
        animRefs.fairyBulbs.forEach(b => {
          const tw = sceneState.isFullHouse ? (0.35 + 0.65 * Math.sin(clockSec * 7 + b._phase)) : (glowLights ? (0.28 + 0.14 * Math.sin(clockSec * 2 + b._phase)) : 0.08);
          b._glow.opacity(clamp(tw, 0.05, 0.65));
          hDirty = true;
        });
        // Pinwheel spin
        if (animRefs.pinwheel && !reduced) {
          const pwSpd = sceneState.weather === 'breezy' ? 280 : (sceneState.weather === 'rainy' ? 28 : 72);
          animRefs.pinwheel.rotate(pwSpd * dt);
          hDirty = true;
        }
        // Rain puddle ripples
        animRefs.puddles.forEach(ring => {
          const t = ((clockSec * 0.8 + ring._phase) % 1);
          ring.radiusX(ring._maxRX * (0.2 + t * 0.85));
          ring.radiusY(ring._maxRY * (0.2 + t * 0.85));
          ring.opacity((1 - t) * 0.72);
          hDirty = true;
        });
        // Grass tufts & hanging lanterns gentle sway
        if (!reduced) {
          const swayAmt = sceneState.weather === 'breezy' ? 11 : 4.5;
          animRefs.grassTufts.forEach(g => {
            g.rotation(Math.sin(clockSec * (sceneState.weather === 'breezy' ? 4.5 : 2.1) + g._phase) * swayAmt);
            hDirty = true;
          });
          animRefs.lanterns.forEach(l => {
            l.rotation(Math.sin(clockSec * (sceneState.weather === 'breezy' ? 3 : 1.4) + l._phase) * (sceneState.weather === 'breezy' ? 7 : 2.8));
            hDirty = true;
          });
        }
        // Front Door swing spring
        if (animRefs.doorPanel) {
          const targetSwing = animRefs.doorHover ? 0.24 : 0;
          const force = (targetSwing - animRefs.doorSwing) * 18 - animRefs.doorSwingVel * 4.5;
          animRefs.doorSwingVel += force * dt;
          animRefs.doorSwing = clamp(animRefs.doorSwing + animRefs.doorSwingVel * dt, 0, 0.72);
          animRefs.doorPanel.scaleX(1 - animRefs.doorSwing * 0.75);
          if (animRefs.doorOpenGlow) animRefs.doorOpenGlow.opacity(animRefs.doorSwing * 1.15);
          if (Math.abs(animRefs.doorSwing) > 0.004 || Math.abs(animRefs.doorSwingVel) > 0.004) hDirty = true;
        }
        // Mailbox flag flip & bounce
        if (animRefs.mailboxFlag) {
          animRefs.mailboxFlagAngle += (animRefs.mailboxFlagTarget - animRefs.mailboxFlagAngle) * Math.min(1, dt * 10);
          animRefs.mailboxFlag.rotation(animRefs.mailboxFlagAngle);
          if (animRefs.mailboxBounce > 0) {
            animRefs.mailboxBounce = Math.max(0, animRefs.mailboxBounce - dt * 3);
            animRefs.mailboxGroup.scale({ x: 1, y: 1 + Math.sin(animRefs.mailboxBounce * Math.PI * 2) * animRefs.mailboxBounce * 0.14 });
          } else {
            animRefs.mailboxGroup.scale({ x: 1, y: 1 });
          }
          hDirty = true;
        }
        if (animRefs.sofaGroup && animRefs.sofaBounce > 0) {
          animRefs.sofaBounce = Math.max(0, animRefs.sofaBounce - dt * 3.2);
          const s = 1 + Math.sin(animRefs.sofaBounce * Math.PI * 3) * animRefs.sofaBounce * 0.08;
          animRefs.sofaGroup.scale({ x: 2 - s, y: s });
          hDirty = true;
        }
        if (hDirty) houseLayer.batchDraw();

        // --- Drop highlight marching ants ---
        if (activeDropZone && dropZoneNodes[activeDropZone]) {
          dropZoneNodes[activeDropZone].dashOffset(-clockSec * 44);
          houseLayer.batchDraw();
        }

        // --- Buddies 60fps Idle / Dance / Hop / Cheer / Lantern Ring ---
        const nowMs = Date.now();
        let bDirty = false;
        buddyMap.forEach(rec => {
          const { entry, student } = rec;
          const phase = entry.phase || 0;
          if (rec.id !== dragId) {
            // Smooth Bézier arc hop tween between positions/zones
            if (rec.hop) {
              rec.hop.t += dt;
              const p = clamp(rec.hop.t / rec.hop.dur, 0, 1);
              const e = easeOutCubic(p);
              const bx = rec.hop.fromX + (rec.hop.toX - rec.hop.fromX) * e;
              const by = rec.hop.fromY + (rec.hop.toY - rec.hop.fromY) * e;
              const arcY = -Math.sin(p * Math.PI) * rec.hop.arcH;
              rec.x = bx;
              rec.y = by;
              entry.root.position({ x: bx, y: by });
              entry.bodyRig.y(arcY);
              entry.shadow.scale({ x: 1 - Math.sin(p * Math.PI) * 0.25, y: 1 - Math.sin(p * Math.PI) * 0.25 });
              if (p >= 1) {
                rec.hop = null;
                rec.scalePulse = 0.9;
                entry.bodyRig.y(0);
                entry.shadow.scale({ x: 1, y: 1 });
                sortBuddiesByDepth();
              }
              bDirty = true;
            } else {
              // Expressive idle life per zone mood
              let dy = 0, rot = 0, sx = entry.scale, sy = entry.scale;
              if (!reduced) {
                const ph = clockSec * (sceneState.isFullHouse && entry.mood === 'happy' ? 6.2 : (entry.mood === 'happy' ? 3.2 : 2.1)) + phase;
                if (entry.mood === 'happy') {
                  if (sceneState.isFullHouse) {
                    dy = -Math.abs(Math.sin(ph)) * 11 * entry.scale;
                    rot = Math.sin(ph) * 6.5;
                    sx *= 1 + Math.abs(Math.cos(ph)) * 0.04;
                    sy *= 1 - Math.abs(Math.cos(ph)) * 0.03;
                  } else {
                    const hop = Math.max(0, Math.sin(ph));
                    dy = -hop * hop * 8 * entry.scale;
                    sx *= 1 - hop * 0.025;
                    sy *= 1 + hop * 0.035;
                  }
                } else {
                  const br = Math.sin(ph);
                  sx *= 1 + br * 0.022;
                  sy *= 1 - br * 0.024;
                }
                const armL = entry.bodyRig.findOne('.armL');
                const armR = entry.bodyRig.findOne('.armR');
                if (armL && armR && entry.mood === 'happy') {
                  const wave = Math.sin(clockSec * 5.2 + phase) * 18;
                  armL.rotation(-wave);
                  armR.rotation(wave);
                }
                const eyes = entry.bodyRig.findOne('.eyes');
                if (eyes) {
                  const blinkCycle = (clockSec + phase * 1.7) % 4.4;
                  eyes.scaleY(blinkCycle > 4.24 ? 0.14 : 1);
                }
                const scarf = entry.bodyRig.findOne('.scarfTail');
                if (scarf && sceneState.weather === 'breezy') {
                  scarf.rotation(-12 - Math.sin(clockSec * 6 + phase) * 10);
                }
              }

              // Cheer bounce overlay
              if (rec.cheer > 0) {
                rec.cheer = Math.max(0, rec.cheer - dt * 1.8);
                const jp = Math.sin(rec.cheer * Math.PI);
                dy -= jp * 20 * entry.scale;
                rot += Math.sin(rec.cheer * Math.PI * 3) * 7 * rec.cheer;
                sx *= 1 + jp * 0.14;
                sy *= 1 + jp * 0.14;
              }
              if (rec.scalePulse > 0) {
                rec.scalePulse = Math.max(0, rec.scalePulse - dt * 3.4);
                const sq = Math.sin(rec.scalePulse * Math.PI * 2) * rec.scalePulse * 0.1;
                sx *= 1 + sq;
                sy *= 1 - sq;
              }
              if (rec.hover) {
                sx *= 1.07;
                sy *= 1.07;
                dy -= 4 * entry.scale;
              }

              entry.bodyRig.y(dy);
              entry.bodyRig.rotation(rot);
              entry.bodyRig.scale({ x: sx, y: sy });
              const shScale = clamp(1 + dy / (65 * entry.scale), 0.65, 1.06);
              entry.shadow.scale({ x: shScale, y: shScale });
              bDirty = true;
            }
          }

          // Spotlight glow (Call Next)
          if (rec.spotlight > 0) {
            rec.spotlight = Math.max(0, rec.spotlight - dt * 0.65);
            const pulse = 0.5 + 0.5 * Math.sin(clockSec * 14);
            entry.spotlight.opacity(rec.spotlight * pulse * 0.9);
            entry.spotlight.scale({ x: 1 + (1 - pulse) * 0.12, y: 1 + (1 - pulse) * 0.12 });
            bDirty = true;
          } else if (entry.spotlight.opacity() > 0) {
            entry.spotlight.opacity(0);
          }

          // Smooth continuous Lantern Ring arc in Calm Corner!
          if (entry.mood === 'recharge' && entry.lanternRing) {
            const dur = Math.max(1, sceneState.rechargeSec || 60);
            const elapsedSec = student.rechargeAt ? Math.max(0, (nowMs - student.rechargeAt) / 1000) : 0;
            const rem = Math.max(0, dur - elapsedSec);
            const pct = rem === 0 ? 1 : clamp(elapsedSec / dur, 0.03, 0.99);
            const isReady = rem <= 0.05;
            entry.lanternRing.angle(pct * 360);
            entry.lanternRing.fill(isReady ? pal.green : pal.pink);
            if (entry.lanternHalo) {
              const haloP = isReady ? (0.14 + 0.14 * Math.sin(clockSec * 5)) : 0.04;
              entry.lanternHalo.fill(K.rgba(pal.greenRgb, isReady ? haloP : 0));
            }
            if (entry.timerText) {
              const label = isReady ? 'READY!' : `${Math.ceil(rem)}s`;
              if (entry.timerText.text() !== label) {
                entry.timerText.text(label);
                entry.timerText.fill(isReady ? pal.onGreen : pal.onOrange);
                const tbg = entry.timerPill.findOne('.timerBg');
                if (tbg) tbg.fill(isReady ? pal.green : pal.orange);
              }
            }
            bDirty = true;
          }
        });
        if (bDirty) buddiesLayer.batchDraw();

        // --- FX Layer: Particles, Ripples, Fireplace Embers ---
        let fxDirty = Boolean(dragId);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) { p.node.destroy(); particles.splice(i, 1); continue; }
          const k = p.life / p.maxLife;
          p.vy += p.g * dt;
          p.x += (p.vx + (p.wobble ? Math.sin(clockSec * 7 + p.wobble) * 35 : 0)) * dt;
          p.y += p.vy * dt;
          p.rot += p.vRot * dt;
          p.node.position({ x: p.x, y: p.y });
          p.node.rotation(p.rot);
          if (p.wobble) p.node.scaleY(Math.cos(clockSec * 9 + p.wobble));
          p.node.opacity(1 - Math.pow(k, 1.5));
          fxDirty = true;
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.life += dt;
          if (rp.life < 0) continue;
          if (rp.life >= rp.maxLife) { rp.node.destroy(); ripples.splice(i, 1); continue; }
          const k = easeOutBack(Math.min(1, rp.life / rp.maxLife));
          rp.node.radius(10 + k * rp.maxR);
          rp.node.opacity((1 - rp.life / rp.maxLife) * 0.85);
          fxDirty = true;
        }
        // Subtle hearth embers floating inside fireplace
        if (floatingEmbers.length > 0) {
          fxDirty = true;
          for (let i = floatingEmbers.length - 1; i >= 0; i--) {
            const em = floatingEmbers[i];
            if (!em.node) {
              em.node = new Konva.Circle({ x: em.x, y: em.y, radius: em.r, fill: '#FDE047', listening: false });
              fxLayer.add(em.node);
            }
            em.life -= dt;
            if (em.life <= 0) { em.node.destroy(); floatingEmbers.splice(i, 1); continue; }
            em.x += em.vx * dt;
            em.y += em.vy * dt;
            em.node.position({ x: em.x, y: em.y });
            em.node.opacity(em.life / em.maxLife);
          }
        }
        if (fxDirty) fxLayer.batchDraw();

        void globalPulse;
        void clockSec;
      }, [bgLayer, sceneAnimLayer, houseLayer, buddiesLayer, fxLayer]);

      anim.start();
    }

    // =========================================================
    // PUBLIC API
    // =========================================================
    function init() {
      if (typeof Konva === 'undefined' || !container) return null;
      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(400, container.clientHeight || window.innerHeight);

      stage = new Konva.Stage({ container, width: w, height: h });
      bgLayer = new Konva.Layer({ listening: false });
      sceneAnimLayer = new Konva.Layer();
      houseLayer = new Konva.Layer();
      buddiesLayer = new Konva.Layer({ listening: false });
      fxLayer = new Konva.Layer({ listening: false });

      stage.add(bgLayer, sceneAnimLayer, houseLayer, buddiesLayer, fxLayer);

      // Direct canvas click spark feedback on empty meadow
      stage.on('click tap', (e) => {
        if (e.target === stage) {
          const p = stage.getPointerPosition();
          if (p) spawnSparkles(p.x, p.y, 3, ['#FEF08A', '#86EFAC', '#FFFFFF']);
        }
      });

      layout = computeLayout(w, h, sceneState.isPresenting, sceneState.students.length || 10);
      lastResizeKey = `${w}x${h}x${sceneState.isPresenting}`;
      buildBackgroundLayer();
      buildAtmosphereLayer();
      buildHouseAndYardLayer();
      startAnimationLoop();
      return layout;
    }

    function refreshAll(newState, opts = {}) {
      if (!stage) return layout;
      if (newState) sceneState = { ...sceneState, ...newState };
      pal = K.readThemePalette();

      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(400, container.clientHeight || window.innerHeight);
      const prevCount = layout ? layout.buddySize : 0;
      const nextLayout = computeLayout(w, h, sceneState.isPresenting, sceneState.students.length || 10);
      const resized = lastResizeKey !== `${nextLayout.W}x${nextLayout.H}x${sceneState.isPresenting}`;
      layout = nextLayout;

      if (resized) {
        stage.size({ width: layout.W, height: layout.H });
        lastResizeKey = `${layout.W}x${layout.H}x${sceneState.isPresenting}`;
      }

      if (resized || opts.rebuildWorld !== false) {
        buildBackgroundLayer();
        buildAtmosphereLayer();
        buildHouseAndYardLayer();
      }
      if (opts.rebuildWorld !== false || prevCount !== layout.buddySize || opts.syncBuddies !== false) {
        syncStudents(sceneState.students, {
          instant: Boolean(opts.instant || resized),
          forceRebuild: Boolean(opts.forceRebuild || opts.themeChanged || resized)
        });
      }
      return layout;
    }

    function updateWarmthAndAtmosphere(warmth, isFullHouse) {
      sceneState.warmth = warmth;
      const partyChanged = sceneState.isFullHouse !== isFullHouse;
      sceneState.isFullHouse = isFullHouse;
      if (animRefs.atticGlow) animRefs.atticGlow.opacity(clamp(0.2 + warmth * 0.8, 0.2, 1));
      if (animRefs.lampGlow) animRefs.lampGlow.opacity((pal.isDark || sceneState.weather === 'rainy') ? clamp(0.45 + warmth * 0.45, 0.45, 0.92) : clamp(0.18 + warmth * 0.3, 0.18, 0.5));
      animRefs.plantBuds.forEach(bud => {
        const s = 0.25 + warmth * 0.85;
        bud.scale({ x: s, y: s });
      });
      if (partyChanged && stage) {
        houseLayer.batchDraw();
        bgLayer.batchDraw();
      }
    }

    function setDoorHover(on) { animRefs.doorHover = Boolean(on); }
    function setSunHover(on) { animRefs.sunHoverScale = on ? 1.12 : 1; }
    function getLayout() { return layout; }
    function getStage() { return stage; }

    function destroy() {
      if (anim) anim.stop();
      anim = null;
      if (stage) stage.destroy();
      stage = null;
      buddyMap.clear();
    }

    return {
      init,
      refreshAll,
      syncStudents,
      updateBuddyCheer,
      updateWarmthAndAtmosphere,
      triggerBuddyCheer,
      triggerBuddySpotlight,
      setBuddyHover,
      getBuddyAnchor,
      startBuddyDrag,
      updateBuddyDrag,
      endBuddyDrag,
      findDropZoneAtPoint,
      setActiveDropZone,
      spawnSparkles,
      launchConfetti,
      triggerDoorbellFX,
      triggerMailboxFX,
      setDoorHover,
      setSunHover,
      getLayout,
      getStage,
      destroy
    };
  }

  return { create, computeLayout };
})();
