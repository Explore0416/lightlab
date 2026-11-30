/* 实验 26 — 欧姆定律（伏安法） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, segmented, slider, formula, fmt, el, drawGauge, roundRectPath,
} from '../lib.js';

const DEFAULTS = { U: 6, Rh: 8, R: 10 };

export default {
  title: '欧姆定律',
  subtitle: '电流跟电压成正比、跟电阻成反比',
  short: 'I = U / R',
  hint: '拖动滑动变阻器改变电阻，调节电源电压，U–I 图像是一条过原点的直线',
  principle: `<p>导体中的电流跟导体两端的<b>电压成正比</b>，跟导体的<b>电阻成反比</b>：I = U/R。伏安法用电压表测 U、电流表测 I，改变滑动变阻器的阻值获得多组数据，就能验证这一规律。</p>
    <div class="formulas"><span class="f">I = U / R</span><span class="f">U = I·R</span><span class="f">P = U·I</span></div>`,
  notes: [
    '保持 R 不变：电压升高，电流按比例增大（正比）。',
    '保持 U 不变：定值电阻越大，电流越小（反比）。',
    '滑动变阻器在本实验中起“调节与保护电路”的作用。',
  ],
  questions: [
    '研究“电流与电阻的关系”时，为什么要保持电阻两端电压不变？',
    '白炽灯点亮后电阻为什么会变大？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null };
    let ro;
    let uSlider;
    let rSeg;
    let statusNote;
    const points = [];

    controls.appendChild(hintCard('拖动画面里的滑动变阻器滑片，或用滑块调节电压；换不同定值电阻对比。'));

    const setupCard = controlCard('电源与电阻');
    uSlider = slider({
      label: '电源电压 U',
      min: 1.5, max: 9, step: 0.1, value: state.U, unit: 'V', digits: 1,
      onInput: (v) => { state.U = v; sync(); },
    });
    rSeg = segmented({
      label: '定值电阻 R',
      options: [
        { value: '5', label: '5 Ω' }, { value: '10', label: '10 Ω' }, { value: '15', label: '15 Ω' },
      ],
      value: '10',
      onChange: (v) => { state.R = Number(v); points.length = 0; sync(); },
    });
    setupCard.body.append(uSlider.el, rSeg.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'U', label: '电压表 U（R 两端）', unit: 'V', tone: 'amber' },
      { id: 'I', label: '电流表 I', unit: 'A', tone: 'teal' },
      { id: 'Rh', label: '滑动变阻器 R′', unit: 'Ω', tone: 'violet' },
      { id: 'P', label: 'R 的功率 P = UI', unit: 'W', tone: 'warn' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('I = U / (R + R′)　UR = I·R'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const I = state.U / (state.R + state.Rh);
      const UR = I * state.R;
      ro.set('U', fmt(UR, 2));
      ro.set('I', fmt(I, 3));
      ro.set('Rh', fmt(state.Rh, 1));
      ro.set('P', fmt(UR * I, 2));
      statusNote.innerHTML = `干路电流 ${fmt(I, 3)} A；R 两端电压 ${fmt(UR, 2)} V。保持 R 不变，只调 R′ 就能得到一组 (U, I) 数据点。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const I = state.U / (state.R + state.Rh);
      const UR = I * state.R;

      /* 电路图 */
      const lx = w * 0.12;
      const rx = w * 0.6;
      const ty = h * 0.3;
      const by = h * 0.82;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.65)';
      ctx.lineWidth = 2;
      // 回路
      ctx.beginPath();
      ctx.moveTo(lx, ty + 30);
      ctx.lineTo(lx, by);
      ctx.lineTo(rx + 90, by);
      ctx.lineTo(rx + 90, ty + 30);
      ctx.lineTo(lx, ty + 30);
      ctx.stroke();
      // 电源（上边）
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 2; i++) {
        const x0 = lx + 40 + i * 22;
        ctx.beginPath();
        ctx.moveTo(x0, ty + 22);
        ctx.lineTo(x0, ty + 38);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x0 + 8, ty + 27);
        ctx.lineTo(x0 + 8, ty + 33);
        ctx.stroke();
        ctx.lineWidth = 2.4;
      }
      drawPill(ctx, `电源 ${fmt(state.U, 1)} V`, lx + 60, ty + 8, {
        size: 8.5, color: 'rgba(226,197,142,.85)',
      });
      // 定值电阻（右边）
      ctx.strokeRect(rx + 74, (ty + by) / 2 - 16, 32, 32);
      ctx.fillStyle = 'rgba(207,195,174,.7)';
      ctx.font = `7px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'left';
      ctx.fillText(`R = ${state.R} Ω`, rx + 112, (ty + by) / 2);
      // 电流表（下边）
      ctx.beginPath();
      ctx.arc((lx + rx) / 2, by, 18, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.75)';
      ctx.textAlign = 'center';
      ctx.fillText('A', (lx + rx) / 2, by + 4);
      // 电压表（并联定值电阻）
      ctx.beginPath();
      ctx.moveTo(rx + 90, (ty + by) / 2 - 16);
      ctx.lineTo(rx + 90, ty + 60);
      ctx.lineTo(rx + 128, ty + 60);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx + 144, ty + 60, 18, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.75)';
      ctx.fillText('V', rx + 144, ty + 64);
      ctx.restore();

      /* 滑动变阻器（下边，可拖动滑片） */
      const rhX0 = lx + 40;
      const rhY = by + 44;
      const rhW = w * 0.3;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.55)';
      ctx.strokeRect(rhX0, rhY, rhW, 14);
      // 线圈
      ctx.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const x0 = rhX0 + 4 + ((rhW - 8) * i) / 15;
        ctx.beginPath();
        ctx.moveTo(x0, rhY + 2);
        ctx.lineTo(x0 + (rhW - 8) / 15 * 0.5, rhY + 12);
        ctx.stroke();
      }
      // 接线柱 + 上方金属杆
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rhX0 + 6, rhY);
      ctx.lineTo(rhX0 + 6, rhY - 16);
      ctx.lineTo(rhX0 + rhW - 6, rhY - 16);
      ctx.lineTo(rhX0 + rhW - 6, rhY);
      ctx.stroke();
      ctx.restore();
      const sliderFrac = state.Rh / 20;
      const spX = rhX0 + 6 + (rhW - 12) * sliderFrac;
      ctx.save();
      ctx.fillStyle = '#c8a76a';
      ctx.shadowColor = '#c8a76a';
      ctx.shadowBlur = 10;
      roundRectPath(ctx, spX - 7, rhY - 22, 14, 20, 2);
      ctx.fill();
      ctx.restore();
      drawHandle(ctx, spX, rhY - 26, {
        color: state.hover === 'rh' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'rh', t: time, size: 3.6,
      });
      drawPill(ctx, `滑动变阻器 R′ = ${fmt(state.Rh, 1)} Ω`, rhX0 + rhW / 2, rhY + 30, {
        size: 8.5, color: 'rgba(207,195,174,.7)',
      });

      /* U-I 图像 */
      const gx = w * 0.64;
      const gy = h * 0.14;
      const gw = w * 0.3;
      const gh = h * 0.6;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.92)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(207,195,174,.3)';
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.stroke();
      // 理论线：UR = I·R
      const iMax = 9 / state.R;
      const uMax = 9;
      ctx.strokeStyle = 'rgba(143,169,157,.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh - (uMax / (iMax * state.R)) * gh * 0.95);
      ctx.stroke();
      // 记录点（拖动时记录）
      ctx.fillStyle = '#e2c58e';
      for (const pt of points) {
        const px = gx + clamp(pt.I / iMax, 0, 1) * gw;
        const py = gy + gh - clamp(pt.U / uMax, 0, 1) * gh * 0.95;
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, TAU);
        ctx.fill();
      }
      // 当前点
      const cx0 = gx + clamp(I / iMax, 0, 1) * gw;
      const cy0 = gy + gh - clamp(UR / uMax, 0, 1) * gh * 0.95;
      ctx.strokeStyle = '#e2c58e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx0, cy0, 4.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'left';
      ctx.fillText('U/V', gx + 5, gy + 11);
      ctx.fillText('I/A →', gx + gw - 30, gy + gh - 5);
      ctx.restore();
      drawPill(ctx, `U–I 图像（R = ${state.R} Ω，斜率 = R）`, gx + gw / 2, gy - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });

      /* 表盘 */
      drawGauge(ctx, w * 0.78, h * 0.85, 34, UR / 9, 'V', '0-9');
      drawGauge(ctx, w * 0.92, h * 0.85, 34, I / (9 / state.R), 'A', '');
    }

    let lastRec = 0;
    stage.setDraw((ctx, w, h, time) => {
      if (time - lastRec > 0.5) {
        const I = state.U / (state.R + state.Rh);
        const UR = I * state.R;
        const lastPt = points[points.length - 1];
        if (!lastPt || Math.abs(lastPt.I - I) > 0.004) points.push({ I, U: UR });
        if (points.length > 40) points.shift();
        lastRec = time;
      }
      draw(ctx, w, h, time);
    });

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const rhX0 = w * 0.12 + 40;
      const rhW = w * 0.3;
      const spX = rhX0 + 6 + (rhW - 12) * (state.Rh / 20);
      return [{ id: 'rh', x: spX, y: h * 0.82 + 44 - 26, r: 30 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'rh') return;
      const w = stage.w;
      const rhX0 = w * 0.12 + 40;
      const rhW = w * 0.3;
      state.Rh = clamp(((x - rhX0 - 6) / (rhW - 12)) * 20, 0, 20);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.U = DEFAULTS.U;
        state.Rh = DEFAULTS.Rh;
        state.R = DEFAULTS.R;
        points.length = 0;
        uSlider.set(state.U);
        rSeg.set('10');
        sync();
      },
    };
  },
};
