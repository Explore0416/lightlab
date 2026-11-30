/* 实验 24 — 单摆与机械能转化 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, slider, segmented, formula, fmt, drawForceArrow, el,
} from '../lib.js';

const DEFAULTS = { L: 1.0, g: 9.8 };
const SCALE = 130; // 米 → 像素

export default {
  title: '单摆与机械能转化',
  subtitle: '动能和重力势能来回变',
  short: 'T = 2π√(L/g)',
  hint: '拖动摆球拉开角度后松手；拖近拖远还能改变摆长',
  principle: `<p>摆球在最高点势能最大、动能为零；摆到最低点时势能最小、动能最大——两者反复转化，总机械能近似保持不变（真实摆会因空气阻力慢慢衰减）。摆的周期 <b>T = 2π√(L/g)</b>，只与摆长和重力加速度有关，<b>与振幅、质量无关</b>（小角度单摆等时性）。</p>
    <div class="formulas"><span class="f">T = 2π √(L/g)</span><span class="f">E动 + E势 = E总</span></div>`,
  notes: [
    '拉得越高（振幅越大），摆到最低点时速度越快，但周期几乎不变。',
    '改变摆长：摆长越长，周期越大；在月球（g = 1.6）上摆得更慢。',
    '能量条实时显示动能与势能的互相转化，总和缓慢衰减（空气阻力）。',
  ],
  questions: [
    '为什么钟摆的摆长做得很长？',
    '荡秋千时怎样摆得更高？能量从哪里来？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      L: DEFAULTS.L,
      g: DEFAULTS.g,
      th: 0.5,        // 当前摆角 rad
      om: 0,          // 角速度
      released: true,
      th0: 0.5,
      hover: null,
      periods: [],
      lastCross: 0,
      lastDir: 1,
    };
    let ro;
    let lSlider;
    let gSeg;
    let statusNote;

    controls.appendChild(hintCard('拖动摆球：直接拖可以拉开任意角度（水平方向还会改变摆长）。松手后观察摆动和能量条的转化。'));

    const setupCard = controlCard('摆的参数');
    lSlider = slider({
      label: '摆长 L',
      min: 0.5, max: 1.6, step: 0.05, value: state.L, unit: 'm', digits: 2,
      onInput: (v) => { state.L = v; sync(); },
    });
    gSeg = segmented({
      label: '重力环境',
      options: [
        { value: '9.8', label: '地球' },
        { value: '1.62', label: '月球' },
        { value: '24.8', label: '木星' },
      ],
      value: '9.8',
      onChange: (v) => { state.g = Number(v); sync(); },
    });
    setupCard.body.append(lSlider.el, gSeg.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'T', label: '理论周期 T = 2π√(L/g)', unit: 's', tone: 'amber' },
      { id: 'Tm', label: '实测周期（自动测）', unit: 's', tone: 'teal' },
      { id: 'A', label: '振幅 θ₀', unit: '°', tone: 'violet' },
      { id: 'v', label: '最低点速度', unit: 'm/s', tone: 'warn' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('T = 2π√(L/g)　　v = √(2gL(1−cosθ₀))'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const T = 2 * Math.PI * Math.sqrt(state.L / state.g);
      ro.set('T', fmt(T, 2));
      ro.set('A', fmt(Math.abs(state.th0) * 57.3, 1));
      ro.set('v', fmt(Math.sqrt(2 * state.g * state.L * (1 - Math.cos(Math.abs(state.th0)))), 2));
      ro.set('Tm', state.periods.length ? fmt(state.periods[state.periods.length - 1], 2) : '—');
      statusNote.innerHTML = `摆长 ${fmt(state.L, 2)} m，g = ${fmt(state.g, 2)} N/kg。振幅变大小、摆球换轻重，周期都不变——试试就知道。`;
    }

    function stepPhysics(dt) {
      if (state.released) {
        const acc = -(state.g / state.L) * Math.sin(state.th) - 0.18 * state.om;
        state.om += acc * dt;
        state.th += state.om * dt;
        // 周期测量：过最低点同方向
        if (state.th * state.lastDir < 0 && state.th !== 0) {
          state.lastDir = Math.sign(state.th) || 1;
        }
        if (Math.abs(state.th) < 0.01 && state.lastCross === 0) {
          state.lastCross = performance.now();
        } else if (Math.abs(state.th) < 0.01 && performance.now() - state.lastCross > 300) {
          const now = performance.now();
          state.periods.push((now - state.lastCross) / 1000);
          if (state.periods.length > 6) state.periods.shift();
          state.lastCross = now;
        }
      }
      if (Math.abs(state.th0) < Math.abs(state.th)) state.th0 = state.th;
      if (Math.abs(state.th0) > 2.4) state.th0 = Math.sign(state.th0) * 2.4;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const pivotX = w * 0.34;
      const pivotY = h * 0.1;
      const ropeLen = clamp(state.L * SCALE, h * 0.18, h * 0.66);
      const bx = pivotX + Math.sin(state.th) * ropeLen;
      const by = pivotY + Math.cos(state.th) * ropeLen;
      const bobR = 13;

      /* 支架 */
      ctx.save();
      ctx.fillStyle = 'rgba(50,42,32,.9)';
      ctx.fillRect(pivotX - 90, pivotY - 12, 180, 10);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(pivotX - 90, pivotY - 12, 180, 10);
      ctx.strokeStyle = 'rgba(207,195,174,.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 4, 0, TAU);
      ctx.stroke();
      ctx.restore();

      /* 摆绳 */
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();

      /* 摆球 */
      ctx.save();
      const g2 = ctx.createRadialGradient(bx - 3, by - 4, 1, bx, by, bobR);
      g2.addColorStop(0, '#e8d5ae');
      g2.addColorStop(1, '#9a7a4e');
      ctx.fillStyle = g2;
      ctx.shadowColor = '#c8a76a';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(bx, by, bobR, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawHandle(ctx, bx, by, {
        color: state.hover === 'bob' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'bob', t: time, size: 0,
      });

      /* 轨迹弧 */
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.16)';
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, ropeLen, Math.PI / 2 - 1.2, Math.PI / 2 + 1.2);
      ctx.stroke();
      ctx.restore();

      /* 角度标注 */
      if (Math.abs(state.th) > 0.03) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,209,102,.4)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(pivotX, pivotY + ropeLen);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, `θ = ${fmt(state.th * 57.3, 1)}°`, pivotX + 30, pivotY + ropeLen * 0.5, {
          size: 8, color: 'rgba(255,214,120,.75)',
        });
      }

      /* 能量条 */
      const ex = w * 0.6;
      const ey = h * 0.14;
      const ew = w * 0.3;
      const y0 = pivotY + ropeLen;
      const hNow = y0 - by;
      const Ep = state.g * 0.05 * hNow / SCALE * 130;
      const Ek = Math.max(0, (state.g * 0.05 * state.L * (1 - Math.cos(state.th0))) - Ep);
      const total = Math.max(state.g * 0.05 * state.L * (1 - Math.cos(state.th0)), 1e-6);
      const bars = [
        { label: '动能 Ek', v: clamp(Ek / total, 0, 1), color: '#c8a76a' },
        { label: '势能 Ep', v: clamp(Ep / total, 0, 1), color: '#8fa99d' },
      ];
      bars.forEach((bar, i) => {
        const y = ey + i * 34;
        ctx.save();
        ctx.fillStyle = 'rgba(207,195,174,.12)';
        ctx.fillRect(ex, y, ew, 16);
        ctx.fillStyle = bar.color;
        ctx.fillRect(ex, y, ew * bar.v, 16);
        ctx.fillStyle = 'rgba(236,227,210,.85)';
        ctx.font = `7.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
        ctx.fillText(`${bar.label} ${(bar.v * 100).toFixed(0)}%`, ex + 4, y + 11);
        ctx.strokeStyle = 'rgba(200,167,106,.3)';
        ctx.strokeRect(ex, y, ew, 16);
        ctx.restore();
      });
      drawPill(ctx, '动能 ↔ 势能 转化（总和缓慢衰减）', ex + ew / 2, ey - 16, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });

      /* 最低点速度矢量 */
      if (Math.abs(state.th) < 0.06 && Math.abs(state.om) > 0.2) {
        const v = state.om * state.L;
        drawForceArrow(ctx, bx, by + bobR + 10, clamp(v * 14, -80, 80), 0, 'rgba(200,167,106,.85)', `v = ${fmt(Math.abs(v), 2)} m/s`);
      }
    }

    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.05) : 0.016;
      last = time;
      stepPhysics(dt);
      draw(ctx, w, h, time);
      sync();
    });

    const handles = () => {
      const h = stage.h;
      const pivotX = stage.w * 0.34;
      const pivotY = h * 0.1;
      const ropeLen = clamp(state.L * SCALE, h * 0.18, h * 0.66);
      return [{
        id: 'bob',
        x: pivotX + Math.sin(state.th) * ropeLen,
        y: pivotY + Math.cos(state.th) * ropeLen,
        r: 34,
      }];
    };
    const drag = (id, x, y, phase) => {
      if (id !== 'bob') return;
      const pivotX = stage.w * 0.34;
      const pivotY = stage.h * 0.1;
      if (phase === 'start') {
        state.released = false;
        state.om = 0;
        state.periods.length = 0;
        state.lastCross = 0;
      }
      const dx = x - pivotX;
      const dy = Math.max(y - pivotY, 30);
      const r = Math.hypot(dx, dy);
      state.th = clamp(Math.atan2(dx, dy), -2.2, 2.2);
      state.th0 = state.th;
      state.L = clamp(r / SCALE, 0.5, 1.6);
      lSlider.set(Math.round(state.L * 20) / 20);
      if (phase === 'end') {
        state.released = true;
        state.periods.length = 0;
        state.lastCross = 0;
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.L = DEFAULTS.L;
        state.g = DEFAULTS.g;
        state.th = 0.5;
        state.th0 = 0.5;
        state.om = 0;
        state.released = true;
        state.periods.length = 0;
        state.lastCross = 0;
        lSlider.set(state.L);
        gSeg.set('9.8');
        sync();
      },
    };
  },
};
