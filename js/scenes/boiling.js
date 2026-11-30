/* 实验 15 — 水的沸腾 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, segmented, formula, fmt, el, drawBeaker, drawThermometer,
} from '../lib.js';

const SCENARIOS = {
  plain: { name: '标准大气压', bp: 100 },
  plateau: { name: '高原（气压低）', bp: 87 },
  cooker: { name: '高压锅（气压高）', bp: 118 },
};
const DEFAULTS = { power: 65, scenario: 'plain' };

export default {
  title: '水的沸腾',
  subtitle: '沸腾时温度还会继续升高吗',
  short: '沸点 · 气泡',
  hint: '拖动火焰调节火力；切换气压情景，看沸点如何变化',
  principle: `<p>水在<b>沸点</b>沸腾：内部和表面同时发生剧烈汽化，产生大量气泡。沸腾过程中水<b>持续吸热</b>，但<b>温度保持不变</b>。气压越低，沸点越低——高原上水不到 100 °C 就沸腾了。</p>
    <div class="formulas"><span class="f">沸腾：吸热，温度不变</span><span class="f">气压 ↑ → 沸点 ↑</span></div>`,
  notes: [
    '沸腾前：底部偶有小气泡，上升中变小消失（水温还没整体到位）。',
    '沸腾时：大量气泡从底部一直冲到水面破裂，温度计停在沸点不再上升。',
    '高原气压低，水约 87 °C 就沸腾；高压锅内气压高，沸点可达 118 °C。',
  ],
  questions: [
    '为什么“扬汤止沸”只是暂时止沸，而“釜底抽薪”更彻底？',
    '用纸锅烧水，纸为什么不会被火烧着？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      power: DEFAULTS.power,
      scenario: DEFAULTS.scenario,
      T: 20,
      t: 0,
      hover: null,
    };
    let ro;
    let powerSlider;
    let scenSeg;
    const history = [];

    controls.appendChild(hintCard('拖动火焰调节火力。水沸腾后温度保持不变；切换“高原 / 标准 / 高压锅”观察沸点变化。'));

    const setupCard = controlCard('实验设置');
    scenSeg = segmented({
      label: '气压情景',
      options: [
        { value: 'plateau', label: '高原' },
        { value: 'plain', label: '标准' },
        { value: 'cooker', label: '高压锅' },
      ],
      value: state.scenario,
      onChange: (v) => { state.scenario = v; sync(); },
    });
    powerSlider = slider({
      label: '火力',
      min: 20, max: 100, step: 1, value: state.power, unit: '%', digits: 0,
      onInput: (v) => { state.power = v; },
    });
    setupCard.body.append(scenSeg.el, powerSlider.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('温度数据', '实时');
    ro = readout([
      { id: 'T', label: '当前温度', unit: '°C', tone: 'amber' },
      { id: 'bp', label: '当前气压下沸点', unit: '°C', tone: 'violet' },
      { id: 'state', label: '状态' },
      { id: 'time', label: '已加热', unit: 'min', tone: 'teal' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('沸腾：不断吸热，温度不变'));
    controls.appendChild(dataCard.el);

    function sync() {
      const bp = SCENARIOS[state.scenario].bp;
      ro.set('T', fmt(state.T, 1));
      ro.set('bp', fmt(bp, 0));
      const boiling = state.T >= bp - 0.3;
      ro.set('state', boiling ? '沸腾中' : state.T >= bp - 6 ? '接近沸腾' : '加热升温');
      ro.set('time', fmt(state.t, 0));
    }

    function stepPhysics(dt) {
      const bp = SCENARIOS[state.scenario].bp;
      state.t += dt;
      if (state.T < bp) {
        const near = Math.max(0.25, (bp - state.T) * 0.06);
        state.T = Math.min(bp, state.T + state.power * 0.09 * dt * Math.max(near, 0.3));
        if (state.T >= bp) state.T = bp;
      } else {
        state.T = bp;
      }
      history.push({ t: state.t, T: state.T });
      if (history.length > 900) history.shift();
    }

    function draw(ctx, w, h, time, dt) {
      stepPhysics(Math.min(dt, 0.05) * 2.4);
      stageBase(ctx, w, h);
      const bp = SCENARIOS[state.scenario].bp;
      const boiling = state.T >= bp - 0.3;
      const tableY = h * 0.8;
      const cx = w * 0.28;
      const bw = Math.min(w * 0.15, 140);
      const bh = h * 0.34;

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
      const standTop = tableY - bh - 26;
      ctx.strokeStyle = 'rgba(120,100,70,.8)';
      ctx.lineWidth = 2.4;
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
      ctx.fillStyle = 'rgba(180,175,165,.35)';
      ctx.fillRect(cx - bw * 0.4, standTop - 4, bw * 0.8, 4);
      ctx.restore();

      /* 烧杯与水 */
      const fill = 0.6;
      const waterTop = tableY - 4 - (bh - 6) * fill;
      drawBeaker(ctx, cx, tableY - 4, bw, bh, fill, { water: 'rgba(90,140,190,.26)' });

      /* 气泡 */
      const bottomY = tableY - 8;
      const heat = clamp((state.T - 60) / (bp - 60), 0, 1);
      const bubbles = [];
      const rate = boiling ? 26 : Math.floor(heat * 7);
      for (let i = 0; i < rate; i++) {
        const seed = (i * 977 + Math.floor(time * 160)) % 89;
        const prog = ((time * (boiling ? 1.4 : 0.8) + (seed % 17) / 17) % 1);
        const bx = cx - bw * 0.34 + ((seed * 53) % Math.round(bw * 0.68));
        const r0 = (boiling ? 2.2 : 1.4) + (seed % 5) * 0.5;
        // 沸腾前小泡上升变小；沸腾时泡一路变大
        const y = bottomY - prog * (bottomY - waterTop - 4);
        const r = boiling ? r0 * (1 + prog * 1.6) : Math.max(0.6, r0 * (1 - prog * 1.4));
        if (r > 0.5) bubbles.push({ x: bx + Math.sin(prog * 12 + i) * 2.4, y, r });
      }
      ctx.save();
      for (const b of bubbles) {
        ctx.strokeStyle = 'rgba(220,240,255,.55)';
        ctx.fillStyle = 'rgba(220,240,255,.10)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      /* 水蒸气 */
      if (boiling) {
        ctx.save();
        for (let i = 0; i < 5; i++) {
          const prog = ((time * 0.5 + i * 0.2) % 1);
          const sx = cx - 20 + ((i * 31) % 40) + Math.sin(time * 2 + i) * 8;
          const sy = waterTop - prog * 90;
          ctx.globalAlpha = clamp(0.3 * (1 - prog), 0, 0.3);
          ctx.fillStyle = '#dfe9f2';
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + prog * 14, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      drawPill(ctx, `${SCENARIOS[state.scenario].name} · 沸点 ${bp} °C`, cx, tableY - bh + 2, {
        size: 8.5, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.16)',
      });

      /* 温度计 */
      const tmX = cx + bw * 0.75;
      const tmTop = waterTop - 66;
      drawThermometer(ctx, tmX, tmTop, (tableY - waterTop) * 0.62, state.T, [20, 125]);
      drawPill(ctx, `${fmt(state.T, 1)} °C`, tmX, tmTop - 14, {
        size: 9.5, color: 'rgba(226,197,142,.9)', border: 'rgba(200,167,106,.22)',
      });

      /* 火焰 */
      const lampX = cx - bw * 0.6;
      const flameY = tableY - 30;
      const fh = 14 + state.power * 0.15;
      ctx.save();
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
      ctx.strokeStyle = 'rgba(226,210,180,.7)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(lampX, tableY - 16);
      ctx.lineTo(lampX, tableY - 24);
      ctx.stroke();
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
      ctx.restore();
      drawHandle(ctx, lampX, flameY - fh - 18, {
        color: state.hover === 'flame' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'flame', t: time, size: 3.6,
      });
      drawPill(ctx, '拖动调火力', lampX, tableY + 16, { size: 8.5, color: 'rgba(255,190,120,.8)' });

      /* T-t 图 */
      const gx = w * 0.52;
      const gy = h * 0.12;
      const gw = w * 0.42;
      const gh = h * 0.6;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.92)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(gx, gy, gw, gh);
      const bpY = gy + gh - ((bp - 20) / 105) * gh;
      ctx.strokeStyle = 'rgba(177,140,255,.5)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(gx, bpY);
      ctx.lineTo(gx + gw, bpY);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPill(ctx, `沸点 ${bp} °C`, gx + gw - 40, bpY - 12, {
        size: 8, color: 'rgba(200,180,255,.85)', border: 'rgba(177,140,255,.3)',
      });
      ctx.fillStyle = 'rgba(207,195,174,.5)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText('125°C', gx + 4, gy + 10);
      ctx.fillText('20°C', gx + 4, gy + gh - 4);
      ctx.fillText('t →', gx + gw - 20, gy + gh - 4);
      if (history.length > 1) {
        const tMax = Math.max(state.t, 50);
        ctx.strokeStyle = '#8fa99d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < history.length; i++) {
          const px = gx + Math.min(1, history[i].t / tMax) * (gw - 12);
          const py = gy + gh - ((history[i].T - 20) / 105) * (gh - 10) - 5;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, '温度—时间图像', gx + gw / 2, gy - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });
      drawPill(ctx, boiling ? '沸腾中：温度不变' : '加热升温中', gx + gw / 2, gy + gh + 18, {
        size: 9, color: boiling ? 'rgba(143,169,157,.95)' : 'rgba(207,195,174,.7)',
      });
    }

    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.08) : 0.016;
      last = time;
      draw(ctx, w, h, time, dt);
    });

    const handles = () => {
      const h = stage.h;
      const w = stage.w;
      const bw = Math.min(w * 0.15, 140);
      const tableY = h * 0.8;
      const lampX = w * 0.28 - bw * 0.6;
      const fh = 14 + state.power * 0.15;
      return [{ id: 'flame', x: lampX, y: tableY - 30 - fh - 18, r: 28 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'flame') return;
      const tableY = stage.h * 0.8;
      const dist = clamp(tableY - 30 - y, 6, 130);
      state.power = clamp(130 - dist, 20, 100);
      powerSlider.set(Math.round(state.power));
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.T = 20;
        state.t = 0;
        state.power = DEFAULTS.power;
        state.scenario = DEFAULTS.scenario;
        history.length = 0;
        powerSlider.set(state.power);
        scenSeg.set(state.scenario);
        sync();
      },
    };
  },
};
