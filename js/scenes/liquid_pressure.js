/* 实验 20 — 液体内部的压强 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, segmented, formula, fmt, drawGauge, el,
} from '../lib.js';

const G = 9.8;
const LIQUIDS = {
  water: { name: '水', rho: 1000, color: 'rgba(70,140,205,.32)' },
  brine: { name: '盐水', rho: 1150, color: 'rgba(150,170,120,.34)' },
  alcohol: { name: '酒精', rho: 800, color: 'rgba(180,160,220,.24)' },
};
const DEFAULTS = { liquid: 'water', facing: 'side' };

export default {
  title: '液体内部的压强',
  subtitle: '同一深度，各个方向压强相等',
  short: 'p = ρ · g · h',
  hint: '把压强计探头在液体里随意拖动：深度越深压强越大，同一深度各方向相等',
  principle: `<p>液体内部压强随<b>深度</b>增加：p = ρgh，同时与液体<b>密度</b>有关。在同一深度，液体向<b>各个方向</b>的压强相等。U 形管压强计两侧液面的高度差反映探头处压强大小。</p>
    <div class="formulas"><span class="f">p = ρ · g · h</span><span class="f">同一深度：四面八方压强相等</span></div>`,
  notes: [
    '探头越深，U 形管高度差越大——深度是决定液体压强的关键。',
    '同一深度改变探头朝向（上/侧/下），高度差不变。',
    '换盐水（密度更大）后，相同深度压强更大。',
  ],
  questions: [
    '水坝为什么上窄下宽？',
    '深潜员为什么必须分段上浮？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      liquid: DEFAULTS.liquid,
      facing: DEFAULTS.facing,
      probe: { x: 0.5, y: 0.42 },
      hover: null,
    };
    let ro;
    let liqSeg;
    let faceSeg;
    let statusNote;

    const L = () => LIQUIDS[state.liquid];

    controls.appendChild(hintCard('直接在液体里拖动探头：向上压强变小、向下变大；水平移动压强不变。换液体再试。'));

    const setupCard = controlCard('实验设置');
    liqSeg = segmented({
      label: '液体',
      options: [
        { value: 'water', label: '水' },
        { value: 'brine', label: '盐水' },
        { value: 'alcohol', label: '酒精' },
      ],
      value: state.liquid,
      onChange: (v) => { state.liquid = v; sync(); },
    });
    faceSeg = segmented({
      label: '橡皮膜朝向',
      options: [
        { value: 'up', label: '朝上' },
        { value: 'side', label: '朝侧面' },
        { value: 'down', label: '朝下' },
      ],
      value: state.facing,
      onChange: (v) => { state.facing = v; sync(); },
    });
    setupCard.body.append(liqSeg.el, faceSeg.el);
    setupCard.body.appendChild(note('同一深度、任意朝向，压强都相同——这正是本实验要验证的结论。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'h', label: '深度 h', unit: 'cm', tone: 'amber' },
      { id: 'p', label: '压强 p = ρgh', unit: 'Pa', tone: 'violet' },
      { id: 'dh', label: 'U 形管高度差', unit: 'mm', tone: 'teal' },
      { id: 'rho', label: '液体密度', unit: 'kg/m³' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('p = ρ · g · h（g = 9.8 N/kg）'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function calc() {
      const tankTop = 0.16;
      const h = clamp((state.probe.y - tankTop) * stage.h, 0, stage.h * 0.5) / 100 * 60; // 以画布 60cm 计
      const real = clamp((state.probe.y - tankTop) / 0.5, 0, 1); // 0~1 满深
      const depthCm = real * 60;
      const p = L().rho * G * (depthCm / 100);
      const dhmm = (p / (G * 1000)) * 1000; // 相对水的 mm
      return { real, depthCm, p, dhmm };
    }

    function sync() {
      const c = calc();
      ro.set('h', fmt(c.depthCm, 1));
      ro.set('p', fmt(c.p, 0));
      ro.set('dh', fmt(c.dhmm, 1));
      ro.set('rho', fmt(L().rho, 0));
      statusNote.innerHTML = c.depthCm < 0.5
        ? '探头在液面附近，几乎测不到压强。把它拖进液体里。'
        : `深度 <b>${fmt(c.depthCm, 1)} cm</b> 处，各方向压强都是 <b>${fmt(c.p, 0)} Pa</b>（水平移动探头数值不变）。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const tableY = h * 0.88;
      const tankL = w * 0.14;
      const tankR = w * 0.56;
      const tankTop = h * 0.16;
      const tankBot = tableY - 6;
      const liq = L();

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tankBot, 0, h);
      floor.addColorStop(0, 'rgba(56,44,30,.3)');
      floor.addColorStop(1, 'rgba(4,3,2,0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tankBot, w, h - tankBot);
      ctx.restore();

      /* 水槽 */
      ctx.save();
      const liqTop = tankTop + h * 0.06;
      ctx.fillStyle = liq.color;
      ctx.fillRect(tankL, liqTop, tankR - tankL, tankBot - liqTop);
      // 深度参考线
      ctx.strokeStyle = 'rgba(207,195,174,.22)';
      ctx.setLineDash([3, 6]);
      ctx.lineWidth = 1;
      for (let cm = 10; cm <= 50; cm += 10) {
        const gy = liqTop + (cm / 60) * (tankBot - liqTop);
        ctx.beginPath();
        ctx.moveTo(tankL, gy);
        ctx.lineTo(tankL + 12, gy);
        ctx.stroke();
        ctx.fillStyle = 'rgba(207,195,174,.5)';
        ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
        ctx.fillText(`${cm} cm`, tankL + 14, gy + 2);
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(160,205,240,.5)';
      ctx.beginPath();
      ctx.moveTo(tankL, liqTop);
      ctx.lineTo(tankR, liqTop);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(207,195,174,.5)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tankL, tankTop, tankR - tankL, tankBot - tankTop);
      ctx.restore();
      drawPill(ctx, `${liq.name}（ρ = ${liq.rho}）`, (tankL + tankR) / 2, tankTop - 14, {
        size: 9, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.18)',
      });

      /* 压强计探头 */
      const px = state.probe.x * w;
      const py = state.probe.y * h;
      ctx.save();
      // 软管
      const ux = w * 0.76;
      const uy = h * 0.2;
      ctx.strokeStyle = 'rgba(160,130,90,.6)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.bezierCurveTo(px + 60, py - 60, ux, uy - 80, ux, uy);
      ctx.stroke();
      // 金属盒
      ctx.fillStyle = 'rgba(140,150,160,.9)';
      ctx.strokeStyle = 'rgba(230,235,240,.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px, py, 13, 9, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // 橡皮膜
      ctx.fillStyle = 'rgba(190,120,100,.85)';
      if (state.facing === 'up') {
        ctx.beginPath();
        ctx.ellipse(px, py - 7, 11, 3, 0, 0, TAU);
        ctx.fill();
      } else if (state.facing === 'down') {
        ctx.beginPath();
        ctx.ellipse(px, py + 7, 11, 3, 0, 0, TAU);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(px + 11, py, 3, 8, 0, 0, TAU);
        ctx.fill();
      }
      // 拖动提示
      ctx.restore();
      drawHandle(ctx, px, py, {
        color: state.hover === 'probe' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'probe', t: time, size: 3.6,
      });
      drawPill(ctx, '探头（可拖动）', clamp(px, 60, w - 70), py + 26, {
        size: 8, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* 深度指示 */
      if (py > liqTop + 6) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,209,102,.4)';
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(px, liqTop);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
        const c = calc();
        drawPill(ctx, `h = ${fmt(c.depthCm, 1)} cm`, px + 44, (liqTop + py) / 2, {
          size: 8.5, color: 'rgba(255,214,120,.85)', border: 'rgba(255,209,102,.2)',
        });
      }

      /* U 形管压强计 */
      const c = calc();
      const dhFrac = clamp(c.p / (G * 1000 * 0.6), 0, 1); // 60 cm 水柱满量程
      ctx.save();
      const tubeW = 74;
      const tubeH = h * 0.34;
      const tx = ux - tubeW / 2;
      const ty = uy;
      ctx.strokeStyle = 'rgba(207,195,174,.55)';
      ctx.lineWidth = 1.4;
      // U 管
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ty + tubeH - 20);
      ctx.quadraticCurveTo(tx, ty + tubeH, tx + 20, ty + tubeH);
      ctx.lineTo(tx + tubeW - 20, ty + tubeH);
      ctx.quadraticCurveTo(tx + tubeW, ty + tubeH, tx + tubeW, ty + tubeH - 20);
      ctx.lineTo(tx + tubeW, ty);
      ctx.stroke();
      // 管内液体（左侧被压下、右侧升）
      const shift = dhFrac * 40;
      ctx.fillStyle = 'rgba(180,80,70,.55)';
      ctx.fillRect(tx - 3, ty + shift, 6, tubeH - 20 - shift);
      ctx.fillRect(tx + tubeW - 3, ty + tubeH - 20 - 40 + shift, 6, 40);
      // 标尺
      ctx.strokeStyle = 'rgba(207,195,174,.3)';
      for (let i = 0; i <= 4; i++) {
        const gy = ty + tubeH - 24 - (i / 4) * 40;
        ctx.beginPath();
        ctx.moveTo(tx + tubeW + 4, gy);
        ctx.lineTo(tx + tubeW + 10, gy);
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, `Δh = ${fmt(c.dhmm, 1)} mm`, ux, ty + h * 0.34 + 6, {
        size: 9, color: 'rgba(230,150,130,.9)', border: 'rgba(180,80,70,.3)',
      });
      drawPill(ctx, 'U 形管压强计', ux, ty - 16, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });

      /* 表盘 */
      drawGauge(ctx, w * 0.9, h * 0.68, 44, c.p / 6000, 'p', 'kPa');
    }

    stage.setDraw(draw);

    const handles = () => [
      { id: 'probe', x: state.probe.x * stage.w, y: state.probe.y * stage.h, r: 34 },
    ];
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'probe') return;
      const tankL = stage.w * 0.14;
      const tankR = stage.w * 0.56;
      const tankBot = stage.h * 0.88 - 6;
      const liqTop = stage.h * 0.16 + stage.h * 0.06;
      state.probe = {
        x: clamp((x - tankL) / (tankR - tankL), -0.1, 1.15) * 0 + clamp(x / stage.w, 0.12, 0.6),
        y: clamp(y / stage.h, 0.18, (tankBot - 14) / stage.h),
      };
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        state.liquid = DEFAULTS.liquid;
        state.facing = DEFAULTS.facing;
        state.probe = { x: 0.5, y: 0.42 };
        liqSeg.set(state.liquid);
        faceSeg.set(state.facing);
        sync();
      },
    };
  },
};
