/* 实验 17 — 弹簧测力计与胡克定律 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, formula, fmt, el, drawSpringBody, drawWeight, drawDynamometer, chips,
} from '../lib.js';

const G = 9.8;         // N/kg
const M_HOOK = 0.05;   // 每个钩码 50 g
const SPRING_K = 24;   // N/m（本弹簧劲度）
const SCALE_PX = 260;  // 满量程对应像素
const MAX_N = 5;

const DEFAULTS = { hooks: 2 };

export default {
  title: '弹簧测力计',
  subtitle: '在弹性限度内，弹簧的伸长与拉力成正比',
  short: '胡克定律 F = kx',
  hint: '拖动挂钩可以手动拉伸弹簧，松手后它会振动回弹；挂钩码改变拉力',
  principle: `<p>在<b>弹性限度</b>内，弹簧的伸长量 x 与所受拉力 F 成<b>正比</b>：F = k·x，k 叫劲度系数。弹簧测力计就是根据这个规律制成的，使用前要调零、不能超量程。</p>
    <div class="formulas"><span class="f">F = k · x</span><span class="f">G = m·g（g = 9.8 N/kg）</span></div>`,
  notes: [
    '每挂一个 50 g 钩码，拉力增加约 0.49 N，弹簧伸长量也随之按比例增加。',
    '直接拖动挂钩松手，弹簧会做减幅振动，最后停在与拉力平衡的位置。',
    '拉力超过弹性限度后，弹簧不能恢复原状——所以不能用力猛拉。',
  ],
  questions: [
    '弹簧测力计为什么刻度是均匀的？',
    '同一个弹簧挂 3 个钩码和 1 个钩码，伸长量之比是多少？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      hooks: DEFAULTS.hooks,
      x: 0,          // 当前伸长量（m）
      v: 0,          // 速度
      pulling: false,
      hover: null,
    };
    let ro;
    let hookEl;
    const F = () => state.hooks * M_HOOK * G;

    controls.appendChild(hintCard('挂钩码改变拉力；也可以按住挂钩直接往下拖，松手后观察弹簧的减幅振动。'));

    const setupCard = controlCard('挂钩码');
    hookEl = el('div', 'chips');
    renderHooks();
    setupCard.body.appendChild(hookEl);
    const row = el('div', 'action-row');
    const addBtn = el('button', 'btn-action', '+ 加一个钩码 <span class="k">50 g</span>');
    const subBtn = el('button', 'btn-action', '− 取下一个');
    addBtn.type = 'button';
    subBtn.type = 'button';
    addBtn.addEventListener('click', () => { state.hooks = Math.min(8, state.hooks + 1); renderHooks(); });
    subBtn.addEventListener('click', () => { state.hooks = Math.max(0, state.hooks - 1); renderHooks(); });
    row.append(addBtn, subBtn);
    setupCard.body.appendChild(row);
    setupCard.body.appendChild(note('钩码重力 G = m·g。每个 50 g，g = 9.8 N/kg。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'F', label: '拉力 F', unit: 'N', tone: 'amber' },
      { id: 'x', label: '伸长量 x', unit: 'cm', tone: 'teal' },
      { id: 'k', label: '劲度系数 k = F/x', unit: 'N/m', tone: 'violet' },
      { id: 'm', label: '钩码总质量', unit: 'g' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('F = k · x'));
    controls.appendChild(dataCard.el);

    function renderHooks() {
      hookEl.innerHTML = '';
      for (let i = 0; i < state.hooks; i++) {
        const c = el('span', 'chip on', `钩码 ${i + 1} · 50 g`);
        hookEl.appendChild(c);
      }
      if (!state.hooks) hookEl.appendChild(el('span', 'chip', '空载（调零）'));
      sync();
    }

    function stepPhysics(dt) {
      const eq = F() / SPRING_K;
      if (!state.pulling) {
        const mEff = 0.06 + state.hooks * M_HOOK;
        const a = (F() - SPRING_K * state.x) / mEff - 4.5 * state.v;
        state.v += a * dt;
        state.x += state.v * dt;
        if (Math.abs(state.v) < 0.002 && Math.abs(state.x - eq) < 0.0008) {
          state.x = eq;
          state.v = 0;
        }
      }
    }

    function sync() {
      if (!ro) return;
      const xCm = state.x * 100;
      ro.set('F', fmt(F(), 2));
      ro.set('x', fmt(xCm, 2));
      ro.set('k', state.x > 1e-4 ? fmt(F() / state.x, 1) : '—');
      ro.set('m', fmt(state.hooks * M_HOOK * 1000, 0));
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const topY = h * 0.1;
      const x0 = w * 0.4;
      const maxStretch = Math.min((h * 0.72), SCALE_PX);

      /* 支架 */
      ctx.save();
      ctx.strokeStyle = 'rgba(120,100,70,.85)';
      ctx.lineWidth = 3;
      const postX = w * 0.14;
      ctx.beginPath();
      ctx.moveTo(postX, h * 0.86);
      ctx.lineTo(postX, topY);
      ctx.lineTo(x0 + 40, topY);
      ctx.stroke();
      ctx.restore();
      // 底座
      ctx.save();
      ctx.fillStyle = 'rgba(50,42,32,.9)';
      ctx.fillRect(postX - 30, h * 0.86, 60, 8);
      ctx.restore();

      /* 弹簧 */
      const restLen = 60;
      const stretch = clamp(state.x * SCALE_PX * 2.6, -20, maxStretch - restLen);
      const springTop = topY + 10;
      const springBottom = springTop + restLen + Math.max(stretch, -restLen * 0.8);
      drawSpringBody(ctx, x0, springTop, springBottom, 9, 15);

      /* 测力计壳 + 指针 */
      const dynBodyTop = springTop - 34;
      const hookY = drawDynamometer(ctx, x0, dynBodyTop, 60, 0, MAX_N, { width: 34 });
      // 指针用当前拉力显示
      ctx.save();
      const frac = clamp((F() + (state.pulling ? 0 : 0)) / MAX_N, 0, 1);
      const manual = state.pulling && state.x > 0.01 ? clamp((SPRING_K * state.x) / MAX_N, 0, 1) : frac;
      const bodyY = dynBodyTop + 12;
      const py = bodyY + 8 + (60 - 20) * manual;
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0 - 13, py);
      ctx.lineTo(x0 + 13, py);
      ctx.stroke();
      ctx.restore();

      /* 挂钩与钩码 */
      const hookEnd = Math.max(hookY, springBottom + 14);
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, Math.max(springBottom, hookY - 8));
      ctx.lineTo(x0, hookEnd);
      ctx.stroke();
      ctx.restore();
      let wy = hookEnd;
      for (let i = 0; i < state.hooks; i++) {
        wy += drawWeight(ctx, x0, wy, 26, '50g');
      }
      // 拖动提示
      drawHandle(ctx, x0, hookEnd, {
        color: state.hover === 'hook' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'hook', t: time, size: 4,
      });

      /* 刻度尺（伸长量） */
      const rulerX = x0 + 70;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.4)';
      ctx.strokeRect(rulerX, springTop, 26, maxStretch);
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.textAlign = 'left';
      ctx.beginPath();
      ctx.moveTo(rulerX, springTop);
      ctx.lineTo(rulerX + 26, springTop);
      ctx.strokeStyle = 'rgba(226,197,142,.7)';
      ctx.stroke();
      for (let cm = 1; cm <= Math.floor(maxStretch / (SCALE_PX / 20)); cm++) {
        const ry = springTop + (cm * SCALE_PX) / 20;
        ctx.strokeStyle = 'rgba(207,195,174,.3)';
        ctx.beginPath();
        ctx.moveTo(rulerX, ry);
        ctx.lineTo(rulerX + (cm % 5 ? 7 : 14), ry);
        ctx.stroke();
        if (cm % 5 === 0) ctx.fillText(String(cm / 5), rulerX + 17, ry + 2);
      }
      // 当前位置红色游标
      const curY = springTop + clamp(state.x * SCALE_PX, 0, maxStretch);
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rulerX - 4, curY);
      ctx.lineTo(rulerX + 30, curY);
      ctx.stroke();
      ctx.fillStyle = '#e08a80';
      ctx.fillText(`x = ${fmt(state.x * 100, 2)} cm`, rulerX + 34, curY + 2);
      ctx.restore();

      /* F-x 图 */
      const gx = w * 0.68;
      const gy = h * 0.16;
      const gw = w * 0.26;
      const gh = h * 0.56;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.92)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(207,195,174,.25)';
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.stroke();
      // 理论直线 F = kx（k=24 N/m → 量程内线性）
      ctx.strokeStyle = 'rgba(143,169,157,.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh - gh * 0.92);
      ctx.stroke();
      // 数据点：整数码位置
      ctx.fillStyle = '#e2c58e';
      for (let n = 0; n <= state.hooks; n++) {
        const fN = n * M_HOOK * G;
        const px = gx + (fN / (MAX_N * 1.4)) * gw;
        const py = gy + gh - (fN / (MAX_N * 1.4)) * gh * 0.92;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText('F/N', gx + 5, gy + 11);
      ctx.fillText('x/cm →', gx + gw - 36, gy + gh - 5);
      ctx.restore();
      drawPill(ctx, 'F–x 图像：正比直线', gx + gw / 2, gy - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });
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
      const x0 = stage.w * 0.4;
      const springTop = h * 0.1 + 10;
      const stretch = clamp(state.x * SCALE_PX * 2.6, -20, h * 0.62);
      const hookEnd = Math.max(springTop + 34 + 60 + Math.max(stretch, -48) + 8, springTop + 74);
      let wy = hookEnd;
      wy += state.hooks * 46;
      return [{ id: 'hook', x: x0, y: hookEnd, r: 30 }];
    };
    const drag = (id, x, y, phase) => {
      if (id !== 'hook') return;
      if (phase === 'start') {
        state.pulling = true;
        state.v = 0;
        return;
      }
      if (phase === 'end') {
        state.pulling = false;
        return;
      }
      const springTop = stage.h * 0.1 + 10;
      state.x = clamp((y - springTop - 60 - 14) / SCALE_PX, 0, 0.28);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.hooks = DEFAULTS.hooks;
        state.x = F() / SPRING_K;
        state.v = 0;
        state.pulling = false;
        renderHooks();
        sync();
      },
    };
  },
};
