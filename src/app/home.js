// The home screen: who is playing, today's tasks with one big Next card, things to add, what is done,
// stars, confetti and undo.
import { gsap } from 'gsap';
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS } from '../ui/art.js';
import { $, h, reduce, centre } from '../ui/dom.js';
import * as sound from './sound.js';
import { ROUTINES, tasksFor, isDone, levelOf, starsFor, complete, undoComplete, addTask, removeTask } from './model.js';
import { PRESETS } from './presets.js';

const IDEAS_MAX = 6; // ready-made tasks offered on the home screen at once

const UNDO_MS = 5000;

let ctx;
let busy = false;
let burstRun = 0;
let riderAt = null; // where the progress rider last sat, so it can travel from there
let undoTimer;
const shown = {}; // the star count on screen, which trails the real one while a star is flying

export function init(context) {
  ctx = context;
  reset();
  window.addEventListener('resize', () => placeRider(false));
}

const kid = () => ctx.state.kids[ctx.state.active];

// Clears anything in flight. Called when leaving the home screen or changing child.
export function reset() {
  hideUndo();
  burstRun += 1;
  gsap.killTweensOf([...$('fx').children]);
  $('fx').replaceChildren();
  for (const [id, who] of Object.entries(ctx.state.kids)) shown[id] = who.stars;
  riderAt = null;
}

// The count on screen for one child catches up with his real stars, with no animation.
export function sync(id) {
  shown[id] = ctx.state.kids[id].stars;
}

// Before a celebration: the count on screen waits at the old number until the stars land.
export function holdBack(id, earned) {
  shown[id] = ctx.state.kids[id].stars - earned;
}

// After a task was finished somewhere else (the timer): stars fly, confetti falls, Undo is offered.
export function celebrate(task, earned, day) {
  burst(centre($('main').querySelector('.now .swipe') ?? $('main')), earned);
  confetti();
  showUndo(() => undoComplete(ctx.state, task, day));
}

/* ---------- top bar ---------- */

export function renderTop() {
  const { state } = ctx;
  const count = shown[state.active];
  const { level, part } = levelOf(count, state.settings);
  const fill = h('i');
  fill.style.transform = `scaleX(${Math.max(0.04, part)})`;
  $('top').replaceChildren(
    h(
      'div',
      { class: 'who' },
      ...Object.entries(state.kids).map(([id, who]) =>
        h(
          'button',
          { type: 'button', class: 'press', dataset: { sound: 'none' }, 'aria-pressed': String(state.active === id), onclick: () => switchKid(id) },
          h('span', { class: 'emblem', art: EMBLEMS[who.theme] }),
          h('span', { class: 'label', text: who.name }),
          state.timers[id] ? h('span', { class: 'ticking', role: 'img', 'aria-label': 'Timer running', art: UI.clock }) : null,
        ),
      ),
    ),
    h(
      'div',
      { class: 'score', 'aria-label': `${count} stars, level ${level}` },
      h('span', { class: 'count', id: 'count', art: UI.star }, h('span', { id: 'count-n', text: String(count) })),
      h('span', { class: 'level' }, h('span', { text: `Level ${level}` }), h('span', { class: 'bar' }, fill)),
    ),
    h('button', { type: 'button', class: 'parent press', 'aria-label': 'Add a task', art: UI.plus, onclick: () => !busy && ctx.go('add') }),
    h('button', { type: 'button', class: 'parent press', 'aria-label': 'Parents', art: UI.lock, onclick: () => !busy && ctx.go('gate') }),
  );
}

function switchKid(id) {
  if (busy || ctx.state.active === id) return;
  sound.play('switch');
  ctx.state.active = id;
  ctx.save();
  ctx.go('home');
}

/* ---------- home ---------- */

function buildStrip(tasks) {
  const doneCount = tasks.filter((task) => isDone(ctx.state, task, ctx.today)).length;
  const strip = h('div', { class: 'strip', 'aria-label': `${doneCount} of ${tasks.length} done` });
  tasks.forEach((task, i) => {
    strip.append(h('span', i < doneCount ? { class: 'stop', art: UI.star } : { class: 'stop' }, i < doneCount ? null : h('i')));
  });
  strip.append(h('span', { class: 'stop goal', art: UI.starOff }));
  strip.append(h('span', { class: 'rider', art: EMBLEMS[kid().theme] }));
  strip.dataset.at = String(doneCount);
  return strip;
}

