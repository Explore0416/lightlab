/* 实验 09 — 投影仪（凸透镜的应用） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawHandle, roundRectPath, bindDrag,
  hintCard, controlCard, readout, note, slider, segmented, formula, fmt, el, tween,
  MONO,
} from '../lib.js';

const L_DEFAULT = 100;   // 幻灯片到屏幕（可拖动）
const L_MIN = 70;
const L_MAX = 125;
const SCREEN_CM = 60;    // 屏幕高度
const SLIDE_CM = 8;      // 幻灯片高度
const APERTURE = 2;      // 投影镜头孔径 cm
const DEFAULTS = { f: 12, lights: false };

const solveU = (f, L) => {
  const disc = L * L - 4 * L * f;
  if (disc <= 0) return null;
  return (L - Math.sqrt(disc)) / 2;
};
const imageCalc = (u, f, L) => {
  const v = u > f + 1e-6 ? (u * f) / (u - f) : Infinity;
  const vs = L - u;
  const m = v / u;
  const defocus = v - vs;
  const blur = (APERTURE * Math.abs(defocus)) / Math.max(v, 1e-3);
  return {
    v, vs, m,
    defocus,
    blur,
    focused: Math.abs(defocus) < 0.06,
    hImg: SLIDE_CM * m,
  };
};

const SERIF = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif';

function drawSlideCard(ctx, cx, cy, size, opts = {}) {
  const { inverted = false, blur = 0, alpha = 1, lights = false } = opts;
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  if (inverted) ctx.rotate(Math.PI);
  if (blur > 0.3 && typeof ctx.filter === 'string') {
    ctx.filter = `blur(${Math.min(blur, 18)}px)`;
  }
  ctx.globalAlpha = alpha;

  ctx.fillStyle = lights ? 'rgba(214, 200, 176, 0.94)' : 'rgba(241, 232, 213, 0.98)';
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = 'rgba(32, 26, 18, 0.6)';
  ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.strokeRect(-s / 2, -s / 2, s, s);

  // 网格
  ctx.strokeStyle = 'rgba(60, 48, 34, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-s / 2 + (i * s) / 3, -s / 2 + s * 0.04);
    ctx.lineTo(-s / 2 + (i * s) / 3, s / 2 - s * 0.04);
    ctx.moveTo(-s / 2 + s * 0.04, -s / 2 + (i * s) / 3);
    ctx.lineTo(s / 2 - s * 0.04, -s / 2 + (i * s) / 3);
    ctx.stroke();
  }

  // 光
  ctx.fillStyle = 'rgba(30, 24, 17, 0.9)';
  ctx.font = `600 ${s * 0.36}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('光', 0, s * 0.02);

  // 色条
  const barW = s * 0.15;
  const barY = s * 0.36;
  const colors = ['#b36d5c', '#c8a76a', '#8fa99d'];
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-s * 0.27 + i * barW * 1.06, barY, barW * 0.92, s * 0.05);
  });

  // 右上小圆
  ctx.strokeStyle = 'rgba(30, 24, 17, 0.5)';
  ctx.lineWidth = Math.max(1, s * 0.008);
  ctx.beginPath();
  ctx.arc(s * 0.34, -s * 0.34, s * 0.06, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export default {
  title: '投影仪',
  subtitle: '把幻灯片放大到屏幕上',
  short: '物近像远 · 自动对焦',
  hint: '拖动镜头，或按“自动对焦”，让画面在屏幕上变清晰',
  principle: `<p>投影仪把幻灯片放在凸透镜的 <b>f 与 2f 之间</b>，在屏幕上成<b>倒立、放大的实像</b>。屏幕与镜头的距离固定时，只能通过移动镜头重新对焦。</p>
    <div class="formulas"><span class="f">1/f = 1/u + 1/v</span><span class="f">f &lt; u &lt; 2f</span></div>`,
  notes: [
    '移动镜头改变物距 u，像距 v 随之变化；合焦时像平面正好落在屏幕上。',
    '幻灯片上的画面经过投影，上下左右都颠倒。',
    '把环境光调暗，屏幕上的投影对比度更高；这也是电影院关灯的原因。',
  ],
  questions: [
    '为什么投影仪的画面必须是倒着放幻灯片？',
    '为什么把投影仪拉远后，画面变大但会变暗？',
  ],

  mount({ stage, controls, onCleanup }) {
    const initialU = solveU(DEFAULTS.f, L_DEFAULT) || 14;
    const state = {
      f: DEFAULTS.f,
      L: L_DEFAULT,
      u: initialU,
      lights: DEFAULTS.lights,
      focusing: false,
      hover: null,
    };
    let cancelAnim = null;
    let cancelAF = null;
    let focusEl;
    let ro;
    let fSlider;
    let uSlider;
    let lightSeg;

    const stopAnims = () => {
      cancelAnim?.();
      cancelAF?.();
      cancelAnim = null;
      cancelAF = null;
      state.focusing = false;
    };

    controls.appendChild(hintCard('拖动镜头、或直接拖动屏幕改变投影距离；对不上焦时按“自动对焦”。投影画面是倒立的，开灯会降低对比度。'));

    const focusCard = controlCard('对焦与画面', '实时');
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
      { id: 'd', label: '对焦偏差', tone: 'warn' },
    ]);
    focusCard.body.appendChild(ro.el);
    focusCard.body.appendChild(formula('1/f = 1/u + 1/v　（屏幕距镜头 L − u）'));
    controls.appendChild(focusCard.el);

    const sceneCard = controlCard('放映情景');
    const presetRow = el('div', 'preset-row');
    const presets = [
      { label: '广角', f: 8 },
      { label: '标准', f: 12 },
      { label: '长焦', f: 16 },
    ];
    for (const p of presets) {
      const b = el('button', 'preset', p.label);
      b.type = 'button';
      b.addEventListener('click', () => applyPreset(p.f));
      presetRow.appendChild(b);
    }
    sceneCard.body.appendChild(presetRow);
    sceneCard.body.appendChild(note('更换焦距后，自动对焦会重新找到镜头位置。'));
    controls.appendChild(sceneCard.el);

    const lensCard = controlCard('镜头');
    fSlider = slider({
      label: '焦距 f',
      min: 8, max: 16, step: 0.5, value: state.f, unit: 'cm', digits: 1,
      onInput: (v) => {
        stopAnims();
        state.f = v;
        if (state.u < state.f + 0.5) state.u = state.f + 0.5;
        sync();
      },
    });
    uSlider = slider({
      label: '镜头位置 u',
      min: 8, max: 36, step: 0.1, value: state.u, unit: 'cm', digits: 1,
      onInput: (v) => {
        stopAnims();
        state.u = clamp(v, state.f + 0.5, 36);
        sync();
      },
    });
    lensCard.body.append(fSlider.el, uSlider.el);
    lensCard.body.appendChild(note('投影时需要 f < u < 2f；u 太接近 f，像会变得非常远。'));
    controls.appendChild(lensCard.el);

    const lightCard = controlCard('环境光');
    lightSeg = segmented({
      label: '房间照明',
      options: [{ value: 'off', label: '关灯' }, { value: 'on', label: '开灯' }],
      value: 'off',
      onChange: (v) => { state.lights = v === 'on'; },
    });
    lightCard.body.appendChild(lightSeg.el);
    lightCard.body.appendChild(note('开灯后环境光会叠加在屏幕上，投影的对比度下降。'));
    controls.appendChild(lightCard.el);

    function sync() {
      const L = imageCalc(state.u, state.f, state.L);
      fSlider.set(state.f);
      uSlider.set(state.u);
      ro.set('u', `${fmt(state.u, 1)} cm`);
      ro.set('v', `${fmt(L.v, 1)} cm`);
      ro.set('m', fmt(L.m, 2));
      ro.set('d', `${fmt(Math.abs(L.defocus) * 10, 1)} mm`);
      focusEl.className = `focus-state ${state.focusing ? 'busy' : L.focused ? 'locked' : 'far'}`;
      focusEl.innerHTML = `<i></i>${state.focusing
        ? 'AF / 对焦中'
        : L.focused
          ? 'FOCUS LOCK / 合焦'
          : 'DEFOCUS / 失焦'}`;
      if (lightSeg.value !== (state.lights ? 'on' : 'off')) lightSeg.set(state.lights ? 'on' : 'off');
    }

    function autoFocus(animate = true) {
      stopAnims();
      const target = solveU(state.f, state.L);
      if (target == null) { sync(); return; }
      const from = state.u;
      state.focusing = true;
      sync();
      if (!animate) {
        state.u = target;
        state.focusing = false;
        sync();
        return;
      }
      cancelAF = tween({
        from, to: target, duration: 720,
        onUpdate: (v) => { state.u = v; sync(); },
        onComplete: () => {
          state.u = target;
          state.focusing = false;
          cancelAF = null;
          sync();
        },
      });
    }

    function applyPreset(f) {
      stopAnims();
      const from = state.f;
      state.focusing = true;
      cancelAnim = tween({
        from, to: f, duration: 500,
        onUpdate: (v) => {
          state.f = v;
          if (state.u < state.f + 0.5) state.u = state.f + 0.5;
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
      const axisY = h * 0.55;
      const slideX = w * 0.10;
      const pxPerCm = w / 140;
      const lensX = slideX + state.u * pxPerCm;
      const screenX = slideX + state.L * pxPerCm;
      const L = imageCalc(state.u, state.f);
      const imageX = lensX + (isFinite(L.v) ? L.v : 200) * pxPerCm;
      const hImgPx = L.hImg * pxPerCm;
      const hSlidePx = SLIDE_CM * pxPerCm;
      const tableY = axisY + h * 0.24;

      /* 环境光 */
      if (state.lights) {
        const amb = ctx.createRadialGradient(w * 0.62, -h * 0.1, 0, w * 0.62, h * 0.3, w * 0.8);
        amb.addColorStop(0, 'rgba(150, 118, 76, 0.16)');
        amb.addColorStop(0.6, 'rgba(110, 84, 52, 0.07)');
        amb.addColorStop(1, 'rgba(10, 8, 5, 0)');
        ctx.fillStyle = amb;
        ctx.fillRect(0, 0, w, h);
      }

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(56, 44, 30, 0.32)');
      floor.addColorStop(1, 'rgba(4, 3, 2, 0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(w, tableY);
      ctx.stroke();
      ctx.restore();

      /* 投影仪机身底色 */
      const bodyX = w * 0.02;
      const bodyY = axisY - h * 0.22;
      const bodyW = w * 0.34;
      const bodyH = tableY - bodyY;
      ctx.save();
      roundRectPath(ctx, bodyX, bodyY, bodyW, bodyH, 8);
      ctx.fillStyle = 'rgba(18, 15, 10, 0.72)';
      ctx.fill();
      ctx.restore();

      /* 灯泡 */
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lampX = w * 0.056;
      const lampGlow = ctx.createRadialGradient(lampX, axisY, 0, lampX, axisY, h * 0.18);
      lampGlow.addColorStop(0, 'rgba(255, 226, 160, 0.85)');
      lampGlow.addColorStop(0.25, 'rgba(255, 190, 110, 0.28)');
      lampGlow.addColorStop(1, 'rgba(255, 180, 90, 0)');
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(lampX, axisY, h * 0.18, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fff6e2';
      ctx.shadowColor = '#ffd28a';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(lampX, axisY, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();

      /* 幻灯片 */
      drawSlideCard(ctx, slideX, axisY, hSlidePx, { lights: state.lights, alpha: 0.98 });
      drawPill(ctx, 'SLIDE / 幻灯片', slideX, axisY - hSlidePx / 2 - 16, {
        size: 8, color: 'rgba(226,197,142,.75)', border: 'rgba(200,167,106,.2)',
      });

      /* 屏幕 */
      const screenTop = axisY - (SCREEN_CM / 2) * pxPerCm;
      const screenBot = axisY + (SCREEN_CM / 2) * pxPerCm;
      ctx.save();
      const scr = ctx.createLinearGradient(screenX - 8, 0, screenX + 8, 0);
      scr.addColorStop(0, state.lights ? 'rgba(235, 224, 202, 0.42)' : 'rgba(236, 227, 210, 0.2)');
      scr.addColorStop(0.5, state.lights ? 'rgba(220, 208, 186, 0.5)' : 'rgba(200, 215, 200, 0.18)');
      scr.addColorStop(1, 'rgba(80, 74, 60, 0.2)');
      ctx.fillStyle = scr;
      ctx.fillRect(screenX - 7, screenTop, 14, screenBot - screenTop);
      ctx.strokeStyle = 'rgba(207, 195, 174, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(screenX - 7, screenTop, 14, screenBot - screenTop);
      if (!state.lights) {
        ctx.strokeStyle = 'rgba(236, 227, 210, 0.35)';
        ctx.shadowColor = 'rgba(236, 227, 210, 0.35)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(screenX - 6, screenTop + 2);
        ctx.lineTo(screenX - 6, screenBot - 2);
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, 'SCREEN / 屏幕', screenX, screenTop - 16, {
        size: 8, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.16)',
      });

      /* 光路：幻灯片 → 镜头 → 屏幕 */
      const slideTop = axisY - hSlidePx / 2;
      const slideBot = axisY + hSlidePx / 2;
      const imgTop = axisY - hImgPx / 2;
      const imgBot = axisY + hImgPx / 2;
      const beamAlpha = state.lights ? 0.05 : 0.12;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(slideX, slideTop);
      ctx.lineTo(lensX, slideTop);
      ctx.lineTo(screenX, imgBot);
      ctx.lineTo(screenX, imgTop);
      ctx.lineTo(lensX, slideBot);
      ctx.lineTo(slideX, slideBot);
      ctx.closePath();
      const beam = ctx.createLinearGradient(slideX, 0, screenX, 0);
      beam.addColorStop(0, `rgba(255, 225, 165, ${beamAlpha * 1.2})`);
      beam.addColorStop(0.35, `rgba(255, 220, 155, ${beamAlpha})`);
      beam.addColorStop(1, `rgba(255, 225, 170, ${beamAlpha * 0.45})`);
      ctx.fillStyle = beam;
      ctx.fill();
      ctx.restore();

      // 边缘光线
      drawRay(ctx, [{ x: slideX, y: slideTop }, { x: lensX, y: slideTop }, { x: screenX, y: imgBot }], {
        color: state.lights ? 'rgba(255,225,170,.35)' : '#d8b36a', width: 1.3, glow: 10, arrows: false,
      });
      drawRay(ctx, [{ x: slideX, y: slideBot }, { x: lensX, y: slideBot }, { x: screenX, y: imgTop }], {
        color: state.lights ? 'rgba(255,225,170,.35)' : '#d8b36a', width: 1.3, glow: 10, arrows: false,
      });

      /* 像平面 */
      ctx.save();
      ctx.strokeStyle = L.focused ? 'rgba(143, 169, 157, 0.7)' : 'rgba(200, 167, 106, 0.28)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(imageX, axisY - h * 0.19);
      ctx.lineTo(imageX, axisY + h * 0.19);
      ctx.stroke();
      ctx.restore();
      if (Math.abs(imageX - screenX) > 3) {
        drawPill(ctx, `Δ ${fmt(Math.abs(L.defocus) * 10, 1)} mm`, (imageX + screenX) / 2, axisY - h * 0.21, {
          size: 8.5, color: 'rgba(190, 130, 112, .9)', border: 'rgba(179,109,92,.25)',
        });
      }

      /* 镜头与机身 */
      ctx.save();
      roundRectPath(ctx, bodyX, bodyY, bodyW, bodyH, 8);
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.16)';
      ctx.beginPath();
      ctx.moveTo(bodyX + 12, bodyY + 12);
      ctx.lineTo(bodyX + bodyW - 12, bodyY + 12);
      ctx.stroke();
      ctx.fillStyle = 'rgba(200, 167, 106, 0.55)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('LIGHTLAB PROJECTOR', bodyX + 14, bodyY + 8);

      // 镜头筒
      const barrelH = h * 0.3;
      const barrelW = 24;
      roundRectPath(ctx, lensX - barrelW / 2, axisY - barrelH / 2, barrelW, barrelH, 7);
      ctx.fillStyle = 'rgba(12, 10, 7, 0.35)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.5)';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, 13, barrelH * 0.17, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(226, 197, 142, 0.7)';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(lensX, axisY, 7, barrelH * 0.1, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(143, 169, 157, 0.5)';
      ctx.stroke();

      // 镜头拖拽手柄
      const hx = lensX;
      const hy = axisY + h * 0.21;
      drawHandle(ctx, hx, hy, {
        color: state.hover === 'lens' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'lens', t: time, size: 3.4,
      });
      ctx.restore();

      drawPill(ctx, 'LENS', lensX, axisY - barrelH / 2 - 14, {
        size: 8, color: 'rgba(226,197,142,.75)', border: 'rgba(200,167,106,.18)',
      });
      drawPill(ctx, '物距 u', (slideX + lensX) / 2, axisY + h * 0.24, {
        size: 8, color: 'rgba(207,195,174,.45)',
      });
      drawPill(ctx, '屏幕距 v = L − u', (lensX + screenX) / 2, axisY + h * 0.24, {
        size: 8, color: 'rgba(207,195,174,.4)',
      });

      /* 屏幕全画面预览 */
      drawScreenInset(ctx, w, h, L);
    }

    function drawScreenInset(ctx, w, h, L) {
      const iw = Math.min(w * 0.27, h * 0.42);
      const ih = iw * 0.9;
      const ix = w * 0.86 - iw;
      const iy = 18;
      const sx = ix + 12;
      const sy = iy + 20;
      const sw = iw - 24;
      const sh = ih - 32;

      ctx.save();
      roundRectPath(ctx, ix, iy, iw, ih, 2);
      ctx.fillStyle = 'rgba(4, 3, 2, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 屏幕底
      ctx.fillStyle = state.lights ? 'rgba(210, 196, 172, 0.85)' : 'rgba(232, 224, 208, 0.94)';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = 'rgba(32, 26, 18, 0.35)';
      ctx.strokeRect(sx, sy, sw, sh);

      // 投影画面（倒立、按屏幕比例缩放）
      const sizePx = (L.hImg / SCREEN_CM) * sw;
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();
      const blurPx = clamp((L.blur / Math.max(L.hImg, 0.01)) * sizePx * 0.35, 0, 22);
      drawSlideCard(ctx, sx + sw / 2, sy + sh / 2, Math.max(12, sizePx), {
        inverted: true, blur: blurPx, alpha: state.lights ? 0.72 : 0.98, lights: state.lights,
      });
      ctx.restore();

      // 开灯后的环境光叠加
      if (state.lights) {
        ctx.fillStyle = 'rgba(120, 94, 58, 0.16)';
        ctx.fillRect(sx, sy, sw, sh);
      }

      // 标签
      ctx.fillStyle = 'rgba(207, 195, 174, 0.7)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('SCREEN / 屏幕画面', ix + 12, iy + 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(179, 109, 92, 0.8)';
      ctx.fillText('INVERTED / 倒立', ix + iw - 12, iy + 14);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(120, 110, 92, 0.7)';
      ctx.fillText(`${SCREEN_CM} cm SCREEN`, ix + 12, iy + ih - 6);
      ctx.textAlign = 'right';
      ctx.fillStyle = L.focused ? 'rgba(143, 169, 157, 0.9)' : 'rgba(179, 109, 92, 0.8)';
      ctx.fillText(L.focused ? '● FOCUS' : '○ BLUR', ix + iw - 12, iy + ih - 6);
      ctx.restore();
    }

    stage.setDraw(draw);

    const handles = () => {
      const axisY = stage.h * 0.55;
      const slideX = stage.w * 0.10;
      const pxPerCm = stage.w / 140;
      const lensX = slideX + state.u * pxPerCm;
      const screenX = slideX + state.L * pxPerCm;
      return [
        { id: 'lens', x: lensX, y: axisY + stage.h * 0.21, r: 30 },
        { id: 'screen', x: screenX, y: axisY, r: 36 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (phase === 'start') stopAnims();
      const slideX = stage.w * 0.10;
      const pxPerCm = stage.w / 140;
      if (id === 'lens') {
        state.u = clamp((x - slideX) / pxPerCm, state.f + 0.5, 36);
      } else if (id === 'screen') {
        state.L = clamp((x - slideX) / pxPerCm, L_MIN, L_MAX);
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

    state.u = solveU(state.f, state.L) || state.u;
    sync();

    return {
      reset() {
        stopAnims();
        state.f = DEFAULTS.f;
        state.L = L_DEFAULT;
        state.u = solveU(state.f, state.L) || 14;
        state.lights = false;
        state.focusing = false;
        lightSeg.set('off');
        sync();
      },
    };
  },
};
