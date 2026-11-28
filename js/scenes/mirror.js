/* 实验 02 — 平面镜成像 */
import { clamp, reflectPoint, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawArrowGlyph, drawEye, drawHandle,
  bindDrag, hintCard, controlCard, readout, formula, note, segmented,
} from '../lib.js';

const DEFAULTS = {
  objX: 0.27,
  eye: { x: 0.39, y: 0.3 },
  showRays: true,
};

export default {
  title: '平面镜成像',
  subtitle: '像与物关于镜面对称',
  short: '等大、等距、虚像',
  hint: '拖动蜡烛或观察者，观察镜后的对称虚像',
  principle: `<p>平面镜成像由光的反射形成。像与物关于镜面对称：<b>像距等于物距</b>，<b>像与物等大</b>；镜后并没有真实光线会聚，所以是<b>虚像</b>。</p>
    <div class="formulas"><span class="f">u = v</span><span class="f">h′ = h</span><span class="f">虚像</span></div>`,
  notes: [
    '拖动蜡烛：虚像始终出现在镜后对称的位置，距离与物距相等。',
    '拖动观察者：进入眼睛的两条反射光线，反向延长后交于虚像。',
    '虚像不是实际光线会聚而成，光屏上接收不到它。',
  ],
  questions: [
    '当你靠近镜子时，像会变大吗？为什么？',
    '为什么在镜子里看到的是“左右颠倒”的自己？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      ...DEFAULTS,
      eye: { ...DEFAULTS.eye },
      hover: null,
    };

    controls.appendChild(hintCard('拖动蜡烛或观察者（眼睛图标），观察物、像、反射光线之间的关系。'));

    const dataCard = controlCard('对称关系', '实时');
    const ro = readout([
      { id: 'dist', label: '物距 : 像距', tone: 'amber' },
      { id: 'size', label: '物高 : 像高', tone: 'violet' },
    ]);
    ro.set('dist', '1.00 : 1.00');
    ro.set('size', '1.00 : 1.00');
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('u = v　　h′ = h'));
    const chipRow = document.createElement('div');
    chipRow.className = 'chips';
    chipRow.innerHTML = '<span class="chip on">正立</span><span class="chip on">等大</span><span class="chip on">虚像</span>';
    dataCard.body.appendChild(chipRow);
    dataCard.body.appendChild(note('物、像到镜面的距离始终相等；像的大小不随距离改变。'));
    controls.appendChild(dataCard.el);

    const optCard = controlCard('显示选项');
    const rayToggle = segmented({
      label: '反射光路',
      options: [{ value: 'on', label: '显示光路' }, { value: 'off', label: '只看对称' }],
      value: 'on',
      onChange: (v) => { state.showRays = v === 'on'; },
    });
    optCard.body.appendChild(rayToggle.el);
    controls.appendChild(optCard.el);

    function layout(w, h) {
      const mirrorX = w * 0.52;
      const tableY = h * 0.8;
      const objX = state.objX * w;
      const objH = clamp(h * 0.34, 90, 210);
      const imgX = 2 * mirrorX - objX;
      const eye = { x: state.eye.x * w, y: state.eye.y * h };
      return { mirrorX, tableY, objX, objH, imgX, eye, top: h * 0.08 };
    }

    function reflectP(A, eye, mirrorX) {
      const A2 = reflectPoint(A, { x: mirrorX, y: 0 }, { x: 1, y: 0 });
      const denom = eye.x - A2.x;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : (mirrorX - A2.x) / denom;
      return {
        P: { x: mirrorX, y: A2.y + (eye.y - A2.y) * t },
        A2,
      };
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = layout(w, h);
      const { mirrorX, tableY, objX, objH, imgX, eye } = L;
      const tipY = tableY - objH;

      /* 桌面 */
      ctx.save();
      const floor = ctx.createLinearGradient(0, tableY, 0, h);
      floor.addColorStop(0, 'rgba(70, 96, 140, 0.22)');
      floor.addColorStop(0.4, 'rgba(30, 44, 70, 0.14)');
      floor.addColorStop(1, 'rgba(5, 8, 15, 0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, tableY, w, h - tableY);
      ctx.strokeStyle = 'rgba(170, 205, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(w, tableY);
      ctx.stroke();
      ctx.restore();

      /* 镜后区域 */
      ctx.save();
      const back = ctx.createLinearGradient(mirrorX, 0, w, 0);
      back.addColorStop(0, 'rgba(90, 150, 210, 0.075)');
      back.addColorStop(1, 'rgba(90, 150, 210, 0)');
      ctx.fillStyle = back;
      ctx.fillRect(mirrorX, 0, w - mirrorX, h);
      ctx.restore();

      /* 虚像 */
      drawArrowGlyph(ctx, imgX, tableY, objH, { color: '#b18cff', dashed: true, alpha: 0.62, glow: 14, width: 3 });
      ctx.save();
      ctx.strokeStyle = 'rgba(177, 140, 255, 0.35)';
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(imgX, tipY);
      ctx.lineTo(imgX, tableY);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '虚像', clamp(imgX + (imgX > w - 70 ? -30 : 30), 44, w - 44), tableY - objH * 0.52, {
        size: 10, color: 'rgba(200,175,255,.9)', border: 'rgba(177,140,255,.24)',
      });

      /* 两条反射光路 */
      if (state.showRays) {
        const pts = [
          { A: { x: objX, y: tipY }, color: '#ffd166', alpha: 1, dashColor: 'rgba(255,209,102,.3)' },
          { A: { x: objX, y: tableY - 5 }, color: '#ffb84d', alpha: 0.62, dashColor: 'rgba(255,184,77,.22)' },
        ];
        for (const item of pts) {
          const { A, color, alpha } = item;
          const { P, A2 } = reflectP(A, eye, mirrorX);
          // 反向延长线（虚像方向）
          ctx.save();
          ctx.globalAlpha = 0.32 * alpha;
          ctx.strokeStyle = '#b18cff';
          ctx.setLineDash([4, 6]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(P.x, P.y);
          ctx.lineTo(A2.x, A2.y);
          ctx.stroke();
          ctx.restore();
          // 入射光线
          drawRay(ctx, [A, P], { color, width: 1.8, glow: 14, alpha, arrowAt: 0.55 });
          // 反射光线
          drawRay(ctx, [P, eye], { color: '#5eead4', width: 1.8, glow: 14, alpha: alpha * 0.95, arrowAt: 0.5 });
          ctx.save();
          ctx.fillStyle = '#eafffb';
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(P.x, P.y, 2.6, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      /* 镜面玻璃 */
      ctx.save();
      const glass = ctx.createLinearGradient(mirrorX - 6, 0, mirrorX + 6, 0);
      glass.addColorStop(0, 'rgba(150, 205, 245, 0.24)');
      glass.addColorStop(0.35, 'rgba(210, 240, 255, 0.42)');
      glass.addColorStop(0.55, 'rgba(90, 140, 190, 0.20)');
      glass.addColorStop(1, 'rgba(40, 70, 100, 0.30)');
      ctx.fillStyle = glass;
      ctx.fillRect(mirrorX - 6, L.top, 12, tableY - L.top);
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mirrorX - 6, L.top, 12, tableY - L.top);
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mirrorX - 4.5, L.top + 12);
      ctx.lineTo(mirrorX - 4.5, tableY - 12);
      ctx.stroke();
      // 底座
      ctx.fillStyle = 'rgba(150, 185, 230, 0.35)';
      ctx.beginPath();
      ctx.ellipse(mirrorX, tableY + 2, 34, 6, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      drawPill(ctx, '平面镜', mirrorX + 54, L.top + 14, { size: 10, color: 'rgba(180,215,250,.8)' });

      /* 蜡烛 / 物 */
      drawArrowGlyph(ctx, objX, tableY, objH, { color: '#ffd166', glow: 16, width: 3.4 });
      drawPill(ctx, '物', clamp(objX - 24, 26, w - 26), tableY - objH * 0.52, {
        size: 10, color: 'rgba(255,224,150,.92)', border: 'rgba(255,209,102,.24)',
      });
      if (state.hover === 'obj') {
        drawHandle(ctx, objX, tableY - objH * 0.5, { color: '#ffd166', hover: true, t: time, size: 4 });
      }

      /* 观察者 */
      drawEye(ctx, eye.x, eye.y, { hover: state.hover === 'eye' });
      drawPill(ctx, '观察者', eye.x, eye.y + 36, { size: 10, color: 'rgba(170,255,240,.85)', border: 'rgba(94,234,212,.2)' });

      /* 距离标注 */
      const dimY = tableY + 34;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, .22)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(objX, tableY + 8);
      ctx.lineTo(objX, dimY + 6);
      ctx.moveTo(imgX, tableY + 8);
      ctx.lineTo(imgX, dimY + 6);
      ctx.stroke();
      ctx.restore();
      const dims = [
        { x1: objX, x2: mirrorX, label: '物距 u', color: '#ffd166' },
        { x1: mirrorX, x2: imgX, label: '像距 v = u', color: '#b18cff' },
      ];
      for (const d of dims) {
        ctx.save();
        ctx.strokeStyle = d.color;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(d.x1, dimY);
        ctx.lineTo(d.x2, dimY);
        ctx.stroke();
        ctx.globalAlpha = 0.85;
        for (const x of [d.x1, d.x2]) {
          ctx.beginPath();
          ctx.moveTo(x, dimY - 5);
          ctx.lineTo(x, dimY + 5);
          ctx.stroke();
        }
        ctx.restore();
        drawPill(ctx, d.label, (d.x1 + d.x2) / 2, dimY - 13, {
          size: 9.5, color: d.color, border: 'rgba(255,255,255,.12)',
        });
      }
      drawPill(ctx, '镜面对称', (objX + imgX) / 2, dimY + 22, {
        size: 9.5, color: 'rgba(180,200,235,.7)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const L = layout(stage.w, stage.h);
      return [
        { id: 'obj', x: L.objX, y: L.tableY - L.objH * 0.5, r: 38 },
        { id: 'eye', x: L.eye.x, y: L.eye.y, r: 30 },
      ];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (id === 'obj') {
        state.objX = clamp(x / stage.w, 0.1, 0.52 - 70 / stage.w);
      } else if (id === 'eye') {
        state.eye = {
          x: clamp(x / stage.w, 0.06, 0.47),
          y: clamp(y / stage.h, 0.1, 0.58),
        };
      }
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => stage.setDraw(null));

    return {
      reset() {
        state.objX = DEFAULTS.objX;
        state.eye = { ...DEFAULTS.eye };
        state.showRays = true;
        rayToggle.set('on');
      },
    };
  },
};
