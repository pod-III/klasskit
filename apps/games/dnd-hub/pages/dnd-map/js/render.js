/* ===================================================================
   Arcane Tabletop VTT – Konva.js Render Engine
   ===================================================================
   7-layer Konva.Stage:
     1. mapLayer   (#layer-map)   — background rect + map image
     2. gridLayer  (#layer-grid)  — batched grid overlay
     3. tokenLayer (#layer-token) — draggable token groups + waypoints
     4. fogLayer   (#layer-fog)   — vector fog polygons + draw preview
     5. losLayer   (#layer-los)   — raycasted LOS / vision overlay
     6. wallsLayer (#layer-walls) — interactive walls, doors, windows & draggable node handles
     7. rulerLayer (#layer-ruler) — crisp world-space ruler overlay
   =================================================================== */

let konvaStage = null;
const konvaLayers = {
    map: null,
    grid: null,
    token: null,
    fog: null,
    los: null,
    walls: null,
    ruler: null
};
window.konvaStage = null;
window.konvaLayers = konvaLayers;

let _mapBgRect = null;
let _mapImageNode = null;
let _gridShape = null;
let _losShape = null;
let _rulerGroup = null;

function initKonvaStage() {
    if (konvaStage) return konvaStage;
    if (typeof Konva === 'undefined') {
        console.error('[VTT] Konva.js failed to load.');
        return null;
    }

    const rect = dom.wrapper.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));

    konvaStage = new Konva.Stage({
        container: 'konva-container',
        width: w,
        height: h,
        draggable: false
    });

    const layerDefs = [
        ['map', 'layer-map', false],
        ['grid', 'layer-grid', false],
        ['token', 'layer-token', true],
        ['fog', 'layer-fog', true],
        ['los', 'layer-los', false],
        ['walls', 'layer-walls', true],
        ['ruler', 'layer-ruler', false]
    ];

    for (const [key, domId, listening] of layerDefs) {
        const layer = new Konva.Layer({ listening });
        konvaStage.add(layer);
        const rawCanvas = layer.getCanvas()?._canvas;
        if (rawCanvas) rawCanvas.id = domId;
        konvaLayers[key] = layer;
    }

    // Map background rect + image node
    _mapBgRect = new Konva.Rect({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        fill: state.canvasBgColor || '#1c1917',
        stroke: '#78350f',
        strokeWidth: 2,
        shadowColor: '#000000',
        shadowBlur: 36,
        shadowOpacity: 0.7,
        listening: false
    });
    _mapImageNode = new Konva.Image({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        listening: false
    });
    konvaLayers.map.add(_mapBgRect, _mapImageNode);

    // Batched grid shape
    _gridShape = new Konva.Shape({
        listening: false,
        sceneFunc(ctx) {
            if (!state.isGridVisible || !state.mapImage) return;
            const gw = state.mapWidth || state.mapImage.width || 0;
            const gh = state.mapHeight || state.mapImage.height || 0;
            const gs = state.gridSize || DEFAULT_GRID;
            ctx.beginPath();
            for (let x = 0; x <= gw; x += gs) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, gh);
            }
            for (let y = 0; y <= gh; y += gs) {
                ctx.moveTo(0, y);
                ctx.lineTo(gw, y);
            }
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    });
    konvaLayers.grid.add(_gridShape);

    // LOS shape (delegates to raycasting cache in fog-walls.js)
    _losShape = new Konva.Shape({
        listening: false,
        sceneFunc(ctx) {
            if (typeof drawLOSOnCtx === 'function') {
                drawLOSOnCtx(ctx._context || ctx);
            }
        }
    });
    konvaLayers.los.add(_losShape);

    // Ruler group
    _rulerGroup = new Konva.Group({ listening: false });
    konvaLayers.ruler.add(_rulerGroup);

    window.konvaStage = konvaStage;
    updateStageCursor();
    updateTransform();
    return konvaStage;
}

function setMapCanvasSize(w, h) {
    state.mapWidth = w;
    state.mapHeight = h;
    if (_mapBgRect) {
        _mapBgRect.size({ width: w, height: h });
    }
    if (_mapImageNode) {
        _mapImageNode.size({ width: w, height: h });
    }
    updateFantasyFrame();
}

function resizeKonvaStage() {
    if (!konvaStage || !dom.wrapper) return;
    const rect = dom.wrapper.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (konvaStage.width() !== w || konvaStage.height() !== h) {
        konvaStage.size({ width: w, height: h });
        konvaStage.batchDraw();
    }
    if (state.rulerStart && state.rulerEnd) {
        drawRuler(state.rulerStart, state.rulerEnd);
    }
}

function resizeRulerCanvas() {
    resizeKonvaStage();
}

function updateStageCursor(overrideCursor) {
    if (!dom.konvaContainer) return;
    const cursor = overrideCursor || (typeof toolCursors !== 'undefined' ? toolCursors[state.currentTool] : 'grab') || 'grab';
    dom.konvaContainer.style.cursor = cursor;
}

function updateFantasyFrame() {
    if (!dom.mapFrame) return;
    if (!state.mapWidth || !state.mapHeight) {
        dom.mapFrame.classList.add('hidden');
        return;
    }
    const { x, y, scale } = state.transform;
    dom.mapFrame.style.left = (x - 4) + 'px';
    dom.mapFrame.style.top = (y - 4) + 'px';
    dom.mapFrame.style.width = (state.mapWidth * scale + 8) + 'px';
    dom.mapFrame.style.height = (state.mapHeight * scale + 8) + 'px';
}

