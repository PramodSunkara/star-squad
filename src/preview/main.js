// Clickable design preview. Sample data only: no real names, nothing is saved.
import './style.css';
import { gsap } from 'gsap';
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS, SCENES } from './art.js';

const THEMES = [
  { id: 'cars', label: 'Cars' },
  { id: 'dinos', label: 'Dinosaurs' },
  { id: 'space', label: 'Space' },
  { id: 'animals', label: 'Animals' },
];
const ROUTINES = [
  { id: 'morning', label: 'Morning' },
  { id: 'afterschool', label: 'After school' },
  { id: 'bedtime', label: 'Bedtime' },
];
const LEVELS = [10, 25, 50, 100, 200];
const DEMO_TIMER_MS = 20_000; // every timer runs in 20 seconds here
const UNDO_MS = 5000;
const ALARM_URL = `${import.meta.env.BASE_URL}sounds/alarm-clock.mp3`;

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
const app = $('app');
const fx = $('fx');

function freshState() {
  const t = (id, name, icon, routine, minutes = 0, done = false) => ({ id, name, icon, routine, minutes, done });
  return {
    kid: 'big',
    screen: 'home',
    timer: null,
    kids: {
      big: {
        name: 'Alex',
        theme: 'space',
        stars: 21,
        shown: 21,
        tasks: [
          t('b1', 'Brush teeth', 'brush', 'morning', 0, true),
          t('b2', 'Get dressed', 'dress', 'morning', 0, true),
          t('b3', 'Pack bag', 'bag', 'morning'),
          t('b4', 'Homework', 'homework', 'afterschool', 30),
          t('b5', 'Read', 'read', 'afterschool', 20),
          t('b6', 'Tidy room', 'tidy', 'bedtime'),
          t('b7', 'Bath', 'bath', 'bedtime'),
          t('b8', 'Lights out', 'bed', 'bedtime'),
        ],
      },
      little: {
        name: 'Sam',
        theme: 'cars',
        stars: 7,
        shown: 7,
        tasks: [
          t('l1', 'Brush teeth', 'brush', 'morning', 2),
          t('l2', 'Get dressed', 'dress', 'morning'),
          t('l3', 'Breakfast', 'breakfast', 'morning'),
          t('l4', 'Tidy toys', 'tidy', 'bedtime'),
          t('l5', 'Bath', 'bath', 'bedtime'),
          t('l6', 'Bedtime', 'bed', 'bedtime'),
        ],
      },
    },
  };
}

let state = freshState();
let busy = false;
let burstRun = 0;
let riderAt = null; // where the progress rider last sat, so it can travel from there
let shownTheme = null;
let dial = null;
let undoTimer;
let noteTimer;

const kid = () => state.kids[state.kid];

/* ---------- tiny DOM helper ---------- */

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    // `art` takes only the fixed SVG strings from art.js, never anything a person typed.
    else if (key === 'art') el.insertAdjacentHTML('beforeend', value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter(Boolean));
  return el;
}

function transition(update) {
  if (!document.startViewTransition || reduce.matches) {
    update();
    return Promise.resolve();
  }
  return document.startViewTransition(update).finished.catch(() => {});
}

const centre = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/* ---------- preview bar ---------- */

function renderBar() {
  const bar = $('pv');
  bar.replaceChildren(
    h('span', { class: 'tag', text: 'Preview' }),
    ...THEMES.map((theme) =>
      h('button', {
        type: 'button',
        class: 'press',
        text: theme.label,
        'aria-pressed': String(kid().theme === theme.id),
        onclick: () => {
          if (kid().theme === theme.id) return;
          kid().theme = theme.id;
          transition(renderAll);
        },
      }),
    ),
    h('span', { class: 'gap' }),
    h('button', { type: 'button', class: 'press', text: 'Font and colours', onclick: openNotes }),
    h('button', {
      type: 'button',
      class: 'press',
      text: 'Start over',
      onclick: () => {
        stopAlarm();
        hideUndo();
        burstRun += 1;
        fx.replaceChildren();
        state = freshState();
        riderAt = null;
        transition(renderAll);
      },
    }),
  );
}

/* ---------- top bar ---------- */

