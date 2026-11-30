/* 实验 16 — 用天平和量筒测密度 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, slider, formula, fmt, el, drawBeaker, tween, roundRectPath, segmented,
} from '../lib.js';

const MATERIALS = {
  cu: { name: '铜块', rho: 8.9, vol: 10, color: '#b0653f' },
  fe: { name: '铁块', rho: 7.9, vol: 12, color: '#8a8f98' },
  al: { name: '铝块', rho: 2.7, vol: 15, color: '#c2c8d2' },
  wax: { name: '蜡块', rho: 0.9, vol: 20, color: '#e2d3a8' },
  wood: { name: '木块', rho: 0.6, vol: 22, color: '#a8814f' },
  unknown: { name: '未知块', rho: 3.4, vol: 14, color: '#7f8fa0', secret: true },
};
const RHO_WATER = 1.0; // g/cm³
const CYL_MAX = 100;   // 量筒量程 mL

const DEFAULTS = { mat: 'al', water0: 50 };

export default {
  title: '测量密度',
  subtitle: '天平测质量，量筒测体积',
  short: 'ρ = m / V',
  hint: '把材料块拖进量筒，看水面上升多少；换不同材料再测一次',
  principle: `<p>用天平测出物体的<b>质量 m</b>，用量筒和<b>排水法</b>测出体积 V，则密度 <b>ρ = m / V</b>。密度小于 1 g/cm³ 的物体会浮在水面上，排开的水反而少——这也是“漂着测”与“沉底测”的区别。</p>
    <div class="formulas"><span class="f">ρ = m / V</span><span class="f">排水法 V物 = V₂ − V₁</span></div>`,
  notes: [
    '先读初始体积 V₁，放入物体后读 V₂，物体体积 = V₂ − V₁。',
    '浮在水面上的物体不能直接用排水法测全身体积，需要压入或换用针筒助沉。',
    '不同材料密度不同：铜 > 铁 > 铝 > 蜡 > 木。密度是物质的特性，与质量体积大小无关。',
  ],
  questions: [
    '一块形状不规则的矿石，怎样测出它的体积和密度？',
    '同样的瓶子装满水和酒精，哪个总质量大？为什么？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      mat: DEFAULTS.mat,
      water0: DEFAULTS.water0,
      inside: false,
      anim: 0, // 0 桌上 → 1 筒内
      hover: null,
    };
    let ro;
    let matSeg;
    let waterSlider;
    let cancelAnim = null;
    let statusNote;

    const M = () => MATERIALS[state.mat];

    controls.appendChild(hintCard('把材料块直接拖进量筒口（或点“放入量筒”），水面上升的刻度就是物体的体积。'));

    const setupCard = controlCard('被测物体');
    matSeg = segmented({
      label: '材料',
      options: [
        { value: 'cu', label: '铜' }, { value: 'fe', label: '铁' }, { value: 'al', label: '铝' },
        { value: 'wax', label: '蜡' }, { value: 'wood', label: '木' }, { value: 'unknown', label: '未知' },
      ],
      value: state.mat,
      onChange: (v) => {
        state.mat = v;
        cancelAnim?.();
        state.anim = 0;
        state.inside = false;
        sync();
      },
    });
    waterSlider = slider({
      label: '初始水量 V₁',
      min: 30, max: 60, step: 1, value: state.water0, unit: 'mL', digits: 0,
      onInput: (v) => { state.water0 = v; sync(); },
    });
    const btnRow = el('div', 'action-row');
    const inBtn = el('button', 'btn-action', '放入量筒');
    const outBtn = el('button', 'btn-action', '取出');
    inBtn.type = 'button';
    outBtn.type = 'button';
    inBtn.addEventListener('click', () => setInside(true));
    outBtn.addEventListener('click', () => setInside(false));
    btnRow.append(inBtn, outBtn);
    setupCard.body.append(matSeg.el, waterSlider.el, btnRow);
    setupCard.body.appendChild(note('“未知块”的密度先测再揭晓。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量记录', '实时');
    ro = readout([
      { id: 'm', label: '质量 m（天平）', unit: 'g', tone: 'amber' },
      { id: 'v1', label: '放入前 V₁', unit: 'mL', tone: 'teal' },
      { id: 'v2', label: '放入后 V₂', unit: 'mL', tone: 'teal' },
      { id: 'rho', label: '密度 ρ = m / (V₂−V₁)', tone: 'violet' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('ρ = m / V'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function setInside(inside) {
      cancelAnim?.();
      const from = state.anim;
      cancelAnim = tween({
        from, to: inside ? 1 : 0, duration: 620,
        onUpdate: (v) => { state.anim = v; },
        onComplete: () => {
          state.anim = inside ? 1 : 0;
          state.inside = inside;
          cancelAnim = null;
          sync();
        },
      });
      state.inside = inside;
      sync();
    }

    function sync() {
      const m = M();
      const mass = m.rho * m.vol;
      const v1 = state.water0;
      // 排开体积：下沉全排；漂浮只排 m/ρ水
      const floats = m.rho < RHO_WATER;
      const disp = floats ? mass / RHO_WATER : m.vol;
      const v2 = v1 + (state.inside || state.anim > 0.6 ? disp : 0);
      ro.set('m', fmt(mass, 0));
      ro.set('v1', fmt(v1, 0));
      ro.set('v2', fmt(Math.min(v2, CYL_MAX), 0));
      ro.set('rho', state.inside || state.anim > 0.6 ? `${fmt(mass / disp, 2)} g/cm³` : '—');
      if (m.secret && (state.inside || state.anim > 0.6)) {
        statusNote.innerHTML = `测量值 ρ = <b>${fmt(mass / disp, 2)} g/cm³</b>。揭晓：这是“花岗岩”，密度约 2.7~3.0 g/cm³ 量级。`;
      } else if (floats && (state.inside || state.anim > 0.6)) {
        statusNote.innerHTML = `该材料 ρ &lt; 1 g/cm³，会<b>漂浮</b>：排开的水由漂浮平衡决定（V排 = m/ρ水），水面上升比沉底时少。`;
      } else if (state.inside || state.anim > 0.6) {
        statusNote.innerHTML = '物体沉底，水面上升 V₂ − V₁ 即物体体积。';
      } else {
        statusNote.innerHTML = '物体在桌上，把水面读数记为 V₁。';
      }
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const tableY = h * 0.78;
      const m = M();
      const floats = m.rho < RHO_WATER;
      const mass = m.rho * m.vol;
      const disp = floats ? mass / RHO_WATER : m.vol;
      const insideNow = state.anim > 0.6;
      const v2 = state.water0 + (insideNow ? disp : 0);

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
      ctx.restore();

      /* 天平 */
      const bx = w * 0.17;
      const baseY = tableY;
      const postTop = baseY - h * 0.3;
      ctx.save();
      // 底座
      ctx.fillStyle = 'rgba(50,42,32,.9)';
      roundRectPath(ctx, bx - 52, baseY - 12, 104, 12, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.stroke();
      // 立柱 + 横梁
      ctx.strokeStyle = 'rgba(207,195,174,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, baseY - 12);
      ctx.lineTo(bx, postTop);
      ctx.stroke();
      const tilt = 0.04 * Math.sin(time * 2.2) * (insideNow ? 0.4 : 1);
      ctx.save();
      ctx.translate(bx, postTop);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(-60, 0);
      ctx.lineTo(60, 0);
      ctx.stroke();
      // 指针
      ctx.strokeStyle = '#d05a55';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 14);
      ctx.stroke();
      // 吊盘线
      for (const px of [-56, 56]) {
        ctx.strokeStyle = 'rgba(207,195,174,.5)';
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, 26);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(200,167,106,.45)';
        ctx.beginPath();
        ctx.ellipse(px, 30, 24, 5, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      // 砝码（示意）
      ctx.save();
      ctx.fillStyle = 'rgba(90,80,64,.95)';
      for (let i = 0; i < 2; i++) {
        roundRectPath(ctx, bx - 44 + i * 18, postTop + 22, 14, 9, 2);
        ctx.fill();
      }
      ctx.restore();
      drawPill(ctx, `天平：m = ${fmt(mass, 0)} g`, bx, postTop - 18, {
        size: 9, color: 'rgba(226,197,142,.85)', border: 'rgba(200,167,106,.2)',
      });

      /* 量筒 */
      const cx = w * 0.52;
      const cw = Math.min(w * 0.11, 92);
      const chh = h * 0.52;
      const bottomY = tableY;
      const vNow = v2;
      const frac = clamp(vNow / CYL_MAX, 0, 1);
      drawBeaker(ctx, cx, bottomY, cw, chh, 0, { ticks: false });
      // 水体
      const innerW = cw - 8;
      const h0 = ((state.water0 / CYL_MAX) * (chh - 10));
      const h2 = frac * (chh - 10);
      ctx.save();
      ctx.fillStyle = 'rgba(90,140,190,.28)';
      ctx.fillRect(cx - innerW / 2, bottomY - 2 - h0, innerW, h0 - 2);
      ctx.strokeStyle = 'rgba(160,205,240,.6)';
      ctx.lineWidth = 1;
      // 物体浸没后的新水面
      if (insideNow) {
        ctx.beginPath();
        ctx.moveTo(cx - innerW / 2, bottomY - 2 - h2);
        ctx.lineTo(cx + innerW / 2, bottomY - 2 - h2);
        ctx.stroke();
      }
      // 刻度
      ctx.strokeStyle = 'rgba(207,195,174,.4)';
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.textAlign = 'left';
      for (let v = 0; v <= CYL_MAX; v += 20) {
        const gy = bottomY - 2 - (v / CYL_MAX) * (chh - 10);
        ctx.beginPath();
        ctx.moveTo(cx + innerW / 2, gy);
        ctx.lineTo(cx + innerW / 2 + 7, gy);
        ctx.stroke();
        ctx.fillText(String(v), cx + innerW / 2 + 9, gy + 2);
      }
      ctx.restore();
      // 浸入的物体（画在量筒内）
      if (insideNow || state.anim > 0.05) {
        const bw = Math.max(14, m.vol * 0.9);
        const bh2 = Math.max(10, bw * 0.72);
        const targetY = insideNow
          ? (floats ? bottomY - 2 - h2 + bh2 * 0.15 : bottomY - 4 - bh2 / 2)
          : tableY - bh2 / 2 - 6;
        const bx0 = cx + (1 - state.anim) * (w * 0.16);
        const by0 = targetY - (1 - state.anim) * h * 0.12;
        ctx.save();
        ctx.globalAlpha = state.anim > 0.6 ? 1 : 0.95;
        ctx.fillStyle = m.color;
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        roundRectPath(ctx, bx0 - bw / 2, by0 - bh2 / 2, bw, bh2, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        // 拖拽提示圈
        if (state.hover === 'obj' && !insideNow) {
          drawHandle(ctx, bx0, by0 - bh2, { color: '#c8a76a', hover: true, t: time, size: 3.6 });
        }
        if (insideNow) {
          drawPill(ctx, floats ? '漂浮：V排 = m/ρ水' : '沉底：V排 = V物', cx, bottomY + 18, {
            size: 8, color: 'rgba(143,169,157,.8)',
          });
        }
      }

      /* 桌上的物体（未放入时在桌） */
      if (state.anim < 0.95) {
        const bw = Math.max(14, m.vol * 0.9);
        const bh2 = Math.max(10, bw * 0.72);
        const restX = w * 0.72;
        const restY = tableY - bh2 / 2;
        ctx.save();
        ctx.fillStyle = m.color;
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        roundRectPath(ctx, restX - bw / 2, restY - bh2 / 2, bw, bh2, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, m.secret ? '未知块 ?' : m.name, restX, tableY + 16, {
          size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
        });
        drawPill(ctx, '拖进量筒 →', restX, restY - bh2 - 12, {
          size: 8, color: state.hover === 'obj' ? 'rgba(226,197,142,.9)' : 'rgba(207,195,174,.45)',
        });
      }
      drawPill(ctx, '量筒（mL）', cx, tableY - chh - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const tableY = h * 0.78;
      const bw = Math.max(14, M().vol * 0.9);
      const bh2 = Math.max(10, bw * 0.72);
      return [{ id: 'obj', x: w * 0.72, y: tableY - bh2 / 2, r: 36 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'obj') return;
      const cx = stage.w * 0.52;
      if (Math.abs(x - cx) < stage.w * 0.1 && !state.inside) {
        setInside(true);
      } else if (state.inside && x > stage.w * 0.66) {
        setInside(false);
      }
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      cancelAnim?.();
      stage.setDraw(null);
    });

    sync();

    return {
      reset() {
        cancelAnim?.();
        state.mat = DEFAULTS.mat;
        state.water0 = DEFAULTS.water0;
        state.anim = 0;
        state.inside = false;
        matSeg.set(state.mat);
        waterSlider.set(state.water0);
        sync();
      },
    };
  },
};
