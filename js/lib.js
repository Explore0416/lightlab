/* =========================================================
   界面与画布工具库
   ========================================================= */
import { TAU } from './physics.js';

export const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
export const MONO = '"SFMono-Regular", ui-monospace, Menlo, Consolas, monospace';

let uid = 0;
export const nextId = (p = 'id') => `${p}-${++uid}`;

export function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

export function fmt(v, digits = 1) {
  if (!isFinite(v)) return '∞';
  return Number(v).toFixed(digits);
}

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** 可取消的数值补间，用于自动对焦 / 预设的平滑过渡 */
export function tween({ from = 0, to = 1, duration = 520, ease = easeInOutCubic, onUpdate, onComplete }) {
  const start = performance.now();
  let raf = 0;
  let cancelled = false;
  const step = (now) => {
    if (cancelled) return;
    const p = Math.min(1, (now - start) / Math.max(1, duration));
    const value = from + (to - from) * ease(p);
    onUpdate?.(value, p);
    if (p < 1) raf = requestAnimationFrame(step);
    else onComplete?.();
  };
  raf = requestAnimationFrame(step);
  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
  };
}

export function withAlpha(color, a) {
  if (!color) return `rgba(255,255,255,${a})`;
  if (color.startsWith('#')) {
    let h = color.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  if (color.startsWith('rgb(')) return color.replace('rgb(', 'rgba(').replace(')', `, ${a})`);
  return color;
}

/* ------------------------- 画布基座 ------------------------- */
const patternCache = new WeakMap();
function gridPattern(ctx) {
  let p = patternCache.get(ctx);
  if (p) return p;
  const c = document.createElement('canvas');
  c.width = 26;
  c.height = 26;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(210, 185, 145, 0.095)';
  g.beginPath();
  g.arc(1.5, 1.5, 1.15, 0, TAU);
  g.fill();
  p = ctx.createPattern(c, 'repeat');
  patternCache.set(ctx, p);
  return p;
}

export function stageBase(ctx, w, h, { grid = true } = {}) {
  const g = ctx.createRadialGradient(w * 0.5, -h * 0.22, 0, w * 0.5, h * 0.44, Math.max(w, h) * 0.96);
  g.addColorStop(0, '#15110b');
  g.addColorStop(0.55, '#0a0806');
  g.addColorStop(1, '#040302');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (grid) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = gridPattern(ctx);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ------------------------- 画布标注 ------------------------- */
export function drawPill(ctx, text, x, y, opts = {}) {
  const {
    color = '#e7decd',
    bg = 'rgba(10, 8, 6, 0.84)',
    border = 'rgba(200, 167, 106, 0.18)',
    size = 10.5,
    align = 'center',
    baseline = 'middle',
    padX = 6.5,
    padY = 3.5,
    radius = 6,
  } = opts;
  if (!text) return;
  ctx.save();
  ctx.font = `${size}px ${opts.font || FONT}`;
  const tw = ctx.measureText(text).width;
  const th = size * 1.15;
  const bw = tw + padX * 2;
  const bh = th + padY * 2;
  let bx = x - bw / 2;
  let by = y - bh / 2;
  if (align === 'left') bx = x;
  if (align === 'right') bx = x - bw;
  if (baseline === 'top') by = y;
  if (baseline === 'bottom') by = y - bh;
  roundRectPath(ctx, bx, by, bw, bh, radius);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.4);
  ctx.restore();
}

export function drawAngleArc(ctx, cx, cy, r, a1, a2, opts = {}) {
  let delta = a2 - a1;
  while (delta > Math.PI) delta -= TAU;
  while (delta < -Math.PI) delta += TAU;
  const color = opts.color || '#ffd166';
  ctx.save();
  ctx.strokeStyle = withAlpha(color, opts.alpha ?? 0.8);
  ctx.lineWidth = opts.width ?? 1.3;
  if (opts.dash) ctx.setLineDash(opts.dash);
  ctx.beginPath();
  ctx.arc(cx, cy, r, a1, a1 + delta, delta < 0);
  ctx.stroke();
  ctx.setLineDash([]);
  // 端点小刻度
  for (const a of [a1, a1 + delta]) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.lineTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
    ctx.stroke();
  }
  ctx.restore();
  if (opts.label) {
    const mid = a1 + delta / 2;
    const lr = r + (opts.labelOffset ?? 21);
    drawPill(ctx, opts.label, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr, {
      color,
      size: opts.size ?? 10.5,
      border: withAlpha(color, 0.26),
      bg: 'rgba(10, 8, 6, 0.86)',
    });
  }
}

