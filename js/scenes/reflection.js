/* 实验 01 — 光的反射 */
import { clamp, DEG, norm, sub, angleBetween, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawAngleArc, drawBulb, drawEye,
  bindDrag, hintCard, controlCard, readout, formula, note, fmt,
} from '../lib.js';

const DEFAULTS = {
  src: { x: 0.2, y: 0.26 },
  eye: { x: 0.8, y: 0.24 },
};

export default {
  title: '光的反射',
  subtitle: '改变入射方向，观察反射光路',
  short: '入射角 = 反射角',
  hint: '拖动光源或观察者，反射点会沿镜面自动移动',
  principle: `<p>光射到镜面会发生反射：反射光线、入射光线和法线在同一平面内，反射光线与入射光线分居法线两侧，<b>反射角等于入射角</b>。</p>
    <div class="formulas"><span class="f">∠i = ∠r</span><span class="f">光路可逆</span></div>`,
  notes: [
    '拖动光源或观察者，反射点会自动落在满足反射定律的位置。',
    '两侧的角度实时显示，任意位置都严格相等。',
    '如果让光沿反射光线方向射入，它会沿原来的入射路径射出。',
  ],
  questions: [
    '为什么你总能在镜子里看到光源？反射点会怎样随位置变化？',
    '把观察者移到镜子边缘，反射点会移动到哪里？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      src: { ...DEFAULTS.src },
      eye: { ...DEFAULTS.eye },
      hover: null,
      t: 0,
    };

    /* ---------- 控件 ---------- */
    controls.appendChild(hintCard('拖动光源或观察者，光路会按反射定律实时重算。'));

    const dataCard = controlCard('实时光路数据', '实时');
    const ro = readout([
      { id: 'i', label: '入射角 ∠i（与法线夹角）', unit: '°', tone: 'amber' },
      { id: 'r', label: '反射角 ∠r（与法线夹角）', unit: '°', tone: 'teal' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('∠i = ∠r = 相等'));
    dataCard.body.appendChild(note('角度的测量基准是<b>法线</b>，不是镜面。'));
    controls.appendChild(dataCard.el);

    const optCard = controlCard('画面提示');
    optCard.body.appendChild(note('光束由光源发出，经镜面反射后进入观察者眼睛。拖动任一发光点即可改变光路。'));
    controls.appendChild(optCard.el);

    /* ---------- 几何 ---------- */
    function geom(w, h) {
      const mirrorY = h * 0.68;
      const S = { x: state.src.x * w, y: state.src.y * h };
      const E = { x: state.eye.x * w, y: state.eye.y * h };
      const S2 = { x: S.x, y: 2 * mirrorY - S.y };
      const denom = E.y - S2.y;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : (mirrorY - S2.y) / denom;
      const P = { x: S2.x + (E.x - S2.x) * t, y: mirrorY };
      const d1 = norm(sub(S, P));
      const d2 = norm(sub(E, P));
      const normal = { x: 0, y: -1 };
      const th1 = angleBetween(d1, normal) * DEG;
      const th2 = angleBetween(d2, normal) * DEG;
      return { mirrorY, S, E, P, d1, d2, th1, th2, aN: -Math.PI / 2, a1: Math.atan2(d1.y, d1.x), a2: Math.atan2(d2.y, d2.x) };
    }

    function syncReadout(w, h) {
      const g = geom(w, h);
      ro.set('i', fmt(g.th1, 1));
      ro.set('r', fmt(g.th2, 1));
    }

    /* ---------- 绘制 ---------- */
    function draw(ctx, w, h, time) {
      state.t = time;
      stageBase(ctx, w, h);
      const g = geom(w, h);
      const { mirrorY, S, E, P } = g;

      /* 镜面 */
      ctx.save();
      const glass = ctx.createLinearGradient(0, mirrorY - 12, 0, mirrorY + 22);
      glass.addColorStop(0, 'rgba(185, 225, 255, 0.9)');
      glass.addColorStop(0.3, 'rgba(120, 180, 235, 0.55)');
      glass.addColorStop(1, 'rgba(30, 60, 100, 0.12)');
      ctx.fillStyle = glass;
      ctx.fillRect(w * 0.02, mirrorY, w * 0.96, 16);
      ctx.strokeStyle = 'rgba(190, 230, 255, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.shadowColor = 'rgba(120, 200, 255, 0.6)';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(w * 0.02, mirrorY);
      ctx.lineTo(w * 0.98, mirrorY);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // 斜线阴影
      ctx.strokeStyle = 'rgba(150, 190, 240, 0.15)';
      ctx.lineWidth = 1;
      for (let x = w * 0.03; x < w * 0.97; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, mirrorY + 30);
        ctx.lineTo(x + 11, mirrorY + 16);
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, '平面镜', w * 0.5, mirrorY + 44, { size: 10, color: 'rgba(180,210,245,.75)' });

      /* 法线 */
      const normalLen = Math.min(h * 0.3, 160);
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 215, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(P.x, mirrorY);
      ctx.lineTo(P.x, mirrorY - normalLen);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '法线', P.x, mirrorY - normalLen - 13, { size: 10, color: 'rgba(200,220,250,.7)' });

      /* 入射 / 反射光线 */
      drawRay(ctx, [S, P], { color: '#ffd166', width: 2, glow: 18, arrowAt: 0.58 });
      drawRay(ctx, [P, E], { color: '#5eead4', width: 2, glow: 18, arrowAt: 0.5 });

      // 光线名称
      const midIn = { x: (S.x + P.x) / 2, y: (S.y + P.y) / 2 };
      const midOut = { x: (P.x + E.x) / 2, y: (P.y + E.y) / 2 };
      drawPill(ctx, '入射光线', midIn.x - 6, midIn.y - 20, { size: 9.5, color: 'rgba(255,214,120,.9)', border: 'rgba(255,209,102,.25)' });
      drawPill(ctx, '反射光线', midOut.x + 6, midOut.y - 20, { size: 9.5, color: 'rgba(120,245,220,.9)', border: 'rgba(94,234,212,.25)' });

      /* 角度弧 */
      const arcR = Math.min(62, Math.max(42, Math.hypot(S.x - P.x, S.y - P.y) * 0.32));
      drawAngleArc(ctx, P.x, P.y, arcR, g.aN, g.a1, {
        color: '#ffd166',
        label: `∠i = ${fmt(g.th1, 1)}°`,
        labelOffset: 24,
        size: 10.5,
      });
      drawAngleArc(ctx, P.x, P.y, arcR, g.aN, g.a2, {
        color: '#5eead4',
        label: `∠r = ${fmt(g.th2, 1)}°`,
        labelOffset: 24,
        size: 10.5,
      });

      // 反射点
      ctx.save();
      ctx.fillStyle = '#fff6dd';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(P.x, P.y, 3.4, 0, TAU);
      ctx.fill();
      ctx.restore();

      /* 光源与观察者 */
      drawBulb(ctx, S.x, S.y, { t: time, hover: state.hover === 'src' });
      drawEye(ctx, E.x, E.y, { hover: state.hover === 'eye' });
      drawPill(ctx, '光源 S', S.x, S.y + 34, { size: 10, color: 'rgba(255,225,160,.95)', border: 'rgba(255,209,102,.2)' });
      drawPill(ctx, '观察者 E', E.x, E.y + 36, { size: 10, color: 'rgba(170,255,240,.92)', border: 'rgba(94,234,212,.2)' });
    }

    stage.setDraw(draw);

    /* ---------- 交互 ---------- */
    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      return [
        { id: 'src', x: state.src.x * w, y: state.src.y * h, r: 30 },
        { id: 'eye', x: state.eye.x * w, y: state.eye.y * h, r: 30 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      const nx = clamp(x / stage.w, 0.055, 0.945);
      const ny = clamp(y / stage.h, 0.09, 0.5);
      if (id === 'src') state.src = { x: nx, y: ny };
      if (id === 'eye') state.eye = { x: nx, y: ny };
      syncReadout(stage.w, stage.h);
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    syncReadout(stage.w, stage.h);
    const onResize = () => syncReadout(stage.w, stage.h);
    stage.onResizeCb = onResize;

    return {
      reset() {
        state.src = { ...DEFAULTS.src };
        state.eye = { ...DEFAULTS.eye };
        syncReadout(stage.w, stage.h);
      },
    };
  },
};
