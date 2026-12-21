// ========================================
// KLASSKIT WHITEBOARD — Konva.js + Translation Layer
// ========================================

// --- IndexedDB Helper ---
const DB_NAME = "klasskit-whiteboard-optimized";
const DB_VERSION = 1;
const STORE_NAME = "canvas";
let dataBase;

async function initDB() {
    if (typeof indexedDB === "undefined") {
        dataBase = null;
        return null;
    }
    return new Promise((resolve) => {
        try {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                console.warn("IndexedDB unavailable:", request.error);
                dataBase = null;
                resolve(null);
            };
            request.onsuccess = () => {
                dataBase = request.result;
                resolve(dataBase);
            };

            request.onupgradeneeded = (event) => {
                const dbInstance = event.target.result;
                if (!dbInstance.objectStoreNames.contains(STORE_NAME)) {
                    dbInstance.createObjectStore(STORE_NAME);
                }
            };
        } catch (err) {
            console.warn("IndexedDB open failed:", err);
            dataBase = null;
            resolve(null);
        }
    });
}

async function saveToIndexedDB(blob, key = "latest") {
    if (!dataBase) await initDB();
    if (!dataBase || blob === undefined || blob === null) return;

    return new Promise((resolve, reject) => {
        const transaction = dataBase.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put(blob, key);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

async function loadFromIndexedDB(key = "latest") {
    if (!dataBase) await initDB();
    if (!dataBase) return null;

    return new Promise((resolve, reject) => {
        const transaction = dataBase.transaction([STORE_NAME], "readonly");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(key);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// --- DOM & Config ---
const wrapper = document.getElementById("canvas-wrapper");
const konvaContainer = document.getElementById("konva-container");
const textModalInput = document.getElementById("text-modal-input");
const bodyBg = document.getElementById("body-bg");

const INITIAL_CANVAS_SIZE = 1920;
const SETTINGS_KEY = "whiteboard_settings";

const BG_PATTERNS = ["grid", "lined", "dots", "blank"];
const BG_PATTERN_META = {
    grid: { label: "Grid", icon: "grid-3x3" },
    lined: { label: "Lined", icon: "align-justify" },
    dots: { label: "Dots", icon: "grip" },
    blank: { label: "Blank", icon: "square" },
};

let state = {
    tool: "pen",
    color: document.documentElement.classList.contains("dark") ? "#ffffff" : "#1e293b",
    size: 4,
    bgPattern: "grid",
    isDrawing: false,
    isPanning: false,
    startX: 0,
    startY: 0,
    scale: 1,
    panX: 0,
    panY: 0,
    panStartX: 0,
    panStartY: 0,
    textX: 0,
    textY: 0,
    imageClickX: 0,
    imageClickY: 0,
};

let stage = null;
let drawLayer = null;
let uiLayer = null;
let transformer = null;
const activeStrokes = new Map();
let panPointerId = null;
let hasPendingStrokeSave = false;
let editingTextNode = null;
let legacyBitmapSrc = null;

let boardPaths = [];
const imageCache = new Map();

let undoStack = [];
let undoIndex = -1;
let saveTimeout;
let settingsSaveTimeout;
let rafId = null;
let isSpacePressed = false;
let hasLoadedIDBBitmap = false;
let hasLoadedIDBPaths = false;
let hasUserModifiedCanvas = false;

// Laser pointer state (ephemeral, never saved)
let laserStrokes = [];
const activeLaserLines = new Map();
let laserRafId = null;
const LASER_TTL_MS = 1000;

function notify(message, type = "info") {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === "function") {
        window.KlassKitModalToast.toast(message, type);
    }
}

function refreshIcons() {
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}

function roundCoord1(n) {
    return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10) / 10 : n;
}

function clonePaths(paths) {
    return (paths || []).map((p) => ({
        ...p,
        points: p.points ? p.points.map((pt) => ({ x: pt.x, y: pt.y })) : undefined,
    }));
}

// ========================================
// BACKWARDS-COMPATIBLE TRANSLATION LAYER
// ========================================

/**
 * Translates a legacy `boardPaths` record into a Konva.Node.
 * Supports: pen, highlighter, eraser, line, arrow, rect, circle, text, image.
 */
function translateLegacyPathToKonvaNode(path) {
    if (!path || typeof path !== "object" || typeof Konva === "undefined") return null;

    const isSelectMode = state.tool === "select";
    const rotation = Number.isFinite(path.rotation) ? path.rotation : 0;

    if (path.type === "pen" || path.type === "highlighter" || path.type === "eraser") {
        if (!Array.isArray(path.points) || path.points.length === 0) return null;
        const flatPoints = [];
        path.points.forEach((pt) => {
            if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
                flatPoints.push(pt.x, pt.y);
            }
        });
        if (flatPoints.length === 2) {
            flatPoints.push(flatPoints[0] + 0.01, flatPoints[1]);
        }
        if (flatPoints.length < 4) return null;

        if (path.type === "eraser") {
            const node = new Konva.Line({
                points: flatPoints,
                stroke: "#000000",
                strokeWidth: (path.size || 4) * 5,
                lineCap: "round",
                lineJoin: "round",
                globalCompositeOperation: "destination-out",
                listening: false,
                name: "wb-eraser",
            });
            node.setAttr("wbType", "eraser");
            node.setAttr("wbSize", path.size || 4);
            return node;
        }

        const isHighlighter = path.type === "highlighter";
        const node = new Konva.Line({
            points: flatPoints,
            stroke: path.color || "#1e293b",
            strokeWidth: isHighlighter ? (path.size || 4) * 3 : (path.size || 4),
            opacity: isHighlighter ? 0.35 : 1,
            lineCap: "round",
            lineJoin: "round",
            tension: 0.2,
            globalCompositeOperation: "source-over",
            draggable: isSelectMode,
            listening: isSelectMode,
            name: "wb-item",
            hitStrokeWidth: 16,
        });
        node.setAttr("wbType", path.type);
        node.setAttr("wbSize", path.size || 4);
        node.setAttr("wbColor", path.color || "#1e293b");
        return node;
    }

    if (path.type === "line" || path.type === "arrow") {
        const sx = Number(path.startX) || 0;
        const sy = Number(path.startY) || 0;
        const ex = Number(path.endX) || 0;
        const ey = Number(path.endY) || 0;
        const size = path.size || 4;
        const color = path.color || "#1e293b";

        const node =
            path.type === "arrow"
                ? new Konva.Arrow({
                      points: [sx, sy, ex, ey],
                      stroke: color,
                      fill: color,
                      strokeWidth: size,
                      pointerLength: Math.max(12, size * 3.2),
                      pointerWidth: Math.max(10, size * 2.6),
                      lineCap: "round",
                      lineJoin: "round",
                      draggable: isSelectMode,
                      listening: isSelectMode,
                      name: "wb-item",
                      hitStrokeWidth: 16,
                  })
                : new Konva.Line({
                      points: [sx, sy, ex, ey],
                      stroke: color,
                      strokeWidth: size,
                      lineCap: "round",
                      draggable: isSelectMode,
                      listening: isSelectMode,
                      name: "wb-item",
                      hitStrokeWidth: 16,
                  });

        node.setAttr("wbType", path.type);
        node.setAttr("wbSize", size);
        node.setAttr("wbColor", color);
        return node;
    }

    if (path.type === "rect") {
        const sx = Number(path.startX) || 0;
        const sy = Number(path.startY) || 0;
        const ex = Number(path.endX) || 0;
        const ey = Number(path.endY) || 0;
        const node = new Konva.Rect({
            x: Math.min(sx, ex),
            y: Math.min(sy, ey),
            width: Math.abs(ex - sx),
            height: Math.abs(ey - sy),
            rotation,
            stroke: path.color || "#1e293b",
            strokeWidth: path.size || 4,
            strokeScaleEnabled: false,
            draggable: isSelectMode,
            listening: isSelectMode,
            name: "wb-item",
            hitStrokeWidth: 16,
        });
        node.setAttr("wbType", "rect");
        node.setAttr("wbSize", path.size || 4);
        node.setAttr("wbColor", path.color || "#1e293b");
        return node;
    }

    if (path.type === "circle") {
        const sx = Number(path.startX) || 0;
        const sy = Number(path.startY) || 0;
        const ex = Number(path.endX) || 0;
        const ey = Number(path.endY) || 0;
        const node = new Konva.Ellipse({
            x: (sx + ex) / 2,
            y: (sy + ey) / 2,
            radiusX: Math.abs(ex - sx) / 2,
            radiusY: Math.abs(ey - sy) / 2,
            rotation,
            stroke: path.color || "#1e293b",
            strokeWidth: path.size || 4,
            strokeScaleEnabled: false,
            draggable: isSelectMode,
            listening: isSelectMode,
            name: "wb-item",
            hitStrokeWidth: 16,
        });
        node.setAttr("wbType", "circle");
        node.setAttr("wbSize", path.size || 4);
        node.setAttr("wbColor", path.color || "#1e293b");
        return node;
    }

    if (path.type === "text") {
        const size = path.size || 4;
        const fontSize = size * 3 + 14;
        const node = new Konva.Text({
            x: (Number(path.x) || 0) + 2,
            y: Number(path.y) || 0,
            text: String(path.text || ""),
            fontSize,
            fontFamily: "Fredoka, sans-serif",
            fontStyle: "bold",
            fill: path.color || "#1e293b",
            lineHeight: 1.2,
            rotation,
            draggable: isSelectMode,
            listening: isSelectMode,
            name: "wb-item",
        });
        node.setAttr("wbType", "text");
        node.setAttr("wbSize", size);
        node.setAttr("wbColor", path.color || "#1e293b");
        return node;
    }

    if (path.type === "image" && path.src) {
        let img = imageCache.get(path.src);
        const node = new Konva.Image({
            image: img || undefined,
            x: Number(path.x) || 0,
            y: Number(path.y) || 0,
            width: Number(path.width) || 200,
            height: Number(path.height) || 200,
            rotation,
            draggable: isSelectMode,
            listening: isSelectMode,
            name: "wb-item",
        });
        node.setAttr("wbType", "image");
        node.setAttr("wbSrc", path.src);

        if (!img) {
            img = new Image();
            img.onload = () => {
                node.image(img);
                if (drawLayer) drawLayer.batchDraw();
            };
            img.src = path.src;
            imageCache.set(path.src, img);
        }
        return node;
    }

    return null;
}

/**
 * Translates a Konva.Node back into the legacy `boardPaths` schema
 * so cloud sync, undo/redo, and SVG export remain 100% backwards-compatible.
 */
function translateKonvaNodeToLegacyPath(node) {
    if (!node) return null;
    const wbType = node.getAttr("wbType");
    if (!wbType) return null;

    if (wbType === "pen" || wbType === "highlighter" || wbType === "eraser") {
        const rawPts = node.points();
        const tr = node.getTransform();
        const points = [];
        for (let i = 0; i < rawPts.length; i += 2) {
            const pt = tr.point({ x: rawPts[i], y: rawPts[i + 1] });
            points.push({ x: roundCoord1(pt.x), y: roundCoord1(pt.y) });
        }
        return {
            type: wbType,
            color: node.getAttr("wbColor") || node.stroke() || "#1e293b",
            size: node.getAttr("wbSize") || (wbType === "eraser" ? (node.strokeWidth() || 20) / 5 : node.strokeWidth() || 4),
            points,
        };
    }

    if (wbType === "line" || wbType === "arrow") {
        const rawPts = node.points();
        const tr = node.getTransform();
        const p0 = tr.point({ x: rawPts[0] || 0, y: rawPts[1] || 0 });
        const p1 = tr.point({ x: rawPts[2] || 0, y: rawPts[3] || 0 });
        return {
            type: wbType,
            color: node.getAttr("wbColor") || node.stroke() || "#1e293b",
            size: node.getAttr("wbSize") || node.strokeWidth() || 4,
            startX: roundCoord1(p0.x),
            startY: roundCoord1(p0.y),
            endX: roundCoord1(p1.x),
            endY: roundCoord1(p1.y),
        };
    }

    if (wbType === "rect") {
        const x = node.x();
        const y = node.y();
        const w = node.width() * node.scaleX();
        const h = node.height() * node.scaleY();
        const path = {
            type: "rect",
            color: node.getAttr("wbColor") || node.stroke() || "#1e293b",
            size: node.getAttr("wbSize") || node.strokeWidth() || 4,
            startX: roundCoord1(x),
            startY: roundCoord1(y),
            endX: roundCoord1(x + w),
            endY: roundCoord1(y + h),
        };
        if (Math.abs(node.rotation()) > 0.1) path.rotation = roundCoord1(node.rotation());
        return path;
    }

    if (wbType === "circle") {
        const cx = node.x();
        const cy = node.y();
        const rx = node.radiusX() * Math.abs(node.scaleX());
        const ry = node.radiusY() * Math.abs(node.scaleY());
        const path = {
            type: "circle",
            color: node.getAttr("wbColor") || node.stroke() || "#1e293b",
            size: node.getAttr("wbSize") || node.strokeWidth() || 4,
            startX: roundCoord1(cx - rx),
            startY: roundCoord1(cy - ry),
            endX: roundCoord1(cx + rx),
            endY: roundCoord1(cy + ry),
        };
        if (Math.abs(node.rotation()) > 0.1) path.rotation = roundCoord1(node.rotation());
        return path;
    }

    if (wbType === "text") {
        const scaleFactor = (Math.abs(node.scaleX()) + Math.abs(node.scaleY())) / 2;
        const effectiveFontSize = node.fontSize() * scaleFactor;
        const effectiveSize = Math.max(1, Math.round((effectiveFontSize - 14) / 3));
        const path = {
            type: "text",
            color: node.getAttr("wbColor") || node.fill() || "#1e293b",
            size: effectiveSize,
            x: roundCoord1(node.x() - 2),
            y: roundCoord1(node.y()),
            text: node.text(),
        };
        if (Math.abs(node.rotation()) > 0.1) path.rotation = roundCoord1(node.rotation());
        return path;
    }

    if (wbType === "image") {
        const path = {
            type: "image",
            src: node.getAttr("wbSrc"),
            x: roundCoord1(node.x()),
            y: roundCoord1(node.y()),
            width: roundCoord1(node.width() * node.scaleX()),
            height: roundCoord1(node.height() * node.scaleY()),
        };
        if (Math.abs(node.rotation()) > 0.1) path.rotation = roundCoord1(node.rotation());
        return path;
    }

    return null;
}

function syncBoardPathsFromLayer() {
    if (!drawLayer) return;
    const next = [];
    drawLayer.getChildren().forEach((child) => {
        if (child.name() === "wb-legacy-bitmap") return;
        const translated = translateKonvaNodeToLegacyPath(child);
        if (translated) next.push(translated);
    });
    boardPaths = next;
}

function renderBoardPathsToKonva(paths, preserveLegacyBitmap = true) {
    if (!drawLayer) return;
    const existingBitmap = preserveLegacyBitmap ? drawLayer.findOne(".wb-legacy-bitmap") : null;
    if (transformer) transformer.nodes([]);

    drawLayer.getChildren().slice().forEach((child) => {
        if (child !== existingBitmap) {
            child.destroy();
        }
    });

    (paths || []).forEach((path) => {
        const node = translateLegacyPathToKonvaNode(path);
        if (node) drawLayer.add(node);
    });

    drawLayer.batchDraw();
}

// ========================================
// KONVA STAGE INITIALIZATION & VIEW
// ========================================

function initKonvaStage() {
    if (stage || typeof Konva === "undefined") return;

    const w = wrapper.clientWidth || window.innerWidth;
    const h = wrapper.clientHeight || window.innerHeight;

    stage = new Konva.Stage({
        container: "konva-container",
        width: w,
        height: h,
    });

    drawLayer = new Konva.Layer();
    uiLayer = new Konva.Layer();

    transformer = new Konva.Transformer({
        rotateEnabled: true,
        keepRatio: false,
        borderStroke: "#1ea7fd",
        anchorStroke: "#1ea7fd",
        anchorFill: "#ffffff",
        anchorSize: 9,
        borderStrokeWidth: 2,
        padding: 4,
    });

    uiLayer.add(transformer);
    stage.add(drawLayer);
    stage.add(uiLayer);

    const resizeObserver = new ResizeObserver(() => {
        if (!stage) return;
        stage.width(wrapper.clientWidth || window.innerWidth);
        stage.height(wrapper.clientHeight || window.innerHeight);
        stage.batchDraw();
    });
    resizeObserver.observe(wrapper);

    bindStageEvents();
}

function initView() {
    initKonvaStage();
    const viewW = wrapper.clientWidth || window.innerWidth;
    const viewH = wrapper.clientHeight || window.innerHeight;
    state.panX = (viewW - INITIAL_CANVAS_SIZE) / 2;
    state.panY = (viewH - INITIAL_CANVAS_SIZE) / 2;
    updateView();
}

function resetView() {
    state.scale = 1;
    const viewW = wrapper.clientWidth || window.innerWidth;
    const viewH = wrapper.clientHeight || window.innerHeight;
    state.panX = (viewW - INITIAL_CANVAS_SIZE) / 2;
    state.panY = (viewH - INITIAL_CANVAS_SIZE) / 2;
    updateView();
    debounceSaveSettings();
    notify("View reset to 100%", "info");
}

function updateView() {
    if (rafId) return;

    rafId = requestAnimationFrame(() => {
        if (stage) {
            stage.position({ x: state.panX, y: state.panY });
            stage.scale({ x: state.scale, y: state.scale });
            stage.batchDraw();
        }

        if (state.bgPattern === "grid") {
            const gridSize = 40 * state.scale;
            bodyBg.style.backgroundSize = `${gridSize}px ${gridSize}px`;
            bodyBg.style.backgroundPosition = `${state.panX}px ${state.panY}px`;
        } else if (state.bgPattern === "dots") {
            const dotSize = 28 * state.scale;
            bodyBg.style.backgroundSize = `${dotSize}px ${dotSize}px`;
            bodyBg.style.backgroundPosition = `${state.panX}px ${state.panY}px`;
        } else if (state.bgPattern === "lined") {
            const lineHeight = 44 * state.scale;
            bodyBg.style.backgroundSize = `100% ${lineHeight}px`;
            bodyBg.style.backgroundPosition = `0px ${state.panY}px`;
        } else {
            bodyBg.style.backgroundSize = "";
            bodyBg.style.backgroundPosition = "";
        }

        const zoomEl = document.getElementById("zoom-display");
        if (zoomEl) zoomEl.innerText = Math.round(state.scale * 100) + "%";
        rafId = null;
    });
}

function getWorldPointerPos() {
    if (!stage) return { x: 0, y: 0 };
    const pos = stage.getPointerPosition();
    if (!pos) return { x: 0, y: 0 };
    return stage.getAbsoluteTransform().copy().invert().point(pos);
}

function screenToWorld(clientX, clientY) {
    const rect = wrapper.getBoundingClientRect();
    const localPos = { x: clientX - rect.left, y: clientY - rect.top };
    if (!stage) return localPos;
    return stage.getAbsoluteTransform().copy().invert().point(localPos);
}

// ========================================
// STAGE POINTER & TRANSFORM EVENTS
// ========================================

function animateLaser() {
    const now = performance.now();
    laserStrokes = laserStrokes.filter((item) => now - item.t < LASER_TTL_MS);

    uiLayer.find(".wb-laser").forEach((n) => n.destroy());

    laserStrokes.forEach((item) => {
        const age = (now - item.t) / LASER_TTL_MS;
        const alpha = Math.max(0, 1 - age);
        const line = new Konva.Line({
            points: item.points,
            stroke: "#ef4444",
            strokeWidth: 8 * alpha + 2,
            opacity: alpha * 0.85,
            lineCap: "round",
            lineJoin: "round",
            listening: false,
            name: "wb-laser",
        });
        uiLayer.add(line);
    });

    uiLayer.batchDraw();

    if (laserStrokes.length > 0) {
        laserRafId = requestAnimationFrame(animateLaser);
    } else {
        laserRafId = null;
    }
}

function getPointerId(evt) {
    return evt && evt.pointerId !== undefined ? evt.pointerId : "mouse";
}

function getWorldPosFromEvent(evt) {
    if (evt && typeof evt.clientX === "number" && typeof evt.clientY === "number") {
        return screenToWorld(evt.clientX, evt.clientY);
    }
    return getWorldPointerPos();
}

function bindStageEvents() {
    stage.on("mousedown touchstart", (e) => {
        if (state.tool === "select") {
            if (e.target === stage) {
                transformer.nodes([]);
                uiLayer.batchDraw();
                return;
            }
            if (e.target.getParent() === transformer) return;
            if (e.target.name() === "wb-item") {
                transformer.nodes([e.target]);
                uiLayer.batchDraw();
            }
            return;
        }

        if (state.tool === "text") {
            if (e.target && e.target.name() === "wb-item" && e.target.getAttr("wbType") === "text") {
                openTextModalForEdit(e.target);
                return;
            }
            const pt = getWorldPointerPos();
            openTextModal(pt.x, pt.y);
        }
    });

    const pointerTarget = stage.content || document.getElementById("konva-container") || wrapper;
    pointerTarget.addEventListener("pointerdown", (evt) => {
        const pointerId = getPointerId(evt);
        const isMiddleOrAlt = evt && (evt.button === 1 || (evt.buttons === 1 && evt.altKey));

        if (state.tool === "hand" || isSpacePressed || isMiddleOrAlt) {
            if (state.isPanning) return;
            state.isPanning = true;
            panPointerId = pointerId;
            state.panStartX = evt.clientX - state.panX;
            state.panStartY = evt.clientY - state.panY;
            wrapper.style.cursor = "grabbing";
            return;
        }

        if (state.tool === "select" || state.tool === "text") {
            return;
        }

        if (state.tool === "laser") {
            const pt = getWorldPosFromEvent(evt);
            const laserLine = { points: [pt.x, pt.y], t: performance.now() };
            activeLaserLines.set(pointerId, laserLine);
            laserStrokes.push(laserLine);
            if (!laserRafId) laserRafId = requestAnimationFrame(animateLaser);
            return;
        }

        if (state.tool === "image") {
            if (evt && evt.isPrimary === false) return;
            const pt = getWorldPosFromEvent(evt);
            state.imageClickX = pt.x;
            state.imageClickY = pt.y;
            document.getElementById("image-upload").click();
            return;
        }

        const pt = getWorldPosFromEvent(evt);
        state.isDrawing = true;
        let shapeNode = null;

        if (state.tool === "pen" || state.tool === "highlighter" || state.tool === "eraser") {
            const isEraser = state.tool === "eraser";
            const isHighlighter = state.tool === "highlighter";

            shapeNode = new Konva.Line({
                points: [pt.x, pt.y, pt.x + 0.01, pt.y],
                stroke: isEraser ? "#000000" : state.color,
                strokeWidth: isEraser ? state.size * 5 : isHighlighter ? state.size * 3 : state.size,
                opacity: isHighlighter ? 0.35 : 1,
                lineCap: "round",
                lineJoin: "round",
                tension: isEraser ? 0 : 0.2,
                globalCompositeOperation: isEraser ? "destination-out" : "source-over",
                draggable: false,
                listening: false,
                name: isEraser ? "wb-eraser" : "wb-item",
                hitStrokeWidth: 16,
            });
            shapeNode.setAttr("wbType", state.tool);
            shapeNode.setAttr("wbSize", state.size);
            shapeNode.setAttr("wbColor", state.color);
            drawLayer.add(shapeNode);
            drawLayer.batchDraw();
        } else if (state.tool === "line" || state.tool === "arrow") {
            shapeNode =
                state.tool === "arrow"
                    ? new Konva.Arrow({
                          points: [pt.x, pt.y, pt.x, pt.y],
                          stroke: state.color,
                          fill: state.color,
                          strokeWidth: state.size,
                          pointerLength: Math.max(12, state.size * 3.2),
                          pointerWidth: Math.max(10, state.size * 2.6),
                          lineCap: "round",
                          lineJoin: "round",
                          listening: false,
                          name: "wb-item",
                          hitStrokeWidth: 16,
                      })
                    : new Konva.Line({
                          points: [pt.x, pt.y, pt.x, pt.y],
                          stroke: state.color,
                          strokeWidth: state.size,
                          lineCap: "round",
                          listening: false,
                          name: "wb-item",
                          hitStrokeWidth: 16,
                      });
            shapeNode.setAttr("wbType", state.tool);
            shapeNode.setAttr("wbSize", state.size);
            shapeNode.setAttr("wbColor", state.color);
            drawLayer.add(shapeNode);
        } else if (state.tool === "rect") {
            shapeNode = new Konva.Rect({
                x: pt.x,
                y: pt.y,
                width: 0,
                height: 0,
                stroke: state.color,
                strokeWidth: state.size,
                strokeScaleEnabled: false,
                listening: false,
                name: "wb-item",
                hitStrokeWidth: 16,
            });
            shapeNode.setAttr("wbType", "rect");
            shapeNode.setAttr("wbSize", state.size);
            shapeNode.setAttr("wbColor", state.color);
            drawLayer.add(shapeNode);
        } else if (state.tool === "circle") {
            shapeNode = new Konva.Ellipse({
                x: pt.x,
                y: pt.y,
                radiusX: 0,
                radiusY: 0,
                stroke: state.color,
                strokeWidth: state.size,
                strokeScaleEnabled: false,
                listening: false,
                name: "wb-item",
                hitStrokeWidth: 16,
            });
            shapeNode.setAttr("wbType", "circle");
            shapeNode.setAttr("wbSize", state.size);
            shapeNode.setAttr("wbColor", state.color);
            drawLayer.add(shapeNode);
        }

        if (shapeNode) {
            activeStrokes.set(pointerId, {
                tool: state.tool,
                node: shapeNode,
                startX: pt.x,
                startY: pt.y,
            });
        } else if (activeStrokes.size === 0) {
            state.isDrawing = false;
        }
    });

    window.addEventListener("pointermove", (evt) => {
        const pointerId = getPointerId(evt);
        const isTrackingPointer =
            (state.isPanning && pointerId === panPointerId) ||
            activeLaserLines.has(pointerId) ||
            activeStrokes.has(pointerId);
        if (!isTrackingPointer) return;
        if (evt && evt.cancelable) evt.preventDefault();

        if (state.isPanning && pointerId === panPointerId) {
            state.panX = evt.clientX - state.panStartX;
            state.panY = evt.clientY - state.panStartY;
            updateView();
            return;
        }

        const laserLine = activeLaserLines.get(pointerId);
        if (state.tool === "laser" && laserLine) {
            const pt = getWorldPosFromEvent(evt);
            laserLine.points.push(pt.x, pt.y);
            laserLine.t = performance.now();
            if (!laserRafId) laserRafId = requestAnimationFrame(animateLaser);
            return;
        }

        const stroke = activeStrokes.get(pointerId);
        if (!stroke) return;
        const pt = getWorldPosFromEvent(evt);

        if (stroke.tool === "pen" || stroke.tool === "highlighter" || stroke.tool === "eraser") {
            const pts = stroke.node.points();
            stroke.node.points(pts.concat([pt.x, pt.y]));
            drawLayer.batchDraw();
        } else if (stroke.tool === "line" || stroke.tool === "arrow") {
            stroke.node.points([stroke.startX, stroke.startY, pt.x, pt.y]);
            drawLayer.batchDraw();
        } else if (stroke.tool === "rect") {
            stroke.node.x(Math.min(stroke.startX, pt.x));
            stroke.node.y(Math.min(stroke.startY, pt.y));
            stroke.node.width(Math.abs(pt.x - stroke.startX));
            stroke.node.height(Math.abs(pt.y - stroke.startY));
            drawLayer.batchDraw();
        } else if (stroke.tool === "circle") {
            stroke.node.x((stroke.startX + pt.x) / 2);
            stroke.node.y((stroke.startY + pt.y) / 2);
            stroke.node.radiusX(Math.abs(pt.x - stroke.startX) / 2);
            stroke.node.radiusY(Math.abs(pt.y - stroke.startY) / 2);
            drawLayer.batchDraw();
        }
    });

    const handlePointerEnd = (evt) => {
        const pointerId = getPointerId(evt);

        if (state.isPanning && pointerId === panPointerId) {
            state.isPanning = false;
            panPointerId = null;
            wrapper.style.cursor = isSpacePressed && state.tool !== "text" ? "grab" : undefined;
            if (!isSpacePressed || state.tool === "text") updateCursorForTool();
            return;
        }

        if (activeLaserLines.has(pointerId)) {
            activeLaserLines.delete(pointerId);
            return;
        }

        const stroke = activeStrokes.get(pointerId);
        if (!stroke) return;
        activeStrokes.delete(pointerId);

        const shapeNode = stroke.node;
        const wbType = shapeNode.getAttr("wbType");
        let keep = true;
        if (wbType === "rect" && shapeNode.width() < 1 && shapeNode.height() < 1) keep = false;
        if (wbType === "circle" && shapeNode.radiusX() < 1 && shapeNode.radiusY() < 1) keep = false;
        if (wbType === "line" || wbType === "arrow") {
            const pts = shapeNode.points();
            if (Math.hypot((pts[2] || 0) - (pts[0] || 0), (pts[3] || 0) - (pts[1] || 0)) < 1) keep = false;
        }

        if (!keep) {
            shapeNode.destroy();
            drawLayer.batchDraw();
        } else {
            hasPendingStrokeSave = true;
        }

        if (activeStrokes.size === 0) {
            state.isDrawing = false;
            if (hasPendingStrokeSave) {
                hasPendingStrokeSave = false;
                syncBoardPathsFromLayer();
                saveState();
            }
        }
    };

    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    stage.on("dblclick dbltap", (e) => {
        if (e.target && e.target.name() === "wb-item" && e.target.getAttr("wbType") === "text") {
            openTextModalForEdit(e.target);
        }
    });

    drawLayer.on("dragend transformend", () => {
        syncBoardPathsFromLayer();
        saveState();
    });
}

// Mouse wheel zoom & pan
wrapper.addEventListener(
    "wheel",
    (e) => {
        e.preventDefault();
        if (e.ctrlKey) {
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            const rect = wrapper.getBoundingClientRect();
            changeZoom(delta, e.clientX - rect.left, e.clientY - rect.top);
        } else {
            state.panX -= e.deltaX;
            state.panY -= e.deltaY;
            updateView();
        }
    },
    { passive: false }
);

// ========================================
// UI CONTROLS & MODALS
// ========================================

function updateUndoRedoButtons() {
    const undoBtn = document.getElementById("btn-undo");
    const redoBtn = document.getElementById("btn-redo");
    if (undoBtn) undoBtn.disabled = undoStack.length === 0 || undoIndex <= 0;
    if (redoBtn) redoBtn.disabled = undoStack.length === 0 || undoIndex >= undoStack.length - 1;
}

function updateThemeButtonState() {
    const btn = document.getElementById("theme-toggle");
    if (btn) {
        btn.setAttribute("aria-pressed", String(document.documentElement.classList.contains("dark")));
    }
}

function applyBgPattern(pattern, silent = false) {
    const next = BG_PATTERNS.includes(pattern) ? pattern : "grid";
    state.bgPattern = next;
    BG_PATTERNS.forEach((p) => bodyBg.classList.remove("bg-" + p));
    bodyBg.classList.add("bg-" + next);

    const meta = BG_PATTERN_META[next];
    const btn = document.getElementById("grid-toggle");
    const labelEl = document.getElementById("bg-pattern-label");
    const iconEl = document.getElementById("bg-pattern-icon");

    if (btn) btn.setAttribute("aria-pressed", String(next !== "blank"));
    if (labelEl) labelEl.textContent = meta.label;
    if (iconEl) iconEl.setAttribute("data-lucide", meta.icon);

    refreshIcons();
    updateView();
    if (!silent) debounceSaveSettings();
}

function cycleBgPattern() {
    const idx = BG_PATTERNS.indexOf(state.bgPattern);
    applyBgPattern(BG_PATTERNS[(idx + 1) % BG_PATTERNS.length]);
}

function toggleGrid() {
    applyBgPattern(state.bgPattern === "grid" ? "blank" : "grid");
}

function syncColorDotSelection(color) {
    const normalized = (color || "").toLowerCase();
    const isDarkLight = normalized === "#1e293b" || normalized === "#ffffff";
    document.querySelectorAll(".color-dot").forEach((d) => {
        const dotColor = (d.dataset.color || "").toLowerCase();
        const isSelected = (d.id === "dot-dark" && isDarkLight) || (dotColor && dotColor === normalized);
        d.classList.toggle("selected", Boolean(isSelected));
        d.setAttribute("aria-pressed", String(Boolean(isSelected)));
    });
}

function updateCursorForTool() {
    if (state.tool === "select") {
        wrapper.style.cursor = "default";
    } else if (state.tool === "hand") {
        wrapper.style.cursor = "grab";
    } else if (state.tool === "text") {
        wrapper.style.cursor = "text";
    } else if (state.tool === "image") {
        wrapper.style.cursor = "copy";
    } else if (state.tool === "laser") {
        wrapper.style.cursor = "pointer";
    } else {
        wrapper.style.cursor = "crosshair";
    }
}

function setTool(toolName, silent = false) {
    const changed = state.tool !== toolName;
    if (changed && !silent) {
        closeTextModal();
    }
    state.tool = toolName;

    document.querySelectorAll(".btn-tool").forEach((b) => {
        if (b.id === "btn-undo" || b.id === "btn-redo") return;
        const isActive = b.id === "tool-" + toolName;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-pressed", String(isActive));
    });

    const isSelect = toolName === "select";
    if (transformer && !isSelect) {
        transformer.nodes([]);
        if (uiLayer) uiLayer.batchDraw();
    }
    if (drawLayer) {
        drawLayer.find(".wb-item").forEach((node) => {
            node.draggable(isSelect);
            node.listening(isSelect);
        });
        drawLayer.batchDraw();
    }

    if (changed && !silent) debounceSaveSettings();
    updateCursorForTool();
}

function setColor(color, el, silent = false) {
    const changed = state.color !== color;
    state.color = color;

    if (el) {
        document.querySelectorAll(".color-dot").forEach((d) => {
            const isSel = d === el;
            d.classList.toggle("selected", isSel);
            d.setAttribute("aria-pressed", String(isSel));
        });
    } else {
        syncColorDotSelection(color);
    }

    if (changed && !silent) debounceSaveSettings();
}

function updateSize(val, silent = false) {
    const newSize = Math.max(2, Math.min(40, parseInt(val, 10) || 4));
    const display = document.getElementById("size-display");
    if (display) display.textContent = newSize + "px";

    if (state.size === newSize) return;
    state.size = newSize;

    if (!silent) debounceSaveSettings();
}

function getDarkLightInk() {
    return document.documentElement.classList.contains("dark") ? "#ffffff" : "#1e293b";
}

function setDarkLightColor(el) {
    setColor(getDarkLightInk(), el);
}

function syncInkOnThemeChange() {
    const darkDot = document.getElementById("dot-dark");
    if (darkDot && darkDot.classList.contains("selected")) {
        state.color = getDarkLightInk();
    }
    updateThemeButtonState();
    refreshIcons();
}

function toggleTheme() {
    document.documentElement.classList.toggle("dark");
    const isDark = document.documentElement.classList.contains("dark");
    localStorage.setItem("theme_whiteboard", isDark ? "dark" : "light");
    syncInkOnThemeChange();
    debounceSaveSettings();
}

function openAnimatedModal(modalId, boxId, focusEl) {
    const m = document.getElementById(modalId);
    const b = document.getElementById(boxId);
    if (!m || !b) return;
    m.classList.remove("hidden");
    setTimeout(() => {
        m.classList.remove("opacity-0");
        b.classList.remove("scale-90");
        b.classList.add("scale-100");
    }, 10);
    if (focusEl) setTimeout(() => focusEl.focus(), 50);
}

function closeAnimatedModal(modalId, boxId) {
    const m = document.getElementById(modalId);
    const b = document.getElementById(boxId);
    if (!m || !b) return;
    m.classList.add("opacity-0");
    b.classList.remove("scale-100");
    b.classList.add("scale-90");
    setTimeout(() => m.classList.add("hidden"), 200);
}

function openTextModal(x, y) {
    editingTextNode = null;
    state.textX = x;
    state.textY = y;
    const preview = document.getElementById("text-modal-color-preview");
    const sizeDisplay = document.getElementById("text-modal-size-display");

    textModalInput.value = "";
    if (preview) preview.style.backgroundColor = state.color;
    if (sizeDisplay) sizeDisplay.innerText = state.size + "px";

    openAnimatedModal("text-modal", "text-modal-box", textModalInput);
}

function openTextModalForEdit(textNode) {
    editingTextNode = textNode;
    const preview = document.getElementById("text-modal-color-preview");
    const sizeDisplay = document.getElementById("text-modal-size-display");

    textModalInput.value = textNode.text() || "";
    if (preview) preview.style.backgroundColor = textNode.fill() || state.color;
    if (sizeDisplay) sizeDisplay.innerText = (textNode.getAttr("wbSize") || state.size) + "px";

    openAnimatedModal("text-modal", "text-modal-box", textModalInput);
}

function closeTextModal() {
    editingTextNode = null;
    closeAnimatedModal("text-modal", "text-modal-box");
    textModalInput.value = "";
}

function commitTextFromModal() {
    const text = textModalInput.value;
    if (text.trim() !== "") {
        if (editingTextNode) {
            editingTextNode.text(text);
            drawLayer.batchDraw();
            syncBoardPathsFromLayer();
            saveState();
        } else {
            const node = translateLegacyPathToKonvaNode({
                type: "text",
                color: state.color,
                size: state.size,
                x: state.textX,
                y: state.textY,
                text,
            });
            if (node && drawLayer) {
                drawLayer.add(node);
                drawLayer.batchDraw();
                syncBoardPathsFromLayer();
                saveState();
            }
        }
    }
    closeTextModal();
}

textModalInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        commitTextFromModal();
    }
});