function clearAllLayers() {
    if (!konvaStage) return;
    state.mapWidth = 0;
    state.mapHeight = 0;
    if (_mapBgRect) _mapBgRect.size({ width: 0, height: 0 });
    if (_mapImageNode) {
        _mapImageNode.image(null);
        _mapImageNode.size({ width: 0, height: 0 });
    }
    konvaLayers.token.destroyChildren();
    konvaLayers.fog.destroyChildren();
    konvaLayers.walls.destroyChildren();
    clearRuler();
    updateFantasyFrame();
    konvaStage.batchDraw();
}

// ==================== RULER ====================
function clearRuler() {
    if (!_rulerGroup) return;
    _rulerGroup.destroyChildren();
    konvaLayers.ruler?.batchDraw();
}

function drawRuler(start, end) {
    if (!_rulerGroup || !start || !end) return;
    _rulerGroup.destroyChildren();

    const scale = state.transform.scale || 1;
    const inv = 1 / scale;

    // Alternating 5-10-5 diagonal rule using configured metres per square
    const gs = state.gridSize || DEFAULT_GRID;
    const dx = Math.abs(end.x - start.x) / gs;
    const dy = Math.abs(end.y - start.y) / gs;
    const straight = Math.abs(dx - dy);
    const diag = Math.min(dx, dy);
    const diagCost = Math.floor(diag / 2) * 3 + (diag % 2);
    const totalSquares = straight + diagCost;
    const metresPerSquare = state.gridMetresPerSquare || 1.5;
    const roundedSq = Math.round(totalSquares);
    const metres = Math.round(totalSquares * metresPerSquare * 10) / 10;

    _rulerGroup.add(new Konva.Line({
        points: [start.x, start.y, end.x, end.y],
        stroke: 'rgba(251,191,36,0.9)',
        strokeWidth: 2.5 * inv,
        dash: [7 * inv, 4 * inv],
        listening: false
    }));

    [start, end].forEach(p => {
        _rulerGroup.add(new Konva.Circle({
            x: p.x,
            y: p.y,
            radius: 5 * inv,
            fill: '#f59e0b',
            listening: false
        }));
    });

    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const label = new Konva.Label({ x: midX, y: midY, listening: false });
    label.add(new Konva.Tag({
        fill: 'rgba(12,10,9,0.85)',
        stroke: '#78350f',
        strokeWidth: 1 * inv,
        cornerRadius: 4 * inv
    }));
    label.add(new Konva.Text({
        text: `${roundedSq} sq / ${metres} m`,
        fontFamily: 'Fredoka, sans-serif',
        fontSize: 13 * inv,
        fontStyle: 'bold',
        fill: '#fde68a',
        padding: 5 * inv
    }));
    label.offsetX(label.width() / 2);
    label.offsetY(label.height() / 2);
    _rulerGroup.add(label);

    konvaLayers.ruler.batchDraw();
}

// ==================== WAYPOINTS ====================
function placeWaypoint(pos) {
    const REMOVE_RADIUS = 16 / (state.transform.scale || 1);
    const existing = state.waypoints.findIndex(wp =>
        Math.hypot(pos.x - wp.x, pos.y - wp.y + 14) < REMOVE_RADIUS
    );
    if (existing !== -1) {
        state.waypoints.splice(existing, 1);
        renderTokens();
        saveCurrentMap();
        broadcastState();
        return;
    }
    showPrompt('Waypoint Label (optional):', '', (label) => {
        state.waypoints.push({ id: newId(), x: pos.x, y: pos.y, label: label?.trim() || '' });
        renderTokens();
        saveCurrentMap();
        broadcastState();
    });
}

function addWaypointNodesToLayer(layer) {
    for (const wp of state.waypoints) {
        const group = new Konva.Group({
            x: wp.x,
            y: wp.y,
            name: 'waypoint',
            listening: state.isDMMode && state.currentTool === TOOLS.WAYPOINT
        });

        group.add(new Konva.Line({
            points: [0, -6, 0, 0],
            stroke: 'rgba(239,68,68,0.95)',
            strokeWidth: 2
        }));
        group.add(new Konva.Circle({
            x: 0,
            y: -14,
            radius: 8,
            fill: 'rgba(239,68,68,0.95)',
            stroke: '#ffffff',
            strokeWidth: 1.5
        }));

        if (wp.label) {
            const lbl = new Konva.Label({ x: 0, y: 4 });
            lbl.add(new Konva.Tag({
                fill: 'rgba(12,10,9,0.85)',
                cornerRadius: 3
            }));
            lbl.add(new Konva.Text({
                text: wp.label,
                fontFamily: 'Fredoka, sans-serif',
                fontSize: 11,
                fontStyle: 'bold',
                fill: '#fde68a',
                padding: 3
            }));
            lbl.offsetX(lbl.width() / 2);
            group.add(lbl);
        }

        group.on('click tap', (e) => {
            if (!state.isDMMode || state.currentTool !== TOOLS.WAYPOINT) return;
            e.cancelBubble = true;
            state.waypoints = state.waypoints.filter(w => w.id !== wp.id);
            renderTokens();
            saveCurrentMap();
            broadcastState();
        });

        layer.add(group);
    }
}

