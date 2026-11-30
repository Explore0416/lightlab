/* =========================================================
   光实验室 LightLab · 应用入口
   ========================================================= */
import { Stage, el } from './lib.js';
import pinhole from './scenes/pinhole.js';
import shadow from './scenes/shadow.js';
import reflection from './scenes/reflection.js';
import mirror from './scenes/mirror.js';
import refraction from './scenes/refraction.js';
import prism from './scenes/prism.js';
import lens from './scenes/lens.js';
import camera from './scenes/camera.js';
import projector from './scenes/projector.js';
import magnifier from './scenes/magnifier.js';
import eye from './scenes/eye.js';
import sound from './scenes/sound.js';
import vacuum from './scenes/vacuum.js';
import melting from './scenes/melting.js';
import boiling from './scenes/boiling.js';
import density from './scenes/density.js';
import spring from './scenes/spring.js';
import friction from './scenes/friction.js';
import pressure from './scenes/pressure.js';
import liquidPressure from './scenes/liquid_pressure.js';
import buoyancy from './scenes/buoyancy.js';
import lever from './scenes/lever.js';
import pulley from './scenes/pulley.js';
import pendulum from './scenes/pendulum.js';
import circuit from './scenes/circuit.js';
import ohm from './scenes/ohm.js';
import electromagnet from './scenes/electromagnet.js';
import induction from './scenes/induction.js';
import colormix from './scenes/colormix.js';

const CHAPTERS = [
  { id: 'optics-propagation', numeral: 'I', name: '光的传播', en: 'OPTICS · LIGHT' },
  { id: 'optics-reflection', numeral: 'II', name: '光的反射', en: 'OPTICS · REFLECT' },
  { id: 'optics-refraction', numeral: 'III', name: '光的折射', en: 'OPTICS · REFRACT' },
  { id: 'optics-lens', numeral: 'IV', name: '透镜与视力', en: 'OPTICS · LENSES' },
  { id: 'optics-colour', numeral: 'V', name: '色与光', en: 'OPTICS · COLOUR' },
  { id: 'sound', numeral: 'VI', name: '声现象', en: 'SOUND' },
  { id: 'thermal', numeral: 'VII', name: '物态变化', en: 'THERMAL' },
  { id: 'pressure', numeral: 'VIII', name: '压强与浮力', en: 'PRESSURE' },
  { id: 'machines', numeral: 'IX', name: '简单机械与能量', en: 'MACHINES' },
  { id: 'electricity', numeral: 'X', name: '电与磁', en: 'ELECTRICITY' },
];

const SCENES = [
  { slug: 'pinhole', mod: pinhole, chapter: 'optics-propagation', latin: 'PINHOLE CAMERA' },
  { slug: 'shadow', mod: shadow, chapter: 'optics-propagation', latin: 'UMBRA & PENUMBRA' },
  { slug: 'reflection', mod: reflection, chapter: 'optics-reflection', latin: 'REFLECTION' },
  { slug: 'mirror', mod: mirror, chapter: 'optics-reflection', latin: 'PLANE MIRROR' },
  { slug: 'refraction', mod: refraction, chapter: 'optics-refraction', latin: 'REFRACTION' },
  { slug: 'prism', mod: prism, chapter: 'optics-refraction', latin: 'DISPERSION' },
  { slug: 'lens', mod: lens, chapter: 'optics-lens', latin: 'THIN LENS' },
  { slug: 'camera', mod: camera, chapter: 'optics-lens', latin: 'CAMERA' },
  { slug: 'projector', mod: projector, chapter: 'optics-lens', latin: 'PROJECTOR' },
  { slug: 'magnifier', mod: magnifier, chapter: 'optics-lens', latin: 'MAGNIFIER' },
  { slug: 'eye', mod: eye, chapter: 'optics-lens', latin: 'THE EYE' },
  { slug: 'colormix', mod: colormix, chapter: 'optics-colour', latin: 'ADDITIVE COLOUR' },
  { slug: 'sound', mod: sound, chapter: 'sound', latin: 'PITCH & LOUDNESS' },
  { slug: 'vacuum', mod: vacuum, chapter: 'sound', latin: 'SOUND NEEDS MEDIUM' },
  { slug: 'melting', mod: melting, chapter: 'thermal', latin: 'MELTING CURVE' },
  { slug: 'boiling', mod: boiling, chapter: 'thermal', latin: 'BOILING POINT' },
  { slug: 'density', mod: density, chapter: 'pressure', latin: 'DENSITY ρ = m/V' },
  { slug: 'pressure', mod: pressure, chapter: 'pressure', latin: 'PRESSURE p = F/S' },
  { slug: 'liquid-pressure', mod: liquidPressure, chapter: 'pressure', latin: 'LIQUID p = ρgh' },
  { slug: 'buoyancy', mod: buoyancy, chapter: 'pressure', latin: 'BUOYANCY' },
  { slug: 'spring', mod: spring, chapter: 'machines', latin: "HOOKE'S LAW" },
  { slug: 'friction', mod: friction, chapter: 'machines', latin: 'FRICTION f = μN' },
  { slug: 'lever', mod: lever, chapter: 'machines', latin: 'LEVER F₁L₁ = F₂L₂' },
  { slug: 'pulley', mod: pulley, chapter: 'machines', latin: 'PULLEYS F = G/n' },
  { slug: 'pendulum', mod: pendulum, chapter: 'machines', latin: 'PENDULUM ENERGY' },
  { slug: 'circuit', mod: circuit, chapter: 'electricity', latin: 'SIMPLE CIRCUIT' },
  { slug: 'ohm', mod: ohm, chapter: 'electricity', latin: "OHM'S LAW" },
  { slug: 'electromagnet', mod: electromagnet, chapter: 'electricity', latin: 'ELECTROMAGNET' },
  { slug: 'induction', mod: induction, chapter: 'electricity', latin: 'INDUCTION' },
];