function showClearModal() {
    openAnimatedModal("clear-modal", "modal-box");
}

function closeClearModal() {
    closeAnimatedModal("clear-modal", "modal-box");
}

function openShortcutsModal() {
    openAnimatedModal("shortcuts-modal", "shortcuts-modal-box");
}

function closeShortcutsModal() {
    closeAnimatedModal("shortcuts-modal", "shortcuts-modal-box");
}

// --- Image Support ---
function handleImageUpload(input) {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) return;
    loadAndDrawImageFile(file, state.imageClickX || 0, state.imageClickY || 0);
}

function loadAndDrawImageFile(file, x, y) {
    const reader = new FileReader();
    reader.onload = (ev) => {
        const src = ev.target.result;
        const img = new Image();
        img.onload = () => {
            const maxSize = 600;
            let w = img.naturalWidth;
            let h = img.naturalHeight;
            if (w > maxSize || h > maxSize) {
                const ratio = Math.min(maxSize / w, maxSize / h);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
            }
            imageCache.set(src, img);
            const node = translateLegacyPathToKonvaNode({
                type: "image",
                src,
                x,
                y,
                width: w,
                height: h,
            });
            if (node && drawLayer) {
                drawLayer.add(node);
                drawLayer.batchDraw();
                syncBoardPathsFromLayer();
                saveState();
            }
        };
        img.src = src;
    };
    reader.readAsDataURL(file);
}

