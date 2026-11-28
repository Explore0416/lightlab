/* 实验 11 — 眼睛与眼镜 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawRay, drawHandle, dimensionLine, bindDrag,
  hintCard, controlCard, readout, note, slider, segmented, formula, fmt, el, tween,
  MONO,
} from '../lib.js';

const F_FAR = 2.4;      // 放松时眼内焦距 cm
const F_NEAR = 2.18;    // 最大调节时眼内焦距 cm
const VERTEX = 1.5;     // 镜眼距 cm
const PUPIL = 0.3;      // 瞳孔直径 cm
const EYE_SCALE = 50;   // 眼内像素 / cm
const E_H = 5;          // 视力表 E 的真实高度 cm
const D_MIN = 25;
const D_MAX = 500;
const CONDITIONS = {
  normal: { L: 2.4, name: '正常', en: 'EMMETROPIA' },
  myopia: { L: 2.6, name: '近视', en: 'MYOPIA' },
  hyperopia: { L: 2.3, name: '远视', en: 'HYPEROPIA' },
};

const uFromT = (t) => D_MIN * Math.pow(D_MAX / D_MIN, t / 100);
const tFromU = (u) => (100 * Math.log(u / D_MIN)) / Math.log(D_MAX / D_MIN);
const fmtU = (cm) => (cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${Math.round(cm)} cm`);
const signedD = (p) => `${p > 0.01 ? '+' : p < -0.01 ? '−' : ''}${Math.abs(p).toFixed(2)}`;

function drawE(ctx, cx, cy, size, opts = {}) {
  const { inverted = false, blur = 0, color = 'rgba(30,24,17,.92)', alpha = 1 } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  if (inverted) ctx.rotate(Math.PI);
  if (blur > 0.3 && typeof ctx.filter === 'string') ctx.filter = `blur(${Math.min(blur, 20)}px)`;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const t = size * 0.19;
  const w = size * 0.62;
  ctx.fillRect(-w / 2, -size / 2, t, size);
  ctx.fillRect(-w / 2, -size / 2, w, t);
  ctx.fillRect(-w / 2, -t / 2, w * 0.82, t);
  ctx.fillRect(-w / 2, size / 2 - t, w, t);
  ctx.restore();
}

export default {
  title: '眼睛与眼镜',
  subtitle: '视网膜上的倒立像，与视力矫正',
  short: '近视 · 远视 · 配镜',
  hint: '切换视力状况和物距，看视网膜上的像；再试试“自动配镜”',
  principle: `<p>眼睛的晶状体相当于凸透镜，把物体成<b>倒立、缩小的实像</b>在视网膜上。近视眼成像在视网膜前，远视眼成像在视网膜后；合适的凹透镜或凸透镜能把像重新移回视网膜。</p>
    <div class="formulas"><span class="f">1/f眼 = 1/u + 1/v</span><span class="f">近视 → 凹透镜</span><span class="f">远视 → 凸透镜</span></div>`,
  notes: [
    '正常眼通过睫状肌改变晶状体焦距，看清 25 cm 到远处的物体。',
    '近视眼的眼轴偏长，远处物体的像落在视网膜前；凹透镜把光先发散一些。',
    '远视眼的眼轴偏短，近处物体的像落在视网膜后；凸透镜把光先会聚一些。',
  ],
  questions: [
    '为什么近视眼看远处模糊，看近处却清楚？',
    '眼镜的度数是正数还是负数？它对应凹透镜还是凸透镜？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      cond: 'normal',
      u: 500,
      glasses: false,
      P: 0,
      autoAcc: true,
      acc: 0,
      hover: null,
    };
    let cancelAnim = null;
    let focusEl;
    let ro;
    let condSeg;
    let uSlider;
    let glassSeg;
    let pSlider;
    let accSlider;

    const stopAnims = () => {
      cancelAnim?.();
      cancelAnim = null;
    };

    controls.appendChild(hintCard('眼睛会通过睫状肌自动调节晶状体。切换“近视/远视”和物距，观察视网膜上的像如何变模糊；再用“自动配镜”把像移回视网膜。光路为示意，数值按薄透镜公式实时计算。'));

    const resultCard = controlCard('检查结果', '实时');
    const actionRow = el('div', 'action-row');
    const accBtn = el('button', 'btn-action', '自动调节 <span class="k">眼</span>');
    const rxBtn = el('button', 'btn-action', '自动配镜 <span class="k">Rx</span>');
    accBtn.type = 'button';
    rxBtn.type = 'button';
    accBtn.addEventListener('click', () => autoAccommodate());
    rxBtn.addEventListener('click', () => autoPrescribe());
    actionRow.append(accBtn, rxBtn);
    resultCard.body.appendChild(actionRow);
    focusEl = el('div', 'focus-state', '<i></i>READY');
    resultCard.body.appendChild(focusEl);
    ro = readout([
      { id: 'u', label: '物距 u', tone: 'amber' },
      { id: 'v', label: '眼内像距 v', tone: 'teal' },
      { id: 'L', label: '视网膜距离 L', tone: 'violet' },
      { id: 'P', label: '镜片度数 P', tone: 'violet', unit: 'D' },
    ]);
    resultCard.body.appendChild(ro.el);
    resultCard.body.appendChild(formula('1/f眼 = 1/u + 1/v'));
    resultCard.body.appendChild(note('视网膜上的像是倒立的；大脑会把它“翻正”。'));
    controls.appendChild(resultCard.el);

    const sceneCard = controlCard('检查情景');
    const presetRow = el('div', 'preset-row');
    const presets = [
      { label: '正常视力', cond: 'normal', u: 500, glasses: false, correct: false },
      { label: '近视看远', cond: 'myopia', u: 500, glasses: false, correct: false },
      { label: '近视配镜', cond: 'myopia', u: 500, glasses: true, correct: true },
      { label: '远视看书', cond: 'hyperopia', u: 25, glasses: false, correct: false },
      { label: '远视配镜', cond: 'hyperopia', u: 25, glasses: true, correct: true },
    ];
    for (const p of presets) {
      const b = el('button', 'preset', p.label);
      b.type = 'button';
      b.addEventListener('click', () => applyPreset(p));
      presetRow.appendChild(b);
    }
    sceneCard.body.appendChild(presetRow);
    sceneCard.body.appendChild(note('“配镜”情景会自动算出所需镜片度数。'));
    controls.appendChild(sceneCard.el);

    const visionCard = controlCard('视力与物距');
    condSeg = segmented({
      label: '视力状况',
      options: [
        { value: 'normal', label: '正常' },
        { value: 'myopia', label: '近视' },
        { value: 'hyperopia', label: '远视' },
      ],
      value: state.cond,
      onChange: (v) => {
        stopAnims();
        state.cond = v;
        state.autoAcc = true;
        sync();
      },
    });
    visionCard.body.appendChild(condSeg.el);
    uSlider = slider({
      label: '物距 u',
      min: 0, max: 100, step: 0.5, value: tFromU(state.u),
      format: (t) => fmtU(uFromT(t)),
      onInput: (t) => {
        stopAnims();
        state.u = uFromT(t);
        state.autoAcc = true;
        sync();
      },
    });
    visionCard.body.appendChild(uSlider.el);
    controls.appendChild(visionCard.el);

    const glassesCard = controlCard('眼镜');
    glassSeg = segmented({
      label: '佩戴眼镜',
      options: [{ value: 'off', label: '不戴' }, { value: 'on', label: '佩戴' }],
      value: 'off',
      onChange: (v) => {
        stopAnims();
        state.glasses = v === 'on';
        state.autoAcc = true;
        sync();
      },
    });
    glassesCard.body.appendChild(glassSeg.el);
    pSlider = slider({
      label: '镜片度数 P',
      min: -10, max: 10, step: 0.25, value: 0,
      format: (v) => `${signedD(v)}<small>D</small>`,
      onInput: (v) => {
        stopAnims();
        state.P = v;
        state.glasses = true;
        state.autoAcc = true;
        sync();
      },
    });
    glassesCard.body.appendChild(pSlider.el);
    glassesCard.body.appendChild(note('负度数 = 凹透镜（近视），正度数 = 凸透镜（远视）。'));
    controls.appendChild(glassesCard.el);

    const accCard = controlCard('晶状体调节');
    accSlider = slider({
      label: '睫状肌调节量',
      min: 0, max: 100, step: 1, value: 0, unit: '%', digits: 0,
      onInput: (v) => {
        stopAnims();
        state.autoAcc = false;
        state.acc = v / 100;
        sync();
      },
    });
    accCard.body.appendChild(accSlider.el);
    accCard.body.appendChild(note('“自动调节”开启时，眼睛会自动选择最合适的晶状体焦距。'));
    controls.appendChild(accCard.el);

    /* ---------- 光学计算 ---------- */
    function eyeObject(u, P, glasses) {
      if (!glasses || Math.abs(P) < 0.01) return { uE: u, vG: null };
      const uG = u - VERTEX;
      const fG = 100 / P;
      if (Math.abs(uG - fG) < 1e-6) return { uE: 0.01, vG: null };
      const vG = (uG * fG) / (uG - fG);
      return { uE: VERTEX - vG, vG };
    }

    function stateAt(acc) {
      const L = CONDITIONS[state.cond].L;
      const { uE, vG } = eyeObject(state.u, state.P, state.glasses);
      const safeUE = Math.abs(uE) < 1e-3 ? 0.01 : uE;
      const fReq = 1 / (1 / safeUE + 1 / L);
      const fE = F_FAR - acc * (F_FAR - F_NEAR);
      const den = safeUE - fE;
      const vE = Math.abs(den) < 1e-6 ? 999 : (safeUE * fE) / den;
      const defocus = vE - L;
      const blurCm = (PUPIL * Math.abs(defocus)) / Math.max(Math.abs(vE), 0.01);
      const hImgCm = E_H * Math.abs(vE / safeUE);
      const within = fReq >= F_NEAR - 1e-6 && fReq <= F_FAR + 1e-6;
      return {
        L, uE: safeUE, vG, fReq, fE, vE, defocus, blurCm, hImgCm, within,
        focused: Math.abs(defocus) < 0.03,
      };
    }

    function requiredAcc() {
      const L = CONDITIONS[state.cond].L;
      const { uE } = eyeObject(state.u, state.P, state.glasses);
      const safeUE = Math.abs(uE) < 1e-3 ? 0.01 : uE;
      const fReq = 1 / (1 / safeUE + 1 / L);
      return clamp((F_FAR - fReq) / (F_FAR - F_NEAR), 0, 1);
    }

    function autoAccommodate() {
      stopAnims();
      state.autoAcc = false;
      const target = requiredAcc();
      const from = state.acc;
      cancelAnim = tween({
        from, to: target, duration: 520,
        onUpdate: (v) => { state.acc = v; sync(); },
        onComplete: () => {
          state.autoAcc = true;
          state.acc = target;
          cancelAnim = null;
          sync();
        },
      });
    }

    function bestCorrection() {
      const L = CONDITIONS[state.cond].L;
      let best = null;
      for (let P = -10; P <= 10.001; P += 0.25) {
        const { uE } = eyeObject(state.u, P, true);
        const safeUE = Math.abs(uE) < 1e-3 ? 0.01 : uE;
        const fReq = 1 / (1 / safeUE + 1 / L);
        const acc = clamp((F_FAR - fReq) / (F_FAR - F_NEAR), 0, 1);
        const s = stateAtWith(P, acc);
        const within = fReq >= F_NEAR - 1e-6 && fReq <= F_FAR + 1e-6;
        const score = within ? Math.abs(P) - (s.focused ? 100 : 0) : 10 + Math.abs(s.defocus) * 20;
        if (!best || score < best.score) best = { P, score, within };
      }
      return best;
    }

    function stateAtWith(P, acc) {
      const L = CONDITIONS[state.cond].L;
      const { uE } = eyeObject(state.u, P, true);
      const safeUE = Math.abs(uE) < 1e-3 ? 0.01 : uE;
      const fE = F_FAR - acc * (F_FAR - F_NEAR);
      const den = safeUE - fE;
      const vE = Math.abs(den) < 1e-6 ? 999 : (safeUE * fE) / den;
      const defocus = vE - L;
      const blurCm = (PUPIL * Math.abs(defocus)) / Math.max(Math.abs(vE), 0.01);
      return {
        vE, defocus, blurCm,
        focused: Math.abs(defocus) < 0.03,
      };
    }

    function autoPrescribe() {
      stopAnims();
      const best = bestCorrection();
      if (!best) return;
      state.glasses = true;
      state.autoAcc = true;
      const fromP = state.P;
      cancelAnim = tween({
        from: fromP, to: best.P, duration: 760,
        onUpdate: (v) => { state.P = v; sync(); },
        onComplete: () => {
          state.P = best.P;
          state.acc = requiredAcc();
          cancelAnim = null;
          sync();
        },
      });
    }

    function applyPreset(p) {
      stopAnims();
      state.cond = p.cond;
      state.u = p.u;
      state.glasses = p.glasses;
      state.P = 0;
      state.autoAcc = true;
      state.acc = requiredAcc();
      sync();
      if (p.correct) autoPrescribe();
    }

    function sync() {
      const L = CONDITIONS[state.cond].L;
      if (state.autoAcc) {
        state.acc = requiredAcc();
      } else {
        state.acc = clamp(state.acc, 0, 1);
      }
      const s = stateAt(state.acc);
      condSeg.set(state.cond);
      uSlider.set(tFromU(state.u));
      glassSeg.set(state.glasses ? 'on' : 'off');
      pSlider.set(state.P);
      accSlider.set(Math.round(state.acc * 100));
      ro.set('u', fmtU(state.u));
      ro.set('v', `${fmt(s.vE, 2)} cm`);
      ro.set('L', `${fmt(L, 1)} cm`);
      ro.set('P', state.glasses ? signedD(state.P) : '—');
      const front = s.defocus < 0;
      focusEl.className = `focus-state ${s.focused ? 'locked' : 'far'}`;
      focusEl.innerHTML = `<i></i>${s.focused
        ? 'RETINA / 视网膜清晰'
        : `BLUR / 像在视网膜${front ? '前' : '后'} ${fmt(Math.abs(s.defocus) * 10, 1)} mm`}`;
    }

    /* ---------- 绘制 ---------- */
    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const L = CONDITIONS[state.cond].L;
      const s = stateAt(state.acc);
      const axisY = h * 0.54;
      const eyeFront = w * 0.63;
      const eyeLen = (L * EYE_SCALE) / 0.78;
      const eyeBack = eyeFront + eyeLen;
      const lensX = eyeFront + eyeLen * 0.22;
      const retinaX = lensX + L * EYE_SCALE;
      const eyeCY = axisY;
      const eyeRX = eyeLen / 2;
      const eyeRY = h * 0.17;
      const glassesX = eyeFront - eyeLen * 0.14;
      const chartX = w * 0.055;
      const chartW = Math.min(w * 0.1, 78);
      const chartH = h * 0.19;

      /* 视力表 */
      ctx.save();
      const panel = ctx.createLinearGradient(chartX, 0, chartX + chartW, 0);
      panel.addColorStop(0, 'rgba(238, 229, 210, 0.95)');
      panel.addColorStop(1, 'rgba(221, 209, 186, 0.95)');
      ctx.fillStyle = panel;
      ctx.fillRect(chartX, axisY - chartH / 2, chartW, chartH);
      ctx.strokeStyle = 'rgba(32, 26, 18, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(chartX, axisY - chartH / 2, chartW, chartH);
      drawE(ctx, chartX + chartW * 0.38, axisY - chartH * 0.18, chartH * 0.38, { color: 'rgba(30,24,17,.92)' });
      ctx.strokeStyle = 'rgba(40, 32, 22, 0.4)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(chartX + chartW * 0.62, axisY - chartH * 0.35 + i * chartH * 0.1);
        ctx.lineTo(chartX + chartW * 0.9, axisY - chartH * 0.35 + i * chartH * 0.1);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40, 32, 22, 0.55)';
      ctx.font = `6px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('EYE CHART', chartX + 6, axisY + chartH / 2 - 6);
      ctx.restore();
      drawPill(ctx, '视力表', chartX + chartW / 2, axisY - chartH / 2 - 16, {
        size: 8, color: 'rgba(207,195,174,.7)', border: 'rgba(200,167,106,.16)',
      });

      /* 距离与光轴 */
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 185, 145, 0.18)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(chartX + chartW, axisY);
      ctx.lineTo(eyeFront - 4, axisY);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, `u = ${fmtU(state.u)}`, (chartX + chartW + glassesX) / 2, axisY + h * 0.2, {
        size: 8.5, color: 'rgba(226,197,142,.75)', border: 'rgba(200,167,106,.18)',
      });
      // 断轴符号
      const breakX = (chartX + chartW + glassesX) / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 185, 145, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(breakX - 7, axisY + h * 0.2 + 9);
      ctx.lineTo(breakX, axisY + h * 0.2 - 4);
      ctx.lineTo(breakX + 7, axisY + h * 0.2 + 9);
      ctx.stroke();
      ctx.restore();

      /* 眼镜 */
      if (state.glasses) {
        drawGlasses(ctx, glassesX, axisY, h * 0.24, state.P);
      } else {
        drawPill(ctx, '未佩戴眼镜', glassesX, axisY - h * 0.17, {
          size: 8, color: 'rgba(140,128,110,.65)', border: 'rgba(210,185,145,.1)',
        });
      }

      /* 眼球 */
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(eyeFront + eyeRX, eyeCY, eyeRX, eyeRY, 0, 0, TAU);
      ctx.fillStyle = 'rgba(74, 54, 44, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // 角膜
      ctx.beginPath();
      ctx.moveTo(eyeFront, axisY - eyeRY * 0.38);
      ctx.quadraticCurveTo(eyeFront - eyeRX * 0.12, axisY, eyeFront, axisY + eyeRY * 0.38);
      ctx.strokeStyle = 'rgba(143, 169, 157, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 虹膜 / 瞳孔
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(eyeFront + eyeLen * 0.09, axisY - eyeRY * 0.26);
      ctx.lineTo(eyeFront + eyeLen * 0.09, axisY - eyeRY * 0.06);
      ctx.moveTo(eyeFront + eyeLen * 0.09, axisY + eyeRY * 0.06);
      ctx.lineTo(eyeFront + eyeLen * 0.09, axisY + eyeRY * 0.26);
      ctx.stroke();
      // 晶状体
      const lensHalfH = h * 0.11;
      const lensT = 3.2 + 8 * state.acc;
      ctx.beginPath();
      ctx.moveTo(lensX, axisY - lensHalfH);
      ctx.quadraticCurveTo(lensX + lensT * 2, axisY, lensX, axisY + lensHalfH);
      ctx.quadraticCurveTo(lensX - lensT * 2, axisY, lensX, axisY - lensHalfH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(143, 190, 185, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(160, 210, 200, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 视网膜
      ctx.beginPath();
      ctx.ellipse(eyeFront + eyeRX, eyeCY, eyeRX, eyeRY, 0, -0.22, 0.22);
      ctx.strokeStyle = 'rgba(179, 109, 92, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // 视神经
      ctx.strokeStyle = 'rgba(160, 130, 115, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(eyeBack - 8, axisY + eyeRY * 0.28);
      ctx.lineTo(eyeBack + w * 0.06, axisY + eyeRY * 0.55);
      ctx.stroke();
      ctx.restore();

      // 视网膜上的倒立像
      const imgSize = clamp(s.hImgCm * EYE_SCALE * 2.2, 4, 18);
      if (Math.abs(s.vE) < 12) {
        drawE(ctx, retinaX - 4, axisY, imgSize, {
          inverted: true, blur: clamp((s.blurCm / Math.max(s.hImgCm, 1e-4)) * imgSize * 0.6, 0, 6),
          color: 'rgba(246, 235, 214, .9)', alpha: 0.9,
        });
      }

      /* 眼内光线 */
      const pupilPx = PUPIL * EYE_SCALE;
      const imgX = lensX + s.vE * EYE_SCALE;
      const rays = [-pupilPx / 2, 0, pupilPx / 2];
      const denom = imgX - lensX;
      for (const dy of rays) {
        if (Math.abs(denom) < 1e-3) continue;
        const tRet = (retinaX - lensX) / denom;
        const yRet = dy + (axisY - dy) * tRet;
        drawRay(ctx, [{ x: lensX, y: axisY + dy }, { x: retinaX, y: yRet }], {
          color: '#8fa99d', width: 1.1, glow: 7, alpha: 0.55, arrows: false,
        });
        if (imgX > retinaX) {
          drawRay(ctx, [{ x: retinaX, y: yRet }, { x: imgX, y: axisY }], {
            color: 'rgba(143,169,157,.3)', width: 0.9, glow: 3, dash: [3, 4], arrows: false,
          });
        }
      }
      // 会聚点
      if (Math.abs(imgX - retinaX) > 2 && imgX > lensX) {
        ctx.save();
        ctx.fillStyle = s.focused ? 'rgba(143, 169, 157, .9)' : 'rgba(200, 167, 106, .55)';
        ctx.shadowColor = s.focused ? '#8fa99d' : '#c8a76a';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(imgX, axisY, 2.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 物方光线（示意）
      const chartTop = axisY - chartH * 0.3;
      const chartBot = axisY + chartH * 0.3;
      drawRay(ctx, [{ x: chartX + chartW, y: chartTop }, { x: lensX, y: axisY - pupilPx * 0.6 }], {
        color: 'rgba(216, 179, 106, .4)', width: 0.9, glow: 4, dash: [4, 5], arrows: false,
      });
      drawRay(ctx, [{ x: chartX + chartW, y: chartBot }, { x: lensX, y: axisY + pupilPx * 0.6 }], {
        color: 'rgba(216, 179, 106, .4)', width: 0.9, glow: 4, dash: [4, 5], arrows: false,
      });

      /* 眼标注 */
      drawPill(ctx, '角膜', eyeFront + 2, axisY - eyeRY * 0.52, { size: 7.5, color: 'rgba(160,205,195,.6)' });
      drawPill(ctx, '晶状体', lensX, axisY - lensHalfH - 12, { size: 7.5, color: 'rgba(160,205,195,.65)' });
      drawPill(ctx, '视网膜', retinaX - 12, axisY + eyeRY * 0.44, { size: 7.5, color: 'rgba(200,135,115,.75)' });
      drawPill(ctx, `${CONDITIONS[state.cond].name}眼`, eyeFront + eyeRX, axisY + eyeRY + 16, {
        size: 8, color: 'rgba(207,195,174,.7)',
      });
      drawPill(ctx, '视神经', eyeBack + w * 0.035, axisY + eyeRY * 0.62, {
        size: 7.5, color: 'rgba(160,130,115,.6)',
      });
      // 晶状体 → 视网膜 距离标尺
      const dimY = axisY + eyeRY + 42;
      ctx.save();
      ctx.strokeStyle = 'rgba(179, 109, 92, 0.28)';
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lensX, axisY + eyeRY * 0.4);
      ctx.lineTo(lensX, dimY + 4);
      ctx.moveTo(retinaX, axisY + eyeRY * 0.4);
      ctx.lineTo(retinaX, dimY + 4);
      ctx.stroke();
      ctx.restore();
      dimensionLine(ctx, lensX, dimY, retinaX, dimY, {
        label: `L = ${fmt(L, 1)} cm`, color: 'rgba(179, 109, 92, 0.65)',
      });

      /* 视网膜成像圆窗 */
      drawRetinaInset(ctx, w, h, s);

      // 状态标签
      drawPill(ctx, s.focused ? 'RETINA FOCUS / 清晰' : 'RETINA BLUR / 模糊', w * 0.35, 28, {
        size: 8, color: s.focused ? 'rgba(143,169,157,.9)' : 'rgba(179,109,92,.9)',
        border: s.focused ? 'rgba(143,169,157,.25)' : 'rgba(179,109,92,.3)',
      });
    }

    function drawGlasses(ctx, x, axisY, height, P) {
      ctx.save();
      const hh = height / 2;
      const bulge = clamp(Math.abs(P) * 1.3, 1.5, 9);
      ctx.beginPath();
      if (P < -0.01) {
        // 凹透镜：边缘厚、中心薄
        ctx.moveTo(x - 5, axisY - hh);
        ctx.lineTo(x + 5, axisY - hh);
        ctx.quadraticCurveTo(x + 5 - bulge, axisY, x + 5, axisY + hh);
        ctx.lineTo(x - 5, axisY + hh);
        ctx.quadraticCurveTo(x - 5 + bulge, axisY, x - 5, axisY - hh);
      } else if (P > 0.01) {
        // 凸透镜：边缘薄、中心厚
        ctx.moveTo(x, axisY - hh);
        ctx.quadraticCurveTo(x + bulge, axisY, x, axisY + hh);
        ctx.quadraticCurveTo(x - bulge, axisY, x, axisY - hh);
      } else {
        ctx.rect(x - 1.5, axisY - hh, 3, height);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(143, 190, 195, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // 镜架
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, axisY - hh);
      ctx.quadraticCurveTo(x + 26, axisY - hh - 8, x + 48, axisY - hh + 6);
      ctx.moveTo(x, axisY + hh);
      ctx.quadraticCurveTo(x + 26, axisY + hh + 6, x + 42, axisY + hh - 4);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, `GLASSES ${signedD(P)} D`, x + 30, axisY - hh - 18, {
        size: 8, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.22)',
      });
    }

    function drawRetinaInset(ctx, w, h, s) {
      const r = Math.min(w * 0.12, h * 0.18);
      const cx = w - r - 26;
      const cy = r + 26;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, TAU);
      ctx.fillStyle = 'rgba(4, 3, 2, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 167, 106, 0.5)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // 眼底
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      const fundus = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      fundus.addColorStop(0, 'rgba(90, 48, 38, 0.95)');
      fundus.addColorStop(0.72, 'rgba(56, 28, 24, 0.98)');
      fundus.addColorStop(1, 'rgba(24, 12, 10, 1)');
      ctx.fillStyle = fundus;
      ctx.fill();
      ctx.clip();
      // 血管
      ctx.strokeStyle = 'rgba(179, 109, 92, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.3);
      ctx.quadraticCurveTo(cx - r * 0.3, cy - r * 0.1, cx, cy + r * 0.1);
      ctx.quadraticCurveTo(cx + r * 0.3, cy + r * 0.3, cx + r, cy + r * 0.5);
      ctx.moveTo(cx - r * 0.7, cy + r * 0.6);
      ctx.quadraticCurveTo(cx - r * 0.2, cy + r * 0.2, cx + r * 0.2, cy - r * 0.4);
      ctx.stroke();
      // 视网膜上的 E（倒立）
      const es = r * 0.58;
      const blurPx = clamp((s.blurCm / Math.max(s.hImgCm, 1e-4)) * es * 0.22, 0, 18);
      drawE(ctx, cx, cy, es, {
        inverted: true, blur: blurPx, color: 'rgba(244, 232, 210, 0.95)', alpha: 0.95,
      });
      // 反光
      const glare = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      glare.addColorStop(0, 'rgba(255,255,255,0.08)');
      glare.addColorStop(0.4, 'rgba(255,255,255,0)');
      ctx.fillStyle = glare;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = 'rgba(207, 195, 174, 0.65)';
      ctx.font = `7px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('RETINA / 视网膜像', cx, cy + r + 20);
      ctx.fillStyle = s.focused ? 'rgba(143,169,157,.9)' : 'rgba(179,109,92,.85)';
      ctx.font = `8px ${MONO}`;
      ctx.fillText(s.focused ? '● CLEAR' : `○ BLUR ${fmt(s.blurCm * 10, 1)} mm`, cx, cy - r - 12);
      ctx.fillStyle = 'rgba(120, 110, 92, 0.6)';
      ctx.font = `6px ${MONO}`;
      ctx.fillText('INVERTED / 倒立', cx, cy + r + 31);
      ctx.restore();
    }

    stage.setDraw(draw);

    /* ---------- 交互 ---------- */
    const handles = () => [];
    onCleanup(bindDrag(stage.canvas, handles, () => {}, () => {}));
    onCleanup(() => {
      cancelAnim?.();
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        stopAnims();
        state.cond = 'normal';
        state.u = 500;
        state.glasses = false;
        state.P = 0;
        state.autoAcc = true;
        state.acc = requiredAcc();
        sync();
      },
    };
  },
};
