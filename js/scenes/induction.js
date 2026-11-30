/* 实验 28 — 电磁感应（发电机原理） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, slider, formula, fmt, drawGauge, drawForceArrow, roundRectPath, el,
} from '../lib.js';

const ROD_L = 0.25;      // 导体有效长度 m
const R_COIL = 5;        // 回路电阻 Ω
const DEFAULTS = { B: 1.0 };

export default {
  title: '电磁感应',
  subtitle: '切割磁感线产生电流（发电机原理）',
  short: 'E = B · L · v',
  hint: '抓住导体棒左右拖动：动得越快电流越大，反向拖动电流反向，停下就没有电流',
  principle: `<p>闭合电路的一部分导体在磁场中做<b>切割磁感线</b>运动时，导体中就会产生电流，这就是<b>电磁感应现象</b>。感应电流的大小与磁场强弱、导体长度和运动速度有关：E = BLv；运动方向相反，电流方向也相反。机械能转化为电能——<b>发电机</b>就是这个原理。</p>
    <div class="formulas"><span class="f">E = B · L · v</span><span class="f">I = E / R</span></div>`,
  notes: [
    '导体静止或沿磁场方向（上下）运动时，不切割磁感线，没有电流。',
    '拖得越快，感应电流越大；反向拖动，电流表指针反向偏转。',
    '增大磁场（换强磁铁）或换更长的导体棒，同样速度下电流更大。',
  ],
  questions: [
    '发电机和电动机，谁的因、谁的果刚好相反？',
    '摇动手摇发电机时，接上灯泡为什么会感觉“变沉”？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { B: DEFAULTS.B, rodX: 0.5, hover: null };
    let ro;
    let bSlider;
    let statusNote;
    let lastX = null;
    let vSmooth = 0;

    controls.appendChild(hintCard('水平方向拖动导体棒切割磁感线。垂直（上下）方向运动不产生电流——必须“切割”。'));

    const setupCard = controlCard('磁场');
    bSlider = slider({
      label: '磁感应强度 B',
      min: 0.2, max: 2, step: 0.1, value: state.B, unit: 'T', digits: 1,
      onInput: (v) => { state.B = v; sync(); },
    });
    setupCard.body.appendChild(bSlider.el);
    setupCard.body.appendChild(note('× 符号表示磁场垂直纸面向里。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('感应电流', '实时');
    ro = readout([
      { id: 'v', label: '切割速度 v', unit: 'm/s', tone: 'amber' },
      { id: 'E', label: '感应电动势 E = BLv', unit: 'V', tone: 'violet' },
      { id: 'I', label: '感应电流 I = E/R', unit: 'A', tone: 'teal' },
      { id: 'dir', label: '电流方向' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('E = B·L·v　　I = E/R'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const v = vSmooth;
      const E = state.B * ROD_L * Math.abs(v);
      const I = E / R_COIL;
      ro.set('v', fmt(Math.abs(v), 2));
      ro.set('E', fmt(E, 2));
      ro.set('I', fmt(I, 2));
      ro.set('dir', Math.abs(v) < 0.05 ? '无电流' : v > 0 ? 'a → b（向左）' : 'b → a（向右）');
      statusNote.innerHTML = Math.abs(v) < 0.05
        ? '导体静止：没有切割磁感线，感应电流为零。左右拖动试试。'
        : `以 ${fmt(Math.abs(v), 2)} m/s 切割磁感线，产生 E = ${fmt(E, 2)} V，电流 ${fmt(I, 2)} A。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const railL = w * 0.16;
      const railR = w * 0.56;
      const railTop = h * 0.24;
      const railBot = h * 0.66;
      const rodX = state.rodX * (railR - railL - 30) + railL + 15;
      const v = vSmooth;
      const E = state.B * ROD_L * Math.abs(v);
      const I = E / R_COIL;
      const direction = Math.sign(v);

      /* 磁场区域 */
      ctx.save();
      const mg = ctx.createLinearGradient(railL, 0, railR, 0);
      mg.addColorStop(0, 'rgba(90,110,160,.10)');
      mg.addColorStop(0.5, 'rgba(90,110,160,.2)');
      mg.addColorStop(1, 'rgba(90,110,160,.10)');
      ctx.fillStyle = mg;
      ctx.fillRect(railL, railTop - 26, railR - railL, railBot - railTop + 52);
      // × 磁感线
      ctx.strokeStyle = 'rgba(180,200,230,.4)';
      ctx.lineWidth = 1;
      for (let gx = railL + 24; gx < railR; gx += 44) {
        for (let gy = railTop - 8; gy < railBot + 10; gy += 44) {
          const r = 5;
          ctx.beginPath();
          ctx.moveTo(gx - r, gy - r);
          ctx.lineTo(gx + r, gy + r);
          ctx.moveTo(gx + r, gy - r);
          ctx.lineTo(gx - r, gy + r);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(180,200,230,.3)';
      ctx.setLineDash([4, 5]);
      ctx.strokeRect(railL, railTop - 26, railR - railL, railBot - railTop + 52);
      ctx.restore();
      drawPill(ctx, `匀强磁场 B = ${fmt(state.B, 1)} T（垂直纸面向里 ×）`, (railL + railR) / 2, railTop - 42, {
        size: 8.5, color: 'rgba(180,200,230,.8)', border: 'rgba(180,200,230,.2)',
      });

      /* 导轨 */
      ctx.save();
      ctx.strokeStyle = 'rgba(200,167,106,.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(railL, railTop);
      ctx.lineTo(railR, railTop);
      ctx.moveTo(railL, railBot);
      ctx.lineTo(railR, railBot);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '导轨（电阻不计）', (railL + railR) / 2, railBot + 20, {
        size: 8, color: 'rgba(207,195,174,.55)',
      });

      /* 导体棒 */
      ctx.save();
      const rodG = ctx.createLinearGradient(rodX - 5, 0, rodX + 5, 0);
      rodG.addColorStop(0, '#6e6a64');
      rodG.addColorStop(0.5, '#a29c93');
      rodG.addColorStop(1, '#5a5650');
      ctx.fillStyle = rodG;
      ctx.strokeStyle = 'rgba(230,230,230,.4)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, rodX - 5, railTop - 12, 10, railBot - railTop + 24, 4);
      ctx.fill();
      ctx.stroke();
      // 拖动柄
      ctx.fillStyle = '#c8a76a';
      ctx.shadowColor = '#c8a76a';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(rodX, (railTop + railBot) / 2, 7, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawHandle(ctx, rodX, (railTop + railBot) / 2 + 30, {
        color: state.hover === 'rod' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'rod', t: time, size: 0,
      });
      drawPill(ctx, '导体棒 a b（左右拖动）', clamp(rodX, 90, w - 110), railBot + 46, {
        size: 8.5, color: 'rgba(226,197,142,.85)', border: 'rgba(200,167,106,.22)',
      });
      // 速度矢量
      if (Math.abs(v) > 0.05) {
        drawForceArrow(ctx, rodX, railTop - 34, clamp(v * 40, -90, 90), 0, 'rgba(200,167,106,.9)', `v = ${fmt(Math.abs(v), 2)} m/s`);
      }
      // 电流方向箭头（棒上）
      if (I > 0.01) {
        const dir = direction > 0 ? -1 : 1; // 右手定则：向右切 → 电流 b→a（上），取上为正示意
        drawForceArrow(ctx, rodX, (railTop + railBot) / 2 + (dir > 0 ? 40 : -40), 0, dir * 34, '#8fa99d', I > 0.15 ? 'I' : '');
      }

      /* 回路连线到电流表 */
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(railL, railTop);
      ctx.lineTo(railL - 30, railTop);
      ctx.lineTo(railL - 30, railBot + 46);
      ctx.moveTo(railL, railBot);
      ctx.lineTo(railL - 30, railBot);
      ctx.stroke();
      ctx.restore();

      /* 电流表 */
      const gx = w * 0.72;
      const gy = h * 0.2;
      drawGauge(ctx, gx, gy + 40, 52, clamp(I / 1, 0, 1) * (direction >= 0 ? 0.5 + 0.5 : 0) , 'G', '');
      // 指针双向：重画覆盖
      ctx.save();
      const a0 = Math.PI * 0.78;
      const a1 = Math.PI * 2.22;
      const mid = (a0 + a1) / 2;
      const na = mid + clamp(v / 3, -1, 1) * (a1 - a0) * 0.36;
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gx, gy + 40);
      ctx.lineTo(gx + Math.cos(na) * 38, gy + 40 + Math.sin(na) * 38);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.6)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'center';
      ctx.fillText('− 0 +', gx, gy + 78);
      ctx.restore();
      drawPill(ctx, `灵敏电流计 I = ${fmt(I, 2)} A`, gx, gy + 108, {
        size: 9, color: 'rgba(143,169,157,.9)', border: 'rgba(143,169,157,.25)',
      });

      /* 能量转化说明 */
      drawPill(ctx, '机械能 → 电能（发电机原理）', gx, gy + 140, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* v-t 小曲线 */
      const cx0 = w * 0.66;
      const cy0 = h * 0.62;
      const cw = w * 0.28;
      const ch = h * 0.2;
      const hist = state.hist || (state.hist = []);
      hist.push(v);
      if (hist.length > 140) hist.shift();
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.9)';
      ctx.fillRect(cx0, cy0, cw, ch);
      ctx.strokeStyle = 'rgba(200,167,106,.35)';
      ctx.strokeRect(cx0, cy0, cw, ch);
      ctx.strokeStyle = 'rgba(207,195,174,.25)';
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + ch / 2);
      ctx.lineTo(cx0 + cw, cy0 + ch / 2);
      ctx.stroke();
      ctx.strokeStyle = '#e2c58e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        const px = cx0 + (i / 139) * cw;
        const py = cy0 + ch / 2 - clamp(hist[i] / 3, -0.9, 0.9) * (ch / 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText('v–t（正为向右）', cx0 + 5, cy0 + 12);
      ctx.restore();
    }

    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.05) : 0.016;
      last = time;
      // 速度平滑衰减（松手停止）
      vSmooth *= Math.pow(0.001, dt);
      if (Math.abs(vSmooth) < 0.005) vSmooth = 0;
      draw(ctx, w, h, time);
      sync();
    });

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const railL = w * 0.16;
      const railR = w * 0.56;
      const railTop = h * 0.24;
      const railBot = h * 0.66;
      const rodX = state.rodX * (railR - railL - 30) + railL + 15;
      return [{ id: 'rod', x: rodX, y: (railTop + railBot) / 2 + 30, r: 40 }];
    };
    const drag = (id, x, y, phase) => {
      if (id !== 'rod') return;
      const railL = stage.w * 0.16;
      const railR = stage.w * 0.56;
      if (phase === 'start') {
        lastX = x;
        return;
      }
      if (phase === 'end') {
        vSmooth = 0;
        return;
      }
      const railSpan = railR - railL - 30;
      state.rodX = clamp((x - railL - 15) / railSpan, 0, 1);
      if (lastX != null) {
        const inst = (x - lastX) / Math.max(0.016, 1 / 60) / 100; // px/frame → m/s 视觉标定
        vSmooth = vSmooth * 0.55 + clamp(inst, -3, 3) * 0.45;
      }
      lastX = x;
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.B = DEFAULTS.B;
        state.rodX = 0.5;
        vSmooth = 0;
        state.hist = [];
        bSlider.set(state.B);
        sync();
      },
    };
  },
};