wrapper.addEventListener("dragover", (e) => {
    e.preventDefault();
    wrapper.classList.add("drag-over");
});
wrapper.addEventListener("dragleave", () => {
    wrapper.classList.remove("drag-over");
});
wrapper.addEventListener("drop", (e) => {
    e.preventDefault();
    wrapper.classList.remove("drag-over");
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
        const worldPos = screenToWorld(e.clientX, e.clientY);
        loadAndDrawImageFile(file, worldPos.x, worldPos.y);
    }
});

// ========================================
// HISTORY (UNDO / REDO) & PERSISTENCE
// ========================================

function captureUndoSnapshot() {
    return {
        paths: clonePaths(boardPaths),
        hasLegacyBitmap: Boolean(drawLayer && drawLayer.findOne(".wb-legacy-bitmap")),
    };
}

const IS_SV_PLAYER = new URLSearchParams(location.search).has("player") || new URLSearchParams(location.search).has("sv");
const wbBc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("whiteboard-sync") : null;

function broadcastWhiteboard() {
    if (!wbBc || IS_SV_PLAYER) return;
    try {
        wbBc.postMessage({
            type: "state-update",
            paths: clonePaths(boardPaths),
            hasLegacyBitmap: Boolean(drawLayer && drawLayer.findOne(".wb-legacy-bitmap")),
            panX: state.panX,
            panY: state.panY,
            scale: state.scale,
        });
    } catch (_) {}
}

