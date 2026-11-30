/* 实验 03 — 光的折射与全反射 */
import {
  clamp, DEG, norm, sub, dot, refractInto, criticalAngle, rayToBounds, TAU,
} from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawAngleArc, drawBulb, drawHandle,
  bindDrag, hintCard, controlCard, readout, formula, note, segmented, slider, fmt, withAlpha, el, tween,
} from '../lib.js';

const MEDIA = {
  water: {
    name: '水', n: 1.333,
    top: 'rgba(56, 140, 220, 0.24)', deep: 'rgba(8, 32, 66, 0.72)',
    edge: '#7cc4ff', label: 'rgba(150, 210, 255, 0.9)',
  },
  glass: {
    name: '玻璃', n: 1.50,
    top: 'rgba(150, 195, 225, 0.15)', deep: 'rgba(22, 40, 60, 0.62)',
    edge: '#bcd9ff', label: 'rgba(200, 225, 255, 0.85)',
  },
  diamond: {
    name: '钻石', n: 2.417,
    top: 'rgba(150, 235, 255, 0.12)', deep: 'rgba(12, 40, 56, 0.66)',
    edge: '#a8f2ff', label: 'rgba(190, 248, 255, 0.9)',
  },
};

const DEFAULTS = { mode: 'in', medium: 'water', theta: 45, side: -1, oX: 0.5 };
const MAX_THETA = 82;
const R0_FACTOR = 0.32;

