/* 实验 14 — 晶体的熔化与凝固 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, segmented, formula, fmt, el, drawBeaker, drawThermometer,
} from '../lib.js';

const MATERIALS = {
  ice: { name: '碎冰', mp: 0, c: 4.2, ls: 2.1, lf: 334, t0: -18, color: '#cfe4ee', note: '熔点 0 °C' },
  naph: { name: '萘', mp: 80.5, c: 1.8, ls: 1.5, lf: 148, t0: 60, color: '#d8cfe8', note: '熔点 80.5 °C' },
};
const RANGE = { ice: [-25, 25], naph: [40, 105] };
const SCALE_PX = 9; // 每焦耳(示意单位)对应温度

const DEFAULTS = { mat: 'ice', power: 60, mode: 'heat' };

export default {
  title: '晶体的熔化与凝固',
  subtitle: '温度为什么会在熔点“停住”',
  short: '熔化 · 凝固曲线',
  hint: '拖动酒精灯火焰的远近调节火力，观察温度曲线在熔点处停住',
  principle: `<p>晶体有固定的<b>熔点</b>。加热到熔点后，晶体继续<b>吸热</b>但温度保持不变，直到全部熔化成液体；反过来，液体在凝固点放热，温度也保持不变。曲线上的这段“平台”就是晶体最重要的特征。</p>
    <div class="formulas"><span class="f">固态升温 Q = c₁mΔT</span><span class="f">熔化吸热 Q = L·f·m</span><span class="f">液态升温 Q = c₂mΔT</span></div>`,
  notes: [
    '熔化过程中温度计示数不变，但酒精灯在持续供热——热量都用于破坏晶体结构。',
    '切换“加热 / 停止 / 冷却”，观察凝固平台。',
    '非晶体（如蜡、玻璃）没有固定熔点，温度会一直上升。',
  ],
  questions: [
    '0 °C 的冰和 0 °C 的水，哪个更“冷”？为什么伸手摸冰感觉更凉？',
    '为什么海水不易结冰，而淡水在 0 °C 结冰？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      ...DEFAULTS,
      T: MATERIALS[DEFAULTS.mat].t0,
      phase: 'solid', // solid | melting | liquid | freezing
      frac: 0, // 液态质量分数
      t: 0,
      hover: null,
    };
    let ro;
    let graph;
    let powerSlider;
    let modeSeg;
    let matSeg;
    const history = []; // {t, T}

    controls.appendChild(hintCard('拖动酒精灯（或滑块）调节火力，切换加热 / 停止 / 冷却。观察温度曲线在熔点附近出现的“平台”。'));

    const setupCard = controlCard('实验设置');
    matSeg = segmented({
      label: '晶体物质',
      options: [{ value: 'ice', label: '碎冰' }, { value: 'naph', label: '萘' }],
      value: state.mat,
      onChange: (v) => resetTo(v),
    });
    modeSeg = segmented({
      label: '操作',
      options: [
        { value: 'heat', label: '加热' },
        { value: 'hold', label: '停止' },
        { value: 'cool', label: '冷却' },
      ],
      value: state.mode,
      onChange: (v) => { state.mode = v; },
    });
    powerSlider = slider({
      label: '火力 / 冷却功率',
      min: 20, max: 100, step: 1, value: state.power, unit: '%', digits: 0,
      onInput: (v) => { state.power = v; },
    });
    setupCard.body.append(matSeg.el, modeSeg.el, powerSlider.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('温度数据', '实时');
    ro = readout([
      { id: 'T', label: '当前温度', unit: '°C', tone: 'amber' },
      { id: 'mp', label: '熔点', unit: '°C', tone: 'violet' },
      { id: 'frac', label: '已熔化', unit: '%', tone: 'teal' },
      { id: 'time', label: '已进行', unit: 'min', tone: 'teal' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('熔化：吸热，温度保持不变'));
    controls.appendChild(dataCard.el);

    function resetTo(mat) {
      const m = MATERIALS[mat];
      state.mat = mat;
      state.T = m.t0;
      state.frac = 0;
      state.t = 0;
      state.phase = 'solid';
      history.length = 0;
      matSeg.set(mat);
      sync();
    }

    function stepPhysics(dtSec) {
      const m = MATERIALS[state.mat];
      let q = 0;
      if (state.mode === 'heat') q = state.power * 0.55;
      else if (state.mode === 'cool') q = -state.power * 0.5;
      state.t += dtSec;
      if (q > 0) {
        if (state.T < m.mp - 1e-6) {
          state.T = Math.min(m.mp, state.T + (q / (m.ls * 40)) * dtSec);
          state.phase = 'solid';
        } else if (state.frac < 1) {
          state.frac = Math.min(1, state.frac + (q / (m.lf * 12)) * dtSec);
          state.T = m.mp;
          state.phase = 'melting';
        } else {
          state.T += (q / (m.c * 40)) * dtSec;
          state.phase = 'liquid';
        }
      } else if (q < 0) {
        if (state.T > m.mp + 1e-6) {
          state.T = Math.max(m.mp, state.T + (q / (m.c * 40)) * dtSec);
          state.phase = 'liquid';
        } else if (state.frac > 0) {
          state.frac = Math.max(0, state.frac + (q / (m.lf * 12)) * dtSec);
          state.T = m.mp;
          state.phase = 'freezing';
        } else {
          state.T = Math.max(-30, state.T + (q / (m.ls * 40)) * dtSec);
          state.phase = 'solid';
        }
      } else {
        state.phase = state.frac > 0 && state.frac < 1 ? 'melting' : state.frac >= 1 ? 'liquid' : 'solid';
      }
      history.push({ t: state.t, T: state.T });
      if (history.length > 900) history.shift();
    }

    function sync() {
      const m = MATERIALS[state.mat];
      ro.set('T', fmt(state.T, 1));
      ro.set('mp', fmt(m.mp, 1));
      ro.set('frac', fmt(state.frac * 100, 0));
      ro.set('time', fmt(state.t, 0));
      const names = { solid: state.T < m.mp ? '固态（升温中）' : '固态', melting: '熔化中（温度不变）', liquid: state.T > m.mp ? '液态（升温中）' : '液态', freezing: '凝固中（温度不变）' };
      return names[state.phase];
    }

    function draw(ctx, w, h, time, dt) {
      stepPhysics(Math.min(dt, 0.05) * 3);
      stageBase(ctx, w, h);
      const m = MATERIALS[state.mat];
      const tableY = h * 0.8;
      const cx = w * 0.28;
      const bw = Math.min(w * 0.16, 150);
      const bh = h * 0.34;
      const phaseName = sync();

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(56,44,30,.32)');
      floor.addColorStop(1, 'rgba(4,3,2,0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.strokeStyle = 'rgba(200,167,106,.2)';
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(w, tableY);
      ctx.stroke();
      // 三脚架
      ctx.strokeStyle = 'rgba(120,100,70,.8)';
      ctx.lineWidth = 2.4;
      const standTop = tableY - bh - 26;
      for (const dx of [-bw * 0.4, 0, bw * 0.4]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * 0.4, tableY);
        ctx.lineTo(cx + dx, standTop);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.44, standTop);
      ctx.lineTo(cx + bw * 0.44, standTop);
      ctx.stroke();
      // 石棉网
      ctx.fillStyle = 'rgba(180,175,165,.35)';
      ctx.fillRect(cx - bw * 0.4, standTop - 4, bw * 0.8, 4);
      ctx.restore();

      /* 烧杯 + 物质 */
      const fill = 0.62;
      const waterTop = tableY - 4 - (bh - 6) * fill;
      drawBeaker(ctx, cx, tableY - 4, bw, bh, 0.6, {
        water: state.mat === 'ice' ? 'rgba(120,170,200,.22)' : 'rgba(190,170,220,.16)',
      });
      // 固态晶体块
      const solidFrac = 1 - state.frac;
      if (solidFrac > 0.02) {
        ctx.save();
        ctx.fillStyle = m.color;
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        const nChunks = 7;
        for (let i = 0; i < nChunks; i++) {
          const px = cx - bw * 0.32 + ((i * 37) % Math.round(bw * 0.64));
          const py = tableY - 8 - ((i * 23) % Math.round((bh * fill) * 0.5));
          const size = (5 + (i % 3) * 3) * (0.55 + solidFrac * 0.45);
          ctx.beginPath();
          ctx.moveTo(px, py - size);
          ctx.lineTo(px + size, py - size * 0.3);
          ctx.lineTo(px + size * 0.7, py);
          ctx.lineTo(px - size * 0.6, py);
          ctx.closePath();
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      // 液面颜色
      if (state.frac > 0.05) {
        ctx.save();
        ctx.fillStyle = 'rgba(200,210,230,.12)';
        ctx.fillRect(cx - bw / 2 + 2, waterTop, bw - 4, tableY - 8 - waterTop);
        ctx.restore();
      }
      drawPill(ctx, `${m.name}（${m.note}）`, cx, tableY - bh + 4, {
        size: 8.5, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.16)',
      });

      /* 温度计 */
      const tmX = cx + bw * 0.72;
      const tmTop = waterTop - 66;
      drawThermometer(ctx, tmX, tmTop, waterTop + (tableY - waterTop) * 0.55 - tmTop, state.T, RANGE[state.mat]);
      drawPill(ctx, `${fmt(state.T, 1)} °C`, tmX, tmTop - 16, {
        size: 9.5, color: 'rgba(226,197,142,.9)', border: 'rgba(200,167,106,.22)',
      });

      /* 酒精灯 */
      const lampX = cx - bw * 0.62;
      const flameY = tableY - 30;
      ctx.save();
      // 灯体
      ctx.fillStyle = 'rgba(90,110,150,.4)';
      ctx.beginPath();
      ctx.moveTo(lampX - 16, tableY);
      ctx.lineTo(lampX + 16, tableY);
      ctx.lineTo(lampX + 12, tableY - 16);
      ctx.lineTo(lampX - 12, tableY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,190,240,.35)';
      ctx.stroke();
      // 灯芯
      ctx.strokeStyle = 'rgba(226,210,180,.7)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(lampX, tableY - 16);
      ctx.lineTo(lampX, tableY - 24);
      ctx.stroke();
      // 火焰
      const on = state.mode === 'heat';
      const fh = on ? 16 + state.power * 0.16 : 0;
      if (fh > 1) {
        const flick = Math.sin(time * 9) * 1.5;
        const fg = ctx.createRadialGradient(lampX, flameY - fh * 0.4, 0, lampX, flameY - fh * 0.4, fh);
        fg.addColorStop(0, '#fff6dd');
        fg.addColorStop(0.45, '#ffc36b');
        fg.addColorStop(1, 'rgba(255,110,50,0)');
        ctx.fillStyle = fg;
        ctx.shadowColor = '#ffb060';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.moveTo(lampX, flameY - fh - 6 + flick);
        ctx.bezierCurveTo(lampX + 8, flameY - fh * 0.4, lampX + 6, flameY, lampX, flameY);
        ctx.bezierCurveTo(lampX - 6, flameY, lampX - 8, flameY - fh * 0.4, lampX, flameY - fh - 6 + flick);
        ctx.fill();
        ctx.shadowBlur = 0;
        // 拖动手柄
        drawHandle(ctx, lampX, flameY - fh - 18, {
          color: state.hover === 'flame' ? '#ffe2ae' : '#c8a76a',
          hover: state.hover === 'flame', t: time, size: 3.6,
        });
      }
      ctx.restore();
      drawPill(ctx, on ? '酒精灯（加热）' : '已熄灭', lampX, tableY + 16, {
        size: 8.5, color: on ? 'rgba(255,190,120,.85)' : 'rgba(140,130,115,.7)',
      });

      /* T-t 曲线 */
      const gx = w * 0.52;
      const gy = h * 0.12;
      const gw = w * 0.42;
      const gh = h * 0.6;
      const [lo, hi] = RANGE[state.mat];
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.92)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(gx, gy, gw, gh);
      // 熔点虚线
      const mpY = gy + gh - ((m.mp - lo) / (hi - lo)) * gh;
      ctx.strokeStyle = 'rgba(177,140,255,.5)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(gx, mpY);
      ctx.lineTo(gx + gw, mpY);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPill(ctx, `熔点 ${m.mp} °C`, gx + gw - 44, mpY - 12, {
        size: 8, color: 'rgba(200,180,255,.85)', border: 'rgba(177,140,255,.3)',
      });
      // 轴标
      ctx.fillStyle = 'rgba(207,195,174,.5)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText(`${hi}°C`, gx + 4, gy + 10);
      ctx.fillText(`${lo}°C`, gx + 4, gy + gh - 4);
      ctx.fillText('t →', gx + gw - 20, gy + gh - 4);
      // 曲线
      if (history.length > 1) {
        const tMax = Math.max(state.t, 60);
        ctx.strokeStyle = '#8fa99d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < history.length; i++) {
          const px = gx + Math.min(1, history[i].t / tMax) * (gw - 12);
          const py = gy + gh - ((history[i].T - lo) / (hi - lo)) * (gh - 10) - 5;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, '温度—时间图像', gx + gw / 2, gy - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });
      drawPill(ctx, phaseName, gx + gw / 2, gy + gh + 18, {
        size: 9, color: state.phase === 'melting' || state.phase === 'freezing' ? 'rgba(200,180,255,.9)' : 'rgba(143,169,157,.85)',
      });
    }

    stage.setDraw(draw);
    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.08) : 0.016;
      last = time;
      draw(ctx, w, h, time, dt);
    });

    const handles = () => {
      const h = stage.h;
      const w = stage.w;
      const cx = w * 0.28;
      const bw = Math.min(w * 0.16, 150);
      const bh = h * 0.34;
      const tableY = h * 0.8;
      const lampX = cx - bw * 0.62;
      const fh = state.mode === 'heat' ? 16 + state.power * 0.16 : 16;
      return [{ id: 'flame', x: lampX, y: tableY - 30 - fh - 18, r: 28 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'flame') return;
      const tableY = stage.h * 0.8;
      const dist = clamp(tableY - 30 - y, 6, 130);
      state.power = clamp(130 - dist, 20, 100);
      powerSlider.set(Math.round(state.power));
      if (dist > 90 && state.mode !== 'heat') {
        state.mode = 'heat';
        modeSeg.set('heat');
      }
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        resetTo(state.mat);
      },
    };
  },
};