function saveState() {
    hasUserModifiedCanvas = true;
    if (undoIndex < undoStack.length - 1) {
        undoStack = undoStack.slice(0, undoIndex + 1);
    }
    undoStack.push(captureUndoSnapshot());
    undoIndex = undoStack.length - 1;
    if (undoStack.length > 25) {
        undoStack.shift();
        undoIndex--;
    }
    updateUndoRedoButtons();
    persistBoardDebounced();
    broadcastWhiteboard();
}

function restoreSnapshot(snap) {
    if (!snap) return;
    boardPaths = clonePaths(snap.paths);
    renderBoardPathsToKonva(boardPaths, snap.hasLegacyBitmap);
    hasUserModifiedCanvas = true;
    persistBoardDebounced();
    broadcastWhiteboard();
}

function undo() {
    if (undoStack.length === 0 || undoIndex <= 0) return;
    undoIndex--;
    updateUndoRedoButtons();
    restoreSnapshot(undoStack[undoIndex]);
}

function redo() {
    if (undoStack.length === 0 || undoIndex >= undoStack.length - 1) return;
    undoIndex++;
    updateUndoRedoButtons();
    restoreSnapshot(undoStack[undoIndex]);
}

function persistBoardDebounced() {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
        try {
            syncBoardPathsFromLayer();
            await saveToIndexedDB(clonePaths(boardPaths), "latest_paths");

            if (drawLayer) {
                const layerCanvas = drawLayer.toCanvas({ pixelRatio: 1 });
                const blob = await new Promise((resolve) => {
                    if (layerCanvas && typeof layerCanvas.toBlob === "function") {
                        layerCanvas.toBlob(resolve, "image/png", 0.92);
                    } else {
                        resolve(null);
                    }
                });
                if (blob) {
                    try {
                        await saveToIndexedDB(blob, "latest");
                    } catch (idbErr) {
                        console.warn("IndexedDB blob save skipped:", idbErr);
                    }
                }
            }

            await saveToCloud();
            showCloudStatus();
        } catch (e) {
            console.error("Save failed:", e);
        }
    }, 1000);
}

