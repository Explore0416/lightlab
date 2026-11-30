/* 实验 08 — 照相机（凸透镜的应用） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawHandle, roundRectPath, bindDrag,
  hintCard, controlCard, readout, note, slider, formula, fmt, el, tween,
  MONO,
} from '../lib.js';

const U_MIN = 40;
const U_MAX = 500;
const V_SCALE = 7;       // 像距 → 画面像素
const H_REAL = 14;       // 物体真实高度 cm
const DEFAULTS = { u: 120, f: 10, N: 2.8 };

const uFromT = (t) => U_MIN * Math.pow(U_MAX / U_MIN, t / 100);
const tFromU = (u) => (100 * Math.log(u / U_MIN)) / Math.log(U_MAX / U_MIN);
const focusV = (u, f) => (u > f ? (u * f) / (u - f) : Infinity);

function fmtDistance(cm) {
  if (cm >= 100) return `${(cm / 100).toFixed(2)} m`;
  return `${Math.round(cm)} cm`;
}

/* 一枝花：物体与取景器共用 */
function drawFlower(ctx, x, y, height, opts = {}) {
  const { inverted = false, alpha = 1, blur = 0, vase = false, exposure = 1 } = opts;
  const h = height;
  ctx.save();
  ctx.translate(x, y);
  if (inverted) ctx.scale(1, -1);
  ctx.globalAlpha = alpha;
  if (blur > 0.3 && typeof ctx.filter === 'string') {
    ctx.filter = `blur(${Math.min(blur, 22)}px)`;
  }

  // 花瓶
  if (vase) {
    const vy = h / 2;
    ctx.fillStyle = 'rgba(38, 30, 22, 0.95)';
    ctx.strokeStyle = 'rgba(200, 167, 106, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-h * 0.055, vy - h * 0.01);
    ctx.lineTo(h * 0.055, vy - h * 0.01);
    ctx.lineTo(h * 0.04, vy + h * 0.075);
    ctx.lineTo(-h * 0.04, vy + h * 0.075);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 茎
  ctx.strokeStyle = '#77866a';
  ctx.lineWidth = Math.max(1.1, h * 0.012);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.quadraticCurveTo(h * 0.04, h * 0.12, 0, -h * 0.16);
  ctx.stroke();

  // 叶片
  ctx.fillStyle = '#687a62';
  ctx.beginPath();
  ctx.ellipse(-h * 0.06, h * 0.08, h * 0.1, h * 0.03, -0.55, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(h * 0.07, h * 0.0, h * 0.085, h * 0.026, 0.55, 0, TAU);
  ctx.fill();

  // 花冠
  const cy = -h * 0.23;
  const pr = h * 0.145;
  ctx.shadowColor = `rgba(226, 197, 142, ${0.35 * exposure})`;
  ctx.shadowBlur = h * 0.1;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate((i * Math.PI) / 3);
    ctx.fillStyle = i % 2 ? 'rgba(235, 220, 197, 0.92)' : 'rgba(205, 160, 124, 0.9)';
    ctx.beginPath();
    ctx.ellipse(pr * 0.95, 0, pr * 0.75, pr * 0.36, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c8a76a';
  ctx.beginPath();
  ctx.arc(0, cy, pr * 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export default {
  title: '照相机',
  subtitle: '把光线汇聚到传感器上',
  short: '自动对焦 · 光圈',
  hint: '拖动画面中的传感器，或按“自动对焦”，让像落在传感器上',
  principle: `<p>照相机用凸透镜把物体成在传感器上，得到<b>倒立、缩小的实像</b>。物体在 2f 以外，像在 f 与 2f 之间；传感器必须位于像平面上，照片才清晰。</p>
    <div class="formulas"><span class="f">1/f = 1/u + 1/v</span><span class="f">弥散斑 ∝ (f/N)·|Δ|/v</span></div>`,
  notes: [
    '拖动传感器改变像距，或按自动对焦；合焦时像平面与传感器重合。',
    '拍近处物体时像距变大，镜头需要向前伸出——这就是“对焦”。',
    '光圈越大（f 值越小），进光越多，但失焦时的弥散斑也越大。',
  ],
  questions: [
    '为什么拍近处物体时，镜头要伸得更长？',
    '为什么大光圈的照片更容易虚化？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      ...DEFAULTS,
      s: focusV(DEFAULTS.u, DEFAULTS.f),
      focusing: false,
      hover: null,
    };

    let cancelAnim = null;
    let cancelAF = null;
    let focusEl;
    let ro;
    let uSlider;
    let fSlider;
    let nSlider;

    const stopAnims = () => {
      cancelAnim?.();
      cancelAF?.();
      cancelAnim = null;
      cancelAF = null;
      state.focusing = false;
    };

    controls.appendChild(hintCard('拖动画面里的传感器（或按自动对焦）；改变物距后需要重新对焦。取景器显示相机处理后的正立画面，传感器上实际是倒立的像。'));

    const focusCard = controlCard('对焦与成像', '实时');
    const afBtn = el('button', 'btn-action', '自动对焦 <span class="k">AF</span>');
    afBtn.type = 'button';
    afBtn.addEventListener('click', () => autoFocus());
    focusCard.body.appendChild(afBtn);
    focusEl = el('div', 'focus-state', '<i></i>READY');
    focusCard.body.appendChild(focusEl);
    ro = readout([
      { id: 'u', label: '物距 u', tone: 'amber' },
      { id: 'v', label: '像距 v', tone: 'teal' },
      { id: 'm', label: '放大率 |m|', tone: 'violet' },
      { id: 'blur', label: '弥散斑', tone: 'warn' },
    ]);
    focusCard.body.appendChild(ro.el);
    focusCard.body.appendChild(formula('1/f = 1/u + 1/v'));
    focusCard.body.appendChild(note('也可以拖动画面里传感器位置的控制点。取景器画面为正立显示；<b>传感器上的实像是倒立的</b>。'));
    controls.appendChild(focusCard.el);

    const sceneCard = controlCard('拍摄情景');
    const presetRow = el('div', 'preset-row');
    const presets = [
      { label: '微距', u: 45, f: 15, N: 4 },
      { label: '人像', u: 120, f: 10, N: 2.8 },
      { label: '远景', u: 500, f: 15, N: 8 },
    ];
    for (const p of presets) {
      const b = el('button', 'preset', p.label);
      b.type = 'button';
      b.addEventListener('click', () => applyPreset(p));
      presetRow.appendChild(b);
    }
    sceneCard.body.appendChild(presetRow);
    sceneCard.body.appendChild(note('预设会先把镜头调到位，再自动对焦。画面中的横向距离为示意，成像数值按公式实时计算。'));
    controls.appendChild(sceneCard.el);

    const lensCard = controlCard('镜头与光圈');
    uSlider = slider({
      label: '物距 u',
      min: 0, max: 100, step: 0.5, value: tFromU(state.u),
      format: (t) => fmtDistance(uFromT(t)),
      onInput: (t) => {
        stopAnims();
        state.u = uFromT(t);
        sync();
      },
    });
    fSlider = slider({
      label: '焦距 f',
      min: 5, max: 15, step: 0.5, value: state.f, unit: 'cm', digits: 1,
      onInput: (v) => {
        stopAnims();
        state.f = v;
        sync();
      },
    });
    nSlider = slider({
      label: '光圈 f / N',
      min: 1.4, max: 16, step: 0.1, value: state.N,
      format: (v) => `f/${Number(v).toFixed(1)}`,
      onInput: (v) => {
        stopAnims();
        state.N = v;
        sync();
      },
    });
    lensCard.body.append(uSlider.el, fSlider.el, nSlider.el);
    lensCard.body.appendChild(note('光圈越大（N 越小），进光越多，失焦时的弥散斑也越大。'));
    controls.appendChild(lensCard.el);

    /* ---------- 几何 ---------- */
    function layout(w, h) {
      const axisY = h * 0.54;
      const lensX = w * 0.54;
      const objX = lensX - (w * 0.1 + w * 0.31 * (tFromU(state.u) / 100));
      const objH = h * 0.34;
      const tableY = axisY + h * 0.22;
      const v = focusV(state.u, state.f);
      const s = state.s;
      const focusX = lensX + v * V_SCALE;
      const sensorX = lensX + s * V_SCALE;
      const hImgCm = H_REAL * (v / state.u);
      const hImgPx = Math.max(2, objH * (v / state.u));
      const aperture = state.f / state.N;
      const blurCm = aperture * Math.abs(s - v) / Math.max(v, 1e-3);
      const focused = Math.abs(s - v) < 0.045;
      const exposure = clamp(Math.pow(2.8 / state.N, 2), 0.08, 1.35);
      return {
        axisY, lensX, objX, objH, tableY, v, s, focusX, sensorX,
        hImgCm, hImgPx, aperture, blurCm, focused, exposure,
      };
    }

    function sync() {
      const L = layout(stage.w, stage.h);
      uSlider.set(tFromU(state.u));
      fSlider.set(state.f);
      nSlider.set(state.N);
      ro.set('u', fmtDistance(state.u));
      ro.set('v', `${fmt(L.v, 1)} cm`);
      ro.set('m', fmt(L.v / state.u, 3));
      ro.set('blur', state.focusing ? '…' : `${fmt(L.blurCm * 10, 1)} mm`);
      focusEl.className = `focus-state ${state.focusing ? 'busy' : L.focused ? 'locked' : 'far'}`;
      focusEl.innerHTML = `<i></i>${state.focusing
        ? 'AF / 对焦中'
        : L.focused
          ? 'FOCUS LOCK / 合焦'
          : `DEFOCUS / 失焦  Δ ${fmt(Math.abs(L.s - L.v), 2)} cm`}`;
    }

    function autoFocus(animate = true) {
      stopAnims();
      const target = focusV(state.u, state.f);
      if (!isFinite(target)) {
        sync();
        return;
      }
      const from = state.s;
      state.focusing = true;
      sync();
      if (!animate) {
        state.s = target;
        state.focusing = false;
        sync();
        return;
      }
      cancelAF = tween({
        from, to: target, duration: 680,
        onUpdate: (v) => { state.s = v; sync(); },
        onComplete: () => {
          state.s = target;
          state.focusing = false;
          cancelAF = null;
          sync();
        },
      });
    }

    function applyPreset(p) {
      stopAnims();
      const from = { u: state.u, f: state.f, N: state.N };
      state.focusing = true;
      cancelAnim = tween({
        from: 0, to: 1, duration: 560,
        onUpdate: (k) => {
          state.u = from.u + (p.u - from.u) * k;
          state.f = from.f + (p.f - from.f) * k;
          state.N = from.N + (p.N - from.N) * k;
          sync();
        },
        onComplete: () => {
          cancelAnim = null;
          state.focusing = false;
          autoFocus(true);
        },
      });
    }

    /* ---------- 绘制 ---------- */
    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = layout(w, h);
      const { axisY, lensX, objX, objH, tableY, v, s, focusX, sensorX } = L;

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(58, 46, 30, 0.35)');
      floor.addColorStop(0.45, 'rgba(30, 24, 16, 0.18)');
      floor.addColorStop(1, 'rgba(4, 3, 2, 0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(w, tableY);
      ctx.stroke();
      ctx.restore();

      /* 物体 */
      const tipY = axisY - objH / 2;
      const baseY = axisY + objH / 2;
      drawFlower(ctx, objX, axisY, objH, { vase: true, exposure: 1 });
      drawPill(ctx, `物 · ${fmtDistance(state.u)}`, objX, tableY + 20, {
        size: 9.5, color: 'rgba(226, 197, 142, .9)', border: 'rgba(200,167,106,.22)',
      });

      /* 相机机身底色 */
      const bodyX = lensX - w * 0.055;
      const bodyY = axisY - h * 0.24;
      const bodyW = w * 0.95 - bodyX;
      const bodyH = tableY - bodyY;
      ctx.save();
      roundRectPath(ctx, bodyX, bodyY, bodyW, bodyH, 9);
      ctx.fillStyle = 'rgba(20, 16, 11, 0.62)';
      ctx.fill();
      ctx.restore();

      /* 相机光轴 */
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 185, 145, 0.18)';
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(objX, axisY);
      ctx.lineTo(w - 20, axisY);
      ctx.stroke();
      ctx.restore();

      /* 焦点平面与传感器 */
      ctx.save();
      ctx.strokeStyle = L.focused ? 'rgba(143, 169, 157, 0.8)' : 'rgba(210, 185, 145, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(focusX, axisY - h * 0.17);
      ctx.lineTo(focusX, axisY + h * 0.17);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '像平面', focusX, axisY - h * 0.19, {
        size: 8.5, color: L.focused ? 'rgba(160, 200, 185, .9)' : 'rgba(207,195,174,.55)',
        border: 'rgba(143,169,157,.18)',
      });

      // 焦点偏差标注
      if (Math.abs(sensorX - focusX) > 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(179, 109, 92, 0.55)';
        ctx.lineWidth = 1;
        const by = axisY - h * 0.155;
        const x1 = Math.min(focusX, sensorX);
        const x2 = Math.max(focusX, sensorX);
        ctx.beginPath();
        ctx.moveTo(x1, by);
        ctx.lineTo(x2, by);
        ctx.moveTo(x1, by - 4); ctx.lineTo(x1, by + 4);
        ctx.moveTo(x2, by - 4); ctx.lineTo(x2, by + 4);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, `Δ ${fmt(Math.abs(s - v) * 10, 1)} mm`, (focusX + sensorX) / 2, by - 14, {
          size: 8.5, color: 'rgba(190, 130, 112, .9)', border: 'rgba(179,109,92,.25)',
        });
      }

      /* 光线 */
      const imageY = (py) => axisY + (py - axisY) * (-v / state.u);
      const points = [tipY, baseY];
      for (const py of points) {
        const P = { x: objX, y: py };
        const Lp = { x: lensX, y: py };
        const I = { x: focusX, y: imageY(py) };
        // 平行光线
        const yAtSensor1 = Lp.y + (I.y - Lp.y) * (s / v);
        drawRay(ctx, [P, Lp], { color: '#d8b36a', width: 1.4, glow: 10, arrowAt: 0.62, arrowSize: 5 });
        drawRay(ctx, [Lp, { x: sensorX, y: yAtSensor1 }], {
          color: '#8fa99d', width: 1.4, glow: 10, arrowAt: 0.5, arrowSize: 5,
        });
        // 过光心光线
        const yAtSensor2 = axisY + (axisY - py) / (lensX - objX) * (sensorX - lensX);
        drawRay(ctx, [P, { x: lensX, y: axisY }], {
          color: '#d8b36a', width: 1.4, glow: 10, alpha: 0.8, arrowAt: 0.62, arrowSize: 5,
        });
        drawRay(ctx, [{ x: lensX, y: axisY }, { x: sensorX, y: yAtSensor2 }], {
          color: '#8fa99d', width: 1.2, glow: 8, alpha: 0.7, arrowAt: 0.5, arrowSize: 4.5,
        });
      }

      /* 相机轮廓 / 镜头 / 传感器 */
      ctx.save();
      roundRectPath(ctx, bodyX, bodyY, bodyW, bodyH, 9);
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.32)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 顶部饰条
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.18)';
      ctx.beginPath();
      ctx.moveTo(bodyX + 14, bodyY + 13);
      ctx.lineTo(bodyX + bodyW - 14, bodyY + 13);
      ctx.stroke();
      ctx.fillStyle = 'rgba(200, 167, 106, 0.55)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('LIGHTLAB', bodyX + 16, bodyY + 9);
      // 快门
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.55)';
      ctx.beginPath();
      ctx.arc(lensX + w * 0.16, bodyY + 7, 5, 0, TAU);
      ctx.stroke();
      // 镜头
      const barrelW = 28;
      const barrelH = h * 0.33;
      roundRectPath(ctx, lensX - barrelW / 2, axisY - barrelH / 2, barrelW, barrelH, 8);
      ctx.fillStyle = 'rgba(12, 10, 7, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 光圈
      const ap = clamp((state.f / state.N) * 3.2, 3, barrelW * 0.4);
      ctx.strokeStyle = 'rgba(226, 197, 142, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, ap, ap * 1.25, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.3)';
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, barrelW * 0.34, barrelH * 0.18, 0, 0, TAU);
      ctx.stroke();
      // 传感器
      ctx.strokeStyle = L.focused ? 'rgba(160, 205, 190, 0.95)' : 'rgba(200, 220, 210, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sensorX, axisY - h * 0.15);
      ctx.lineTo(sensorX, axisY + h * 0.15);
      ctx.stroke();
      // 传感器小刻度
      ctx.strokeStyle = 'rgba(200, 220, 210, 0.4)';
      ctx.lineWidth = 1;
      for (let k = -3; k <= 3; k++) {
        const yy = axisY + k * h * 0.04;
        ctx.beginPath();
        ctx.moveTo(sensorX - 4, yy);
        ctx.lineTo(sensorX + 4, yy);
        ctx.stroke();
      }
      // 拖拽手柄
      const handleX = sensorX;
      const handleY = axisY + h * 0.195;
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.5)';
      ctx.beginPath();
      ctx.moveTo(handleX, axisY + h * 0.15);
      ctx.lineTo(handleX, handleY - 6);
      ctx.stroke();
      drawHandle(ctx, handleX, handleY, {
        color: state.hover === 'sensor' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'sensor', t: time, size: 3.8,
      });
      ctx.restore();

      // 镜头文字
      drawPill(ctx, `f = ${fmt(state.f * 10, 0)} mm`, lensX, axisY - barrelH / 2 - 16, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });
      ctx.save();
      ctx.translate(sensorX + 11, axisY);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = 'rgba(160, 205, 190, .55)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('SENSOR', 0, 0);
      ctx.restore();

      /* 传感器上的倒立小像 */
      if (L.hImgPx > 4) {
        drawFlower(ctx, sensorX, axisY, L.hImgPx, {
          inverted: true, alpha: 0.9, blur: L.blurCm * (objH / H_REAL), exposure: L.exposure,
        });
      } else {
        ctx.save();
        ctx.fillStyle = `rgba(236, 227, 210, ${0.5 + 0.4 * L.exposure})`;
        ctx.shadowColor = '#c8a76a';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sensorX, axisY, 2.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      /* 取景器 EVF */
      drawEVF(ctx, w, h, L);

    }

    function drawEVF(ctx, w, h, L) {
      const ew = w * 0.245;
      const eh = h * 0.225;
      const ex = w - ew - 24;
      const ey = 18;
      const cx = ex + ew / 2;
      const cy = ey + eh * 0.53;

      ctx.save();
      // 外框
      roundRectPath(ctx, ex, ey, ew, eh, 2);
      ctx.fillStyle = 'rgba(4, 3, 2, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 画面渐晕
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, ew * 0.7);
      bg.addColorStop(0, 'rgba(30, 24, 16, 0.55)');
      bg.addColorStop(1, 'rgba(2, 2, 1, 0.9)');
      ctx.fillStyle = bg;
      ctx.fillRect(ex + 1, ey + 1, ew - 2, eh - 2);

      // 花（相机处理后正立）
      const fh = eh * 0.58;
      const blurRatio = L.blurCm / Math.max(L.hImgCm, 0.01);
      const evfBlur = clamp(blurRatio * fh * 0.28, 0, 26);
      const alpha = clamp(0.3 + L.exposure * 0.8, 0.2, 1);
      drawFlower(ctx, cx, cy + fh * 0.04, fh, { alpha, blur: evfBlur, exposure: L.exposure });

      // 对焦框
      const bx = ew * 0.19;
      const by = eh * 0.2;
      const color = L.focused ? 'rgba(143, 169, 157, 0.95)' : 'rgba(200, 167, 106, 0.45)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      const len = 8;
      const corners = [
        [cx - bx, cy - by, 1, 1], [cx + bx, cy - by, -1, 1],
        [cx - bx, cy + by, 1, -1], [cx + bx, cy + by, -1, -1],
      ];
      for (const [x, y, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(x, y + sy * len);
        ctx.lineTo(x, y);
        ctx.lineTo(x + sx * len, y);
        ctx.stroke();
      }

      // 取景器信息
      ctx.fillStyle = 'rgba(207, 195, 174, 0.65)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('EVF / 取景器', ex + 9, ey + 13);
      ctx.textAlign = 'right';
      ctx.fillText(`f/${state.N.toFixed(1)}`, ex + ew - 9, ey + 13);
      ctx.textAlign = 'left';
      ctx.fillStyle = L.focused ? 'rgba(143, 169, 157, 0.95)' : 'rgba(179, 109, 92, 0.85)';
      ctx.fillText(L.focused ? '● AF LOCK' : state.focusing ? '● AF…' : '○ AF', ex + 9, ey + eh - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(120, 110, 92, 0.65)';
      ctx.fillText('PROCESSED / 已翻转', ex + ew - 9, ey + eh - 8);
      ctx.restore();
    }

    stage.setDraw(draw);

    /* ---------- 交互 ---------- */
    const handles = () => {
      const L = layout(stage.w, stage.h);
      return [
        { id: 'sensor', x: L.sensorX, y: L.axisY + stage.h * 0.195, r: 30 },
        { id: 'obj', x: L.objX, y: L.axisY, r: 44 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (phase === 'start') stopAnims();
      const L = layout(stage.w, stage.h);
      if (id === 'sensor') {
        state.s = clamp((x - L.lensX) / V_SCALE, 2, 38);
      } else if (id === 'obj') {
        const t = clamp(((L.lensX - x) / stage.w - 0.1) / 0.31 * 100, 0, 100);
        state.u = uFromT(t);
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      cancelAnim?.();
      cancelAF?.();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    // 默认合焦
    state.s = focusV(state.u, state.f);
    sync();

    return {
      reset() {
        stopAnims();
        state.u = DEFAULTS.u;
        state.f = DEFAULTS.f;
        state.N = DEFAULTS.N;
        state.s = focusV(state.u, state.f);
        state.focusing = false;
        sync();
      },
    };
  },
};
