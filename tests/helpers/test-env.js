const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

function makeSupabaseStub(session = null) {
  return `
window.supabase = {
  createClient: () => {
    const queryChain = () => {
      const result = { data: null, error: null };
      const chain = {
        select: () => chain,
        insert: () => chain,
        update: () => chain,
        upsert: () => chain,
        delete: () => chain,
        eq: () => chain,
        neq: () => chain,
        in: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => result,
        single: async () => result,
        then: (resolve, reject) => Promise.resolve({ data: [], error: null }).then(resolve, reject),
      };
      return chain;
    };
    return {
      auth: {
        getSession: async () => ({ data: { session: ${JSON.stringify(session)} } }),
        getUser: async () => ({ data: { user: ${JSON.stringify(session ? session.user || null : null)} } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => ({ error: null }),
      },
      from: () => queryChain(),
      rpc: async () => ({ data: null, error: null }),
      storage: {
        from: () => ({
          upload: async () => ({ data: null, error: null }),
          createSignedUrl: async () => ({ data: null, error: null }),
          list: async () => ({ data: [], error: null }),
          remove: async () => ({ data: [], error: null }),
        }),
      },
    };
  }
};
`;
}

const TONE_STUB_BODY = `
(function () {
  function makeSynth() {
    return {
      volume: { value: 0, rampTo() {}, setValueAtTime() {} },
      frequency: { value: 440, rampTo() {}, exponentialRampTo() {}, linearRampTo() {}, setValueAtTime() {} },
      toDestination() { return this; },
      connect() { return this; },
      start() { return this; },
      stop() { return this; },
      triggerAttackRelease() { return this; },
      triggerAttack() { return this; },
      triggerRelease() { return this; },
      dispose() {},
    };
  }
  class SynthBase { constructor() { return makeSynth(); } }
  window.Tone = new Proxy({
    context: { state: 'running' },
    Destination: {},
    start: async () => {},
    now: () => 0,
    Synth: SynthBase,
    PolySynth: SynthBase,
    MembraneSynth: SynthBase,
    NoiseSynth: SynthBase,
    Noise: SynthBase,
    Filter: SynthBase,
    AutoFilter: SynthBase,
    Gain: SynthBase,
    AMSynth: SynthBase,
    FMSynth: SynthBase,
    MetalSynth: SynthBase,
    PluckSynth: SynthBase,
  }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return SynthBase;
    }
  });
})();
`;

const FABRIC_STUB_BODY = `
(function () {
  class FabricObj {
    constructor(opts) { Object.assign(this, opts || {}); }
    set(k, v) {
      if (typeof k === 'object' && k) Object.assign(this, k);
      else if (k) this[k] = v;
      return this;
    }
    getCenterPoint() { return { x: this.left || 0, y: this.top || 0 }; }
    setPositionByOrigin() { return this; }
    setCoords() { return this; }
  }
  class FabricCanvas {
    constructor(id, opts) {
      const el = typeof id === 'string' ? document.getElementById(id) : id;
      this.width = (opts && opts.width) || 600;
      this.height = (opts && opts.height) || 400;
      this._objects = [];
      this.backgroundColor = (opts && opts.backgroundColor) || '#ffffff';
      if (el && el.parentNode) {
        const wrap = document.createElement('div');
        wrap.className = 'canvas-container';
        el.parentNode.insertBefore(wrap, el);
        wrap.appendChild(el);
      }
    }
    on() { return this; }
    off() { return this; }
    add() { this._objects.push(...arguments); return this; }
    remove(o) { this._objects = this._objects.filter((x) => x !== o); return this; }
    clear() { this._objects = []; return this; }
    getObjects() { return this._objects; }
    getActiveObject() { return null; }
    getActiveObjects() { return []; }
    discardActiveObject() { return this; }
    setActiveObject() { return this; }
    setWidth(w) { this.width = w; return this; }
    setHeight(h) { this.height = h; return this; }
    setDimensions(d) { if (d && d.width) this.width = d.width; if (d && d.height) this.height = d.height; return this; }
    getWidth() { return this.width; }
    getHeight() { return this.height; }
    setZoom() { return this; }
    getZoom() { return 1; }
    setBackgroundColor(c, cb) { this.backgroundColor = c; if (cb) cb(); return this; }
    renderAll() { return this; }
    requestRenderAll() { return this; }
    toJSON() { return { objects: [] }; }
    loadFromJSON(j, cb) { if (cb) cb(); return this; }
    toDataURL() { return 'data:image/png;base64,'; }
    calcOffset() { return this; }
  }
  window.fabric = {
    Canvas: FabricCanvas,
    Object: FabricObj,
    Rect: FabricObj,
    Circle: FabricObj,
    Triangle: FabricObj,
    Line: FabricObj,
    IText: FabricObj,
    Textbox: FabricObj,
    Text: FabricObj,
    Group: FabricObj,
    Image: Object.assign(FabricObj, { fromURL: (u, cb) => cb && cb(new FabricObj()) }),
    Point: class Point { constructor(x, y) { this.x = x; this.y = y; } },
  };
})();
`;