function compactWhiteboardPathForCloud(path) {
    if (!path || typeof path !== "object") return path;
    const compact = { ...path };
    if (Array.isArray(path.points)) {
        compact.points = path.points.map((pt) =>
            pt && typeof pt === "object"
                ? { ...pt, x: roundCoord1(pt.x), y: roundCoord1(pt.y) }
                : pt
        );
    }
    ["startX", "startY", "endX", "endY", "x", "y", "w", "h", "width", "height", "rotation"].forEach((k) => {
        if (typeof compact[k] === "number") compact[k] = roundCoord1(compact[k]);
    });
    return compact;
}

async function saveToCloud() {
    try {
        if (boardPaths.length === 0 && !hasUserModifiedCanvas && !hasLoadedIDBBitmap && !hasLoadedIDBPaths) {
            return;
        }
        const cloudPaths = boardPaths
            .filter((p) => p.type !== "image")
            .map(compactWhiteboardPathForCloud);
        await saveProgress("whiteboard_canvas_data", {
            boardPaths: cloudPaths,
            width: INITIAL_CANVAS_SIZE,
            height: INITIAL_CANVAS_SIZE,
            updatedAt: Date.now(),
        });
    } catch (e) {
        console.error("Cloud save failed", e);
    }
}

function mountLegacyBitmapToKonva(src, width, height) {
    if (!drawLayer || !src) return Promise.resolve();
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const existing = drawLayer.findOne(".wb-legacy-bitmap");
            if (existing) existing.destroy();
            legacyBitmapSrc = src;
            const node = new Konva.Image({
                image: img,
                x: 0,
                y: 0,
                width: width || img.naturalWidth,
                height: height || img.naturalHeight,
                listening: false,
                name: "wb-legacy-bitmap",
            });
            drawLayer.add(node);
            node.moveToBottom();
            drawLayer.batchDraw();
            resolve();
        };
        img.onerror = resolve;
        img.src = src;
    });
}