// ==================== INITIATIVE TRACKER ====================
function renderInitiative() {
    const list = dom.initiativeList;
    if (!list) return;
    const combatants = state.initiative.combatants;

    if (combatants.length === 0) {
        list.innerHTML = '<p class="text-xs text-ink-muted font-bold italic text-center py-2">No combatants yet.</p>';
        if (dom.initControls) dom.initControls.classList.add('hidden');
        return;
    }

    if (dom.initControls) dom.initControls.classList.remove('hidden');
    if (dom.initRound) dom.initRound.textContent = state.initiative.round;

    list.innerHTML = '';
    combatants.forEach((c, i) => {
        const isActive = i === state.initiative.currentIndex;
        const row = document.createElement('div');
        row.className = `flex items-center gap-2 px-2 py-1.5 rounded-lg border-2 cursor-pointer transition-all ${
            isActive
                ? 'bg-orange/15 border-line shadow-hard-sm'
                : 'bg-surface-muted border-line-muted hover:border-line'
        }`;

        row.innerHTML = `
            <span class="text-[11px] font-mono font-extrabold w-6 text-center shrink-0 rounded-md py-0.5 ${isActive ? 'bg-orange text-on-orange' : 'bg-card text-ink-muted'}">${c.initiative ?? '—'}</span>
            <span class="flex-1 text-xs font-heading font-bold truncate ${isActive ? 'text-ink' : 'text-ink'}" title="${escapeHtml(c.name)}">${isActive ? '▶ ' : ''}${escapeHtml(c.name)}</span>
            ${c.hp !== undefined ? `<span class="text-[10px] font-mono font-bold text-ink-muted">${c.hp}/${c.maxHp}</span>` : ''}
            <button data-id="${escapeHtml(c.id)}" data-action="init-remove"
                class="text-ink-muted hover:text-danger-ink transition-colors p-0.5 shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
        `;

        row.querySelector('[data-action="init-remove"]').addEventListener('click', (e) => {
            e.stopPropagation();
            const id = e.currentTarget.dataset.id;
            const idx = state.initiative.combatants.findIndex(x => String(x.id) === String(id));
            if (idx === -1) return;
            state.initiative.combatants.splice(idx, 1);
            if (state.initiative.currentIndex >= state.initiative.combatants.length) {
                state.initiative.currentIndex = state.initiative.combatants.length - 1;
            }
            renderInitiative();
            highlightActiveCombatant();
            saveCurrentMap();
            broadcastState();
        });

        row.addEventListener('click', (e) => {
            if (e.target.closest('[data-action]')) return;
            state.initiative.currentIndex = i;
            renderInitiative();
            highlightActiveCombatant();
            saveCurrentMap();
            broadcastState();
        });

        list.appendChild(row);
    });
}

function addCombatant(name, initiative, tokenId) {
    if (!name?.trim()) return;
    state.initiative.combatants.push({
        id: newId(),
        name: name.trim(),
        initiative: initiative !== '' && !isNaN(initiative) ? parseInt(initiative, 10) : null,
        tokenId: tokenId || null
    });
    state.initiative.combatants.sort((a, b) => {
        if (a.initiative === null) return 1;
        if (b.initiative === null) return -1;
        return b.initiative - a.initiative;
    });
    if (state.initiative.currentIndex === -1 && state.initiative.combatants.length > 0) {
        state.initiative.currentIndex = 0;
    }
    renderInitiative();
    highlightActiveCombatant();
    saveCurrentMap();
    broadcastState();
}

function nextTurn() {
    if (state.initiative.combatants.length === 0) return;
    state.initiative.currentIndex = (state.initiative.currentIndex + 1) % state.initiative.combatants.length;
    if (state.initiative.currentIndex === 0) state.initiative.round++;
    renderInitiative();
    highlightActiveCombatant();
    saveCurrentMap();
    broadcastState();
}

function prevTurn() {
    if (state.initiative.combatants.length === 0) return;
    if (state.initiative.currentIndex === 0) {
        state.initiative.round = Math.max(1, state.initiative.round - 1);
        state.initiative.currentIndex = state.initiative.combatants.length - 1;
    } else {
        state.initiative.currentIndex--;
    }
    renderInitiative();
    highlightActiveCombatant();
    saveCurrentMap();
    broadcastState();
}

function highlightActiveCombatant() {
    state.tokens.forEach(t => { t._initiativeActive = false; });
    const active = state.initiative.combatants[state.initiative.currentIndex];
    if (active?.tokenId) {
        const token = state.tokens.find(t => t.id === active.tokenId);
        if (token) token._initiativeActive = true;
    }
    renderTokens();
}

// ==================== GEOMETRY HELPERS ====================
function rotatePointCW(x, y, w, h) {
    return { x: h - y, y: x };
}

function snapToGrid(x, y, size) {
    const gs = state.gridSize;
    const sz = size || 1;
    if (sz % 2 === 1) {
        const col = Math.floor(x / gs);
        const row = Math.floor(y / gs);
        return { x: col * gs + gs / 2, y: row * gs + gs / 2 };
    }
    return {
        x: Math.round(x / gs) * gs,
        y: Math.round(y / gs) * gs
    };
}

function updateGridDisplay() {
    if (dom.gridSizeValue) dom.gridSizeValue.textContent = state.gridSize + ' px';
    if (dom.gridSizeInput) dom.gridSizeInput.value = state.gridSize;
    if (state.mapImage) {
        const cols = Math.round(state.mapImage.width / state.gridSize);
        const rows = Math.round(state.mapImage.height / state.gridSize);
        if (dom.gridColsInput) dom.gridColsInput.value = cols;
        if (dom.gridRowsInput) dom.gridRowsInput.value = rows;
    }
}

