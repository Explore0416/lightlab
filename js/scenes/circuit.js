/* 实验 25 — 简单电路 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, slider, segmented, formula, fmt, roundRectPath, el,
} from '../lib.js';

const R_BULB = 6; // 灯泡电阻 Ω
const DEFAULTS = { cells: 2, closed: true };

export default {
  title: '简单电路',
  subtitle: '通路、断路与短路：先让灯泡亮起来',
  short: '电路的构成',
  hint: '点一下开关（或拖动闸刀）接通电路；加减电池节数看亮度变化',
  principle: `<p>一个基本电路由<b>电源、用电器、开关和导线</b>组成。开关闭合形成<b>通路</b>，电流通过灯泡使其发光；开关断开是<b>断路</b>，没有电流。电池节数越多，电压越高，灯泡越亮（实际电压不要超过灯泡额定电压）。</p>
    <div class="formulas"><span class="f">I = U / R</span><span class="f">P = U · I</span></div>`,
  notes: [
    '闭合开关：电流从电池正极出发，经过灯泡回到负极，形成回路。',
    '电池节数翻倍（电压翻倍），电流与电功率都翻倍，灯泡明显变亮。',
    '绝对不能把电池两极直接用导线连起来——那是短路！',
  ],
  questions: [
    '手电筒里、教室电灯里，开关分别控制哪一部分？',
    '为什么家里的开关要接在火线上？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { cells: DEFAULTS.cells, closed: DEFAULTS.closed, lever: DEFAULTS.closed ? 0 : 1, hover: null };
    let ro;
    let cellSlider;
    let statusNote;
    let electrons = [];

    controls.appendChild(hintCard('点击开关（或拖动闸刀）控制通断；调节电池节数观察灯泡亮度与电流表示数。'));

    const setupCard = controlCard('电源与开关');
    cellSlider = slider({
      label: '电池节数（每节 1.5 V）',
      min: 1, max: 4, step: 1, value: state.cells, unit: '节', digits: 0,
      onInput: (v) => { state.cells = v; sync(); },
    });
    const swBtn = el('button', 'btn-action', state.closed ? '断开开关 <span class="k">OFF</span>' : '闭合开关 <span class="k">ON</span>');
    swBtn.type = 'button';
    swBtn.addEventListener('click', () => toggleSwitch());
    setupCard.body.append(cellSlider.el, swBtn);
    setupCard.body.appendChild(note('电池组电压 U = 1.5 V × 节数。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('电学数据', '实时');
    ro = readout([
      { id: 'U', label: '电压 U', unit: 'V', tone: 'amber' },
      { id: 'I', label: '电流 I = U/R', unit: 'A', tone: 'teal' },
      { id: 'P', label: '电功率 P = UI', unit: 'W', tone: 'violet' },
      { id: 'st', label: '电路状态' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('I = U / R　　P = U · I'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function toggleSwitch() {
      state.closed = !state.closed;
      swBtn.innerHTML = state.closed ? '断开开关 <span class="k">OFF</span>' : '闭合开关 <span class="k">ON</span>';
      sync();
    }

    function sync() {
      const U = state.cells * 1.5;
      const I = state.closed ? U / R_BULB : 0;
      ro.set('U', fmt(U, 1));
      ro.set('I', fmt(I, 2));
      ro.set('P', fmt(U * I, 2));
      ro.set('st', state.closed ? '通路（灯亮）' : '断路（灯灭）');
      statusNote.innerHTML = state.closed
        ? `通路：U = ${fmt(U, 1)} V，灯泡电阻 ${R_BULB} Ω，电流 ${fmt(I, 2)} A，功率 ${fmt(U * I, 2)} W。`
        : '断路：开关断开，电路中没有电流。';
    }

    function circuitPath(w, h) {
      // 返回导线折线（顺时针回路），开关位于底边
      const bx = w * 0.26;
      const by = h * 0.62;
      const bulbX = w * 0.68;
      const bulbY = h * 0.34;
      return [
        { x: bx - 60, y: by },            // 电池负极侧
        { x: bx, y: by },                 // 电池
        { x: bx + 90, y: by },
        { x: bx + 90, y: h * 0.86 },
        { x: bulbX, y: h * 0.86 },        // 开关（底边中段）
        { x: bulbX + 90, y: h * 0.86 },
        { x: bulbX + 90, y: bulbY },
        { x: bulbX, y: bulbY },           // 灯泡
        { x: bx - 60, y: bulbY },
        { x: bx - 60, y: by },
      ];
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const U = state.cells * 1.5;
      const I = state.closed ? U / R_BULB : 0;
      const P = U * I;
      const pts = circuitPath(w, h);

      /* 导线 */
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();

      /* 电流粒子 */
      if (state.closed) {
        const speed = clamp(I * 2.2, 0.4, 3);
        for (let i = 0; i < 14; i++) {
          const t = ((time * speed + i / 14) % 1);
          // 粒子沿路径移动（含拐角近似匀速）
          const segLens = [];
          let total = 0;
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k];
            const b2 = pts[(k + 1) % pts.length];
            const l = Math.hypot(b2.x - a.x, b2.y - a.y);
            segLens.push(l);
            total += l;
          }
          let d0 = t * total;
          let px = pts[0].x;
          let py = pts[0].y;
          for (let k = 0; k < pts.length; k++) {
            if (d0 <= segLens[k]) {
              const a = pts[k];
              const b2 = pts[(k + 1) % pts.length];
              const f = d0 / segLens[k];
              px = a.x + (b2.x - a.x) * f;
              py = a.y + (b2.y - a.y) * f;
              break;
            }
            d0 -= segLens[k];
          }
          ctx.save();
          ctx.fillStyle = 'rgba(255,214,120,.85)';
          ctx.shadowColor = '#ffd166';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      /* 电池组 */
      const bx = pts[1].x;
      const by = pts[1].y;
      ctx.save();
      const cellW = 14;
      for (let i = 0; i < state.cells; i++) {
        const x0 = bx - (state.cells * (cellW + 4)) / 2 + i * (cellW + 4);
        ctx.fillStyle = 'rgba(30,26,20,.95)';
        ctx.fillRect(x0, by - 13, cellW, 26);
        ctx.strokeStyle = 'rgba(200,167,106,.6)';
        ctx.strokeRect(x0, by - 13, cellW, 26);
        // 正负极
        ctx.fillStyle = 'rgba(226,197,142,.9)';
        ctx.fillRect(x0 + cellW - 4, by - 16, 4, 32);
        ctx.fillStyle = 'rgba(143,169,157,.9)';
        ctx.fillRect(x0, by - 16, 2, 32);
      }
      ctx.restore();
      drawPill(ctx, `电池组 ${fmt(U, 1)} V`, bx, by + 32, {
        size: 8.5, color: 'rgba(226,197,142,.85)', border: 'rgba(200,167,106,.2)',
      });

      /* 灯泡 */
      const bulbX = pts[7].x;
      const bulbY = pts[7].y;
      const glow = clamp(P / 3, 0.04, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(bulbX, bulbY, 0, bulbX, bulbY, 24 + glow * 66);
      g.addColorStop(0, `rgba(255,225,160,${0.85 * glow})`);
      g.addColorStop(0.3, `rgba(255,200,110,${0.4 * glow})`);
      g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, 24 + glow * 66, 0, TAU);
      ctx.fill();
      ctx.restore();
      // 灯丝+玻璃泡
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, 17, 0, TAU);
      ctx.fillStyle = `rgba(240,230,210,${0.06 + glow * 0.18})`;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,${Math.round(190 + glow * 50)},${Math.round(120 + glow * 60)},${0.5 + glow * 0.5})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bulbX - 5, bulbY + 15);
      ctx.lineTo(bulbX - 3, bulbY + 2);
      ctx.lineTo(bulbX, bulbY - 4);
      ctx.lineTo(bulbX + 3, bulbY + 2);
      ctx.lineTo(bulbX + 5, bulbY + 15);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, `灯泡 R = ${R_BULB} Ω`, bulbX, bulbY - 34, {
        size: 8.5, color: 'rgba(207,195,174,.7)',
      });

      /* 开关（底边中段） */
      const swX = pts[4].x;
      const swY = pts[4].y;
      const leverLen = 44;
      const ang = state.closed ? 0 : -0.6;
      ctx.save();
      // 触点
      ctx.fillStyle = 'rgba(207,195,174,.85)';
      ctx.beginPath();
      ctx.arc(swX - 26, swY, 3, 0, TAU);
      ctx.arc(swX + 26, swY, 3, 0, TAU);
      ctx.fill();
      // 闸刀
      ctx.strokeStyle = 'rgba(226,197,142,.9)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      const lx = swX - 26 + Math.cos(ang) * leverLen;
      const ly = swY + Math.sin(ang) * leverLen;
      ctx.beginPath();
      ctx.moveTo(swX - 26, swY);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      // 手柄
      ctx.fillStyle = 'rgba(120,90,55,.95)';
      roundRectPath(ctx, lx - 7, ly - 5, 14, 10, 2);
      ctx.fill();
      ctx.restore();
      drawHandle(ctx, swX, swY - 6, {
        color: state.hover === 'switch' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'switch', t: time, size: 0,
      });
      drawPill(ctx, state.closed ? '闭合 · 点击断开' : '断开 · 点击闭合', swX, swY + 22, {
        size: 8, color: state.closed ? 'rgba(143,169,157,.9)' : 'rgba(179,109,92,.9)',
      });

      /* 电流表（串联在右侧竖线） */
      const amX = pts[6].x;
      const amY = h * 0.6;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(amX, amY, 20, 0, TAU);
      ctx.fillStyle = 'rgba(10,8,6,.9)';
      ctx.fill();
      ctx.stroke();
      const na = Math.PI * 0.75 + Math.PI * 1.5 * clamp(I / 1.2, 0, 1);
      ctx.strokeStyle = '#d05a55';
      ctx.beginPath();
      ctx.moveTo(amX, amY);
      ctx.lineTo(amX + Math.cos(na) * 14, amY + Math.sin(na) * 14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.7)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'center';
      ctx.fillText('A', amX, amY + 13);
      ctx.restore();
      drawPill(ctx, `${fmt(I, 2)} A`, amX - 30, amY, {
        size: 8.5, color: 'rgba(143,169,157,.9)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const pts = circuitPath(stage.w, stage.h);
      const swX = pts[4].x;
      const swY = pts[4].y;
      const leverLen = 44;
      const ang = state.closed ? 0 : -0.6;
      return [{
        id: 'switch',
        x: swX - 26 + Math.cos(ang) * leverLen,
        y: swY + Math.sin(ang) * leverLen,
        r: 26,
      }];
    };
    let moved = false;
    const drag = (id, x, y, phase) => {
      if (id !== 'switch') return;
      if (phase === 'start') moved = false;
      if (phase === 'move') moved = true;
      if (phase === 'end' && !moved) toggleSwitch();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.cells = DEFAULTS.cells;
        state.closed = DEFAULTS.closed;
        cellSlider.set(state.cells);
        swBtn.innerHTML = state.closed ? '断开开关 <span class="k">OFF</span>' : '闭合开关 <span class="k">ON</span>';
        sync();
      },
    };
  },
};
