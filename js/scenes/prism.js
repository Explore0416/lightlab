/* 实验 06 — 三棱镜色散 */
import {
  clamp, DEG, RAD, norm, dot, sub, angleBetween, traceThroughPolygon,
  cauchyN, GLASS, SPECTRUM, rayToBounds, TAU,
} from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawBulb, drawAngleArc, bindDrag,
  hintCard, controlCard, readout, note, slider, segmented, fmt, withAlpha, el, tween,
} from '../lib.js';

const DEFAULTS = { theta: 46, glass: 'F2' };
const THETA_MIN = 40;
const THETA_MAX = 58;
const PRISM_TILT = -20 * Math.PI / 180;

function buildGeometry(w, h) {
  const cx = w * 0.46;
  const cy = h * 0.45;
  const s = Math.min(w * 0.28, h * 0.48);
  const H = (s * Math.sqrt(3)) / 2;
  const center = { x: cx, y: cy };
  const rot = (p) => {
    const co = Math.cos(PRISM_TILT);
    const si = Math.sin(PRISM_TILT);
    const x = p.x - center.x;
    const y = p.y - center.y;
    return { x: center.x + x * co - y * si, y: center.y + x * si + y * co };
  };
  const A = rot({ x: cx, y: cy - (2 * H) / 3 });
  const B = rot({ x: cx - s / 2, y: cy + H / 3 });
  const C = rot({ x: cx + s / 2, y: cy + H / 3 });
  const E = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const t = norm(sub(B, A));
  let nOut = { x: t.y, y: -t.x };
  if (dot(nOut, sub(E, center)) < 0) nOut = { x: -nOut.x, y: -nOut.y };
  const R = Math.min(w * 0.2, h * 0.28);
  return { cx, cy, s, H, A, B, C, E, nOut, t, R, screenX: w * 0.92, poly: [A, B, C] };
}

function sourceAt(G, thetaDeg) {
  const th = thetaDeg * RAD;
  return {
    x: G.E.x + G.R * (Math.cos(th) * G.nOut.x + Math.sin(th) * G.t.x),
    y: G.E.y + G.R * (Math.cos(th) * G.nOut.y + Math.sin(th) * G.t.y),
  };
}

function traceSpectrum(G, thetaDeg, glass, w, h) {
  const S = sourceAt(G, thetaDeg);
  const d0 = norm(sub(G.E, S));
  const out = [];
  for (const sp of SPECTRUM) {
    const n = cauchyN(sp.nm, glass.A, glass.B);
    const tr = traceThroughPolygon(S, d0, G.poly, n, { maxBounces: 8 });
    let end = null;
    let exitDir = tr.exitDir;
    if (tr.didExit && tr.points.length) {
      const last = tr.points[tr.points.length - 1];
      if (exitDir && exitDir.x > 1e-6 && G.screenX > last.x) {
        const tt = (G.screenX - last.x) / exitDir.x;
        end = { x: G.screenX, y: last.y + exitDir.y * tt };
      } else {
        end = rayToBounds(last, exitDir || d0, w, h, 20);
      }
    }
    out.push({ ...sp, n, points: tr.points, end, exitDir: tr.didExit ? exitDir : null, didExit: tr.didExit });
  }
  const red = out[0];
  const violet = out[out.length - 1];
  const sep = red.exitDir && violet.exitDir ? angleBetween(red.exitDir, violet.exitDir) * DEG : null;
  return { S, d0, rays: out, sep, nRed: red.n, nViolet: violet.n };
}

