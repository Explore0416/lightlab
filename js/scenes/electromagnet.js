/* 实验 27 — 电流的磁效应与电磁铁 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, segmented, formula, fmt, el, roundRectPath, tween,
} from '../lib.js';

const DEFAULTS = { turns: 20, I: 1.0, core: 1, reversed: false };

export default {
  title: '电磁铁',
  subtitle: '通电导体周围存在磁场',
  short: '奥斯特实验 · 电磁铁',
  hint: '拖动铁芯插入或抽出，调节匝数与电流；通电导线旁的小磁针会偏转',
  principle: `<p><b>奥斯特实验</b>表明：通电导线周围存在磁场，电流的磁场方向跟电流方向有关。把导线绕成螺线管并插入铁芯就成了<b>电磁铁</b>：匝数越多、电流越大、有铁芯，磁性越强；磁极可以由电流方向控制（安培定则/右手螺旋定则）。</p>
    <div class="formulas"><span class="f">磁性 ∝ N · I（安匝数）</span><span class="f">有铁芯 ≫ 无铁芯</span></div>`,
  notes: [
    '断电时电磁铁失去磁性——这是它与永磁体最大的区别，也是电磁起重机的原理。',
    '插入铁芯后磁性大大增强；抽出铁芯，吸起的大头针几乎全部掉落。',
    '电流反向，N、S 极对调（右手螺旋定则判断）。',
  ],
  questions: [
    '电铃、电磁起重机、磁悬浮列车，分别利用了电磁铁的什么特点？',
    '怎么快速判断电磁铁哪一端是 N 极？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      turns: DEFAULTS.turns,
      I: DEFAULTS.I,
      core: DEFAULTS.core, // 0 抽出 ~ 1 插入
      reversed: DEFAULTS.reversed,
      hover: null,
    };
    let ro;
    let turnsSlider;
    let iSlider;
    let dirSeg;
    let statusNote;

    controls.appendChild(hintCard('拖动铁芯插入/抽出线圈；调节匝数和电流；换向按钮对调 N、S 极。导线旁的小磁针演示奥斯特实验。'));

    const setupCard = controlCard('线圈参数');
    turnsSlider = slider({
      label: '线圈匝数 N',
      min: 10, max: 40, step: 1, value: state.turns, unit: '匝', digits: 0,
      onInput: (v) => { state.turns = v; sync(); },
    });
    iSlider = slider({
      label: '电流 I',
      min: 0, max: 2, step: 0.05, value: state.I, unit: 'A', digits: 2,
      onInput: (v) => { state.I = v; sync(); },
    });
    dirSeg = segmented({
      label: '电流方向',
      options: [{ value: 'fwd', label: '正向' }, { value: 'rev', label: '反向' }],
      value: 'fwd',
      onChange: (v) => { state.reversed = v === 'rev'; sync(); },
    });
    setupCard.body.append(turnsSlider.el, iSlider.el, dirSeg.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('磁性强弱', '实时');
    ro = readout([
      { id: 'NI', label: '安匝数 N·I', tone: 'amber' },
      { id: 'strength', label: '磁性强弱', unit: '%', tone: 'violet' },
      { id: 'pins', label: '吸起大头针', unit: '枚', tone: 'teal' },
      { id: 'pole', label: '左端磁极' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('磁性 ∝ N · I ·（有铁芯 ×8）'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function calc() {
      const strength = clamp((state.turns / 40) * (state.I / 2), 0, 1) * (0.12 + 0.88 * state.core);
      return strength;
    }

    function sync() {
      const s = calc();
      const pins = Math.round(s * 14);
      ro.set('NI', fmt(state.turns * state.I, 1));
      ro.set('strength', fmt(s * 100, 0));
      ro.set('pins', String(pins));
      ro.set('pole', state.I < 0.02 ? '失磁' : state.reversed ? 'N（右端 S）' : 'S（右端 N）');
      statusNote.innerHTML = state.I < 0.02
        ? '断电：电磁铁失去磁性，大头针全部落下。'
        : `通电后磁性强弱 <b>${fmt(s * 100, 0)}%</b>。插入铁芯（磁性×8）、增加匝数或加大电流都会增强磁性。`;
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const cx = w * 0.34;
      const cy = h * 0.42;
      const coilW = Math.min(w * 0.16, 170);
      const coilH = Math.min(h * 0.2, 100);
      const s = calc();
      const on = state.I > 0.02;

      /* 铁芯（可拖动） */
      const coreX = cx + coilW * (0.5 - (1 - state.core) * 0.85);
      ctx.save();
      const cg = ctx.createLinearGradient(coreX - 12, 0, coreX + 12, 0);
      cg.addColorStop(0, '#6e6a64');
      cg.addColorStop(0.5, '#98938b');
      cg.addColorStop(1, '#5a5650');
      ctx.fillStyle = cg;
      ctx.strokeStyle = 'rgba(230,230,230,.3)';
      ctx.lineWidth = 1;
      const coreLen = coilW * 1.5;
      roundRectPath(ctx, coreX - coreLen / 2, cy - 9, coreLen, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawHandle(ctx, coreX, cy - 26, {
        color: state.hover === 'core' ? '#ffe2ae' : '#c8a76a',
        hover: state.hover === 'core', t: time, size: 4,
      });
      drawPill(ctx, '铁芯（左右拖动）', clamp(coreX, 80, w - 90), cy - 48, {
        size: 8, color: 'rgba(207,195,174,.65)',
      });

      /* 螺线管线圈 */
      ctx.save();
      ctx.strokeStyle = 'rgba(226,190,130,.9)';
      ctx.lineWidth = 2;
      const coils = Math.round(state.turns / 2.2);
      for (let i = 0; i <= coils; i++) {
        const t = i / coils;
        const x0 = cx - coilW / 2 + t * coilW;
        ctx.beginPath();
        ctx.ellipse(x0, cy, 6, coilH / 2 * (1 - Math.abs(t - 0.5) * 0.2), 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      // 电流方向小箭头
      if (on) {
        ctx.save();
        const dir = state.reversed ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          const x0 = cx - coilW / 2 + ((i + 0.5) / 4) * coilW;
          const y0 = cy + (dir > 0 ? -1 : 1) * (coilH / 2 + 6);
          drawPill(ctx, dir > 0 ? '↑' : '↓', x0, y0, {
            size: 9, color: 'rgba(255,190,120,.85)', padX: 3, padY: 1,
          });
        }
        ctx.restore();
      }
      drawPill(ctx, `螺线管 N = ${state.turns} 匝`, cx, cy + coilH / 2 + 24, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* 磁感线 */
      if (s > 0.03) {
        ctx.save();
        const pole = state.reversed ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          const rx = 70 + i * 26;
          const ry = 22 + i * 14;
          ctx.globalAlpha = clamp(s * (1 - i * 0.18), 0.08, 0.8);
          ctx.strokeStyle = '#8fa99d';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          if (pole > 0) {
            ctx.ellipse(cx, cy, rx + coreLen / 2, ry, 0, 0, TAU);
          } else {
            ctx.ellipse(cx, cy, rx + coreLen / 2, ry, 0, TAU);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = clamp(s, 0.15, 0.9);
        // 极标注
        drawPill(ctx, pole > 0 ? 'N' : 'S', cx - coreLen / 2 - 22, cy, {
          size: 11, color: pole > 0 ? '#d05a55' : '#5c8dff', border: 'rgba(200,167,106,.3)',
        });
        drawPill(ctx, pole > 0 ? 'S' : 'N', cx + coreLen / 2 + 22, cy, {
          size: 11, color: pole > 0 ? '#5c8dff' : '#d05a55', border: 'rgba(200,167,106,.3)',
        });
        ctx.restore();
      }

      /* 大头针 */
      const pins = Math.round(s * 14);
      ctx.save();
      ctx.translate(cx - coilW * 0.28, cy + coilH / 2 + 10);
      ctx.rotate(Math.sin(time * 2) * 0.05 * s);
      for (let i = 0; i < pins; i++) {
        const a = (i % 5 - 2) * 0.32 + Math.sin(i * 7) * 0.1;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = 'rgba(210,215,225,.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 18 + (i % 3) * 3);
        ctx.stroke();
        ctx.fillStyle = 'rgba(210,215,225,.9)';
        ctx.beginPath();
        ctx.arc(0, 2, 2.6, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      drawPill(ctx, `吸起 ${pins} 枚大头针`, cx - coilW * 0.28, cy + coilH / 2 + 66, {
        size: 8.5, color: 'rgba(207,195,174,.7)',
      });

      /* 奥斯特实验：导线 + 小磁针 */
      const wx = w * 0.72;
      const wy = h * 0.3;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx - 70, wy + 30);
      ctx.lineTo(wx - 8, wy + 30);
      ctx.lineTo(wx - 8, wy);
      ctx.lineTo(wx + 8, wy);
      ctx.lineTo(wx + 8, wy + 30);
      ctx.lineTo(wx + 70, wy + 30);
      ctx.stroke();
      ctx.restore();
      // 小磁针
      const defl = on ? (state.reversed ? -1 : 1) * (Math.PI / 2.6) * clamp(state.I / 1.5, 0.15, 1) : 0;
      const needle = Math.PI / 2 + defl; // 默认指南北
      ctx.save();
      ctx.translate(wx, wy + 66);
      ctx.strokeStyle = 'rgba(207,195,174,.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, TAU);
      ctx.fillStyle = 'rgba(10,8,6,.9)';
      ctx.fill();
      ctx.stroke();
      ctx.rotate(needle);
      ctx.strokeStyle = '#d05a55';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();
      ctx.strokeStyle = '#5c8dff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-17, 0);
      ctx.stroke();
      ctx.fillStyle = '#d05a55';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(11, -3.6);
      ctx.lineTo(11, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawPill(ctx, on ? '通电：磁针偏转（奥斯特实验）' : '断电：磁针指南北', wx, wy + 100, {
        size: 8.5, color: on ? 'rgba(143,169,157,.95)' : 'rgba(207,195,174,.55)',
      });
      drawPill(ctx, '直导线', wx, wy - 20, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });

      /* 电池 */
      ctx.save();
      const bx = w * 0.72;
      const byy = h * 0.86;
      ctx.fillStyle = 'rgba(30,26,20,.95)';
      ctx.fillRect(bx - 26, byy - 10, 20, 20);
      ctx.fillRect(bx + 6, byy - 10, 20, 20);
      ctx.strokeStyle = 'rgba(200,167,106,.5)';
      ctx.strokeRect(bx - 26, byy - 10, 20, 20);
      ctx.strokeRect(bx + 6, byy - 10, 20, 20);
      ctx.fillStyle = 'rgba(226,197,142,.9)';
      ctx.fillRect(bx + 22, byy - 13, 4, 26);
      ctx.restore();
      drawPill(ctx, '电源（换向 = 反接）', bx, byy + 24, {
        size: 8, color: 'rgba(207,195,174,.55)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      const cx = w * 0.34;
      const cy = h * 0.42;
      const coilW = Math.min(w * 0.16, 170);
      const coreX = cx + coilW * (0.5 - (1 - state.core) * 0.85);
      return [{ id: 'core', x: coreX, y: cy - 26, r: 30 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'core') return;
      const w = stage.w;
      const cx = w * 0.34;
      const coilW = Math.min(w * 0.16, 170);
      // 反解 core
      const t = 0.5 - (x - cx) / (coilW * 0.85);
      state.core = clamp(1 - t, 0, 1);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    sync();

    return {
      reset() {
        state.turns = DEFAULTS.turns;
        state.I = DEFAULTS.I;
        state.core = DEFAULTS.core;
        state.reversed = false;
        turnsSlider.set(state.turns);
        iSlider.set(state.I);
        dirSeg.set('fwd');
        sync();
      },
    };
  },
};
