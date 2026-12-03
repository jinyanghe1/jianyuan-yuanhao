import * as THREE from 'three';
import { scenes, people, terms } from './data.js';

const $ = id => document.getElementById(id);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const kindNames = { primary: '传世原典', artifact: '出土材料', author: '辛德勇观点', research: '后续研究', visual: '阅读设计' };
const actNames = ['读前准备', '上篇 · 武帝', '中篇 · 宣帝', '下篇 · 王莽'];
let sceneIndex = 0;
let stepIndex = 0;
let playing = false;
let speed = 1;
let playTimer = null;
let glossaryMode = 'people';

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function buildNavigation() {
  const select = $('chapter-select');
  let group = null;
  scenes.forEach((scene, index) => {
    if (!group || group.dataset.act !== String(scene.act)) {
      group = document.createElement('optgroup');
      group.label = actNames[scene.act];
      group.dataset.act = String(scene.act);
      select.appendChild(group);
    }
    const option = document.createElement('option');
    option.value = index;
    option.textContent = `${String(index + 1).padStart(2, '0')} · ${scene.title}`;
    group.appendChild(option);
  });
  select.addEventListener('change', () => goToScene(Number(select.value)));

  const grid = $('chapter-grid');
  scenes.forEach((scene, index) => {
    const button = document.createElement('button');
    button.className = 'chapter-card';
    button.type = 'button';
    button.dataset.index = index;
    button.innerHTML = `<small>${actNames[scene.act]} · ${scene.chapter}</small><strong>${escapeHtml(scene.title)}</strong><span>${escapeHtml(scene.question)}</span>`;
    button.addEventListener('click', () => {
      goToScene(index);
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    grid.appendChild(button);
  });
}

function renderNarration() {
  const scene = scenes[sceneIndex];
  $('narration').textContent = scene.narration[stepIndex];
  $('step-count').textContent = `${stepIndex + 1} / ${scene.narration.length}`;
  const globalStep = sceneIndex * 3 + stepIndex;
  $('progress').value = globalStep;
  $('time-label').textContent = `${String(sceneIndex + 1).padStart(2, '0')} / ${scenes.length}`;
  document.querySelectorAll('.chapter-card').forEach(card => card.classList.toggle('active', Number(card.dataset.index) === sceneIndex));
  try { history.replaceState(null, '', `#scene-${sceneIndex}`); } catch { /* file:// previews may restrict history updates. */ }
  if (three.ready) three.focus(false);
}

function renderScene(resetStep = true) {
  const scene = scenes[sceneIndex];
  if (resetStep) stepIndex = 0;
  $('act-badge').textContent = actNames[scene.act];
  $('book-location').textContent = scene.location;
  $('scene-title').textContent = scene.title;
  $('scene-question').textContent = scene.question;
  $('caption-index').textContent = String(sceneIndex + 1).padStart(2, '0');
  $('caption-text').textContent = scene.caption;
  $('takeaway').textContent = scene.takeaway;
  $('chapter-select').value = sceneIndex;
  $('source-count').textContent = scene.evidence.length;
  $('visual-kicker').textContent = `${scene.chapter}｜${scene.title}`;
  renderNarration();
  renderEvidence();
  renderFallback();
  if (three.ready) three.setScene(sceneIndex, resetStep);
}

function renderEvidence() {
  const list = $('evidence-list');
  list.replaceChildren();
  scenes[sceneIndex].evidence.forEach(item => {
    const card = document.createElement('article');
    card.className = `evidence-card ${item.kind}`;
    card.innerHTML = `
      <div class="evidence-meta"><span>${kindNames[item.kind]}</span><span>可回查</span></div>
      <h3>${escapeHtml(item.title)}</h3>
      <blockquote>${escapeHtml(item.excerpt)}</blockquote>
      <p>${escapeHtml(item.note)}</p>
      <p><strong>出处：</strong>${escapeHtml(item.citation)}</p>
      <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">打开来源</a>`;
    list.appendChild(card);
  });
}

function setEvidence(open) {
  $('evidence-panel').classList.toggle('open', open);
  $('evidence-panel').inert = !open;
}

function renderFallback() {
  const root = $('fallback');
  root.replaceChildren();
  scenes[sceneIndex].evidence.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'fallback-card';
    card.style.setProperty('--i', index);
    card.innerHTML = `<small>${kindNames[item.kind]}</small><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.excerpt)}<br>${escapeHtml(item.note)}</p>`;
    root.appendChild(card);
  });
}