const QUILL_STUB_BODY = `
window.Quill = class Quill {
  constructor(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    this.container = el;
    this._listeners = {};
    this._toolbar = document.createElement('div');
    this._toolbar.className = 'ql-toolbar ql-snow';
    this._toolbar.innerHTML = '<span class="ql-formats"><button type="button" class="ql-bold">B</button></span>';
    this.root = document.createElement('div');
    this.root.className = 'ql-editor';
    this.root.contentEditable = 'true';
    this.root.style.minHeight = '100px';
    if (el) {
      if (el.parentNode) el.parentNode.insertBefore(this._toolbar, el);
      el.innerHTML = '';
      el.appendChild(this.root);
    }
    this.root.addEventListener('input', () => {
      const handlers = this._listeners['text-change'] || [];
      for (const fn of handlers) fn({ ops: [] }, { ops: [] }, 'user');
    });
    this._modules = {
      toolbar: { container: this._toolbar, addHandler() {} },
      table: { insertTable() {} },
    };
    this.clipboard = {
      dangerouslyPasteHTML: (html) => { this.root.innerHTML = html || ''; },
      convert: () => ({ ops: [] }),
    };
  }
  getModule(name) { return this._modules[name] || null; }
  on(evt, fn) { (this._listeners[evt] = this._listeners[evt] || []).push(fn); }
  off(evt, fn) {
    if (!this._listeners[evt]) return;
    this._listeners[evt] = this._listeners[evt].filter((h) => h !== fn);
  }
  enable() { this.root.contentEditable = 'true'; }
  disable() { this.root.contentEditable = 'false'; }
  getText() { return (this.root.textContent || '') + '\\n'; }
  getLength() { return this.getText().length; }
  getSelection() { return { index: 0, length: 0 }; }
  setSelection() {}
  setText(text) { this.root.textContent = text || ''; }
  setContents() {}
  updateContents() {}
  getContents() { return { ops: [] }; }
  focus() { this.root.focus(); }
  getBounds() { return { top: 0, left: 0, bottom: 20, right: 20, width: 20, height: 20 }; }
  insertEmbed() {}
  insertText(idx, text) { this.root.textContent = (this.root.textContent || '') + (text || ''); }
  deleteText() {}
  formatText() {}
  formatLine() {}
};
`;