export function drawHandle(ctx, x, y, opts = {}) {
  const { color = '#c8a76a', hover = false, t = 0, size = 5.6 } = opts;
  const pulse = 1 + Math.sin(t * 2.4) * 0.07;
  const R = size * 3.4 * (hover ? 1.35 : 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, 0, x, y, R);
  halo.addColorStop(0, withAlpha(color, 0.5));
  halo.addColorStop(0.4, withAlpha(color, 0.16));
  halo.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, size * pulse * (hover ? 1.25 : 1), 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.88)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, size * pulse * (hover ? 1.25 : 1), 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(color, hover ? 0.75 : 0.32);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, size * 2.3 * (hover ? 1.14 : 1), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawBulb(ctx, x, y, opts = {}) {
  const { color = '#ffd479', t = 0, radius = 5.4, hover = false, intensity = 1 } = opts;
  const R = radius * 8;
  const breathe = 1 + Math.sin(t * 1.8) * 0.035;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R * breathe);
  g.addColorStop(0, withAlpha(color, 0.75 * intensity));
  g.addColorStop(0.16, withAlpha(color, 0.32 * intensity));
  g.addColorStop(0.48, withAlpha(color, 0.07 * intensity));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R * breathe, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, 0.2 * intensity);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - R * 0.55, y);
  ctx.lineTo(x + R * 0.55, y);
  ctx.moveTo(x, y - R * 0.55);
  ctx.lineTo(x, y + R * 0.55);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fffaf0';
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = withAlpha(color, hover ? 0.85 : 0.4);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, radius * 3.1 * (hover ? 1.15 : 1), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawEye(ctx, x, y, opts = {}) {
  const { color = '#8fa99d', hover = false, rotate = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = withAlpha(color, 0.9);
  ctx.lineWidth = 1.6;
  ctx.fillStyle = 'rgba(5, 11, 20, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-17, 0);
  ctx.quadraticCurveTo(0, -13.5, 17, 0);
  ctx.quadraticCurveTo(0, 13.5, -17, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = withAlpha(color, 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, 5.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#06101c';
  ctx.beginPath();
  ctx.arc(0, 0, 2.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath();
  ctx.arc(1.7, -1.9, 1.05, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, hover ? 0.7 : 0.28);
  ctx.setLineDash([2, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawArrowHead(ctx, x, y, angle, size = 6.5, color = '#ffd166', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.78, size * 0.58);
  ctx.lineTo(-size * 0.34, 0);
  ctx.lineTo(-size * 0.78, -size * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawRay(ctx, pts, opts = {}) {
  if (!pts || pts.length < 2) return;
  const {
    color = '#ffd166',
    width = 1.8,
    glow = 14,
    alpha = 1,
    dash = null,
    arrows = true,
    arrowSize = 6,
    arrowAt = 0.56,
    arrowStart = 0,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  if (dash) ctx.setLineDash(dash);
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(0.75, width * 0.5);
  ctx.strokeStyle = withAlpha(color, 0.95);
  ctx.stroke();
  ctx.setLineDash([]);
  if (arrows) {
    for (let i = 0; i < pts.length - 1; i++) {
      if (i < arrowStart) continue;
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy);
      if (l < 30) continue;
      const f = arrowAt;
      drawArrowHead(ctx, a.x + dx * f, a.y + dy * f, Math.atan2(dy, dx), arrowSize, color, alpha * 0.95);
    }
  }
  ctx.restore();
}

export function drawArrowGlyph(ctx, x, baseY, height, opts = {}) {
  const { color = '#ffd166', dashed = false, alpha = 1, glow = 12, width = 3.4 } = opts;
  const tipY = baseY - height;
  const dir = Math.sign(height) || 1;
  const head = Math.min(15, Math.abs(height) * 0.36, 15);
  const shaftEnd = tipY + dir * head * 0.92;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  if (dashed) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, shaftEnd);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x, tipY);
  ctx.lineTo(x - head * 0.48, tipY + dir * head);
  ctx.lineTo(x + head * 0.48, tipY + dir * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function dimensionLine(ctx, x1, y1, x2, y2, opts = {}) {
  const { color = '#7d8faf', label = '', offset = 0, size = 10 } = opts;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const ax = x1 + nx * offset;
  const ay = y1 + ny * offset;
  const bx = x2 + nx * offset;
  const by = y2 + ny * offset;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(ax, ay);
  ctx.moveTo(x2, y2);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  const ang = Math.atan2(by - ay, bx - ax);
  ctx.globalAlpha = 0.9;
  drawArrowHead(ctx, bx, by, ang, 5, color, 0.8);
  drawArrowHead(ctx, ax, ay, ang + Math.PI, 5, color, 0.8);
  ctx.restore();
  if (label) {
    drawPill(ctx, label, (ax + bx) / 2 + nx * 11, (ay + by) / 2 + ny * 11, {
      color,
      size,
      bg: 'rgba(4,8,15,.85)',
      border: 'rgba(125,143,175,.25)',
    });
  }
}

/* ------------------------- 舞台 ------------------------- */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.drawFn = null;
    this.onResizeCb = null;
    this.dead = false;
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this._loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this._loop);
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.onResizeCb?.(w, h);
  }
  loop(ts) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this._loop);
    if (document.hidden) return;
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (cw && ch && (Math.abs(cw - this.w) > 1 || Math.abs(ch - this.h) > 1)) this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.drawFn) this.drawFn(ctx, this.w, this.h, (ts || 0) / 1000);
  }
  setDraw(fn) {
    this.drawFn = fn;
  }
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
  }
}

/* ------------------------- 拖拽绑定 ------------------------- */
export function bindDrag(canvas, getHandles, onDrag, onHover) {
  let active = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pick = (x, y) => {
    let best = null;
    for (const h of getHandles()) {
      const d = Math.hypot(x - h.x, y - h.y);
      const r = h.r || 24;
      if (d <= r && (!best || d < best.d)) best = { id: h.id, d };
    }
    return best ? best.id : null;
  };
  const down = (e) => {
    const p = pos(e);
    const id = pick(p.x, p.y);
    if (!id) return;
    e.preventDefault();
    active = id;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    canvas.style.cursor = 'grabbing';
    onDrag(id, p.x, p.y, 'start');
  };
  const move = (e) => {
    const p = pos(e);
    if (active) {
      e.preventDefault();
      onDrag(active, p.x, p.y, 'move');
    } else {
      const id = pick(p.x, p.y);
      canvas.style.cursor = id ? 'grab' : 'default';
      onHover?.(id, p.x, p.y);
    }
  };
  const up = (e) => {
    if (!active) return;
    const p = pos(e);
    const id = active;
    active = null;
    try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    canvas.style.cursor = 'grab';
    onDrag(id, p.x, p.y, 'end');
  };
  const leave = () => {
    if (!active) {
      canvas.style.cursor = 'default';
      onHover?.(null);
    }
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', leave);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('pointerleave', leave);
  };
}

/* ------------------------- 控件 ------------------------- */
export function hintCard(text) {
  const card = el('div', 'ctrl-card hint');
  card.innerHTML = `
    <span class="hint-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="14" height="14">
        <path d="M9 11V6.2a1.6 1.6 0 0 1 3.2 0V11"/>
        <path d="M12.2 11V5.4a1.6 1.6 0 0 1 3.2 0V11"/>
        <path d="M15.4 11V7.2a1.6 1.6 0 0 1 3.2 0v6.2a5.6 5.6 0 0 1-5.6 5.6h-1.2a5 5 0 0 1-3.9-1.9l-3.3-4.2a1.55 1.55 0 0 1 2.3-2.1L9 13.4"/>
      </svg>
    </span>
    <p>${text}</p>`;
  return card;
}

export function controlCard(title, tag) {
  const card = el('div', 'ctrl-card');
  const head = el('div', 'ctrl-title', title);
  if (tag) head.appendChild(el('span', 'tag', tag));
  card.appendChild(head);
  const body = el('div', 'ctrl-stack');
  card.appendChild(body);
  return { el: card, body };
}

export function slider({ label, min, max, step = 1, value, unit = '', digits = 0, format, onInput, accent = '' }) {
  const wrap = el('div', 'slider-row');
  if (accent) wrap.classList.add(accent);
  const head = el('div', 'slider-head');
  const name = el('span', 'slider-name', label);
  const val = el('span', 'slider-val');
  head.append(name, val);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;
  input.setAttribute('aria-label', label);
  const render = (v) => {
    const p = ((v - min) / ((max - min) || 1)) * 100;
    input.style.setProperty('--p', `${p.toFixed(2)}%`);
    val.innerHTML = format ? format(v) : `${Number(v).toFixed(digits)}${unit ? `<small>${unit}</small>` : ''}`;
  };
  input.addEventListener('input', () => {
    const v = Number(input.value);
    render(v);
    onInput?.(v);
  });
  render(Number(value));
  wrap.append(head, input);
  return {
    el: wrap,
    input,
    get value() { return Number(input.value); },
    set(v) {
      input.value = v;
      render(v);
    },
  };
}

export function segmented({ label, options, value, onChange }) {
  const wrap = el('div', 'seg-row');
  if (label) wrap.appendChild(el('span', 'slider-name', label));
  const bar = el('div', 'seg');
  const buttons = [];
  let current = value;
  options.forEach((opt) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = opt.label;
    b.addEventListener('click', () => {
      if (current === opt.value) return;
      current = opt.value;
      buttons.forEach((x) => x.classList.toggle('active', x.dataset.v === String(current)));
      onChange?.(current);
    });
    b.dataset.v = String(opt.value);
    if (opt.value === value) b.classList.add('active');
    buttons.push(b);
    bar.appendChild(b);
  });
  wrap.appendChild(bar);
  return {
    el: wrap,
    get value() { return current; },
    set(v) {
      current = v;
      buttons.forEach((x) => x.classList.toggle('active', x.dataset.v === String(v)));
    },
  };
}

export function readout(items) {
  const grid = el('div', 'readout-grid');
  const map = {};
  const units = {};
  for (const it of items) {
    const box = el('div', `ro ${it.tone || ''}`.trim());
    box.appendChild(el('div', 'ro-label', it.label));
    const value = el('div', 'ro-value');
    const span = el('span', '', '—');
    value.appendChild(span);
    if (it.unit) {
      const u = el('small', '', it.unit);
      value.appendChild(u);
      units[it.id] = u;
    }
    box.appendChild(value);
    grid.appendChild(box);
    map[it.id] = span;
  }
  return {
    el: grid,
    set(id, text) {
      const n = map[id];
      if (!n) return;
      const s = String(text);
      if (n.textContent !== s) n.textContent = s;
      if (units[id]) units[id].style.display = s === '—' ? 'none' : '';
    },
  };
}

export function chips(items) {
  const wrap = el('div', 'chips');
  for (const it of items) {
    const c = el('span', `chip ${it.tone || ''}`.trim(), it.label);
    wrap.appendChild(c);
  }
  return wrap;
}

export function formula(text) {
  return el('div', 'formula-line', text);
}

export function note(html) {
  return el('p', 'note', html);
}
