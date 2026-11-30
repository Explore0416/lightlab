/* 实验 18 — 滑动摩擦力 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, segmented, slider, formula, fmt, el, drawForceArrow, roundRectPath,
} from '../lib.js';

const G = 9.8;
const BLOCK_M = 0.4; // 木块自身 400 g
const SURFACES = {
  wood: { name: '木—木板', us: 0.35, uk: 0.3, tex: 'rgba(150,110,66,.5)' },
  cloth: { name: '木—棉布', us: 0.55, uk: 0.48, tex: 'rgba(110,140,150,.45)' },
  glass: { name: '木—玻璃', us: 0.18, uk: 0.15, tex: 'rgba(120,180,190,.3)' },
};
const DEFAULTS = { surface: 'wood', extra: 0 };

export default {
  title: '滑动摩擦力',
  subtitle: '只有匀速拉动，测力计才等于摩擦力',
  short: 'f = μ · N',
  hint: '按住测力计挂钩水平拖动木块：先拉不动（静摩擦），拉动后保持匀速读数',
  principle: `<p>滑动摩擦力的大小跟<b>压力 N</b> 和<b>接触面粗糙程度 μ</b> 有关：f = μN，方向与相对运动方向相反。木块<b>静止</b>时受静摩擦力，大小始终等于拉力；只有当拉力超过最大静摩擦力才会滑动。</p>
    <div class="formulas"><span class="f">f = μ · N</span><span class="f">N = G = m·g</span><span class="f">二力平衡：匀速时 F拉 = f</span></div>`,
  notes: [
    '木块静止：静摩擦力 = 拉力，拉力增大摩擦也增大，直到最大静摩擦。',
    '木块滑动后：摩擦力变为滑动摩擦 f = μN，与速度无关，只看压力和接触面。',
    '实验要点：只有<b>匀速</b>拉动时，拉力才等于摩擦力（二力平衡）。',
  ],
  questions: [
    '为什么接触面越大，滑动摩擦力却基本不变？',
    '刹车时抱死车轮（滑动摩擦）和正常滚动，哪种制动更稳？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      surface: DEFAULTS.surface,
      extra: DEFAULTS.extra, // 附加砝码 kg
      bx: 0.3,               // 木块位置（画布比例）
      v: 0,
      pull: 0,               // 测力计读数 N
      handleX: 0.12,
      hover: null,
      moving: false,
    };
    let ro;
    let surfSeg;
    let loadSlider;
    let statusNote;

    const S = () => SURFACES[state.surface];
    const N = () => (BLOCK_M + state.extra) * G;

    controls.appendChild(hintCard('按住测力计挂钩向右拖：感受“先拉不动、再拖动”的过程；尽量保持匀速，此时读数才等于摩擦力。'));

    const setupCard = controlCard('接触面与压力');
    surfSeg = segmented({
      label: '接触面',
      options: [
        { value: 'wood', label: '木板' },
        { value: 'cloth', label: '棉布' },
        { value: 'glass', label: '玻璃' },
      ],
      value: state.surface,
      onChange: (v) => { state.surface = v; sync(); },
    });
    loadSlider = slider({
      label: '附加砝码',
      min: 0, max: 1.2, step: 0.1, value: state.extra,
      format: (v) => `${Math.round(v * 1000)}<small> g</small>`,
      onInput: (v) => { state.extra = v; sync(); },
    });
    setupCard.body.append(surfSeg.el, loadSlider.el);
    setupCard.body.appendChild(note('压力 N = (木块 400 g + 砝码) × g。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'F', label: '测力计读数 F拉', unit: 'N', tone: 'amber' },
      { id: 'f', label: '摩擦力 f', unit: 'N', tone: 'teal' },
      { id: 'N', label: '压力 N', unit: 'N', tone: 'violet' },
      { id: 'v', label: '速度', unit: 'cm/s', tone: 'warn' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('f = μN　　匀速：F拉 = f'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const s = S();
      const fMax = s.us * N();
      const fKin = s.uk * N();
      ro.set('N', fmt(N(), 2));
      ro.set('F', fmt(state.pull, 2));
      const fNow = state.moving ? fKin : Math.min(state.pull, fMax);
      ro.set('f', fmt(fNow, 2));
      ro.set('v', fmt(Math.abs(state.v) * 100, 1));
      statusNote.innerHTML = state.moving
        ? Math.abs(state.v) < 0.06
          ? '接近<b>匀速</b>：读数 ≈ 滑动摩擦力 ✓'
          : '正在滑动：读数大于 / 小于摩擦力，调整手速试试匀速。'
        : state.pull > fMax - 1e-3
          ? '已达最大静摩擦，即将拖动…'
          : '木块静止：静摩擦力 = 拉力，f = F拉。';
    }

    function stepPhysics(dt) {
      const s = S();
      const fMax = s.us * N();
      const fKin = s.uk * N();
      if (state.moving) {
        const a = (state.pull - fKin * Math.sign(state.v || 1)) / (BLOCK_M + state.extra);
        state.v += a * dt;
        if (Math.abs(state.v) < 0.01 && state.pull < fKin) {
          state.v = 0;
          state.moving = false;
        }
      } else if (state.pull > fMax) {
        state.moving = true;
        state.v = 0.01;
      } else {
        state.v = 0;
      }
      state.bx = clamp(state.bx + state.v * dt, 0.12, 0.8);
      if (state.bx >= 0.8) {
        state.v = 0;
        state.moving = false;
        state.pull = 0;
      }
      sync();
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const tableY = h * 0.7;
      const bw = Math.min(w * 0.12, 130);
      const bh = Math.min(h * 0.14, 66);
      const s = S();

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(56,44,30,.32)');
      floor.addColorStop(1, 'rgba(4,3,2,0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.restore();
      // 接触面
      ctx.save();
      ctx.fillStyle = s.tex;
      ctx.fillRect(0, tableY - 6, w, 10);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, tableY - 6, w, 10);
      ctx.restore();
      drawPill(ctx, `接触面：${s.name}（μ = ${s.uk.toFixed(2)}）`, w * 0.5, tableY + 24, {
        size: 9, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.18)',
      });

      /* 木块 */
      const x = state.bx * w;
      const by = tableY - 6 - bh;
      ctx.save();
      const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
      g.addColorStop(0, '#7a5c38');
      g.addColorStop(0.5, '#9a7a4e');
      g.addColorStop(1, '#6e5232');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(255,235,200,.3)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - bw / 2, by, bw, bh);
      ctx.strokeRect(x - bw / 2, by, bw, bh);
      // 木纹
      ctx.strokeStyle = 'rgba(60,44,26,.4)';
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 + 6, by + bh * 0.4);
      ctx.lineTo(x + bw / 2 - 6, by + bh * 0.4);
      ctx.moveTo(x - bw / 2 + 6, by + bh * 0.72);
      ctx.lineTo(x + bw / 2 - 6, by + bh * 0.72);
      ctx.stroke();
      ctx.restore();
      // 砝码
      if (state.extra > 0.01) {
        const n = Math.round(state.extra * 10);
        ctx.save();
        ctx.fillStyle = 'rgba(90,80,64,.95)';
        ctx.strokeStyle = 'rgba(200,167,106,.4)';
        for (let i = 0; i < n; i++) {
          const cx2 = x - (n - 1) * 11 + i * 22;
          roundRectPath(ctx, cx2 - 9, by - 14, 18, 14, 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      drawPill(ctx, '木块 400 g', x, by + bh + 20, {
        size: 8.5, color: 'rgba(226,197,142,.75)',
      });

      /* 力箭头 */
      const fMax = s.us * N();
      const fNow = state.moving ? s.uk * N() : Math.min(state.pull, fMax);
      drawForceArrow(ctx, x, by + bh / 2 + 34, -clamp(fNow / 3, 0, 1) * 70, 0, '#8fa99d', 'f 摩擦力');
      drawForceArrow(ctx, x, by + bh / 2 + 60, 0, -34, 'rgba(200,167,106,.85)', 'N');
      drawForceArrow(ctx, x, by + bh / 2 + 60, 0, 34, 'rgba(177,140,255,.85)', 'G');

      /* 测力计（水平） */
      const hx = state.handleX * w;
      const hy = by + bh / 2;
      ctx.save();
      // 绳
      ctx.strokeStyle = 'rgba(207,195,174,.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx + 14, hy);
      ctx.lineTo(x - bw / 2, hy);
      ctx.stroke();
      // 壳体（横放）
      const dw = 64;
      const dh = 30;
      ctx.fillStyle = 'rgba(20,17,13,.88)';
      roundRectPath(ctx, hx - dw / 2, hy - dh / 2, dw, dh, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,167,106,.55)';
      ctx.stroke();
      // 刻度
      ctx.strokeStyle = 'rgba(226,225,220,.5)';
      for (let i = 0; i <= 10; i++) {
        const tx = hx - dw / 2 + 6 + ((dw - 12) * i) / 10;
        ctx.beginPath();
        ctx.moveTo(tx, hy - dh / 2 + 3);
        ctx.lineTo(tx, hy - dh / 2 + (i % 5 ? 6 : 9));
        ctx.stroke();
      }
      // 指针
      const pfr = clamp(state.pull / 5, 0, 1);
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 1.6;
      const px2 = hx - dw / 2 + 6 + (dw - 12) * pfr;
      ctx.beginPath();
      ctx.moveTo(px2, hy - dh / 2 + 2);
      ctx.lineTo(px2, hy + dh / 2 - 2);
      ctx.stroke();
      // 挂环
      ctx.beginPath();
      ctx.arc(hx - dw / 2 - 5, hy, 4, 0, TAU);
      ctx.strokeStyle = 'rgba(207,195,174,.8)';
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, `${fmt(state.pull, 2)} N`, hx, hy - dh / 2 - 14, {
        size: 9.5, color: state.moving ? 'rgba(143,169,157,.95)' : 'rgba(226,197,142,.95)',
        border: 'rgba(200,167,106,.22)',
      });
      drawHandle(ctx, hx - dw / 2 - 12, hy, {
        color: state.hover === 'pull' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'pull', t: time, size: 4,
      });
      drawPill(ctx, state.moving ? '滑动中 · 尽量匀速' : state.pull > 0.05 ? '静止 · 拉力 = 静摩擦' : '向右拖动挂钩',
        hx, hy + 30, {
          size: 8.5,
          color: state.moving ? 'rgba(143,169,157,.9)' : 'rgba(207,195,174,.6)',
        });

      /* F-t 曲线 */
      const gx = w * 0.6;
      const gy = h * 0.12;
      const gw = w * 0.33;
      const gh = h * 0.24;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.9)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.35)';
      ctx.strokeRect(gx, gy, gw, gh);
      // 摩擦力参考线
      ctx.strokeStyle = 'rgba(143,169,157,.5)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh - (s.uk * N() / 6) * gh);
      ctx.lineTo(gx + gw, gy + gh - (s.uk * N() / 6) * gh);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(143,169,157,.75)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText(`f = μN = ${fmt(s.uk * N(), 2)} N`, gx + 6, gy + gh - (s.uk * N() / 6) * gh - 4);
      // 读数曲线（滚动）
      const hist = state.hist || (state.hist = []);
      hist.push(state.pull);
      if (hist.length > 160) hist.shift();
      ctx.strokeStyle = '#e2c58e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        const px = gx + (i / 159) * gw;
        const py = gy + gh - clamp(hist[i] / 6, 0, 0.95) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.fillText('F拉–t', gx + 5, gy + 11);
      ctx.restore();
    }

    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.05) : 0.016;
      last = time;
      stepPhysics(dt);
      draw(ctx, w, h, time);
    });

    const handles = () => {
      const h = stage.h;
      const by = h * 0.7 - 6 - Math.min(h * 0.14, 66);
      return [{ id: 'pull', x: state.handleX * stage.w, y: by + Math.min(h * 0.14, 66) / 2, r: 34 }];
    };
    const drag = (id, x, y, phase) => {
      if (id !== 'pull') return;
      if (phase === 'start') return;
      if (phase === 'end') {
        state.pull = 0;
        state.moving = false;
        state.v = 0;
        sync();
        return;
      }
      // 拉力 = 手柄与木块间距映射
      const blockX = state.bx * stage.w;
      const gap = clamp(x - blockX, 30, 400);
      state.handleX = clamp(x / stage.w, 0.04, state.bx - 0.06);
      state.pull = clamp((gap - 40) / 90, 0, 5);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.surface = DEFAULTS.surface;
        state.extra = DEFAULTS.extra;
        state.bx = 0.3;
        state.v = 0;
        state.pull = 0;
        state.moving = false;
        state.hist = [];
        surfSeg.set(state.surface);
        loadSlider.set(state.extra);
        sync();
      },
    };
  },
};