const KONVA_STUB_BODY = `
(function () {
  class KonvaNode {
    constructor(attrs = {}) {
      this.attrs = Object.assign({}, attrs);
      this._listeners = {};
      this._layer = null;
      this.children = [];
    }
    _prop(k, v) {
      if (arguments.length === 1) return this.attrs[k];
      this.attrs[k] = v;
      return this;
    }
    x(v) { return arguments.length ? this._prop('x', v) : (this.attrs.x || 0); }
    y(v) { return arguments.length ? this._prop('y', v) : (this.attrs.y || 0); }
    width(v) { return arguments.length ? this._prop('width', v) : (this.attrs.width || 0); }
    height(v) { return arguments.length ? this._prop('height', v) : (this.attrs.height || 0); }
    scaleX(v) { return arguments.length ? this._prop('scaleX', v) : (this.attrs.scaleX ?? 1); }
    scaleY(v) { return arguments.length ? this._prop('scaleY', v) : (this.attrs.scaleY ?? 1); }
    rotation(v) { return arguments.length ? this._prop('rotation', v) : (this.attrs.rotation || 0); }
    points(v) { return arguments.length ? this._prop('points', v) : (this.attrs.points || []); }
    stroke(v) { return arguments.length ? this._prop('stroke', v) : this.attrs.stroke; }
    strokeWidth(v) { return arguments.length ? this._prop('strokeWidth', v) : this.attrs.strokeWidth; }
    fill(v) { return arguments.length ? this._prop('fill', v) : this.attrs.fill; }
    opacity(v) { return arguments.length ? this._prop('opacity', v) : this.attrs.opacity; }
    dash(v) { return arguments.length ? this._prop('dash', v) : this.attrs.dash; }
    fontSize(v) { return arguments.length ? this._prop('fontSize', v) : this.attrs.fontSize; }
    fontFamily(v) { return arguments.length ? this._prop('fontFamily', v) : this.attrs.fontFamily; }
    text(v) { return arguments.length ? this._prop('text', v) : this.attrs.text; }
    image(v) { return arguments.length ? this._prop('image', v) : this.attrs.image; }
    name(v) { return arguments.length ? this._prop('name', v) : (this.attrs.name || ''); }
    listening(v) { return arguments.length ? this._prop('listening', v) : (this.attrs.listening !== false); }
    draggable(v) { return arguments.length ? this._prop('draggable', v) : !!this.attrs.draggable; }
    position(p) {
      if (!p) return { x: this.x(), y: this.y() };
      this.attrs.x = p.x;
      this.attrs.y = p.y;
      return this;
    }
    scale(s) {
      if (!s) return { x: this.scaleX(), y: this.scaleY() };
      this.attrs.scaleX = s.x;
      this.attrs.scaleY = s.y;
      return this;
    }
    getAttr(k) { return this.attrs[k]; }
    setAttr(k, v) { this.attrs[k] = v; return this; }
    setAttrs(obj) { Object.assign(this.attrs, obj); return this; }
    hasName(n) { return (this.attrs.name || '').split(/\\s+/).includes(n); }
    getClientRect() { return { x: this.x(), y: this.y(), width: this.width(), height: this.height() }; }
    on(evt, fn) {
      String(evt).split(/\\s+/).forEach((name) => {
        (this._listeners[name] = this._listeners[name] || []).push(fn);
      });
      return this;
    }
    off(evt, fn) {
      if (!evt) { this._listeners = {}; return this; }
      String(evt).split(/\\s+/).forEach((name) => {
        if (!this._listeners[name]) return;
        this._listeners[name] = fn ? this._listeners[name].filter((h) => h !== fn) : [];
      });
      return this;
    }
    getLayer() { return this._layer; }
    moveToTop() {}
    moveToBottom() {}
    clone() { return new this.constructor(Object.assign({}, this.attrs)); }
    destroy() {
      if (this._layer && Array.isArray(this._layer.children)) {
        this._layer.children = this._layer.children.filter((c) => c !== this);
      }
      this._listeners = {};
    }
  }
  class KonvaLayer extends KonvaNode {
    add(...nodes) {
      nodes.forEach((node) => {
        if (node) {
          node._layer = this;
          this.children.push(node);
        }
      });
      return this;
    }
    getChildren() { return this.children; }
    find(sel) {
      const cls = sel && sel.startsWith('.') ? sel.slice(1) : sel;
      return this.children.filter((c) => c.hasName(cls));
    }
    findOne(sel) { return this.find(sel)[0] || null; }
    batchDraw() {}
    draw() {}
    clearCache() { return this; }
    destroyChildren() { this.children = []; return this; }
  }
  class KonvaStage extends KonvaLayer {
    constructor(attrs = {}) {
      super(attrs);
      const container = typeof attrs.container === 'string'
        ? document.getElementById(attrs.container)
        : attrs.container;
      const w = attrs.width || 800;
      const h = attrs.height || 600;
      if (container) {
        this._container = container;
        container.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'konvajs-content';
        wrap.style.position = 'relative';
        wrap.style.width = w + 'px';
        wrap.style.height = h + 'px';
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        canvas.style.display = 'block';
        wrap.appendChild(canvas);
        container.appendChild(wrap);
        this._canvas = canvas;
        this._wrap = wrap;
      }
    }
    width(v) {
      if (!arguments.length) return this.attrs.width || 0;
      this.attrs.width = v;
      if (this._wrap) this._wrap.style.width = v + 'px';
      if (this._canvas) { this._canvas.width = v; this._canvas.style.width = v + 'px'; }
      return this;
    }
    height(v) {
      if (!arguments.length) return this.attrs.height || 0;
      this.attrs.height = v;
      if (this._wrap) this._wrap.style.height = v + 'px';
      if (this._canvas) { this._canvas.height = v; this._canvas.style.height = v + 'px'; }
      return this;
    }
    size(s) {
      if (!s) return { width: this.width(), height: this.height() };
      if (s.width != null) this.width(s.width);
      if (s.height != null) this.height(s.height);
      return this;
    }
    container() { return this._container || null; }
    getPointerPosition() { return { x: 0, y: 0 }; }
    getAbsoluteTransform() {
      const t = { copy: () => t, invert: () => t, point: (p) => p };
      return t;
    }
    toDataURL() { return '${TINY_PNG_DATA_URL}'; }
  }
  class KonvaTransformer extends KonvaNode {
    constructor(attrs = {}) { super(attrs); this._nodes = []; }
    nodes(arr) {
      if (!arguments.length) return this._nodes;
      this._nodes = Array.isArray(arr) ? arr : [];
      return this;
    }
  }
  window.Konva = {
    Node: KonvaNode,
    Stage: KonvaStage,
    Layer: KonvaLayer,
    Transformer: KonvaTransformer,
    Group: class Group extends KonvaLayer {},
    Line: class Line extends KonvaNode {},
    Arrow: class Arrow extends KonvaNode {},
    Rect: class Rect extends KonvaNode {},
    Ellipse: class Ellipse extends KonvaNode {},
    Circle: class Circle extends KonvaNode {},
    Text: class Text extends KonvaNode {},
    Image: class Image extends KonvaNode {},
    Shape: class Shape extends KonvaNode {},
    Star: class Star extends KonvaNode {},
    Arc: class Arc extends KonvaNode {},
    Label: class Label extends KonvaLayer {},
    Tag: class Tag extends KonvaNode {},
    Animation: class Animation {
      constructor(fn, layer) { this._fn = fn; this._layer = layer; }
      start() {
        if (this._fn) { try { this._fn({ time: 1e9, timeDiff: 16 }); } catch (e) {} }
        return this;
      }
      stop() { return this; }
    },
  };
})();
`;

