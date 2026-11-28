/* 实验 10 — 放大镜 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawEye, drawHandle, bindDrag,
  hintCard, controlCard, readout, note, slider, formula, fmt, el, tween,
  MONO,
} from '../lib.js';

const D_NEAR = 25;       // 明视距离 cm
const SCALE = 14;        // 横向像素 / cm
const DEFAULT_F = 8;

const autoU = (f) => (f * D_NEAR) / (f + D_NEAR);

function drawLeaf(ctx, x, y, size, opts = {}) {
  const { alpha = 1, dashed = false, card = false, rotate = -0.25 } = opts;
  const h = size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate);
  ctx.globalAlpha = alpha;
  if (card) {
    if (!dashed) {
      ctx.fillStyle = 'rgba(238, 228, 210, 0.96)';
      ctx.fillRect(-h * 0.55, -h * 0.5, h * 1.1, h);
    }
    ctx.strokeStyle = dashed ? 'rgba(160, 190, 175, 0.35)' : 'rgba(32, 26, 18, 0.5)';
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.strokeRect(-h * 0.55, -h * 0.5, h * 1.1, h);
    ctx.setLineDash([]);
  }
  // 叶身
  ctx.beginPath();
  ctx.moveTo(0, h * 0.42);
  ctx.bezierCurveTo(-h * 0.36, h * 0.18, -h * 0.3, -h * 0.34, 0, -h * 0.42);
  ctx.bezierCurveTo(h * 0.3, -h * 0.34, h * 0.36, h * 0.18, 0, h * 0.42);
  ctx.closePath();
  ctx.fillStyle = dashed ? 'rgba(143, 169, 157, 0.28)' : 'rgba(112, 133, 100, 0.9)';
  ctx.fill();
  ctx.strokeStyle = dashed ? 'rgba(160, 190, 175, 0.7)' : 'rgba(72, 92, 66, 0.9)';
  ctx.lineWidth = Math.max(1, h * 0.012);
  if (dashed) ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  // 叶脉
  ctx.strokeStyle = dashed ? 'rgba(180, 205, 190, 0.45)' : 'rgba(206, 220, 196, 0.55)';
  ctx.lineWidth = Math.max(0.8, h * 0.008);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.4);
  ctx.lineTo(0, -h * 0.36);
  for (let i = -2; i <= 2; i++) {
    const yy = i * h * 0.13;
    ctx.moveTo(0, yy);
    ctx.quadraticCurveTo(-h * 0.15, yy - h * 0.08, -h * 0.28, yy - h * 0.14);
    ctx.moveTo(0, yy);
    ctx.quadraticCurveTo(h * 0.15, yy - h * 0.08, h * 0.28, yy - h * 0.14);
  }
  ctx.stroke();
  // 叶柄
  ctx.strokeStyle = dashed ? 'rgba(160, 190, 175, 0.5)' : 'rgba(95, 115, 80, 0.9)';
  ctx.lineWidth = Math.max(1, h * 0.015);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.42);
  ctx.lineTo(0, h * 0.53);
  ctx.stroke();
  ctx.restore();
}

export default {
  title: '放大镜',
  subtitle: '把微小细节拉到眼前',
  short: '正立放大的虚像',
  hint: '拖动镜片，或按“舒适观察”，观察虚像与视野的变化',
  principle: `<p>物体放在凸透镜的 <b>f 以内</b>，成正立、放大的<b>虚像</b>。放大镜的视角放大率 M = 25 cm / u；像距越大，像越大，但视野会变小。</p>
    <div class="formulas"><span class="f">u &lt; f</span><span class="f">M = 25 / u</span><span class="f">虚像不能用光屏接收</span></div>`,
  notes: [
    '镜片离物体越近（u 越小），视角放大率越大，但视野越小。',
    '拖动镜片或使用“舒适观察”，让虚像落在约 25 cm 的明视距离处。',
    '虚像是折射光线的反向延长线交点，不能用光屏接收。',
  ],
  questions: [
    '为什么放大镜要贴近物体才能看得更大？',
    '为什么用放大镜看东西时，视野会变小？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { f: DEFAULT_F, u: autoU(DEFAULT_F), hover: null };
    let cancelAnim = null;
    let focusEl;
    let ro;
    let fSlider;
    let uSlider;

    const stopAnims = () => {
      cancelAnim?.();
      cancelAnim = null;
    };

    controls.appendChild(hintCard('拖动画面里的镜片（或使用镜片位置滑块），观察虚像的大小和视野；按“舒适观察”让虚像落在 25 cm 的明视距离。'));

    const specCard = controlCard('观察对象');
    const presetRow = el('div', 'preset-row');
    const presets = [
      { label: '高倍', f: 6 },
      { label: '标准', f: 8 },
      { label: '低倍', f: 12 },
    ];
    for (const p of presets) {
      const b = el('button', 'preset', p.label);
      b.type = 'button';
      b.addEventListener('click', () => applyPreset(p.f));
      presetRow.appendChild(b);
    }
    specCard.body.appendChild(presetRow);
    specCard.body.appendChild(note('放大镜下的叶片：叶脉是观察微小细节的好对象。'));
    controls.appendChild(specCard.el);

    const lensCard = controlCard('镜片与视野');
    fSlider = slider({
      label: '焦距 f',
      min: 6, max: 14, step: 0.5, value: state.f, unit: 'cm', digits: 1,
      onInput: (v) => {
        stopAnims();
        state.f = v;
        state.u = Math.min(state.u, state.f - 0.5);
        sync();
      },
    });
    uSlider = slider({
      label: '镜片到物体的距离 u',
      min: 1.5, max: 13.5, step: 0.1, value: state.u, unit: 'cm', digits: 1,
      onInput: (v) => {
        stopAnims();
        state.u = clamp(v, 1.5, state.f - 0.5);
        sync();
      },
    });
    lensCard.body.append(fSlider.el, uSlider.el);
    const comfort = el('button', 'btn-action', '舒适观察 <span class="k">25 cm</span>');
    comfort.type = 'button';
    comfort.addEventListener('click', () => autoComfort());
    lensCard.body.appendChild(comfort);
    focusEl = el('div', 'focus-state', '<i></i>READY');
    lensCard.body.appendChild(focusEl);
    controls.appendChild(lensCard.el);

    const dataCard = controlCard('放大数据', '实时');
    ro = readout([
      { id: 'u', label: '物距 u', tone: 'amber' },
      { id: 'v', label: '虚像距 |v|', tone: 'teal' },
      { id: 'm', label: '像的放大率 m', tone: 'violet' },
      { id: 'M', label: '视角放大率 M', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('M = 25 / u　（u 以 cm 计）'));
    dataCard.body.appendChild(note('虚像与物体在镜片同侧；像距越大，像越大，视野越小。'));
    controls.appendChild(dataCard.el);

    const calc = () => {
      const f = state.f;
      const u = clamp(state.u, 1.5, f - 0.5);
      const v = (u * f) / (u - f); // 负值
      const d = -v;
      const m = d / u;
      const M = D_NEAR / u;
      return { u, v, d, m, M };
    };

    function sync() {
      const c = calc();
      fSlider.set(state.f);
      uSlider.set(state.u);
      ro.set('u', `${fmt(c.u, 1)} cm`);
      ro.set('v', `${fmt(c.d, 0)} cm`);
      ro.set('m', `${fmt(c.m, 2)}×`);
      ro.set('M', `${fmt(c.M, 2)}×`);
      const comfortable = Math.abs(c.d - D_NEAR) < 3;
      focusEl.className = `focus-state ${comfortable ? 'locked' : ''}`;
      focusEl.innerHTML = `<i></i>${comfortable ? 'EYE / 舒适观察' : `IMAGE / 虚像距 ${fmt(c.d, 0)} cm`}`;
    }

    function autoComfort() {
      stopAnims();
      const target = autoU(state.f);
      const from = state.u;
      cancelAnim = tween({
        from, to: target, duration: 620,
        onUpdate: (v) => { state.u = v; sync(); },
        onComplete: () => { state.u = target; cancelAnim = null; sync(); },
      });
    }

    function applyPreset(f) {
      stopAnims();
      const fromF = state.f;
      const fromU = state.u;
      const targetU = autoU(f);
      cancelAnim = tween({
        from: 0, to: 1, duration: 620,
        onUpdate: (k) => {
          state.f = fromF + (f - fromF) * k;
          state.u = fromU + (targetU - fromU) * k;
          sync();
        },
        onComplete: () => { state.u = targetU; cancelAnim = null; sync(); },
      });
    }

    /* ---------- 绘制 ---------- */
    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const c = calc();
      const axisY = h * 0.55;
      const objX = w * 0.42;
      const eyeX = w * 0.90;
      const objH = h * 0.2;
      const lensX = objX + c.u * SCALE;
      const imgX = lensX - c.d * SCALE;
      const imgH = objH * c.m;
      const lensH = h * 0.46;

      /* 桌面 */
      ctx.save();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, axisY + objH * 0.62);
      ctx.lineTo(w, axisY + objH * 0.62);
      ctx.stroke();
      ctx.restore();

      /* 光轴 */
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 185, 145, 0.15)';
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(20, axisY);
      ctx.lineTo(w - 20, axisY);
      ctx.stroke();
      ctx.restore();

      /* 物体 */
      drawLeaf(ctx, objX, axisY, objH, { card: true });
      drawPill(ctx, '物 · 叶片', objX, axisY + objH * 0.68, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* 虚像 */
      ctx.save();
      ctx.globalAlpha = 0.9;
      drawLeaf(ctx, imgX, axisY, imgH, { card: true, dashed: true, alpha: 0.8 });
      ctx.restore();
      drawPill(ctx, '虚像', clamp(imgX, 40, w - 40), clamp(axisY - imgH * 0.5 - 12, 30, h - 30), {
        size: 8.5, color: 'rgba(160, 190, 175, .85)', border: 'rgba(143,169,157,.22)',
      });

      /* 主光线：物点 → 镜片 → 眼睛 */
      const tipY = axisY - objH / 2;
      const baseY = axisY + objH / 2;
      const imgTipY = axisY - imgH / 2;
      const imgBaseY = axisY + imgH / 2;
      const eyeP = { x: eyeX - 16, y: axisY };
      const points = [
        { py: tipY, iy: imgTipY, color: '#d8b36a' },
        { py: baseY, iy: imgBaseY, color: '#b9a37a' },
      ];
      for (const pt of points) {
        const P = { x: objX, y: pt.py };
        const I = { x: imgX, y: pt.iy };
        // 通过眼瞳的主光线：像点 I 与眼瞳连线交镜片于 L
        const t = (lensX - I.x) / (eyeP.x - I.x || 1);
        const L = { x: lensX, y: I.y + (eyeP.y - I.y) * t };
        drawRay(ctx, [P, L], { color: pt.color, width: 1.5, glow: 12, arrowAt: 0.55, arrowSize: 5 });
        drawRay(ctx, [L, eyeP], { color: '#8fa99d', width: 1.5, glow: 12, arrowAt: 0.5, arrowSize: 5 });
        drawRay(ctx, [L, I], {
          color: '#8fa99d', width: 1, glow: 5, alpha: 0.35, dash: [4, 5], arrows: false,
        });
      }

      /* 放大镜 */
      ctx.save();
      const glass = ctx.createLinearGradient(lensX - 20, 0, lensX + 20, 0);
      glass.addColorStop(0, 'rgba(143, 169, 157, 0.18)');
      glass.addColorStop(0.45, 'rgba(226, 236, 225, 0.30)');
      glass.addColorStop(1, 'rgba(120, 145, 135, 0.18)');
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, 16, lensH / 2, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, 18, lensH / 2 + 4, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(lensX - 4, axisY, 8, lensH / 2 - 10, 0, 0, TAU);
      ctx.stroke();
      // 手柄
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.8)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lensX, axisY + lensH / 2 + 4);
      ctx.lineTo(lensX + 18, axisY + lensH / 2 + 62);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(143, 106, 65, 0.8)';
      ctx.beginPath();
      ctx.moveTo(lensX, axisY + lensH / 2 + 4);
      ctx.lineTo(lensX + 18, axisY + lensH / 2 + 62);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '放大镜', lensX, axisY - lensH / 2 - 20, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      const hx = lensX + 10;
      const hy = axisY + lensH / 2 + 42;
      drawHandle(ctx, hx, hy, {
        color: state.hover === 'lens' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'lens', t: time, size: 3.3,
      });

      /* 眼睛 */
      drawEye(ctx, eyeX, axisY, { color: '#8fa99d', hover: false });
      drawPill(ctx, '眼睛', eyeX, axisY + 38, {
        size: 8.5, color: 'rgba(160, 190, 175, .75)', border: 'rgba(143,169,157,.2)',
      });

      /* 视野圆窗 */
      drawView(ctx, w, h, c);

    }

    function drawView(ctx, w, h, c) {
      const r = Math.min(w * 0.125, h * 0.2);
      const cx = w - r - 26;
      const cy = r + 24;
      ctx.save();
      // 外圈
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, TAU);
      ctx.fillStyle = 'rgba(6, 5, 3, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fillStyle = 'rgba(236, 228, 212, 0.9)';
      ctx.fill();
      ctx.clip();
      // 视野中的叶片
      const lh = r * clamp(1.2 * (c.m / 4), 0.75, 2.6);
      drawLeaf(ctx, cx, cy, lh, { alpha: 0.98, rotate: -0.18 });
      // 轻微玻璃反光
      const glare = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      glare.addColorStop(0, 'rgba(255,255,255,0.22)');
      glare.addColorStop(0.4, 'rgba(255,255,255,0)');
      ctx.fillStyle = glare;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = 'rgba(207, 195, 174, 0.65)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('VIEW / 视野', cx, cy + r + 18);
      ctx.fillStyle = 'rgba(226, 197, 142, 0.9)';
      ctx.font = `8px ${MONO}`;
      ctx.fillText(`M ${fmt(c.M, 2)}×`, cx, cy - r - 12);
      ctx.restore();
    }

    stage.setDraw(draw);

    const handles = () => {
      const axisY = stage.h * 0.55;
      const lensH = stage.h * 0.46;
      const lensX = stage.w * 0.42 + state.u * SCALE;
      return [{ id: 'lens', x: lensX + 10, y: axisY + lensH / 2 + 42, r: 30 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'lens') return;
      if (phase === 'start') stopAnims();
      const lensX = x - 10;
      const u = (lensX - stage.w * 0.42) / SCALE;
      state.u = clamp(u, 1.5, state.f - 0.5);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      cancelAnim?.();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    state.u = autoU(state.f);
    sync();

    return {
      reset() {
        stopAnims();
        state.f = DEFAULT_F;
        state.u = autoU(state.f);
        sync();
      },
    };
  },
};