const $ = (id) => document.getElementById(id);
const nav = $('nav');
const sidebar = $('sidebar');
const backdrop = $('backdrop');
const menuBtn = $('menuBtn');
const controls = $('controls');
const teach = $('teach');
const stageEl = $('stage');
const hintEl = $('stageHint');
const stageLabel = $('stageLabel');
const sceneTitle = $('sceneTitle');
const sceneSub = $('sceneSub');
const eyebrow = $('eyebrow');
const resetBtn = $('resetBtn');
const fsBtn = $('fullscreenBtn');
const fsLabel = fsBtn.querySelector('span');
const mainEl = document.querySelector('.main');
const stage = new Stage($('sceneCanvas'));

let current = null;
let currentIndex = -1;
let cleanups = [];
let hintTimer = 0;
const navButtons = [];

const chapterOf = (id) => CHAPTERS.find((c) => c.id === id) || CHAPTERS[0];

/* ---------- 目录 ---------- */
for (const chapter of CHAPTERS) {
  const items = SCENES
    .map((scene, index) => ({ scene, index }))
    .filter(({ scene }) => scene.chapter === chapter.id);
  if (!items.length) continue;
  const head = el('div', 'nav-chapter');
  head.innerHTML = `
    <span class="chapter-idx">${chapter.numeral}</span>
    <span class="chapter-name">${chapter.name}</span>
    <span class="chapter-en">${chapter.en}</span>`;
  nav.appendChild(head);
  for (const { scene, index } of items) {
    const b = el('button', 'nav-item');
    b.type = 'button';
    b.innerHTML = `
      <span class="num">${String(index + 1).padStart(2, '0')}</span>
      <span class="nav-title">${scene.mod.title}</span>`;
    b.addEventListener('click', () => selectScene(index));
    nav.appendChild(b);
    navButtons[index] = b;
  }
}

/* ---------- 教学展签 ---------- */
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function renderTeach(meta) {
  teach.innerHTML = `
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3><span class="idx">I</span>实验原理<small>PRINCIPLE</small></h3></div>
      <div class="teach-body">${meta.principle}</div>
    </div>
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3><span class="idx">II</span>观察要点<small>OBSERVATION</small></h3></div>
      <div class="teach-body"><ul>${meta.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul></div>
    </div>
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3><span class="idx">III</span>课堂提问<small>INQUIRY</small></h3></div>
      <div class="teach-body"><ol>${meta.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ol></div>
    </div>`;
}

