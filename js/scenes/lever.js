/* 实验 22 — 杠杆的平衡条件 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, formula, fmt, el, drawWeight, drawForceArrow, tween, roundRectPath,
} from '../lib.js';

const G = 9.8;
const M_W = 0.05;      // 每个钩码 50g
const SCALE_PX_CM = 14; // 每厘米像素
const DEFAULTS = { pivot: 0.5, left: { x: -10, n: 3 }, right: { x: 10, n: 2 } };

export default {
  title: '杠杆的平衡条件',
  subtitle: '动力×动力臂 = 阻力×阻力臂',
  short: 'F₁L₁ = F₂L₂',
  hint: '拖动钩码沿杠杆移动、拖动支点换位置，直到杠杆水平平衡',
  principle: `<p>杠杆平衡时：<b>F₁ × L₁ = F₂ × L₂</b>。力臂是支点到力的作用线的<b>垂直距离</b>。省力杠杆（L₁ > L₂）费距离，费力杠杆（L₁ < L₂）省距离——总功不会减少。</p>
    <div class="formulas"><span class="f">F₁L₁ = F₂L₂</span><span class="f">省力 ↔ 费距离</span></div>`,
  notes: [
    '两侧钩码数固定时，移动钩码位置改变力臂，直到两侧乘积相等，杠杆水平。',
    '支点居中、两边一样时是天平；支点偏向一边就成了撬棒。',
    '把支点拖离中点，观察“小小的大力”如何撬动“大大的阻力”。',
  ],
  questions: [
    '剪刀、老虎钳、镊子分别属于哪种杠杆？',
    '杆秤的秤砣为什么可以做得比货物轻得多？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      pivot: DEFAULTS.pivot,         // 支点位置（画布比例）
      left: { ...DEFAULTS.left },    // x 相对支点 cm（负方向）
      right: { ...DEFAULTS.right },
      angle: 0,
      hover: null,
    };
    let ro;
    let statusNote;
    let cancelAnim = null;

    const stopAnim = () => {
      cancelAnim?.();
      cancelAnim = null;
    };

    controls.appendChild(hintCard('左右两侧的钩码和支点都可以拖动。乘积 F·L 相等时杠杆水平；不相等就会倾斜。'));

    const setupCard = controlCard('钩码数量');
    const row = el('div', 'action-row');
    const lAdd = el('button', 'btn-action', '左 +1');
    const lSub = el('button', 'btn-action', '左 −1');
    const rAdd = el('button', 'btn-action', '右 +1');
    const rSub = el('button', 'btn-action', '右 −1');
    for (const b of [lAdd, lSub, rAdd, rSub]) b.type = 'button';
    lAdd.addEventListener('click', () => { state.left.n = Math.min(6, state.left.n + 1); sync(); });
    lSub.addEventListener('click', () => { state.left.n = Math.max(1, state.left.n - 1); sync(); });
    rAdd.addEventListener('click', () => { state.right.n = Math.min(6, state.right.n + 1); sync(); });
    rSub.addEventListener('click', () => { state.right.n = Math.max(1, state.right.n - 1); sync(); });
    row.append(lAdd, lSub, rAdd, rSub);
    setupCard.body.appendChild(row);
    setupCard.body.appendChild(note('每个钩码 50 g，g = 9.8 N/kg。杠杆自重忽略。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('平衡数据', '实时');
    ro = readout([
      { id: 'F1', label: '左侧 F₁', unit: 'N', tone: 'amber' },
      { id: 'L1', label: '左侧力臂 L₁', unit: 'cm', tone: 'amber' },
      { id: 'F2', label: '右侧 F₂', unit: 'N', tone: 'teal' },
      { id: 'L2', label: '右侧力臂 L₂', unit: 'cm', tone: 'teal' },
      { id: 'p1', label: 'F₁ × L₁', tone: 'violet' },
      { id: 'p2', label: 'F₂ × L₂', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('F₁ · L₁ = F₂ · L₂'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const F1 = state.left.n * M_W * G;
      const F2 = state.right.n * M_W * G;
      const L1 = -state.left.x;
      const L2 = state.right.x;
      ro.set('F1', fmt(F1, 2));
      ro.set('L1', fmt(L1, 1));
      ro.set('F2', fmt(F2, 2));
      ro.set('L2', fmt(L2, 1));
      ro.set('p1', fmt(F1 * L1, 2));
      ro.set('p2', fmt(F2 * L2, 2));
      const bal = Math.abs(F1 * L1 - F2 * L2) < 0.02;
      statusNote.innerHTML = bal
        ? '<b>已平衡</b>：两侧乘积相等，杠杆水平。'
        : F1 * L1 > F2 * L2 ? '左端下沉：把左侧钩码移近支点，或右侧钩码移远。' : '右端下沉：把右侧钩码移近支点，或左侧钩码移远。';
    }

    function stepPhysics(dt) {
      const F1 = state.left.n * M_W * G;
      const F2 = state.right.n * M_W * G;
      const torque = F1 * (-state.left.x) - F2 * state.right.x;
      const target = clamp(-torque * 0.8, -0.24, 0.24); // rad
      stopAnim();
      state.angle += (target - state.angle) * Math.min(1, dt * 4);
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const axisY = h * 0.42;
      const px = state.pivot * w;
      const ang = state.angle;

      ctx.save();
      /* 支架与支点 */
      const baseY = h * 0.86;
      ctx.fillStyle = 'rgba(50,42,32,.9)';
      ctx.fillRect(px - 40, baseY - 10, 80, 10);
      ctx.strokeStyle = 'rgba(207,195,174,.7)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, baseY - 10);
      ctx.lineTo(px, axisY + 26);
      ctx.stroke();
      // 三角支点
      ctx.fillStyle = 'rgba(180,150,100,.85)';
      ctx.beginPath();
      ctx.moveTo(px, axisY + 8);
      ctx.lineTo(px - 16, axisY + 34);
      ctx.lineTo(px + 16, axisY + 34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,197,142,.5)';
      ctx.stroke();
      drawHandle(ctx, px, axisY + 46, {
        color: state.hover === 'pivot' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'pivot', t: time, size: 3.4,
      });

      /* 杠杆（带刻度） */
      ctx.save();
      ctx.translate(px, axisY);
      ctx.rotate(ang);
      const barHalf = Math.min(w * 0.42, 330);
      const g = ctx.createLinearGradient(-barHalf, 0, barHalf, 0);
      g.addColorStop(0, '#8a6f46');
      g.addColorStop(0.5, '#a8895c');
      g.addColorStop(1, '#7a613c');
      ctx.fillStyle = g;
      roundRectPath(ctx, -barHalf, -6, barHalf * 2, 12, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,235,200,.3)';
      ctx.stroke();
      // 刻度（每 2 cm）
      ctx.strokeStyle = 'rgba(60,44,26,.55)';
      ctx.font = `6px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillStyle = 'rgba(50,36,20,.8)';
      ctx.textAlign = 'center';
      for (let cm = -Math.floor(barHalf / SCALE_PX_CM / 2) * 2; cm <= Math.floor(barHalf / SCALE_PX_CM / 2) * 2; cm += 2) {
        const x = cm * SCALE_PX_CM;
        if (Math.abs(x) > barHalf - 8) continue;
        ctx.beginPath();
        ctx.moveTo(x, -6);
        ctx.lineTo(x, cm % 10 === 0 ? 2 : -2);
        ctx.stroke();
        if (cm % 10 === 0 && cm !== 0) ctx.fillText(String(cm), x, 12);
      }
      // 中心标记
      ctx.strokeStyle = '#d05a55';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.restore();

      /* 钩码组 */
      const hookAt = (xcm) => {
        const hx = px + xcm * SCALE_PX_CM * Math.cos(ang);
        const hy = axisY + xcm * SCALE_PX_CM * Math.sin(ang) + 6;
        return { hx, hy };
      };
      const drawStack = (cfg, side) => {
        const { hx, hy } = hookAt(cfg.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(207,195,174,.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx, hy + 10);
        ctx.stroke();
        ctx.restore();
        let wy = hy + 10;
        for (let i = 0; i < cfg.n; i++) {
          wy += drawWeight(ctx, hx, wy, 24, '50g');
        }
        drawHandle(ctx, hx, hy + 4, {
          color: state.hover === side ? '#e2c58e' : '#c8a76a',
          hover: state.hover === side, t: time, size: 3.6,
        });
        drawPill(ctx, `${side === 'left' ? '左' : '右'} ${cfg.n} 码`, hx, wy + 16, {
          size: 8, color: 'rgba(226,197,142,.8)',
        });
        // 力臂标注
        const F = cfg.n * M_W * G;
        drawForceArrow(ctx, hx, hy - 4, 0, -30, side === 'left' ? 'rgba(200,167,106,.9)' : 'rgba(143,169,157,.9)', '');
        drawPill(ctx, `${fmt(F, 2)} N`, hx + 34, hy - 22, {
          size: 7.5, color: 'rgba(207,195,174,.7)',
        });
      };
      drawStack(state.left, 'left');
      drawStack(state.right, 'right');
      ctx.restore();

      /* 顶部乘积对比 */
      const F1 = state.left.n * M_W * G;
      const F2 = state.right.n * M_W * G;
      const p1 = F1 * (-state.left.x);
      const p2 = F2 * state.right.x;
      const bal = Math.abs(p1 - p2) < 0.02;
      drawPill(ctx, `F₁L₁ = ${fmt(p1, 2)} N·cm`, w * 0.3, h * 0.12, {
        size: 9.5, color: 'rgba(226,197,142,.9)', border: 'rgba(200,167,106,.25)',
      });
      drawPill(ctx, `F₂L₂ = ${fmt(p2, 2)} N·cm`, w * 0.7, h * 0.12, {
        size: 9.5, color: 'rgba(143,169,157,.9)', border: 'rgba(143,169,157,.25)',
      });
      drawPill(ctx, bal ? '✓ 平衡' : p1 > p2 ? '← 左沉' : '右沉 →', w * 0.5, h * 0.12, {
        size: 10, color: bal ? 'rgba(143,169,157,.95)' : 'rgba(179,109,92,.9)',
        border: bal ? 'rgba(143,169,157,.3)' : 'rgba(179,109,92,.3)',
      });
    }

    let last = 0;
    stage.setDraw((ctx, w, h, time) => {
      const dt = last ? Math.min(time - last, 0.05) : 0.016;
      last = time;
      stepPhysics(dt);
      draw(ctx, w, h, time);
    });

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const px = state.pivot * w;
      const axisY = h * 0.42;
      const ang = state.angle;
      const posOf = (xcm) => ({
        x: px + xcm * SCALE_PX_CM * Math.cos(ang),
        y: axisY + xcm * SCALE_PX_CM * Math.sin(ang) + 6,
      });
      const l = posOf(state.left.x);
      const r = posOf(state.right.x);
      return [
        { id: 'left', x: l.x, y: l.y + 10, r: 34 },
        { id: 'right', x: r.x, y: r.y + 10, r: 34 },
        { id: 'pivot', x: px, y: axisY + 46, r: 30 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      const px = state.pivot * stage.w;
      if (id === 'pivot') {
        state.pivot = clamp(x / stage.w, 0.16, 0.84);
        sync();
        return;
      }
      const xcm = clamp((x - px) / SCALE_PX_CM, -20, 20);
      if (id === 'left') state.left.x = Math.min(-2, xcm);
      if (id === 'right') state.right.x = Math.max(2, xcm);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      stopAnim();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        Object.assign(state.left, DEFAULTS.left);
        Object.assign(state.right, DEFAULTS.right);
        state.pivot = DEFAULTS.pivot;
        sync();
      },
    };
  },
};