// ==================== RENDERING (rAF BATCHED) ====================
let renderFlags = { map: false, grid: false, tokens: false, fog: false };
let renderScheduled = false;

function scheduleRender() {
    if (renderScheduled) return;
    renderScheduled = true;
    requestAnimationFrame(() => {
        if (renderFlags.map) renderMapNow();
        if (renderFlags.grid) renderGridNow();
        if (renderFlags.tokens) renderTokensNow();
        if (renderFlags.fog) { renderFogNow(); renderLOS(); }
        renderFlags = { map: false, grid: false, tokens: false, fog: false };
        renderScheduled = false;
    });
}

function renderMap() { renderFlags.map = true; scheduleRender(); }
function renderGrid() { renderFlags.grid = true; scheduleRender(); }
function renderTokens() { renderFlags.tokens = true; scheduleRender(); }
function renderFog() { renderFlags.fog = true; scheduleRender(); }

function setCanvasBackground(color) {
    state.canvasBgColor = color || '#1c1917';
    if (_mapBgRect) {
        _mapBgRect.fill(state.canvasBgColor);
        konvaLayers.map?.batchDraw();
    }
    if (state.currentMapData) {
        state.currentMapData.canvasBgColor = state.canvasBgColor;
        saveCurrentMap();
    }
    broadcastState();
}

function renderMapNow() {
    if (!konvaStage || !_mapImageNode) return;
    if (_mapBgRect) _mapBgRect.fill(state.canvasBgColor || '#1c1917');
    if (state.mapImage) {
        const srcImg = state.mapImage._bitmap || state.mapImage;
        const w = state.mapWidth || state.mapImage.width || 0;
        const h = state.mapHeight || state.mapImage.height || 0;
        _mapBgRect.size({ width: w, height: h });
        _mapImageNode.image(srcImg);
        _mapImageNode.size({ width: w, height: h });
    } else {
        _mapImageNode.image(null);
        _mapImageNode.size({ width: 0, height: 0 });
    }
    konvaLayers.map.batchDraw();
}

function renderGridNow() {
    if (!konvaLayers.grid) return;
    konvaLayers.grid.batchDraw();
}

// ==================== TOKENS LAYER (Konva draggable groups) ====================
function renderTokensNow() {
    const layer = konvaLayers.token;
    if (!layer) return;
    layer.destroyChildren();

    const sizeLabels = { 2: 'L', 3: 'H', 4: 'G' };
    const canDragTokens = (state.isDMMode && state.currentTool === TOOLS.DRAG) ||
                          (!state.isDMMode && state.playerTool === 'move');

    for (const t of state.tokens) {
        if (!t.img || !t.img.complete || t.img.naturalWidth === 0) continue;

        const tSize = (t.size || 1) * state.gridSize;
        const radius = tSize / 2;

        const group = new Konva.Group({
            x: t.x,
            y: t.y,
            id: 'token-' + t.id,
            name: 'token',
            draggable: canDragTokens,
            listening: canDragTokens,
            dragBoundFunc(absPos) {
                const scale = konvaStage.scaleX() || 1;
                const stagePos = konvaStage.position();
                const worldX = (absPos.x - stagePos.x) / scale;
                const worldY = (absPos.y - stagePos.y) / scale;
                const snapped = snapToGrid(worldX, worldY, t.size || 1);
                return {
                    x: snapped.x * scale + stagePos.x,
                    y: snapped.y * scale + stagePos.y
                };
            }
        });

        // Circular clipped portrait
        const clipGroup = new Konva.Group({
            clipFunc(ctx) {
                ctx.arc(0, 0, radius, 0, Math.PI * 2, false);
            }
        });
        clipGroup.add(new Konva.Image({
            image: t.img,
            x: -radius,
            y: -radius,
            width: tSize,
            height: tSize
        }));
        group.add(clipGroup);

        // Border ring (blue for PC, red for DM)
        group.add(new Konva.Circle({
            x: 0,
            y: 0,
            radius,
            stroke: t.isPC === false ? '#f87171' : '#60a5fa',
            strokeWidth: 3
        }));

        // Selected ring
        if (state.selectedToken && t.id === state.selectedToken.id) {
            group.add(new Konva.Circle({
                x: 0,
                y: 0,
                radius: radius + 8,
                stroke: 'rgba(34,211,238,0.25)',
                strokeWidth: 5,
                listening: false
            }));
            group.add(new Konva.Circle({
                x: 0,
                y: 0,
                radius: radius + 4,
                stroke: '#22d3ee',
                strokeWidth: 2.5,
                listening: false
            }));
        }

        // Initiative active ring
        if (t._initiativeActive) {
            group.add(new Konva.Circle({
                x: 0,
                y: 0,
                radius: radius + 9,
                stroke: 'rgba(245,158,11,0.3)',
                strokeWidth: 6,
                listening: false
            }));
            group.add(new Konva.Circle({
                x: 0,
                y: 0,
                radius: radius + 5,
                stroke: '#f59e0b',
                strokeWidth: 3,
                dash: [8, 4],
                listening: false
            }));
        }

        // Size badge
        if ((t.size || 1) > 1) {
            const badgeX = radius - 8;
            const badgeY = -radius + 8;
            group.add(new Konva.Circle({
                x: badgeX,
                y: badgeY,
                radius: 10,
                fill: 'rgba(217, 119, 6, 0.92)',
                listening: false
            }));
            group.add(new Konva.Text({
                x: badgeX - 10,
                y: badgeY - 10,
                width: 20,
                height: 20,
                text: sizeLabels[t.size] || '',
                fontFamily: 'Fredoka, sans-serif',
                fontSize: 11,
                fontStyle: 'bold',
                fill: '#ffffff',
                align: 'center',
                verticalAlign: 'middle',
                listening: false
            }));
        }

        // Name pill
        if (t.name) {
            const lbl = new Konva.Label({ x: 0, y: radius + 5, listening: false });
            lbl.add(new Konva.Tag({
                fill: 'rgba(12, 10, 9, 0.9)',
                stroke: '#78350f',
                strokeWidth: 1,
                cornerRadius: 4
            }));
            lbl.add(new Konva.Text({
                text: t.name,
                fontFamily: 'Nunito, sans-serif',
                fontSize: 12,
                fontStyle: 'bold',
                fill: '#fde68a',
                padding: 4
            }));
            lbl.offsetX(lbl.width() / 2);
            group.add(lbl);
        }

        // Native Konva drag & interaction events
        group.on('mouseenter', () => {
            if (canDragTokens) updateStageCursor('grab');
        });
        group.on('mouseleave', () => {
            if (!state.activeKonvaDrag) updateStageCursor();
        });
        group.on('pointerdown', (e) => {
            if (e.evt.button === 2) return;
            hideContextMenu();
            state.selectedToken = t;
            clearLongPressTimer();
            if (state.isDMMode && canDragTokens) {
                const { clientX, clientY } = e.evt;
                state.longPressTimer = setTimeout(() => {
                    state.longPressTimer = null;
                    if (!state.activeKonvaDrag) showContextMenu(clientX, clientY, t);
                }, LONG_PRESS_MS);
            }
        });
        group.on('dragstart', () => {
            clearLongPressTimer();
            state.activeKonvaDrag = true;
            state.selectedToken = t;
            updateStageCursor('grabbing');
        });
        group.on('dragmove', () => {
            t.x = group.x();
            t.y = group.y();
            broadcastState();
        });
        group.on('dragend', () => {
            state.activeKonvaDrag = false;
            t.x = group.x();
            t.y = group.y();
            updateStageCursor();
            invalidateLOSCache();
            renderTokens();
            renderFog();
            pushHistory();
            saveCurrentMap();
        });
        group.on('click tap', (e) => {
            if (e.evt.button === 2) return;
            clearLongPressTimer();
            state.selectedToken = t;
            renderTokens();
        });
        group.on('contextmenu', (e) => {
            e.evt.preventDefault();
            e.cancelBubble = true;
            if (!state.isDMMode) return;
            showContextMenu(e.evt.clientX, e.evt.clientY, t);
        });

        layer.add(group);
    }

    addWaypointNodesToLayer(layer);
    layer.batchDraw();
}