function levelOf(stars) {
  const passed = LEVELS.filter((n) => stars >= n).length;
  const from = passed ? LEVELS[passed - 1] : 0;
  const to = LEVELS[passed] ?? from + 150;
  return { level: passed + 1, part: (stars - from) / (to - from) };
}

function renderTop() {
  const k = kid();
  const { level, part } = levelOf(k.shown);
  const fill = h('i');
  fill.style.transform = `scaleX(${Math.max(0.04, part)})`;
  $('top').replaceChildren(
    h(
      'div',
      { class: 'who' },
      ...Object.entries(state.kids).map(([id, who]) =>
        h(
          'button',
          {
            type: 'button',
            class: 'press',
            'aria-pressed': String(state.kid === id),
            onclick: () => switchKid(id),
          },
          h('span', { class: 'emblem', art: EMBLEMS[who.theme] }),
          h('span', { text: who.name }),
        ),
      ),
    ),
    h(
      'div',
      { class: 'score', 'aria-label': `${k.shown} stars, level ${level}` },
      h('span', { class: 'count', id: 'count', art: UI.star }, h('span', { id: 'count-n', text: String(k.shown) })),
      h('span', { class: 'level' }, h('span', { text: `Level ${level}` }), h('span', { class: 'bar' }, fill)),
    ),
    h('button', {
      type: 'button',
      class: 'parent press',
      'aria-label': 'Parents',
      art: UI.lock,
      onclick: () => note('Parent area comes later'),
    }),
  );
}

function switchKid(id) {
  if (state.kid === id) return;
  stopAlarm();
  hideUndo();
  state.kid = id;
  state.screen = 'home';
  state.timer = null;
  riderAt = null;
  transition(renderAll);
}

/* ---------- home ---------- */

function buildStrip(k, routineId) {
  const tasks = k.tasks.filter((task) => task.routine === routineId);
  const doneCount = tasks.filter((task) => task.done).length;
  const strip = h('div', { class: 'strip', 'aria-label': `${doneCount} of ${tasks.length} done` });
  tasks.forEach((task, i) => {
    strip.append(h('span', i < doneCount ? { class: 'stop', art: UI.star } : { class: 'stop' }, i < doneCount ? null : h('i')));
  });
  strip.append(h('span', { class: 'stop goal', art: UI.starOff }));
  strip.append(h('span', { class: 'rider', art: EMBLEMS[k.theme] }));
  strip.dataset.at = String(doneCount);
  return strip;
}

function placeRider(animate) {
  const strip = $('main').querySelector('.strip');
  if (!strip) return;
  const stop = strip.querySelectorAll('.stop')[Number(strip.dataset.at)];
  const rider = strip.querySelector('.rider');
  const x = stop.offsetLeft + stop.offsetWidth / 2;
  if (animate && riderAt != null && riderAt !== x && !reduce.matches) {
    gsap.fromTo(rider, { x: riderAt }, { x, duration: 0.7, ease: 'back.out(1.4)' });
  } else {
    gsap.set(rider, { x });
  }
  riderAt = x;
}

function buildCard(task, isNext) {
  const little = state.kid === 'little';
  const wrap = h('div', { class: `swipe ${isNext ? 'next' : 'tile'}`, dataset: { id: task.id } });
  const pic = h('div', { class: `pic${isNext ? ' vt-pic' : ''}`, art: ICONS[task.icon] });
  const minutes = task.minutes ? h('span', { class: 'chip', art: UI.clock }, `${task.minutes} min`) : null;
  const check = h('button', {
    type: 'button',
    class: 'check press',
    'aria-label': `Done: ${task.name}`,
    art: UI.check,
    onclick: () => completeTask(task, wrap),
  });

  let card;
  if (isNext) {
    const start = task.minutes
      ? h('button', { type: 'button', class: 'start press', art: little ? UI.play : UI.clock, onclick: () => startTimer(task) }, 'Start')
      : null;
    card = h(
      'div',
      { class: 'card' },
      pic,
      h(
        'div',
        { class: 'info' },
        h('div', { class: 'words' }, h('span', { class: 'tag', text: 'Next' }), h('p', { class: 'name', text: task.name }), minutes),
        h('div', { class: 'acts' }, start, check),
      ),
    );
  } else {
    card = h('div', { class: 'card' }, pic, h('div', { class: 'words' }, h('p', { class: 'name', text: task.name }), minutes), check);
  }

  wrap.append(h('div', { class: 'under', art: UI.check }), card);
  makeSwipeable(wrap, card, task);
  return wrap;
}