export default {
  title: '光的折射',
  subtitle: '斯涅尔定律与奇妙的全反射',
  short: '折射定律 · 全反射',
  hint: '拖动光源改变入射角，试试“介质 → 空气”寻找全反射',
  principle: `<p>光从一种介质斜射入另一种介质时，传播方向发生偏折，遵循 <b>n₁sinθ₁ = n₂sinθ₂</b>。从光密介质射向光疏介质，当入射角大于<b>临界角</b>时，折射光线消失，发生<b>全反射</b>。</p>
    <div class="formulas"><span class="f">n₁sinθ₁ = n₂sinθ₂</span><span class="f">sinθc = n₂/n₁</span></div>`,
  notes: [
    '空气 → 水：折射角小于入射角，光线向法线偏折。',
    '水 → 空气：增大入射角，折射光线越来越贴近界面；超过临界角后发生全反射。',
    '全反射时光线全部返回原介质，光纤通信就利用了这一现象。',
  ],
  questions: [
    '为什么水中的筷子看起来“折断”了？',
    '从水射向空气时，入射角增大，折射角如何变化？什么时候折射光消失？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS };
    let segDir;
    let segMed;
    let thetaSlider;
    let tirChip;
    let medNote;
    let cancelDemo = null;

    const stopDemo = () => {
      cancelDemo?.();
      cancelDemo = null;
    };

    controls.appendChild(hintCard('拖动光源（或在下方滑块中调节入射角），观察折射角如何随入射角变化；切换到“介质 → 空气”可寻找全反射。'));

    const demoCard = controlCard('一键演示');
    const demoBtn = el('button', 'btn-action', '全反射演示 <span class="k">临界角</span>');
    demoBtn.type = 'button';
    demoBtn.addEventListener('click', () => demoCritical());
    const demo45 = el('button', 'preset', '45° 入射');
    demo45.type = 'button';
    demo45.addEventListener('click', () => demoAngle('in', 45));
    const demoRow = el('div', 'preset-row');
    demoRow.appendChild(demo45);
    demoCard.body.append(demoBtn, demoRow);
    demoCard.body.appendChild(note('自动切换到水 → 空气，把入射角推过临界角，观察折射光线消失。'));
    controls.appendChild(demoCard.el);

    function animateTheta(target, duration = 950) {
      stopDemo();
      const from = state.theta;
      cancelDemo = tween({
        from, to: target, duration,
        onUpdate: (v) => { state.theta = v; sync(); },
        onComplete: () => { state.theta = target; cancelDemo = null; sync(); },
      });
    }

    function demoCritical() {
      state.mode = 'out';
      state.medium = 'water';
      state.side = -1;
      segDir.set('out');
      segMed.set('water');
      sync();
      const tc = criticalAngle(MEDIA.water.n, 1) * DEG;
      animateTheta(Math.min(MAX_THETA, tc + 3), 1250);
    }

    function demoAngle(mode, angle) {
      state.mode = mode;
      state.medium = 'water';
      state.side = -1;
      segDir.set(mode);
      segMed.set('water');
      sync();
      animateTheta(angle, 900);
    }

    const setup = controlCard('光路设置');
    segDir = segmented({
      label: '光的传播方向',
      options: [
        { value: 'in', label: '空气 → 介质' },
        { value: 'out', label: '介质 → 空气' },
      ],
      value: state.mode,
      onChange: (v) => { state.mode = v; sync(); },
    });
    segMed = segmented({
      label: '下方介质',
      options: [
        { value: 'water', label: '水' },
        { value: 'glass', label: '玻璃' },
        { value: 'diamond', label: '钻石' },
      ],
      value: state.medium,
      onChange: (v) => { state.medium = v; sync(); },
    });
    setup.body.append(segDir.el, segMed.el);
    controls.appendChild(setup.el);

    const angleCard = controlCard('入射角');
    thetaSlider = slider({
      label: '入射角 θ₁',
      min: 0, max: MAX_THETA, step: 0.5, value: state.theta, unit: '°', digits: 1,
      onInput: (v) => { stopDemo(); state.theta = v; sync(); },
    });
    angleCard.body.appendChild(thetaSlider.el);
    angleCard.body.appendChild(note('也可以直接拖动画面里的光源，让它沿圆弧移动。'));
    controls.appendChild(angleCard.el);

    const dataCard = controlCard('实时数据', '实时');
    const ro = readout([
      { id: 'th1', label: '入射角 θ₁', unit: '°', tone: 'amber' },
      { id: 'th2', label: '折射角 θ₂', unit: '°', tone: 'teal' },
      { id: 'crit', label: '临界角 θc', unit: '°', tone: 'violet' },
      { id: 'ns', label: 'n₁ / n₂' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('n₁ sin θ₁ = n₂ sin θ₂'));
    tirChip = document.createElement('div');
    tirChip.className = 'chip warn';
    tirChip.textContent = '发生全反射 · 没有折射光线';
    tirChip.style.display = 'none';
    tirChip.style.alignSelf = 'flex-start';
    dataCard.body.appendChild(tirChip);
    medNote = document.createElement('p');
    medNote.className = 'note';
    dataCard.body.appendChild(medNote);
    controls.appendChild(dataCard.el);

    /* ---------- 几何 ---------- */
    function geom(w, h) {
      const yI = h * 0.55;
      const O = { x: state.oX * w, y: yI };
      const R0 = Math.min(w * R0_FACTOR, h * R0_FACTOR);
      const m = MEDIA[state.medium];
      const n1 = state.mode === 'in' ? 1 : m.n;
      const n2 = state.mode === 'in' ? m.n : 1;
      const n2dir = state.mode === 'in' ? { x: 0, y: 1 } : { x: 0, y: -1 };
      const thetaRad = state.theta * Math.PI / 180;
      const S = {
        x: O.x + state.side * Math.sin(thetaRad) * R0,
        y: O.y - (state.mode === 'in' ? 1 : -1) * Math.cos(thetaRad) * R0,
      };
      const d = norm(sub(O, S));
      const res = refractInto(d, n2dir, n1, n2);
      const th1 = Math.acos(clamp(Math.abs(dot(d, n2dir)), 0, 1)) * DEG;
      const th2 = res.tir ? null : Math.acos(clamp(dot(res.dir, n2dir), 0, 1)) * DEG;
      const thetaC = criticalAngle(n1, n2);
      const aN1 = Math.atan2(-n2dir.y, -n2dir.x);
      const aIn = Math.atan2(S.y - O.y, S.x - O.x);
      const aN2 = Math.atan2(n2dir.y, n2dir.x);
      const aOut = Math.atan2(res.dir.y, res.dir.x);
      return { yI, O, R0, S, d, res, th1, th2, thetaC, n1, n2, n2dir, aN1, aIn, aN2, aOut, medium: m };
    }

    function sync() {
      const g = geom(stage.w, stage.h);
      ro.set('th1', fmt(state.theta, 1));
      ro.set('th2', g.res.tir ? '—' : fmt(g.th2, 1));
      ro.set('crit', g.thetaC == null ? '—' : fmt(g.thetaC * DEG, 1));
      ro.set('ns', `${fmt(g.n1, 2)} / ${fmt(g.n2, 2)}`);
      tirChip.style.display = g.res.tir ? '' : 'none';
      const speed = 2.99792458e8 / g.medium.n;
      medNote.innerHTML = `${g.medium.name}的折射率 n = <b>${fmt(g.medium.n, 3)}</b>；光在其中的速度 v = c/n ≈ <b>${(speed / 1e8).toFixed(2)}×10⁸ m/s</b>。`;
      thetaSlider.set(state.theta);
    }

    /* ---------- 绘制 ---------- */
    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const g = geom(w, h);
      const { yI, O, R0, S, n2dir, medium } = g;
      const arcR = Math.min(74, R0 * 0.62);

      /* 下方介质 */
      ctx.save();
      const water = ctx.createLinearGradient(0, yI, 0, h);
      water.addColorStop(0, medium.top);
      water.addColorStop(0.5, medium.deep);
      water.addColorStop(1, 'rgba(3, 8, 16, 0.92)');
      ctx.fillStyle = water;
      ctx.fillRect(0, yI, w, h - yI);
      // 水面微光
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = withAlpha(medium.edge, 0.25);
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = yI + 16 + k * 22 + Math.sin(x * 0.014 + time * 0.7 + k * 1.7) * 3;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      /* 界面 */
      ctx.save();
      ctx.strokeStyle = withAlpha(medium.edge, 0.75);
      ctx.lineWidth = 1.6;
      ctx.shadowColor = medium.edge;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, yI);
      ctx.lineTo(w, yI);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      const sheen = ctx.createLinearGradient(0, yI, 0, yI + 40);
      sheen.addColorStop(0, withAlpha(medium.edge, 0.10));
      sheen.addColorStop(1, withAlpha(medium.edge, 0));
      ctx.fillStyle = sheen;
      ctx.fillRect(0, yI, w, 40);
      ctx.restore();

      drawPill(ctx, `空气　n = 1.000`, 78, yI - 24, { size: 10, color: 'rgba(200,215,240,.7)' });
      drawPill(ctx, `${medium.name}　n = ${fmt(medium.n, 3)}`, w - 90, yI + 26, {
        size: 10, color: medium.label, border: withAlpha(medium.edge, 0.22),
      });

      /* 法线 */
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 215, 255, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(O.x, h * 0.1);
      ctx.lineTo(O.x, h * 0.93);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '法线', O.x, h * 0.1 - 12, { size: 10, color: 'rgba(200,220,250,.65)' });

      /* 光源可拖动圆弧 */
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.arc(O.x, O.y, R0, g.aN1 - MAX_THETA * Math.PI / 180, g.aN1 + MAX_THETA * Math.PI / 180);
      ctx.stroke();
      ctx.restore();

      /* 临界角参考线 */
      if (g.thetaC != null) {
        const aC = g.aN1 - state.side * g.thetaC;
        const cx = O.x + Math.cos(aC) * R0 * 1.06;
        const cy = O.y + Math.sin(aC) * R0 * 1.06;
        ctx.save();
        ctx.strokeStyle = 'rgba(177, 140, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(O.x, O.y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, `临界角 ${fmt(g.thetaC * DEG, 1)}°`, cx, cy + 16, {
          size: 9.5, color: 'rgba(198,170,255,.8)', border: 'rgba(177,140,255,.24)',
        });
      }

      /* 光线 */
      drawRay(ctx, [S, O], { color: '#ffd166', width: 2, glow: 18, arrowAt: 0.6 });
      if (!g.res.tir) {
        const end = rayToBounds(O, g.res.dir, w, h, 30);
        drawRay(ctx, [O, end], { color: '#5eead4', width: 2, glow: 20, arrowAt: 0.45 });
        const labelAt = { x: O.x + (end.x - O.x) * 0.72, y: O.y + (end.y - O.y) * 0.72 };
        drawPill(ctx, '折射光线', labelAt.x + 8, labelAt.y + 20, {
          size: 9.5, color: 'rgba(140,255,235,.9)', border: 'rgba(94,234,212,.24)',
        });
      } else {
        const end = rayToBounds(O, g.res.dir, w, h, 30);
        drawRay(ctx, [O, end], { color: '#ff9d6b', width: 2.2, glow: 22, arrowAt: 0.42 });
        const labelAt = { x: O.x + (end.x - O.x) * 0.7, y: O.y + (end.y - O.y) * 0.7 };
        drawPill(ctx, '反射光线', labelAt.x, labelAt.y + 20, {
          size: 9.5, color: 'rgba(255,185,145,.95)', border: 'rgba(255,157,107,.26)',
        });
        // 全反射脉冲环
        const pulse = 1 + Math.sin(time * 3) * 0.12;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 140, 110, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.shadowColor = '#ff9d6b';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(O.x, O.y, 24 * pulse, 0, TAU);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, '全反射', w - 64, 34, {
          size: 10.5, color: '#ffb39a', border: 'rgba(255,140,110,.4)', bg: 'rgba(40,10,8,.8)',
        });
      }

      const midIn = { x: S.x + (O.x - S.x) * 0.32, y: S.y + (O.y - S.y) * 0.32 };
      drawPill(ctx, '入射光线', midIn.x, midIn.y - 18, {
        size: 9.5, color: 'rgba(255,220,130,.9)', border: 'rgba(255,209,102,.24)',
      });

      /* 角度弧 */
      if (g.th1 > 2) {
        drawAngleArc(ctx, O.x, O.y, arcR, g.aN1, g.aIn, {
          color: '#ffd166', label: `θ₁ = ${fmt(g.th1, 1)}°`, labelOffset: 22, size: 10.5,
        });
        if (!g.res.tir) {
          drawAngleArc(ctx, O.x, O.y, arcR, g.aN2, g.aOut, {
            color: '#5eead4', label: `θ₂ = ${fmt(g.th2, 1)}°`, labelOffset: 22, size: 10.5,
          });
        } else {
          drawAngleArc(ctx, O.x, O.y, arcR + 26, g.aN1, g.aOut, {
            color: '#ff9d6b', label: `反射角 = ${fmt(g.th1, 1)}°`, labelOffset: 24, size: 10,
          });
        }
      }

      /* 界面交点 */
      ctx.save();
      ctx.fillStyle = '#fff6dd';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(O.x, O.y, 3.2, 0, TAU);
      ctx.fill();
      ctx.restore();

      /* 光源 */
      drawBulb(ctx, S.x, S.y, { t: time, hover: state.hover === 'src' });
      drawPill(ctx, '光源', clamp(S.x, 44, w - 44), S.y - 32, {
        size: 10, color: 'rgba(255,225,160,.95)', border: 'rgba(255,209,102,.2)',
      });
      if (state.hover === 'src') {
        drawHandle(ctx, S.x, S.y, { color: '#ffd166', hover: true, t: time, size: 3 });
      }
    }

    stage.setDraw(draw);

    const handles = () => {
      const g = geom(stage.w, stage.h);
      return [
        { id: 'src', x: g.S.x, y: g.S.y, r: 34 },
        { id: 'point', x: g.O.x, y: g.O.y, r: 26 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (id === 'point') {
        state.oX = clamp(x / stage.w, 0.2, 0.8);
        sync();
        return;
      }
      if (id !== 'src') return;
      if (phase === 'start') stopDemo();
      const g = geom(stage.w, stage.h);
      const dx = x - g.O.x;
      const dy = y - g.O.y;
      const side = dx < -2 ? -1 : dx > 2 ? 1 : state.side;
      const deg = Math.atan2(Math.abs(dx), Math.max(Math.abs(dy), 14)) * DEG;
      state.side = side;
      state.theta = clamp(deg, 0, MAX_THETA);
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    stage.onResizeCb = sync;
    sync();

    return {
      reset() {
        stopDemo();
        Object.assign(state, DEFAULTS);
        segDir.set('in');
        segMed.set('water');
        thetaSlider.set(state.theta);
        sync();
      },
    };
  },
};