// ==================== FOG LAYER (Konva vector polygons) ====================
function renderFogNow() {
    const fogLayer = konvaLayers.fog;
    if (!fogLayer) return;
    fogLayer.destroyChildren();

    const canInteractFogDM = state.isDMMode && (
        state.currentTool === TOOLS.FOG_TOGGLE ||
        state.currentTool === TOOLS.FOG_ERASE
    );
    const canInteractFogPlayer = !state.isDMMode && state.playerTool === 'fog';

    for (const shape of state.fogShapes) {
        if (!shape.points || shape.points.length < 3) continue;
        if (!shape.isHidden && !state.isDMMode) continue;

        const flatPoints = [];
        for (const p of shape.points) flatPoints.push(p.x, p.y);

        const poly = new Konva.Line({
            points: flatPoints,
            closed: true,
            fill: shape.isHidden
                ? (state.isDMMode ? 'rgba(0,0,0,0.6)' : '#000000')
                : undefined,
            stroke: !shape.isHidden && state.isDMMode ? 'rgba(217,119,6,0.55)' : undefined,
            strokeWidth: !shape.isHidden && state.isDMMode ? 2 : 0,
            listening: canInteractFogDM || (canInteractFogPlayer && shape.isHidden)
        });

        if (canInteractFogDM) {
            poly.on('mouseenter', () => {
                if (state.currentTool === TOOLS.FOG_ERASE) {
                    poly.stroke('rgba(239,68,68,0.85)');
                    poly.strokeWidth(3 / (state.transform.scale || 1));
                } else {
                    poly.stroke('rgba(251,191,36,0.85)');
                    poly.strokeWidth(2.5 / (state.transform.scale || 1));
                }
                fogLayer.batchDraw();
            });
            poly.on('mouseleave', () => {
                poly.stroke(!shape.isHidden ? 'rgba(217,119,6,0.55)' : undefined);
                poly.strokeWidth(!shape.isHidden ? 2 : 0);
                fogLayer.batchDraw();
            });
            poly.on('click tap', (e) => {
                e.cancelBubble = true;
                if (state.currentTool === TOOLS.FOG_TOGGLE) {
                    shape.isHidden = !shape.isHidden;
                } else if (state.currentTool === TOOLS.FOG_ERASE) {
                    state.fogShapes = state.fogShapes.filter(s => s.id !== shape.id);
                }
                renderFog();
                pushHistory();
                saveCurrentMap();
            });
        } else if (canInteractFogPlayer && shape.isHidden) {
            poly.on('click tap', (e) => {
                e.cancelBubble = true;
                shape.isHidden = false;
                renderFog();
                pushHistory();
                saveCurrentMap();
            });
        }

        fogLayer.add(poly);
    }

    // Live preview for active fog polygon / rect drawing
    if (state.isDMMode && state.isDrawing && state.currentDrawPoints.length > 0) {
        const inv = 1 / (state.transform.scale || 1);
        const pts = state.currentDrawPoints;
        const flat = [];
        for (const p of pts) flat.push(p.x, p.y);
        if (state.currentTool === TOOLS.FOG_DRAW && state.mousePos) {
            flat.push(state.mousePos.x, state.mousePos.y);
        }
        fogLayer.add(new Konva.Line({
            points: flat,
            closed: state.currentTool === TOOLS.FOG_RECT && pts.length >= 3,
            fill: state.currentTool === TOOLS.FOG_RECT ? 'rgba(0,0,0,0.45)' : undefined,
            stroke: 'rgba(251,191,36,0.9)',
            strokeWidth: 2 * inv,
            dash: [6 * inv, 4 * inv],
            listening: false
        }));
        pts.forEach((p, idx) => {
            fogLayer.add(new Konva.Circle({
                x: p.x,
                y: p.y,
                radius: (idx === 0 ? 6 : 4) * inv,
                fill: idx === 0 ? '#f59e0b' : '#fde68a',
                listening: false
            }));
        });
    }

    fogLayer.batchDraw();
    renderWallsNow();
}

