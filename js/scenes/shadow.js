/* 实验 05 — 影子：本影与半影 */
import { clamp, shadowMetrics, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, fmt, el, roundRectPath,
} from '../lib.js';

const DEFAULTS = { occluderX: 0.43, sourceHalf: 0.045, occluderHalf: 0.1 };

export default {
  title: '影子与半影',
  subtitle: '点光源与面光源的不同影子',
  short: '本影 · 半影',
  hint: '拖动物体，或把光源调大，观察本影和半影',
  principle: `<p>光沿直线传播，不透明物体挡住光就形成影子。点光源产生边缘清晰的影子；<b>面光源</b>会产生<b>本影</b>（完全照不到）和<b>半影</b>（只有部分光线照到）。</p>
    <div class="formulas"><span class="f">本影：无光线到达</span><span class="f">半影：部分光线到达</span></div>`,
  notes: [
    '光源越大、遮挡物离光屏越远，半影越宽，本影越小。',
    '把“光源大小”调到 0，就得到点光源，影子边缘变得清晰。',
    '日食的日全食、日偏食，正是观察者落在地球上的本影区、半影区。',
  ],
  questions: [
    '为什么日光灯下桌子的影子边缘是模糊的？',
    '日食时，为什么有的地方看到日全食，有的地方只能看到日偏食？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null };
    let ro;
    let sourceSlider;
    let occSlider;

    controls.appendChild(hintCard('拖动遮挡物，或调节光源大小，观察光屏上的本影和半影如何变化。'));

    const srcCard = controlCard('光源');
    sourceSlider = slider({
      label: '光源大小',
      min: 0, max: 0.12, step: 0.005, value: state.sourceHalf,
      format: (v) => v < 0.002 ? '点光源' : `${Math.round(v * 100)}<small>% 屏高</small>`,
      onInput: (v) => { state.sourceHalf = v; sync(); },
    });
    srcCard.body.appendChild(sourceSlider.el);
    const presetRow = el('div', 'preset-row');
    const p1 = el('button', 'preset', '点光源');
    const p2 = el('button', 'preset', '面光源');
    p1.type = 'button';
    p2.type = 'button';
    p1.addEventListener('click', () => {
      state.sourceHalf = 0;
      sourceSlider.set(0);
      sync();
    });
    p2.addEventListener('click', () => {
      state.sourceHalf = 0.08;
      sourceSlider.set(0.08);
      sync();
    });
    presetRow.append(p1, p2);
    srcCard.body.appendChild(presetRow);
    controls.appendChild(srcCard.el);

    const occCard = controlCard('遮挡物');
    occSlider = slider({
      label: '遮挡物大小',
      min: 0.04, max: 0.16, step: 0.005, value: state.occluderHalf,
      format: (v) => `${Math.round(v * 100)}<small>% 屏高</small>`,
      onInput: (v) => { state.occluderHalf = v; sync(); },
    });
    occCard.body.appendChild(occSlider.el);
    occCard.body.appendChild(note('拖动画面中的深色挡块，可以改变它到光屏的距离。'));
    controls.appendChild(occCard.el);

    const dataCard = controlCard('影子数据', '实时');
    ro = readout([
      { id: 'umbra', label: '本影宽度 / 屏高', unit: '%', tone: 'violet' },
      { id: 'penumbra', label: '半影总宽度 / 屏高', unit: '%', tone: 'amber' },
      { id: 'type', label: '光源类型' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(note('数值相对光屏高度；影子超出光屏时会被裁切。面光源越大，本影越小、半影越宽。'));
    controls.appendChild(dataCard.el);

    function layout(w, h) {
      const cy = h * 0.54;
      const sourceX = w * 0.09;
      const screenX = w * 0.87;
      const occluderX = state.occluderX * w;
      const r = state.sourceHalf * h;
      const ho = state.occluderHalf * h;
      const m = shadowMetrics({ sourceX, occluderX, screenX, sourceHalf: r, occluderHalf: ho });
      const top = h * 0.12;
      const bottom = h * 0.9;
      return { cy, sourceX, screenX, occluderX, r, ho, m, top, bottom, screenH: bottom - top };
    }

    function illumination(yRel, L) {
      const { m, r, ho } = L;
      const alpha = m.alpha;
      if (r < 1e-6) {
        return Math.abs(alpha * yRel) < ho ? 0 : 1;
      }
      const s1 = (-ho - alpha * yRel) / (1 - alpha);
      const s2 = (ho - alpha * yRel) / (1 - alpha);
      const lo = Math.max(-r, Math.min(s1, s2));
      const hi = Math.min(r, Math.max(s1, s2));
      const blocked = Math.max(0, hi - lo);
      return 1 - blocked / (2 * r);
    }

    function sync() {
      const L = layout(stage.w, stage.h);
      const { m, screenH, r } = L;
      const umbraPct = (m.umbraWidth / screenH) * 100;
      const penPct = (m.penumbraWidth / screenH) * 100;
      ro.set('umbra', fmt(umbraPct, 1));
      ro.set('penumbra', fmt(penPct, 1));
      ro.set('type', r < 1e-6 ? '点光源' : '面光源');
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = layout(w, h);
      const { cy, sourceX, screenX, occluderX, r, ho, m, top, bottom, screenH } = L;
      const alpha = m.alpha;
      const U = m.umbraHalf;
      const P = m.penumbraHalf;

      /* 光线扇面 */
      const rayAlpha = 0.105;
      for (let i = 0; i <= 16; i++) {
        const y = top + 8 + (i / 16) * (screenH - 16);
        const yRel = y - cy;
        const yOcc = alpha * yRel;
        let end;
        if (Math.abs(yOcc) <= ho) {
          end = { x: occluderX - 10, y: cy + yOcc };
        } else {
          end = { x: screenX, y };
        }
        drawRay(ctx, [{ x: sourceX, y: cy }, end], {
          color: '#ffd166', width: 0.9, glow: 4, alpha: rayAlpha, arrows: false,
        });
      }

      /* 四条边界光线 */
      for (const s of [-r, r]) {
        for (const o of [-ho, ho]) {
          const yScreen = (o - (1 - alpha) * s) / alpha;
          drawRay(ctx, [
            { x: sourceX, y: cy + s },
            { x: occluderX, y: cy + o },
            { x: screenX, y: cy + yScreen },
          ], { color: '#ffcf7a', width: 1.1, glow: 8, alpha: 0.3, arrows: false });
        }
      }

      /* 遮挡物 */
      ctx.save();
      const bw = 22;
      const occGrad = ctx.createLinearGradient(occluderX - bw / 2, 0, occluderX + bw / 2, 0);
      occGrad.addColorStop(0, 'rgba(38, 55, 82, 0.98)');
      occGrad.addColorStop(0.45, 'rgba(20, 31, 50, 1)');
      occGrad.addColorStop(1, 'rgba(34, 50, 76, 0.98)');
      ctx.fillStyle = occGrad;
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = 22;
      roundRectPath(ctx, occluderX - bw / 2, cy - ho, bw, ho * 2, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(130, 170, 230, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190, 220, 255, 0.18)';
      ctx.beginPath();
      ctx.moveTo(occluderX - bw / 2 + 3, cy - ho + 5);
      ctx.lineTo(occluderX - bw / 2 + 3, cy + ho - 5);
      ctx.stroke();
      ctx.restore();

      /* 光屏 */
      ctx.save();
      roundRectPath(ctx, screenX - 12, top, 24, screenH, 7);
      ctx.clip();
      ctx.fillStyle = '#0a101b';
      ctx.fillRect(screenX - 12, top, 24, screenH);
      const lit = ctx.createLinearGradient(0, top, 0, bottom);
      const STOPS = 52;
      for (let i = 0; i <= STOPS; i++) {
        const y = top + (i / STOPS) * screenH;
        const il = illumination(y - cy, L);
        lit.addColorStop(i / STOPS, `rgba(255, 223, 165, ${(0.03 + il * 0.9).toFixed(3)})`);
      }
      ctx.fillStyle = lit;
      ctx.fillRect(screenX - 12, top, 24, screenH);
      // 光屏竖向质感
      const sheen = ctx.createLinearGradient(screenX - 12, 0, screenX + 12, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,.10)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,.18)');
      ctx.fillStyle = sheen;
      ctx.fillRect(screenX - 12, top, 24, screenH);
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, screenX - 12, top, 24, screenH, 7);
      ctx.strokeStyle = 'rgba(190, 215, 250, 0.38)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      /* 光源 */
      const R = Math.max(r, 4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(sourceX, cy, 0, sourceX, cy, Math.max(R * 4.2, 42));
      glow.addColorStop(0, 'rgba(255, 233, 180, .95)');
      glow.addColorStop(0.18, 'rgba(255, 210, 120, .45)');
      glow.addColorStop(0.5, 'rgba(255, 190, 90, .10)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sourceX, cy, Math.max(R * 4.2, 42), 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = r < 1e-6 ? '#fffbe8' : 'rgba(255, 240, 200, 0.95)';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(sourceX, cy, Math.max(R, 3.5), 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 220, 140, .5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sourceX, cy, Math.max(R, 3.5) + 4, 0, TAU);
      ctx.stroke();
      ctx.restore();

      /* 标签 */
      drawPill(ctx, '光源', sourceX, cy - Math.max(R, 4) - 26, {
        size: 9.5, color: 'rgba(255,225,160,.9)', border: 'rgba(255,209,102,.2)',
      });
      drawPill(ctx, '遮挡物', occluderX, clamp(cy - ho - 24, 26, h - 26), {
        size: 9.5, color: 'rgba(200,220,250,.85)', border: 'rgba(140,180,240,.2)',
      });
      drawPill(ctx, '光屏', screenX, top - 16, {
        size: 9.5, color: 'rgba(200,225,255,.8)', border: 'rgba(160,200,250,.18)',
      });

      if (w > 620) {
        drawPill(ctx, '全亮', w - 178, 26, { size: 9.5, color: '#ffe2b0', border: 'rgba(255,209,102,.2)' });
        drawPill(ctx, '半影', w - 112, 26, { size: 9.5, color: '#ffb26b', border: 'rgba(255,178,107,.25)' });
        drawPill(ctx, '本影', w - 46, 26, { size: 9.5, color: '#8f9fbd', border: 'rgba(140,160,190,.2)' });
      }

      if (state.hover === 'occ') {
        drawHandle(ctx, occluderX, cy, { color: '#8fb4ff', hover: true, t: time, size: 4 });
      }
    }

    stage.setDraw(draw);

    const handles = () => {
      const L = layout(stage.w, stage.h);
      return [{ id: 'occ', x: L.occluderX, y: L.cy, r: 42 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'occ') return;
      state.occluderX = clamp(x / stage.w, 0.25, 0.72);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        Object.assign(state, DEFAULTS);
        sourceSlider.set(state.sourceHalf);
        occSlider.set(state.occluderHalf);
        sync();
      },
    };
  },
};
