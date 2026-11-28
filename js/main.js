/* =========================================================
   光实验室 · 应用入口
   ========================================================= */
import { Stage, el } from './lib.js';
import reflection from './scenes/reflection.js';
import mirror from './scenes/mirror.js';
import refraction from './scenes/refraction.js';
import pinhole from './scenes/pinhole.js';
import shadow from './scenes/shadow.js';
import prism from './scenes/prism.js';
import lens from './scenes/lens.js';
import colormix from './scenes/colormix.js';

const SCENES = [
  { slug: 'reflection', mod: reflection },
  { slug: 'mirror', mod: mirror },
  { slug: 'refraction', mod: refraction },
  { slug: 'pinhole', mod: pinhole },
  { slug: 'shadow', mod: shadow },
  { slug: 'prism', mod: prism },
  { slug: 'lens', mod: lens },
  { slug: 'colormix', mod: colormix },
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

/* ---------- 侧栏 ---------- */
SCENES.forEach((scene, i) => {
  const b = el('button', 'nav-item');
  b.type = 'button';
  b.innerHTML = `
    <span class="num">${String(i + 1).padStart(2, '0')}</span>
    <span class="nav-body">
      <strong>${scene.mod.title}</strong>
      <small>${scene.mod.short}</small>
    </span>`;
  b.addEventListener('click', () => selectScene(i));
  nav.appendChild(b);
  navButtons.push(b);
});

/* ---------- 教学卡片 ---------- */
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function renderTeach(meta) {
  teach.innerHTML = `
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3>实验原理</h3></div>
      <div class="teach-body">${meta.principle}</div>
    </div>
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3>观察要点</h3></div>
      <div class="teach-body"><ul>${meta.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul></div>
    </div>
    <div class="teach-card">
      <div class="teach-head"><span class="dot"></span><h3>课堂提问</h3></div>
      <div class="teach-body"><ol>${meta.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ol></div>
    </div>`;
}

/* ---------- 场景切换 ---------- */
function selectScene(index, { push = true } = {}) {
  if (index < 0 || index >= SCENES.length) return;
  closeSidebar();
  if (index === currentIndex) return;

  // 清理上一个场景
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
  const num = String(index + 1).padStart(2, '0');

  sceneTitle.textContent = meta.title;
  sceneSub.textContent = meta.subtitle;
  eyebrow.innerHTML = `实验 ${num} <span>/</span> 光现象`;
  document.title = `${meta.title} · 光实验室`;

  navButtons.forEach((b, i) => {
    b.classList.toggle('active', i === index);
    if (i === index) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });

  renderTeach(meta);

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

  // 入场动画
  for (const node of [stageEl, controls]) {
    node.classList.remove('scene-enter');
    void node.offsetWidth;
    node.classList.add('scene-enter');
  }

  // 操作提示
  hintEl.textContent = meta.hint || '拖动画面中的发光控制点';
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

/* ---------- 移动端侧栏 ---------- */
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

/* ---------- 重置 ---------- */
resetBtn.addEventListener('click', () => {
  current?.reset?.();
});

/* ---------- 快捷键 ---------- */
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key >= '1' && e.key <= String(SCENES.length)) {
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