// ==================== WALLS, DOORS, WINDOWS & HANDLES (Konva interactive vector layer) ====================
function renderWallsNow() {
    const wallsLayer = konvaLayers.walls;
    if (!wallsLayer) return;
    wallsLayer.destroyChildren();

    const scale = state.transform.scale || 1;
    const inv = 1 / scale;
    const isWallMode = state.isDMMode && (
        state.currentTool === TOOLS.WALL ||
        state.currentTool === TOOLS.WALL_EDIT ||
        state.currentTool === TOOLS.WALL_ERASE
    );
    const isEraseMode = state.isDMMode && state.currentTool === TOOLS.WALL_ERASE;
    const isEditMode = state.isDMMode && state.currentTool === TOOLS.WALL_EDIT;
    const canToggleOpening = state.isDMMode
        ? (state.currentTool === TOOLS.DRAG || state.currentTool === TOOLS.PAN || state.currentTool === TOOLS.OPENING)
        : (state.playerTool === 'move');

    // Keep references to rendered Konva lines so dragging a shared node updates them live
    const wallLineRefs = new Map();    // seg.id -> [outerLine, innerLine, tintLine]
    const openingLineRefs = new Map(); // op.id  -> [baseLine, highlightLine, centerDot]

    // 1. Wall segments
    for (const seg of state.wallSegments) {
        const group = new Konva.Group({ listening: isEraseMode || isEditMode });

        const outer = new Konva.Line({
            points: [seg.x1, seg.y1, seg.x2, seg.y2],
            stroke: 'rgba(15,10,5,0.95)',
            strokeWidth: 10,
            lineCap: 'round',
            lineJoin: 'round',
            hitStrokeWidth: 18
        });
        const inner = new Konva.Line({
            points: [seg.x1, seg.y1, seg.x2, seg.y2],
            stroke: 'rgba(90,78,65,0.95)',
            strokeWidth: 5,
            lineCap: 'round',
            lineJoin: 'round',
            listening: false
        });
        const tint = new Konva.Line({
            points: [seg.x1, seg.y1, seg.x2, seg.y2],
            stroke: 'rgba(239,68,68,0.28)',
            strokeWidth: 10,
            lineCap: 'round',
            visible: isEraseMode,
            listening: false
        });

        group.add(outer, inner, tint);
        wallLineRefs.set(seg.id, { seg, lines: [outer, inner, tint] });

        if (isEraseMode || isEditMode) {
            group.on('mouseenter', () => {
                updateStageCursor(isEraseMode ? 'pointer' : 'default');
                if (isEraseMode) { tint.stroke('rgba(239,68,68,0.6)'); wallsLayer.batchDraw(); }
            });
            group.on('mouseleave', () => {
                updateStageCursor();
                if (isEraseMode) { tint.stroke('rgba(239,68,68,0.28)'); wallsLayer.batchDraw(); }
            });
            group.on('click tap', (e) => {
                if (!isEraseMode) return;
                e.cancelBubble = true;
                state.wallSegments = state.wallSegments.filter(w => w.id !== seg.id);
                invalidateLOSCache();
                pushHistory();
                saveCurrentMap();
                renderFog();
            });
            group.on('contextmenu', (e) => {
                e.evt.preventDefault();
                e.cancelBubble = true;
                state.wallSegments = state.wallSegments.filter(w => w.id !== seg.id);
                invalidateLOSCache();
                pushHistory();
                saveCurrentMap();
                renderFog();
            });
        }

        wallsLayer.add(group);
    }

    // 2. Openings (doors and windows)
    for (const op of state.openingSegments) {
        const group = new Konva.Group({ listening: canToggleOpening || isEraseMode || isEditMode });

        const baseColor = op.isDoor
            ? (op.isOpen ? 'rgba(34,197,94,0.95)' : 'rgba(180,83,9,0.95)')
            : (op.isOpen ? 'rgba(147,210,255,0.95)' : 'rgba(100,150,180,0.7)');
        const edgeColor = op.isOpen
            ? (op.isDoor ? 'rgba(134,239,172,0.7)' : 'rgba(186,230,253,0.7)')
            : (op.isDoor ? 'rgba(251,191,36,0.85)' : 'rgba(148,163,184,0.5)');
        const dash = op.isDoor ? undefined : [4 * inv, 3 * inv];

        const base = new Konva.Line({
            points: [op.x1, op.y1, op.x2, op.y2],
            stroke: baseColor,
            strokeWidth: op.isDoor ? 8 : 5,
            lineCap: 'round',
            dash,
            hitStrokeWidth: 20
        });
        const highlight = new Konva.Line({
            points: [op.x1, op.y1, op.x2, op.y2],
            stroke: edgeColor,
            strokeWidth: op.isDoor ? 3 : 2,
            lineCap: 'round',
            dash,
            listening: false
        });
        const dot = new Konva.Circle({
            x: (op.x1 + op.x2) / 2,
            y: (op.y1 + op.y2) / 2,
            radius: Math.max(3, 5 * inv),
            fill: op.isOpen
                ? (op.isDoor ? 'rgba(34,197,94,0.95)' : 'rgba(147,210,255,0.95)')
                : (op.isDoor ? 'rgba(251,191,36,0.95)' : 'rgba(148,163,184,0.75)'),
            listening: false
        });
        const eraseTint = new Konva.Line({
            points: [op.x1, op.y1, op.x2, op.y2],
            stroke: 'rgba(239,68,68,0.35)',
            strokeWidth: 10,
            lineCap: 'round',
            visible: isEraseMode,
            listening: false
        });

        group.add(base, highlight, dot, eraseTint);
        openingLineRefs.set(op.id, { op, base, highlight, dot, eraseTint });

        group.on('mouseenter', () => {
            if (canToggleOpening || isEraseMode) updateStageCursor('pointer');
            if (isEraseMode) { eraseTint.stroke('rgba(239,68,68,0.65)'); wallsLayer.batchDraw(); }
        });
        group.on('mouseleave', () => {
            updateStageCursor();
            if (isEraseMode) { eraseTint.stroke('rgba(239,68,68,0.35)'); wallsLayer.batchDraw(); }
        });
        group.on('click tap', (e) => {
            if (e.evt.button === 2) return;
            e.cancelBubble = true;
            if (isEraseMode) {
                state.openingSegments = state.openingSegments.filter(o => o.id !== op.id);
            } else if (canToggleOpening) {
                op.isOpen = !op.isOpen;
            } else {
                return;
            }
            invalidateLOSCache();
            pushHistory();
            saveCurrentMap();
            renderFog();
        });
        group.on('contextmenu', (e) => {
            if (!isEraseMode && !isEditMode) return;
            e.evt.preventDefault();
            e.cancelBubble = true;
            state.openingSegments = state.openingSegments.filter(o => o.id !== op.id);
            invalidateLOSCache();
            pushHistory();
            saveCurrentMap();
            renderFog();
        });

        wallsLayer.add(group);
    }

    // 3. Deduplicated shared joint handles (draggable in WALL_EDIT mode!)
    if (isWallMode) {
        const TOL = 1.5;
        const joints = [];
        const addJoint = (x, y) => {
            const existing = joints.find(j => Math.hypot(j.x - x, j.y - y) < TOL);
            if (!existing) joints.push({ x, y });
        };
        for (const seg of state.wallSegments) { addJoint(seg.x1, seg.y1); addJoint(seg.x2, seg.y2); }
        for (const op of state.openingSegments) { addJoint(op.x1, op.y1); addJoint(op.x2, op.y2); }

        const snapRing = new Konva.Circle({
            radius: (WALL_NODE_RADIUS + 5) * inv,
            stroke: '#e879f9',
            strokeWidth: 2 * inv,
            visible: false,
            listening: false
        });
        wallsLayer.add(snapRing);

        for (const joint of joints) {
            let currentX = joint.x;
            let currentY = joint.y;
            let linked = [];

            const handle = new Konva.Circle({
                x: joint.x,
                y: joint.y,
                radius: WALL_NODE_RADIUS * inv,
                fill: 'rgba(255,255,255,0.8)',
                stroke: '#92400e',
                strokeWidth: 1.5 * inv,
                draggable: isEditMode,
                listening: isEditMode
            });

            if (isEditMode) {
                handle.on('mouseenter', () => {
                    handle.fill('#facc15');
                    updateStageCursor('move');
                    wallsLayer.batchDraw();
                });
                handle.on('mouseleave', () => {
                    if (!state.activeKonvaDrag) {
                        handle.fill('rgba(255,255,255,0.8)');
                        updateStageCursor();
                        wallsLayer.batchDraw();
                    }
                });
                handle.on('dragstart', (e) => {
                    e.cancelBubble = true;
                    state.activeKonvaDrag = true;
                    handle.fill('#facc15');
                    // Capture all wall & opening endpoints sharing this joint
                    linked = [];
                    for (const entry of wallLineRefs.values()) {
                        const s = entry.seg;
                        if (Math.hypot(s.x1 - currentX, s.y1 - currentY) < TOL) linked.push({ type: 'wall', entry, ep: 'start' });
                        if (Math.hypot(s.x2 - currentX, s.y2 - currentY) < TOL) linked.push({ type: 'wall', entry, ep: 'end' });
                    }
                    for (const entry of openingLineRefs.values()) {
                        const o = entry.op;
                        if (Math.hypot(o.x1 - currentX, o.y1 - currentY) < TOL) linked.push({ type: 'opening', entry, ep: 'start' });
                        if (Math.hypot(o.x2 - currentX, o.y2 - currentY) < TOL) linked.push({ type: 'opening', entry, ep: 'end' });
                    }
                });
                handle.on('dragmove', () => {
                    const pos = { x: handle.x(), y: handle.y() };
                    // Find nearest non-linked endpoint to snap to
                    const r = WALL_SNAP_RADIUS * inv;
                    let best = null, bestDist = r;
                    const linkedSet = new Set(linked.map(l => (l.type === 'wall' ? l.entry.seg.id : l.entry.op.id) + ':' + l.ep));
                    const checkSeg = (s, type) => {
                        for (const [ep, px, py] of [['start', s.x1, s.y1], ['end', s.x2, s.y2]]) {
                            if (linkedSet.has(s.id + ':' + ep)) continue;
                            const d = Math.hypot(pos.x - px, pos.y - py);
                            if (d < bestDist) { bestDist = d; best = { x: px, y: py }; }
                        }
                    };
                    for (const s of state.wallSegments) checkSeg(s, 'wall');
                    for (const o of state.openingSegments) checkSeg(o, 'opening');

                    const tx = best ? best.x : pos.x;
                    const ty = best ? best.y : pos.y;
                    if (best) {
                        handle.position({ x: tx, y: ty });
                        snapRing.position({ x: tx, y: ty });
                        snapRing.visible(true);
                    } else {
                        snapRing.visible(false);
                    }

                    currentX = tx;
                    currentY = ty;

                    for (const item of linked) {
                        if (item.type === 'wall') {
                            const s = item.entry.seg;
                            if (item.ep === 'start') { s.x1 = tx; s.y1 = ty; }
                            else { s.x2 = tx; s.y2 = ty; }
                            item.entry.lines.forEach(ln => ln.points([s.x1, s.y1, s.x2, s.y2]));
                        } else {
                            const o = item.entry.op;
                            if (item.ep === 'start') { o.x1 = tx; o.y1 = ty; }
                            else { o.x2 = tx; o.y2 = ty; }
                            item.entry.base.points([o.x1, o.y1, o.x2, o.y2]);
                            item.entry.highlight.points([o.x1, o.y1, o.x2, o.y2]);
                            item.entry.eraseTint.points([o.x1, o.y1, o.x2, o.y2]);
                            item.entry.dot.position({ x: (o.x1 + o.x2) / 2, y: (o.y1 + o.y2) / 2 });
                        }
                    }
                    wallsLayer.batchDraw();
                });
                handle.on('dragend', () => {
                    state.activeKonvaDrag = false;
                    snapRing.visible(false);
                    updateStageCursor();
                    invalidateLOSCache();
                    pushHistory();
                    saveCurrentMap();
                    renderFog();
                });
            }

            wallsLayer.add(handle);
        }
    }

    // 4. Active wall / door / window drag preview
    if (state.wallDrag.active) {
        const { x1, y1, x2, y2 } = state.wallDrag;
        const previewColor = state.currentTool === TOOLS.OPENING
            ? (state._openingIsDoor ? 'rgba(251,191,36,0.95)' : 'rgba(147,210,255,0.95)')
            : 'rgba(34,211,238,0.85)';

        wallsLayer.add(new Konva.Line({
            points: [x1, y1, x2, y2],
            stroke: 'rgba(15,10,5,0.75)',
            strokeWidth: 10,
            lineCap: 'round',
            listening: false
        }));
        wallsLayer.add(new Konva.Line({
            points: [x1, y1, x2, y2],
            stroke: previewColor,
            strokeWidth: 5,
            lineCap: 'round',
            listening: false
        }));
        wallsLayer.add(new Konva.Circle({
            x: x1,
            y: y1,
            radius: WALL_NODE_RADIUS * inv,
            fill: state.shiftKey ? '#fbbf24' : '#22d3ee',
            listening: false
        }));
        if (state.shiftKey) {
            wallsLayer.add(new Konva.Circle({
                x: x2,
                y: y2,
                radius: (WALL_NODE_RADIUS + 4) * inv,
                stroke: '#fbbf24',
                strokeWidth: 2 * inv,
                listening: false
            }));
        }
        const endSnap = snapToNearestWallNode({ x: x2, y: y2 });
        if (endSnap) {
            wallsLayer.add(new Konva.Circle({
                x: endSnap.x,
                y: endSnap.y,
                radius: (WALL_NODE_RADIUS + 4) * inv,
                stroke: '#e879f9',
                strokeWidth: 2 * inv,
                listening: false
            }));
        }
    }

    wallsLayer.batchDraw();
}

// ==================== TRANSFORM UPDATE ====================
let transformDirty = false;
let _rulerZoomTimer = null;
function updateTransform() {
    if (transformDirty) return;
    transformDirty = true;
    requestAnimationFrame(() => {
        if (konvaStage) {
            konvaStage.position({ x: state.transform.x, y: state.transform.y });
            konvaStage.scale({ x: state.transform.scale, y: state.transform.scale });
            konvaStage.batchDraw();
        }
        const zoomLbl = $('zoom-level-label');
        if (zoomLbl) zoomLbl.textContent = `${Math.round((state.transform.scale || 1) * 100)}%`;
        updateFantasyFrame();
        transformDirty = false;
        if (state.rulerStart && state.rulerEnd) {
            clearTimeout(_rulerZoomTimer);
            _rulerZoomTimer = setTimeout(() => {
                if (state.rulerStart && state.rulerEnd) drawRuler(state.rulerStart, state.rulerEnd);
            }, 80);
        }
        if (!IS_PLAYER_WINDOW) broadcastState();
    });
}
