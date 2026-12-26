/**
 * Story Dice 3D — High-DPI Canvas2D Die Face Renderer
 * Draws crisp Lucide vector AST nodes directly onto 512x512 CanvasTextures:
 *   - Zero external SVG/image CORS issues
 *   - Razor-sharp vector strokes at any zoom level
 *   - Category border frame, corner dot pips, optional uppercase word label
 */
import * as THREE from 'three';

function kebabToPascal(str) {
  return String(str || '')
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
}

function getLucideIconNodes(name) {
  const icons = window.lucide && window.lucide.icons;
  if (!icons) return null;
  const raw = String(name || 'sparkles');
  return icons[kebabToPascal(raw)] || icons[raw] || icons.Sparkles || icons.sparkles || null;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawSvgNode(ctx, node) {
  if (!Array.isArray(node) || node.length < 2) return;
  const [tag, attrs = {}] = node;
  const num = (k, d = 0) => (attrs[k] !== undefined ? Number(attrs[k]) : d);

  if (tag === 'path' && attrs.d) {
    try {
      const p = new Path2D(attrs.d);
      ctx.stroke(p);
    } catch {
      // ignore unsupported path syntax
    }
    return;
  }
  if (tag === 'circle') {
    ctx.beginPath();
    ctx.arc(num('cx'), num('cy'), num('r'), 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  if (tag === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  if (tag === 'rect') {
    const x = num('x');
    const y = num('y');
    const w = num('width');
    const h = num('height');
    const rx = num('rx', num('ry', 0));
    if (rx > 0) roundRectPath(ctx, x, y, w, h, rx);
    else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
    }
    ctx.stroke();
    return;
  }
  if (tag === 'line') {
    ctx.beginPath();
    ctx.moveTo(num('x1'), num('y1'));
    ctx.lineTo(num('x2'), num('y2'));
    ctx.stroke();
    return;
  }
  if ((tag === 'polyline' || tag === 'polygon') && attrs.points) {
    const pts = String(attrs.points)
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    if (pts.length >= 4) {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      if (tag === 'polygon') ctx.closePath();
      ctx.stroke();
    }
  }
}

function drawLucideIcon(ctx, iconName, cx, cy, size, color, strokeWidth = 2.15) {
  const nodes = getLucideIconNodes(iconName);
  if (!nodes || !Array.isArray(nodes)) return false;

  ctx.save();
  const scale = size / 24;
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  nodes.forEach((n) => drawSvgNode(ctx, n));
  ctx.restore();
  return true;
}

function fitText(ctx, text, maxWidth, baseSize, minSize = 26) {
  let sz = baseSize;
  const upper = String(text || '').toUpperCase();
  while (sz > minSize) {
    ctx.font = `700 ${sz}px "Fredoka", "Nunito", system-ui, sans-serif`;
    if (ctx.measureText(upper).width <= maxWidth) break;
    sz -= 3;
  }
  return { upper, fontSize: sz };
}

export function renderDieFaceCanvas(item, category, style, { showLabels = true, locked = false, size = 512 } = {}) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Outer transparent/matched backdrop
  ctx.fillStyle = style.faceBg || '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  // Crisp subtle tinted outer frame
  const pad = 16;
  const inner = size - pad * 2;
  roundRectPath(ctx, pad, pad, inner, inner, 68);
  ctx.fillStyle = category.tint || '#F1F5F9';
  ctx.fill();

  // Inner bright white card for crisp icon pop
  const pad2 = 34;
  roundRectPath(ctx, pad2, pad2, size - pad2 * 2, size - pad2 * 2, 54);
  ctx.fillStyle = style.faceBg || '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = style.faceBorderFromCategory ? category.color : style.edgeColor;
  ctx.stroke();

  // Soft category corner dots for instant recognition
  const dotR = 11;
  const dotOffset = 66;
  ctx.fillStyle = category.color;
  ctx.beginPath();
  ctx.arc(dotOffset, dotOffset, dotR, 0, Math.PI * 2);
  ctx.arc(size - dotOffset, dotOffset, dotR, 0, Math.PI * 2);
  ctx.fill();

  // Category short pill at top
  ctx.fillStyle = category.tint;
  const pillW = 148;
  const pillH = 38;
  roundRectPath(ctx, (size - pillW) / 2, 49, pillW, pillH, 19);
  ctx.fill();
  ctx.font = `700 22px "Fredoka", "Nunito", system-ui, sans-serif`;
  ctx.fillStyle = category.ink || '#2E3A63';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((category.short || 'WILD').toUpperCase(), size / 2, 69);

  // Crisp Lucide Vector Icon
  const iconSize = showLabels ? 215 : 275;
  const iconY = showLabels ? size * 0.455 : size * 0.54;
  const drewIcon = drawLucideIcon(ctx, item.icon, size / 2, iconY, iconSize, category.ink || category.color, 2.25);

  if (!drewIcon) {
    // Clean geometric monogram fallback
    const ch = String(item.label || '?').charAt(0).toUpperCase();
    ctx.font = `700 ${showLabels ? 160 : 210}px "Fredoka", system-ui, sans-serif`;
    ctx.fillStyle = category.ink || category.color;
    ctx.fillText(ch, size / 2, iconY + 6);
  }

  // Bold Story Word Label
  if (showLabels) {
    const labelStr = item.label || 'Story';
    const { upper, fontSize } = fitText(ctx, labelStr, size - 110, 56, 26);
    ctx.font = `700 ${fontSize}px "Fredoka", "Nunito", system-ui, sans-serif`;
    ctx.fillStyle = style.inkColor || '#2E3A63';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(upper, size / 2, size - 96);
  }

  // Optional subtle golden corner lock indicator baked on die face
  if (locked) {
    ctx.save();
    roundRectPath(ctx, size - 96, size - 96, 60, 60, 18);
    ctx.fillStyle = '#F7D154';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#4B5B8F';
    ctx.stroke();
    drawLucideIcon(ctx, 'lock', size - 66, size - 66, 34, '#2E3A63', 2.5);
    ctx.restore();
  }

  return c;
}

export function createDieFaceTexture(item, category, style, opts) {
  const canvas = renderDieFaceCanvas(item, category, style, opts);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
