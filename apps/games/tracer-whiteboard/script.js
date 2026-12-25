// ============================================
// TRACER WHITEBOARD — Konva.js + KlassKitSets
// ============================================

(() => {
    "use strict";

    // --- Storage & DB Constants (preserved for backwards compatibility) ---
    const THEME_KEY = "theme_tracer";
    const TRACER_SETTINGS_KEY = "tracer_settings";
    const TRACER_STORAGE_KEY = "tracer_whiteboard_state";
    const TRACER_LIBRARY_KEY = "klasskit_tracer_sets_v1";
    const SIDEBAR_COLLAPSED_KEY = "tracer_sidebar_collapsed";

    const TRACER_DB_NAME = "KlassKitTracerDB";
    const TRACER_SETS_STORE = "tracer_sets";
    const TRACER_SNAPSHOTS_STORE = "tracer_snapshots";
    const TRACER_DB_VERSION = 2;

    const DEFAULT_WORDS = ["HELLO", "CAT", "DOG", "STAR"];
    const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const NUMBERS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    const SHAPES = [
        { value: "circle", label: "Circle ◯" },
        { value: "square", label: "Square ▢" },
        { value: "triangle", label: "Triangle △" },
        { value: "star", label: "Star ⭐" },
        { value: "heart", label: "Heart ♥" },
        { value: "diamond", label: "Diamond ◇" },
        { value: "oval", label: "Oval ⬭" },
        { value: "zigzag", label: "Zigzag ∿" },
    ];
    const MAX_STORED_STROKES = 400;
    const MAX_POINTS_PER_STROKE = 600;
    const MAX_HISTORY = 40;

    // --- DOM References ---
    const dom = {
        sidebar: document.getElementById("sidebar"),
        sidebarCollapseBtn: document.getElementById("btn-collapse-sidebar"),
        sidebarExpandBtn: document.getElementById("btn-expand-sidebar"),
        boardSurface: document.getElementById("board-surface"),
        konvaMount: document.getElementById("konva-stage"),
        bezel: document.getElementById("whiteboard-bezel"),
        letterSelect: document.getElementById("letter-select"),
        letterCaseGroup: document.getElementById("letter-case-group"),
        numberSelect: document.getElementById("number-select"),
        shapeSelect: document.getElementById("shape-select"),
        wordCsvInput: document.getElementById("word-csv-input"),
        wordQueueInfo: document.getElementById("word-queue-info"),
        bpBoldness: document.getElementById("bp-boldness"),
        bpBoldnessVal: document.getElementById("bp-boldness-val"),
        penWidth: document.getElementById("pen-width"),
        penWidthVal: document.getElementById("pen-width-val"),
        guidesToggle: document.getElementById("guides-toggle"),
        nextBtnText: document.getElementById("next-btn-text"),
        undoBtn: document.getElementById("btn-undo"),
        redoBtn: document.getElementById("btn-redo"),
        fullscreenIcon: document.getElementById("fullscreen-icon"),
        authOverlay: document.getElementById("auth-overlay"),
        badgeText: document.getElementById("guide-badge-text"),
    };

    // --- App State ---
    const appState = {
        currentMode: "letter", // 'letter' | 'word' | 'number' | 'shape'
        letterCase: "upper", // 'upper' | 'lower' | 'both'
        blueprintBoldness: 5,
        primaryGuidesEnabled: true,
        activeWordsList: [...DEFAULT_WORDS],
        activeWordIndex: 0,
        activeTool: "pen", // 'pen' | 'highlighter' | 'eraser'
        activeBrushColor: "#2979FF",
        activeBrushWidth: 12,
        selectedLetter: "A",
        selectedNumber: "1",
        selectedShape: "circle",
        // Normalized strokes in 0..1 coordinates so tracings survive resize & cloud sync
        strokes: [],
    };

    // Undo / redo history stores deep clones of { strokes, legacySnapshot }
    let history = [];
    let historyIndex = -1;
    let legacyBitmapDataUrl = null;
    let legacyBitmapNode = null;

    // Konva objects
    let stage = null;
    let guideLayer = null;
    let drawLayer = null;
    let stageWidth = 800;
    let stageHeight = 600;
    const activeStrokes = new Map(); // pointerId -> { node, strokeData }
    let resizeObserver = null;

    // Persistence & Sets controller
    let tracerDB = null;
    let trSetsLib = null;
    let trInitializing = true;
    let trApplyingWorkspace = false;
    let dirtyTimer = null;

    // --- Utilities ---
    function toast(message, type = "info") {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === "function") {
            window.KlassKitModalToast.toast(message, type);
        }
    }

    function refreshIcons(root) {
        if (typeof lucide === "undefined") return;
        if (root && typeof lucide.createIcons === "function") {
            try {
                lucide.createIcons({ root });
                return;
            } catch (_) { /* fall back */ }
        }
        lucide.createIcons();
    }

    function roundNorm(n) {
        return Math.round(n * 10000) / 10000;
    }

    function cloneStrokes(strokes) {
        if (!Array.isArray(strokes)) return [];
        return strokes.map((s) => ({
            tool: s.tool,
            color: s.color,
            size: s.size,
            points: Array.isArray(s.points) ? s.points.slice() : [],
        }));
    }

    function sanitizeStrokes(raw) {
        if (!Array.isArray(raw)) return [];
        const out = [];
        for (let i = 0; i < raw.length && out.length < MAX_STORED_STROKES; i++) {
            const s = raw[i];
            if (!s || typeof s !== "object" || !Array.isArray(s.points) || s.points.length < 2) continue;
            const tool = s.tool === "eraser" || s.tool === "highlighter" ? s.tool : "pen";
            const color = typeof s.color === "string" && s.color ? s.color : "#2979FF";
            const size = Number.isFinite(Number(s.size)) ? Math.max(2, Math.min(48, Number(s.size))) : 12;
            const pts = [];
            const rawPts = s.points;
            // Downsample evenly if a single stroke has too many points
            const step = rawPts.length > MAX_POINTS_PER_STROKE
                ? Math.ceil((rawPts.length / 2) / (MAX_POINTS_PER_STROKE / 2))
                : 1;
            for (let j = 0; j + 1 < rawPts.length; j += 2 * step) {
                const x = Number(rawPts[j]);
                const y = Number(rawPts[j + 1]);
                if (Number.isFinite(x) && Number.isFinite(y)) {
                    pts.push(roundNorm(x), roundNorm(y));
                }
            }
            // Ensure final point is preserved
            if (rawPts.length >= 2) {
                const lx = Number(rawPts[rawPts.length - 2]);
                const ly = Number(rawPts[rawPts.length - 1]);
                if (Number.isFinite(lx) && Number.isFinite(ly) && (pts.length < 2 || pts[pts.length - 2] !== roundNorm(lx) || pts[pts.length - 1] !== roundNorm(ly))) {
                    pts.push(roundNorm(lx), roundNorm(ly));
                }
            }
            if (pts.length >= 2) {
                if (pts.length === 2) pts.push(pts[0], pts[1]);
                out.push({ tool, color, size, points: pts });
            }
        }
        return out;
    }

    function denormalizePoints(normPts, w = stageWidth, h = stageHeight) {
        const out = new Array(normPts.length);
        for (let i = 0; i + 1 < normPts.length; i += 2) {
            out[i] = normPts[i] * w;
            out[i + 1] = normPts[i + 1] * h;
        }
        return out;
    }

    function getStrokeStyle(tool, color, size) {
        if (tool === "eraser") {
            return {
                stroke: "#000000",
                strokeWidth: size * 2.4,
                opacity: 1,
                tension: 0,
                globalCompositeOperation: "destination-out",
            };
        }
        if (tool === "highlighter") {
            return {
                stroke: color,
                strokeWidth: size * 1.9,
                opacity: 0.38,
                tension: 0.32,
                globalCompositeOperation: "source-over",
            };
        }
        return {
            stroke: color,
            strokeWidth: size,
            opacity: 1,
            tension: 0.35,
            globalCompositeOperation: "source-over",
        };
    }

    // --- Populate Full Alphabet, Numbers, Shapes Selectors ---
    function populateSelectors() {
        const letterFrag = document.createDocumentFragment();
        ALPHABET.forEach((ch) => {
            const opt = document.createElement("option");
            opt.value = ch;
            opt.textContent = `Letter ${ch} / ${ch.toLowerCase()}`;
            letterFrag.appendChild(opt);
        });
        dom.letterSelect.replaceChildren(letterFrag);

        const numFrag = document.createDocumentFragment();
        NUMBERS.forEach((n) => {
            const opt = document.createElement("option");
            opt.value = n;
            opt.textContent = `Number ${n}`;
            numFrag.appendChild(opt);
        });
        dom.numberSelect.replaceChildren(numFrag);

        const shapeFrag = document.createDocumentFragment();
        SHAPES.forEach((s) => {
            const opt = document.createElement("option");
            opt.value = s.value;
            opt.textContent = s.label;
            shapeFrag.appendChild(opt);
        });
        dom.shapeSelect.replaceChildren(shapeFrag);

        dom.wordCsvInput.value = appState.activeWordsList.join(", ");
    }

    // --- Payload & Sanitization ---
    function buildStatePayload() {
        return {
            currentMode: appState.currentMode,
            letterCase: appState.letterCase,
            blueprintBoldness: appState.blueprintBoldness,
            primaryGuidesEnabled: appState.primaryGuidesEnabled,
            activeWordsList: [...(appState.activeWordsList.length ? appState.activeWordsList : DEFAULT_WORDS)],
            activeWordIndex: appState.activeWordIndex,
            activeBrushColor: appState.activeBrushColor,
            activeBrushWidth: appState.activeBrushWidth,
            activeTool: appState.activeTool,
            selectedLetter: dom.letterSelect.value || appState.selectedLetter,
            selectedNumber: dom.numberSelect.value || appState.selectedNumber,
            selectedShape: dom.shapeSelect.value || appState.selectedShape,
            csvValue: dom.wordCsvInput.value,
            strokes: sanitizeStrokes(appState.strokes),
            darkMode: document.documentElement.classList.contains("dark"),
        };
    }

    function sanitizeTracerSettings(raw) {
        const s = raw && typeof raw === "object" ? raw : {};
        const words = Array.isArray(s.activeWordsList) && s.activeWordsList.length
            ? s.activeWordsList.map((w) => String(w || "").trim().toUpperCase()).filter(Boolean)
            : [...DEFAULT_WORDS];
        return {
            currentMode: ["letter", "word", "number", "shape"].includes(s.currentMode) ? s.currentMode : "letter",
            letterCase: ["upper", "lower", "both"].includes(s.letterCase) ? s.letterCase : "upper",
            blueprintBoldness: Number.isFinite(Number(s.blueprintBoldness)) ? Math.max(2, Math.min(18, Number(s.blueprintBoldness))) : 5,
            primaryGuidesEnabled: s.primaryGuidesEnabled !== undefined ? Boolean(s.primaryGuidesEnabled) : true,
            activeWordsList: words.length ? words : [...DEFAULT_WORDS],
            activeWordIndex: Number.isFinite(Number(s.activeWordIndex)) ? Math.max(0, Number(s.activeWordIndex)) : 0,
            activeBrushColor: typeof s.activeBrushColor === "string" && s.activeBrushColor ? s.activeBrushColor : "#2979FF",
            activeBrushWidth: Number.isFinite(Number(s.activeBrushWidth)) ? Math.max(4, Math.min(36, Number(s.activeBrushWidth))) : 12,
            activeTool: ["pen", "highlighter", "eraser"].includes(s.activeTool) ? s.activeTool : "pen",
            selectedLetter: ALPHABET.includes(String(s.selectedLetter || "").toUpperCase()) ? String(s.selectedLetter).toUpperCase() : "A",
            selectedNumber: NUMBERS.includes(String(s.selectedNumber ?? "")) ? String(s.selectedNumber) : "1",
            selectedShape: SHAPES.some((sh) => sh.value === s.selectedShape) ? s.selectedShape : "circle",
            csvValue: s.csvValue !== undefined ? String(s.csvValue) : words.join(", "),
            strokes: sanitizeStrokes(s.strokes),
            darkMode: s.darkMode,
        };
    }

    function debounceSaveAppState() {
        if (trInitializing || trApplyingWorkspace || !trSetsLib) return;
        clearTimeout(dirtyTimer);
        dirtyTimer = setTimeout(() => {
            trSetsLib.markDirty();
        }, 120);
    }

    // --- IndexedDB (Snapshots & Legacy Migration) ---
    function initTracerDB() {
        return new Promise((resolve) => {
            if (typeof indexedDB === "undefined") {
                resolve(null);
                return;
            }
            try {
                const req = indexedDB.open(TRACER_DB_NAME, TRACER_DB_VERSION);
                req.onerror = () => resolve(null);
                req.onsuccess = () => {
                    tracerDB = req.result;
                    resolve(tracerDB);
                };
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(TRACER_SETS_STORE)) {
                        const store = db.createObjectStore(TRACER_SETS_STORE, { keyPath: "id", autoIncrement: true });
                        store.createIndex("name", "name", { unique: false });
                        store.createIndex("lastUsed", "lastUsed", { unique: false });
                        store.createIndex("usageCount", "usageCount", { unique: false });
                    }
                    if (!db.objectStoreNames.contains(TRACER_SNAPSHOTS_STORE)) {
                        db.createObjectStore(TRACER_SNAPSHOTS_STORE, { keyPath: "id" });
                    }
                };
            } catch (_) {
                resolve(null);
            }
        });
    }

    function saveTracerSnapshot(id, dataUrl) {
        if (!tracerDB || !id || !dataUrl) return Promise.resolve();
        return new Promise((resolve) => {
            try {
                const tx = tracerDB.transaction(TRACER_SNAPSHOTS_STORE, "readwrite");
                const req = tx.objectStore(TRACER_SNAPSHOTS_STORE).put({ id: String(id), dataUrl, updatedAt: Date.now() });
                req.onsuccess = () => resolve();
                req.onerror = () => resolve();
            } catch (_) {
                resolve();
            }
        });
    }

    function getTracerSnapshot(id) {
        if (!tracerDB || !id) return Promise.resolve(null);
        return new Promise((resolve) => {
            try {
                const tx = tracerDB.transaction(TRACER_SNAPSHOTS_STORE, "readonly");
                const req = tx.objectStore(TRACER_SNAPSHOTS_STORE).get(String(id));
                req.onsuccess = () => resolve(req.result?.dataUrl || null);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
    }

    function deleteTracerSnapshot(id) {
        if (!tracerDB || !id) return Promise.resolve();
        return new Promise((resolve) => {
            try {
                const tx = tracerDB.transaction(TRACER_SNAPSHOTS_STORE, "readwrite");
                const req = tx.objectStore(TRACER_SNAPSHOTS_STORE).delete(String(id));
                req.onsuccess = () => resolve();
                req.onerror = () => resolve();
            } catch (_) {
                resolve();
            }
        });
    }

    function getAllLegacyTracerSets() {
        if (!tracerDB || !tracerDB.objectStoreNames.contains(TRACER_SETS_STORE)) return Promise.resolve([]);
        return new Promise((resolve) => {
            try {
                const tx = tracerDB.transaction(TRACER_SETS_STORE, "readonly");
                const req = tx.objectStore(TRACER_SETS_STORE).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            } catch (_) {
                resolve([]);
            }
        });
    }

    // --- Konva Stage Setup ---
    function initKonvaStage() {
        if (stage || typeof Konva === "undefined") return;
        const rect = dom.boardSurface.getBoundingClientRect();
        stageWidth = Math.max(200, Math.floor(rect.width) || 800);
        stageHeight = Math.max(150, Math.floor(rect.height) || 600);

        stage = new Konva.Stage({
            container: "konva-stage",
            width: stageWidth,
            height: stageHeight,
        });

        guideLayer = new Konva.Layer({ listening: false });
        drawLayer = new Konva.Layer({ listening: false });

        stage.add(guideLayer);
        stage.add(drawLayer);

        bindPointerEvents();

        if (typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(() => {
                fitKonvaStage();
            });
            resizeObserver.observe(dom.boardSurface);
        }
    }

    function fitKonvaStage() {
        if (!stage) return;
        const rect = dom.boardSurface.getBoundingClientRect();
        const w = Math.max(100, Math.floor(rect.width));
        const h = Math.max(100, Math.floor(rect.height));
        if (w === stageWidth && h === stageHeight) return;

        stageWidth = w;
        stageHeight = h;
        stage.width(w);
        stage.height(h);

        renderGuideLayer();
        renderDrawLayer();
    }

    // --- Guide Layer Rendering (Lines + Dashed Letter/Word/Number/Shape) ---
    function renderGuideLayer() {
        if (!guideLayer) return;
        guideLayer.destroyChildren();

        const w = stageWidth;
        const h = stageHeight;
        const cx = w / 2;
        const cy = h / 2;
        const refSize = Math.min(w, h);

        // Compute consistent writing-line geometry
        let scaleOffset = 0.65;
        if (appState.currentMode === "word") {
            const word = appState.activeWordsList[appState.activeWordIndex] || "HELLO";
            scaleOffset = Math.min(0.62, 1.85 / Math.max(word.length, 3));
        } else if (appState.currentMode === "shape") {
            scaleOffset = 0.72;
        }
        const gap = refSize * scaleOffset * 0.36;
        const topY = cy - gap * 0.9;
        const midY = cy - gap * 0.05;
        const baseY = cy + gap * 0.8;
        const descenderY = cy + gap * 1.38;

        // 1. Classroom handwriting lines
        if (appState.primaryGuidesEnabled) {
            const marginX = Math.max(24, w * 0.045);
            const lines = [
                { y: topY, color: "rgba(41, 121, 255, 0.48)", dash: [] },
                { y: midY, color: "rgba(41, 121, 255, 0.42)", dash: [10, 9] },
                { y: baseY, color: "rgba(255, 107, 149, 0.62)", dash: [] },
            ];
            if (appState.currentMode !== "shape") {
                lines.push({ y: descenderY, color: "rgba(15, 23, 42, 0.16)", dash: [8, 8] });
            }
            lines.forEach((ln) => {
                guideLayer.add(new Konva.Line({
                    points: [marginX, ln.y, w - marginX, ln.y],
                    stroke: ln.color,
                    strokeWidth: 2.5,
                    dash: ln.dash,
                    lineCap: "round",
                }));
            });
        }

        // 2. Active dashed template guide
        const dashWidth = appState.blueprintBoldness;
        const strokeColor = "rgba(15, 23, 42, 0.24)";
        const fillColor = "rgba(15, 23, 42, 0.045)";

        if (appState.currentMode === "letter") {
            const raw = dom.letterSelect.value || appState.selectedLetter || "A";
            const text = appState.letterCase === "lower"
                ? raw.toLowerCase()
                : appState.letterCase === "both"
                    ? `${raw}${raw.toLowerCase()}`
                    : raw.toUpperCase();

            const capHeight = baseY - topY;
            const fontSize = appState.letterCase === "both"
                ? capHeight * 1.12
                : capHeight * 1.32;

            addCenteredGuideText(text, fontSize, baseY, dashWidth, strokeColor, fillColor, true);
        } else if (appState.currentMode === "number") {
            const num = dom.numberSelect.value || appState.selectedNumber || "1";
            const capHeight = baseY - topY;
            const fontSize = capHeight * 1.32;
            addCenteredGuideText(num, fontSize, baseY, dashWidth, strokeColor, fillColor, true);
        } else if (appState.currentMode === "word") {
            const word = appState.activeWordsList[appState.activeWordIndex] || "HELLO";
            const maxW = w * 0.86;
            let fontSize = Math.min(refSize * 0.56, refSize * (1.85 / Math.max(word.length, 3)));
            // Keep long words cleanly inside the board
            const estWidth = word.length * fontSize * 0.68;
            if (estWidth > maxW) {
                fontSize = Math.max(36, (maxW / (word.length * 0.68)));
            }
            addCenteredGuideText(word, fontSize, cy + fontSize * 0.04, dashWidth, strokeColor, fillColor, false);
        } else if (appState.currentMode === "shape") {
            const shape = dom.shapeSelect.value || appState.selectedShape || "circle";
            const size = refSize * 0.54;
            const common = {
                stroke: strokeColor,
                strokeWidth: dashWidth,
                fill: fillColor,
                dash: [12, 9],
                lineCap: "round",
                lineJoin: "round",
            };

            if (shape === "circle") {
                guideLayer.add(new Konva.Circle({ x: cx, y: cy, radius: size / 2, ...common }));
            } else if (shape === "oval") {
                guideLayer.add(new Konva.Ellipse({ x: cx, y: cy, radiusX: size * 0.66, radiusY: size * 0.4, ...common }));
            } else if (shape === "square") {
                guideLayer.add(new Konva.Rect({ x: cx - size / 2, y: cy - size / 2, width: size, height: size, cornerRadius: 4, ...common }));
            } else if (shape === "diamond") {
                guideLayer.add(new Konva.Line({
                    points: [cx, cy - size * 0.55, cx + size * 0.5, cy, cx, cy + size * 0.55, cx - size * 0.5, cy],
                    closed: true,
                    ...common,
                }));
            } else if (shape === "triangle") {
                guideLayer.add(new Konva.Line({
                    points: [cx, cy - size / 2, cx + size / 2, cy + size / 2, cx - size / 2, cy + size / 2],
                    closed: true,
                    ...common,
                }));
            } else if (shape === "star") {
                guideLayer.add(new Konva.Star({
                    x: cx,
                    y: cy,
                    numPoints: 5,
                    innerRadius: size * 0.24,
                    outerRadius: size * 0.52,
                    ...common,
                }));
            } else if (shape === "heart") {
                const s = size * 0.88;
                const yOff = cy - s * 0.14;
                guideLayer.add(new Konva.Shape({
                    ...common,
                    sceneFunc(ctx, node) {
                        ctx.beginPath();
                        ctx.moveTo(cx, yOff + s / 4);
                        ctx.quadraticCurveTo(cx, yOff, cx - s / 4, yOff);
                        ctx.quadraticCurveTo(cx - s / 2, yOff, cx - s / 2, yOff + s / 4);
                        ctx.quadraticCurveTo(cx - s / 2, yOff + s / 2, cx, yOff + s * 0.85);
                        ctx.quadraticCurveTo(cx + s / 2, yOff + s / 2, cx + s / 2, yOff + s / 4);
                        ctx.quadraticCurveTo(cx + s / 2, yOff, cx + s / 4, yOff);
                        ctx.quadraticCurveTo(cx, yOff, cx, yOff + s / 4);
                        ctx.closePath();
                        ctx.fillStrokeShape(node);
                    },
                }));
            } else if (shape === "zigzag") {
                const left = cx - size * 0.72;
                const right = cx + size * 0.72;
                const stepX = (right - left) / 6;
                const amp = size * 0.34;
                const pts = [];
                for (let i = 0; i <= 6; i++) {
                    pts.push(left + i * stepX, i % 2 === 0 ? cy + amp : cy - amp);
                }
                guideLayer.add(new Konva.Line({
                    points: pts,
                    stroke: strokeColor,
                    strokeWidth: dashWidth,
                    dash: [12, 9],
                    lineCap: "round",
                    lineJoin: "round",
                }));
            }
        }

        guideLayer.batchDraw();
        updateBadgeLabel();
    }

    function addCenteredGuideText(text, fontSize, yRef, dashWidth, strokeColor, fillColor, useAlphabetic) {
        guideLayer.add(new Konva.Shape({
            sceneFunc(ctx) {
                ctx.save();
                ctx.font = `700 ${fontSize}px 'Nunito', sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = useAlphabetic ? "alphabetic" : "middle";
                ctx.setLineDash([11, 8]);
                ctx.lineWidth = dashWidth;
                ctx.lineJoin = "round";
                ctx.lineCap = "round";
                ctx.strokeStyle = strokeColor;
                ctx.fillStyle = fillColor;
                ctx.fillText(text, stageWidth / 2, yRef);
                ctx.strokeText(text, stageWidth / 2, yRef);
                ctx.restore();
            },
        }));
    }

    function updateBadgeLabel() {
        if (!dom.badgeText) return;
        if (appState.currentMode === "letter") {
            const ch = dom.letterSelect.value || "A";
            dom.badgeText.textContent = appState.letterCase === "lower"
                ? `Letter ${ch.toLowerCase()}`
                : appState.letterCase === "both"
                    ? `Letter ${ch}${ch.toLowerCase()}`
                    : `Letter ${ch}`;
        } else if (appState.currentMode === "number") {
            dom.badgeText.textContent = `Number ${dom.numberSelect.value || "1"}`;
        } else if (appState.currentMode === "word") {
            dom.badgeText.textContent = appState.activeWordsList[appState.activeWordIndex] || "Word";
        } else {
            const sh = dom.shapeSelect.value || "circle";
            dom.badgeText.textContent = `Shape · ${sh.charAt(0).toUpperCase()}${sh.slice(1)}`;
        }
    }

    // --- Draw Layer Rendering (Strokes + Optional Legacy Bitmap) ---
    function renderDrawLayer() {
        if (!drawLayer) return;
        drawLayer.destroyChildren();
        legacyBitmapNode = null;

        if (legacyBitmapDataUrl) {
            const img = new Image();
            img.onload = () => {
                if (!drawLayer || !legacyBitmapDataUrl) return;
                legacyBitmapNode = new Konva.Image({
                    image: img,
                    x: 0,
                    y: 0,
                    width: stageWidth,
                    height: stageHeight,
                    listening: false,
                    name: "tracer-legacy-bitmap",
                });
                drawLayer.add(legacyBitmapNode);
                legacyBitmapNode.moveToBottom();
                drawLayer.batchDraw();
            };
            img.src = legacyBitmapDataUrl;
        }

        for (let i = 0; i < appState.strokes.length; i++) {
            const s = appState.strokes[i];
            if (!s || !Array.isArray(s.points) || s.points.length < 2) continue;
            const style = getStrokeStyle(s.tool, s.color, s.size);
            const pts = denormalizePoints(s.points);
            if (pts.length === 2) {
                pts.push(pts[0] + 0.1, pts[1]);
            }
            drawLayer.add(new Konva.Line({
                points: pts,
                lineCap: "round",
                lineJoin: "round",
                listening: false,
                ...style,
            }));
        }

        drawLayer.batchDraw();
    }

    // --- Pointer Events (Multi-Touch + Stylus + Mouse) ---
    function getLocalPointer(evt) {
        const rect = dom.konvaMount.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(stageWidth, evt.clientX - rect.left)),
            y: Math.max(0, Math.min(stageHeight, evt.clientY - rect.top)),
        };
    }

    function bindPointerEvents() {
        const target = dom.konvaMount;

        target.addEventListener("pointerdown", (evt) => {
            if (evt.button !== undefined && evt.button !== 0 && evt.pointerType === "mouse") return;
            evt.preventDefault();
            try { target.setPointerCapture(evt.pointerId); } catch (_) {}

            const pt = getLocalPointer(evt);
            const nx = roundNorm(pt.x / Math.max(1, stageWidth));
            const ny = roundNorm(pt.y / Math.max(1, stageHeight));
            const tool = appState.activeTool;
            const color = appState.activeBrushColor;
            const size = appState.activeBrushWidth;
            const style = getStrokeStyle(tool, color, size);

            const lineNode = new Konva.Line({
                points: [pt.x, pt.y, pt.x + 0.1, pt.y],
                lineCap: "round",
                lineJoin: "round",
                listening: false,
                ...style,
            });
            drawLayer.add(lineNode);
            drawLayer.batchDraw();

            activeStrokes.set(evt.pointerId, {
                node: lineNode,
                tool,
                color,
                size,
                screenPts: [pt.x, pt.y, pt.x + 0.1, pt.y],
                normPts: [nx, ny],
            });
        });

        target.addEventListener("pointermove", (evt) => {
            const active = activeStrokes.get(evt.pointerId);
            if (!active) return;
            evt.preventDefault();

            const pt = getLocalPointer(evt);
            const lastX = active.screenPts[active.screenPts.length - 2];
            const lastY = active.screenPts[active.screenPts.length - 1];
            // Skip tiny sub-pixel jitter for cleaner curves and leaner saved data
            if (Math.hypot(pt.x - lastX, pt.y - lastY) < 1.5) return;

            active.screenPts.push(pt.x, pt.y);
            active.normPts.push(
                roundNorm(pt.x / Math.max(1, stageWidth)),
                roundNorm(pt.y / Math.max(1, stageHeight))
            );
            active.node.points(active.screenPts);
            drawLayer.batchDraw();
        });

        const endStroke = (evt) => {
            const active = activeStrokes.get(evt.pointerId);
            if (!active) return;
            activeStrokes.delete(evt.pointerId);
            try { target.releasePointerCapture(evt.pointerId); } catch (_) {}

            if (active.normPts.length === 2) {
                active.normPts.push(active.normPts[0], active.normPts[1]);
            }

            appState.strokes.push({
                tool: active.tool,
                color: active.color,
                size: active.size,
                points: active.normPts,
            });
            if (appState.strokes.length > MAX_STORED_STROKES) {
                appState.strokes.splice(0, appState.strokes.length - MAX_STORED_STROKES);
                renderDrawLayer();
            }

            pushHistory();
            debounceSaveAppState();
        };

        target.addEventListener("pointerup", endStroke);
        target.addEventListener("pointercancel", endStroke);
    }

    // --- Undo / Redo History ---
    function pushHistory() {
        if (historyIndex < history.length - 1) {
            history = history.slice(0, historyIndex + 1);
        }
        history.push({
            strokes: cloneStrokes(appState.strokes),
            legacyBitmapDataUrl,
        });
        if (history.length > MAX_HISTORY) {
            history.shift();
        }
        historyIndex = history.length - 1;
        updateHistoryButtons();
    }

    function resetHistoryToCurrent() {
        history = [{
            strokes: cloneStrokes(appState.strokes),
            legacyBitmapDataUrl,
        }];
        historyIndex = 0;
        updateHistoryButtons();
    }

    function updateHistoryButtons() {
        if (dom.undoBtn) dom.undoBtn.disabled = historyIndex <= 0;
        if (dom.redoBtn) dom.redoBtn.disabled = historyIndex >= history.length - 1;
    }

    function undo() {
        if (historyIndex <= 0) return;
        historyIndex--;
        const snap = history[historyIndex];
        appState.strokes = cloneStrokes(snap.strokes);
        legacyBitmapDataUrl = snap.legacyBitmapDataUrl || null;
        renderDrawLayer();
        updateHistoryButtons();
        debounceSaveAppState();
    }

    function redo() {
        if (historyIndex >= history.length - 1) return;
        historyIndex++;
        const snap = history[historyIndex];
        appState.strokes = cloneStrokes(snap.strokes);
        legacyBitmapDataUrl = snap.legacyBitmapDataUrl || null;
        renderDrawLayer();
        updateHistoryButtons();
        debounceSaveAppState();
    }

    // --- Snapshot & Export Helpers ---
    function getInkSnapshotDataUrl() {
        if (!drawLayer) return null;
        try {
            return drawLayer.toDataURL({ pixelRatio: 1 });
        } catch (_) {
            return null;
        }
    }

    function downloadTracingPng() {
        if (!stage) return;
        try {
            const exportCanvas = document.createElement("canvas");
            const pixelRatio = 2;
            exportCanvas.width = stageWidth * pixelRatio;
            exportCanvas.height = stageHeight * pixelRatio;
            const ctx = exportCanvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
            const stageImg = stage.toCanvas({ pixelRatio });
            ctx.drawImage(stageImg, 0, 0);

            const label = (dom.badgeText?.textContent || "tracing")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
            const link = document.createElement("a");
            link.download = `klasskit-tracer-${label || "board"}.png`;
            link.href = exportCanvas.toDataURL("image/png");
            link.click();
            toast("Tracing saved as PNG!", "success");
        } catch (_) {
            toast("Could not export PNG.", "error");
        }
    }

    // --- Workspace Apply (for KlassKitSets) ---
    async function applyTracerWorkspace(ws, ctx = {}) {
        trApplyingWorkspace = true;
        try {
            const cfg = sanitizeTracerSettings(ws);
            appState.currentMode = cfg.currentMode;
            appState.letterCase = cfg.letterCase;
            appState.blueprintBoldness = cfg.blueprintBoldness;
            appState.primaryGuidesEnabled = cfg.primaryGuidesEnabled;
            appState.activeWordsList = cfg.activeWordsList;
            appState.activeWordIndex = Math.min(cfg.activeWordIndex, Math.max(0, appState.activeWordsList.length - 1));
            appState.activeBrushColor = cfg.activeBrushColor;
            appState.activeBrushWidth = cfg.activeBrushWidth;
            appState.activeTool = cfg.activeTool;
            appState.selectedLetter = cfg.selectedLetter;
            appState.selectedNumber = cfg.selectedNumber;
            appState.selectedShape = cfg.selectedShape;

            if (cfg.darkMode !== undefined) {
                document.documentElement.classList.toggle("dark", Boolean(cfg.darkMode));
            }

            dom.letterSelect.value = appState.selectedLetter;
            dom.numberSelect.value = appState.selectedNumber;
            dom.shapeSelect.value = appState.selectedShape;
            dom.wordCsvInput.value = cfg.csvValue !== undefined ? cfg.csvValue : appState.activeWordsList.join(", ");

            dom.bpBoldness.value = appState.blueprintBoldness;
            dom.bpBoldnessVal.textContent = `${appState.blueprintBoldness}px`;
            dom.penWidth.value = appState.activeBrushWidth;
            dom.penWidthVal.textContent = `${appState.activeBrushWidth}px`;
            dom.guidesToggle.checked = appState.primaryGuidesEnabled;

            // Restore tracing strokes cleanly (vector first, legacy PNG snapshot fallback)
            appState.strokes = cloneStrokes(cfg.strokes);
            legacyBitmapDataUrl = null;

            if (ctx && ctx.snapshotDataUrl && appState.strokes.length === 0) {
                legacyBitmapDataUrl = ctx.snapshotDataUrl;
            } else if (ctx && ctx.source === "library" && appState.strokes.length === 0) {
                const snapId = ctx.record?.snapshotId || ctx.record?.id;
                const snap = snapId ? await getTracerSnapshot(String(snapId)) : null;
                if (snap) legacyBitmapDataUrl = snap;
            } else if (ctx && ctx.source === "blank") {
                appState.strokes = [];
                legacyBitmapDataUrl = null;
            }

            applyToolUI(appState.activeTool);
            applyColorUI(appState.activeBrushColor);
            applyLetterCaseUI(appState.letterCase);
            setMode(appState.currentMode, { skipSave: true });
            updateWordQueueUI();
            renderDrawLayer();
            resetHistoryToCurrent();
        } finally {
            trApplyingWorkspace = false;
        }
    }

    // --- UI Controls ---
    function setMode(mode, opts = {}) {
        appState.currentMode = ["letter", "word", "number", "shape"].includes(mode) ? mode : "letter";

        document.querySelectorAll(".mode-btn").forEach((btn) => {
            const active = btn.dataset.mode === appState.currentMode;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });

        document.getElementById("letter-options").classList.toggle("hidden", appState.currentMode !== "letter");
        document.getElementById("number-options").classList.toggle("hidden", appState.currentMode !== "number");
        document.getElementById("shape-options").classList.toggle("hidden", appState.currentMode !== "shape");
        document.getElementById("word-options").classList.toggle("hidden", appState.currentMode !== "word");

        const labels = {
            letter: "Next Letter",
            number: "Next Number",
            word: "Next Word",
            shape: "Next Shape",
        };
        if (dom.nextBtnText) dom.nextBtnText.textContent = labels[appState.currentMode] || "Next";

        renderGuideLayer();
        if (!opts.skipSave) debounceSaveAppState();
    }

    function applyLetterCaseUI(letterCase) {
        document.querySelectorAll(".case-btn").forEach((btn) => {
            const active = btn.dataset.case === letterCase;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });
    }

    function setLetterCase(letterCase) {
        appState.letterCase = ["upper", "lower", "both"].includes(letterCase) ? letterCase : "upper";
        applyLetterCaseUI(appState.letterCase);
        renderGuideLayer();
        debounceSaveAppState();
    }

    function applyToolUI(tool) {
        document.querySelectorAll(".tool-btn").forEach((btn) => {
            const active = btn.dataset.tool === tool;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });
        dom.konvaMount.classList.toggle("tool-eraser", tool === "eraser");
    }

    function setTool(tool) {
        appState.activeTool = ["pen", "highlighter", "eraser"].includes(tool) ? tool : "pen";
        applyToolUI(appState.activeTool);
        debounceSaveAppState();
    }

    function applyColorUI(color) {
        document.querySelectorAll(".marker-swatch").forEach((swatch) => {
            const active = swatch.dataset.color?.toLowerCase() === String(color).toLowerCase();
            swatch.classList.toggle("is-active", active);
            swatch.setAttribute("aria-pressed", String(active));
        });
    }

    function setMarkerColor(color) {
        appState.activeBrushColor = color;
        applyColorUI(color);
        if (appState.activeTool === "eraser") {
            setTool("pen");
        } else {
            debounceSaveAppState();
        }
    }

    function clearWhiteboardDrawing({ recordUndo = true } = {}) {
        if (appState.strokes.length === 0 && !legacyBitmapDataUrl) return;
        appState.strokes = [];
        legacyBitmapDataUrl = null;
        renderDrawLayer();
        if (recordUndo) pushHistory();
        debounceSaveAppState();
    }

    function updateWordQueueUI() {
        const count = appState.activeWordsList.length;
        const current = Math.min(appState.activeWordIndex + 1, count);
        if (dom.wordQueueInfo) dom.wordQueueInfo.textContent = `${current} of ${count}`;
    }

    function handleCsvWordsChanged() {
        const parsed = dom.wordCsvInput.value
            .split(/[,\n]+/)
            .map((w) => w.trim().toUpperCase())
            .filter(Boolean);
        appState.activeWordsList = parsed.length ? parsed : ["HELLO"];
        appState.activeWordIndex = 0;
        updateWordQueueUI();
        renderGuideLayer();
        debounceSaveAppState();
    }

    function stepItem(dir) {
        clearWhiteboardDrawing({ recordUndo: true });
        if (appState.currentMode === "letter") {
            const sel = dom.letterSelect;
            sel.selectedIndex = (sel.selectedIndex + dir + sel.options.length) % sel.options.length;
            appState.selectedLetter = sel.value;
        } else if (appState.currentMode === "number") {
            const sel = dom.numberSelect;
            sel.selectedIndex = (sel.selectedIndex + dir + sel.options.length) % sel.options.length;
            appState.selectedNumber = sel.value;
        } else if (appState.currentMode === "shape") {
            const sel = dom.shapeSelect;
            sel.selectedIndex = (sel.selectedIndex + dir + sel.options.length) % sel.options.length;
            appState.selectedShape = sel.value;
        } else if (appState.currentMode === "word") {
            const len = appState.activeWordsList.length;
            appState.activeWordIndex = (appState.activeWordIndex + dir + len) % len;
            updateWordQueueUI();
        }
        renderGuideLayer();
        debounceSaveAppState();
    }

    // --- Minimize / Expand Control Panel ---
    function setSidebarCollapsed(collapsed, persist = true) {
        dom.sidebar.classList.toggle("sidebar-collapsed", collapsed);
        if (dom.sidebarExpandBtn) {
            dom.sidebarExpandBtn.classList.toggle("hidden", !collapsed);
        }
        if (dom.sidebarCollapseBtn) {
            dom.sidebarCollapseBtn.setAttribute("aria-expanded", String(!collapsed));
        }
        if (persist) {
            try {
                localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
            } catch (_) {}
        }
        // ResizeObserver handles live resize; final pass ensures crisp post-transition size
        setTimeout(fitKonvaStage, 300);
    }

    function toggleSidebar() {
        const isCollapsed = dom.sidebar.classList.contains("sidebar-collapsed");
        setSidebarCollapsed(!isCollapsed);
    }

    // --- Theme & Fullscreen ---
    function toggleTheme() {
        const isDark = !document.documentElement.classList.contains("dark");
        if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === "function") {
            window.KlassKitTheme.setDark(isDark);
        } else {
            document.documentElement.classList.toggle("dark", isDark);
        }
        try {
            localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
        } catch (_) {}
        debounceSaveAppState();
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            dom.bezel.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    // --- Event Wiring ---
    function bindControls() {
        document.querySelectorAll(".mode-btn").forEach((btn) => {
            btn.addEventListener("click", () => setMode(btn.dataset.mode));
        });

        document.querySelectorAll(".case-btn").forEach((btn) => {
            btn.addEventListener("click", () => setLetterCase(btn.dataset.case));
        });

        document.querySelectorAll(".tool-btn").forEach((btn) => {
            btn.addEventListener("click", () => setTool(btn.dataset.tool));
        });

        document.querySelectorAll(".marker-swatch").forEach((swatch) => {
            swatch.addEventListener("click", () => setMarkerColor(swatch.dataset.color));
        });

        dom.letterSelect.addEventListener("change", () => {
            appState.selectedLetter = dom.letterSelect.value;
            clearWhiteboardDrawing({ recordUndo: true });
            renderGuideLayer();
            debounceSaveAppState();
        });

        dom.numberSelect.addEventListener("change", () => {
            appState.selectedNumber = dom.numberSelect.value;
            clearWhiteboardDrawing({ recordUndo: true });
            renderGuideLayer();
            debounceSaveAppState();
        });

        dom.shapeSelect.addEventListener("change", () => {
            appState.selectedShape = dom.shapeSelect.value;
            clearWhiteboardDrawing({ recordUndo: true });
            renderGuideLayer();
            debounceSaveAppState();
        });

        dom.wordCsvInput.addEventListener("input", handleCsvWordsChanged);

        document.getElementById("btn-word-prev")?.addEventListener("click", () => stepItem(-1));
        document.getElementById("btn-word-next")?.addEventListener("click", () => stepItem(1));
        document.getElementById("btn-prev-item")?.addEventListener("click", () => stepItem(-1));
        document.getElementById("btn-next-item")?.addEventListener("click", () => stepItem(1));

        dom.bpBoldness.addEventListener("input", (e) => {
            appState.blueprintBoldness = parseInt(e.target.value, 10) || 5;
            dom.bpBoldnessVal.textContent = `${appState.blueprintBoldness}px`;
            renderGuideLayer();
            debounceSaveAppState();
        });

        dom.penWidth.addEventListener("input", (e) => {
            appState.activeBrushWidth = parseInt(e.target.value, 10) || 12;
            dom.penWidthVal.textContent = `${appState.activeBrushWidth}px`;
            debounceSaveAppState();
        });

        dom.guidesToggle.addEventListener("change", (e) => {
            appState.primaryGuidesEnabled = Boolean(e.target.checked);
            renderGuideLayer();
            debounceSaveAppState();
        });

        document.getElementById("btn-clear-sidebar")?.addEventListener("click", () => clearWhiteboardDrawing({ recordUndo: true }));
        document.getElementById("btn-clear-tray")?.addEventListener("click", () => clearWhiteboardDrawing({ recordUndo: true }));
        document.getElementById("btn-download-png")?.addEventListener("click", downloadTracingPng);
        document.getElementById("btn-save-tracing")?.addEventListener("click", () => trSetsLib?.openSaveModal());
        document.getElementById("btn-theme")?.addEventListener("click", toggleTheme);
        document.getElementById("btn-fullscreen")?.addEventListener("click", toggleFullscreen);
        dom.sidebarCollapseBtn?.addEventListener("click", () => setSidebarCollapsed(true));
        dom.sidebarExpandBtn?.addEventListener("click", () => setSidebarCollapsed(false));
        dom.undoBtn?.addEventListener("click", undo);
        dom.redoBtn?.addEventListener("click", redo);

        document.addEventListener("fullscreenchange", () => {
            if (dom.fullscreenIcon) {
                dom.fullscreenIcon.setAttribute("data-lucide", document.fullscreenElement ? "minimize-2" : "maximize-2");
                refreshIcons(document.getElementById("btn-fullscreen"));
            }
            setTimeout(fitKonvaStage, 120);
        });

        // Keyboard shortcuts
        window.addEventListener("keydown", (e) => {
            const tag = e.target?.tagName;
            const isEditing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable;
            if (isEditing) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
                e.preventDefault();
                redo();
            } else if (e.key === "[") {
                e.preventDefault();
                toggleSidebar();
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                stepItem(-1);
            } else if (e.key === "ArrowRight") {
                e.preventDefault();
                stepItem(1);
            } else if (e.key.toLowerCase() === "e") {
                setTool("eraser");
            } else if (e.key.toLowerCase() === "p") {
                setTool("pen");
            } else if (e.key.toLowerCase() === "h") {
                setTool("highlighter");
            }
        });
    }

    // --- KlassKitSets Initialization ---
    function initSetsLibrary() {
        trSetsLib = window.KlassKitSets.create({
            id: "tracer-sets",
            appId: "tracer",
            title: "Saved Tracings",
            accentColor: "pink",
            unitLabel: "tracing",
            unitLabelPlural: "tracings",
            untitledLabel: "Untitled Tracing",
            unsavedSessionLabel: "Unsaved Session",
            mountBar: "#sets-library-slot",
            storageKey: TRACER_STORAGE_KEY,
            libraryKey: TRACER_LIBRARY_KEY,
            cloudToolKey: TRACER_SETTINGS_KEY,
            useToolSetsTable: true,
            enableCtrlS: true,
            onToast: toast,
            getWorkspace: () => buildStatePayload(),
            applyWorkspace: (ws, ctx) => applyTracerWorkspace(ws, ctx),
            createBlankWorkspace: () => applyTracerWorkspace({
                currentMode: "letter",
                letterCase: "upper",
                blueprintBoldness: 5,
                primaryGuidesEnabled: true,
                activeWordsList: [...DEFAULT_WORDS],
                activeWordIndex: 0,
                activeBrushColor: "#2979FF",
                activeBrushWidth: 12,
                activeTool: "pen",
                selectedLetter: "A",
                selectedNumber: "1",
                selectedShape: "circle",
                csvValue: DEFAULT_WORDS.join(", "),
                strokes: [],
            }, { source: "blank" }),
            serializeSet: (payload) => {
                const clean = sanitizeTracerSettings(payload || buildStatePayload());
                return {
                    ...clean,
                    snapshotId: "__pending__",
                };
            },
            deserializeSet: (rec) => sanitizeTracerSettings(rec),
            getSetMeta: (rec) => {
                const mode = String(rec?.currentMode || "letter");
                const strokeCount = Array.isArray(rec?.strokes) ? rec.strokes.length : 0;
                const inkTag = strokeCount > 0 ? ` · ${strokeCount} stroke${strokeCount === 1 ? "" : "s"}` : "";
                if (mode === "word") {
                    const count = Array.isArray(rec?.activeWordsList) ? rec.activeWordsList.length : 0;
                    const activeWord = rec?.activeWordsList?.[rec?.activeWordIndex || 0] || "";
                    return `WORD · ${activeWord || `${count} words`}${inkTag}`;
                }
                if (mode === "number") {
                    return `NUMBER · ${rec?.selectedNumber ?? "1"}${inkTag}`;
                }
                if (mode === "shape") {
                    return `SHAPE · ${String(rec?.selectedShape || "circle")}${inkTag}`;
                }
                return `LETTER · ${String(rec?.selectedLetter || "A")}${inkTag}`;
            },
            cloudAdapter: {
                saveSet: async (record) => {
                    if (!record || record.id == null) return record?.id;
                    if (record.snapshotId === "__pending__") {
                        const png = getInkSnapshotDataUrl();
                        if (png) await saveTracerSnapshot(String(record.id), png);
                        record.snapshotId = String(record.id);
                    } else if (record.snapshotId && String(record.snapshotId) !== String(record.id)) {
                        const srcPng = await getTracerSnapshot(String(record.snapshotId));
                        if (srcPng) await saveTracerSnapshot(String(record.id), srcPng);
                        record.snapshotId = String(record.id);
                    }
                    return record.id;
                },
                deleteSet: async (id) => {
                    await deleteTracerSnapshot(String(id));
                },
            },
            exportSetPayload: async (recOrWs, title) => {
                const isRecord = Boolean(recOrWs && recOrWs.id != null);
                const snap = isRecord
                    ? await getTracerSnapshot(String(recOrWs.snapshotId || recOrWs.id))
                    : getInkSnapshotDataUrl();
                return {
                    klasskitApp: "tracer",
                    version: 2,
                    title,
                    exportedAt: new Date().toISOString(),
                    data: sanitizeTracerSettings(recOrWs),
                    snapshotDataUrl: snap || null,
                };
            },
            importSetPayload: async (parsed) => {
                if (!parsed || typeof parsed !== "object") return false;
                const rawData = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
                await applyTracerWorkspace(rawData, {
                    source: "import-json",
                    snapshotDataUrl: parsed.snapshotDataUrl || null,
                });
                return { title: String(parsed.title || parsed.name || "Imported Tracing").trim().slice(0, 80) };
            },
            legacyImport: async ({ currentSets, deletedIds }) => {
                const deleted = deletedIds && typeof deletedIds === "object" && !Array.isArray(deletedIds) ? deletedIds : {};
                const existingIds = new Set((currentSets || []).map((s) => String(s.id)));
                const importedSets = [];
                const legacyRows = await getAllLegacyTracerSets();

                for (const row of legacyRows) {
                    if (!row || row.id == null) continue;
                    const setId = `legacy-tracer-${row.id}`;
                    if (deleted[setId] || existingIds.has(setId)) continue;
                    let parsedCfg = {};
                    try { parsedCfg = JSON.parse(row.text || "{}") || {}; } catch (_) { parsedCfg = {}; }
                    const settings = sanitizeTracerSettings(parsedCfg);
                    if (Array.isArray(row.images) && row.images[0]) {
                        const existingSnap = await getTracerSnapshot(setId);
                        if (!existingSnap) await saveTracerSnapshot(setId, row.images[0]);
                    }
                    const ts = row.lastUsed || row.createdAt || Date.now();
                    importedSets.push({
                        id: setId,
                        title: row.name || "Untitled Tracing",
                        name: row.name || "Untitled Tracing",
                        ...settings,
                        snapshotId: setId,
                        createdAt: row.createdAt || ts,
                        updatedAt: ts,
                        lastUsed: ts,
                        usageCount: row.usageCount || 0,
                    });
                    existingIds.add(setId);
                }

                if (!importedSets.length) return null;
                return { sets: importedSets };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                const base = {
                    ...sanitizeTracerSettings(workspace),
                    workspace: workspace || null,
                    meta: meta || {},
                    deletedIds: deletedIds && typeof deletedIds === "object" && !Array.isArray(deletedIds) ? deletedIds : {},
                };
                if (!useToolSetsTable) base.sets = sets || [];
                return base;
            },
            parseCloudPayload: (cloudRaw) => {
                if (!cloudRaw || typeof cloudRaw !== "object") return null;
                if (cloudRaw.workspace || Array.isArray(cloudRaw.sets) || cloudRaw.meta || cloudRaw.deletedIds) {
                    return {
                        workspace: cloudRaw.workspace || null,
                        sets: Array.isArray(cloudRaw.sets) ? cloudRaw.sets : undefined,
                        meta: cloudRaw.meta || null,
                        deletedIds: cloudRaw.deletedIds && typeof cloudRaw.deletedIds === "object" && !Array.isArray(cloudRaw.deletedIds)
                            ? cloudRaw.deletedIds
                            : {},
                    };
                }
                return { workspace: sanitizeTracerSettings(cloudRaw) };
            },
        });
    }

    function hideAuthOverlay() {
        if (!dom.authOverlay) return;
        dom.authOverlay.classList.add("opacity-0");
        setTimeout(() => dom.authOverlay?.remove(), 260);
    }

    // --- Boot ---
    async function initApp() {
        populateSelectors();
        await initTracerDB();
        initKonvaStage();
        bindControls();

        // Restore minimized panel preference before first paint settles
        try {
            if (localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1") {
                setSidebarCollapsed(true, false);
            }
        } catch (_) {}

        initSetsLibrary();

        const boot = trSetsLib.initLocal();
        if (boot && boot.workspace) {
            await applyTracerWorkspace(boot.workspace, { source: "local" });
        } else {
            applyToolUI(appState.activeTool);
            applyColorUI(appState.activeBrushColor);
            applyLetterCaseUI(appState.letterCase);
            setMode(appState.currentMode, { skipSave: true });
            updateWordQueueUI();
            resetHistoryToCurrent();
        }

        trSetsLib.renderBar();
        refreshIcons();

        await trSetsLib.runLegacyImport();
        await trSetsLib.syncFromCloud();
        trInitializing = false;
    }

    window.addEventListener("load", async () => {
        try {
            await requireAuth();
        } catch (err) {
            console.error("Auth failed:", err);
        }
        await initApp();
        hideAuthOverlay();

        const IS_SV_PLAYER = new URLSearchParams(location.search).has("player") || new URLSearchParams(location.search).has("sv");
        const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("tracer-whiteboard-sync") : null;
        if (!bc) return;

        function pushFrame() {
            if (IS_SV_PLAYER) return;
            const host = document.getElementById("konva-stage");
            const canvases = host ? host.querySelectorAll("canvas") : [];
            if (!canvases.length) return;
            try {
                const w = canvases[0].width;
                const h = canvases[0].height;
                const out = document.createElement("canvas");
                out.width = w;
                out.height = h;
                const ctx = out.getContext("2d");
                canvases.forEach((c) => { try { ctx.drawImage(c, 0, 0, w, h); } catch (_) {} });
                bc.postMessage({
                    type: "canvas-frame",
                    dataUrl: out.toDataURL("image/png"),
                    badge: document.getElementById("guide-badge-text")?.textContent || ""
                });
            } catch (_) {}
        }

        if (IS_SV_PLAYER) {
            let mirrorImg = null;
            let retryId = null;
            bc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== "canvas-frame" || !d.dataUrl) return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const surface = document.getElementById("board-surface");
                if (!surface) return;
                if (!mirrorImg) {
                    mirrorImg = document.createElement("img");
                    mirrorImg.alt = "Tracer Whiteboard Live View";
                    mirrorImg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:15;background:var(--surface-card,#fff);";
                    surface.appendChild(mirrorImg);
                }
                mirrorImg.src = d.dataUrl;
                if (d.badge && document.getElementById("guide-badge-text")) {
                    document.getElementById("guide-badge-text").textContent = d.badge;
                }
            };
            const ping = () => { try { bc.postMessage({ type: "player-ready" }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === "player-ready") pushFrame(); };
            let timer = null;
            const schedulePush = () => {
                if (timer) clearTimeout(timer);
                timer = setTimeout(pushFrame, 90);
            };
            window.addEventListener("pointerup", schedulePush, { passive: true });
            document.addEventListener("click", schedulePush, { passive: true });
            document.querySelector("[data-kk-sv-broadcast]")?.addEventListener("click", () => setTimeout(pushFrame, 250));
        }
    });
})();
