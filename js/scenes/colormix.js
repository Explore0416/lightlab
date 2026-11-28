/* 实验 08 — 色光混合（加色法） */
import { clamp, TAU } from '../physics.js';
import {
  bindDrag, hintCard, controlCard, note, slider, el, tween,
} from '../lib.js';

const COLORS = [
  { id: 'r', name: '红', letter: 'R', rgb: '255, 40, 60', ui: '#ff6b7a', x: 0.4, y: 0.4, i: 1 },
  { id: 'g', name: '绿', letter: 'G', rgb: '40, 255, 110', ui: '#5dff9a', x: 0.6, y: 0.4, i: 1 },
  { id: 'b', name: '蓝', letter: 'B', rgb: '70, 110, 255', ui: '#7b9dff', x: 0.5, y: 0.6, i: 1 },
];

const DEFAULTS = {
  pos: {
    r: { x: 0.4, y: 0.4 },
    g: { x: 0.6, y: 0.4 },
    b: { x: 0.5, y: 0.6 },
  },
  intensity: { r: 100, g: 100, b: 100 },
};

export default {
  title: '色光混合',
  subtitle: '红、绿、蓝可以调出所有颜色',
  short: '光的三原色',
  hint: '拖动 R / G / B 三个光斑，或调节亮度，观察重叠区域的颜色',
  principle: `<p>光的三原色是<b>红、绿、蓝</b>。色光混合遵循<b>加色法</b>：红+绿=黄，红+蓝=品红，绿+蓝=青，三色等强混合得到白光。混合后亮度<b>增加</b>。</p>
    <div class="formulas"><span class="f">R + G = 黄</span><span class="f">R + B = 品红</span><span class="f">G + B = 青</span><span class="f">R + G + B = 白</span></div>`,
  notes: [
    '拖动三个光斑，让它们彼此重叠，观察重叠区域出现的新颜色。',
    '降低某一种色光的亮度，混合色会随之改变。',
    '彩色电视、手机屏幕都只用红绿蓝三种发光点，就能显示丰富色彩。',
  ],
  questions: [
    '为什么彩色电视屏幕只有红绿蓝三种发光点，却能显示各种颜色？',
    '色光的混合和颜料的混合有什么不同？',
  ],

  mount({ stage, controls, onCleanup }) {
    const state = {
      pos: {
        r: { ...DEFAULTS.pos.r },
        g: { ...DEFAULTS.pos.g },
        b: { ...DEFAULTS.pos.b },
      },
      intensity: { ...DEFAULTS.intensity },
      hover: null,
    };
    const sliders = {};
    let cancelMix = null;

    const stopMix = () => {
      cancelMix?.();
      cancelMix = null;
    };

    controls.appendChild(hintCard('拖动画面中的 R / G / B 光斑，或调节亮度。黑色背景上叠加的是“光”，越叠越亮。'));

    const mixPresetCard = controlCard('混色预设');
    const mixPresetRow = el('div', 'preset-row');
    const mixes = [
      {
        label: '三色白',
        pos: { r: { x: 0.42, y: 0.46 }, g: { x: 0.58, y: 0.46 }, b: { x: 0.5, y: 0.62 } },
        inten: { r: 100, g: 100, b: 100 },
      },
      {
        label: '红 + 绿',
        pos: { r: { x: 0.42, y: 0.5 }, g: { x: 0.58, y: 0.5 }, b: { x: 0.5, y: 0.9 } },
        inten: { r: 100, g: 100, b: 0 },
      },
      {
        label: '红 + 蓝',
        pos: { r: { x: 0.42, y: 0.5 }, b: { x: 0.58, y: 0.5 }, g: { x: 0.5, y: 0.9 } },
        inten: { r: 100, b: 100, g: 0 },
      },
      {
        label: '绿 + 蓝',
        pos: { g: { x: 0.42, y: 0.5 }, b: { x: 0.58, y: 0.5 }, r: { x: 0.5, y: 0.9 } },
        inten: { g: 100, b: 100, r: 0 },
      },
    ];
    for (const mix of mixes) {
      const b = el('button', 'preset', mix.label);
      b.type = 'button';
      b.addEventListener('click', () => applyMix(mix));
      mixPresetRow.appendChild(b);
    }
    mixPresetCard.body.appendChild(mixPresetRow);
    mixPresetCard.body.appendChild(note('一键摆好光斑，再拖动或调节亮度继续探索。'));
    controls.appendChild(mixPresetCard.el);

    function applyMix(mix) {
      stopMix();
      const from = {
        pos: {
          r: { ...state.pos.r }, g: { ...state.pos.g }, b: { ...state.pos.b },
        },
        inten: { ...state.intensity },
      };
      cancelMix = tween({
        from: 0, to: 1, duration: 650,
        onUpdate: (k) => {
          for (const c of COLORS) {
            state.pos[c.id] = {
              x: from.pos[c.id].x + (mix.pos[c.id].x - from.pos[c.id].x) * k,
              y: from.pos[c.id].y + (mix.pos[c.id].y - from.pos[c.id].y) * k,
            };
            state.intensity[c.id] = from.inten[c.id] + (mix.inten[c.id] - from.inten[c.id]) * k;
            sliders[c.id].set(Math.round(state.intensity[c.id]));
          }
        },
        onComplete: () => {
          for (const c of COLORS) {
            state.pos[c.id] = { ...mix.pos[c.id] };
            state.intensity[c.id] = mix.inten[c.id];
            sliders[c.id].set(mix.inten[c.id]);
          }
          cancelMix = null;
        },
      });
    }

    const lightCard = controlCard('三色光亮度');
    for (const c of COLORS) {
      const s = slider({
        label: `${c.name}光 ${c.letter}`,
        min: 0, max: 100, step: 1, value: state.intensity[c.id], unit: '%', digits: 0,
        accent: c.id === 'r' ? 'accent-red' : c.id === 'g' ? 'accent-green' : 'accent-blue',
        onInput: (v) => { stopMix(); state.intensity[c.id] = v; },
      });
      sliders[c.id] = s;
      lightCard.body.appendChild(s.el);
    }
    controls.appendChild(lightCard.el);

    const mixCard = controlCard('加色法');
    const rules = el('div', 'mix-rules');
    rules.innerHTML = `
      <div><span class="sw r"></span>红 + <span class="sw g"></span>绿 = <b class="c-y">黄</b></div>
      <div><span class="sw r"></span>红 + <span class="sw b"></span>蓝 = <b class="c-m">品红</b></div>
      <div><span class="sw g"></span>绿 + <span class="sw b"></span>蓝 = <b class="c-c">青</b></div>
      <div><span class="sw r"></span><span class="sw g"></span><span class="sw b"></span>三色叠加 = <b class="c-w">白</b></div>`;
    mixCard.body.appendChild(rules);
    mixCard.body.appendChild(note('色光混合是“加法”，亮度叠加变大；颜料混合是“减法”，越调越暗。'));
    controls.appendChild(mixCard.el);

    function layout(w, h) {
      return {
        R: Math.min(w, h) * 0.27,
        lights: COLORS.map((c) => ({
          ...c,
          px: state.pos[c.id].x * w,
          py: state.pos[c.id].y * h,
          inten: state.intensity[c.id] / 100,
        })),
      };
    }

    function draw(ctx, w, h, time) {
      /* 暗场 */
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#060b16');
      bg.addColorStop(0.55, '#03060c');
      bg.addColorStop(1, '#010204');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const L = layout(w, h);

      /* 加色混合 */
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const light of L.lights) {
        if (light.inten <= 0.001) continue;
        const g = ctx.createRadialGradient(light.px, light.py, 0, light.px, light.py, L.R);
        g.addColorStop(0, `rgba(${light.rgb}, ${0.92 * light.inten})`);
        g.addColorStop(0.55, `rgba(${light.rgb}, ${0.7 * light.inten})`);
        g.addColorStop(0.8, `rgba(${light.rgb}, ${0.24 * light.inten})`);
        g.addColorStop(1, `rgba(${light.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(light.px, light.py, L.R, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      /* 光斑控制点 */
      for (const light of L.lights) {
        const hover = state.hover === light.id;
        if (hover) {
          ctx.save();
          ctx.strokeStyle = light.ui;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.arc(light.px, light.py, 24 + Math.sin(time * 3) * 1.5, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = light.inten < 0.05 ? 0.45 : 1;
        ctx.fillStyle = 'rgba(3, 7, 13, 0.86)';
        ctx.strokeStyle = light.ui;
        ctx.lineWidth = 1.4;
        ctx.shadowColor = light.ui;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(light.px, light.py, 12, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = light.ui;
        ctx.font = `600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(light.letter, light.px, light.py + 0.5);
        ctx.restore();
      }
    }

    stage.setDraw(draw);

    const handles = () => {
      const w = stage.w;
      const h = stage.h;
      return COLORS.map((c) => ({
        id: c.id,
        x: state.pos[c.id].x * w,
        y: state.pos[c.id].y * h,
        r: 34,
      }));
    };
    const drag = (id, x, y, phase) => {
      if (phase === 'end') return;
      if (phase === 'start') stopMix();
      state.pos[id] = {
        x: clamp(x / stage.w, 0.08, 0.92),
        y: clamp(y / stage.h, 0.1, 0.9),
      };
    };
    const hover = (id) => { state.hover = id; };
    onCleanup(bindDrag(stage.canvas, handles, drag, hover));
    onCleanup(() => { stopMix(); stage.setDraw(null); });

    return {
      reset() {
        stopMix();
        for (const c of COLORS) {
          state.pos[c.id] = { ...DEFAULTS.pos[c.id] };
          state.intensity[c.id] = DEFAULTS.intensity[c.id];
          sliders[c.id].set(DEFAULTS.intensity[c.id]);
        }
      },
    };
  },
};
