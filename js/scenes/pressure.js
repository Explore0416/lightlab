/* 实验 19 — 压强的作用效果 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, segmented, formula, fmt, el, drawForceArrow, roundRectPath, slider,
} from '../lib.js';

const G = 9.8;
const TABLE_M = 0.2;          // 小桌 200 g
const LEG_AREA = 2;           // 桌腿朝下受力面积 cm²
const TOP_AREA = 40;          // 桌面朝下受力面积 cm²
const SIDE_AREA = 14;         // 侧放受力面积 cm²
const ORIENTS = {
  legs: { name: '桌腿朝下', S: LEG_AREA },
  side: { name: '侧放', S: SIDE_AREA },
  top: { name: '桌面朝下', S: TOP_AREA },
};
const DEFAULTS = { orient: 'legs', weights: 2 };

export default {
  title: '压力的作用效果',
  subtitle: '同样压力，为什么陷得深浅不同',
  short: '压强 p = F / S',
  hint: '把小桌翻转（点角度按钮或拖动旋转），加砝码，看海绵凹陷深浅',
  principle: `<p>压力的作用效果由<b>压强</b>决定：p = F / S。压力一定时，<b>受力面积越小</b>，压强越大，凹陷越明显；受力面积一定时，压力越大，压强越大。</p>
    <div class="formulas"><span class="f">p = F / S（Pa）</span><span class="f">F = G = m·g</span></div>`,
  notes: [
    '桌腿朝下：受力面积只有 2 cm²，压强最大，海绵陷得最深。',
    '桌面朝下：面积扩大 20 倍，压强变小，凹陷明显变浅。',
    '同一朝向下加砝码：面积不变、压力增大，凹陷加深。',
  ],
  questions: [
    '书包带为什么做得比较宽？',
    '图钉的尖做得很尖、帽做得很大，各有什么用？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { orient: DEFAULTS.orient, weights: DEFAULTS.weights, tilt: 0, hover: null };
    let ro;
    let orientSeg;
    let loadSlider;
    let statusNote;

    const O = () => ORIENTS[state.orient];
    const F = () => (TABLE_M + state.weights) * G;

    controls.appendChild(hintCard('切换小桌的放置方式（桌腿 / 侧放 / 桌面），或加砝码。压力相同而面积不同时，海绵的凹陷深浅就是压强大小的直观表现。'));

    const setupCard = controlCard('实验设置');
    orientSeg = segmented({
      label: '放置方式',
      options: [
        { value: 'legs', label: '桌腿朝下' },
        { value: 'side', label: '侧放' },
        { value: 'top', label: '桌面朝下' },
      ],
      value: state.orient,
      onChange: (v) => { state.orient = v; sync(); },
    });
    loadSlider = slider({
      label: '砝码质量',
      min: 0, max: 2, step: 0.1, value: state.weights,
      format: (v) => `${Math.round(v * 1000)}<small> g</small>`,
      onInput: (v) => { state.weights = v; sync(); },
    });
    setupCard.body.append(orientSeg.el, loadSlider.el);
    setupCard.body.appendChild(note('小桌自重 200 g；g = 9.8 N/kg。'));
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('压强计算', '实时');
    ro = readout([
      { id: 'F', label: '压力 F = G', unit: 'N', tone: 'amber' },
      { id: 'S', label: '受力面积 S', unit: 'cm²', tone: 'teal' },
      { id: 'p', label: '压强 p = F/S', unit: 'Pa', tone: 'violet' },
      { id: 'd', label: '海绵下陷', unit: 'mm', tone: 'warn' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('p = F / S'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function sync() {
      const S = O().S * 1e-4;
      const p = F() / S;
      ro.set('F', fmt(F(), 2));
      ro.set('S', fmt(O().S, 0));
      ro.set('p', fmt(p, 0));
      const depth = clamp(p / 1200, 0, 1) * 26;
      ro.set('d', fmt(depth, 1));
      const other = state.orient === 'legs' ? '改成桌面朝下，面积扩大 20 倍，压强立即变为 1/20' : '改成桌腿朝下试试，同样的压力会压得更深';
      statusNote.innerHTML = `压强 <b>${fmt(p, 0)} Pa</b>。${other}。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const tableY = h * 0.8;
      const cx = w * 0.4;
      const spongeW = Math.min(w * 0.3, 320);
      const spongeH = h * 0.16;
      const O_ = O();
      const p = F() / (O_.S * 1e-4);
      const depth = clamp(p / 1200, 0, 1) * 26;

      /* 海绵 */
      const sy = tableY - spongeH;
      ctx.save();
      const g = ctx.createLinearGradient(0, sy, 0, tableY);
      g.addColorStop(0, '#e8c982');
      g.addColorStop(1, '#c9a45f');
      ctx.fillStyle = g;
      roundRectPath(ctx, cx - spongeW / 2, sy + depth, spongeW, spongeH - depth, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,50,.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 海绵孔
      ctx.fillStyle = 'rgba(140,105,60,.4)';
      for (let i = 0; i < 26; i++) {
        const px = cx - spongeW / 2 + 12 + ((i * 53) % (spongeW - 24));
        const py = sy + depth + 10 + ((i * 29) % (spongeH - depth - 16));
        ctx.beginPath();
        ctx.arc(px, py, 2 + (i % 3), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // 陷槽
      if (depth > 1.5) {
        ctx.save();
        const footW = clamp(O_.S * 1.4, 24, spongeW * 0.6);
        ctx.fillStyle = 'rgba(90,62,28,.55)';
        roundRectPath(ctx, cx - footW / 2, sy + depth - 4, footW, 8, 3);
        ctx.fill();
        ctx.restore();
      }
      drawPill(ctx, '海绵', cx - spongeW / 2 - 30, tableY - spongeH / 2, {
        size: 8.5, color: 'rgba(226,210,170,.8)',
      });

      /* 小桌 */
      const tableTop = sy + depth;
      ctx.save();
      ctx.fillStyle = '#9a7a4e';
      ctx.strokeStyle = 'rgba(255,235,200,.35)';
      if (state.orient === 'legs') {
        const tw = 90;
        const legH = 46;
        // 桌面在上
        ctx.fillRect(cx - tw / 2, tableTop - legH - 8, tw, 8);
        ctx.strokeRect(cx - tw / 2, tableTop - legH - 8, tw, 8);
        // 桌腿
        for (const dx of [-tw / 2 + 6, tw / 2 - 12]) {
          ctx.fillRect(cx + dx, tableTop - legH, 6, legH);
          ctx.strokeRect(cx + dx, tableTop - legH, 6, legH);
        }
        // 砝码
        const n = Math.round(state.weights * 5);
        for (let i = 0; i < n; i++) {
          const wx = cx - ((n - 1) * 16) / 2 + i * 16;
          ctx.fillStyle = 'rgba(90,80,64,.95)';
          ctx.beginPath();
          ctx.ellipse(wx, tableTop - legH - 14 - (i % 2) * 10, 12, 5, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(200,167,106,.4)';
          ctx.stroke();
        }
        drawPill(ctx, `S = ${O_.S} cm²（4 条桌腿）`, cx, tableTop + 22, {
          size: 8, color: 'rgba(207,195,174,.6)',
        });
      } else if (state.orient === 'top') {
        const tw = 120;
        ctx.fillRect(cx - tw / 2, tableTop - 10, tw, 10);
        ctx.strokeRect(cx - tw / 2, tableTop - 10, tw, 10);
        const n = Math.round(state.weights * 5);
        for (let i = 0; i < n; i++) {
          const wx = cx - ((n - 1) * 16) / 2 + i * 16;
          ctx.fillStyle = 'rgba(90,80,64,.95)';
          ctx.beginPath();
          ctx.ellipse(wx, tableTop - 16 - (i % 2) * 10, 12, 5, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(200,167,106,.4)';
          ctx.stroke();
        }
        drawPill(ctx, `S = ${O_.S} cm²（整个桌面）`, cx, tableTop + 22, {
          size: 8, color: 'rgba(207,195,174,.6)',
        });
      } else {
        // 侧放：窄条接触
        const tw = 46;
        ctx.fillRect(cx - tw / 2, tableTop - 9, tw, 9);
        ctx.strokeRect(cx - tw / 2, tableTop - 9, tw, 9);
        const n = Math.round(state.weights * 5);
        for (let i = 0; i < n; i++) {
          const wx = cx - ((n - 1) * 16) / 2 + i * 16;
          ctx.fillStyle = 'rgba(90,80,64,.95)';
          ctx.beginPath();
          ctx.ellipse(wx, tableTop - 15 - (i % 2) * 10, 12, 5, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(200,167,106,.4)';
          ctx.stroke();
        }
        drawPill(ctx, `S = ${O_.S} cm²（侧面）`, cx, tableTop + 22, {
          size: 8, color: 'rgba(207,195,174,.6)',
        });
      }
      ctx.restore();

      /* 力示意 */
      drawForceArrow(ctx, cx, tableTop - 86, 0, 40, 'rgba(200,167,106,.9)', `F = ${fmt(F(), 1)} N`);

      /* 压强对比条 */
      const bx = w * 0.68;
      const bars = [
        { label: '桌腿 2 cm²', S: LEG_AREA },
        { label: '侧放 14 cm²', S: SIDE_AREA },
        { label: '桌面 40 cm²', S: TOP_AREA },
      ];
      ctx.save();
      drawPill(ctx, '同一压力下的压强对比', bx + 90, h * 0.16, {
        size: 9, color: 'rgba(207,195,174,.65)',
      });
      bars.forEach((bar, i) => {
        const pi = F() / (bar.S * 1e-4);
        const frac = clamp(pi / (F() / (LEG_AREA * 1e-4)), 0, 1);
        const y = h * 0.24 + i * 40;
        ctx.fillStyle = 'rgba(207,195,174,.12)';
        ctx.fillRect(bx, y, 240, 14);
        ctx.fillStyle = i === ['legs', 'side', 'top'].indexOf(state.orient) ? '#c8a76a' : 'rgba(143,169,157,.5)';
        ctx.fillRect(bx, y, 240 * frac, 14);
        ctx.fillStyle = 'rgba(207,195,174,.75)';
        ctx.font = `7px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
        ctx.textAlign = 'left';
        ctx.fillText(`${bar.label}  ${fmt(pi, 0)} Pa`, bx + 4, y + 10);
      });
      ctx.restore();
    }

    stage.setDraw(draw);

    const handles = () => {
      const h = stage.h;
      const cx = stage.w * 0.4;
      const spongeH = h * 0.16;
      const tableY = h * 0.8;
      const p = F() / (O().S * 1e-4);
      const depth = clamp(p / 1200, 0, 1) * 26;
      return [{ id: 'table', x: cx, y: tableY - spongeH + depth - 44, r: 46 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'table') return;
      const cx = stage.w * 0.4;
      // 左右拖动小桌
      if (Math.abs(x - cx) > stage.w * 0.14) {
        const order = ['legs', 'side', 'top'];
        const idx = order.indexOf(state.orient);
        const next = order[clamp(idx + (x > cx ? 1 : -1), 0, 2)];
        if (next !== state.orient) {
          state.orient = next;
          orientSeg.set(next);
          sync();
        }
      }
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.orient = DEFAULTS.orient;
        state.weights = DEFAULTS.weights;
        orientSeg.set(state.orient);
        loadSlider.set(state.weights);
        sync();
      },
    };
  },
};
