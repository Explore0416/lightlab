/* 实验 13 — 声音的传播（真空罩） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, formula, fmt, el, tween, roundRectPath,
} from '../lib.js';

const DEFAULTS = { vac: 0 };
const G = 9.8;

export default {
  title: '声音的传播',
  subtitle: '把钟罩里的空气抽走会怎样',
  short: '真空不能传声',
  hint: '按住抽气筒手柄向下拖动抽气，或使用滑块；听一听铃声的变化',
  principle: `<p>声音的传播需要<b>介质</b>，固体、液体、气体都能传声，<b>真空不能传声</b>。抽气机把玻璃罩内的空气逐渐抽走，听到的铃声会越来越小。</p>
    <div class="formulas"><span class="f">15 °C 空气中 v ≈ 340 m/s</span><span class="f">真空 → 无法传声</span></div>`,
  notes: [
    '不断抽气，气压降低，铃声逐渐变小，但通常不会完全消失——因为很难抽成绝对真空。',
    '放开手柄让空气回到罩内，铃声又变大。',
    '电铃仍在振动（锤在敲），只是声音传不出来——“看得到振动，听不到声音”。',
  ],
  questions: [
    '月球上宇航员为什么要靠无线电交谈？',
    '把闹钟放在水里仍能听到声音，说明了什么？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { vac: DEFAULTS.vac, pump: 0, hover: null, ringing: true };
    let ro;
    let vacSlider;
    let cancelPump = null;

    const stopPump = () => {
      cancelPump?.();
      cancelPump = null;
    };

    controls.appendChild(hintCard('抓住抽气筒手柄向下拖动即可抽气（可连续拖动）；也可以用滑块直接设定抽气程度。'));

    const pumpCard = controlCard('抽气机');
    vacSlider = slider({
      label: '抽气程度',
      min: 0, max: 100, step: 1, value: state.vac, unit: '%', digits: 0,
      onInput: (v) => {
        stopPump();
        state.vac = v;
      },
    });
    pumpCard.body.appendChild(vacSlider.el);
    const btnRow = el('div', 'action-row');
    const pumpBtn = el('button', 'btn-action', '抽气 <span class="k">PUMP</span>');
    const releaseBtn = el('button', 'btn-action', '放气 <span class="k">VENT</span>');
    pumpBtn.type = 'button';
    releaseBtn.type = 'button';
    pumpBtn.addEventListener('click', () => {
      stopPump();
      cancelPump = tween({
        from: state.vac, to: 100, duration: 2600,
        onUpdate: (v) => { state.vac = v; vacSlider.set(Math.round(v)); },
        onComplete: () => { state.vac = 100; cancelPump = null; },
      });
    });
    releaseBtn.addEventListener('click', () => {
      stopPump();
      cancelPump = tween({
        from: state.vac, to: 0, duration: 1200,
        onUpdate: (v) => { state.vac = v; vacSlider.set(Math.round(v)); },
        onComplete: () => { state.vac = 0; cancelPump = null; },
      });
    });
    btnRow.append(pumpBtn, releaseBtn);
    pumpCard.body.appendChild(btnRow);
    pumpCard.body.appendChild(note('抽气筒在画面右下方，拖动手柄也可以抽气。'));
    controls.appendChild(pumpCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'p', label: '罩内气压', unit: 'kPa', tone: 'amber' },
      { id: 'loud', label: '相对响度', unit: '%', tone: 'teal' },
      { id: 'db', label: '响度级（约）', unit: 'dB', tone: 'violet' },
      { id: 'v', label: '锤击频率', unit: 'Hz' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('响度随介质减少而减小'));
    dataCard.body.appendChild(note('实验中无法抽成绝对真空，所以铃声变小但不会完全消失。'));
    controls.appendChild(dataCard.el);

    function sync() {
      const p = 101.3 * (1 - 0.985 * (state.vac / 100));
      const loud = Math.pow(1 - state.vac / 100, 1.6);
      ro.set('p', fmt(p, 1));
      ro.set('loud', fmt(loud * 100, 0));
      ro.set('db', fmt(20 * Math.log10(Math.max(loud, 0.003)) + 62, 0));
      ro.set('v', '2');
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const tableY = h * 0.74;
      const cx = w * 0.36;
      const jarR = Math.min(w * 0.13, h * 0.24);
      const jarTop = tableY - jarR * 2.4;
      const loud = Math.pow(1 - state.vac / 100, 1.6);

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(56,44,30,.32)');
      floor.addColorStop(1, 'rgba(4,3,2,0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.strokeStyle = 'rgba(200,167,106,.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(w, tableY);
      ctx.stroke();
      // 软木塞垫
      ctx.fillStyle = 'rgba(120,90,55,.5)';
      roundRectPath(ctx, cx - jarR * 0.8, tableY - 10, jarR * 1.6, 10, 2);
      ctx.fill();
      ctx.restore();

      /* 玻璃钟罩 */
      ctx.save();
      const jar = ctx.createLinearGradient(cx - jarR, 0, cx + jarR, 0);
      jar.addColorStop(0, 'rgba(143,169,157,.14)');
      jar.addColorStop(0.42, 'rgba(226,236,230,.16)');
      jar.addColorStop(1, 'rgba(120,145,135,.10)');
      ctx.fillStyle = jar;
      ctx.beginPath();
      ctx.moveTo(cx - jarR, tableY - 10);
      ctx.lineTo(cx - jarR, jarTop + jarR * 0.8);
      ctx.quadraticCurveTo(cx - jarR, jarTop, cx, jarTop);
      ctx.quadraticCurveTo(cx + jarR, jarTop, cx + jarR, jarTop + jarR * 0.8);
      ctx.lineTo(cx + jarR, tableY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,205,200,.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 高光
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      ctx.ellipse(cx - jarR * 0.45, jarTop + jarR, jarR * 0.16, jarR * 0.9, 0.1, 0, TAU);
      ctx.stroke();
      // 顶部抽气嘴 + 接管
      ctx.strokeStyle = 'rgba(207,195,174,.6)';
      ctx.beginPath();
      ctx.moveTo(cx, jarTop - 2);
      ctx.lineTo(cx, jarTop - 16);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '玻璃钟罩', cx - jarR - 44, jarTop + 26, {
        size: 8.5, color: 'rgba(160,205,200,.7)', border: 'rgba(143,169,157,.2)',
      });

      /* 电铃 */
      const bellY = tableY - 10 - jarR * 0.7;
      ctx.save();
      // 电磁铁座
      ctx.fillStyle = 'rgba(60,50,38,.9)';
      roundRectPath(ctx, cx - 14, bellY - 8, 28, 14, 2);
      ctx.fill();
      // 铃（碗形）
      ctx.fillStyle = 'rgba(205,160,110,.95)';
      ctx.beginPath();
      ctx.arc(cx + 10, bellY + 16, 20, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + 10, bellY + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,197,142,.5)';
      ctx.stroke();
      // 锤摆动
      const swing = Math.sin(time * TAU * 2) * 0.5;
      ctx.save();
      ctx.translate(cx - 12, bellY + 2);
      ctx.rotate(swing);
      ctx.strokeStyle = 'rgba(207,195,174,.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(16, 6);
      ctx.stroke();
      ctx.fillStyle = '#d8b36a';
      ctx.beginPath();
      ctx.arc(18, 7, 2.6, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      drawPill(ctx, '电铃（持续振动）', cx, bellY - 22, {
        size: 8, color: 'rgba(226,197,142,.7)',
      });

      /* 声波弧：强度随响度 */
      if (loud > 0.02) {
        ctx.save();
        for (let i = 1; i <= 5; i++) {
          const r = 12 + i * 22 + ((time * 40) % 22);
          const a = clamp(loud * (1 - (r - 12) / 150) * 0.85, 0, 0.85);
          ctx.globalAlpha = a;
          ctx.strokeStyle = '#8fa99d';
          ctx.lineWidth = 1.2;
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + 10, bellY + 16, r, dir > 0 ? -0.7 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.7);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      /* 抽气筒 */
      const px = w * 0.7;
      const py = tableY;
      const barrelTop = py - 120;
      ctx.save();
      // 管
      ctx.strokeStyle = 'rgba(207,195,174,.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - 16, barrelTop, 32, 110);
      // 空气示踪
      const airH = 100 * (1 - state.vac / 100);
      if (airH > 2) {
        ctx.fillStyle = 'rgba(143,190,230,.14)';
        ctx.fillRect(px - 14, py - 8 - airH, 28, airH);
      }
      // 手柄（活塞杆）
      const rodY = py - 16 - 86 * (state.pump);
      ctx.strokeStyle = 'rgba(207,195,174,.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px, rodY + 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,90,55,.9)';
      roundRectPath(ctx, px - 30, rodY, 60, 11, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,167,106,.5)';
      ctx.stroke();
      // 连接软管
      ctx.strokeStyle = 'rgba(160,130,90,.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 16, barrelTop + 14);
      ctx.bezierCurveTo((px + cx) / 2, barrelTop - 60, cx, jarTop - 40, cx, jarTop - 16);
      ctx.stroke();
      // 抽气指示箭头
      if (state.pump > 0.05) {
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#8fa99d';
        for (let i = 0; i < 3; i++) {
          const tt = ((time * 0.7 + i * 0.33) % 1);
          const bx = px - 16 + (cx - (px - 16)) * tt;
          const by = (barrelTop - 60) * (1 - tt) + (jarTop - 16) * tt - 40;
          ctx.beginPath();
          ctx.arc(bx, by, 2.4, 0, TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      drawPill(ctx, '抽气筒', px, py + 16, { size: 8.5, color: 'rgba(207,195,174,.6)' });
      drawPill(ctx, '拖我抽气 ↓', px, rodY - 16, {
        size: 8, color: state.hover === 'pump' ? 'rgba(226,197,142,.95)' : 'rgba(207,195,174,.5)',
      });

      /* 气压表 */
      ctx.save();
      ctx.translate(w * 0.88, h * 0.3);
      ctx.strokeStyle = 'rgba(200,167,106,.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, TAU);
      ctx.fillStyle = 'rgba(10,8,6,.9)';
      ctx.fill();
      ctx.stroke();
      const a0 = Math.PI * 0.75;
      const a1 = Math.PI * 2.25;
      const frac = 1 - state.vac / 100;
      ctx.strokeStyle = 'rgba(207,195,174,.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 27, a0, a1);
      ctx.stroke();
      const na = a0 + (a1 - a0) * frac;
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(na) * 22, Math.sin(na) * 22);
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.7)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'center';
      ctx.fillText('kPa', 0, 24);
      ctx.restore();
      drawPill(ctx, '真空表', w * 0.88, h * 0.3 + 52, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });

      drawPill(ctx, loud < 0.05 ? '几乎听不到铃声' : loud < 0.4 ? '铃声变小' : '铃声清晰',
        cx, tableY + 30, {
          size: 9, color: loud < 0.05 ? 'rgba(179,109,92,.85)' : 'rgba(143,169,157,.85)',
        });
    }

    stage.setDraw(draw);

    let lastY = 0;
    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      return [{ id: 'pump', x: w * 0.7, y: h * 0.74 - 16 - 86 * state.pump, r: 40 }];
    };
    const drag = (id, x, y, phase) => {
      if (id !== 'pump') return;
      if (phase === 'start') {
        lastY = y;
        return;
      }
      if (phase === 'end') {
        // 松手：活塞回弹，并按本次行程抽走相应空气
        const stroke = Math.round(state.pump * 12);
        if (stroke > 0) {
          state.vac = clamp(state.vac + stroke, 0, 100);
          vacSlider.set(Math.round(state.vac));
        }
        cancelPump?.();
        cancelPump = tween({
          from: state.pump, to: 0, duration: 260,
          onUpdate: (v) => { state.pump = v; },
          onComplete: () => { state.pump = 0; cancelPump = null; },
        });
        sync();
        return;
      }
      const dy = y - lastY;
      lastY = y;
      if (dy > 0) {
        state.pump = clamp(state.pump + dy / 110, 0, 1);
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      stopPump();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        stopPump();
        state.vac = DEFAULTS.vac;
        state.pump = 0;
        vacSlider.set(0);
        sync();
      },
    };
  },
};
