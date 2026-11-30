/* 实验 21 — 浮力（称重法） */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard, readout, note, segmented, formula, fmt, drawBeaker, drawDynamometer, tween, roundRectPath, el, drawForceArrow,
} from '../lib.js';

const G = 9.8;
const RHO_WATER = 1000;
const OBJECTS = {
  cu: { name: '铜块', rho: 8900, V: 200, color: '#b0653f' },
  al: { name: '铝块', rho: 2700, V: 400, color: '#c2c8d2' },
  wood: { name: '木块', rho: 700, V: 500, color: '#a8814f', floats: true },
  unknown: { name: '未知块', rho: 1900, V: 300, color: '#7f8fa0' },
};
const LIQUIDS = {
  water: { name: '水', rho: 1000, color: 'rgba(70,140,205,.3)' },
  alcohol: { name: '酒精', rho: 800, color: 'rgba(180,160,220,.24)' },
  brine: { name: '盐水', rho: 1150, color: 'rgba(150,170,120,.32)' },
};
const DYN_MAX = 20;
const DEFAULTS = { obj: 'cu', liquid: 'water' };

export default {
  title: '浮力（称重法）',
  subtitle: 'F浮 = G − F示，物体浸入越多浮力越大',
  short: '阿基米德原理',
  hint: '把物体按进液体里，越深浮力越大；木块会自己浮起来，试试它最多排开多少水',
  principle: `<p>浸在液体中的物体受到向上的<b>浮力</b>，大小等于物体排开液体所受的重力：<b>F浮 = ρ液·g·V排</b>。用弹簧测力计先称出重力 G，再读出浸入液体中的示数 F示，则 <b>F浮 = G − F示</b>——这就是称重法。</p>
    <div class="formulas"><span class="f">F浮 = G − F示</span><span class="f">F浮 = ρ液 · g · V排</span></div>`,
  notes: [
    '物体刚接触液面就开始受浮力；浸入越深，V排 越大，浮力越大。',
    '完全浸没后再往下移动，浮力不再变化——V排 不再增加。',
    '木块密度小于液体密度，浮力最大可超过其重力，所以会浮在液面。',
  ],
  questions: [
    '轮船从长江驶入大海，吃水深度怎么变？',
    '鸡蛋在清水中下沉，加 blurry 盐后为什么能浮起来？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      obj: DEFAULTS.obj,
      liquid: DEFAULTS.liquid,
      y: 0.24,          // 物体顶部位置（比例）
      hover: null,
      bobT: 0,
    };
    let ro;
    let objSeg;
    let liqSeg;
    let statusNote;
    let cancelBob = null;

    const O = () => OBJECTS[state.obj];
    const Lq = () => LIQUIDS[state.liquid];
    const mass = () => (O().rho * O().V) / 1e6; // kg
    const Grav = () => mass() * G;

    controls.appendChild(hintCard('抓住物体上下拖动：入水后测力计示数变小；全浸没后示数不再变化。切换物体和液体做对比。'));

    const setupCard = controlCard('实验对象');
    objSeg = segmented({
      label: '物体',
      options: [
        { value: 'cu', label: '铜块' }, { value: 'al', label: '铝块' },
        { value: 'wood', label: '木块' }, { value: 'unknown', label: '未知' },
      ],
      value: state.obj,
      onChange: (v) => {
        state.obj = v;
        cancelBob?.();
        state.y = 0.24;
        sync();
      },
    });
    liqSeg = segmented({
      label: '液体',
      options: [
        { value: 'water', label: '水' }, { value: 'alcohol', label: '酒精' }, { value: 'brine', label: '盐水' },
      ],
      value: state.liquid,
      onChange: (v) => { state.liquid = v; sync(); },
    });
    setupCard.body.append(objSeg.el, liqSeg.el);
    controls.appendChild(setupCard.el);

    const dataCard = controlCard('测量数据', '实时');
    ro = readout([
      { id: 'G', label: '重力 G（空气中）', unit: 'N', tone: 'amber' },
      { id: 'Fr', label: '测力计示数 F示', unit: 'N', tone: 'teal' },
      { id: 'Ff', label: '浮力 F浮 = G − F示', unit: 'N', tone: 'violet' },
      { id: 'Vd', label: '排开体积 V排', unit: 'cm³', tone: 'warn' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('F浮 = ρ液 · g · V排'));
    statusNote = el('p', 'note', '');
    dataCard.body.appendChild(statusNote);
    controls.appendChild(dataCard.el);

    function calc() {
      const liqTop = stage.h * 0.4;
      const objTop = state.y * stage.h;
      const size = Math.min(stage.w * 0.09, stage.h * 0.13);
      const objBot = objTop + size;
      const subFrac = clamp((objBot - liqTop) / size, 0, 1);
      const Vd = O().V * subFrac;
      let Ff = Lq().rho * G * (Vd / 1e6);
      const floats = O().floats;
      // 木块：浮力超过重力时停在液面
      let yEff = state.y;
      if (floats) {
        const eqSub = (mass() / Lq().rho) * 1e6 / O().V; // 平衡浸入比例
        const eqTop = liqTop / stage.h - eqSub;
        if (state.y > eqTop || Ff > Grav()) {
          Ff = Math.min(Ff, Grav());
          yEff = eqTop;
        }
      }
      return { subFrac: clamp((yEff * stage.h + size - liqTop) / size, 0, 1), Ff: Math.min(Ff, Grav()), yEff, size, liqTop };
    }

    function sync() {
      const c = calc();
      const subFrac = c.subFrac;
      const Vd = O().V * subFrac;
      const Ff = Lq().rho * G * (Vd / 1e6);
      const Fr = Grav() - Ff;
      ro.set('G', fmt(Grav(), 2));
      ro.set('Fr', fmt(Fr, 2));
      ro.set('Ff', fmt(Ff, 2));
      ro.set('Vd', fmt(Vd, 0));
      const m = O();
      if (m.floats) {
        statusNote.innerHTML = subFrac > 0.02
          ? `木块漂浮：F浮 = G = ${fmt(Grav(), 2)} N，V排 = m/ρ液 = ${fmt(Vd, 0)} cm³（只有一部分浸入）。`
          : '木块会浮在液面上——因为 ρ木 < ρ液。';
      } else if (subFrac >= 0.999) {
        statusNote.innerHTML = `完全浸没：V排 = V物 = ${fmt(O().V, 0)} cm³，浮力最大且不再随深度变化。可算出 ρ物 = G/(g·V物) = ${fmt(O().rho, 0)} kg/m³${m.name === '未知块' ? '（揭晓！）' : ''}。`;
      } else if (subFrac > 0.01) {
        statusNote.innerHTML = `部分浸入：V排 随深度增大，浮力 = ρ液·g·V排 持续变大。`;
      } else {
        statusNote.innerHTML = '物体在空气中，测力计读数即重力 G。';
      }
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const c = calc();
      const liq = Lq();
      const tableY = h * 0.86;
      const bx = w * 0.5;
      const bw = Math.min(w * 0.2, 240);
      const bh = h * 0.4;
      const bottomY = tableY - 6;

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, bottomY, 0, h);
      floor.addColorStop(0, 'rgba(56,44,30,.3)');
      floor.addColorStop(1, 'rgba(4,3,2,0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, bottomY, w, h - bottomY);
      ctx.restore();

      /* 烧杯 */
      drawBeaker(ctx, bx, bottomY, bw, bh, 0.8, { water: liq.color });

      /* 测力计 */
      const dx = bx;
      const dynTop = h * 0.04;
      const Fshown = Grav() - c.Ff;
      const hookY = drawDynamometer(ctx, dx, dynTop, Math.min(h * 0.14, 78), Fshown, DYN_MAX, { width: 36 });
      drawPill(ctx, `${fmt(Fshown, 2)} N`, dx, dynTop + Math.min(h * 0.14, 78) / 2 - 6, {
        size: 10, color: 'rgba(226,197,142,.95)', border: 'rgba(200,167,106,.25)',
      });

      /* 细线 + 物体 */
      const objY = c.yEff * h;
      const size = c.size;
      const subFrac = c.subFrac;
      ctx.save();
      ctx.strokeStyle = 'rgba(207,195,174,.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx, hookY);
      ctx.lineTo(dx, objY);
      ctx.stroke();
      ctx.restore();
      // 物体（浸入部分颜色变深示意）
      const ox = dx - size / 2;
      ctx.save();
      ctx.fillStyle = O().color;
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      roundRectPath(ctx, ox, objY, size, size, 3);
      ctx.fill();
      ctx.stroke();
      if (subFrac > 0.01) {
        ctx.fillStyle = 'rgba(30,60,90,.28)';
        const sh = size * subFrac;
        ctx.beginPath();
        ctx.rect(ox + 1, objY + size - sh, size - 2, sh);
        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(30,60,90,.25)';
        ctx.fillRect(ox + 1, objY + size - sh, size - 2, sh);
        ctx.restore();
        ctx.fill();
      }
      ctx.restore();
      drawHandle(ctx, dx, objY + size / 2, {
        color: state.hover === 'obj' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'obj', t: time, size: 4,
      });
      drawPill(ctx, O().name, clamp(dx + size + 26, 40, w - 60), objY + size / 2, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* 浮力箭头 */
      if (subFrac > 0.01) {
        drawForceArrow(ctx, bx - size * 0.75, objY + size / 2, 0, -clamp(c.Ff / Grav(), 0, 1) * 70, '#8fa99d', `F浮 ${fmt(c.Ff, 2)} N`);
        drawForceArrow(ctx, bx + size * 0.75, objY + size / 2, 0, clamp(Grav() / Grav(), 0, 1) * 70, 'rgba(200,167,106,.8)', 'G');
      }

      /* 浮力-深度图像 */
      const gx = w * 0.7;
      const gy = h * 0.12;
      const gw = w * 0.24;
      const gh = h * 0.42;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.9)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(200,167,106,.35)';
      ctx.strokeRect(gx, gy, gw, gh);
      const FfMax = Lq().rho * G * (O().V / 1e6);
      // 曲线：入水线性上升到全浸没后水平
      const riseX = gx + gw * 0.55;
      const plateauY = gy + gh - clamp(FfMax / Math.max(FfMax, Grav() + 1) * 0.92, 0.08, 0.95) * gh;
      ctx.strokeStyle = '#8fa99d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx + 6, gy + gh - 4);
      ctx.lineTo(riseX, plateauY);
      ctx.lineTo(gx + gw - 6, plateauY);
      ctx.stroke();
      // 当前点
      const cx0 = gx + 6 + subFrac * (riseX - gx - 6);
      ctx.fillStyle = '#e2c58e';
      ctx.beginPath();
      ctx.arc(cx0, plateauY + (gy + gh - 4 - plateauY) * (1 - subFrac), 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(207,195,174,.55)';
      ctx.font = `6.5px ${'SFMono-Regular, ui-monospace, Menlo, monospace'}`;
      ctx.fillText('F浮–深度', gx + 5, gy + 11);
      ctx.restore();
      drawPill(ctx, '浮力随浸入深度的变化', gx + gw / 2, gy - 14, {
        size: 8.5, color: 'rgba(207,195,174,.6)',
      });
      drawPill(ctx, subFrac >= 0.999 ? '已全浸没：浮力不变' : subFrac > 0.01 ? '浸入中：浮力增大' : '空气中：F浮 = 0',
        gx + gw / 2, gy + gh + 16, {
          size: 8.5, color: 'rgba(143,169,157,.85)',
        });
    }

    stage.setDraw(draw);

    const handles = () => {
      const c = calc();
      return [{ id: 'obj', x: stage.w * 0.5, y: c.yEff * stage.h + c.size / 2, r: 40 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'obj') return;
      cancelBob?.();
      const size = Math.min(stage.w * 0.09, stage.h * 0.13);
      state.y = clamp((y - size / 2) / stage.h, 0.06, 0.82);
      // 木块松手漂浮回平衡
      const floats = O().floats;
      if (floats && phase === 'move') {
        const liqTop = stage.h * 0.4;
        const eqSub = (mass() / Lq().rho) * 1e6 / O().V;
        const eqTop = liqTop / stage.h - eqSub;
        if (state.y > eqTop) {
          cancelBob = tween({
            from: state.y, to: eqTop, duration: 480,
            onUpdate: (v) => { state.y = v; },
            onComplete: () => { state.y = eqTop; cancelBob = null; },
          });
        }
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      cancelBob?.();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        cancelBob?.();
        state.obj = DEFAULTS.obj;
        state.liquid = DEFAULTS.liquid;
        state.y = 0.24;
        objSeg.set(state.obj);
        liqSeg.set(state.liquid);
        sync();
      },
    };
  },
};