export function placeRider(animate) {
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
  const little = ctx.state.active === 'little';
  const wrap = h('div', { class: `swipe ${isNext ? 'next' : 'tile'}`, dataset: { id: task.id } });
  const pic = h('div', { class: `pic${isNext ? ' vt-pic' : ''}`, art: ICONS[task.icon] ?? ICONS.other });
  const worth = starsFor(ctx.state, task);
  const chips =
    task.minutes || worth > 1
      ? h(
          'div',
          { class: 'chips' },
          task.minutes ? h('span', { class: 'chip', art: UI.clock }, `${task.minutes} min`) : null,
          worth > 1 ? h('span', { class: 'chip', 'aria-label': `${worth} stars`, art: UI.star }, String(worth)) : null,
        )
      : null;
  const check = h('button', {
    type: 'button',
    class: 'check press',
    dataset: { sound: 'none' },
    'aria-label': `Done: ${task.name}`,
    art: UI.check,
    onclick: () => completeTask(task, wrap),
  });

  let card;
  if (isNext) {
    const start = task.minutes
      ? h('button', { type: 'button', class: 'start press', art: little ? UI.play : UI.clock, onclick: () => !busy && ctx.startTimer(task) }, 'Start')
      : null;
    card = h(
      'div',
      { class: 'card' },
      pic,
      h(
        'div',
        { class: 'info' },
        h('div', { class: 'words' }, h('span', { class: 'tag', text: 'Next' }), h('p', { class: 'name', text: task.name }), chips),
        h('div', { class: 'acts' }, start, check),
      ),
    );
  } else {
    card = h('div', { class: 'card' }, pic, h('div', { class: 'words' }, h('p', { class: 'name', text: task.name }), chips), check);
  }

  wrap.append(h('div', { class: 'under', art: UI.check }), card);
  makeSwipeable(wrap, card, task);
  return wrap;
}

// Things to add, under the tasks still to do: a whole routine in one tap, or one ready-made task.
function buildMore() {
  const { state } = ctx;
  const have = new Set(state.tasks.filter((task) => task.kid === state.active).map((task) => task.preset));
  const missing = PRESETS.filter((preset) => !have.has(preset.preset));
  const sets = ROUTINES.map((routine) => ({ routine, presets: missing.filter((preset) => preset.routine === routine.id) })).filter(
    (set) => set.presets.length,
  );
  const groups = [];
  if (sets.length) {
    groups.push(
      h(
        'div',
        { class: 'group' },
        h('h3', { art: UI.plus }, 'Add a routine'),
        h(
          'div',
          { class: 'sets' },
          ...sets.map(({ routine, presets }) =>
            h(
              'button',
              {
                type: 'button',
                class: 'set press',
                'aria-label': `Add the ${routine.label} routine: ${presets.length} ${presets.length === 1 ? 'task' : 'tasks'}`,
                art: ROUTINE_ICONS[routine.id],
                onclick: () => addSet(presets),
              },
              h('span', { text: routine.label }),
              h('span', { class: 'n', text: `+${presets.length}` }),
            ),
          ),
        ),
      ),
    );
  }
  groups.push(
    h(
      'div',
      { class: 'group' },
      h('h3', { art: UI.plus }, 'Add a task'),
      h(
        'div',
        { class: 'ideas' },
        ...missing.slice(0, IDEAS_MAX).map((preset) =>
          h(
            'button',
            { type: 'button', class: 'idea press', onclick: () => openAdd(preset.preset) },
            h('span', { class: 'pic', art: ICONS[preset.icon] }),
            h('span', { class: 'name', text: preset.name }),
          ),
        ),
        h(
          'button',
          { type: 'button', class: 'idea press', onclick: () => openAdd(null) },
          h('span', { class: 'pic', art: ICONS.other }),
          h('span', { class: 'name', text: 'Your own' }),
        ),
      ),
    ),
  );
  return groups;
}

// Opens Add a task, with a ready-made task already picked when one was tapped.
function openAdd(preset) {
  if (busy) return;
  ctx.go('add', () => {
    ctx.pick = preset;
  });
}

// Adds every missing ready-made task of one routine. Undo takes them all off again.
function addSet(presets) {
  if (busy) return;
  const { state, today } = ctx;
  const before = cardRects();
  const added = presets.map((preset) => addTask(state, state.active, preset, today));
  ctx.save();
  renderMain();
  settle(before);
  ctx.note(`Added ${added.length}`);
  showUndo(() => {
    for (const task of added) removeTask(state, task.id);
  });
}

// Finished tasks: one slim line at the bottom, with the stars they earned and small pictures.
function buildDoneLine(finished, log) {
  if (!finished.length) return null;
  const stars = finished.reduce((sum, task) => sum + (log[task.id]?.stars ?? 0), 0);
  const few = finished.slice(0, 6);
  return h(
    'div',
    { class: 'doneline', role: 'group', 'aria-label': `Done today: ${finished.length} ${finished.length === 1 ? 'task' : 'tasks'}, ${stars} stars` },
    h('span', { class: 'lead', text: 'Done today' }),
    h(
      'span',
      { class: 'pics' },
      ...few.map((task) => h('span', { class: 'pic', art: ICONS[task.icon] ?? ICONS.other })),
      finished.length > few.length ? h('span', { class: 'extra', text: `+${finished.length - few.length}` }) : null,
    ),
    h('span', { class: 'got', art: UI.star }, String(stars)),
  );
}