function goToScene(index, keepStep = false) {
  sceneIndex = Math.max(0, Math.min(scenes.length - 1, index));
  clearTimer();
  renderScene(!keepStep);
  if (playing) scheduleNext();
}

function goToStep(globalStep) {
  const index = Math.max(0, Math.min(scenes.length - 1, Math.floor(globalStep / 3)));
  const step = Math.max(0, Math.min(2, globalStep % 3));
  clearTimer();
  sceneIndex = index;
  if (index !== Number($('chapter-select').value)) {
    stepIndex = step;
    renderScene(false);
  } else {
    stepIndex = step;
    renderNarration();
  }
  if (playing) scheduleNext();
}

function clearTimer() {
  if (playTimer) clearTimeout(playTimer);
  playTimer = null;
}

function scheduleNext() {
  clearTimer();
  if (!playing) return;
  playTimer = window.setTimeout(() => {
    if (stepIndex < 2) {
      stepIndex += 1;
      renderNarration();
      scheduleNext();
    } else if (sceneIndex < scenes.length - 1) {
      goToScene(sceneIndex + 1);
    } else {
      setPlaying(false);
    }
  }, 6900 / speed);
}

function setPlaying(value) {
  playing = value;
  clearTimer();
  $('play-icon').textContent = playing ? 'Ⅱ' : '▶';
  $('play-label').textContent = playing ? '暂停导览' : '自动播放';
  if (playing) scheduleNext();
}

function renderGlossary() {
  const data = glossaryMode === 'people' ? people : terms;
  const root = $('glossary-content');
  root.replaceChildren();
  data.forEach(([name, role, description]) => {
    const item = document.createElement('article');
    item.className = 'glossary-item';
    item.innerHTML = `<h3>${escapeHtml(name)}<small>${escapeHtml(role)}</small></h3><p>${escapeHtml(description)}</p>`;
    root.appendChild(item);
  });
  $('people-tab').setAttribute('aria-selected', String(glossaryMode === 'people'));
  $('terms-tab').setAttribute('aria-selected', String(glossaryMode === 'terms'));
}

const three = { ready: false };

