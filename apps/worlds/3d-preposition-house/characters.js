// ============================================================================
// SUNNY HOUSE 3D — PARAMETERIZED FAMILY CHARACTERS & ACTION POSES
// Zero ambience animation: idle & posed characters are 100% static.
// Optional one-shot gesture plays once and returns cleanly to rest.
// ============================================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAL, ACTION_MAP } from './data.js';

export function createCharacterFactory(ctx) {
  const { addVectorMesh, addSoftContactShadow, makeTube, makeCanvasTex, addFacePatch } = ctx;

  // Shared geometries across all 5 family members (tiny GPU footprint)
  const geoTorso = new RoundedBoxGeometry(0.60, 0.62, 0.44, 2, 0.16);
  const geoHem = new RoundedBoxGeometry(0.62, 0.08, 0.46, 1, 0.03);
  const geoCollar = new THREE.TorusGeometry(0.18, 0.05, 10, 20);
  const geoPack = new RoundedBoxGeometry(0.44, 0.44, 0.24, 2, 0.10);
  const geoPackPocket = new RoundedBoxGeometry(0.29, 0.17, 0.09, 2, 0.04);
  const geoApron = new RoundedBoxGeometry(0.46, 0.56, 0.06, 1, 0.03);
  const geoTie = new RoundedBoxGeometry(0.10, 0.34, 0.06, 1, 0.02);
  const geoHead = new THREE.SphereGeometry(0.44, 20, 16);
  const geoEar = new THREE.SphereGeometry(0.085, 8, 6);
  const geoHairCap = new THREE.SphereGeometry(0.466, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const geoTuft = new THREE.SphereGeometry(0.11, 10, 8);
  const geoPigtail = new THREE.SphereGeometry(0.16, 10, 8);
  const geoBow = new RoundedBoxGeometry(0.14, 0.07, 0.06, 1, 0.02);
  const geoArm = new THREE.CapsuleGeometry(0.092, 0.27, 6, 10);
  const geoCuff = new THREE.CylinderGeometry(0.096, 0.096, 0.055, 10);
  const geoHand = new THREE.SphereGeometry(0.088, 10, 8);
  const geoLeg = new THREE.CapsuleGeometry(0.10, 0.26, 6, 10);
  const geoShoeSole = new RoundedBoxGeometry(0.24, 0.06, 0.36, 1, 0.025);
  const geoShoeTop = new RoundedBoxGeometry(0.22, 0.12, 0.28, 2, 0.06);
  const geoShoeToe = new RoundedBoxGeometry(0.21, 0.075, 0.12, 1, 0.03);
  const geoMustache = new RoundedBoxGeometry(0.26, 0.07, 0.07, 1, 0.03);

  // Static Zzz plaque texture (no bobbing!)
  const texZzz = makeCanvasTex(128, 96, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = PAL.white;
    c.strokeStyle = PAL.shadow;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(8, 8, w - 16, h - 16, 20);
    c.fill();
    c.stroke();
    c.fillStyle = PAL.indigo;
    c.font = '700 40px Fredoka, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Zzz', w / 2, h / 2 + 2);
  });
  texZzz.wrapS = texZzz.wrapT = THREE.ClampToEdgeWrapping;
  const geoZzz = new THREE.PlaneGeometry(0.76, 0.56);
  const matZzz = new THREE.MeshBasicMaterial({ map: texZzz, transparent: true, side: THREE.DoubleSide, depthWrite: false });

  // Closed eyes face texture for sleeping pose (swapped statically)
  const texClosedFace = makeCanvasTex(160, 140, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const cx = w / 2;
    [-46, 46].forEach(ox => {
      const g = c.createRadialGradient(cx + ox, 76, 2, cx + ox, 76, 17);
      g.addColorStop(0, 'rgba(244, 97, 151, 0.55)');
      g.addColorStop(1, 'rgba(244, 97, 151, 0.0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx + ox, 76, 17, 0, Math.PI * 2); c.fill();
    });
    c.strokeStyle = PAL.ink;
    c.lineWidth = 5;
    c.lineCap = 'round';
    [-30, 30].forEach(ox => {
      c.beginPath();
      c.moveTo(cx + ox - 11, 58);
      c.quadraticCurveTo(cx + ox, 67, cx + ox + 11, 58);
      c.stroke();
    });
    c.beginPath(); c.moveTo(cx - 8, 79); c.quadraticCurveTo(cx, 85, cx + 8, 79); c.stroke();
  });

  function buildActionProps(armR, body, root) {
    const props = {};

    // Steady plate resting in front of torso for Eating (does NOT fly into face during bite!)
    const plate = new THREE.Group();
    plate.position.set(0, 0.90, 0.50);
    addVectorMesh(new THREE.CylinderGeometry(0.24, 0.19, 0.04, 14), PAL.white, 0, 0, 0, plate, { strongEdge: true });
    addVectorMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12), PAL.yellow, 0, 0.025, 0, plate, { noEdge: true });
    addVectorMesh(new THREE.SphereGeometry(0.06, 8, 6), PAL.pink, -0.05, 0.06, 0.02, plate, { noEdge: true });
    addVectorMesh(new THREE.SphereGeometry(0.05, 8, 6), PAL.leaf, 0.06, 0.055, -0.02, plate, { noEdge: true });
    plate.visible = false;
    body.add(plate);
    props.plate = plate;

    // Fork held in right hand for Eating (lifts cleanly to mouth on 'bite' one-shot!)
    const fork = new THREE.Group();
    fork.position.set(0, -0.36, 0.12);
    fork.rotation.x = Math.PI * 0.4;
    addVectorMesh(new RoundedBoxGeometry(0.03, 0.28, 0.02, 1, 0.01), PAL.shadow, 0, 0.10, 0, fork, { noEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.08, 0.06, 0.02, 1, 0.01), PAL.shadow, 0, 0.24, 0, fork, { noEdge: true });
    fork.visible = false;
    armR.add(fork);
    props.fork = fork;

    // Wooden spatula for Cooking
    const spatula = new THREE.Group();
    spatula.position.set(0, -0.34, 0.20);
    spatula.rotation.x = Math.PI * 0.34;
    addVectorMesh(new RoundedBoxGeometry(0.04, 0.42, 0.03, 1, 0.01), PAL.woodDark, 0, 0.18, 0, spatula, { noEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.16, 0.18, 0.025, 1, 0.01), PAL.wood, 0, 0.40, 0, spatula, { strongEdge: true });
    spatula.visible = false;
    armR.add(spatula);
    props.spatula = spatula;

    // Open Story Book centered in front of torso (cradled by both hands!)
    const openBook = new THREE.Group();
    openBook.position.set(0, 1.00, 0.48);
    openBook.rotation.x = -0.52;
    addVectorMesh(new RoundedBoxGeometry(0.50, 0.05, 0.34, 1, 0.015), PAL.teal, 0, 0, 0, openBook, { strongEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.22, 0.04, 0.29, 1, 0.01), PAL.white, -0.11, 0.03, 0, openBook, { noEdge: true }).rotation.z = 0.08;
    addVectorMesh(new RoundedBoxGeometry(0.22, 0.04, 0.29, 1, 0.01), PAL.white, 0.11, 0.03, 0, openBook, { noEdge: true }).rotation.z = -0.08;
    openBook.visible = false;
    body.add(openBook);
    props.openBook = openBook;

    // Toothbrush for Brushing
    const toothbrush = new THREE.Group();
    toothbrush.position.set(0, -0.36, 0.10);
    toothbrush.rotation.z = Math.PI * 0.35;
    addVectorMesh(new RoundedBoxGeometry(0.04, 0.30, 0.04, 1, 0.01), PAL.sky, 0, 0.10, 0, toothbrush, { noEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.06, 0.09, 0.06, 1, 0.01), PAL.white, 0.03, 0.24, 0, toothbrush, { noEdge: true });
    toothbrush.visible = false;
    armR.add(toothbrush);
    props.toothbrush = toothbrush;

    // Watering Can for Garden Watering
    const wateringCan = new THREE.Group();
    wateringCan.position.set(0, -0.36, 0.24);
    addVectorMesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 12), PAL.teal, 0, 0, 0, wateringCan, { strongEdge: true });
    const spout = addVectorMesh(new THREE.CylinderGeometry(0.025, 0.045, 0.28, 8), PAL.sky, 0, 0.04, 0.22, wateringCan, { noEdge: true });
    spout.rotation.x = Math.PI * 0.38;
    wateringCan.visible = false;
    armR.add(wateringCan);
    props.wateringCan = wateringCan;

    // Static Zzz plaque floating beside the sleeping pillow (no bobbing!)
    const zzz = new THREE.Mesh(geoZzz, matZzz);
    zzz.position.set(0.54, 1.15, -1.28);
    zzz.raycast = () => {};
    zzz.visible = false;
    root.add(zzz);
    props.zzz = zzz;

    return props;
  }

  function createCharacter(def, openFaceTex) {
    const root = new THREE.Group();
    root.userData.charId = def.id;
    addSoftContactShadow(0, 0, 0, 0.56, 0.48, root, 0.68);

    const body = new THREE.Group();
    body.scale.setScalar(def.scale || 1.0);
    root.add(body);

    // Torso, hem & collar
    addVectorMesh(geoTorso, def.shirt, 0, 0.96, 0, body, { strongEdge: false });
    addVectorMesh(geoHem, PAL.white, 0, 0.68, 0, body, { noEdge: true });
    addVectorMesh(geoCollar, PAL.white, 0, 1.27, 0.01, body, { noEdge: true }).rotation.x = Math.PI / 2;

    // Distinct family accessories
    if (def.accessory === 'backpack') {
      addVectorMesh(geoPack, def.accent, 0, 0.99, -0.27, body, { strongEdge: true });
      addVectorMesh(geoPackPocket, PAL.white, 0, 0.90, -0.39, body, { noEdge: true });
      [-0.18, 0.18].forEach(sx => {
        makeTube([[sx, 1.20, 0.14], [sx, 1.22, -0.02], [sx, 1.12, -0.18]], 0.032, 8, 6, PAL.pinkDeep, body, { noEdge: true });
      });
    } else if (def.accessory === 'apron') {
      addVectorMesh(geoApron, PAL.white, 0, 0.88, 0.24, body, { strongEdge: false });
    } else if (def.accessory === 'tie') {
      addVectorMesh(geoTie, def.accent, 0, 1.02, 0.24, body, { noEdge: true });
    }

    // Head, ears, dual face patch (open/closed for sleep) & hairstyle
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0);
    addVectorMesh(geoHead, PAL.peach, 0, 0, 0, headGroup).scale.set(1.06, 0.95, 0.98);
    [-0.45, 0.45].forEach(ex => {
      addVectorMesh(geoEar, PAL.peach, ex, -0.03, -0.02, headGroup, { noEdge: true });
    });

    const faceOpen = addFacePatch(0.446, openFaceTex, headGroup, -0.02, 0, Math.PI * 0.44, Math.PI * 0.34, Math.PI * 0.34);
    faceOpen.scale.set(1.06, 0.95, 0.98);
    const faceClosed = addFacePatch(0.447, texClosedFace, headGroup, -0.02, 0, Math.PI * 0.44, Math.PI * 0.34, Math.PI * 0.34);
    faceClosed.scale.set(1.06, 0.95, 0.98);
    faceClosed.visible = false;

    if (def.accessory === 'mustache') {
      addVectorMesh(geoMustache, PAL.hairSilver, 0, -0.11, 0.42, headGroup, { noEdge: true });
    }

    const hair = addVectorMesh(geoHairCap, def.hair, 0, 0.05, -0.03, headGroup);
    hair.scale.set(1.07, 0.98, 1.02);
    hair.rotation.x = -0.22;

    if (def.hairStyle === 'tuft') {
      const tuft = addVectorMesh(geoTuft, def.hair, 0.06, 0.48, -0.02, headGroup, { noEdge: true });
      tuft.scale.set(0.85, 1.25, 0.85);
      tuft.rotation.z = -0.3;
    } else if (def.hairStyle === 'bob') {
      const backBob = addVectorMesh(new RoundedBoxGeometry(0.86, 0.56, 0.40, 2, 0.16), def.hair, 0, -0.08, -0.26, headGroup, { noEdge: true });
      backBob.rotation.x = 0.06;
    } else if (def.hairStyle === 'pigtails') {
      [-0.48, 0.48].forEach(px => {
        addVectorMesh(geoPigtail, def.hair, px, -0.02, -0.08, headGroup, { noEdge: true });
        addVectorMesh(geoBow, def.accent, px * 0.9, 0.13, -0.04, headGroup, { noEdge: true });
      });
    }
    body.add(headGroup);

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.37, 1.16, 0);
    addVectorMesh(geoArm, def.sleeve, 0, -0.18, 0, armL, { noEdge: true });
    addVectorMesh(geoCuff, PAL.white, 0, -0.31, 0, armL, { noEdge: true });
    addVectorMesh(geoHand, PAL.peach, 0, -0.38, 0, armL, { noEdge: true });
    body.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.37, 1.16, 0);
    addVectorMesh(geoArm, def.sleeve, 0, -0.18, 0, armR, { noEdge: true });
    addVectorMesh(geoCuff, PAL.white, 0, -0.31, 0, armR, { noEdge: true });
    addVectorMesh(geoHand, PAL.peach, 0, -0.38, 0, armR, { noEdge: true });
    const carrySlot = new THREE.Group();
    carrySlot.position.set(0, -0.34, 0.42);
    armR.add(carrySlot);
    body.add(armR);

    // Legs & sneakers
    const makeLeg = (lx) => {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.62, 0);
      addVectorMesh(geoLeg, def.pants, 0, -0.22, 0, leg, { noEdge: true });
      addVectorMesh(geoShoeSole, PAL.white, 0, -0.57, 0.06, leg, { strongEdge: true });
      addVectorMesh(geoShoeTop, def.shoe, 0, -0.49, 0.04, leg, { strongEdge: false });
      addVectorMesh(geoShoeToe, PAL.white, 0, -0.50, 0.18, leg, { noEdge: true });
      body.add(leg);
      return leg;
    };
    const legL = makeLeg(-0.15);
    const legR = makeLeg(0.15);

    const props = buildActionProps(armR, body, root);

    // Tag all meshes so raycasting finds the character easily
    root.traverse(obj => {
      if (obj.isMesh && obj.name !== 'edge' && obj.name !== 'contour') obj.userData.charId = def.id;
    });

    root.position.set(def.defaultPos[0], def.defaultPos[1], def.defaultPos[2]);
    root.rotation.y = def.defaultYaw || 0;

    return {
      ...def,
      root,
      body,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      carrySlot,
      faceOpen,
      faceClosed,
      props,
      yaw: def.defaultYaw || 0,
      phase: 0,
      waypoints: [],
      speed: 5.2,
      action: def.defaultAction || 'idle',
      oneShot: null
    };
  }

  function applyActionPose(ch, actionId, carrying = false) {
    const act = ACTION_MAP.get(actionId) || ACTION_MAP.get('idle');
    ch.action = act.id;

    // Reset body & limbs cleanly
    ch.body.position.set(0, 0, 0);
    ch.body.rotation.set(0, 0, 0);
    ch.headGroup.rotation.set(0, 0, 0);
    ch.armL.rotation.set(0, 0, 0);
    ch.armR.rotation.set(carrying ? -0.9 : 0, 0, 0);
    ch.legL.rotation.set(0, 0, 0);
    ch.legR.rotation.set(0, 0, 0);
    ch.faceOpen.visible = true;
    ch.faceClosed.visible = false;

    // Hide all action props first
    const propKeys = Object.keys(ch.props);
    for (let i = 0; i < propKeys.length; i++) {
      ch.props[propKeys[i]].visible = false;
    }
    if (act.prop === 'eat' && !carrying) {
      ch.props.plate.visible = true;
      ch.props.fork.visible = true;
    } else if (act.prop && ch.props[act.prop] && !carrying) {
      ch.props[act.prop].visible = true;
    }

    switch (act.pose) {
      case 'sit':
        ch.body.position.y = -0.52 * ch.scale;
        ch.legL.rotation.x = -Math.PI / 2;
        ch.legR.rotation.x = -Math.PI / 2;
        ch.armL.rotation.x = -0.45;
        if (!carrying) ch.armR.rotation.x = -0.45;
        break;
      case 'sit_low':
        ch.body.position.y = -0.52 * ch.scale;
        ch.legL.rotation.x = -1.45;
        ch.legR.rotation.x = -1.45;
        ch.armL.rotation.x = -0.55;
        if (!carrying) ch.armR.rotation.x = -0.55;
        break;
      case 'sit_eat':
        ch.body.position.y = -0.52 * ch.scale;
        ch.legL.rotation.x = -Math.PI / 2;
        ch.legR.rotation.x = -Math.PI / 2;
        ch.headGroup.rotation.x = 0.14;
        ch.armL.rotation.x = -0.78;
        if (!carrying) ch.armR.rotation.x = -1.05;
        break;
      case 'sit_read':
        ch.body.position.y = -0.52 * ch.scale;
        ch.legL.rotation.x = -Math.PI / 2;
        ch.legR.rotation.x = -Math.PI / 2;
        ch.headGroup.rotation.x = 0.24;
        ch.armL.rotation.x = -0.96;
        ch.armL.rotation.z = -0.24;
        if (!carrying) {
          ch.armR.rotation.x = -0.96;
          ch.armR.rotation.z = 0.24;
        }
        break;
      case 'cook':
        ch.armL.rotation.x = -0.58;
        if (!carrying) ch.armR.rotation.x = -1.02;
        break;
      case 'sleep':
        ch.body.position.set(0, 0.02, 1.66 * (ch.scale - 1) - 0.08);
        ch.body.rotation.x = -Math.PI / 2;
        ch.legL.rotation.x = 0.26;
        ch.legR.rotation.x = 0.26;
        ch.armL.rotation.z = 0.18;
        if (!carrying) ch.armR.rotation.z = -0.18;
        ch.faceOpen.visible = false;
        ch.faceClosed.visible = true;
        break;
      case 'type':
        ch.body.position.y = -0.52 * ch.scale;
        ch.legL.rotation.x = -Math.PI / 2;
        ch.legR.rotation.x = -Math.PI / 2;
        ch.headGroup.rotation.x = 0.16;
        ch.armL.rotation.x = -0.98;
        if (!carrying) ch.armR.rotation.x = -0.98;
        break;
      case 'brush':
        ch.armL.rotation.x = -0.22;
        if (!carrying) {
          ch.armR.rotation.x = -1.92;
          ch.armR.rotation.z = -0.32;
        }
        break;
      case 'wave':
        if (!carrying) {
          ch.armR.rotation.z = -2.45;
          ch.armR.rotation.x = -0.18;
        }
        break;
      case 'water':
        ch.armL.rotation.x = -0.22;
        if (!carrying) ch.armR.rotation.x = -0.82;
        break;
      default:
        break;
    }
  }

  function triggerOneShot(ch) {
    const act = ACTION_MAP.get(ch.action) || ACTION_MAP.get('idle');
    ch.oneShot = { kind: act.once || 'nod', age: 0, dur: 0.72 };
  }

  // Returns true while finite one-shot gesture is running
  function tickOneShot(ch, dt, carrying) {
    if (!ch.oneShot) return false;
    ch.oneShot.age += dt;
    const t = ch.oneShot.age / ch.oneShot.dur;
    if (t >= 1) {
      ch.oneShot = null;
      applyActionPose(ch, ch.action, carrying);
      return false;
    }
    const s = Math.sin(t * Math.PI);
    const s2 = Math.sin(t * Math.PI * 2);
    applyActionPose(ch, ch.action, carrying);
    switch (ch.oneShot.kind) {
      case 'wave':
        ch.armR.rotation.z = -2.45 + s2 * 0.42;
        break;
      case 'bite':
        ch.armR.rotation.x = -1.05 - s * 0.78;
        ch.headGroup.rotation.x = 0.14 + s * 0.16;
        break;
      case 'stir':
        ch.armR.rotation.x = -1.02 + s2 * 0.22;
        ch.armR.rotation.z = s * 0.32;
        break;
      case 'brush':
        ch.armR.rotation.z = -0.32 + s2 * 0.26;
        break;
      case 'pour':
        ch.armR.rotation.x = -0.82 - s * 0.48;
        break;
      case 'page':
        ch.armR.rotation.x = -0.96 - s * 0.24;
        break;
      case 'type':
        ch.armL.rotation.x = -0.95 + s2 * 0.2;
        ch.armR.rotation.x = -0.95 - s2 * 0.2;
        break;
      case 'splash':
        ch.armL.rotation.x = -0.5 - s * 0.45;
        ch.armR.rotation.x = -0.5 - s * 0.45;
        break;
      case 'stretch':
        ch.armL.rotation.x = -s * 1.4;
        ch.armR.rotation.x = -s * 1.4;
        break;
      default:
        ch.headGroup.rotation.x = s * 0.26;
        break;
    }
    return true;
  }

  return { createCharacter, applyActionPose, triggerOneShot, tickOneShot };
}