export default {
  title: '光的色散',
  subtitle: '三棱镜把白光分解成七色光',
  short: '白光 = 复色光',
  hint: '拖动左侧白光光源改变入射角，观察光屏上的七色光带',
  principle: `<p>白光是<b>复色光</b>。同一种介质对不同颜色光的折射率不同（紫光最大、红光最小），通过三棱镜后偏折程度不同，于是分解成彩色光带——这就是<b>色散</b>。</p>
    <div class="formulas"><span class="f">n(λ) = A + B/λ²</span><span class="f">n紫 > n红</span></div>`,
  notes: [
    '拖动白光光源，改变入射角，观察七色光带在光屏上的位置和宽度。',
    '换成色散更弱的冕牌玻璃，光带会明显变窄。',
    '红光偏折最小，紫光偏折最大；彩虹正是水滴对阳光的色散。',
  ],
  questions: [
    '为什么白光通过三棱镜后会分成七色光？',
    '彩虹为什么总是红色在外、紫色在内？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null };
    let ro;
    let thetaSlider;
    let glassSeg;
    let glassNote;
    let cancelSweep = null;

    const stopSweep = () => {
      cancelSweep?.();
      cancelSweep = null;
    };

    controls.appendChild(hintCard('拖动白光光源（或使用下方滑块）改变入射角，注意光屏上光带的宽度与顺序。'));

    const angleCard = controlCard('入射角');
    thetaSlider = slider({
      label: '入射角 θ',
      min: THETA_MIN, max: THETA_MAX, step: 0.5, value: state.theta, unit: '°', digits: 1,
      onInput: (v) => { stopSweep(); state.theta = v; sync(); },
    });
    angleCard.body.appendChild(thetaSlider.el);
    const sweepBtn = el('button', 'btn-action', '扫描入射角 <span class="k">AUTO</span>');
    sweepBtn.type = 'button';
    sweepBtn.addEventListener('click', () => {
      stopSweep();
      const start = state.theta >= THETA_MAX - 0.6 ? THETA_MIN : state.theta;
      state.theta = start;
      sync();
      cancelSweep = tween({
        from: start, to: THETA_MAX, duration: 3400,
        onUpdate: (v) => { state.theta = v; sync(); },
        onComplete: () => { state.theta = THETA_MAX; cancelSweep = null; sync(); },
      });
    });
    angleCard.body.appendChild(sweepBtn);
    angleCard.body.appendChild(note('自动扫描入射角，观察七色光带在光屏上移动。'));
    controls.appendChild(angleCard.el);

    const glassCard = controlCard('棱镜材料');
    glassSeg = segmented({
      label: '玻璃类型（真实柯西系数）',
      options: [
        { value: 'F2', label: '火石玻璃 F2' },
        { value: 'BK7', label: '冕牌玻璃 BK7' },
      ],
      value: state.glass,
      onChange: (v) => { state.glass = v; sync(); },
    });
    glassCard.body.appendChild(glassSeg.el);
    glassNote = note('');
    glassCard.body.appendChild(glassNote);
    controls.appendChild(glassCard.el);

    const dataCard = controlCard('色散数据', '实时');
    ro = readout([
      { id: 'th', label: '入射角 θ', unit: '°', tone: 'amber' },
      { id: 'sep', label: '红紫分离角', unit: '°', tone: 'violet' },
      { id: 'nr', label: 'n（红 660 nm）', tone: 'violet' },
      { id: 'nv', label: 'n（紫 435 nm）', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(note('光线在棱镜内按斯涅尔定律逐面折射；若发生全反射也会真实追踪。'));
    controls.appendChild(dataCard.el);

    function currentGlass() {
      return state.glass === 'F2' ? GLASS.F2 : GLASS.BK7;
    }

    function sync() {
      const G = buildGeometry(stage.w, stage.h);
      const glass = currentGlass();
      const T = traceSpectrum(G, state.theta, glass, stage.w, stage.h);
      ro.set('th', fmt(state.theta, 1));
      ro.set('sep', T.sep == null ? '—' : fmt(T.sep, 2));
      ro.set('nr', fmt(T.nRed, 3));
      ro.set('nv', fmt(T.nViolet, 3));
      glassNote.innerHTML = `${glass.name}：A = <b>${glass.A}</b>，B = <b>${glass.B} nm²</b>。紫光折射率更大，因此偏折更明显。`;
      thetaSlider.set(state.theta);
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const G = buildGeometry(w, h);
      const glass = currentGlass();
      const T = traceSpectrum(G, state.theta, glass, w, h);
      const { E, nOut, t, R, screenX, poly, cx, cy, H } = G;

      /* 光屏 */
      ctx.save();
      const scr = ctx.createLinearGradient(screenX - 6, 0, screenX + 6, 0);
      scr.addColorStop(0, 'rgba(210, 230, 255, 0.16)');
      scr.addColorStop(0.5, 'rgba(100, 130, 175, 0.14)');
      scr.addColorStop(1, 'rgba(40, 55, 80, 0.25)');
      ctx.fillStyle = scr;
      ctx.fillRect(screenX - 6, h * 0.055, 12, h * 0.89);
      ctx.strokeStyle = 'rgba(190, 215, 250, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(screenX - 6, h * 0.055, 12, h * 0.89);
      ctx.restore();
      drawPill(ctx, '光屏', screenX, h * 0.055 - 16, { size: 9.5, color: 'rgba(200,225,255,.75)' });

      /* 光源拖动弧 */
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      for (let k = 0; k <= 30; k++) {
        const th = THETA_MIN + (THETA_MAX - THETA_MIN) * (k / 30);
        const p = sourceAt(G, th);
        if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();

      /* 法线 */
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 215, 255, 0.32)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(E.x + nOut.x * 84, E.y + nOut.y * 84);
      ctx.lineTo(E.x - nOut.x * 80, E.y - nOut.y * 80);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '法线', E.x + nOut.x * 96, E.y + nOut.y * 96, {
        size: 9.5, color: 'rgba(200,220,250,.65)',
      });

      /* 棱镜玻璃 */
      ctx.save();
      const glassFill = ctx.createLinearGradient(G.A.x, G.A.y, G.C.x, G.C.y);
      glassFill.addColorStop(0, 'rgba(150, 205, 255, 0.12)');
      glassFill.addColorStop(0.5, 'rgba(90, 150, 220, 0.05)');
      glassFill.addColorStop(1, 'rgba(160, 210, 255, 0.10)');
      ctx.fillStyle = glassFill;
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      /* 七色光线 */
      for (const ray of T.rays) {
        if (!ray.points || ray.points.length < 2) continue;
        const pts = ray.points.slice(1);
        if (ray.end) pts.push(ray.end);
        if (pts.length < 2) continue;
        drawRay(ctx, pts, {
          color: ray.color, width: 1.7, glow: 16, alpha: 0.9, arrows: false,
        });
      }

      /* 白光入射 */
      drawRay(ctx, [T.S, E], { color: '#fff6e8', width: 2.8, glow: 26, alpha: 1, arrowAt: 0.55 });

      /* 棱镜描边 */
      ctx.save();
      const edge = ctx.createLinearGradient(G.B.x, G.B.y, G.C.x, G.A.y);
      edge.addColorStop(0, 'rgba(170, 215, 255, 0.75)');
      edge.addColorStop(1, 'rgba(230, 245, 255, 0.35)');
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(130, 200, 255, 0.55)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      drawPill(ctx, '三棱镜', cx, G.C.y + 28, {
        size: 9.5, color: 'rgba(190,220,255,.8)', border: 'rgba(160,200,250,.2)',
      });

      /* 光屏上的光谱带 */
      const hits = T.rays.filter((r) => r.end && Math.abs(r.end.x - screenX) < 1);
      if (hits.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.shadowBlur = 18;
        for (let i = 0; i < hits.length - 1; i++) {
          const a = hits[i];
          const b = hits[i + 1];
          ctx.strokeStyle = a.color;
          ctx.shadowColor = a.color;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(screenX, a.end.y);
          ctx.lineTo(screenX, b.end.y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        for (const ray of hits) {
          ctx.fillStyle = ray.color;
          ctx.shadowColor = ray.color;
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(screenX, ray.end.y, 2.4, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // 红 / 紫 标注（分离太近时合并为一个标签，避免重叠）
      const redRay = T.rays[0];
      const violetRay = T.rays[T.rays.length - 1];
      const redOnScreen = redRay.end && Math.abs(redRay.end.x - screenX) < 1;
      const violetOnScreen = violetRay.end && Math.abs(violetRay.end.x - screenX) < 1;
      if (redOnScreen && violetOnScreen) {
        const gap = Math.abs(redRay.end.y - violetRay.end.y);
        if (gap >= 26) {
          drawPill(ctx, '红', screenX - 26, redRay.end.y, {
            size: 9.5, color: redRay.color, border: withAlpha(redRay.color, 0.3),
          });
          drawPill(ctx, '紫', screenX - 26, violetRay.end.y, {
            size: 9.5, color: violetRay.color, border: withAlpha(violetRay.color, 0.3),
          });
        } else {
          drawPill(ctx, '七色光带', screenX - 38, (redRay.end.y + violetRay.end.y) / 2, {
            size: 9.5, color: 'rgba(230,235,255,.8)', border: 'rgba(190,210,250,.2)',
          });
        }
      }

      /* 入射角弧 */
      const aSrc = Math.atan2(T.S.y - E.y, T.S.x - E.x);
      const aN = Math.atan2(nOut.y, nOut.x);
      drawAngleArc(ctx, E.x, E.y, 46, aN, aSrc, {
        color: '#ffd166',
        label: `θ = ${fmt(state.theta, 1)}°`,
        labelOffset: 22,
        size: 10,
      });

      /* 光源 */
      drawBulb(ctx, T.S.x, T.S.y, { t: time, hover: state.hover === 'src', color: '#ffe9b8', radius: 5.2 });
      drawPill(ctx, '白光光源', clamp(T.S.x, 52, w - 52), T.S.y - 32, {
        size: 9.5, color: 'rgba(255,240,210,.9)', border: 'rgba(255,225,170,.22)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const G = buildGeometry(stage.w, stage.h);
      const S = sourceAt(G, state.theta);
      return [{ id: 'src', x: S.x, y: S.y, r: 36 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'src') return;
      if (phase === 'start') stopSweep();
      const G = buildGeometry(stage.w, stage.h);
      const v = { x: x - G.E.x, y: y - G.E.y };
      const deg = Math.atan2(dot(v, G.t), dot(v, G.nOut)) * DEG;
      state.theta = clamp(deg, THETA_MIN, THETA_MAX);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => { stopSweep(); stage.setDraw(null); });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        stopSweep();
        Object.assign(state, DEFAULTS);
        thetaSlider.set(state.theta);
        glassSeg.set(state.glass);
        sync();
      },
    };
  },
};
