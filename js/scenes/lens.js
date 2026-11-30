/* 实验 07 — 凸透镜成像 */
import { clamp, thinLens, rayToBounds, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawArrowGlyph, drawHandle, bindDrag,
  hintCard, controlCard, readout, note, slider, fmt, el, tween,
} from '../lib.js';

const DEFAULTS = { f: 15, u: 30, h: 7, lensU: 45 };
const LENS_CM = 45;
const LENS_MIN_GAP = 3;
const BENCH_CM = 100;
const U_MIN = 2;
const U_MAX = 90;

export default {
  title: '凸透镜成像',
  subtitle: '拖动蜡烛，寻找实像与虚像',
  short: '照相机 · 投影仪 · 放大镜',
  hint: '拖动蜡烛改变物距，跨过 f 与 2f 观察像的变化',
  principle: `<p>凸透镜对光有会聚作用，成像遵循 <b>1/f = 1/u + 1/v</b>，放大率 |m| = v/u。<br/>u>2f 成倒立缩小实像；f&lt;u&lt;2f 成倒立放大实像；u&lt;f 成正立放大虚像；u=f 不成像。</p>
    <div class="formulas"><span class="f">1/f = 1/u + 1/v</span><span class="f">|m| = v/u</span></div>`,
  notes: [
    '拖动蜡烛，像会随物距变化：实像在透镜另一侧，虚像与物同侧。',
    'u>2f：倒立、缩小的实像（照相机）；f<u<2f：倒立、放大的实像（投影仪）。',
    'u<f：正立、放大的虚像（放大镜），虚像不能用光屏接收。',
  ],
  questions: [
    '照相机、投影仪、放大镜分别对应哪一种成像情况？',
    '物距从远到近靠近透镜，像的大小和位置怎样变化？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null };
    let ro;
    let chipOrient;
    let chipSize;
    let chipType;
    let statusNote;
    let fSlider;
    let uSlider;
    let hSlider;
    let cancelAnim = null;

    const stopAnim = () => {
      cancelAnim?.();
      cancelAnim = null;
    };

    controls.appendChild(hintCard('拖动蜡烛，或使用“物距”滑块。跨过 2f、f 观察像的虚实、正倒和大小变化。'));

    const benchCard = controlCard('光具座');
    fSlider = slider({
      label: '焦距 f',
      min: 8, max: 20, step: 0.5, value: state.f, unit: 'cm', digits: 1,
      onInput: (v) => { stopAnim(); state.f = v; sync(); },
    });
    uSlider = slider({
      label: '物距 u',
      min: U_MIN, max: U_MAX, step: 0.5, value: state.u, unit: 'cm', digits: 1,
      onInput: (v) => { stopAnim(); state.u = v; sync(); },
    });
    hSlider = slider({
      label: '物高 h',
      min: 4, max: 12, step: 0.5, value: state.h, unit: 'cm', digits: 1,
      onInput: (v) => { stopAnim(); state.h = v; sync(); },
    });
    benchCard.body.append(fSlider.el, uSlider.el, hSlider.el);
    benchCard.body.appendChild(el('span', 'slider-name', '快速情景'));
    const presetRow = el('div', 'preset-row');
    const presets = [
      { label: '照相机', f: 12, u: 36 },
      { label: '投影仪', f: 15, u: 22.5 },
      { label: '放大镜', f: 15, u: 9 },
    ];
    for (const p of presets) {
      const b = el('button', 'preset', p.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        stopAnim();
        const from = { f: state.f, u: state.u };
        cancelAnim = tween({
          from: 0, to: 1, duration: 650,
          onUpdate: (k) => {
            state.f = from.f + (p.f - from.f) * k;
            state.u = from.u + (p.u - from.u) * k;
            sync();
          },
          onComplete: () => {
            state.f = p.f;
            state.u = p.u;
            cancelAnim = null;
            sync();
          },
        });
      });
      presetRow.appendChild(b);
    }
    benchCard.body.appendChild(presetRow);
    benchCard.body.appendChild(note('蜡烛和透镜都可以直接拖动：改变物距，或把透镜移到光具座任意位置。'));
    controls.appendChild(benchCard.el);

    const dataCard = controlCard('成像数据', '实时');
    ro = readout([
      { id: 'u', label: '物距 u', unit: 'cm', tone: 'amber' },
      { id: 'v', label: '像距 v（负 = 虚像）', unit: 'cm', tone: 'teal' },
      { id: 'm', label: '放大率 |m|', unit: '×', tone: 'violet' },
      { id: 'h', label: '像高 h′', unit: 'cm', tone: 'violet' },
    ]);
    const chipsRow = el('div', 'chips');
    chipOrient = el('span', 'chip', '倒立');
    chipSize = el('span', 'chip', '缩小');
    chipType = el('span', 'chip', '实像');
    chipsRow.append(chipOrient, chipSize, chipType);
    dataCard.body.appendChild(chipsRow);
    dataCard.body.appendChild(ro.el);
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function pixelScale(w) {
      return w / BENCH_CM;
    }

    function layout(w, h) {
      const px = pixelScale(w);
      const axisY = h * 0.55;
      const lensX = state.lensU * px;
      const ox = (state.lensU - state.u) * px;
      const tipY = axisY - state.h * px;
      const nearF = Math.abs(state.u - state.f) < 0.3;
      const r = nearF ? null : thinLens(state.u, state.f);
      const v = r ? r.v : null;
      const imgX = v == null ? null : (state.lensU + v) * px;
      const imgTipY = v == null ? null : axisY + state.h * (v / state.u) * px;
      const Fx = (state.lensU - state.f) * px;
      const F2x = (state.lensU + state.f) * px;
      const twoFx = (state.lensU - 2 * state.f) * px;
      const twoF2x = (state.lensU + 2 * state.f) * px;
      const halfH = Math.min(h * 0.31, 195);
      return {
        px, axisY, lensX, ox, tipY, nearF, v, imgX, imgTipY,
        Fx, F2x, twoFx, twoF2x, halfH,
      };
    }

    function sync() {
      const L = layout(stage.w, stage.h);
      fSlider.set(state.f);
      uSlider.set(state.u);
      hSlider.set(state.h);
      ro.set('u', fmt(state.u, 1));
      if (L.nearF) {
        ro.set('v', '—');
        ro.set('m', '—');
        ro.set('h', '—');
        chipOrient.textContent = '不成像';
        chipOrient.className = 'chip warn';
        chipSize.textContent = '出射光平行';
        chipSize.className = 'chip warn';
        chipType.textContent = 'u = f';
        chipType.className = 'chip warn';
        statusNote.style.display = '';
        statusNote.innerHTML = '物距等于焦距：物体上每点发出的光经透镜后平行射出，<b>不成像</b>。';
        return;
      }
      const v = L.v;
      const m = Math.abs(v / state.u);
      const real = v > 0;
      const huge = Math.abs(v) > 400;
      ro.set('v', huge ? fmt(v, 0) : fmt(v, 1));
      ro.set('m', fmt(m, 2));
      ro.set('h', fmt(state.h * m, 1));
      const equal = Math.abs(m - 1) < 0.02;
      chipOrient.textContent = real ? '倒立' : '正立';
      chipOrient.className = 'chip on';
      chipSize.textContent = equal ? '等大' : m > 1 ? '放大' : '缩小';
      chipSize.className = 'chip on';
      chipType.textContent = real ? '实像' : '虚像';
      chipType.className = 'chip on';
      const off = L.imgX < -40 || L.imgX > stage.w + 40 || L.imgTipY < -40 || L.imgTipY > stage.h + 40;
      if (huge || off) {
        statusNote.style.display = '';
        statusNote.innerHTML = '像在画面外：可以调节物距或焦距，把像“拉”回光具座范围内。';
      } else {
        statusNote.style.display = 'none';
      }
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = layout(w, h);
      const { px, axisY, lensX, ox, tipY, v, imgX, imgTipY, Fx, F2x, halfH } = L;
      const scale = px;

      /* 主光轴 */
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 215, 255, 0.20)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.moveTo(0, axisY);
      ctx.lineTo(w, axisY);
      ctx.stroke();
      ctx.restore();

      /* 透镜玻璃 */
      const bulge = Math.max(9, Math.min(16, w * 0.012));
      ctx.save();
      const lensFill = ctx.createLinearGradient(lensX - bulge, 0, lensX + bulge, 0);
      lensFill.addColorStop(0, 'rgba(120, 190, 235, 0.10)');
      lensFill.addColorStop(0.35, 'rgba(190, 240, 255, 0.24)');
      lensFill.addColorStop(0.55, 'rgba(140, 210, 245, 0.10)');
      lensFill.addColorStop(1, 'rgba(90, 150, 210, 0.16)');
      ctx.fillStyle = lensFill;
      ctx.beginPath();
      ctx.moveTo(lensX, axisY - halfH);
      ctx.quadraticCurveTo(lensX + bulge, axisY, lensX, axisY + halfH);
      ctx.quadraticCurveTo(lensX - bulge, axisY, lensX, axisY - halfH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      /* 物体 */
      drawArrowGlyph(ctx, ox, axisY, state.h * scale, { color: '#ffd166', glow: 18, width: 3.6 });
      ctx.save();
      ctx.fillStyle = '#ffd166';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(ox, axisY, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawPill(ctx, '物', clamp(ox, 30, w - 30), clamp(tipY - 22, 22, h - 22), {
        size: 9.5, color: 'rgba(255,224,150,.95)', border: 'rgba(255,209,102,.24)',
      });
      if (state.hover === 'obj') {
        drawHandle(ctx, ox, axisY - state.h * scale * 0.5, { color: '#ffd166', hover: true, t: time, size: 4 });
      }

      const T = { x: ox, y: tipY };
      const O = { x: lensX, y: axisY };
      const I = v == null ? null : { x: imgX, y: imgTipY };
      const real = v != null && v > 0;

      /* 虚像的虚线延长线 / 光线 */
      if (I) {
        if (!real) {
          // 三条反向延长线
          const L1 = { x: lensX, y: tipY };
          const F = { x: Fx, y: axisY };
          let y3 = tipY;
          const denom = F.x - T.x;
          if (Math.abs(denom) > 1e-6) {
            y3 = T.y + ((lensX - T.x) / denom) * (F.y - T.y);
          }
          const L3 = { x: lensX, y: y3 };
          drawRay(ctx, [T, L1], { color: '#ffd166', width: 1.6, glow: 12, arrowAt: 0.6 });
          // A 的出射光线（向右）与反向延长
          const dirA = norm2(L1, I, true);
          const endA = rayToBounds(L1, dirA, w, h, 30);
          drawRay(ctx, [L1, endA], { color: '#ffd166', width: 1.6, glow: 12, arrowAt: 0.5 });
          drawRay(ctx, [L1, I], { color: '#ffd166', width: 1, glow: 6, alpha: 0.4, dash: [4, 6], arrows: false });
          // B
          drawRay(ctx, [T, O], { color: '#5eead4', width: 1.6, glow: 12, arrowAt: 0.62 });
          const dirB = { x: O.x - T.x, y: O.y - T.y };
          drawRay(ctx, [O, rayToBounds(O, dirB, w, h, 30)], {
            color: '#5eead4', width: 1.6, glow: 12, arrowAt: 0.5,
          });
          drawRay(ctx, [T, I], { color: '#5eead4', width: 1, glow: 6, alpha: 0.4, dash: [4, 6], arrows: false });
          // C
          drawRay(ctx, [T, L3], { color: '#b18cff', width: 1.5, glow: 10, arrowAt: 0.6 });
          drawRay(ctx, [L3, { x: w + 30, y: y3 }], { color: '#b18cff', width: 1.5, glow: 10, arrowAt: 0.5 });
          drawRay(ctx, [L3, I], { color: '#b18cff', width: 1, glow: 6, alpha: 0.4, dash: [4, 6], arrows: false });
          drawRay(ctx, [F, T], { color: '#b18cff', width: 1, glow: 6, alpha: 0.3, dash: [4, 6], arrows: false });
        } else {
          const L1 = { x: lensX, y: tipY };
          const dirA = norm2(L1, I, false);
          const endA = rayToBounds(L1, dirA, w, h, 30);
          drawRay(ctx, [T, L1], { color: '#ffd166', width: 1.7, glow: 14, arrowAt: 0.6 });
          drawRay(ctx, [L1, endA], { color: '#ffd166', width: 1.7, glow: 14, arrowAt: 0.55 });
          // B
          const dirB = { x: O.x - T.x, y: O.y - T.y };
          const endB = rayToBounds(O, dirB, w, h, 30);
          drawRay(ctx, [T, O], { color: '#5eead4', width: 1.7, glow: 14, arrowAt: 0.62 });
          drawRay(ctx, [O, endB], { color: '#5eead4', width: 1.7, glow: 14, arrowAt: 0.5 });
          // C
          const F = { x: Fx, y: axisY };
          let y3 = tipY;
          const denom = F.x - T.x;
          if (Math.abs(denom) > 1e-6) {
            y3 = T.y + ((lensX - T.x) / denom) * (F.y - T.y);
          }
          const L3 = { x: lensX, y: y3 };
          drawRay(ctx, [T, L3], { color: '#b18cff', width: 1.6, glow: 12, arrowAt: 0.6 });
          drawRay(ctx, [L3, { x: w + 30, y: y3 }], { color: '#b18cff', width: 1.6, glow: 12, arrowAt: 0.5 });
        }
      } else {
        // 焦点处：两条出射光平行
        const L1 = { x: lensX, y: tipY };
        const dirA = { x: state.f * px, y: axisY - tipY };
        drawRay(ctx, [T, L1], { color: '#ffd166', width: 1.7, glow: 14, arrowAt: 0.6 });
        drawRay(ctx, [L1, rayToBounds(L1, dirA, w, h, 30)], { color: '#ffd166', width: 1.7, glow: 14, arrowAt: 0.55 });
        drawRay(ctx, [T, O], { color: '#5eead4', width: 1.7, glow: 14, arrowAt: 0.6 });
        drawRay(ctx, [O, rayToBounds(O, { x: O.x - T.x, y: O.y - T.y }, w, h, 30)], { color: '#5eead4', width: 1.7, glow: 14, arrowAt: 0.5 });
        drawPill(ctx, '出射光平行 · 不成像', Math.min(w - 110, lensX + 90), axisY - 70, {
          size: 9.5, color: 'rgba(255,210,140,.9)', border: 'rgba(255,209,102,.25)',
        });
      }

      /* 透镜描边 */
      ctx.save();
      ctx.strokeStyle = 'rgba(170, 225, 250, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(110, 210, 240, 0.5)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(lensX, axisY - halfH);
      ctx.quadraticCurveTo(lensX + bulge, axisY, lensX, axisY + halfH);
      ctx.quadraticCurveTo(lensX - bulge, axisY, lensX, axisY - halfH);
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath();
      ctx.moveTo(lensX - 2, axisY - halfH + 10);
      ctx.quadraticCurveTo(lensX + bulge - 4, axisY, lensX - 2, axisY + halfH - 10);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220, 245, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(lensX, axisY, 2.4, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawPill(ctx, '凸透镜', lensX, axisY - halfH - 16, {
        size: 9.5, color: 'rgba(190,235,255,.85)', border: 'rgba(140,210,240,.22)',
      });

      /* 像 */
      if (I && Math.abs(v) < 400) {
        const inView = imgX > -80 && imgX < w + 80 && imgTipY > -120 && imgTipY < h + 120;
        if (inView) {
          const imgHeight = -state.h * (v / state.u) * px;
          drawArrowGlyph(ctx, imgX, axisY, imgHeight, {
            color: '#b18cff', dashed: !real, alpha: 0.85, glow: 16, width: 3,
          });
          ctx.save();
          ctx.fillStyle = real ? '#e9dcff' : 'rgba(220,195,255,.8)';
          ctx.shadowColor = '#b18cff';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(imgX, imgTipY, 3, 0, TAU);
          ctx.fill();
          ctx.restore();
          drawPill(ctx, real ? '实像' : '虚像', clamp(imgX, 36, w - 36), clamp(imgTipY + (real ? 24 : -24), 24, h - 24), {
            size: 9.5, color: 'rgba(220,195,255,.95)', border: 'rgba(177,140,255,.28)',
          });
        }
      }

      /* 焦点标记 */
      const markers = [
        { x: Fx, label: 'F', tone: 'rgba(255,209,102,.75)', y: axisY + 16 },
        { x: F2x, label: 'F′', tone: 'rgba(255,209,102,.75)', y: axisY + 16 },
        { x: L.twoFx, label: '2F', tone: 'rgba(160,180,215,.5)', y: axisY + 34 },
        { x: L.twoF2x, label: '2F′', tone: 'rgba(160,180,215,.5)', y: axisY + 34 },
      ];
      for (const mk of markers) {
        if (mk.x < 12 || mk.x > w - 12) continue;
        ctx.save();
        ctx.fillStyle = mk.tone;
        ctx.beginPath();
        ctx.arc(mk.x, axisY, 2.2, 0, TAU);
        ctx.fill();
        ctx.restore();
        drawPill(ctx, mk.label, mk.x, mk.y, {
          size: 8.5, color: mk.tone, border: 'rgba(255,255,255,.08)',
        });
      }

      /* 光具座刻度 */
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 15, 0.55)';
      ctx.fillRect(0, h - 38, w, 38);
      ctx.strokeStyle = 'rgba(160, 190, 240, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h - 24);
      ctx.lineTo(w, h - 24);
      ctx.stroke();
      ctx.font = `8.5px ${'-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let cm = 0; cm <= BENCH_CM; cm += 5) {
        const x = (cm / BENCH_CM) * w;
        const major = cm % 20 === 0;
        ctx.strokeStyle = major ? 'rgba(170, 200, 240, 0.5)' : 'rgba(150, 180, 220, 0.25)';
        ctx.beginPath();
        ctx.moveTo(x, h - 24);
        ctx.lineTo(x, h - 24 + (major ? 7 : 3.5));
        ctx.stroke();
        if (major) {
          ctx.fillStyle = 'rgba(170, 195, 230, 0.6)';
          const lx = cm === 0 ? 12 : cm === BENCH_CM ? w - 28 : x;
          ctx.fillText(cm === BENCH_CM ? `${cm} cm` : String(cm), lx, h - 14);
        }
      }
      // 物、像位置标记
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(ox, h - 24, 2.6, 0, TAU);
      ctx.fill();
      if (I && imgX > 0 && imgX < w) {
        ctx.fillStyle = '#b18cff';
        ctx.beginPath();
        ctx.arc(imgX, h - 24, 2.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    function norm2(a, b, away) {
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      if (away) { dx = -dx; dy = -dy; }
      const l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    }

    stage.setDraw(draw);

    const handles = () => {
      const L = layout(stage.w, stage.h);
      return [
        { id: 'obj', x: L.ox, y: L.axisY - state.h * L.px * 0.5, r: 40 },
        { id: 'lens', x: L.lensX, y: L.axisY - L.halfH - 34, r: 30 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (phase === 'start') stopAnim();
      const L = layout(stage.w, stage.h);
      if (id === 'obj') {
        const objU = clamp(x / L.px, 1, state.lensU - LENS_MIN_GAP);
        state.u = state.lensU - objU;
      } else if (id === 'lens') {
        state.lensU = clamp(x / L.px, state.u + LENS_MIN_GAP, 98);
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => { stopAnim(); stage.setDraw(null); });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        stopAnim();
        Object.assign(state, DEFAULTS);
        sync();
      },
    };
  },
};