async function loadFromCloud() {
    try {
        const data = await loadProgress("whiteboard_canvas_data");
        if (!data) return;

        if (Array.isArray(data.boardPaths)) {
            const localImages = boardPaths.filter((p) => p.type === "image");
            boardPaths = data.boardPaths.filter((p) => p.type !== "image").concat(localImages);
            if (boardPaths.length > 0 || !hasLoadedIDBBitmap) {
                renderBoardPathsToKonva(boardPaths, false);
            }
        } else if (data.svgUrl && !hasLoadedIDBBitmap && !hasLoadedIDBPaths) {
            await mountLegacyBitmapToKonva(data.svgUrl, data.width, data.height);
        } else if (data.image && !hasLoadedIDBBitmap && !hasLoadedIDBPaths) {
            await mountLegacyBitmapToKonva(data.image, data.width, data.height);
        }
    } catch (e) {
        console.error("Cloud load failed", e);
    }
}

async function loadStorage() {
    try {
        const savedPaths = await loadFromIndexedDB("latest_paths");
        if (Array.isArray(savedPaths) && savedPaths.length > 0) {
            boardPaths = savedPaths;
            renderBoardPathsToKonva(boardPaths, false);
            hasLoadedIDBPaths = true;
        } else {
            const blob = await loadFromIndexedDB("latest");
            if (blob) {
                const objUrl = URL.createObjectURL(blob);
                await mountLegacyBitmapToKonva(objUrl);
                URL.revokeObjectURL(objUrl);
                hasLoadedIDBBitmap = true;
            }
        }

        await loadFromCloud();
    } catch (e) {
        console.error("Load failed:", e);
    } finally {
        if (undoStack.length === 0) {
            undoStack = [captureUndoSnapshot()];
            undoIndex = 0;
        }
        updateUndoRedoButtons();
    }
}