export function buildHome() {
  const { state, today } = ctx;
  const all = tasksFor(state, state.active, today);
  const log = state.done[today] ?? {};
  const pending = all.filter((task) => !isDone(state, task, today));
  const finished = all.filter((task) => isDone(state, task, today)).sort((a, b) => (log[b.id]?.at ?? 0) - (log[a.id]?.at ?? 0));
  const next = pending[0];
  const rest = pending.slice(1);

  // Right side, top to bottom: the tasks still to do, things to add, then the Done line.
  const later = h('section', { class: 'later' });
  for (const group of ROUTINES) {
    const tasks = rest.filter((task) => task.routine === group.id);
    if (!tasks.length) continue;
    later.append(
      h('div', { class: 'group' }, h('h3', { art: ROUTINE_ICONS[group.id] }, group.label), h('div', { class: 'tiles' }, ...tasks.map((task) => buildCard(task, false)))),
    );
  }
  later.append(...buildMore());
  const doneLine = buildDoneLine(finished, log);
  if (doneLine) later.append(doneLine);

  // Left side: the Next card keeps its place and size all day.
  let now;
  if (!all.length) {
    now = h(
      'section',
      { class: 'now solo' },
      h('div', { class: 'swipe next alldone' }, h('div', { class: 'card' }, h('p', { text: 'No tasks today' }))),
    );
  } else {
    // With everything done, the last routine's full strip stays above the card.
    const routine = ROUTINES.find((r) => r.id === (next ?? all[all.length - 1]).routine);
    now = h(
      'section',
      { class: 'now' },
      h(
        'div',
        { class: 'routine' },
        h('h2', { art: ROUTINE_ICONS[routine.id] }, routine.label),
        buildStrip(all.filter((task) => task.routine === routine.id)),
      ),
      next
        ? buildCard(next, true)
        : h('div', { class: 'swipe next alldone' }, h('div', { class: 'card' }, h('span', { art: UI.star }), h('p', { text: 'All done!' }))),
    );
  }
  return h('main', { id: 'main', class: 'home' }, now, later);
}

function renderMain() {
  $('main').replaceWith(buildHome());
  placeRider(true);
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
        try {
          card.setPointerCapture(pointer);
        } catch {
          /* the finger has already lifted */
        }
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
      if (!decided && e.type === 'pointerup' && ctx.state.active === 'little' && e.target.closest('.pic') && !reduce.matches) {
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
  const { state, today } = ctx;
  if (busy || isDone(state, task, today)) return;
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
  // Stars are given straight away and saved straight away.
  const earned = complete(state, task, today, Date.now());
  ctx.save();
  sound.play('done');
  renderMain();
  settle(before);
  burst(from, earned);
  confetti();
  showUndo(() => undoComplete(state, task, today));
  busy = false;
}

/* ---------- stars ---------- */

function setShown(id) {
  if (id !== ctx.state.active) return;
  const count = shown[id];
  const { level, part } = levelOf(count, ctx.state.settings);
  $('count-n').textContent = String(count);
  const score = $('top').querySelector('.score');
  score.setAttribute('aria-label', `${count} stars, level ${level}`);
  score.querySelector('.level span').textContent = `Level ${level}`;
  gsap.to(score.querySelector('.bar i'), { scaleX: Math.max(0.04, part), duration: 0.4, ease: 'power4.out' });
}

function burst(from, earned) {
  const id = ctx.state.active;
  const who = kid();
  const run = (burstRun += 1);
  const land = () => {
    if (run !== burstRun) return;
    shown[id] = Math.min(who.stars, shown[id] + 1);
    setShown(id);
    if (!reduce.matches) gsap.fromTo($('count'), { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  };
  if (reduce.matches) {
    shown[id] = who.stars;
    setShown(id);
    return;
  }

  const fx = $('fx');
  const box = $('app').getBoundingClientRect();
  const ox = from.x - box.left;
  const oy = from.y - box.top;
  const to = centre($('count').querySelector('svg'));
  const little = id === 'little';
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

// Confetti falls across the whole screen. Small shapes in the theme's colours; only position and turn change.
function confetti() {
  if (reduce.matches) return;
  const fx = $('fx');
  const box = $('app').getBoundingClientRect();
  const total = ctx.state.active === 'little' ? 70 : 54;
  for (let i = 0; i < total; i += 1) {
    const bit = h('span', { class: `confetti c${i % 5}${i % 3 === 0 ? ' round' : ''}` });
    fx.append(bit);
    const x = Math.random() * box.width;
    gsap.fromTo(
      bit,
      { x, y: -40, rotation: Math.random() * 360, scale: 0.7 + Math.random() * 0.7 },
      {
        x: x + (Math.random() - 0.5) * 240,
        y: box.height + 40,
        rotation: (Math.random() - 0.5) * 1080,
        duration: 1.7 + Math.random() * 1.3,
        delay: Math.random() * 0.45,
        ease: 'power1.in',
        onComplete: () => bit.remove(),
      },
    );
  }
}

/* ---------- undo ---------- */

// `undo` puts the data back; this redraws the screen around it.
function showUndo(undo) {
  const pill = $('undo');
  pill.replaceChildren();
  pill.insertAdjacentHTML('beforeend', UI.undo);
  pill.append('Undo');
  pill.onclick = () => {
    const before = cardRects();
    undo();
    ctx.save();
    reset();
    renderTop();
    renderMain();
    settle(before);
  };
  const box = $('app').getBoundingClientRect();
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