async function setupTestEnv(target, options = {}) {
  const {
    sandbox = true,
    stubPrint = true,
    reducedMotion = true,
    storage = null,
    clearStorage = false,
    stubExternal = true,
    supabaseSession = null,
    customRoute = null,
  } = options;

  if (reducedMotion && typeof target.emulateMedia === 'function') {
    await target.emulateMedia({ reducedMotion: 'reduce' });
  }

  await target.addInitScript(({ sandbox, stubPrint, storage, clearStorage }) => {
    if (clearStorage) {
      localStorage.clear();
    }
    if (sandbox) {
      localStorage.setItem('kk_mode', 'sandbox');
    }
    if (storage) {
      for (const [key, val] of Object.entries(storage)) {
        if (val === null || val === undefined) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val));
        }
      }
    }
    if (stubPrint) {
      window.print = () => {};
    }
  }, { sandbox, stubPrint, storage, clearStorage });

  if (stubExternal) {
    await target.route(/^https:\/\//, async (route) => {
      const url = route.request().url();
      if (customRoute) {
        const handled = await customRoute(route, url);
        if (handled) return;
      }

      if (
        url.includes('fonts.googleapis.com') ||
        url.includes('fonts.gstatic.com') ||
        /\.css(\?|$)/i.test(url)
      ) {
        return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      }

      if (
        url.includes('transparenttextures.com') ||
        /\.(png|jpe?g|webp|gif|svg|ico)(\?|$)/i.test(url)
      ) {
        return route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG_BUFFER });
      }

      if (url.includes('dictionaryapi.dev')) {
        return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      }

      if (url.includes('supabase-js')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: makeSupabaseStub(supabaseSession),
        });
      }

      if (url.includes('lucide')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.lucide = { createIcons: () => {} };',
        });
      }

      if (url.includes('canvas-confetti')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.confetti = Object.assign(() => {}, { create: () => () => {}, reset: () => {} });',
        });
      }

      if (url.includes('browser-image-compression')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.imageCompression = async (file) => file;',
        });
      }

      if (/tone(\.min)?\.js/i.test(url) || url.includes('tone@')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: TONE_STUB_BODY,
        });
      }

      if (/sortablejs|Sortable/i.test(url)) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.Sortable = class Sortable { static create() { return new Sortable(); } destroy() {} option() {} };',
        });
      }

      if (url.includes('chart.js')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.Chart = class Chart { constructor() {} destroy() {} update() {} resize() {} };',
        });
      }

      if (url.includes('fabric')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: FABRIC_STUB_BODY,
        });
      }

      if (url.includes('quill')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: QUILL_STUB_BODY,
        });
      }

      if (url.includes('konva')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: KONVA_STUB_BODY,
        });
      }

      if (/pdf(\.min)?\.js/i.test(url)) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ numPages: 0 }) }) };',
        });
      }

      if (url.includes('pdf-lib')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.PDFLib = { PDFDocument: { create: async () => ({}), load: async () => ({}) } };',
        });
      }

      if (url.includes('jszip')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.JSZip = class JSZip { file() {} async generateAsync() { return new Blob(); } };',
        });
      }

      if (url.includes('jspdf')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.jspdf = { jsPDF: class jsPDF { save() {} } };',
        });
      }

      if (url.includes('html2canvas')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'window.html2canvas = async () => document.createElement("canvas");',
        });
      }

      if (url.includes('emoji-picker-element')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'if (!customElements.get("emoji-picker")) customElements.define("emoji-picker", class extends HTMLElement {});',
        });
      }

      if (url.includes('auto-animate')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: 'export default function autoAnimate() { return { destroy() {}, disable() {}, enable() {}, isEnabled: () => true }; }',
        });
      }

      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    });
  }
}

