/* 实验 23 — 定滑轮与动滑轮 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, segmented, formula, fmt, drawWeight, dimensionLine, el,
} from '../lib.js';

const G = 9.8;
const M_HOOK = 0.5; // 每钩码 500 g
const MODES = {
  fixed: { name: '定滑轮', n: 1, note: '能改变力的方向，不省力' },
  movable: { name: '动滑轮', n: 2, note: '省一半力，费一倍距离' },
  block: { name: '滑轮组 n=3', n: 3, note: '省三分之一力，费三倍距离' },
};
const DEFAULTS = { mode: 'movable', hooks: 2 };

export default {
  title: '定滑轮与动滑轮',
  subtitle: '省力就要费距离',
  short: 'F = G / n',
  hint: '按住绳子自由端向下拖，重物被拉起；对比省力与费距离',
  principle: `<p><b>定滑轮</b>实质是等臂杠杆：不省力也不费距离，但能改变用力方向。<b>动滑轮</b>实质是动力臂为阻力臂 2 倍的杠杆：省一半力，但绳端要多移动一倍距离。n 段绳子吊着重物时，F = G/n，s = n·h。</p>
    <div class="formulas"><span class="f">F = G / n（理想）</span><span class="f">s = n · h</span></div>`,
  notes: [
    '定滑轮：往下拉绳子，重物上升同样距离，力一点没省。',
    '动滑轮：两段绳子分担重力，只需一半拉力，但手要移动两倍距离。',
    '滑轮组：n 段绳承担重物，F = G/n；功不会少做——省力必然费距离。',
  ],
  questions: [
    '旗杆顶端的滑轮是定滑轮还是动滑轮？它有什么用？',
    '用滑轮组提升重物，拉力做功能少吗？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      mode: DEFAULTS.mode,
      hooks: DEFAULTS.hooks,
      s: 0,      // 绳端移动量 px（向下为正）
      pulling: false,
      hover: null,
    };
    let ro;
    let modeSeg;
    let statusNote;

    const N = () => MODES[state.mode].n;
    const Load = () => state.hooks * M_HOOK * G;

    controls.appendChild(hintCard('按住绳端把手向下拖动，重物随之上升。切换三种滑轮，比较拉力和距离。'));

    const setupCard = controlCard('实验设置');
    modeSeg = segmented({
      label: '滑轮类型',
      options: [
        { value: 'fixed', label: '定滑轮' },
        { value: 'movable', label: '动滑轮' },
        { value: 'block', label: '滑轮组' },
      ],
      value: state.mode,
      onChange: (v) => { state.mode = v; state.s = 0; sync(); },
    });
    const row = el('div', 'action-row');
    const addBtn = el('button', 'btn-action', '+ 500 g');
    const subBtn = el('button', 'btn-action', '− 500 g');
    addBtn.type = 'button';
    subBtn.type = 'button';
    addBtn.addEventListener('click', () => { state.hooks = Math.min(5, state.hooks + 1); sync(); });
    subBtn.addEventListener('click', () => { state.hooks = Math.max(1, state.hooks - 1); sync(); });
    row.append(addBtn, subBtn);
    setupCard.body.append(modeSeg.el, row);
    setupCard.body.appendChild(note('重物用 500 g 钩码，g = 9.8 N/kg，忽略摩擦与绳重。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('省力与距离', '实时');
    ro = readout([
      { id: 'G', label: '物重 G', unit: 'N', tone: 'amber' },
      { id: 'F', label: '拉力 F = G/n', unit: 'N', tone: 'teal' },
      { id: 's', label: '绳端移动 s', unit: 'cm', tone: 'violet' },
      { id: 'h', label: '重物上升 h', unit: 'cm', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('F = G / n　　s = n · h'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const Gv = Load();
      const n = N();
      ro.set('G', fmt(Gv, 1));
      ro.set('F', fmt(Gv / n, 2));
      ro.set('s', fmt((state.s / 240) * 30, 1));
      ro.set('h', fmt((state.s / 240) * 30 / n, 1));
      statusNote.innerHTML = `${MODES[state.mode].name}：${MODES[state.mode].note}。绳端移动 s = ${fmt((state.s / 240) * 30, 1)} cm，重物只上升 h = ${fmt((state.s / 240) * 30 / n, 1)} cm（s = ${n}·h）。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const Gv = Load();
      const n = N();
      const beamX = w * 0.42;
      const beamY = h * 0.1;
      const mode = MODES[state.mode];

      ctx.save();
      /* 横梁 */
      ctx.fillStyle = 'rgba(90,72,48,.9)';
      ctx.fillRect(beamX - 110, beamY - 8, 220, 10);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.strokeRect(beamX - 110, beamY - 8, 220, 10);
      ctx.restore();

      const pulleyR = 26;
      const cx1 = beamX - 60;   // 定滑轮位置
      const dy = state.s;
      const movableY = beamY + h * 0.3 + clamp(dy * (n === 1 ? 0 : 1 / n), 0, h * 0.28);
      const weightY0 = beamY + h * 0.3 + 26;

      const drawPulley = (x, y, label) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(207,195,174,.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, pulleyR, 0, TAU);
        ctx.fillStyle = 'rgba(60,52,40,.9)';
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, pulleyR * 0.35, 0, TAU);
        ctx.strokeStyle = 'rgba(200,167,106,.6)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // 支架
        ctx.strokeStyle = 'rgba(207,195,174,.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y - pulleyR);
        ctx.lineTo(x, y - pulleyR - 14);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, label, x + pulleyR + 26, y, {
          size: 8, color: 'rgba(207,195,174,.65)',
        });
      };

      const rope = 'rgba(226,210,180,.85)';
      ctx.save();
      ctx.strokeStyle = rope;
      ctx.lineWidth = 1.8;
      if (state.mode === 'fixed') {
        const py = beamY + h * 0.3;
        drawPulley(cx1, py, '定滑轮');
        // 重物挂在绳一端（左侧竖直向下），手拉另一端（右侧）
        ctx.beginPath();
        ctx.moveTo(cx1 - pulleyR, py);
        ctx.lineTo(cx1 - pulleyR, weightY0 + 10 + dy * (1));
        ctx.moveTo(cx1 + pulleyR, py);
        ctx.lineTo(cx1 + pulleyR, beamY + h * 0.28 + dy);
        ctx.stroke();
        // 重物
        drawWeightStack(ctx, cx1 - pulleyR, weightY0 + 10 + dy, state.hooks);
        // 手柄
        drawHandle(ctx, cx1 + pulleyR, beamY + h * 0.28 + dy + 10, {
          color: state.hover === 'rope' ? '#e2c58e' : '#c8a76a',
          hover: state.hover === 'rope', t: time, size: 4,
        });
        drawPill(ctx, '拉这里 ↓', cx1 + pulleyR + 42, beamY + h * 0.28 + dy + 10, {
          size: 8, color: 'rgba(226,197,142,.8)',
        });
      } else if (state.mode === 'movable') {
        const fixedX = cx1;
        const fx = beamX + 60;
        drawPulley(fixedX, beamY + h * 0.24, '定滑轮（改方向）');
        const mvX = beamX;
        drawPulley(mvX, movableY, '动滑轮（跟重物一起动）');
        // 绳：固定端 → 动滑轮 → 定滑轮 → 手
        ctx.beginPath();
        ctx.moveTo(fixedX - pulleyR + 4, beamY + h * 0.24 - 12);
        ctx.lineTo(fixedX - pulleyR + 4, movableY - pulleyR * 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(fixedX - pulleyR + 4, movableY - pulleyR * 0.7);
        ctx.arc(mvX, movableY, pulleyR + 2, -Math.PI * 0.92, -Math.PI * 0.08, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mvX + pulleyR + 2, movableY - pulleyR * 0.68);
        ctx.lineTo(fixedX + pulleyR - 4, beamY + h * 0.24 - pulleyR * 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(fixedX, beamY + h * 0.24, pulleyR + 2, -Math.PI * 0.55, Math.PI * 0.42, false);
        ctx.lineTo(fixedX + pulleyR * 0.6, beamY + h * 0.28 + dy + 10);
        ctx.stroke();
        // 重物挂在动滑轮下
        drawWeightStack(ctx, mvX, movableY + pulleyR + 8, state.hooks);
        drawHandle(ctx, fixedX + pulleyR * 0.6, beamY + h * 0.28 + dy + 10, {
          color: state.hover === 'rope' ? '#e2c58e' : '#c8a76a',
          hover: state.hover === 'rope', t: time, size: 4,
        });
        drawPill(ctx, `拉力只需 ${fmt(Gv / 2, 2)} N`, fixedX + pulleyR * 0.6 + 46, beamY + h * 0.28 + dy + 10, {
          size: 8, color: 'rgba(143,169,157,.9)',
        });
      } else {
        // 滑轮组 n=3：两定一活
        const fx1 = beamX - 70;
        const fx2 = beamX - 20;
        drawPulley(fx1, beamY + h * 0.24, '');
        drawPulley(fx2, beamY + h * 0.24, '');
        const mvX = beamX + 40;
        drawPulley(mvX, movableY, '动滑轮');
        ctx.strokeStyle = rope;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(fx1 - pulleyR + 2, beamY + h * 0.24 - 12);
        ctx.lineTo(fx1 - pulleyR + 2, movableY - pulleyR * 0.75);
        ctx.arc(mvX, movableY, pulleyR + 2, Math.PI * 1.06, Math.PI * 1.94, false);
        ctx.lineTo(fx2 + pulleyR - 2, beamY + h * 0.24 - pulleyR * 0.75);
        ctx.arc(fx2, beamY + h * 0.24, pulleyR + 2, -Math.PI * 0.06, Math.PI * 0.94, false);
        ctx.lineTo(mvX - pulleyR - 2, movableY + pulleyR * 0.75);
        ctx.stroke();
        // 绳端（从定滑轮 fx1 引出向下）
        ctx.beginPath();
        ctx.moveTo(fx1 + pulleyR + 2, beamY + h * 0.24);
        ctx.lineTo(fx1 + pulleyR + 2, beamY + h * 0.28 + dy + 10);
        ctx.stroke();
        drawWeightStack(ctx, mvX, movableY + pulleyR + 8, state.hooks);
        drawHandle(ctx, fx1 + pulleyR + 2, beamY + h * 0.28 + dy + 10, {
          color: state.hover === 'rope' ? '#e2c58e' : '#c8a76a',
          hover: state.hover === 'rope', t: time, size: 4,
        });
        drawPill(ctx, `F = ${fmt(Gv / 3, 2)} N`, fx1 + pulleyR + 40, beamY + h * 0.28 + dy + 10, {
          size: 8, color: 'rgba(143,169,157,.9)',
        });
      }
      ctx.restore();

      /* s 与 h 标注 */
      const sx = w * 0.86;
      ctx.save();
      ctx.font = `7px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillStyle = 'rgba(207,195,174,.6)';
      ctx.textAlign = 'left';
      ctx.fillText(`s（绳端）= ${fmt((dy / 240) * 30, 1)} cm`, sx, beamY + 40);
      ctx.fillText(`h（重物）= ${fmt((dy / 240) * 30 / n, 1)} cm`, sx, beamY + 56);
      ctx.strokeStyle = 'rgba(200,167,106,.35)';
      ctx.strokeRect(sx - 4, beamY + 30, 110, 34);
      ctx.restore();
    }

    function drawWeightStack(ctx, x, topY, count) {
      let wy = topY;
      for (let i = 0; i < count; i++) {
        wy += drawWeight(ctx, x, wy, 30, '500g');
      }
    }

    stage.setDraw(draw);

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const beamX = w * 0.42;
      const ropeEndY = beamY + h * 0.28 + state.s + 10;
      let rx = beamX + 60;
      if (state.mode === 'fixed') rx = beamX - 60 + 26;
      if (state.mode === 'block') rx = beamX - 70 + 26;
      return [{ id: 'rope', x: rx, y: ropeEndY, r: 36 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'rope') return;
      const beamY = stage.h * 0.1;
      const base = beamY + stage.h * 0.28 + 10;
      state.s = clamp(y - base, 0, 240);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.mode = DEFAULTS.mode;
        state.hooks = DEFAULTS.hooks;
        state.s = 0;
        modeSeg.set(state.mode);
        sync();
      },
    };
  },
};