// --- Cloud Settings Sync ---
function debounceSaveSettings() {
    clearTimeout(settingsSaveTimeout);
    settingsSaveTimeout = setTimeout(() => {
        saveBoardSettings().catch((e) => console.error("Settings save failed:", e));
    }, 600);
}

async function saveBoardSettings() {
    const settings = {
        tool: state.tool,
        color: state.color,
        size: state.size,
        scale: state.scale,
        panX: state.panX,
        panY: state.panY,
        darkMode: document.documentElement.classList.contains("dark"),
        grid: state.bgPattern === "grid",
        bgPattern: state.bgPattern,
    };
    try {
        await saveProgress(SETTINGS_KEY, settings);
        showCloudStatus();
    } catch (e) {
        console.error("Failed to save settings:", e);
    }
}

async function loadBoardSettings() {
    try {
        const settings = await loadProgress(SETTINGS_KEY);
        if (settings) {
            const hasLocalTheme = Boolean(localStorage.getItem("theme_whiteboard"));
            if (!hasLocalTheme && "darkMode" in settings) {
                document.documentElement.classList.toggle("dark", settings.darkMode);
            }
            if (settings.bgPattern && BG_PATTERNS.includes(settings.bgPattern)) {
                applyBgPattern(settings.bgPattern, true);
            } else if ("grid" in settings) {
                applyBgPattern(settings.grid ? "grid" : "blank", true);
            }
            if (settings.tool) setTool(settings.tool, true);
            if (settings.color) {
                const normalized = settings.color.toLowerCase();
                const effectiveColor =
                    normalized === "#1e293b" || normalized === "#ffffff"
                        ? getDarkLightInk()
                        : settings.color;
                setColor(effectiveColor, null, true);
            }
            if (settings.size !== undefined) {
                updateSize(settings.size, true);
                const slider = document.getElementById("size-slider");
                if (slider) slider.value = state.size;
            }
            if (Number.isFinite(Number(settings.scale))) {
                state.scale = Math.min(Math.max(Number(settings.scale), 0.2), 3.0);
            }
            if (Number.isFinite(Number(settings.panX))) state.panX = Number(settings.panX);
            if (Number.isFinite(Number(settings.panY))) state.panY = Number(settings.panY);
        }
        updateThemeButtonState();
        syncColorDotSelection(state.color);
        updateView();
        refreshIcons();
    } catch (e) {
        console.error("Failed to load settings:", e);
    }
}

function showCloudStatus() {
    const el = document.getElementById("cloud-status");
    const txt = document.getElementById("cloud-status-text");
    if (el) {
        el.classList.remove("hidden");
        el.classList.add("flex");
    }
    if (txt) txt.innerText = "Saved";
    setTimeout(() => {
        if (el) {
            el.classList.add("hidden");
            el.classList.remove("flex");
        }
    }, 2000);
}

function hideAuthOverlay() {
    const el = document.getElementById("auth-overlay");
    if (el) {
        el.classList.add("opacity-0");
        setTimeout(() => el.remove(), 300);
    }
}

function confirmClear() {
    boardPaths = [];
    if (transformer) transformer.nodes([]);
    if (drawLayer) {
        drawLayer.destroyChildren();
        drawLayer.batchDraw();
    }
    if (uiLayer) uiLayer.batchDraw();

    saveState();
    closeClearModal();
    notify("Board cleared", "info");
}

function changeZoom(delta, mouseX, mouseY) {
    const newScale = Math.min(Math.max(state.scale + delta, 0.2), 3.0);
    if (newScale === state.scale) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    const screenX = mouseX !== undefined ? mouseX : wrapperRect.width / 2;
    const screenY = mouseY !== undefined ? mouseY : wrapperRect.height / 2;

    const canvasX = (screenX - state.panX) / state.scale;
    const canvasY = (screenY - state.panY) / state.scale;

    state.scale = newScale;
    state.panX = screenX - canvasX * state.scale;
    state.panY = screenY - canvasY * state.scale;

    updateView();
}

function downloadBoard() {
    if (!stage) return;
    const prevNodes = transformer ? transformer.nodes() : [];
    if (transformer) transformer.nodes([]);
    if (uiLayer) uiLayer.visible(false);

    const stageCanvas = stage.toCanvas({ pixelRatio: 2 });
    if (uiLayer) uiLayer.visible(true);
    if (transformer && prevNodes.length) transformer.nodes(prevNodes);

    const out = document.createElement("canvas");
    out.width = stageCanvas.width;
    out.height = stageCanvas.height;
    const octx = out.getContext("2d");

    const bgColor =
        getComputedStyle(document.body).backgroundColor ||
        (document.documentElement.classList.contains("dark") ? "#0f172a" : "#ffffff");
    octx.fillStyle = bgColor;
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(stageCanvas, 0, 0);

    const link = document.createElement("a");
    link.download = `whiteboard-${Date.now()}.png`;
    link.href = out.toDataURL();
    link.click();
    notify("Exported as PNG", "success");
}