function buildHome() {
  const k = kid();
  const pending = k.tasks.filter((task) => !task.done);
  const next = pending[0];
  const rest = pending.slice(1);
  const main = h('main', { id: 'main', class: `home${rest.length ? '' : ' solo'}` });

  if (next) {
    const routine = ROUTINES.find((r) => r.id === next.routine);
    main.append(
      h(
        'section',
        { class: 'now' },
        h('div', { class: 'routine' }, h('h2', { art: ROUTINE_ICONS[routine.id] }, routine.label), buildStrip(k, routine.id)),
        buildCard(next, true),
      ),
    );
  } else {
    main.append(
      h(
        'section',
        { class: 'now solo' },
        h('div', { class: 'swipe next alldone' }, h('div', { class: 'card' }, h('span', { art: UI.star }), h('p', { text: 'All done!' }))),
      ),
    );
  }

  if (rest.length) {
    const later = h('section', { class: 'later' });
    for (const routine of ROUTINES) {
      const tasks = rest.filter((task) => task.routine === routine.id);
      if (!tasks.length) continue;
      later.append(
        h(
          'div',
          { class: 'group' },
          h('h3', { art: ROUTINE_ICONS[routine.id] }, routine.label),
          h('div', { class: 'tiles' }, ...tasks.map((task) => buildCard(task, false))),
        ),
      );
    }
    main.append(later);
  }
  return main;
}

/* ---------- swipe a card away ---------- */