function initThree() {
  const host = $('webgl');
  if (window.matchMedia('(max-width: 600px)').matches) {
    host.hidden = true;
    $('fallback').hidden = false;
    document.querySelector('.stage-help').textContent = '二维证据模式：小屏优先保证原文可读';
    document.querySelector('.camera-button').hidden = true;
    return;
  }
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0b1420, 24, 45);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const look = new THREE.Vector3();
    const lookGoal = new THREE.Vector3();
    const cameraFrom = new THREE.Vector3();
    const lookFrom = new THREE.Vector3();
    let tweenStart = 0;
    let tweenDuration = reduceMotion ? 0 : 1500;
    let userTheta = 0;
    let userPhi = 0;
    let userZoom = 1;
    let pointerDown = null;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pickables = [];
    const groups = [];
    const pulsing = [];
    const moving = [];
    const clock = new THREE.Clock();

    scene.add(new THREE.AmbientLight(0xa9bed0, 1.25));
    const key = new THREE.DirectionalLight(0xffe2ad, 3.3);
    key.position.set(-3, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x73a9c5, 2.1);
    rim.position.set(5, 3, -5);
    scene.add(rim);
    const warm = new THREE.PointLight(0xd7b56d, 24, 15, 2);
    warm.position.set(0, 3, 2);
    scene.add(warm);

    const grid = new THREE.GridHelper(72, 72, 0x7b6846, 0x243644);
    grid.position.y = -2.45;
    grid.material.transparent = true;
    grid.material.opacity = 0.28;
    scene.add(grid);

    const dustGeometry = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i += 1) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 60;
      dustPositions[i * 3 + 1] = Math.random() * 11 - 2;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 15;
    }
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: 0xd7b56d, size: 0.018, transparent: true, opacity: 0.32 }));
    scene.add(dust);

    const mats = {
      dark: new THREE.MeshStandardMaterial({ color: 0x152534, metalness: 0.25, roughness: 0.72 }),
      paper: new THREE.MeshStandardMaterial({ color: 0xe8ddc2, roughness: 0.86 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x80684b, roughness: 0.88 }),
      jade: new THREE.MeshStandardMaterial({ color: 0x4f8f80, metalness: 0.62, roughness: 0.4 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xd7b56d, metalness: 0.5, roughness: 0.38, emissive: 0x44300e, emissiveIntensity: 0.5 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x6f98b7, metalness: 0.3, roughness: 0.52 }),
      rose: new THREE.MeshStandardMaterial({ color: 0xb97870, roughness: 0.6 })
    };

    function textTexture(title, subtitle = '', accent = '#eee5cf', width = 640, height = 300) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#122232';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#6e6249';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, width - 16, height - 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.font = `500 ${Math.round(height * 0.17)}px "Songti SC", "Noto Serif SC", serif`;
      const lines = title.split('\n');
      lines.forEach((line, index) => ctx.fillText(line, width / 2, height * (lines.length > 1 ? 0.33 + index * 0.25 : 0.43)));
      if (subtitle) {
        ctx.fillStyle = '#a8b3ba';
        ctx.font = `400 ${Math.round(height * 0.075)}px "PingFang SC", sans-serif`;
        ctx.fillText(subtitle, width / 2, height * 0.84);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return texture;
    }

    function panel(group, title, subtitle, position, scale = 1, accent) {
      const texture = textTexture(title, subtitle, accent);
      const result = new THREE.Group();
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.28, 0.13), mats.dark);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.58, 1.16), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
      face.position.z = 0.071;
      result.add(back, face);
      result.position.set(...position);
      result.scale.setScalar(scale);
      result.traverse(child => { if (child.isMesh) child.userData.sceneIndex = groups.indexOf(group); });
      group.add(result);
      return result;
    }

    function label(group, text, position, color = '#eee5cf', scale = 1) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.font = '500 42px "Songti SC", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#08111c';
      ctx.shadowBlur = 12;
      ctx.fillStyle = color;
      ctx.fillText(text, 256, 64);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
      sprite.position.set(...position);
      sprite.scale.set(2.8 * scale, 0.7 * scale, 1);
      group.add(sprite);
      return sprite;
    }

    function line(group, from, to, color = 0xd7b56d, dashed = false) {
      const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...from), new THREE.Vector3(...to)]);
      const material = dashed
        ? new THREE.LineDashedMaterial({ color, transparent: true, opacity: 0.8, dashSize: 0.16, gapSize: 0.11 })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const result = new THREE.Line(geometry, material);
      if (dashed) result.computeLineDistances();
      group.add(result);
      return result;
    }

    function beacon(group, position = [0, -1.85, 0.5]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 10, 40), new THREE.MeshBasicMaterial({ color: 0xf0cf89, transparent: true, opacity: 0.85 }));
      ring.position.set(...position);
      ring.userData.sceneIndex = groups.indexOf(group);
      group.add(ring);
      pickables.push(ring);
      pulsing.push(ring);
      return ring;
    }

    function scroll(group, position, title = '传世文献') {
      const result = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.45, 0.08), mats.paper);
      result.add(body);
      [-1.2, 1.2].forEach(x => {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.75, 18), mats.wood);
        roll.rotation.z = Math.PI / 2;
        roll.position.x = x;
        result.add(roll);
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.25), new THREE.MeshBasicMaterial({ map: textTexture(title, '原典与后世整理分层阅读', '#26303a'), transparent: true }));
      face.position.z = 0.045;
      result.add(face);
      result.position.set(...position);
      group.add(result);
      return result;
    }

    function bronze(group, position) {
      const points = [
        new THREE.Vector2(0.38, -0.85), new THREE.Vector2(0.48, -0.62), new THREE.Vector2(0.72, -0.25),
        new THREE.Vector2(0.66, 0.38), new THREE.Vector2(0.42, 0.75), new THREE.Vector2(0.45, 0.9),
        new THREE.Vector2(0.55, 0.98), new THREE.Vector2(0.55, 1.08)
      ];
      const vessel = new THREE.Mesh(new THREE.LatheGeometry(points, 40), mats.jade);
      vessel.position.set(...position);
      group.add(vessel);
      const handles = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 28), mats.jade);
      handles.position.set(position[0], position[1] + 0.65, position[2]);
      handles.rotation.y = Math.PI / 2;
      group.add(handles);
      return vessel;
    }

    function slip(group, text, position, highlight = false) {
      const result = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.65, 0.09), highlight ? mats.gold : mats.wood);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = highlight ? '#d7b56d' : '#80684b';
      ctx.fillRect(0, 0, 128, 512);
      ctx.fillStyle = highlight ? '#17202a' : '#f1e7cf';
      ctx.font = '42px "Songti SC", serif';
      ctx.textAlign = 'center';
      [...text].forEach((char, index) => ctx.fillText(char, 64, 75 + index * 64));
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.55), new THREE.MeshBasicMaterial({ map: texture }));
      face.position.z = 0.051;
      result.add(body, face);
      result.position.set(...position);
      group.add(result);
      return result;
    }

    function buildVisual(scene, group) {
      if (scene.visual === 'concepts') {
        panel(group, '纪元', '从“元年”起算的一段时间', [-2.6, 0.8, 0], 0.9, '#8fb4d9');
        panel(group, '改元', '重新起算，不必然已有年号', [0, 1.25, 0], 0.9, '#d7b56d');
        panel(group, '年号', '给纪元起的专名', [2.6, 0.8, 0], 0.9, '#78b7a4');
        line(group, [-1.4, 0.8, 0], [-1.05, 1.1, 0], 0x8fb4d9);
        line(group, [1.05, 1.1, 0], [1.4, 0.8, 0], 0x8fb4d9);
      } else if (scene.visual === 'numbers') {
        ['一元', '二元', '三元', '四元', '五元', '六元'].forEach((text, index) => slip(group, text, [-2.5 + index, -0.15, 0], index < 4));
        panel(group, '后世年表', '建元 · 元光 · 元朔 · 元狩', [0, 2.25, -0.5], 0.85, '#d7b56d');
        [-2.5, -1.5, -0.5, 0.5].forEach(x => line(group, [x, 1.25, 0], [x * 0.55, 1.68, -0.45], 0xd7b56d, true));
      } else if (scene.visual === 'text') {
        scroll(group, [-1.6, 0.65, 0], '现存《史记》原文\n一元 · 二元 · 三元');
        panel(group, '元朔', '校勘方案补入的位置', [1.55, 1.05, 0], 0.9, '#d7b56d');
        const ghost = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.1, 0.25), new THREE.MeshBasicMaterial({ color: 0xd7b56d, wireframe: true, transparent: true, opacity: 0.45 }));
        ghost.position.set(1.55, 1.05, -0.15);
        group.add(ghost);
        line(group, [-0.3, 0.65, 0], [0.45, 1.05, 0], 0xd7b56d, true);
        label(group, '补文 ≠ 新发现原文', [0.4, -1.15, 0.4], '#d7b56d', 0.75);
      } else if (scene.visual === 'evidence') {
        bronze(group, [-2.15, -0.4, 0]);
        scroll(group, [0.1, 0.55, 0], '《史记》《汉书》\n版本互证');
        const inference = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), new THREE.MeshStandardMaterial({ color: 0xd7b56d, wireframe: true, emissive: 0x6d4e17, emissiveIntensity: 0.8 }));
        inference.position.set(2.25, 0.9, 0);
        group.add(inference);
        line(group, [-1.3, 0.25, 0], [-0.95, 0.55, 0], 0x78b7a4);
        line(group, [1.25, 0.55, 0], [1.65, 0.85, 0], 0xd7b56d, true);
        label(group, '器物', [-2.15, -1.5, 0], '#78b7a4', 0.7);
        label(group, '定位 · 范围 · 动机分别检验', [0.3, -1.5, 0], '#d7b56d', 0.68);
      } else if (scene.visual === 'calendar') {
        panel(group, '太初元年', '夏五月 · 一揽子改制', [0, 0.45, 0], 1.05, '#d7b56d');
        for (let index = 0; index < 12; index += 1) {
          const angle = index / 12 * Math.PI * 2;
          const block = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), index === 4 ? mats.gold : mats.blue);
          block.position.set(Math.cos(angle) * 2.45, Math.sin(angle) * 1.55, -0.4);
          group.add(block);
        }
        label(group, '正历 · 岁首 · 服色 · 官名 · 音律', [0, -1.65, 0.5], '#8fb4d9', 0.68);
        label(group, '六年 → 四年 → 后元', [0, 2.1, 0], '#d7b56d', 0.68);
      } else if (scene.visual === 'slips') {
        panel(group, '传世年表', '本始、地节等各四年', [0, 2.25, -0.7], 0.85, '#8fb4d9');
        ['本始\n元年', '本始\n二年', '本始\n三年', '本始\n四年', '本始\n五年', '本始\n六年'].forEach((text, index) => {
          slip(group, text.replace('\n', ''), [-2.5 + index, -0.15, 0], index >= 4);
        });
        label(group, '材料层：多出的纪年需要回到书写情境', [0.6, -1.65, 0.3], '#d7b56d', 0.66);
      } else if (scene.visual === 'route') {
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.8), new THREE.MeshStandardMaterial({ color: 0x182c38, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -1.25;
        group.add(floor);
        panel(group, '长安', '诏书发出', [-2.35, 0.1, 0], 0.72, '#d7b56d');
        panel(group, '敦煌', '悬泉 · 马圈湾', [2.25, 0.35, -1.05], 0.72, '#78b7a4');
        panel(group, '居延', '肩水金关', [1.55, -0.35, 1.65], 0.72, '#8fb4d9');
        line(group, [-1.25, 0, 0], [1.25, 0.3, -1], 0xd7b56d);
        line(group, [-1.25, 0, 0], [0.65, -0.35, 1.5], 0x8fb4d9);
        const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), mats.gold);
        pulse.position.set(-1.25, 0, 0);
        group.add(pulse);
        moving.push({ mesh: pulse, from: new THREE.Vector3(-1.25, 0, 0), to: new THREE.Vector3(1.25, 0.3, -1) });
        label(group, '时滞重要，却不是唯一解释', [0.35, -1.55, 0.5], '#d7958d', 0.72);
      } else if (scene.visual === 'rewrite') {
        panel(group, '本始五年', '材料中的纪年', [-1.45, -1.05, 0.2], 0.78, '#78b7a4');
        panel(group, '本始六年', '即作者所说的地节二年', [1.45, -1.05, 0.2], 0.78, '#78b7a4');
        panel(group, '地节元年', '追改解释层', [-1.45, 1.15, -0.2], 0.78, '#d7b56d');
        panel(group, '地节二年', '当年改称', [1.45, 1.15, -0.2], 0.78, '#d7b56d');
        line(group, [-1.45, -0.4, 0], [-1.45, 0.5, 0], 0xd7b56d, true);
        line(group, [1.45, -0.4, 0], [1.45, 0.5, 0], 0xd7b56d, true);
        label(group, '辛德勇：政治与纪年的解释链', [0, 2.25, 0], '#d7b56d', 0.72);
        label(group, '后续研究：继续检验追改机制', [0, -2.35, 0.4], '#d7958d', 0.66);
      } else if (scene.visual === 'compound') {
        panel(group, '始建国', '持续轨道（作者解释）', [0, 0.35, 0], 1.05, '#d7b56d');
        [1.65, 2.25].forEach((radius, index) => {
          const orbit = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.018, 8, 100), new THREE.MeshBasicMaterial({ color: index ? 0x8fb4d9 : 0x78b7a4, transparent: true, opacity: 0.7 }));
          orbit.position.set(0, 0.35, -0.25);
          group.add(orbit);
        });
        panel(group, '天凤', '次级节点', [2.2, 0.9, 0.25], 0.58, '#78b7a4');
        panel(group, '地皇', '次级节点', [-2.2, -0.2, 0.25], 0.58, '#8fb4d9');
        line(group, [1.35, 0.35, 0], [4.7, 0.35, 0], 0xd7b56d, true);
        label(group, '三万六千岁之历 · 檄文原文', [4.25, 1.25, 0], '#d7b56d', 0.68);
      } else if (scene.visual === 'scale') {
        bronze(group, [-1.75, -0.4, 0]);
        const mechanism = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.1, 12, 36), mats.rose);
        mechanism.rotation.x = Math.PI / 2;
        mechanism.position.set(1.75, 0.4, 0);
        group.add(mechanism);
        panel(group, '形制 · 铭文 · 纪年\n制度 · 同批材料', '每一项都只是证据链的一环', [0, 2, -0.2], 0.8, '#d7b56d');
        line(group, [-1.5, 0.55, 0], [-0.7, 1.5, 0], 0x78b7a4, true);
        line(group, [1.5, 0.85, 0], [0.7, 1.5, 0], 0xd7958d, true);
        label(group, '出土材料也需要接受检验', [0, -1.6, 0.4], '#d7b56d', 0.72);
      }
      beacon(group);
    }

    scenes.forEach((sceneData, index) => {
      const group = new THREE.Group();
      group.position.x = (index - 4.5) * 7;
      groups.push(group);
      scene.add(group);
      buildVisual(sceneData, group);
      group.visible = false;
    });

    function resize() {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    function focus(resetUser = true) {
      if (!three.ready) return;
      if (resetUser) {
        userTheta = 0;
        userPhi = 0;
        userZoom = 1;
      }
      const group = groups[sceneIndex];
      const wide = scenes[sceneIndex].visual === 'route';
      const fitHeight = (wide ? 5.4 : 4.7) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fitWidth = (wide ? 6.1 : 5.25) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      const radius = Math.max(9.2, fitHeight * 0.85, fitWidth * 0.58) * (1 - stepIndex * 0.045) * userZoom;
      const phi = Math.PI / 2 - 0.35 + userPhi;
      const target = new THREE.Vector3(group.position.x, 0.15, 0);
      const destination = target.clone().add(new THREE.Vector3().setFromSphericalCoords(radius, phi, userTheta));
      cameraFrom.copy(camera.position);
      lookFrom.copy(look);
      lookGoal.copy(target);
      camera.userData.destination = destination;
      tweenStart = performance.now();
      tweenDuration = reduceMotion ? 0 : 1450;
      if (!tweenDuration) {
        camera.position.copy(destination);
        look.copy(target);
      }
    }

    function setScene(index, resetUser = true) {
      groups.forEach((group, groupIndex) => { group.visible = Math.abs(groupIndex - index) <= 1; });
      warm.position.x = groups[index].position.x;
      focus(resetUser);
    }

    function animate() {
      const elapsed = clock.getElapsedTime();
      const progress = tweenDuration ? Math.min(1, (performance.now() - tweenStart) / tweenDuration) : 1;
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - ((-2 * progress + 2) ** 2) / 2;
      if (camera.userData.destination) {
        camera.position.lerpVectors(cameraFrom, camera.userData.destination, eased);
        look.lerpVectors(lookFrom, lookGoal, eased);
        camera.lookAt(look);
      }
      if (!reduceMotion) {
        pulsing.forEach((ring, index) => {
          ring.rotation.z = elapsed * 0.55 + index;
          ring.material.opacity = 0.62 + Math.sin(elapsed * 2.2 + index) * 0.25;
        });
        dust.rotation.y = elapsed * 0.005;
        moving.forEach(({ mesh, from, to }) => {
          const t = (Math.sin(elapsed * 0.65 - Math.PI / 2) + 1) / 2;
          mesh.position.lerpVectors(from, to, t);
        });
      }
      renderer.render(scene, camera);
      three.frame = requestAnimationFrame(animate);
    }

    host.addEventListener('pointerdown', event => {
      pointerDown = { x: event.clientX, y: event.clientY, theta: userTheta, phi: userPhi };
      host.setPointerCapture(event.pointerId);
    });
    host.addEventListener('pointermove', event => {
      if (!pointerDown) return;
      const dx = event.clientX - pointerDown.x;
      const dy = event.clientY - pointerDown.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        userTheta = pointerDown.theta - dx * 0.005;
        userPhi = Math.max(-0.45, Math.min(0.7, pointerDown.phi + dy * 0.003));
        focus(false);
        tweenDuration = 0;
      }
    });
    host.addEventListener('pointerup', event => {
      const wasClick = pointerDown && Math.abs(event.clientX - pointerDown.x) + Math.abs(event.clientY - pointerDown.y) < 5;
      pointerDown = null;
      if (!wasClick) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length) setEvidence(true);
    });
    host.addEventListener('wheel', event => {
      event.preventDefault();
      userZoom = Math.max(0.65, Math.min(1.8, userZoom + event.deltaY * 0.0008));
      focus(false);
      tweenDuration = 0;
    }, { passive: false });

    Object.assign(three, {
      ready: true,
      focus,
      setScene,
      reset: () => focus(true)
    });
    setScene(sceneIndex, true);
    animate();
  } catch (error) {
    console.warn('3D scene unavailable; using accessible 2D evidence view.', error);
    host.hidden = true;
    $('fallback').hidden = false;
    document.querySelector('.stage-help').textContent = '二维证据模式：所有原文与解释仍可阅读';
    document.querySelector('.camera-button').hidden = true;
  }
}