function generateSVG() {
    const isDark = document.documentElement.classList.contains("dark");
    let svg = `<svg width="${INITIAL_CANVAS_SIZE}" height="${INITIAL_CANVAS_SIZE}" viewBox="0 0 ${INITIAL_CANVAS_SIZE} ${INITIAL_CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<rect width="100%" height="100%" fill="${isDark ? "#020617" : "#f8fafc"}" />`;

    boardPaths.forEach((path) => {
        if (path.type === "pen" || path.type === "eraser" || path.type === "highlighter") {
            const isEraser = path.type === "eraser";
            const isHighlighter = path.type === "highlighter";
            const strokeColor = isEraser ? (isDark ? "#020617" : "#f8fafc") : path.color;
            const strokeWidth = isEraser ? path.size * 5 : isHighlighter ? path.size * 3 : path.size;
            const opacityAttr = isHighlighter ? ` stroke-opacity="0.35" fill-opacity="0.35"` : "";

            if (!path.points || path.points.length === 0) return;
            if (path.points.length === 1) {
                svg += `<circle cx="${path.points[0].x}" cy="${path.points[0].y}" r="${strokeWidth / 2}" fill="${strokeColor}"${opacityAttr} />`;
                return;
            }
            let d = `M ${path.points[0].x} ${path.points[0].y}`;
            for (let i = 1; i < path.points.length; i++) {
                d += ` L ${path.points[i].x} ${path.points[i].y}`;
            }
            svg += `<path d="${d}" stroke="${strokeColor}" stroke-width="${strokeWidth}" fill="none" stroke-linecap="round" stroke-linejoin="round"${opacityAttr} />`;
        } else if (["line", "arrow", "rect", "circle"].includes(path.type)) {
            const { startX, startY, endX, endY } = path;
            const w = endX - startX;
            const h = endY - startY;
            if (path.type === "rect") {
                svg += `<rect x="${startX}" y="${startY}" width="${w}" height="${h}" stroke="${path.color}" stroke-width="${path.size}" fill="none" />`;
            } else if (path.type === "circle") {
                svg += `<ellipse cx="${startX + w / 2}" cy="${startY + h / 2}" rx="${Math.abs(w) / 2}" ry="${Math.abs(h) / 2}" stroke="${path.color}" stroke-width="${path.size}" fill="none" />`;
            } else if (path.type === "line") {
                svg += `<line x1="${startX}" y1="${startY}" x2="${endX}" y2="${endY}" stroke="${path.color}" stroke-width="${path.size}" stroke-linecap="round" />`;
            } else if (path.type === "arrow") {
                const headLen = Math.max(12, path.size * 3.2);
                const angle = Math.atan2(endY - startY, endX - startX);
                const ax1 = endX - headLen * Math.cos(angle - Math.PI / 6);
                const ay1 = endY - headLen * Math.sin(angle - Math.PI / 6);
                const ax2 = endX - headLen * Math.cos(angle + Math.PI / 6);
                const ay2 = endY - headLen * Math.sin(angle + Math.PI / 6);
                svg += `<path d="M ${startX} ${startY} L ${endX} ${endY} M ${ax1} ${ay1} L ${endX} ${endY} L ${ax2} ${ay2}" stroke="${path.color}" stroke-width="${path.size}" fill="none" stroke-linecap="round" stroke-linejoin="round" />`;
            }
        } else if (path.type === "text") {
            const fontSize = path.size * 3 + 14;
            const lines = path.text.split("\n");
            lines.forEach((line, i) => {
                const yPos = path.y + fontSize * 0.9 + i * fontSize * 1.2;
                const safeText = line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
                svg += `<text x="${path.x + 2}" y="${yPos}" fill="${path.color}" font-family="Fredoka, sans-serif" font-weight="bold" font-size="${fontSize}">${safeText}</text>`;
            });
        }
    });

    svg += "</svg>";
    return svg;
}

async function saveBoardCloud() {
    hasUserModifiedCanvas = true;
    syncBoardPathsFromLayer();
    await saveToCloud();
    showCloudStatus();
    notify("Saved to cloud", "success");
}

function isModalOpenOrInputFocused() {
    const active = document.activeElement;
    if (active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName)) return true;
    for (const id of ["clear-modal", "text-modal", "shortcuts-modal"]) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains("hidden") && !el.classList.contains("opacity-0")) return true;
    }
    return false;
}

// --- Keyboard Shortcuts ---
const TOOL_SHORTCUTS = {
    s: "select",
    p: "pen",
    h: "highlighter",
    l: "line",
    a: "arrow",
    r: "rect",
    c: "circle",
    t: "text",
    i: "image",
    e: "eraser",
    z: "laser",
    v: "hand",
};

window.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !isModalOpenOrInputFocused() && state.tool !== "text") {
        e.preventDefault();
        isSpacePressed = true;
        if (!state.isPanning) wrapper.style.cursor = "grab";
        return;
    }

    if (e.key === "Escape") {
        const clearModal = document.getElementById("clear-modal");
        const textModal = document.getElementById("text-modal");
        const shortcutsModal = document.getElementById("shortcuts-modal");
        if (clearModal && !clearModal.classList.contains("hidden")) { closeClearModal(); return; }
        if (textModal && !textModal.classList.contains("hidden")) { closeTextModal(); return; }
        if (shortcutsModal && !shortcutsModal.classList.contains("hidden")) { closeShortcutsModal(); return; }
        if (transformer && transformer.nodes().length > 0) {
            transformer.nodes([]);
            uiLayer.batchDraw();
            return;
        }
    }

    if (isModalOpenOrInputFocused()) return;

    if ((e.key === "Delete" || e.key === "Backspace") && transformer && transformer.nodes().length > 0) {
        e.preventDefault();
        transformer.nodes().forEach((n) => n.destroy());
        transformer.nodes([]);
        drawLayer.batchDraw();
        uiLayer.batchDraw();
        syncBoardPathsFromLayer();
        saveState();
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key.toLowerCase();
    if (TOOL_SHORTCUTS[key]) {
        e.preventDefault();
        setTool(TOOL_SHORTCUTS[key]);
        return;
    }

    if (key === "0") {
        e.preventDefault();
        resetView();
    } else if (key === "=" || key === "+") {
        e.preventDefault();
        changeZoom(0.1);
    } else if (key === "-") {
        e.preventDefault();
        changeZoom(-0.1);
    } else if (e.key === "?") {
        e.preventDefault();
        const sm = document.getElementById("shortcuts-modal");
        if (sm && sm.classList.contains("hidden")) openShortcutsModal();
        else closeShortcutsModal();
    }
});

window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
        isSpacePressed = false;
        if (!state.isPanning) updateCursorForTool();
    }
});

window.addEventListener("blur", () => {
    isSpacePressed = false;
    state.isPanning = false;
    panPointerId = null;
    state.isDrawing = false;
    hasPendingStrokeSave = false;
    activeStrokes.clear();
    activeLaserLines.clear();
    updateCursorForTool();
});

// Expose translation helpers for debugging / external inspection
window.WhiteboardTranslator = {
    toKonvaNode: translateLegacyPathToKonvaNode,
    toLegacyPath: translateKonvaNodeToLegacyPath,
};

refreshIcons();

window.onload = async () => {
    refreshIcons();

    if (window.KlassKitBootstrap && typeof window.KlassKitBootstrap.syncTheme === "function") {
        window.KlassKitBootstrap.syncTheme("theme_whiteboard", () => {
            syncInkOnThemeChange();
        });
    }

    document.querySelectorAll(".color-dot").forEach((dot) => {
        dot.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                dot.click();
            }
        });
    });

    try {
        await requireAuth();
        await initDB();
        initView();
        await loadStorage();
        await loadBoardSettings();
    } catch (e) {
        console.error("Initialization failed:", e);
    }

    updateSize(state.size, true);
    updateThemeButtonState();
    syncColorDotSelection(state.color);
    updateUndoRedoButtons();
    hideAuthOverlay();
    refreshIcons();
    if (wbBc) {
        if (IS_SV_PLAYER) {
            wbBc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== "state-update" || !Array.isArray(d.paths)) return;
                boardPaths = clonePaths(d.paths);
                renderBoardPathsToKonva(boardPaths, Boolean(d.hasLegacyBitmap));
                if (typeof d.scale === "number" && Number.isFinite(d.scale) && typeof stage !== "undefined" && stage) {
                    state.scale = d.scale;
                    state.panX = Number(d.panX) || 0;
                    state.panY = Number(d.panY) || 0;
                    stage.position({ x: state.panX, y: state.panY });
                    stage.scale({ x: state.scale, y: state.scale });
                    stage.batchDraw();
                }
            };
            wbBc.postMessage({ type: "player-ready" });
        } else {
            wbBc.onmessage = (evt) => {
                if (evt.data?.type === "player-ready") broadcastWhiteboard();
            };
            document.querySelector("[data-kk-sv-broadcast]")?.addEventListener("click", () => {
                setTimeout(broadcastWhiteboard, 250);
            });
        }
    }
};