/* ---------- 场景切换 ---------- */
function selectScene(index, { push = true } = {}) {
  if (index < 0 || index >= SCENES.length) return;
  closeSidebar();
  if (index === currentIndex) return;

  for (const fn of cleanups.splice(0).reverse()) {
    try { fn(); } catch (err) { console.error(err); }
  }
  stage.setDraw(null);
  stage.onResizeCb = null;
  current = null;
  controls.innerHTML = '';
  teach.innerHTML = '';

  currentIndex = index;
  const scene = SCENES[index];
  const meta = scene.mod;
  const chapter = chapterOf(scene.chapter);
  const num = String(index + 1).padStart(2, '0');

  sceneTitle.textContent = meta.title;
  sceneSub.textContent = meta.subtitle;
  eyebrow.innerHTML = `
    <span>PLATE ${num}</span>
    <span class="dot-sep">·</span>
    <span>${scene.latin}</span>
    <span class="dot-sep">/</span>
    <span class="chapter">${chapter.numeral} · ${chapter.name}</span>`;
  stageLabel.textContent = `FIG. ${num} / ${scene.latin}`;
  document.title = `${meta.title} · 光实验室`;

  navButtons.forEach((b, i) => {
    if (!b) return;
    b.classList.toggle('active', i === index);
    if (i === index) {
      b.setAttribute('aria-current', 'page');
      b.scrollIntoView({ block: 'nearest' });
    } else {
      b.removeAttribute('aria-current');
    }
  });

  renderTeach(meta);

  controls.innerHTML = `<div class="console-head"><span>INSTRUMENT / 调节台</span><span>${num} · ${scene.latin}</span></div>`;

  try {
    current = meta.mount({
      stage,
      controls,
      onCleanup: (fn) => cleanups.push(fn),
    });
  } catch (err) {
    console.error(err);
    controls.appendChild(el('div', 'ctrl-card', '<p class="note">场景加载失败，请刷新页面重试。</p>'));
  }

  for (const node of [stageEl, controls]) {
    node.classList.remove('scene-enter');
    void node.offsetWidth;
    node.classList.add('scene-enter');
  }

  hintEl.textContent = meta.hint || '拖动画面中的控制点';
  hintEl.classList.remove('show');
  void hintEl.offsetWidth;
  hintEl.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.remove('show'), 7000);

  controls.scrollTop = 0;

  if (push) {
    history.replaceState(null, '', `#${scene.slug}`);
  } else if (location.hash !== `#${scene.slug}`) {
    history.replaceState(null, '', `#${scene.slug}`);
  }
}

/* ---------- 移动端目录 ---------- */
function openSidebar() {
  sidebar.classList.add('open');
  backdrop.classList.add('show');
}
function closeSidebar() {
  sidebar.classList.remove('open');
  backdrop.classList.remove('show');
}
menuBtn.addEventListener('click', () => {
  if (sidebar.classList.contains('open')) closeSidebar();
  else openSidebar();
});
backdrop.addEventListener('click', closeSidebar);

/* ---------- 全屏 ---------- */
function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.()?.catch?.(() => {});
  } else {
    mainEl.requestFullscreen?.()?.catch?.(() => {});
  }
}
fsBtn.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  fsLabel.textContent = document.fullscreenElement ? '退出全屏' : '全屏演示';
  setTimeout(() => stage.resize(), 80);
  setTimeout(() => stage.resize(), 320);
});
if (!mainEl.requestFullscreen) fsBtn.style.display = 'none';

resetBtn.addEventListener('click', () => {
  current?.reset?.();
});

/* ---------- 键盘 ---------- */
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    selectScene((currentIndex + 1) % SCENES.length);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    selectScene((currentIndex - 1 + SCENES.length) % SCENES.length);
  } else if (/^[1-9]$/.test(e.key)) {
    selectScene(Number(e.key) - 1);
  } else if (e.key === 'r' || e.key === 'R') {
    current?.reset?.();
  } else if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
  } else if (e.key === 'Escape') {
    closeSidebar();
  }
});

/* ---------- 路由 ---------- */
function indexFromHash() {
  const slug = location.hash.replace(/^#/, '');
  return SCENES.findIndex((s) => s.slug === slug);
}
window.addEventListener('hashchange', () => {
  const i = indexFromHash();
  if (i >= 0 && i !== currentIndex) selectScene(i, { push: false });
});

/* ---------- 启动 ---------- */
const initial = indexFromHash();
selectScene(initial >= 0 ? initial : 0, { push: false });
