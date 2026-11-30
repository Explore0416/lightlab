/* 实验 04 — 小孔成像 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawHandle, roundRectPath,
  bindDrag, hintCard, controlCard, readout, note, slider, dimensionLine, fmt,
} from '../lib.js';

const DEFAULTS = {
  objX: 0.22,
  screenX: 0.84,
  objH: 0.32,
  holeLevel: 0,
  holeY: 0,
};

function drawCandleLocal(ctx, height, alpha = 1, glow = 1) {
  const w = Math.max(9, height * 0.16);
  const baseY = height / 2;
  const bodyH = height * 0.72;
  const bodyTop = baseY - bodyH;
  const tipY = -height / 2;
  const flameH = bodyTop - tipY;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // 烛身
  const wax = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  wax.addColorStop(0, '#a9713c');
  wax.addColorStop(0.28, '#f2d3a0');
  wax.addColorStop(0.55, '#fff4d8');
  wax.addColorStop(0.78, '#e2bc83');
  wax.addColorStop(1, '#9d6735');
  ctx.fillStyle = wax;
  ctx.shadowColor = 'rgba(255, 190, 120, 0.45)';
  ctx.shadowBlur = 16 * glow;
  roundRectPath(ctx, -w / 2, bodyTop, w, bodyH, w * 0.3);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 顶面
  ctx.fillStyle = 'rgba(255, 246, 222, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, bodyTop, w * 0.5, Math.max(1.6, w * 0.16), 0, 0, TAU);
  ctx.fill();

  // 烛芯
  ctx.strokeStyle = '#4a3420';
  ctx.lineWidth = Math.max(1, height * 0.012);
  ctx.beginPath();
  ctx.moveTo(0, bodyTop);
  ctx.lineTo(0, bodyTop - flameH * 0.2);
  ctx.stroke();

  // 火焰
  const fg = ctx.createRadialGradient(0, bodyTop - flameH * 0.4, 0, 0, bodyTop - flameH * 0.4, flameH * 0.95);
  fg.addColorStop(0, '#fffbe8');
  fg.addColorStop(0.32, '#ffe28c');
  fg.addColorStop(0.68, '#ff9f3d');
  fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
  ctx.fillStyle = fg;
  ctx.shadowColor = '#ffab4a';
  ctx.shadowBlur = 26 * glow;
  ctx.beginPath();
  ctx.moveTo(0, tipY);
  ctx.bezierCurveTo(w * 0.52, bodyTop - flameH * 0.5, w * 0.5, bodyTop + flameH * 0.03, 0, bodyTop + flameH * 0.03);
  ctx.bezierCurveTo(-w * 0.5, bodyTop + flameH * 0.03, -w * 0.52, bodyTop - flameH * 0.5, 0, tipY);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 240, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, bodyTop - flameH * 0.72);
  ctx.bezierCurveTo(w * 0.2, bodyTop - flameH * 0.34, w * 0.17, bodyTop, 0, bodyTop);
  ctx.bezierCurveTo(-w * 0.17, bodyTop, -w * 0.2, bodyTop - flameH * 0.34, 0, bodyTop - flameH * 0.72);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export default {
  title: '小孔成像',
  subtitle: '光沿直线传播的经典证据',
  short: '倒立的实像',
  hint: '拖动蜡烛或光屏，看看像的大小如何变化',
  principle: `<p>光在同种均匀介质中沿直线传播。物体上每一点发出的光，只有穿过小孔的一小束能到达光屏，于是形成<b>倒立的实像</b>。</p>
    <div class="formulas"><span class="f">h′ / h = v / u</span><span class="f">弥散斑 ∝ 孔径</span></div>`,
  notes: [
    '像的大小：h′ = h × v/u，屏距越大、物距越小，像越大。',
    '孔径越大，进入小孔的光束越粗，像越模糊；孔径很小时像最清晰。',
    '小孔成的像是实像，可以用光屏接收。',
  ],
  questions: [
    '为什么小孔成的像是倒立的？',
    '树荫下为什么会出现圆形的光斑？它是什么形状的像？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null };
    let ro;
    let medNote;

    controls.appendChild(hintCard('蜡烛、光屏、小孔都可以直接拖动：上下移动小孔看看像会怎么动；拖动“小孔大小”滑块，看像变清晰还是模糊。'));

    const sizeCard = controlCard('物体与光屏');
    const hSlider = slider({
      label: '蜡烛大小',
      min: 0.16, max: 0.4, step: 0.01, value: state.objH,
      format: (v) => `${Math.round(v * 100)}<small>% 画面高</small>`,
      onInput: (v) => { state.objH = v; sync(); },
    });
    sizeCard.body.appendChild(hSlider.el);
    sizeCard.body.appendChild(note('拖动画面中的蜡烛或光屏，可以直接改变物距与屏距。'));
    controls.appendChild(sizeCard.el);

    const holeCard = controlCard('小孔');
    const holeSlider = slider({
      label: '小孔大小',
      min: 0, max: 10, step: 1, value: state.holeLevel,
      format: (v) => (v === 0 ? '最小' : `${v} <small>级</small>`),
      onInput: (v) => { state.holeLevel = v; sync(); },
    });
    holeCard.body.appendChild(holeSlider.el);
    holeCard.body.appendChild(note('孔径为画面示意。孔径越大，通过的光束越粗，像越模糊。'));
    controls.appendChild(holeCard.el);

    const dataCard = controlCard('成像数据', '实时');
    ro = readout([
      { id: 'mag', label: '放大率 v / u', unit: '×', tone: 'amber' },
      { id: 'blur', label: '弥散斑直径 / 孔径', unit: '×', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    medNote = note('');
    dataCard.body.appendChild(medNote);
    dataCard.body.appendChild(note('理想情况下模糊圈直径 ≈ 孔径 × (1 + v/u)。未模拟衍射。'));
    controls.appendChild(dataCard.el);

    function layout(w, h) {
      const wallX = w * 0.52;
      const holeYFrac = state.holeY || 0;
      const objX = state.objX * w;
      const screenX = state.screenX * w;
      const u = Math.max(40, wallX - objX);
      const v = Math.max(40, screenX - wallX);
      const objH = state.objH * h;
      const mag = v / u;
      const holeD = 2 + state.holeLevel * 2.2;
      return { wallX, objX, screenX, u, v, objH, mag, holeD, axisY: h * 0.52, imgH: objH * mag, holeYFrac };
    }

    function sync() {
      const L = layout(stage.w, stage.h);
      ro.set('mag', fmt(L.mag, 2));
      ro.set('blur', fmt(1 + L.mag, 2));
      medNote.innerHTML = `像高 = 物高 × <b>${fmt(L.mag, 2)}</b>；弥散斑 = 孔径 × <b>${fmt(1 + L.mag, 2)}</b>。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = layout(w, h);
      const { wallX, objX, screenX, u, v, objH, mag, holeD, axisY, imgH, holeYFrac } = L;

      const objTip = { x: objX, y: axisY - objH / 2 };
      const objBase = { x: objX, y: axisY + objH / 2 };
      const holeC = { x: wallX, y: clamp(axisY + holeYFrac * h * 0.28, h * 0.1, h * 0.9) };
      const imgTip = { x: screenX, y: holeC.y + mag * (holeC.y - (axisY - objH / 2)) };
      const imgBase = { x: screenX, y: holeC.y + mag * (holeC.y - (axisY + objH / 2)) };
      const holeTop = { x: wallX, y: holeC.y - holeD / 2 };
      const holeBot = { x: wallX, y: holeC.y + holeD / 2 };

      /* 光屏 */
      ctx.save();
      const scr = ctx.createLinearGradient(screenX - 8, 0, screenX + 8, 0);
      scr.addColorStop(0, 'rgba(210, 228, 255, 0.20)');
      scr.addColorStop(0.45, 'rgba(120, 150, 195, 0.16)');
      scr.addColorStop(1, 'rgba(60, 80, 115, 0.22)');
      ctx.fillStyle = scr;
      roundRectPath(ctx, screenX - 9, h * 0.09, 18, h * 0.82, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 210, 250, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210, 235, 255, 0.5)';
      ctx.beginPath();
      ctx.moveTo(screenX - 7, h * 0.1);
      ctx.lineTo(screenX - 7, h * 0.9);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '光屏', screenX, h * 0.09 - 14, { size: 10, color: 'rgba(200,225,255,.8)' });

      /* 光束（以烛焰尖端为例，展示弥散斑） */
      const blur = holeD * (1 + mag);
      const imgCenterY = holeC.y * (1 + mag) - mag * axisY;
      const sTop = { x: screenX, y: holeTop.y + mag * (holeTop.y - objTip.y) };
      const sBot = { x: screenX, y: holeBot.y + mag * (holeBot.y - objTip.y) };
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(objTip.x, objTip.y);
      ctx.lineTo(holeTop.x, holeTop.y);
      ctx.lineTo(sTop.x, sTop.y);
      ctx.lineTo(sBot.x, sBot.y);
      ctx.lineTo(holeBot.x, holeBot.y);
      ctx.closePath();
      const beam = ctx.createLinearGradient(objX, 0, screenX, 0);
      beam.addColorStop(0, 'rgba(255, 210, 130, 0.16)');
      beam.addColorStop(1, 'rgba(255, 210, 130, 0.035)');
      ctx.fillStyle = beam;
      ctx.fill();
      ctx.restore();

      // 弥散斑边缘光线
      drawRay(ctx, [objTip, holeTop, sTop], { color: '#ffbf66', width: 1.1, glow: 8, alpha: 0.45, arrows: false });
      drawRay(ctx, [objTip, holeBot, sBot], { color: '#ffbf66', width: 1.1, glow: 8, alpha: 0.45, arrows: false });

      // 中心光线：烛焰尖 → 像的底部；烛底 → 像的顶部
      drawRay(ctx, [objTip, holeC, imgTip], { color: '#ffd166', width: 1.8, glow: 18, arrowAt: 0.55 });
      drawRay(ctx, [objBase, holeC, imgBase], { color: '#ffd166', width: 1.8, glow: 18, arrowAt: 0.55 });

      /* 挡板（覆盖光线，只留小孔） */
      ctx.save();
      const wallGrad = ctx.createLinearGradient(wallX - 10, 0, wallX + 10, 0);
      wallGrad.addColorStop(0, 'rgba(40, 56, 82, 0.98)');
      wallGrad.addColorStop(0.45, 'rgba(18, 28, 45, 0.99)');
      wallGrad.addColorStop(1, 'rgba(30, 44, 66, 0.98)');
      ctx.fillStyle = wallGrad;
      ctx.shadowColor = 'rgba(0,0,0,.6)';
      ctx.shadowBlur = 24;
      ctx.fillRect(wallX - 9, h * 0.06, 18, holeTop.y - h * 0.06);
      ctx.fillRect(wallX - 9, holeBot.y, 18, h * 0.92 - holeBot.y);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(150, 190, 245, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wallX - 9, h * 0.06, 18, holeTop.y - h * 0.06);
      ctx.strokeRect(wallX - 9, holeBot.y, 18, h * 0.92 - holeBot.y);
      // 小孔光晕
      const holeGlow = ctx.createRadialGradient(holeC.x, holeC.y, 0, holeC.x, holeC.y, Math.max(16, holeD * 2));
      holeGlow.addColorStop(0, 'rgba(255, 225, 160, 0.5)');
      holeGlow.addColorStop(1, 'rgba(255, 225, 160, 0)');
      ctx.fillStyle = holeGlow;
      ctx.beginPath();
      ctx.arc(holeC.x, holeC.y, Math.max(16, holeD * 2), 0, TAU);
      ctx.fill();
      ctx.restore();

      drawPill(ctx, '小孔', wallX + 40, holeC.y - holeD / 2 - 16, {
        size: 9.5, color: 'rgba(255,225,160,.85)', border: 'rgba(255,209,102,.2)',
      });

      /* 蜡烛（物） */
      ctx.save();
      ctx.translate(objX, axisY);
      drawCandleLocal(ctx, objH, 1);
      ctx.restore();
      drawPill(ctx, '物（蜡烛）', objX, axisY + objH / 2 + 26, {
        size: 9.5, color: 'rgba(255,225,160,.9)', border: 'rgba(255,209,102,.2)',
      });

      /* 屏上的像 */
      ctx.save();
      ctx.translate(screenX, imgCenterY);
      ctx.scale(1, -1);
      if (blur > 1.4) {
        if (typeof ctx.filter === 'string') {
          ctx.filter = `blur(${Math.min(blur * 0.45, 18)}px)`;
          ctx.globalAlpha = 0.96;
          drawCandleLocal(ctx, imgH, 0.96, 0.3);
        } else {
          for (let i = -1; i <= 1; i++) {
            ctx.save();
            ctx.globalAlpha = 0.33;
            ctx.translate(i * blur * 0.3, 0);
            drawCandleLocal(ctx, imgH, 0.96, 0.3);
            ctx.restore();
          }
        }
      } else {
        drawCandleLocal(ctx, imgH, 0.96, 0.3);
      }
      ctx.restore();

      // 弥散斑标尺
      if (blur > 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 190, 110, 0.4)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(screenX + 12, sTop.y);
        ctx.lineTo(screenX + 12, sBot.y);
        ctx.stroke();
        ctx.restore();
      }

      drawPill(ctx, '倒立的实像', screenX - 10, clamp(axisY + imgH / 2 + 30, 60, h - 24), {
        size: 9.5, color: 'rgba(255,225,175,.9)', border: 'rgba(255,190,110,.22)',
      });

      /* 距离标注 */
      const topY = h * 0.135;
      dimensionLine(ctx, objX, topY, wallX, topY, { label: '物距 u', color: 'rgba(255,209,102,.75)' });
      dimensionLine(ctx, wallX, topY, screenX, topY, { label: '屏距 v', color: 'rgba(177,140,255,.75)' });

      /* 拖动提示 */
      if (state.hover === 'obj') drawHandle(ctx, objX, axisY, { color: '#c8a76a', hover: true, t: time, size: 4 });
      if (state.hover === 'screen') drawHandle(ctx, screenX, axisY, { color: '#c8a76a', hover: true, t: time, size: 4 });
      if (state.hover === 'hole') drawHandle(ctx, holeC.x, holeC.y, { color: '#8fa99d', hover: true, t: time, size: 4 });
    }

    stage.setDraw(draw);

    const handles = () => {
      const L = layout(stage.w, stage.h);
      return [
        { id: 'obj', x: L.objX, y: L.axisY, r: 34 },
        { id: 'screen', x: L.screenX, y: L.axisY, r: 34 },
        { id: 'hole', x: L.wallX, y: clamp(L.axisY + L.holeYFrac * L.h * 0.28, L.h * 0.1, L.h * 0.9), r: 26 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (id === 'obj') {
        state.objX = clamp(x / stage.w, 0.06, 0.52 - 80 / stage.w);
      } else if (id === 'screen') {
        state.screenX = clamp(x / stage.w, 0.52 + 90 / stage.w, 0.96);
      } else if (id === 'hole') {
        state.holeY = clamp((y / stage.h - 0.52) / 0.28, -1, 1);
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        Object.assign(state, DEFAULTS);
        hSlider.set(state.objH);
        holeSlider.set(state.holeLevel);
        sync();
      },
    };
  },
};