function trackErrors(page, { ignoreLocalPaths = ['/favicon.ico'] } = {}) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedLocalRequests = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    const url = res.url();
    if (!url.startsWith('http://localhost:4173') || res.status() < 400) return;
    try {
      const pathname = new URL(url).pathname;
      if (ignoreLocalPaths.includes(pathname)) return;
    } catch (_) {}
    failedLocalRequests.push(`${res.status()} ${url}`);
  });

  return {
    pageErrors,
    consoleErrors,
    failedLocalRequests,
    assertClean(expect, { console = false, local404 = true } = {}) {
      expect(pageErrors).toEqual([]);
      if (local404) expect(failedLocalRequests).toEqual([]);
      if (console) expect(consoleErrors).toEqual([]);
    },
  };
}

async function assertModernGameChrome(page, expect, { themeBtn, themeKey, restoreLight = true } = {}) {
  const layoutInfo = await page.evaluate(() => ({
    hasThemeApi: Boolean(window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function'),
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(layoutInfo.hasThemeApi).toBe(true);
  expect(layoutInfo.scrollWidth).toBeLessThanOrEqual(layoutInfo.innerWidth + 4);

  await expect(page.locator('a[href*="index.html"]:not(#kk-standalone-bar a):not([href*="/printables/"]):not(nav[aria-label*="version"] a):not(#webgl-fallback a)')).toHaveCount(0);

  if (themeBtn && themeKey) {
    await page.click(themeBtn);
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await page.evaluate((k) => localStorage.getItem(k), themeKey)).toBe('dark');
    if (restoreLight) {
      await page.click(themeBtn);
      await expect(page.locator('html')).not.toHaveClass(/dark/);
    }
  }
}

module.exports = {
  TINY_PNG_DATA_URL,
  TINY_PNG_BUFFER,
  setupTestEnv,
  trackErrors,
  assertModernGameChrome,
};