function makeSwipeable(wrap, card, task) {
  const under = wrap.querySelector('.under');
  let pointer = null;
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let lastX = 0;
  let lastT = 0;
  let speed = 0;
  let decided = false;
  let dragging = false;

  card.addEventListener('pointerdown', (e) => {
    if (busy || e.target.closest('button')) return;
    pointer = e.pointerId;
    startX = lastX = e.clientX;
    startY = e.clientY;
    lastT = e.timeStamp;
    dx = 0;
    speed = 0;
    decided = false;
    dragging = false;
  });

  card.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const mx = e.clientX - startX;
    const my = e.clientY - startY;
    if (!decided) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      decided = true;
      dragging = Math.abs(mx) > Math.abs(my);
      if (dragging) {
        card.setPointerCapture(pointer);
        gsap.killTweensOf(card);
      }
    }
    if (!dragging) return;
    // Follows the finger to the right. To the left it resists, so a card cannot be lost by mistake.
    dx = mx > 0 ? mx : mx * 0.2;
    speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT);
    lastX = e.clientX;
    lastT = e.timeStamp;
    gsap.set(card, { x: dx, rotation: dx / 45 });
    gsap.set(under, { opacity: Math.min(1, Math.max(0, dx / 110)) });
  });

  const release = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (!dragging) {
      if (!decided && e.type === 'pointerup' && state.kid === 'little' && e.target.closest('.pic') && !reduce.matches) {
        // Little brother taps a picture: it answers. The spoken task name goes here once the voice is chosen.
        gsap.fromTo(e.target.closest('.pic'), { scale: 0.92 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
      }
      return;
    }
    dragging = false;
    const far = dx > card.offsetWidth * 0.35;
    const flick = speed > 0.6 && dx > 40;
    if (e.type === 'pointerup' && (far || flick)) {
      completeTask(task, wrap, { speed });
    } else {
      gsap.to(card, { x: 0, rotation: 0, duration: 0.55, ease: 'back.out(1.7)' });
      gsap.to(under, { opacity: 0, duration: 0.2 });
    }
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}

function cardRects() {
  const map = new Map();
  for (const el of $('main').querySelectorAll('.swipe[data-id]')) {
    const r = el.getBoundingClientRect();
    map.set(el.dataset.id, { left: r.left, top: r.top, next: el.classList.contains('next') });
  }
  return map;
}

// After the list changes, cards slide from where they were to where they are now.
function settle(before) {
  if (reduce.matches) return;
  for (const el of $('main').querySelectorAll('.swipe[data-id]')) {
    const was = before.get(el.dataset.id);
    const isNext = el.classList.contains('next');
    if (!was || was.next !== isNext) {
      gsap.from(el, { opacity: 0, scale: 0.95, duration: 0.35, ease: 'power4.out', clearProps: 'transform,opacity' });
      continue;
    }
    const r = el.getBoundingClientRect();
    const x = was.left - r.left;
    const y = was.top - r.top;
    if (x || y) gsap.from(el, { x, y, duration: 0.45, ease: 'power4.out', clearProps: 'transform' });
  }
}

async function completeTask(task, wrap, { speed = 0 } = {}) {
  if (busy || task.done) return;
  busy = true;
  hideUndo();
  const card = wrap.querySelector('.card');
  const from = centre(wrap.querySelector('.check'));
  const before = cardRects();
  before.delete(task.id);
  if (!reduce.matches) {
    gsap.to(wrap.querySelector('.under'), { opacity: 1, duration: 0.12 });
    await gsap.to(card, {
      x: wrap.offsetWidth * 1.2,
      rotation: 9,
      opacity: 0,
      duration: speed > 1 ? 0.22 : 0.32,
      ease: 'power2.out',
    });
  }
  const k = kid();
  task.done = true;
  k.stars += 1;
  renderMain(true);
  settle(before);
  burst(from, 1);
  showUndo(task, 1);
  busy = false;
}

/* ---------- stars ---------- */

function setShown(k) {
  if (k !== kid()) return;
  const { level, part } = levelOf(k.shown);
  $('count-n').textContent = String(k.shown);
  const score = $('top').querySelector('.score');
  score.setAttribute('aria-label', `${k.shown} stars, level ${level}`);
  score.querySelector('.level span').textContent = `Level ${level}`;
  gsap.to(score.querySelector('.bar i'), { scaleX: Math.max(0.04, part), duration: 0.4, ease: 'power4.out' });
}

function burst(from, earned) {
  const k = kid();
  const run = (burstRun += 1);
  const land = () => {
    if (run !== burstRun) return;
    k.shown = Math.min(k.stars, k.shown + 1);
    setShown(k);
    if (!reduce.matches) gsap.fromTo($('count'), { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  };
  if (reduce.matches) {
    k.shown = k.stars;
    setShown(k);
    return;
  }

  const box = app.getBoundingClientRect();
  const ox = from.x - box.left;
  const oy = from.y - box.top;
  const to = centre($('count').querySelector('svg'));
  const little = state.kid === 'little';
  const total = little ? 16 : 11;

  for (let i = 0; i < total; i += 1) {
    const flies = i < earned;
    const size = flies ? 52 : 22 + Math.random() * 22;
    const bit = h('span', { class: 'bit', art: UI.star });
    bit.style.width = `${size}px`;
    bit.style.height = `${size}px`;
    fx.append(bit);
    const angle = (i / total) * Math.PI * 2 + Math.random() * 0.5;
    const reach = (little ? 110 : 80) + Math.random() * (little ? 150 : 110);
    const sx = ox + Math.cos(angle) * reach;
    const sy = oy + Math.sin(angle) * reach;
    const tl = gsap.timeline({ onComplete: () => bit.remove() });
    tl.fromTo(
      bit,
      { x: ox, y: oy, xPercent: -50, yPercent: -50, scale: 0.4, opacity: 0, rotation: Math.random() * 90 - 45 },
      { x: sx, y: sy, scale: 1, opacity: 1, rotation: Math.random() * 180 - 90, duration: 0.5, ease: 'power3.out' },
    );
    if (flies) {
      tl.to(bit, {
        x: to.x - box.left,
        y: to.y - box.top,
        scale: 0.75,
        rotation: 0,
        duration: 0.6,
        ease: 'power2.inOut',
        delay: 0.12 + i * 0.12,
        onComplete: land,
      });
    } else {
      tl.to(bit, { opacity: 0, scale: 0.5, duration: 0.3, delay: 0.1 + Math.random() * 0.15 });
    }
  }
}

/* ---------- undo and notes ---------- */

function showUndo(task, earned) {
  const pill = $('undo');
  const k = kid();
  pill.replaceChildren();
  pill.insertAdjacentHTML('beforeend', UI.undo);
  pill.append('Undo');
  pill.onclick = () => {
    hideUndo();
    burstRun += 1;
    fx.replaceChildren();
    task.done = false;
    k.stars -= earned;
    k.shown = k.stars;
    const before = cardRects();
    renderTop();
    renderMain(true);
    settle(before);
  };
  const box = app.getBoundingClientRect();
  const spot = ($('main').querySelector('.now .swipe') ?? $('main')).getBoundingClientRect();
  pill.style.top = `${spot.top - box.top + 16}px`;
  pill.style.right = `${box.right - spot.right + 16}px`;
  pill.classList.add('show');
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, UNDO_MS);
}

function hideUndo() {
  clearTimeout(undoTimer);
  $('undo').classList.remove('show');
  $('undo').onclick = null;
}

function note(text) {
  const el = $('note');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- timer ---------- */

let audio = null;
let alarmBuffer = null;
let alarmSource = null;

// Plays the real alarm clip that passed on the iPad (decoded once, then looped).
async function readyAlarm() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    await audio.resume();
    if (!alarmBuffer) {
      const res = await fetch(ALARM_URL);
      alarmBuffer = await audio.decodeAudioData(await res.arrayBuffer());
    }
  } catch {
    /* no sound in this preview if the clip cannot load */
  }
}

async function ring() {
  if (!audio || !alarmBuffer || alarmSource) return;
  if (audio.state !== 'running') await audio.resume().catch(() => {});
  alarmSource = audio.createBufferSource();
  alarmSource.buffer = alarmBuffer;
  alarmSource.loop = true;
  alarmSource.connect(audio.destination);
  alarmSource.start();
}

function stopAlarm() {
  if (!alarmSource) return;
  try {
    alarmSource.stop();
  } catch {
    /* already stopped */
  }
  alarmSource = null;
}

function startTimer(task) {
  if (busy) return;
  hideUndo();
  readyAlarm();
  state.timer = { taskId: task.id, minutes: task.minutes, total: DEMO_TIMER_MS, endsAt: Date.now() + DEMO_TIMER_MS, ended: false };
  state.screen = 'timer';
  transition(renderAll);
  note('Preview: the timer runs in 20 seconds');
}

function leaveTimer() {
  stopAlarm();
  state.timer = null;
  state.screen = 'home';
}

function buildTimer() {
  const k = kid();
  const task = k.tasks.find((item) => item.id === state.timer.taskId);
  const little = state.kid === 'little';
  const right = h('i');
  const left = h('i');
  const label = little ? null : h('p', { class: 'left' });
  const back = h('div', { class: 'sheet-back' });
  const sheet = h(
    'div',
    { class: 'sheet', role: 'dialog', 'aria-label': 'Did you finish?' },
    h('h2', { text: 'Did you finish?' }),
    h(
      'div',
      { class: 'row' },
      h('button', { type: 'button', class: 'done-btn press', art: UI.check, onclick: () => finishFromTimer(false) }, 'Yes'),
      ...[10, 15, 30].map((n) => h('button', { type: 'button', class: 'more press', text: `+${n} min`, onclick: () => extend(n) })),
    ),
  );
  dial = {
    right: gsap.quickSetter(right, 'rotation', 'deg'),
    left: gsap.quickSetter(left, 'rotation', 'deg'),
    rightEl: right,
    leftEl: left,
    stage: null,
    label,
    shown: null,
    sheet,
    back,
  };
  return h(
    'main',
    { id: 'main', class: 'timer' },
    h(
      'div',
      { class: 'dial-wrap' },
      h(
        'div',
        { class: 'dial' },
        h('div', { class: 'sector' }, h('div', { class: 'half right' }, right), h('div', { class: 'half left' }, left)),
        h('div', { class: 'hub vt-pic', art: ICONS[task.icon] }),
      ),
    ),
    h(
      'div',
      { class: 't-side' },
      h('button', {
        type: 'button',
        class: 'back press',
        'aria-label': 'Back',
        art: UI.back,
        onclick: () => {
          leaveTimer();
          transition(renderAll);
        },
      }),
      h('p', { class: 'name', text: task.name }),
      label,
      h('button', { type: 'button', class: 'done-btn press', art: UI.check, onclick: () => finishFromTimer(true) }, 'Done'),
    ),
    back,
    sheet,
  );
}

function tick() {
  const t = state.timer;
  if (!t || state.screen !== 'timer' || !dial) return;
  const p = Math.min(1, Math.max(0, 1 - (t.endsAt - Date.now()) / t.total));
  dial.right(-180 + 360 * Math.min(p, 0.5));
  dial.left(-180 + 360 * Math.max(p - 0.5, 0));
  const stage = p <= 0 ? 0 : p <= 0.5 ? 1 : 2;
  if (stage !== dial.stage) {
    dial.stage = stage;
    dial.rightEl.style.opacity = stage >= 1 ? '1' : '0';
    dial.leftEl.style.opacity = stage >= 2 ? '1' : '0';
  }
  if (dial.label) {
    const text = p >= 1 ? 'Time is up' : `${Math.max(1, Math.ceil((1 - p) * t.minutes))} min left`;
    if (text !== dial.shown) {
      dial.shown = text;
      dial.label.textContent = text;
    }
  }
  if (p >= 1 && !t.ended) {
    t.ended = true;
    ring();
    dial.sheet.classList.add('open');
    dial.back.classList.add('open');
  }
}
gsap.ticker.add(tick);

function extend(minutes) {
  const t = state.timer;
  stopAlarm();
  t.minutes = minutes;
  t.total = minutes * 800; // +10 runs 8 seconds here, +30 runs 24
  t.endsAt = Date.now() + t.total;
  t.ended = false;
  dial.sheet.classList.remove('open');
  dial.back.classList.remove('open');
}

async function finishFromTimer(early) {
  if (busy) return;
  const t = state.timer;
  if (!t) return;
  busy = true;
  const k = kid();
  const task = k.tasks.find((item) => item.id === t.taskId);
  // Finishing before the timer ends earns the on-time bonus star.
  const earned = early && !t.ended ? 2 : 1;
  leaveTimer();
  task.done = true;
  k.stars += earned;
  await transition(renderAll);
  burst(centre($('main').querySelector('.now')), earned);
  showUndo(task, earned);
  busy = false;
}

/* ---------- font and colour panel ---------- */

function openNotes() {
  const css = getComputedStyle(document.body);
  const swatch = (label, value, light) => {
    const el = h('div', { class: 'sw', text: label });
    el.style.background = value;
    el.style.color = light ? '#ffffff' : css.getPropertyValue('--ink');
    return el;
  };
  const v = (name) => css.getPropertyValue(name).trim();
  const panel = h(
    'div',
    { class: 'notes', id: 'notes' },
    h('h2', { text: 'Font' }),
    h('p', { class: 'big', text: 'Star Squad 123' }),
    h('p', { class: 'mid', text: 'Brush teeth. Pack bag. Lights out.' }),
    h('p', { class: 'small', text: 'SF Rounded. It is built into the iPad, so nothing is downloaded.' }),
    h('h2', { text: `Colours: ${THEMES.find((theme) => theme.id === kid().theme).label}` }),
    h(
      'div',
      { class: 'swatches' },
      swatch('Words', v('--ink'), true),
      swatch('Buttons', v('--primary'), true),
      swatch('Timer', v('--disc'), true),
      swatch('Picture tile', v('--soft')),
      swatch('Sky', v('--sky2')),
      swatch('Star', v('--star')),
    ),
    h('button', { type: 'button', class: 'close press', text: 'Close', onclick: () => panel.remove() }),
  );
  $('notes')?.remove();
  app.append(panel);
}

/* ---------- render ---------- */

function renderMain(travel = false) {
  const fresh = state.screen === 'timer' ? buildTimer() : buildHome();
  if (state.screen !== 'timer') dial = null;
  $('main').replaceWith(fresh);
  placeRider(travel);
}

function renderAll() {
  const k = kid();
  document.body.dataset.theme = k.theme;
  document.body.dataset.kid = state.kid;
  if (shownTheme !== k.theme) {
    shownTheme = k.theme;
    const scene = $('scene');
    scene.replaceChildren();
    scene.insertAdjacentHTML('beforeend', SCENES[k.theme]);
  }
  $('notes')?.remove();
  renderBar();
  renderTop();
  renderMain(false);
}

window.addEventListener('resize', () => placeRider(false));
renderAll();