document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  goToScene(0);
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});
$('play-button').addEventListener('click', () => {
  if (!playing && sceneIndex === scenes.length - 1 && stepIndex === 2) goToScene(0);
  setPlaying(!playing);
});
$('prev-button').addEventListener('click', () => goToScene(sceneIndex - 1));
$('next-button').addEventListener('click', () => goToScene(sceneIndex + 1));
$('progress').addEventListener('input', event => goToStep(Number(event.target.value)));
$('speed').addEventListener('change', event => {
  speed = Number(event.target.value);
  if (playing) scheduleNext();
});
$('open-evidence').addEventListener('click', () => setEvidence(true));
$('source-button').addEventListener('click', () => setEvidence(true));
$('close-evidence').addEventListener('click', () => setEvidence(false));
$('reset-camera').addEventListener('click', () => three.reset?.());
$('glossary-button').addEventListener('click', () => {
  renderGlossary();
  $('glossary-dialog').showModal();
});
$('close-glossary').addEventListener('click', () => $('glossary-dialog').close());
$('people-tab').addEventListener('click', () => { glossaryMode = 'people'; renderGlossary(); });
$('terms-tab').addEventListener('click', () => { glossaryMode = 'terms'; renderGlossary(); });
$('glossary-dialog').addEventListener('click', event => { if (event.target === $('glossary-dialog')) $('glossary-dialog').close(); });
document.addEventListener('keydown', event => {
  if ($('glossary-dialog').open || ['INPUT', 'SELECT', 'BUTTON', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (event.key === 'ArrowRight') goToScene(sceneIndex + 1);
  if (event.key === 'ArrowLeft') goToScene(sceneIndex - 1);
  if (event.code === 'Space') { event.preventDefault(); $('play-button').click(); }
  if (event.key === 'Escape') setEvidence(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPlaying(false); });

buildNavigation();
renderGlossary();
const initial = Number(location.hash.match(/scene-(\d+)/)?.[1] || 0);
sceneIndex = Number.isInteger(initial) && initial >= 0 && initial < scenes.length ? initial : 0;
initThree();
renderScene();
