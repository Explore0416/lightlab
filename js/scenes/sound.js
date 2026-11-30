/* 实验 12 — 音调与响度 */
import { clamp, TAU } from '../physics.js';
import {
  stageBase, drawPill, drawHandle, bindDrag, hintCard, controlCard,
  readout, note, slider, formula, fmt, el,
} from '../lib.js';

const DEFAULTS = { f: 440, amp: 60 };
const SCALE_NOTES = [
  { label: 'C', f: 261.6 }, { label: 'D', f: 293.7 }, { label: 'E', f: 329.6 },
  { label: 'F', f: 349.2 }, { label: 'G', f: 392 }, { label: 'A', f: 440 }, { label: 'B', f: 493.9 },
];

export default {
  title: '音调与响度',
  subtitle: '频率决定音调，振幅决定响度',
  short: '频率 · 振幅 · 波形',
  hint: '拖动琴弦上的控制点改变振幅，调节频率后按“发声”真实听一听',
  principle: `<p>声音是物体的振动产生的。发声体振动越快，<b>频率</b>越高，<b>音调</b>越高；偏离平衡位置的距离（<b>振幅</b>）越大，<b>响度</b>越大。波形图可以直观展示这两点。</p>
    <div class="formulas"><span class="f">T = 1 / f</span><span class="f">λ = v / f（空气中 v ≈ 340 m/s）</span></div>`,
  notes: [
    '提高频率：波形变密，听到的音调变高；波长变短。',
    '加大振幅：波形变高，听到的声音更响，但音调不变。',
    '按“发声”可以直接听到对应音高的声音（需要点击授权声音）。',
  ],
  questions: [
    '男低音和女高音歌手，谁的声带振动频率更高？',
    '用力敲鼓和轻轻敲鼓，声音的什么发生了变化？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = { ...DEFAULTS, hover: null, playing: false };
    let audioCtx = null;
    let osc = null;
    let gain = null;
    let fSlider;
    let aSlider;
    let ro;
    let playBtn;

    const stopTone = () => {
      if (osc) {
        try { osc.stop(); } catch (_) {}
        osc.disconnect();
        osc = null;
      }
      if (gain) {
        gain.disconnect();
        gain = null;
      }
      state.playing = false;
      playBtn.innerHTML = '发声 <span class="k">SPEAKER</span>';
    };

    const startTone = () => {
      if (state.playing) {
        stopTone();
        return;
      }
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        osc = audioCtx.createOscillator();
        gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = state.f;
        gain.gain.value = 0.001;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        // 淡入淡出防爆音
        const target = clamp(state.amp / 100, 0, 1) * 0.35;
        gain.gain.linearRampToValueAtTime(target, audioCtx.currentTime + 0.08);
        state.playing = true;
        playBtn.innerHTML = '停止 <span class="k">STOP</span>';
      } catch (err) {
        console.warn('audio unavailable', err);
      }
    };

    controls.appendChild(hintCard('频率越高音调越高（波形更密），振幅越大响度越大（波形更高）。按“发声”可以真实听到这个频率的声音。'));

    const waveCard = controlCard('振动与波形', '实时');
    fSlider = slider({
      label: '频率 f',
      min: 100, max: 1000, step: 1, value: state.f, unit: 'Hz', digits: 0,
      onInput: (v) => {
        state.f = v;
        if (osc) osc.frequency.setTargetAtTime(v, audioCtx.currentTime, 0.02);
        sync();
      },
    });
    aSlider = slider({
      label: '振幅 A',
      min: 5, max: 100, step: 1, value: state.amp, unit: '%', digits: 0,
      onInput: (v) => {
        state.amp = v;
        if (gain && audioCtx) {
          gain.gain.setTargetAtTime(clamp(v / 100, 0, 1) * 0.35, audioCtx.currentTime, 0.03);
        }
        sync();
      },
    });
    waveCard.body.append(fSlider.el, aSlider.el);
    playBtn = el('button', 'btn-action', '发声 <span class="k">SPEAKER</span>');
    playBtn.type = 'button';
    playBtn.addEventListener('click', startTone);
    waveCard.body.appendChild(playBtn);
    controls.appendChild(waveCard.el);

    const scaleCard = controlCard('音阶（C 大调）');
    const row = el('div', 'preset-row');
    for (const n of SCALE_NOTES) {
      const b = el('button', 'preset', `${n.label} ${Math.round(n.f)}`);
      b.type = 'button';
      b.addEventListener('click', () => {
        state.f = n.f;
        fSlider.set(n.f);
        if (osc) osc.frequency.setTargetAtTime(n.f, audioCtx.currentTime, 0.02);
        sync();
      });
      row.appendChild(b);
    }
    scaleCard.body.appendChild(row);
    scaleCard.body.appendChild(note('从 C 到 B 频率逐渐升高，听一听音调的变化。'));
    controls.appendChild(scaleCard.el);

    const dataCard = controlCard('波形数据', '实时');
    ro = readout([
      { id: 'f', label: '频率 f', unit: 'Hz', tone: 'amber' },
      { id: 'T', label: '周期 T', unit: 'ms', tone: 'teal' },
      { id: 'lam', label: '波长 λ（空气中）', unit: 'm', tone: 'violet' },
      { id: 'v', label: '声速（15 °C）', unit: 'm/s' },
    ]);
    dataCard.body.appendChild(ro.el);
    dataCard.body.appendChild(formula('T = 1/f　　λ = v/f = 340/f'));
    controls.appendChild(dataCard.el);

    function sync() {
      ro.set('f', fmt(state.f, 0));
      ro.set('T', fmt(1000 / state.f, 1));
      ro.set('lam', fmt(340 / state.f, 2));
      ro.set('v', '340');
    }

    function draw(ctx, w, h, time) {
      stageBase(ctx, w, h);
      const A = (state.amp / 100) * h * 0.13;
      const waveY = h * 0.4;
      const x0 = w * 0.08;
      const x1 = w * 0.46;

      /* 弦振动 */
      ctx.save();
      // 两弦柱
      for (const [x, lbl] of [[x0, ''], [x1, '']]) {
        ctx.fillStyle = 'rgba(200,167,106,.8)';
        ctx.fillRect(x - 3, waveY - 30, 6, 60);
      }
      ctx.strokeStyle = 'rgba(226,197,142,.95)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = '#e2c58e';
      ctx.shadowBlur = 10;
      const cycles = 3 + Math.round((state.f - 100) / 300);
      ctx.beginPath();
      for (let px = 0; px <= x1 - x0; px += 2) {
        const t = px / (x1 - x0);
        const env = Math.sin(t * Math.PI);
        const y = waveY + Math.sin(t * cycles * TAU - time * (state.f / 60)) * A * env;
        if (px === 0) ctx.moveTo(x0 + px, y);
        else ctx.lineTo(x0 + px, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // 平衡位置
      ctx.strokeStyle = 'rgba(207,195,174,.18)';
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(x0, waveY);
      ctx.lineTo(x1, waveY);
      ctx.stroke();
      ctx.setLineDash([]);
      // 振幅控制点
      ctx.restore();
      drawHandle(ctx, (x0 + x1) / 2 + cycles * 0, waveY - A * 0.92, {
        color: state.hover === 'amp' ? '#e2c58e' : '#c8a76a',
        hover: state.hover === 'amp', t: time, size: 4,
      });
      drawPill(ctx, '振幅 A', (x0 + x1) / 2 + 60, waveY - A - 18, {
        size: 8.5, color: 'rgba(226,197,142,.8)', border: 'rgba(200,167,106,.2)',
      });

      /* 示波器 */
      const ox = w * 0.5;
      const oy = h * 0.14;
      const ow = w * 0.44;
      const oh = h * 0.5;
      ctx.save();
      ctx.fillStyle = 'rgba(4,3,2,.92)';
      ctx.fillRect(ox, oy, ow, oh);
      ctx.strokeStyle = 'rgba(200,167,106,.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox, oy, ow, oh);
      // 网格
      ctx.strokeStyle = 'rgba(207,195,174,.08)';
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + (ow * i) / 6, oy);
        ctx.lineTo(ox + (ow * i) / 6, oy + oh);
        ctx.stroke();
        if (i < 3) {
          ctx.beginPath();
          ctx.moveTo(ox, oy + (oh * i) / 3);
          ctx.lineTo(ox + ow, oy + (oh * i) / 3);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(207,195,174,.2)';
      ctx.beginPath();
      ctx.moveTo(ox, oy + oh / 2);
      ctx.lineTo(ox + ow, oy + oh / 2);
      ctx.stroke();
      // 波形
      ctx.strokeStyle = '#8fa99d';
      ctx.lineWidth = 1.8;
      ctx.shadowColor = '#8fa99d';
      ctx.shadowBlur = 8;
      const scopeA = (state.amp / 100) * oh * 0.36;
      ctx.beginPath();
      for (let px = 0; px <= ow; px += 2) {
        const tt = time * state.f * 0.004 - (px / ow) * (state.f / 110) * TAU;
        const y = oy + oh / 2 + Math.sin(tt) * scopeA;
        if (px === 0) ctx.moveTo(ox + px, y);
        else ctx.lineTo(ox + px, y);
      }
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, '示波器 / OSCILLOSCOPE', ox + 12, oy + 14, {
        size: 8, color: 'rgba(207,195,174,.55)', align: 'left',
      });

      /* 扬声器 */
      const sx = w * 0.5 + ow / 2;
      const sy = oy + oh + 46;
      ctx.save();
      // 纸盆
      ctx.fillStyle = 'rgba(40,32,24,.9)';
      ctx.strokeStyle = 'rgba(200,167,106,.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 26, sy - 12);
      ctx.lineTo(sx + 26, sy - 12);
      ctx.lineTo(sx + 14, sy + 14);
      ctx.lineTo(sx - 14, sy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 振动位移
      const disp = (state.amp / 100) * 5 * Math.sin(time * state.f * 0.008 * TAU);
      ctx.fillStyle = 'rgba(200,167,106,.8)';
      ctx.beginPath();
      ctx.ellipse(sx + disp, sy - 12, 12, 3.6, 0, 0, TAU);
      ctx.fill();
      // 声波弧
      if (state.amp > 6) {
        const vol = clamp(state.amp / 100, 0, 1);
        for (let i = 1; i <= 4; i++) {
          const r = 16 + i * 16 + ((time * 60) % 16);
          ctx.globalAlpha = clamp(vol * (1 - (r - 16) / 90), 0, 0.8);
          ctx.strokeStyle = '#8fa99d';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx, sy, r, -Math.PI * 0.36, Math.PI * 0.36);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      drawPill(ctx, '扬声器', sx, sy + 30, { size: 8.5, color: 'rgba(207,195,174,.6)' });
      drawPill(ctx, state.playing ? '● 发声中' : '○ 静音', sx, sy - 34, {
        size: 8, color: state.playing ? 'rgba(143,169,157,.95)' : 'rgba(120,110,92,.7)',
      });
    }

    stage.setDraw(draw);

    const handles = () => {
      const h = stage.h;
      const x0 = stage.w * 0.08;
      const x1 = stage.w * 0.46;
      const A = (state.amp / 100) * h * 0.13;
      return [{ id: 'amp', x: (x0 + x1) / 2, y: h * 0.4 - A * 0.92, r: 26 }];
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end' || id !== 'amp') return;
      const waveY = stage.h * 0.4;
      state.amp = clamp(Math.abs(waveY - y) / (stage.h * 0.13) * 100, 5, 100);
      aSlider.set(Math.round(state.amp));
      if (gain && audioCtx) {
        gain.gain.setTargetAtTime(clamp(state.amp / 100, 0, 1) * 0.35, audioCtx.currentTime, 0.03);
      }
      sync();
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => {
      stopTone();
      if (audioCtx) audioCtx.close().catch(() => {});
      stage.setDraw(null);
    });
    stage.onResizeCb = sync;

    sync();

    return {
      reset() {
        stopTone();
        state.f = DEFAULTS.f;
        state.amp = DEFAULTS.amp;
        fSlider.set(state.f);
        aSlider.set(state.amp);
        sync();
      },
    };
  },
};
