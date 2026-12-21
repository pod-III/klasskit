/* ==========================================================================
   ROOMFORGE — REFACTORED KONVA.JS v9 ROOM & FLOOR PLAN STUDIO
   KlassKit Printable & Interactive Activity
   ========================================================================== */
(function () {
  'use strict';

  const {
    CONSTANTS,
    ITEM_SWATCHES,
    WALL_SWATCHES,
    PRESET_CATS,
    CATALOG_CATS,
    CATALOG,
    CATALOG_MAP,
    PRESETS,
    PRESETS_MAP,
    PROMPT_RULES,
    FLOOR_OPTIONS,
    ROOM_COLOR_ACCENTS,
  } = window.RoomForgeData;

  const {
    FLOOR_PAINTERS,
    getDrawer,
    getCatalogThumbSvg,
    makeShadowOpts,
  } = window.RoomForgeAssets;

  const {
    PX_PER_METER,
    WALL_THICKNESS,
    SNAP_METERS,
    M_TO_FT,
    SQM_TO_SQFT,
    STORAGE_KEY,
    MODE_KEY,
    MAX_HISTORY,
  } = CONSTANTS;

  /* ------------------------------------------------------------------
     1. UTILITIES, SAFE HTML, TOAST & CONFIRM (Shared KlassKit helpers)
  ------------------------------------------------------------------ */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function uid(prefix = 'it') {
    return prefix + '_' + Math.random().toString(36).slice(2, 9);
  }

  function formatLen(meters, unit) {
    return unit === 'ft' ? (meters * M_TO_FT).toFixed(1) + ' ft' : meters.toFixed(1) + ' m';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, ms) {
    let timer = null;
    return function (...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  function toast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, type, { duration: 2200 });
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    }
  }

  async function confirmAction(title, message, variant = 'danger') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
      return window.KlassKitModalToast.confirm(title, message, { variant, confirmText: 'Confirm' });
    }
    return window.confirm(`${title}\n\n${message}`);
  }

  function isDarkColor(hex) {
    if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length < 7) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 130;
  }

  function refreshIcons(root) {
    if (!window.lucide) return;
    try {
      if (root) {
        window.lucide.createIcons({ nodes: [root] });
      } else {
        window.lucide.createIcons();
      }
    } catch (_) {
      window.lucide.createIcons();
    }
  }

  /* ------------------------------------------------------------------
     2. STATE & CACHED DOM REFERENCES
  ------------------------------------------------------------------ */
  const state = {
    mode: 'quick', // quick | custom
    printOrient: 'landscape', // landscape | portrait
    presetId: 'living',
    roomTitle: 'Living Room',
    seed: 1042,
    unit: 'm',
    planStyle: 'studio', // studio | blueprint | blackboard
    tool: 'select', // select | pan | measure
    showGrid: true,
    snapToGrid: true,
    showLabels: true,
    showDims: true,
    keepInside: true,
    layoutStyle: 'standard',
    density: 'balanced',
    doorsCount: 1,
    windowsCount: 2,
    room: {
      width: 6,
      depth: 5,
      shape: 'rect', // rect | l
      lCorner: 'tr', // tr | tl | br | bl
      floor: 'oak',
      wallColor: '#1e293b',
      notes: '',
    },
    items: [],
    openings: [],
    selectedId: null,
    activePresetCat: 'All',
    activeCatalogCat: 'All',
    history: [],
    historyIndex: -1,
  };

  let dom = {};
  let stage, floorLayer, rugLayer, furnitureLayer, wallLayer, overlayLayer;
  let transformer, measureGroup;
  let resizeObserver = null;
  let themeObserver = null;
  let isPanning = false;
  let spacePressed = false;
  let panStart = null;
  let isMeasuring = false;
  let measureStart = null;
  let patternCache = new Map();
  let nodeMap = new Map(); // id -> Konva.Group for O(1) incremental updates

  function cacheDom() {
    const $ = (id) => document.getElementById(id);
    dom = {
      printPageStyle: $('rf-print-page-style'),
      printTitle: $('print-room-title'),
      printSubtitle: $('print-room-subtitle'),
      printMeta: $('print-room-meta'),
      printImg: $('print-stage-img'),
      printNotes: $('print-notes-box'),
      topbarTitle: $('topbar-room-title'),
      topbarSeed: $('topbar-seed'),
      btnQcQuick: $('btn-qc-quick'),
      btnQcCustom: $('btn-qc-custom'),
      btnToggleLeft: $('btn-toggle-left'),
      btnToggleRight: $('btn-toggle-right'),
      btnCleanView: $('btn-clean-view'),
      btnDarkMode: $('btn-dark-mode'),
      btnPrint: $('btn-print-worksheet'),
      btnExportMenu: $('btn-export-menu'),
      exportDropdown: $('export-dropdown'),
      btnExportPng: $('btn-export-png'),
      btnJsonModal: $('btn-json-modal'),
      btnRegenerate: $('btn-regenerate'),
      toolSelect: $('tool-select'),
      toolPan: $('tool-pan'),
      toolMeasure: $('tool-measure'),
      btnUndo: $('btn-undo'),
      btnRedo: $('btn-redo'),
      toggleGrid: $('toggle-grid'),
      toggleSnap: $('toggle-snap'),
      toggleLabels: $('toggle-labels'),
      toggleDims: $('toggle-dims'),
      selectPlanStyle: $('select-canvas-style'),
      sidebarLeft: $('sidebar-left'),
      sidebarRight: $('sidebar-right'),
      tabGenerate: $('tab-generate'),
      tabCatalog: $('tab-catalog'),
      panelGenerate: $('panel-generate'),
      panelCatalog: $('panel-catalog'),
      catalogCountTab: $('catalog-count-tab'),
      customRoomInput: $('custom-room-input'),
      btnGenerateCustom: $('btn-generate-custom'),
      presetTotalLabel: $('preset-total-label'),
      presetCount: $('preset-count'),
      presetCatPills: $('preset-cat-pills'),
      presetGrid: $('preset-grid'),
      btnUnitToggle: $('btn-unit-toggle'),
      shapeRect: $('shape-rect'),
      shapeL: $('shape-l'),
      lCornerRow: $('l-corner-row'),
      selectLCorner: $('select-l-corner'),
      rangeWidth: $('range-width'),
      rangeDepth: $('range-depth'),
      valWidth: $('val-width'),
      valDepth: $('val-depth'),
      readoutArea: $('readout-area'),
      readoutPerim: $('readout-perim'),
      selectStyle: $('select-style'),
      selectDensity: $('select-density'),
      selectDoors: $('select-doors'),
      selectWindows: $('select-windows'),
      inputSeed: $('input-seed'),
      btnApplySeed: $('btn-apply-seed'),
      chkKeepInside: $('chk-keep-inside'),
      selectFloor: $('select-floor'),
      wallSwatches: $('wall-swatches'),
      catalogSearch: $('catalog-search'),
      catalogCatPills: $('catalog-cat-pills'),
      catalogGrid: $('catalog-grid'),
      canvasWrapper: $('canvas-wrapper'),
      konvaContainer: $('konva-container'),
      cdnError: $('cdn-error'),
      measureChip: $('measure-chip'),
      quickInput: $('quick-room-input'),
      quickPresetSelect: $('quick-preset-select'),
      quickOrientBtn: $('quick-orient-btn'),
      quickOrientLabel: $('quick-orient-label'),
      btnQuickGenerate: $('btn-quick-generate'),
      btnZoomOut: $('btn-zoom-out'),
      btnZoomIn: $('btn-zoom-in'),
      btnZoomFit: $('btn-zoom-fit'),
      zoomReadout: $('zoom-readout'),
      inspectorContent: $('inspector-content'),
      modalJson: $('modal-json'),
      btnCloseJson: $('btn-close-json'),
      jsonTextarea: $('json-textarea'),
      btnDownloadJson: $('btn-download-json'),
      btnCopyJson: $('btn-copy-json'),
      btnLoadJson: $('btn-load-json'),
      fileImportJson: $('file-import-json'),
    };
  }

  /* ------------------------------------------------------------------
     3. ROOM GEOMETRY & SPATIAL PREPOSITIONS (ESL)
  ------------------------------------------------------------------ */
  function getRoomDimsPx() {
    return { W: state.room.width * PX_PER_METER, D: state.room.depth * PX_PER_METER };
  }

  function getCutoutRectPx() {
    const { W, D } = getRoomDimsPx();
    const cw = Math.round(W * 0.4);
    const cd = Math.round(D * 0.4);
    switch (state.room.lCorner) {
      case 'tl': return { x: 0, y: 0, w: cw, h: cd };
      case 'br': return { x: W - cw, y: D - cd, w: cw, h: cd };
      case 'bl': return { x: 0, y: D - cd, w: cw, h: cd };
      default: return { x: W - cw, y: 0, w: cw, h: cd };
    }
  }

  function getRoomPolygonPoints() {
    const { W, D } = getRoomDimsPx();
    if (state.room.shape !== 'l') return [0, 0, W, 0, W, D, 0, D];
    const cut = getCutoutRectPx();
    switch (state.room.lCorner) {
      case 'tl': return [cut.w, 0, W, 0, W, D, 0, D, 0, cut.h, cut.w, cut.h];
      case 'br': return [0, 0, W, 0, W, cut.y, cut.x, cut.y, cut.x, D, 0, D];
      case 'bl': return [0, 0, W, 0, W, D, cut.w, D, cut.w, cut.y, 0, cut.y];
      default: return [0, 0, cut.x, 0, cut.x, cut.h, W, cut.h, W, D, 0, D];
    }
  }

  function rectsOverlap(a, b, pad = 0) {
    return !(
      a.x + a.w + pad <= b.x ||
      b.x + b.w + pad <= a.x ||
      a.y + a.h + pad <= b.y ||
      b.y + b.h + pad <= a.y
    );
  }

  function getItemAABB(it) {
    const rot = ((it.rotation || 0) % 360 + 360) % 360;
    const rad = (rot * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const pw = it.w * PX_PER_METER * (it.scaleX || 1);
    const ph = it.h * PX_PER_METER * (it.scaleY || 1);
    const bw = pw * cos + ph * sin;
    const bh = pw * sin + ph * cos;
    return { x: it.x - bw / 2, y: it.y - bh / 2, w: bw, h: bh };
  }

  function isBoxInsideRoom(box, margin = 4) {
    const { W, D } = getRoomDimsPx();
    if (box.x < margin || box.y < margin || box.x + box.w > W - margin || box.y + box.h > D - margin) {
      return false;
    }
    if (state.room.shape === 'l' && rectsOverlap(box, getCutoutRectPx(), 0)) {
      return false;
    }
    return true;
  }

  function clampPositionToRoom(it, nx, ny) {
    const { W, D } = getRoomDimsPx();
    const box = getItemAABB({ ...it, x: nx, y: ny });
    const pad = 6;
    nx += Math.max(0, pad - box.x) + Math.min(0, W - pad - (box.x + box.w));
    ny += Math.max(0, pad - box.y) + Math.min(0, D - pad - (box.y + box.h));

    if (state.room.shape === 'l') {
      const cut = getCutoutRectPx();
      const updated = getItemAABB({ ...it, x: nx, y: ny });
      if (rectsOverlap(updated, cut, 2)) {
        // Push gently out along the shortest axis
        const pushLeft = (updated.x + updated.w) - (cut.x - 4);
        const pushRight = (cut.x + cut.w + 4) - updated.x;
        const pushUp = (updated.y + updated.h) - (cut.y - 4);
        const pushDown = (cut.y + cut.h + 4) - updated.y;
        const options = [];
        if (state.room.lCorner === 'tr' || state.room.lCorner === 'br') options.push({ dx: -pushLeft, dy: 0, d: pushLeft });
        else options.push({ dx: pushRight, dy: 0, d: pushRight });
        if (state.room.lCorner === 'br' || state.room.lCorner === 'bl') options.push({ dx: 0, dy: -pushUp, d: pushUp });
        else options.push({ dx: 0, dy: pushDown, d: pushDown });
        options.sort((a, b) => a.d - b.d);
        nx += options[0].dx;
        ny += options[0].dy;
      }
    }
    return { x: nx, y: ny };
  }

  function getRoomAreaSqm() {
    const base = state.room.width * state.room.depth;
    return state.room.shape === 'l' ? base * 0.84 : base;
  }

  function getRoomPerimeterM() {
    return 2 * (state.room.width + state.room.depth);
  }

  function describeSpatialRelations(target) {
    const { W, D } = getRoomDimsPx();
    const box = getItemAABB(target);
    const lines = [];
    const distTop = box.y / PX_PER_METER;
    const distLeft = box.x / PX_PER_METER;
    const distRight = (W - (box.x + box.w)) / PX_PER_METER;
    const distBottom = (D - (box.y + box.h)) / PX_PER_METER;

    if (distTop < 0.45) lines.push(`Against the top wall.`);
    else if (distBottom < 0.45) lines.push(`Against the bottom wall.`);
    else if (distLeft < 0.45) lines.push(`Next to the left wall.`);
    else if (distRight < 0.45) lines.push(`Next to the right wall.`);
    else lines.push(`In the center area of the room.`);

    // Find closest non-rug furniture neighbor
    let closest = null;
    let closestDist = Infinity;
    for (let i = 0; i < state.items.length; i++) {
      const other = state.items[i];
      if (other.id === target.id || other.hidden || other.isRug) continue;
      const d = Math.hypot(other.x - target.x, other.y - target.y);
      if (d < closestDist) {
        closestDist = d;
        closest = other;
      }
    }

    if (closest && closestDist < PX_PER_METER * 3.0) {
      const dx = target.x - closest.x;
      const dy = target.y - closest.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      let rel = 'next to';
      if (absY > absX * 1.25) rel = dy > 0 ? 'in front of' : 'behind';
      else rel = dx > 0 ? 'to the right of' : 'to the left of';
      lines.push(`The ${target.name} is ${rel} the ${closest.name}.`);
    }

    // Check if resting on a rug
    for (let i = 0; i < state.items.length; i++) {
      const rug = state.items[i];
      if (!rug.isRug || rug.id === target.id || rug.hidden) continue;
      if (rectsOverlap(box, getItemAABB(rug), -6)) {
        lines.push(`On the ${rug.name}.`);
        break;
      }
    }
    return lines;
  }

  /* ------------------------------------------------------------------
     4. PROCEDURAL FLOOR TEXTURES (128×128 CACHED OFFSCREEN CANVASES)
  ------------------------------------------------------------------ */
  function getFloorPattern(key) {
    const cached = patternCache.get(key);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const paint = FLOOR_PAINTERS[key] || FLOOR_PAINTERS.oak;
    paint(c.getContext('2d'));
    patternCache.set(key, c);
    return c;
  }

  function getPlanColors() {
    const isDarkDoc = document.documentElement.classList.contains('dark');
    if (state.planStyle === 'blueprint') {
      return {
        stroke: '#eef6ff',
        wall: '#eef6ff',
        dim: '#bae6fd',
        grid: 'rgba(147,197,253,0.2)',
        cutFill: '#12335e',
        accent: '#38bdf8',
      };
    }
    if (state.planStyle === 'blackboard') {
      return {
        stroke: '#e2e8f0',
        wall: '#e2e8f0',
        dim: '#cbd5e1',
        grid: 'rgba(226,232,240,0.12)',
        cutFill: '#181f26',
        accent: '#f59e0b',
      };
    }
    const styles = getComputedStyle(document.documentElement);
    const dimToken = isDarkDoc ? '#cbd5e1' : (styles.getPropertyValue('--ink-primary').trim() || '#1e293b');
    return {
      stroke: '#1e293b',
      wall: state.room.wallColor,
      dim: dimToken,
      grid: 'rgba(30,41,59,0.10)',
      cutFill: '#f8fafc',
      accent: styles.getPropertyValue('--color-orange').trim() || '#e85d3f',
    };
  }

  /* ------------------------------------------------------------------
     5. TOP-DOWN VECTOR FURNITURE RENDERER (DELEGATED TO RoomForgeAssets)
  ------------------------------------------------------------------ */
  function buildItemVisuals(group, it) {
    const def = CATALOG_MAP.get(it.type) || { draw: 'default', color: '#94a3b8', name: 'Item' };
    const w = it.w * PX_PER_METER;
    const h = it.h * PX_PER_METER;
    const hw = w / 2;
    const hh = h / 2;
    const fill = it.color || def.color;
    const { stroke } = getPlanColors();

    group.add(new Konva.Rect({
      x: -hw, y: -hh, width: w, height: h,
      fill: 'rgba(0,0,0,0.001)', name: 'item-hit',
    }));

    const add = (shape) => {
      shape.listening(false);
      group.add(shape);
    };

    const isFlat = it.isRug || !!def.isRug || def.draw === 'shower' || def.draw === 'board' || def.draw === 'mirror';
    const useShadow = !isFlat && state.planStyle === 'studio';
    const ctx = {
      type: it.type,
      shadow: useShadow ? makeShadowOpts(8, 3, 4, 0.2) : null,
    };

    const fn = getDrawer(def.draw);
    fn(add, w, h, hw, hh, fill, stroke, ctx);

    if (state.showLabels && !it.hidden) {
      const txt = it.name || def.name;
      const darkFill = state.planStyle !== 'studio' ? false : isDarkColor(fill);
      const pill = new Konva.Label({
        x: 0,
        y: isFlat ? hh - 16 : -7,
        listening: false,
        name: 'item-label-wrap',
      });
      pill.add(new Konva.Tag({
        fill: darkFill ? 'rgba(15,23,42,0.72)' : 'rgba(255,253,249,0.82)',
        stroke: 'rgba(15,23,42,0.16)',
        strokeWidth: 0.7,
        cornerRadius: 4,
      }));
      const lbl = new Konva.Text({
        text: txt,
        fontFamily: 'Nunito',
        fontSize: 9.5,
        fontStyle: 'bold',
        fill: darkFill ? '#f8fafc' : '#1e293b',
        padding: 2,
        listening: false,
        name: 'item-label',
      });
      pill.add(lbl);
      // Center pill horizontally by approximate width so it works cleanly in stub & real Konva
      pill.x(-Math.min(w * 0.48, (txt.length * 5.2 + 6) / 2));
      group.add(pill);
    }
  }

  /* ------------------------------------------------------------------
     6. KONVA STAGE & 5-LAYER RENDERER
  ------------------------------------------------------------------ */
  function initKonva() {
    if (typeof Konva === 'undefined') {
      dom.cdnError.classList.add('is-shown');
      return false;
    }

    const w = Math.max(dom.konvaContainer.clientWidth || 800, 300);
    const h = Math.max(dom.konvaContainer.clientHeight || 600, 300);

    stage = new Konva.Stage({ container: 'konva-container', width: w, height: h });
    floorLayer = new Konva.Layer();
    rugLayer = new Konva.Layer();
    furnitureLayer = new Konva.Layer();
    wallLayer = new Konva.Layer();
    overlayLayer = new Konva.Layer();
    stage.add(floorLayer, rugLayer, furnitureLayer, wallLayer, overlayLayer);

    transformer = new Konva.Transformer({
      rotateEnabled: true,
      keepRatio: true,
      anchorSize: 9,
      anchorCornerRadius: 2,
      anchorFill: '#fffdf9',
      anchorStroke: '#1e293b',
      anchorStrokeWidth: 2,
      borderStroke: '#e85d3f',
      borderStrokeWidth: 2,
      borderDash: [5, 3],
      padding: 3,
      boundBoxFunc: (oldBox, newBox) => (Math.abs(newBox.width) < 16 || Math.abs(newBox.height) < 16 ? oldBox : newBox),
    });
    measureGroup = new Konva.Group({ listening: false });

    stage.on('mousedown touchstart', (e) => {
      if (state.tool === 'pan' || spacePressed || (e.evt && e.evt.button === 1)) {
        isPanning = true;
        panStart = stage.getPointerPosition();
        stage.container().style.cursor = 'grabbing';
        return;
      }
      if (state.tool === 'measure') {
        isMeasuring = true;
        measureStart = getWorldPointer();
        return;
      }
      if (e.target === stage || e.target.name() === 'room-floor-hit') {
        selectItem(null);
      }
    });

    stage.on('mousemove touchmove', () => {
      if (isPanning && panStart) {
        const p = stage.getPointerPosition();
        if (!p) return;
        stage.position({ x: stage.x() + (p.x - panStart.x), y: stage.y() + (p.y - panStart.y) });
        panStart = p;
        stage.batchDraw();
      } else if (isMeasuring && measureStart) {
        drawMeasureLine(measureStart, getWorldPointer());
      }
    });

    window.addEventListener('mouseup', () => {
      if (isPanning) {
        isPanning = false;
        panStart = null;
        stage.container().style.cursor = state.tool === 'pan' ? 'grab' : 'default';
      }
      isMeasuring = false;
    });

    stage.on('wheel', (e) => {
      e.evt.preventDefault();
      const oldScale = stage.scaleX();
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const anchor = { x: (pointer.x - stage.x()) / oldScale, y: (pointer.y - stage.y()) / oldScale };
      const newScale = clamp(e.evt.deltaY > 0 ? oldScale / 1.09 : oldScale * 1.09, 0.3, 3.5);
      stage.scale({ x: newScale, y: newScale });
      stage.position({ x: pointer.x - anchor.x * newScale, y: pointer.y - anchor.y * newScale });
      updateZoomReadout();
      stage.batchDraw();
    });

    const handleResize = debounce(() => {
      if (!stage || !dom.konvaContainer) return;
      const cw = Math.max(dom.konvaContainer.clientWidth || 800, 300);
      const ch = Math.max(dom.konvaContainer.clientHeight || 600, 300);
      stage.size({ width: cw, height: ch });
      stage.batchDraw();
    }, 60);

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(dom.konvaContainer);
    }
    window.addEventListener('resize', handleResize);

    // Drag-and-drop catalog placement onto canvas
    dom.konvaContainer.addEventListener('dragover', (e) => e.preventDefault());
    dom.konvaContainer.addEventListener('drop', (e) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('text/plain');
      if (!type || !CATALOG_MAP.has(type)) return;
      const rect = dom.konvaContainer.getBoundingClientRect();
      const wx = (e.clientX - rect.left - stage.x()) / stage.scaleX();
      const wy = (e.clientY - rect.top - stage.y()) / stage.scaleY();
      addItemAt(type, wx, wy);
    });

    return true;
  }

  function getWorldPointer() {
    const p = stage.getPointerPosition() || { x: 0, y: 0 };
    return { x: (p.x - stage.x()) / stage.scaleX(), y: (p.y - stage.y()) / stage.scaleY() };
  }

  function fitToView() {
    if (!stage) return;
    const { W, D } = getRoomDimsPx();
    const padX = 96;
    const padY = state.mode === 'quick' ? 112 : 84;
    const sx = (stage.width() - padX * 2) / W;
    const sy = (stage.height() - padY * 2) / D;
    const scale = clamp(Math.min(sx, sy), 0.35, 1.5);
    stage.scale({ x: scale, y: scale });
    const yOffset = state.mode === 'quick' ? -22 : 0;
    stage.position({
      x: (stage.width() - W * scale) / 2,
      y: (stage.height() - D * scale) / 2 + yOffset,
    });
    updateZoomReadout();
    stage.batchDraw();
  }

  function updateZoomReadout() {
    if (stage && dom.zoomReadout) dom.zoomReadout.textContent = Math.round(stage.scaleX() * 100) + '%';
  }

  function drawMeasureLine(a, b) {
    measureGroup.destroyChildren();
    const distM = Math.hypot(b.x - a.x, b.y - a.y) / PX_PER_METER;
    const { accent } = getPlanColors();
    measureGroup.add(
      new Konva.Line({ points: [a.x, a.y, b.x, b.y], stroke: accent, strokeWidth: 2.5, dash: [6, 4] }),
      new Konva.Circle({ x: a.x, y: a.y, radius: 4, fill: accent }),
      new Konva.Circle({ x: b.x, y: b.y, radius: 4, fill: accent })
    );
    const tag = new Konva.Label({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 14 });
    tag.add(new Konva.Tag({ fill: '#1e293b', cornerRadius: 4, stroke: '#fff', strokeWidth: 1 }));
    tag.add(new Konva.Text({
      text: formatLen(distM, state.unit),
      fontFamily: 'JetBrains Mono', fontSize: 11, fontStyle: 'bold', fill: '#fff', padding: 4,
    }));
    measureGroup.add(tag);
    overlayLayer.batchDraw();
  }

  function renderAll() {
    if (!stage) return;
    transformer.nodes([]);
    nodeMap.clear();
    floorLayer.destroyChildren();
    rugLayer.destroyChildren();
    furnitureLayer.destroyChildren();
    wallLayer.destroyChildren();
    overlayLayer.destroyChildren();

    const { W, D } = getRoomDimsPx();
    const polyPts = getRoomPolygonPoints();
    const colors = getPlanColors();

    // 1. Floor Layer
    floorLayer.add(new Konva.Line({
      points: polyPts, closed: true, fill: 'rgba(15,23,42,0.14)', offsetX: -8, offsetY: -8, listening: false,
    }));
    floorLayer.add(new Konva.Line({
      points: polyPts, closed: true,
      fillPatternImage: getFloorPattern(state.room.floor), fillPatternRepeat: 'repeat',
      name: 'room-floor-hit',
    }));

    if (state.showGrid) {
      const step = PX_PER_METER * 0.5;
      const gridGroup = new Konva.Group({
        listening: false,
        clipFunc: (ctx) => {
          ctx.beginPath();
          ctx.moveTo(polyPts[0], polyPts[1]);
          for (let i = 2; i < polyPts.length; i += 2) ctx.lineTo(polyPts[i], polyPts[i + 1]);
          ctx.closePath();
        },
      });
      for (let x = 0; x <= W; x += step) {
        gridGroup.add(new Konva.Line({ points: [x, 0, x, D], stroke: colors.grid, strokeWidth: x % PX_PER_METER === 0 ? 1.1 : 0.6 }));
      }
      for (let y = 0; y <= D; y += step) {
        gridGroup.add(new Konva.Line({ points: [0, y, W, y], stroke: colors.grid, strokeWidth: y % PX_PER_METER === 0 ? 1.1 : 0.6 }));
      }
      floorLayer.add(gridGroup);
    }

    // 2 & 3. Rug & Furniture Layers
    for (let i = 0; i < state.items.length; i++) {
      const it = state.items[i];
      if (it.hidden) continue;
      const def = CATALOG_MAP.get(it.type);
      const isRug = it.isRug || (def && def.isRug);
      const layer = isRug ? rugLayer : furnitureLayer;

      const grp = new Konva.Group({
        id: it.id,
        x: it.x,
        y: it.y,
        rotation: it.rotation || 0,
        scaleX: it.scaleX || 1,
        scaleY: it.scaleY || 1,
        draggable: !it.locked && state.tool === 'select',
      });
      buildItemVisuals(grp, it);

      grp.on('mousedown touchstart', (e) => {
        if (state.tool !== 'select') return;
        e.cancelBubble = true;
        selectItem(it.id);
      });

      grp.on('dragmove', () => {
        let nx = grp.x();
        let ny = grp.y();
        if (state.snapToGrid) {
          const snapPx = SNAP_METERS * PX_PER_METER;
          nx = Math.round(nx / snapPx) * snapPx;
          ny = Math.round(ny / snapPx) * snapPx;
        }
        if (state.keepInside) {
          const clamped = clampPositionToRoom(it, nx, ny);
          nx = clamped.x;
          ny = clamped.y;
        }
        grp.position({ x: nx, y: ny });
        it.x = nx;
        it.y = ny;
      });

      grp.on('dragend', () => {
        pushHistory();
        debouncedSave();
        renderInspector();
      });

      grp.on('transformend', () => {
        it.x = grp.x();
        it.y = grp.y();
        it.rotation = Math.round(grp.rotation());
        it.scaleX = grp.scaleX();
        it.scaleY = grp.scaleY();
        pushHistory();
        debouncedSave();
        renderInspector();
      });

      nodeMap.set(it.id, grp);
      layer.add(grp);
    }

    // 4. Wall Layer & Architectural Openings (casing, threshold, wooden door leaf, mullioned windows)
    wallLayer.add(new Konva.Line({
      points: polyPts, closed: true, stroke: colors.wall, strokeWidth: WALL_THICKNESS, lineJoin: 'miter', listening: false,
      shadowColor: state.planStyle === 'studio' ? 'rgba(15,23,42,0.22)' : 'transparent', shadowBlur: 10, shadowOffsetX: 3, shadowOffsetY: 4,
    }));
    // Inner architectural bevel hairline
    wallLayer.add(new Konva.Line({
      points: polyPts, closed: true, stroke: 'rgba(255,255,255,0.22)', strokeWidth: 1.2, lineJoin: 'miter', listening: false,
    }));

    for (let i = 0; i < state.openings.length; i++) {
      const op = state.openings[i];
      if (op.kind === 'door') {
        const dw = op.w * PX_PER_METER;
        const x = op.pos * W;
        const y = D;
        // Clear wall cut & threshold plate
        wallLayer.add(new Konva.Line({ points: [x - dw / 2, y, x + dw / 2, y], stroke: colors.cutFill, strokeWidth: WALL_THICKNESS + 2, listening: false }));
        wallLayer.add(new Konva.Rect({ x: x - dw / 2, y: y - 3, width: dw, height: 6, fill: '#d6ccc2', stroke: '#64748b', strokeWidth: 0.8, listening: false }));
        // Wood casing jambs
        wallLayer.add(new Konva.Rect({ x: x - dw / 2 - 4, y: y - WALL_THICKNESS / 2 - 1, width: 5, height: WALL_THICKNESS + 2, fill: '#5c3a21', stroke: colors.stroke, strokeWidth: 0.9, listening: false }));
        wallLayer.add(new Konva.Rect({ x: x + dw / 2 - 1, y: y - WALL_THICKNESS / 2 - 1, width: 5, height: WALL_THICKNESS + 2, fill: '#5c3a21', stroke: colors.stroke, strokeWidth: 0.9, listening: false }));
        // Subtle quarter-circle swing arc
        wallLayer.add(new Konva.Arc({
          x: x - dw / 2, y: y - 5, innerRadius: 0, outerRadius: dw, angle: 90, rotation: -90,
          fill: 'rgba(232,93,63,0.06)', stroke: colors.accent, strokeWidth: 1.3, dash: [4, 4], listening: false,
        }));
        // Solid wooden door leaf + brass hinge dot
        wallLayer.add(new Konva.Rect({
          x: x - dw / 2, y: y - 5 - dw, width: 5.5, height: dw,
          fill: '#b08968', stroke: colors.stroke, strokeWidth: 1.3, cornerRadius: 1, listening: false,
        }));
        wallLayer.add(new Konva.Circle({ x: x - dw / 2 + 2.5, y: y - 5, radius: 2.6, fill: '#eab308', stroke: '#422006', strokeWidth: 0.8, listening: false }));
      } else {
        const ww = op.w * PX_PER_METER;
        const isHoriz = op.wall === 'top';
        const cfg = isHoriz
          ? { x: op.pos * W - ww / 2, y: -WALL_THICKNESS / 2 - 1.5, width: ww, height: WALL_THICKNESS + 3 }
          : op.wall === 'left'
            ? { x: -WALL_THICKNESS / 2 - 1.5, y: op.pos * D - ww / 2, width: WALL_THICKNESS + 3, height: ww }
            : { x: W - WALL_THICKNESS / 2 - 1.5, y: op.pos * D - ww / 2, width: WALL_THICKNESS + 3, height: ww };
        // Protruding sill frame
        wallLayer.add(new Konva.Rect({ ...cfg, fill: '#e0f2fe', stroke: '#334155', strokeWidth: 1.6, cornerRadius: 1.5, listening: false }));
        // Double-pane glazing lines + center mullion
        if (isHoriz) {
          wallLayer.add(new Konva.Line({ points: [cfg.x + 2, -2, cfg.x + ww - 2, -2], stroke: '#0284c7', strokeWidth: 1.2, listening: false }));
          wallLayer.add(new Konva.Line({ points: [cfg.x + 2, 2, cfg.x + ww - 2, 2], stroke: '#38bdf8', strokeWidth: 1.1, listening: false }));
          wallLayer.add(new Konva.Line({ points: [cfg.x + ww / 2, cfg.y, cfg.x + ww / 2, cfg.y + cfg.height], stroke: '#334155', strokeWidth: 2, listening: false }));
        } else {
          const cx = cfg.x + cfg.width / 2;
          wallLayer.add(new Konva.Line({ points: [cx - 2, cfg.y + 2, cx - 2, cfg.y + ww - 2], stroke: '#0284c7', strokeWidth: 1.2, listening: false }));
          wallLayer.add(new Konva.Line({ points: [cx + 2, cfg.y + 2, cx + 2, cfg.y + ww - 2], stroke: '#38bdf8', strokeWidth: 1.1, listening: false }));
          wallLayer.add(new Konva.Line({ points: [cfg.x, cfg.y + ww / 2, cfg.x + cfg.width, cfg.y + ww / 2], stroke: '#334155', strokeWidth: 2, listening: false }));
        }
      }
    }

    // 5. Overlay Layer (Dims, Measure, Transformer)
    if (state.showDims) {
      const dc = colors.dim;
      overlayLayer.add(
        new Konva.Line({ points: [0, -26, W, -26], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Line({ points: [0, -32, 0, -20], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Line({ points: [W, -32, W, -20], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Text({
          x: 0, y: -45, width: W, text: formatLen(state.room.width, state.unit),
          fontFamily: 'JetBrains Mono', fontSize: 12, fontStyle: 'bold', align: 'center', fill: dc, listening: false,
        }),
        new Konva.Line({ points: [-26, 0, -26, D], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Line({ points: [-32, 0, -20, 0], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Line({ points: [-32, D, -20, D], stroke: dc, strokeWidth: 1.5, listening: false }),
        new Konva.Text({
          x: -70, y: D / 2 - 7, width: 56, text: formatLen(state.room.depth, state.unit),
          fontFamily: 'JetBrains Mono', fontSize: 12, fontStyle: 'bold', align: 'right', fill: dc, listening: false,
        })
      );
    }

    overlayLayer.add(measureGroup, transformer);

    if (state.selectedId) {
      const it = state.items.find((i) => i.id === state.selectedId);
      const node = nodeMap.get(state.selectedId);
      if (it && node && !it.locked && !it.hidden) transformer.nodes([node]);
    }

    stage.batchDraw();
  }

  /* ------------------------------------------------------------------
     7. SEEDED ARCHITECTURAL ROOM GENERATOR
  ------------------------------------------------------------------ */
  function makeItem(type, x, y, rotation = 0, overrides = {}) {
    const def = CATALOG_MAP.get(type);
    if (!def) return null;
    return {
      id: uid('it'),
      type,
      name: overrides.name || def.name,
      w: overrides.w || def.w,
      h: overrides.h || def.h,
      x,
      y,
      rotation,
      scaleX: 1,
      scaleY: 1,
      color: overrides.color || def.color,
      isRug: !!def.isRug,
      locked: false,
      hidden: false,
      note: '',
    };
  }

  function generateRoomLayout(presetId, seed = state.seed, customTitle = null) {
    const rng = mulberry32(seed);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const chance = (p) => rng() < p;
    const range = (min, max) => min + rng() * (max - min);
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const pickColor = () => pick(ROOM_COLOR_ACCENTS);
    const { W, D } = getRoomDimsPx();
    const jitter = (amt = 12) => (rng() - 0.5) * amt;
    const flipX = chance(0.5);
    const mapX = (x) => (flipX ? W - x : x);
    const mapRot = (rot) => {
      if (!flipX) return rot;
      // Mirror horizontally while preserving 0 / 180 orientation
      const norm = ((rot % 360) + 360) % 360;
      if (norm === 90) return -90;
      if (norm === 270) return 90;
      if (norm === 45) return -45;
      if (norm === 135) return -135;
      if (norm === 225) return 135;
      if (norm === 315) return 45;
      return rot;
    };

    state.items = [];
    state.openings = [];
    state.selectedId = null;

    // Varied door & window placement based on seed
    const doorSlots = shuffle([
      { wall: 'bottom', pos: range(0.2, 0.34) },
      { wall: 'bottom', pos: range(0.68, 0.82) },
      { wall: 'left', pos: range(0.68, 0.82) },
      { wall: 'right', pos: range(0.68, 0.82) },
    ]);
    for (let i = 0; i < Math.min(state.doorsCount, 2); i++) {
      state.openings.push({ kind: 'door', ...doorSlots[i], w: 0.9 });
    }
    const winSlots = shuffle([
      { wall: 'top', pos: range(0.24, 0.38) },
      { wall: 'top', pos: range(0.62, 0.76) },
      { wall: 'left', pos: range(0.3, 0.52) },
      { wall: 'right', pos: range(0.3, 0.52) },
    ]);
    for (let i = 0; i < Math.min(state.windowsCount, winSlots.length); i++) {
      state.openings.push({ kind: 'window', ...winSlots[i], w: range(1.0, 1.4) });
    }

    // Reserve clearance around doors so furniture never blocks entry
    const placedBoxes = [];
    for (const o of state.openings) {
      if (o.kind !== 'door') continue;
      const dw = o.w * PX_PER_METER;
      if (o.wall === 'bottom') {
        placedBoxes.push({ x: o.pos * W - dw / 2 - 8, y: D - dw - 14, w: dw + 16, h: dw + 14 });
      } else if (o.wall === 'left') {
        placedBoxes.push({ x: 0, y: o.pos * D - dw / 2 - 8, w: dw + 14, h: dw + 16 });
      } else if (o.wall === 'right') {
        placedBoxes.push({ x: W - dw - 14, y: o.pos * D - dw / 2 - 8, w: dw + 14, h: dw + 16 });
      }
    }

    const tryPlaceRaw = (type, x, y, rot = 0, overrides = {}, allowOverlap = false) => {
      const it = makeItem(type, x, y, rot, overrides);
      if (!it) return null;
      const box = getItemAABB(it);
      if (it.isRug || allowOverlap) {
        if (!isBoxInsideRoom(box, 2)) return null;
        state.items.push(it);
        return it;
      }
      if (!isBoxInsideRoom(box, 8)) return null;
      for (let i = 0; i < placedBoxes.length; i++) {
        if (rectsOverlap(box, placedBoxes[i], 4)) return null;
      }
      state.items.push(it);
      placedBoxes.push(box);
      return it;
    };

    const tryPlace = (type, x, y, rot = 0, overrides = {}, allowOverlap = false) =>
      tryPlaceRaw(type, mapX(x), y, mapRot(rot), overrides, allowOverlap);

    const scatterDecor = (pool, count) => {
      const corners = [
        [36, 36], [W - 36, 36], [36, D - 36], [W - 36, D - 36],
        [W * 0.5, 36], [36, D * 0.5], [W - 36, D * 0.5],
      ];
      const spots = shuffle(corners);
      let placed = 0;
      for (const [sx, sy] of spots) {
        if (placed >= count) break;
        const type = pick(pool);
        if (tryPlace(type, sx + jitter(14), sy + jitter(14), 0)) placed++;
      }
    };

    const full = state.density === 'full';
    const min = state.density === 'minimal';
    const accent = pickColor();
    const rugColor = pick(['#d4a373', '#81b29a', '#9d8189', '#7c9eb2', '#f2cc8f']);
    const decorCount = min ? 1 : full ? 4 : 2;

    const RECIPES = {
      living() {
        const variant = state.layoutStyle === 'symmetrical' ? 2 : Math.floor(rng() * 3);
        const focal = chance(0.55) ? 'tv_console' : 'fireplace';
        tryPlace('rug_large', W * 0.5, D * 0.5, 0, { color: rugColor, w: range(2.4, 3.0), h: range(1.7, 2.1) }, true);
        if (variant === 0) {
          // Classic TV/fireplace lounge
          tryPlace(focal, W * 0.5 + jitter(18), 28, 0);
          tryPlace('sofa3', W * 0.5, D * 0.64, 0, { color: accent });
          tryPlace(chance(0.35) ? 'round_table' : 'coffee_table', W * 0.5, D * 0.44, 0);
          if (!min) {
            tryPlace('armchair', W * 0.2, D * 0.45, 90);
            tryPlace('side_table', W * 0.2, D * 0.62, 0);
          }
          if (full) {
            tryPlace('armchair', W * 0.8, D * 0.45, -90);
            tryPlace('bookshelf', 32, D * 0.48, 90);
          }
        } else if (variant === 1) {
          // L-Sectional corner lounge
          tryPlace(focal, W * 0.5, 28, 0);
          tryPlace('sectional', W * 0.46, D * 0.58, 0, { color: accent });
          tryPlace('coffee_table', W * 0.54, D * 0.44, 0);
          if (!min) tryPlace('bookshelf', W - 32, D * 0.42, 90);
          if (full) tryPlace('beanbag', W * 0.18, D * 0.46, 0, { color: pickColor() });
        } else {
          // Symmetrical conversation parlor
          tryPlace(focal, W * 0.5, 28, 0);
          tryPlace('sofa3', W * 0.5, D * 0.66, 0, { color: accent });
          tryPlace('coffee_table', W * 0.5, D * 0.46, 0);
          tryPlace('armchair', W * 0.2, D * 0.46, 90);
          tryPlace('armchair', W * 0.8, D * 0.46, -90);
          if (!min) tryPlace('bookshelf', 32, D * 0.5, 90);
        }
        scatterDecor(['plant_lg', 'plant_sm', 'floor_lamp', 'fan'], decorCount);
      },
      bedroom() {
        const variant = Math.floor(rng() * 3);
        const bedType = W >= 300 && chance(0.45) ? 'king_bed' : 'queen_bed';
        if (variant === 0) {
          // Centered suite bed with nightstands
          tryPlace('rug_large', W * 0.5, D * 0.56, 0, { color: rugColor, w: 2.6, h: 1.8 }, true);
          tryPlace(bedType, W * 0.5, 84, 0, { color: accent });
          tryPlace('side_table', W * 0.5 - 82, 38, 0, { name: 'Nightstand' });
          tryPlace('side_table', W * 0.5 + 82, 38, 0, { name: 'Nightstand' });
          tryPlace('wardrobe', W - 40, D * 0.48, 90);
          if (!min) tryPlace('dresser', 40, D * 0.45, 90);
          if (full) tryPlace('bench', W * 0.5, D * 0.72, 0);
        } else if (variant === 1) {
          // Corner bed + study nook
          tryPlace('rug_round', W * 0.58, D * 0.58, 0, { color: rugColor }, true);
          tryPlace('twin_bed', 58, 86, 0, { color: accent });
          tryPlace('side_table', 124, 38, 0, { name: 'Nightstand' });
          tryPlace('writing_desk', W * 0.68, 42, 0);
          tryPlace('office_chair', W * 0.68, 92, 180);
          if (!min) tryPlace('wardrobe', W - 40, D * 0.55, 90);
          if (full) tryPlace('beanbag', W * 0.25, D * 0.68, 0, { color: pickColor() });
        } else {
          // Offset bed + reading corner
          tryPlace('rug_large', W * 0.42, D * 0.54, 0, { color: rugColor, w: 2.3, h: 1.6 }, true);
          tryPlace('queen_bed', W * 0.36, 86, 0, { color: accent });
          tryPlace('side_table', W * 0.36 + 78, 38, 0, { name: 'Nightstand' });
          tryPlace('wardrobe', W - 40, D * 0.35, 90);
          if (!min) {
            tryPlace('armchair', W - 62, D * 0.66, -135);
            tryPlace('floor_lamp', W - 36, D * 0.82, 0);
          }
          if (full) tryPlace('dresser', 38, D * 0.66, 90);
        }
        scatterDecor(['plant_sm', 'plant_lg', 'floor_lamp', 'trash_bin'], decorCount);
      },
      kitchen() {
        const variant = Math.floor(rng() * 3);
        tryPlace('fridge', 44, 40, 0);
        tryPlace('counter_run', 132, 34, 0);
        tryPlace('stove', 218, 34, 0);
        tryPlace('kitchen_sink', W - 64, 34, 0);
        if (variant === 0) {
          // Island with bar stools
          if (!min) {
            tryPlace('kitchen_island', W * 0.5, D * 0.56, 0);
            tryPlace('bar_stool', W * 0.5 - 32, D * 0.56 + 48, 0);
            tryPlace('bar_stool', W * 0.5 + 32, D * 0.56 + 48, 0);
          }
        } else if (variant === 1) {
          // Breakfast round table nook
          tryPlace('round_table', W * 0.52, D * 0.58, 0, { w: 1.0, h: 1.0 });
          tryPlace('dining_chair', W * 0.52 - 44, D * 0.58, 90);
          tryPlace('dining_chair', W * 0.52 + 44, D * 0.58, -90);
          if (full) tryPlace('microwave', 42, D * 0.56, 90);
        } else {
          // L-run + sideboard
          tryPlace('microwave', 38, D * 0.45, 90);
          if (!min) tryPlace('sideboard', W - 34, D * 0.55, 90);
        }
        scatterDecor(['trash_bin', 'plant_sm', 'water_cooler'], min ? 1 : 2);
      },
      bathroom() {
        const variant = Math.floor(rng() * 2);
        if (variant === 0) {
          tryPlace('bathtub', W * 0.5, 38, 0);
          tryPlace('toilet', W - 36, D * 0.58, 90);
          tryPlace('vanity', 46, D * 0.55, 90);
          tryPlace('rug_runner', W * 0.5, 96, 0, { name: 'Bath Mat', color: rugColor }, true);
        } else {
          tryPlace('shower', 54, 54, 0);
          tryPlace('vanity', W * 0.65, 36, 0);
          tryPlace('toilet', W - 38, D * 0.55, 90);
          if (!min) tryPlace('washer', 46, D * 0.65, 0);
          tryPlace('rug_runner', W * 0.48, D * 0.5, 0, { name: 'Bath Mat', color: rugColor }, true);
        }
        if (full) tryPlace('laundry_basket', W - 36, 36, 0);
        scatterDecor(['plant_sm', 'towel_rack', 'trash_bin'], 1);
      },
      dining() {
        const variant = Math.floor(rng() * 3);
        tryPlace('sideboard', W * 0.5, 32, 0);
        if (variant === 0) {
          tryPlace('rug_large', W * 0.5, D * 0.5, 0, { w: 2.8, h: 2.0, color: rugColor }, true);
          tryPlace('dining_table', W * 0.5, D * 0.5, 0);
          const offsets = min ? [-28, 28] : [-38, 0, 38];
          offsets.forEach((dx) => {
            tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 - 48, 0);
            tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 + 48, 180);
          });
        } else if (variant === 1) {
          tryPlace('rug_round', W * 0.5, D * 0.5, 0, { color: rugColor }, true);
          tryPlace('round_table', W * 0.5, D * 0.5, 0, { w: 1.35, h: 1.35 });
          [[0, -56, 0], [0, 56, 180], [-56, 0, 90], [56, 0, -90]].forEach(([dx, dy, r]) => {
            tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 + dy, r);
          });
        } else {
          tryPlace('dining_table', W * 0.5, D * 0.5, 0, { w: 2.2, h: 0.95 });
          tryPlace('bench', W * 0.5, D * 0.5 + 52, 0);
          [-44, 0, 44].forEach((dx) => tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 - 48, 0));
        }
        scatterDecor(['plant_lg', 'plant_sm', 'floor_lamp'], decorCount);
      },
      study() {
        const variant = Math.floor(rng() * 3);
        tryPlace('bookshelf', 32, D * 0.48, 90);
        if (variant === 0) {
          tryPlace('writing_desk', W * 0.5, 42, 0);
          tryPlace('office_chair', W * 0.5, 92, 180);
          if (!min) tryPlace('armchair', W - 48, D * 0.5, -90);
        } else if (variant === 1) {
          tryPlace('l_desk', W * 0.62, 74, 0);
          tryPlace('office_chair', W * 0.54, 114, 180);
          if (!min) tryPlace('filing_cab', W - 36, D * 0.62, 0);
        } else {
          tryPlace('writing_desk', W * 0.5, D * 0.36, 0);
          tryPlace('office_chair', W * 0.5, D * 0.36 - 48, 0);
          tryPlace('rug_round', W * 0.55, D * 0.68, 0, { color: rugColor }, true);
          if (!min) tryPlace('beanbag', W * 0.6, D * 0.72, 0, { color: accent });
        }
        scatterDecor(['plant_sm', 'plant_lg', 'floor_lamp', 'trash_bin'], decorCount);
      },
      kids() {
        const variant = Math.floor(rng() * 2);
        tryPlace(chance(0.5) ? 'play_mat' : 'rug_round', W * 0.5, D * 0.56, 0, { color: rugColor }, true);
        if (variant === 0) {
          tryPlace(chance(0.45) ? 'bunk_bed' : 'twin_bed', 52, 80, 0, { color: accent });
          tryPlace('toy_chest', W * 0.52, 34, 0);
          tryPlace('cubby', W - 32, D * 0.45, 90);
        } else {
          tryPlace('crib', 56, 72, 0);
          tryPlace('rocking_chair', W * 0.72, D * 0.36, -135);
          tryPlace('toy_chest', W * 0.5, D * 0.78, 0);
        }
        tryPlace('beanbag', W * 0.65 + jitter(24), D * 0.55 + jitter(18), 0, { color: pickColor() });
        if (full) tryPlace('easel', W * 0.42, D * 0.72, 0);
        scatterDecor(['plant_sm', 'floor_lamp', 'trash_bin'], min ? 0 : 2);
      },
      garage() {
        const variant = Math.floor(rng() * 2);
        if (variant === 0) {
          tryPlace('car', W * 0.4, D * 0.5, 0, { color: accent });
          tryPlace('workbench', W - 42, D * 0.34, 90);
          tryPlace('tool_cab', W * 0.8, 34, 0);
          if (!min) tryPlace('bicycle', 42, D * 0.45, 0);
        } else {
          // Maker workshop
          tryPlace('workbench', W * 0.32, 42, 0);
          tryPlace('workbench', W * 0.72, 42, 0);
          tryPlace('printer3d', W - 44, D * 0.5, 90);
          tryPlace('tool_cab', 42, D * 0.45, 90);
          if (!min) tryPlace('bicycle', W * 0.5, D * 0.68, 90);
        }
        scatterDecor(['trash_bin', 'fan'], 2);
      },
      classroom() {
        tryPlace('whiteboard', W * 0.5, 22, 0);
        tryPlace('teacher_desk', W * (chance(0.5) ? 0.5 : 0.25), 68, 0);
        const mode = state.layoutStyle === 'standard'
          ? pick(['rows', 'ushape', 'pods'])
          : state.layoutStyle;
        if (mode === 'ushape') {
          [0.2, 0.2, 0.2, 0.8, 0.8, 0.8].forEach((rx, idx) => {
            const ry = 0.38 + (idx % 3) * 0.16;
            const rot = rx < 0.5 ? 90 : -90;
            tryPlace('student_desk', W * rx, D * ry, rot);
          });
          [0.36, 0.5, 0.64].forEach((rx) => tryPlace('student_desk', W * rx, D * 0.74, 0));
        } else if (mode === 'pods') {
          const centers = [[0.28, 0.44], [0.72, 0.44], [0.28, 0.72], [0.72, 0.72]];
          centers.forEach(([cx, cy]) => {
            tryPlace('round_table', W * cx, D * cy, 0, { w: 1.0, h: 1.0 });
            tryPlace('dining_chair', W * cx - 42, D * cy, 90);
            tryPlace('dining_chair', W * cx + 42, D * cy, -90);
          });
        } else {
          const rows = min ? 2 : full ? 4 : 3;
          const cols = full ? 5 : 4;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x = 92 + c * ((W - 184) / Math.max(1, cols - 1));
              const y = 148 + r * 80;
              tryPlace('student_desk', x, y, 0);
              tryPlace('dining_chair', x, y + 32, 180, { name: 'Chair', w: 0.42, h: 0.42 });
            }
          }
        }
        tryPlace('bookshelf', W - 30, D * 0.45, 90);
        scatterDecor(['plant_sm', 'trash_bin'], 2);
      },
      lab() {
        tryPlace('whiteboard', W * 0.5, 22, 0);
        const variant = Math.floor(rng() * 2);
        if (variant === 0) {
          tryPlace('lab_bench', W * 0.3, D * 0.38, 0);
          tryPlace('lab_bench', W * 0.7, D * 0.38, 0);
          if (!min) {
            tryPlace('lab_bench', W * 0.3, D * 0.66, 0);
            tryPlace('lab_bench', W * 0.7, D * 0.66, 0);
          }
        } else {
          tryPlace('teacher_desk', W * 0.5, 68, 0, { name: 'Demo Bench' });
          tryPlace('lab_bench', W * 0.5, D * 0.48, 0);
          tryPlace('lab_bench', W * 0.25, D * 0.7, 90);
          tryPlace('lab_bench', W * 0.75, D * 0.7, 90);
        }
        scatterDecor(['trash_bin', 'water_cooler'], 2);
      },
      library() {
        const variant = Math.floor(rng() * 2);
        tryPlace('bookshelf', 40, D * 0.32, 90);
        tryPlace('bookshelf', 40, D * 0.62, 90);
        tryPlace('bookshelf', W - 40, D * 0.32, 90);
        tryPlace('bookshelf', W - 40, D * 0.62, 90);
        if (variant === 0) {
          tryPlace('dining_table', W * 0.5, D * 0.44, 0, { name: 'Reading Table' });
          tryPlace('dining_chair', W * 0.5 - 32, D * 0.44 - 48, 0);
          tryPlace('dining_chair', W * 0.5 + 32, D * 0.44 - 48, 0);
          tryPlace('rug_round', W * 0.5, D * 0.74, 0, { color: rugColor }, true);
          tryPlace('beanbag', W * 0.5, D * 0.74, 0, { color: accent });
        } else {
          tryPlace('round_table', W * 0.35, D * 0.5, 0);
          tryPlace('round_table', W * 0.65, D * 0.5, 0);
          tryPlace('armchair', W * 0.35, D * 0.68, 180);
          tryPlace('armchair', W * 0.65, D * 0.68, 180);
        }
        scatterDecor(['plant_lg', 'floor_lamp'], 2);
      },
      music() {
        tryPlace('rug_large', W * 0.5, D * 0.55, 0, { color: rugColor }, true);
        if (chance(0.5)) {
          tryPlace('piano', W * 0.5, 42, 0);
          tryPlace('drums', W * 0.75, D * 0.52, 0);
          tryPlace('easel', W * 0.25, D * 0.5, 0);
          tryPlace('amp', W * 0.25, 44, 0);
        } else {
          tryPlace('drums', W * 0.5, D * 0.38, 0);
          tryPlace('piano', 42, D * 0.55, 90);
          tryPlace('amp', W * 0.76, 44, 0);
          tryPlace('acoustic_panel', W * 0.5, 16, 0);
          tryPlace('sofa3', W * 0.55, D * 0.76, 0, { color: accent });
        }
        scatterDecor(['plant_sm', 'floor_lamp'], 2);
      },
      office() {
        const variant = Math.floor(rng() * 2);
        if (variant === 0) {
          const count = min ? 2 : full ? 4 : 3;
          const step = (W - 160) / Math.max(1, count - 1);
          for (let i = 0; i < count; i++) {
            const x = count === 1 ? W * 0.5 : 80 + i * step;
            tryPlace('writing_desk', x, 92, 0);
            tryPlace('office_chair', x, 140, 180);
          }
        } else {
          tryPlace('l_desk', W * 0.28, 110, 0);
          tryPlace('office_chair', W * 0.28, 156, 180);
          tryPlace('l_desk', W * 0.72, 110, 0);
          tryPlace('office_chair', W * 0.72, 156, 180);
          tryPlace('sofa3', W * 0.5, D * 0.72, 0, { color: accent });
        }
        tryPlace('filing_cab', W - 36, 40, 0);
        scatterDecor(['water_cooler', 'plant_lg', 'trash_bin'], 2);
      },
      conference() {
        tryPlace('proj_screen', W * 0.5, 22, 0);
        if (chance(0.65)) {
          tryPlace('conference_table', W * 0.5, D * 0.5, 0);
          [-72, -24, 24, 72].forEach((dx) => {
            tryPlace('office_chair', W * 0.5 + dx, D * 0.5 - 56, 0);
            tryPlace('office_chair', W * 0.5 + dx, D * 0.5 + 56, 180);
          });
        } else {
          tryPlace('round_table', W * 0.32, D * 0.52, 0);
          tryPlace('round_table', W * 0.68, D * 0.52, 0);
          [0.32, 0.68].forEach((rx) => {
            tryPlace('office_chair', W * rx, D * 0.52 - 50, 0);
            tryPlace('office_chair', W * rx, D * 0.52 + 50, 180);
          });
        }
        scatterDecor(['plant_lg', 'water_cooler'], 2);
      },
      cafe() {
        tryPlace('reception', W * 0.5, 44, 0, { name: 'Cafe Counter' });
        tryPlace('espresso', W * 0.5 - 32, 42, 0);
        if (chance(0.55)) {
          [[0.22, 0.52], [0.5, 0.56], [0.78, 0.52]].forEach(([rx, ry]) => {
            tryPlace('round_table', W * rx, D * ry + jitter(18), 0, { w: 0.9, h: 0.9 });
            tryPlace('dining_chair', W * rx - 42, D * ry, 90);
            tryPlace('dining_chair', W * rx + 42, D * ry, -90);
          });
        } else {
          tryPlace('booth_seat', 46, D * 0.48, 90);
          tryPlace('booth_seat', W - 46, D * 0.48, -90);
          tryPlace('sofa3', W * 0.5, D * 0.68, 0, { color: accent });
          tryPlace('coffee_table', W * 0.5, D * 0.52, 0);
        }
        scatterDecor(['plant_lg', 'plant_sm', 'display_case'], 2);
      },
      retail() {
        tryPlace('reception', W * 0.5, D * 0.72, 0, { name: 'Checkout Counter' });
        tryPlace('clothing_rack', W * 0.25, 64, 0);
        tryPlace('clothing_rack', W * 0.75, 64, 0);
        if (chance(0.5)) {
          tryPlace('mannequin', W * 0.22, D * 0.52, 0);
          tryPlace('mannequin', W * 0.78, D * 0.52, 0);
        } else {
          tryPlace('round_table', W * 0.5, D * 0.46, 0, { name: 'Display Table' });
        }
        tryPlace('mirror', W - 20, D * 0.5, 90);
        scatterDecor(['plant_lg', 'bench'], 1);
      },
      gym() {
        if (chance(0.5)) {
          tryPlace('treadmill', 56, 84, 0);
          tryPlace('treadmill', 124, 84, 0);
          tryPlace('weight_bench', W * 0.62, 86, 0);
          tryPlace('dumbbell_rack', W * 0.85, 42, 0);
        } else {
          tryPlace('weight_bench', W * 0.28, 90, 0);
          tryPlace('weight_bench', W * 0.58, 90, 0);
          tryPlace('dumbbell_rack', W * 0.5, 38, 0);
          tryPlace('treadmill', W - 64, D * 0.48, 0);
        }
        tryPlace('yoga_mat', W * 0.48, D * 0.66, 0, { color: accent }, true);
        tryPlace('yoga_mat', W * 0.66, D * 0.66, 0, { color: pickColor() }, true);
        scatterDecor(['water_cooler', 'fan'], 2);
      },
      clinic() {
        tryPlace('exam_bed', W * 0.52, 84, 0);
        tryPlace('med_cart', W * 0.52 + 68, 62, 0);
        tryPlace('writing_desk', 56, D * 0.62, 0, { name: 'Doctor Desk', w: 1.1, h: 0.6 });
        tryPlace('office_chair', 56, D * 0.62 + 44, 180);
        if (!min) tryPlace('armchair', W - 52, D * 0.64, -90, { name: 'Patient Chair' });
        scatterDecor(['plant_sm', 'trash_bin', 'water_cooler'], 1);
      },
      studio_apt() {
        tryPlace('counter_run', W * 0.5, 34, 0);
        tryPlace('fridge', W - 40, 38, 0);
        if (chance(0.5)) {
          tryPlace('twin_bed', 52, 82, 0, { color: accent });
          tryPlace('sofa3', W * 0.68, D * 0.48, 0);
          tryPlace('coffee_table', W * 0.68, D * 0.66, 0);
        } else {
          tryPlace('partition', W * 0.42, D * 0.52, 90);
          tryPlace('queen_bed', W * 0.22, D * 0.62, 0, { color: accent });
          tryPlace('sofa3', W * 0.72, D * 0.56, 0);
          tryPlace('rug_round', W * 0.72, D * 0.62, 0, { color: rugColor }, true);
        }
        scatterDecor(['plant_sm', 'floor_lamp'], 2);
      },
      gaming() {
        tryPlace('acoustic_panel', W * 0.5, 16, 0);
        if (chance(0.55)) {
          tryPlace('gaming_desk', W * 0.5, 46, 0);
          tryPlace('office_chair', W * 0.5, 96, 180);
          tryPlace('arcade', W - 42, 46, 0);
        } else {
          tryPlace('gaming_desk', W * 0.3, 46, 0);
          tryPlace('office_chair', W * 0.3, 96, 180);
          tryPlace('gaming_desk', W * 0.7, 46, 0);
          tryPlace('office_chair', W * 0.7, 96, 180);
        }
        tryPlace('beanbag', 54, D * 0.62, 0, { color: accent });
        scatterDecor(['plant_sm', 'floor_lamp', 'fan'], 2);
      },
      blank() {},
    };

    const recipe = RECIPES[presetId];
    if (recipe) {
      recipe();
    } else {
      // Varied procedural fallback for custom room prompts
      const archetype = Math.floor(rng() * 3);
      tryPlace('rug_large', W * 0.5, D * 0.52, 0, { color: rugColor }, true);
      if (archetype === 0) {
        tryPlace('reception', W * 0.5, 48, 0);
        tryPlace('round_table', W * 0.5, D * 0.55, 0);
        tryPlace('dining_chair', W * 0.5 - 50, D * 0.55, 90);
        tryPlace('dining_chair', W * 0.5 + 50, D * 0.55, -90);
        tryPlace('bookshelf', 36, D * 0.45, 90);
      } else if (archetype === 1) {
        tryPlace('sofa3', W * 0.5, D * 0.62, 0, { color: accent });
        tryPlace('coffee_table', W * 0.5, D * 0.44, 0);
        tryPlace('armchair', W * 0.22, D * 0.45, 90);
        tryPlace('bookshelf', W - 36, D * 0.45, 90);
      } else {
        tryPlace('conference_table', W * 0.5, D * 0.5, 0);
        [-48, 0, 48].forEach((dx) => {
          tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 - 52, 0);
          tryPlace('dining_chair', W * 0.5 + dx, D * 0.5 + 52, 180);
        });
      }
      scatterDecor(['plant_lg', 'plant_sm', 'floor_lamp'], 2);
    }

    if (customTitle) state.roomTitle = customTitle;
    state.seed = seed;
    syncHeaderAndInputs();
    renderAll();
    renderInspector();
    pushHistory();
    debouncedSave();
  }

  function generateCustomFromPrompt(text) {
    const q = (text || '').trim().toLowerCase();
    if (!q) {
      toast('Enter a room name first', 'warning');
      return;
    }
    const matched = PROMPT_RULES.find((rule) => rule.re.test(q));
    const mapped = matched ? matched.preset : 'custom';
    const preset = PRESETS_MAP.get(mapped);
    state.presetId = mapped;
    if (preset) {
      state.room.width = preset.w;
      state.room.depth = preset.h;
      state.room.floor = preset.floor;
      state.room.wallColor = preset.wall;
    }
    const title = text.trim().replace(/\b\w/g, (c) => c.toUpperCase());
    state.roomTitle = title;
    // Sync both Quick and Custom inputs (seamless handoff)
    if (dom.quickInput) dom.quickInput.value = text.trim();
    if (dom.customRoomInput) dom.customRoomInput.value = text.trim();
    syncRoomControls();
    generateRoomLayout(mapped, Math.floor(Math.random() * 9000) + 1000, title);
    renderPresetUI();
    fitToView();
    toast(`Generated "${title}"`, 'success');
  }

  /* ------------------------------------------------------------------
     8. SELECTION, HISTORY, PERSISTENCE & QUICK/CUSTOM MODE
  ------------------------------------------------------------------ */
  function selectItem(id) {
    state.selectedId = id;
    if (stage) {
      const node = id ? nodeMap.get(id) : null;
      const it = id ? state.items.find((i) => i.id === id) : null;
      transformer.nodes(node && it && !it.locked && !it.hidden ? [node] : []);
      overlayLayer.batchDraw();
    }
    renderInspector();
  }

  function addItemAt(type, x, y) {
    const it = makeItem(type, x, y, 0);
    if (!it) return;
    if (state.keepInside) {
      const clamped = clampPositionToRoom(it, it.x, it.y);
      it.x = clamped.x;
      it.y = clamped.y;
    }
    state.items.push(it);
    state.selectedId = it.id;
    renderAll();
    renderInspector();
    pushHistory();
    debouncedSave();
    toast(`Added ${it.name}`, 'success');
  }

  function createSnapshot() {
    return JSON.stringify({
      room: state.room,
      items: state.items,
      openings: state.openings,
      roomTitle: state.roomTitle,
      presetId: state.presetId,
      seed: state.seed,
    });
  }

  function pushHistory() {
    const snap = createSnapshot();
    if (state.historyIndex >= 0 && state.history[state.historyIndex] === snap) return;
    if (state.historyIndex < state.history.length - 1) {
      state.history = state.history.slice(0, state.historyIndex + 1);
    }
    state.history.push(snap);
    if (state.history.length > MAX_HISTORY) state.history.shift();
    state.historyIndex = state.history.length - 1;
    syncHistoryButtons();
  }

  function syncHistoryButtons() {
    dom.btnUndo.disabled = state.historyIndex <= 0;
    dom.btnRedo.disabled = state.historyIndex >= state.history.length - 1;
  }

  function applySerializedLayout(data) {
    if (!data || !data.room) return false;
    state.room = {
      width: clamp(Number(data.room.width) || 6, 3, 16),
      depth: clamp(Number(data.room.depth) || 5, 3, 12),
      shape: data.room.shape === 'l' ? 'l' : 'rect',
      lCorner: ['tr', 'tl', 'br', 'bl'].includes(data.room.lCorner) ? data.room.lCorner : 'tr',
      floor: FLOOR_PAINTERS[data.room.floor] ? data.room.floor : 'oak',
      wallColor: typeof data.room.wallColor === 'string' ? data.room.wallColor : '#1e293b',
      notes: typeof data.room.notes === 'string' ? data.room.notes : '',
    };
    state.items = Array.isArray(data.items) ? data.items : [];
    state.openings = Array.isArray(data.openings) ? data.openings : [];
    state.roomTitle = typeof data.roomTitle === 'string' ? data.roomTitle : 'Living Room';
    state.presetId = typeof data.presetId === 'string' ? data.presetId : 'living';
    state.seed = Number.isFinite(Number(data.seed)) ? Number(data.seed) : 1042;
    state.selectedId = null;
    syncHeaderAndInputs();
    syncRoomControls();
    return true;
  }

  function restoreHistory(idx) {
    if (idx < 0 || idx >= state.history.length) return;
    try {
      applySerializedLayout(JSON.parse(state.history[idx]));
      state.historyIndex = idx;
      syncHistoryButtons();
      renderAll();
      renderInspector();
      debouncedSave();
    } catch (_) { /* ignore corrupt history entry */ }
  }

  function saveDraftNow() {
    try {
      localStorage.setItem(STORAGE_KEY, createSnapshot());
    } catch (_) { /* ignore quota errors */ }
  }
  const debouncedSave = debounce(saveDraftNow, 250);

  function loadDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      return applySerializedLayout(JSON.parse(raw));
    } catch (_) {
      return false;
    }
  }

  function setMode(mode) {
    state.mode = mode === 'custom' ? 'custom' : 'quick';
    document.body.dataset.mode = state.mode;
    if (state.mode === 'quick') document.body.classList.remove('clean-view');

    const isQuick = state.mode === 'quick';
    dom.btnQcQuick.classList.toggle('is-active', isQuick);
    dom.btnQcQuick.setAttribute('aria-selected', String(isQuick));
    dom.btnQcCustom.classList.toggle('is-active', !isQuick);
    dom.btnQcCustom.setAttribute('aria-selected', String(!isQuick));

    // Seamless state handoff between Quick & Custom inputs
    if (!isQuick && dom.quickInput && dom.customRoomInput) {
      dom.customRoomInput.value = dom.quickInput.value || dom.customRoomInput.value;
    } else if (isQuick && dom.customRoomInput && dom.quickInput) {
      dom.quickInput.value = dom.customRoomInput.value || dom.quickInput.value;
    }

    try { localStorage.setItem(MODE_KEY, state.mode); } catch (_) {}

    // Re-size and re-fit Konva cleanly after sidebar visibility change
    requestAnimationFrame(() => {
      if (!stage) return;
      const cw = Math.max(dom.konvaContainer.clientWidth || 800, 300);
      const ch = Math.max(dom.konvaContainer.clientHeight || 600, 300);
      stage.size({ width: cw, height: ch });
      fitToView();
    });
  }

  function setPrintOrientation(orient) {
    state.printOrient = orient === 'portrait' ? 'portrait' : 'landscape';
    document.body.dataset.printOrient = state.printOrient;
    dom.printPageStyle.textContent = `@media print { @page { size: A4 ${state.printOrient}; margin: 10mm; } }`;
    if (dom.quickOrientLabel) dom.quickOrientLabel.textContent = state.printOrient === 'portrait' ? 'Portrait' : 'Landscape';
    if (dom.quickOrientBtn) {
      dom.quickOrientBtn.innerHTML = `<i data-lucide="${state.printOrient === 'portrait' ? 'rectangle-vertical' : 'rectangle-horizontal'}" class="w-3.5 h-3.5"></i><span id="quick-orient-label" class="hidden md:inline">${state.printOrient === 'portrait' ? 'Portrait' : 'Landscape'}</span>`;
      dom.quickOrientLabel = document.getElementById('quick-orient-label');
      refreshIcons(dom.quickOrientBtn);
    }
    document.querySelectorAll('.rf-orient-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.orient === state.printOrient);
    });
  }

  /* ------------------------------------------------------------------
     9. PRINT SNAPSHOT & PNG EXPORT
  ------------------------------------------------------------------ */
  function captureRoomDataURL(pixelRatio = 2) {
    if (!stage) return '';
    const prevNodes = transformer.nodes();
    const prevScale = { x: stage.scaleX(), y: stage.scaleY() };
    const prevPos = { x: stage.x(), y: stage.y() };
    const prevW = stage.width();
    const prevH = stage.height();

    transformer.nodes([]);
    const { W, D } = getRoomDimsPx();
    const padLeft = state.showDims ? 82 : 24;
    const padTop = state.showDims ? 56 : 24;
    const padRight = 30;
    const padBottom = 30;
    const fullW = Math.ceil(W + padLeft + padRight);
    const fullH = Math.ceil(D + padTop + padBottom);

    stage.scale({ x: 1, y: 1 });
    stage.position({ x: padLeft, y: padTop });
    stage.size({ width: fullW, height: fullH });
    stage.draw();

    const url = stage.toDataURL({ x: 0, y: 0, width: fullW, height: fullH, pixelRatio });

    stage.size({ width: prevW, height: prevH });
    stage.scale(prevScale);
    stage.position(prevPos);
    transformer.nodes(prevNodes);
    stage.draw();
    return url;
  }

  function prepareAndPrint() {
    if (!stage) return;
    const area = getRoomAreaSqm();
    dom.printTitle.textContent = state.roomTitle;
    dom.printMeta.textContent = `${formatLen(state.room.width, state.unit)} × ${formatLen(state.room.depth, state.unit)} · ${area.toFixed(1)} m² · ${state.items.length} items`;
    if (state.room.notes && state.room.notes.trim()) {
      dom.printNotes.textContent = `Notes: ${state.room.notes.trim()}`;
      dom.printNotes.style.display = 'block';
    } else {
      dom.printNotes.style.display = 'none';
    }
    dom.printImg.src = captureRoomDataURL(2);
    dom.exportDropdown.classList.add('hidden');
    setTimeout(() => window.print(), 80);
  }

  /* ------------------------------------------------------------------
     10. UI RENDERERS (BATCHED + DELEGATED)
  ------------------------------------------------------------------ */
  function syncHeaderAndInputs() {
    dom.topbarTitle.textContent = state.roomTitle;
    dom.topbarSeed.textContent = `#${state.seed}`;
    dom.inputSeed.value = state.seed;
    if (dom.quickPresetSelect && PRESETS_MAP.has(state.presetId)) {
      dom.quickPresetSelect.value = state.presetId;
    }
  }

  function populateStaticSelects() {
    // Floor texture options
    const floorFrag = document.createDocumentFragment();
    for (const opt of FLOOR_OPTIONS) {
      const el = document.createElement('option');
      el.value = opt.value;
      el.textContent = opt.label;
      floorFrag.appendChild(el);
    }
    dom.selectFloor.replaceChildren(floorFrag);

    // Quick preset dropdown
    const qpFrag = document.createDocumentFragment();
    for (const p of PRESETS) {
      const el = document.createElement('option');
      el.value = p.id;
      el.textContent = p.name;
      qpFrag.appendChild(el);
    }
    dom.quickPresetSelect.replaceChildren(qpFrag);

    // Wall swatches
    const wsFrag = document.createDocumentFragment();
    for (const w of WALL_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rf-swatch' + (state.room.wallColor === w.color ? ' is-active' : '');
      btn.style.background = w.color;
      btn.dataset.wallColor = w.color;
      btn.title = w.label;
      wsFrag.appendChild(btn);
    }
    dom.wallSwatches.replaceChildren(wsFrag);

    dom.catalogCountTab.textContent = String(CATALOG.length);
    dom.presetTotalLabel.textContent = String(PRESETS.length);
  }

  function renderPresetUI() {
    const pillFrag = document.createDocumentFragment();
    for (const c of PRESET_CATS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rf-pill' + (state.activePresetCat === c ? ' is-active' : '');
      b.dataset.cat = c;
      b.textContent = c;
      pillFrag.appendChild(b);
    }
    dom.presetCatPills.replaceChildren(pillFrag);

    const list = state.activePresetCat === 'All' ? PRESETS : PRESETS.filter((p) => p.cat === state.activePresetCat);
    dom.presetCount.textContent = String(list.length);

    const gridFrag = document.createDocumentFragment();
    for (const p of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rf-preset-btn' + (state.presetId === p.id ? ' is-active' : '');
      btn.dataset.presetId = p.id;
      const dot = document.createElement('span');
      dot.className = 'rf-preset-dot';
      dot.style.background = p.dot;
      const label = document.createElement('span');
      label.textContent = p.name;
      btn.append(dot, label);
      gridFrag.appendChild(btn);
    }
    dom.presetGrid.replaceChildren(gridFrag);
  }

  function renderCatalogUI() {
    const pillFrag = document.createDocumentFragment();
    for (const c of CATALOG_CATS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rf-pill' + (state.activeCatalogCat === c ? ' is-active' : '');
      b.dataset.cat = c;
      b.textContent = c;
      pillFrag.appendChild(b);
    }
    dom.catalogCatPills.replaceChildren(pillFrag);

    const q = (dom.catalogSearch.value || '').trim().toLowerCase();
    const frag = document.createDocumentFragment();
    for (let i = 0; i < CATALOG.length; i++) {
      const item = CATALOG[i];
      if (state.activeCatalogCat !== 'All' && item.cat !== state.activeCatalogCat) continue;
      if (q && !item.name.toLowerCase().includes(q) && !item.cat.toLowerCase().includes(q)) continue;

      const card = document.createElement('div');
      card.className = 'rf-catalog-card';
      card.draggable = true;
      card.dataset.itemType = item.type;
      card.innerHTML = `${getCatalogThumbSvg(item)}<div class="rf-catalog-title">${escapeHtml(item.name)}</div><div class="rf-catalog-dim">${item.w}m × ${item.h}m</div>`;
      frag.appendChild(card);
    }
    dom.catalogGrid.replaceChildren(frag);
  }

  function renderInspector() {
    const it = state.selectedId ? state.items.find((i) => i.id === state.selectedId) : null;

    if (!it) {
      const area = getRoomAreaSqm();
      const rowsHtml = state.items.map((item) => `
        <div class="rf-item-row" data-item-id="${escapeHtml(item.id)}">
          <span class="rf-item-dot" style="background:${escapeHtml(item.color)};"></span>
          <span class="rf-item-name">${escapeHtml(item.name)}</span>
          <button class="rf-item-btn" type="button" data-action="toggle-vis">${item.hidden ? 'Show' : 'Hide'}</button>
        </div>`).join('');

      dom.inspectorContent.innerHTML = `
        <div class="rf-section-card">
          <div class="rf-section-title">Room Summary</div>
          <div class="rf-info-box font-mono">
            <div><strong>Title:</strong> ${escapeHtml(state.roomTitle)}</div>
            <div><strong>Shape:</strong> ${state.room.shape === 'l' ? 'L-Shape' : 'Rectangle'}</div>
            <div><strong>Area:</strong> ${area.toFixed(1)} m² (${Math.round(area * SQM_TO_SQFT)} ft²)</div>
            <div><strong>Items:</strong> ${state.items.length}</div>
          </div>
        </div>
        <div class="rf-section-card">
          <div class="rf-section-title">Item List (${state.items.length})</div>
          <div class="rf-item-list" id="insp-item-list">${rowsHtml || '<div class="text-[11px] text-ink-muted font-bold py-2 text-center">Room is empty. Add items from Catalog!</div>'}</div>
        </div>
        <div class="rf-section-card">
          <div class="rf-section-title">Worksheet Notes</div>
          <textarea class="rf-textarea select-text" id="insp-room-notes" rows="3" placeholder="Printed at bottom of worksheet..."></textarea>
        </div>
        <button class="rf-btn rf-btn-danger w-full" id="btn-clear-room" type="button">Clear Room</button>`;

      const notesEl = document.getElementById('insp-room-notes');
      notesEl.value = state.room.notes || '';
      notesEl.addEventListener('input', (e) => {
        state.room.notes = e.target.value;
        debouncedSave();
      });
      document.getElementById('btn-clear-room').addEventListener('click', async () => {
        if (!(await confirmAction('Clear Room', 'Remove all furniture items from this room?'))) return;
        state.items = [];
        state.selectedId = null;
        renderAll();
        renderInspector();
        pushHistory();
        saveDraftNow();
        toast('Room cleared', 'info');
      });
      return;
    }

    const relations = describeSpatialRelations(it);
    const rotDeg = ((it.rotation % 360) + 360) % 360;
    const swHtml = ITEM_SWATCHES.map((c) => `<button type="button" class="rf-swatch${it.color === c ? ' is-active' : ''}" data-color="${c}" style="background:${c};" aria-label="Color ${c}"></button>`).join('');

    dom.inspectorContent.innerHTML = `
      <div class="rf-section-card">
        <div class="rf-section-title">Selected Item</div>
        <div class="rf-col" style="gap:8px;">
          <input class="rf-input select-text" id="insp-name" aria-label="Item name" />
          <div class="rf-swatch-grid" id="insp-swatches">${swHtml}</div>
          <div class="rf-row">
            <div class="rf-col">
              <span class="rf-label-sm">Width (m)</span>
              <input class="rf-input font-mono select-text" id="insp-w" type="number" step="0.1" min="0.2" value="${it.w.toFixed(2)}" />
            </div>
            <div class="rf-col">
              <span class="rf-label-sm">Depth (m)</span>
              <input class="rf-input font-mono select-text" id="insp-h" type="number" step="0.1" min="0.2" value="${it.h.toFixed(2)}" />
            </div>
          </div>
          <div class="rf-col">
            <div class="rf-label-sm"><span>Rotation</span><span class="font-mono" id="insp-rot-val">${it.rotation}°</span></div>
            <input class="rf-range" type="range" id="insp-rot" min="0" max="355" step="5" value="${rotDeg}" />
            <div class="rf-row">
              <button class="rf-btn rf-btn-sm flex-1" id="btn-rot-l" type="button">-90°</button>
              <button class="rf-btn rf-btn-sm flex-1" id="btn-rot-r" type="button">+90°</button>
              <button class="rf-btn rf-btn-sm flex-1" id="btn-lock" type="button">${it.locked ? 'Unlock' : 'Lock'}</button>
            </div>
          </div>
          <div class="rf-row">
            <button class="rf-btn rf-btn-sm flex-1" id="btn-dup" type="button">Duplicate</button>
            <button class="rf-btn rf-btn-danger rf-btn-sm flex-1" id="btn-del" type="button">Delete</button>
          </div>
        </div>
      </div>
      <div class="rf-section-card">
        <div class="rf-section-title">Spatial Sentences (ESL)</div>
        <div class="rf-info-box select-text">
          ${relations.map((line) => `<div>• ${escapeHtml(line)}</div>`).join('')}
        </div>
      </div>
      <div class="rf-section-card">
        <div class="rf-section-title">Position</div>
        <div class="rf-info-box font-mono">
          <div>Center: ${(it.x / PX_PER_METER).toFixed(1)}m, ${(it.y / PX_PER_METER).toFixed(1)}m</div>
        </div>
      </div>`;

    const nameEl = document.getElementById('insp-name');
    nameEl.value = it.name;
    nameEl.addEventListener('input', (e) => {
      it.name = e.target.value;
      const node = nodeMap.get(it.id);
      const lbl = node ? node.findOne('.item-label') : null;
      if (lbl) {
        lbl.text(it.name);
        stage.batchDraw();
      } else {
        renderAll();
      }
      debouncedSave();
    });

    document.getElementById('insp-w').addEventListener('change', (e) => {
      it.w = Math.max(0.2, parseFloat(e.target.value) || it.w);
      renderAll();
      pushHistory();
      debouncedSave();
    });
    document.getElementById('insp-h').addEventListener('change', (e) => {
      it.h = Math.max(0.2, parseFloat(e.target.value) || it.h);
      renderAll();
      pushHistory();
      debouncedSave();
    });
    document.getElementById('insp-rot').addEventListener('input', (e) => {
      it.rotation = parseInt(e.target.value, 10) || 0;
      const valEl = document.getElementById('insp-rot-val');
      if (valEl) valEl.textContent = `${it.rotation}°`;
      const node = nodeMap.get(it.id);
      if (node) {
        node.rotation(it.rotation);
        overlayLayer.batchDraw();
        furnitureLayer.batchDraw();
        rugLayer.batchDraw();
      }
      debouncedSave();
    });
    document.getElementById('insp-rot').addEventListener('change', () => pushHistory());

    document.getElementById('btn-rot-l').addEventListener('click', () => rotateSelected(-90));
    document.getElementById('btn-rot-r').addEventListener('click', () => rotateSelected(90));
    document.getElementById('btn-lock').addEventListener('click', () => {
      it.locked = !it.locked;
      renderAll();
      renderInspector();
      pushHistory();
      debouncedSave();
    });
    document.getElementById('btn-dup').addEventListener('click', () => {
      const copy = { ...it, id: uid('it'), x: it.x + 24, y: it.y + 24 };
      state.items.push(copy);
      state.selectedId = copy.id;
      renderAll();
      renderInspector();
      pushHistory();
      debouncedSave();
    });
    document.getElementById('btn-del').addEventListener('click', deleteSelected);
  }

  function rotateSelected(delta) {
    const it = state.selectedId ? state.items.find((i) => i.id === state.selectedId) : null;
    if (!it || it.locked) return;
    it.rotation = (it.rotation || 0) + delta;
    renderAll();
    renderInspector();
    pushHistory();
    debouncedSave();
  }

  function deleteSelected() {
    if (!state.selectedId) return;
    state.items = state.items.filter((i) => i.id !== state.selectedId);
    state.selectedId = null;
    renderAll();
    renderInspector();
    pushHistory();
    debouncedSave();
  }

  function syncRoomControls() {
    dom.rangeWidth.value = state.room.width;
    dom.rangeDepth.value = state.room.depth;
    dom.valWidth.textContent = formatLen(state.room.width, state.unit);
    dom.valDepth.textContent = formatLen(state.room.depth, state.unit);
    const area = getRoomAreaSqm();
    dom.readoutArea.textContent = `${area.toFixed(1)} m² (${Math.round(area * SQM_TO_SQFT)} ft²)`;
    dom.readoutPerim.textContent = `P: ${formatLen(getRoomPerimeterM(), state.unit)}`;
    dom.selectFloor.value = state.room.floor;
    dom.selectLCorner.value = state.room.lCorner;
    dom.shapeRect.classList.toggle('is-active', state.room.shape === 'rect');
    dom.shapeL.classList.toggle('is-active', state.room.shape === 'l');
    dom.lCornerRow.style.display = state.room.shape === 'l' ? 'flex' : 'none';
    dom.wallSwatches.querySelectorAll('.rf-swatch').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.wallColor === state.room.wallColor);
    });
  }

  function applyPreset(presetId, newSeed = state.seed) {
    const preset = PRESETS_MAP.get(presetId);
    if (!preset) return;
    state.presetId = preset.id;
    state.roomTitle = preset.name;
    state.room.width = preset.w;
    state.room.depth = preset.h;
    state.room.floor = preset.floor;
    state.room.wallColor = preset.wall;
    syncRoomControls();
    generateRoomLayout(preset.id, newSeed, preset.name);
    renderPresetUI();
    fitToView();
  }

  /* ------------------------------------------------------------------
     11. EVENT WIRING (DELEGATED)
  ------------------------------------------------------------------ */
  function setTool(t) {
    state.tool = t;
    dom.toolSelect.classList.toggle('is-active', t === 'select');
    dom.toolPan.classList.toggle('is-active', t === 'pan');
    dom.toolMeasure.classList.toggle('is-active', t === 'measure');
    dom.measureChip.style.display = t === 'measure' ? 'block' : 'none';
    if (stage) stage.container().style.cursor = t === 'pan' ? 'grab' : t === 'measure' ? 'crosshair' : 'default';
    if (t !== 'measure' && measureGroup) {
      measureGroup.destroyChildren();
      overlayLayer && overlayLayer.batchDraw();
    }
    renderAll();
  }

  function wireEvents() {
    // Quick | Custom pill
    dom.btnQcQuick.addEventListener('click', () => setMode('quick'));
    dom.btnQcCustom.addEventListener('click', () => setMode('custom'));

    // Quick dock actions
    dom.quickPresetSelect.addEventListener('change', (e) => {
      applyPreset(e.target.value, Math.floor(Math.random() * 9000) + 1000);
      dom.quickInput.value = '';
    });
    dom.quickOrientBtn.addEventListener('click', () => {
      setPrintOrientation(state.printOrient === 'landscape' ? 'portrait' : 'landscape');
      toast(`Print orientation: ${state.printOrient === 'portrait' ? 'Portrait' : 'Landscape'}`, 'info');
    });
    dom.btnQuickGenerate.addEventListener('click', () => {
      const prompt = dom.quickInput.value.trim();
      if (prompt) generateCustomFromPrompt(prompt);
      else generateRoomLayout(state.presetId, Math.floor(Math.random() * 9000) + 1000);
    });
    dom.quickInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        dom.btnQuickGenerate.click();
      }
    });

    // Header actions
    dom.btnToggleLeft.addEventListener('click', () => dom.sidebarLeft.classList.toggle('collapsed'));
    dom.btnToggleRight.addEventListener('click', () => dom.sidebarRight.classList.toggle('collapsed'));
    dom.btnCleanView.addEventListener('click', () => document.body.classList.toggle('clean-view'));
    dom.btnDarkMode.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      try { localStorage.setItem('theme_hub', isDark ? 'dark' : 'light'); } catch (_) {}
      dom.btnDarkMode.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
      refreshIcons(dom.btnDarkMode);
      renderAll();
    });

    // Print & Export dropdown
    dom.btnPrint.addEventListener('click', prepareAndPrint);
    dom.btnExportMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dom.exportDropdown.classList.toggle('hidden');
      dom.btnExportMenu.setAttribute('aria-expanded', String(!open));
    });
    document.addEventListener('click', (e) => {
      if (!dom.exportDropdown.classList.contains('hidden') && !dom.exportDropdown.contains(e.target) && e.target !== dom.btnExportMenu) {
        dom.exportDropdown.classList.add('hidden');
        dom.btnExportMenu.setAttribute('aria-expanded', 'false');
      }
    });
    dom.exportDropdown.addEventListener('click', (e) => {
      const orientBtn = e.target.closest('.rf-orient-btn');
      if (orientBtn) setPrintOrientation(orientBtn.dataset.orient);
    });

    // Sidebar tabs
    dom.tabGenerate.addEventListener('click', () => {
      dom.tabGenerate.classList.add('is-active');
      dom.tabCatalog.classList.remove('is-active');
      dom.panelGenerate.style.display = 'flex';
      dom.panelCatalog.style.display = 'none';
    });
    dom.tabCatalog.addEventListener('click', () => {
      dom.tabCatalog.classList.add('is-active');
      dom.tabGenerate.classList.remove('is-active');
      dom.panelCatalog.style.display = 'flex';
      dom.panelGenerate.style.display = 'none';
    });

    // Toolbar controls
    dom.toolSelect.addEventListener('click', () => setTool('select'));
    dom.toolPan.addEventListener('click', () => setTool('pan'));
    dom.toolMeasure.addEventListener('click', () => setTool('measure'));
    dom.btnRegenerate.addEventListener('click', () => generateRoomLayout(state.presetId, Math.floor(Math.random() * 9000) + 1000));
    dom.btnGenerateCustom.addEventListener('click', () => generateCustomFromPrompt(dom.customRoomInput.value));
    dom.customRoomInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        generateCustomFromPrompt(dom.customRoomInput.value);
      }
    });
    dom.btnApplySeed.addEventListener('click', () => {
      const s = parseInt(dom.inputSeed.value, 10) || 1042;
      generateRoomLayout(state.presetId, s);
    });

    dom.btnUndo.addEventListener('click', () => restoreHistory(state.historyIndex - 1));
    dom.btnRedo.addEventListener('click', () => restoreHistory(state.historyIndex + 1));

    dom.toggleGrid.addEventListener('click', () => {
      state.showGrid = !state.showGrid;
      dom.toggleGrid.classList.toggle('is-active', state.showGrid);
      renderAll();
    });
    dom.toggleSnap.addEventListener('click', () => {
      state.snapToGrid = !state.snapToGrid;
      dom.toggleSnap.classList.toggle('is-active', state.snapToGrid);
    });
    dom.toggleLabels.addEventListener('click', () => {
      state.showLabels = !state.showLabels;
      dom.toggleLabels.classList.toggle('is-active', state.showLabels);
      renderAll();
    });
    dom.toggleDims.addEventListener('click', () => {
      state.showDims = !state.showDims;
      dom.toggleDims.classList.toggle('is-active', state.showDims);
      renderAll();
    });

    dom.selectPlanStyle.addEventListener('change', (e) => {
      state.planStyle = e.target.value;
      dom.canvasWrapper.dataset.planStyle = state.planStyle;
      renderAll();
    });

    // Room Geometry & Engine
    dom.shapeRect.addEventListener('click', () => { state.room.shape = 'rect'; syncRoomControls(); renderAll(); pushHistory(); debouncedSave(); });
    dom.shapeL.addEventListener('click', () => { state.room.shape = 'l'; syncRoomControls(); renderAll(); pushHistory(); debouncedSave(); });
    dom.selectLCorner.addEventListener('change', (e) => { state.room.lCorner = e.target.value; renderAll(); pushHistory(); debouncedSave(); });
    dom.rangeWidth.addEventListener('input', (e) => { state.room.width = parseFloat(e.target.value); syncRoomControls(); renderAll(); debouncedSave(); });
    dom.rangeDepth.addEventListener('input', (e) => { state.room.depth = parseFloat(e.target.value); syncRoomControls(); renderAll(); debouncedSave(); });
    dom.selectFloor.addEventListener('change', (e) => { state.room.floor = e.target.value; renderAll(); pushHistory(); debouncedSave(); });
    dom.selectStyle.addEventListener('change', (e) => { state.layoutStyle = e.target.value; generateRoomLayout(state.presetId, state.seed); });
    dom.selectDensity.addEventListener('change', (e) => { state.density = e.target.value; generateRoomLayout(state.presetId, state.seed); });
    dom.selectDoors.addEventListener('change', (e) => { state.doorsCount = parseInt(e.target.value, 10); generateRoomLayout(state.presetId, state.seed); });
    dom.selectWindows.addEventListener('change', (e) => { state.windowsCount = parseInt(e.target.value, 10); generateRoomLayout(state.presetId, state.seed); });
    dom.chkKeepInside.addEventListener('change', (e) => { state.keepInside = e.target.checked; });
    dom.btnUnitToggle.addEventListener('click', () => {
      state.unit = state.unit === 'm' ? 'ft' : 'm';
      dom.btnUnitToggle.textContent = state.unit === 'm' ? 'Meters' : 'Feet';
      syncRoomControls();
      renderAll();
    });

    dom.catalogSearch.addEventListener('input', debounce(renderCatalogUI, 120));

    // Delegated listeners for dynamic grids & swatches
    dom.presetCatPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.activePresetCat = btn.dataset.cat;
      renderPresetUI();
    });
    dom.presetGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset-id]');
      if (!btn) return;
      applyPreset(btn.dataset.presetId, state.seed);
    });
    dom.catalogCatPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.activeCatalogCat = btn.dataset.cat;
      renderCatalogUI();
    });
    dom.catalogGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-item-type]');
      if (!card) return;
      const { W, D } = getRoomDimsPx();
      addItemAt(card.dataset.itemType, W * 0.5 + (Math.random() - 0.5) * 40, D * 0.5 + (Math.random() - 0.5) * 40);
    });
    dom.catalogGrid.addEventListener('dragstart', (e) => {
      const card = e.target.closest('[data-item-type]');
      if (card && e.dataTransfer) e.dataTransfer.setData('text/plain', card.dataset.itemType);
    });
    dom.wallSwatches.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wall-color]');
      if (!btn) return;
      state.room.wallColor = btn.dataset.wallColor;
      syncRoomControls();
      renderAll();
      pushHistory();
      debouncedSave();
    });
    dom.inspectorContent.addEventListener('click', (e) => {
      const swatch = e.target.closest('#insp-swatches [data-color]');
      if (swatch) {
        const it = state.selectedId ? state.items.find((i) => i.id === state.selectedId) : null;
        if (!it) return;
        it.color = swatch.dataset.color;
        renderAll();
        renderInspector();
        pushHistory();
        debouncedSave();
        return;
      }
      const row = e.target.closest('.rf-item-row[data-item-id]');
      if (!row) return;
      const item = state.items.find((i) => i.id === row.dataset.itemId);
      if (!item) return;
      if (e.target.closest('[data-action="toggle-vis"]')) {
        item.hidden = !item.hidden;
        renderAll();
        renderInspector();
        debouncedSave();
      } else {
        selectItem(item.id);
      }
    });

    // Zoom controls
    dom.btnZoomIn.addEventListener('click', () => {
      if (!stage) return;
      const s = clamp(stage.scaleX() * 1.18, 0.3, 3.5);
      stage.scale({ x: s, y: s });
      updateZoomReadout();
      stage.batchDraw();
    });
    dom.btnZoomOut.addEventListener('click', () => {
      if (!stage) return;
      const s = clamp(stage.scaleX() / 1.18, 0.3, 3.5);
      stage.scale({ x: s, y: s });
      updateZoomReadout();
      stage.batchDraw();
    });
    dom.btnZoomFit.addEventListener('click', fitToView);

    // Export PNG
    dom.btnExportPng.addEventListener('click', () => {
      const url = captureRoomDataURL(2);
      if (!url) return;
      const a = document.createElement('a');
      a.download = `${state.roomTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'room'}.png`;
      a.href = url;
      a.click();
      dom.exportDropdown.classList.add('hidden');
      toast('Exported high-res PNG', 'success');
    });

    // JSON Modal (Save / Copy / Download / Text Import / File Upload)
    dom.btnJsonModal.addEventListener('click', () => {
      dom.jsonTextarea.value = JSON.stringify(JSON.parse(createSnapshot()), null, 2);
      dom.exportDropdown.classList.add('hidden');
      dom.modalJson.classList.add('is-open');
    });
    dom.btnCloseJson.addEventListener('click', () => dom.modalJson.classList.remove('is-open'));
    dom.modalJson.addEventListener('click', (e) => {
      if (e.target === dom.modalJson) dom.modalJson.classList.remove('is-open');
    });
    dom.btnCopyJson.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(dom.jsonTextarea.value);
        toast('Copied JSON to clipboard', 'success');
      } catch (_) {
        dom.jsonTextarea.select();
        toast('Select & press Ctrl+C to copy', 'info');
      }
    });
    dom.btnDownloadJson.addEventListener('click', () => {
      const blob = new Blob([dom.jsonTextarea.value], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `roomforge-${state.roomTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'layout'}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    dom.btnLoadJson.addEventListener('click', () => {
      try {
        if (!applySerializedLayout(JSON.parse(dom.jsonTextarea.value))) throw new Error('Invalid');
        dom.modalJson.classList.remove('is-open');
        renderAll();
        renderInspector();
        renderPresetUI();
        fitToView();
        pushHistory();
        saveDraftNow();
        toast('Layout imported', 'success');
      } catch (_) {
        toast('Invalid JSON format', 'error');
      }
    });
    dom.fileImportJson.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        dom.jsonTextarea.value = String(reader.result || '');
        dom.btnLoadJson.click();
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') { spacePressed = true; return; }
      if (e.key === 'Escape') {
        if (dom.modalJson.classList.contains('is-open')) dom.modalJson.classList.remove('is-open');
        else { selectItem(null); setTool('select'); }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); restoreHistory(state.historyIndex - 1); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); restoreHistory(state.historyIndex + 1); return; }

      const k = e.key.toLowerCase();
      if (k === 'v') { setTool('select'); return; }
      if (k === 'g') { dom.toggleGrid.click(); return; }
      if (k === 'l') { dom.toggleLabels.click(); return; }
      if (k === 'm') { dom.toggleDims.click(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); return; }
      if (k === 'r') rotateSelected(e.shiftKey ? -90 : 90);
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') spacePressed = false;
    });

    // Keep Konva dims/strokes synced with live KlassKit 10-theme & dark mode changes
    themeObserver = new MutationObserver(debounce(() => renderAll(), 40));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

    window.addEventListener('beforeunload', () => {
      if (resizeObserver) resizeObserver.disconnect();
      if (themeObserver) themeObserver.disconnect();
    });
  }

  /* ------------------------------------------------------------------
     12. BOOTSTRAP
  ------------------------------------------------------------------ */
  function init() {
    cacheDom();
    populateStaticSelects();

    // Restore dark icon state
    const isDark = document.documentElement.classList.contains('dark');
    dom.btnDarkMode.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;

    setPrintOrientation('landscape');
    wireEvents();

    const storedMode = (() => {
      try { return localStorage.getItem(MODE_KEY); } catch (_) { return null; }
    })();
    setMode(storedMode === 'custom' ? 'custom' : 'quick');

    if (initKonva()) {
      const loaded = loadDraft();
      if (!loaded) {
        generateRoomLayout('living', 1042, 'Living Room');
      } else {
        renderAll();
        renderInspector();
        pushHistory();
      }
      renderPresetUI();
      renderCatalogUI();
      syncRoomControls();
      requestAnimationFrame(() => fitToView());
    }
    refreshIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(init));
  } else {
    requestAnimationFrame(init);
  }
})();
