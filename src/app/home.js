// The home screen: who is playing, today's tasks with one big Next card, things to add, what is done,
// stars, confetti, undo, and the cheers that follow a finished task (sticker, fun break, team bonus, new level).
import { gsap } from 'gsap';
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS, STICKERS, BUDDY } from '../ui/art.js';
import { $, h, reduce, centre, guardSheet, shield } from '../ui/dom.js';
import * as sound from './sound.js';
import * as speech from './speech.js';
import * as media from './media.js';
import {
  ROUTINES,
  CHALLENGES,
  MAY_ADD,
  tasksFor,
  pendingFor,
  pickTask,
  isDone,
  levelOf,
  starsFor,
  finishTask,
  undoFinish,
  teamNews,
  isOver,
  presetOf,
  offUntil,
  dayText,
  dayPlus,
  levelNews,
  addTask,
  removeTask,
} from './model.js';
import { PRESETS } from './presets.js';

const IDEAS_MAX = 6; // ready-made tasks offered on the home screen at once

const UNDO_MS = 5000;

let ctx;
let busy = false;
let burstRun = 0;
let riderAt = null; // where the progress rider last sat, so it can travel from there
let undoTimer;
const shown = {}; // the star count on screen, which trails the real one while a star is flying
let cheer = null; // the cheer on screen now: { el, back, item }
let held = false; // "Did you finish?" is open: cheers wait behind it
let waits = []; // places where a tap does nothing for now: { x, y, box, any, until }; `any` means anywhere on the screen

const CALM_MS = 650;
const NEAR = 80; // px: a tap this close to an earlier one is the same run of taps

// A button can be wider than that (a small card's tick is 154 px wide), and a second tap on its other end is
// the same run of taps too. So the place the tapped button filled waits as well, whatever slides into it.
const inBox = (at, box) => Boolean(box) && at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom;

// Where a tap landed; null for a key press or anything else without a place.
const placeOf = (e) => (e && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : null);

// True for a tap that belongs to a run of taps on a spot that just changed: something else has slid under the
// finger before he saw it. Such a tap keeps that spot waiting. A tap somewhere else is a new choice and counts.
// Each spot waits on its own, so tapping two spots in turn does not free either of them.
function tooSoon(e) {
  const now = performance.now();
  const at = placeOf(e);
  waits = waits.filter((wait) => wait.until > now);
  const near = waits.filter((wait) => wait.any || !at || (wait.x != null && Math.hypot(at.x - wait.x, at.y - wait.y) <= NEAR) || inBox(at, wait.box));
  for (const wait of near) wait.until = now + CALM_MS;
  return near.length > 0;
}

// `place`: the place that waits, when it is more than the tapped button (the list, after a card was picked).
// `only`: nothing but that place waits, not the spot of the finger (a drag can end anywhere).
export function startWait(e, place = null, only = false) {
  const at = only ? null : placeOf(e);
  const box = place ?? (at ? (e.target?.closest?.('button')?.getBoundingClientRect() ?? null) : null);
  waits.push({ x: at?.x ?? null, y: at?.y ?? null, box, any: !at && !box, until: performance.now() + CALM_MS });
}

// Every press near a waiting spot keeps it waiting, also one that lands on nothing because the old card is
// still flying off. Without this, an uneven run of taps would slip a tick through.
document.addEventListener('pointerdown', (e) => void tooSoon(e), true);

// A tap on a button of the home or timer screen, on the top bar or on Back changes what is under the finger:
// a card flies off, a routine is added, another screen opens. So that spot waits after every such tap, and a
// tap that comes too soon is not passed on to whatever has slid there (the next card's tick, an add button,
// the other boy's name where Back was).
document.addEventListener(
  'click',
  (e) => {
    const top = e.target.closest?.('#top');
    if (!top && !e.target.closest?.('#main')) return;
    if (tooSoon(e)) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const button = e.target.closest('button');
    if (!button) return;
    const on = document.body.dataset.screen;
    if (top || on === 'home' || on === 'timer' || button.classList.contains('back')) startWait(e);
  },
  true,
);

// The cheers waiting for one child. They are saved with everything else, so closing the app loses none.
const waiting = (id) => ((ctx.state.cheers ??= {})[id] ??= []);

export function init(context) {
  ctx = context;
  reset();
  window.addEventListener('resize', () => placeRider(false));
}

const kid = () => ctx.state.kids[ctx.state.active];

// Clears anything in flight. Called when leaving the home screen or changing child.
export function reset() {
  hideUndo();
  dropCheer();
  burstRun += 1;
  gsap.killTweensOf([...$('fx').children]);
  $('fx').replaceChildren();
  for (const id of Object.keys(ctx.state.kids)) sync(id);
  riderAt = null;
}

// Stars a child has but has not been told about yet: the team bonus, and bonus stars from a parent.
// The count shows them when their cheer opens.
const comesLater = (item) => item.kind === 'team' || item.kind === 'bonus';
const owed = (id) => waiting(id).reduce((sum, item) => sum + (comesLater(item) ? item.stars : 0), 0);

// The count on screen for one child catches up with his real stars, with no animation.
export function sync(id) {
  shown[id] = ctx.state.kids[id].stars - owed(id);
}

// Before a celebration: the count on screen waits at the old number until the stars land.
export function holdBack(id, earned) {
  shown[id] = ctx.state.kids[id].stars - owed(id) - earned;
}

// After a task was finished somewhere else (the timer): stars fly, confetti falls, Undo is offered.
// Its cheers were queued before the screen was drawn, so the count holds back any team bonus.
export function celebrate(task, out, day) {
  burst(centre($('main').querySelector('.now .swipe') ?? $('main')), out.earned);
  confetti();
  showUndo(() => undoFinish(ctx.state, task, day, out), () => forgetCheers(task, day));
  showCheers(CHEER_WAIT);
}

// The picture for a task: the child's own photo when there is one, else the drawn picture.
export function picOf(task, extra = '') {
  const photo = task.photo ? media.urlOf('photo', task.id) : null;
  if (photo) return h('div', { class: `pic photo${extra}` }, h('img', { src: photo, alt: '', draggable: 'false' }));
  return h('div', { class: `pic${extra}`, art: ICONS[task.icon] ?? ICONS.other });
}

// Says a task out loud: the parent's recording when there is one, else the iPad's voice.
export function sayTask(task) {
  if (sound.isQuiet()) return;
  if (task.voice && media.playVoice(task.id)) return;
  speech.say(`${task.name}!`, ctx.state.settings.voice);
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
      'button',
      { type: 'button', class: 'score press', 'aria-label': `${count} ${count === 1 ? 'star' : 'stars'}, level ${level}. My stars`, onclick: () => !busy && ctx.go('stars') },
      h('span', { class: 'count', id: 'count', art: UI.star }, h('span', { id: 'count-n', text: String(count) })),
      h('span', { class: 'level' }, h('span', { text: `Level ${level}` }), h('span', { class: 'bar' }, fill)),
    ),
    // The little brother asks a parent for new tasks.
    ...(MAY_ADD[state.active] ? [h('button', { type: 'button', class: 'parent press', 'aria-label': 'Add a task', art: UI.plus, onclick: () => !busy && ctx.go('add') })] : []),
    h('button', { type: 'button', class: 'parent press', 'aria-label': 'Parents', art: UI.lock, onclick: () => !busy && ctx.go('gate', () => (ctx.gateFor = null)) }),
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
  const pic = picOf(task, isNext ? ' vt-pic' : '');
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
    onclick: (e) => completeTask(task, wrap, { tapped: true, at: e }),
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
  makeSwipeable(wrap, card, task, isNext);
  return wrap;
}

// Things to add, under the tasks still to do: a whole routine in one tap, or one ready-made task.
// The ready-made tasks this boy does not have yet.
function missingPresets(kidId = ctx.state.active) {
  const have = new Set(ctx.state.tasks.filter((task) => task.kid === kidId && !isOver(task)).map(presetOf));
  return PRESETS.filter((preset) => !have.has(preset.preset));
}

// The routines with ready-made tasks he does not have yet: [{ routine, presets }]. One tap adds a whole set.
export function missingSets(kidId = ctx.state.active) {
  const missing = missingPresets(kidId);
  return ROUTINES.map((routine) => ({ routine, presets: missing.filter((preset) => preset.routine === routine.id) })).filter((set) => set.presets.length);
}

// Everything is done and there is nothing left to offer: his own emblem, bobbing, fills the free half.
// A tap on it says the words, for a boy who cannot read them yet.
function buildRest(dayOff = false, withDone = false) {
  const who = kid();
  const words = dayOff ? 'Enjoy your day off!' : 'See you tomorrow!';
  const say = () => who.readAloud && !sound.isQuiet() && speech.say(dayOff ? words : `All done! ${words}`, ctx.state.settings.voice);
  return h(
    'div',
    { class: dayOff ? (withDone ? 'rest off withdone' : 'rest off') : 'rest' },
    h('div', { class: 'restcard', onclick: say }, h('div', { class: 'prize sticker bob', art: EMBLEMS[who.theme] }), h('p', { text: words })),
  );
}

function buildMore() {
  const { state } = ctx;
  if (!MAY_ADD[state.active]) return [];
  const missing = missingPresets();
  const sets = missingSets();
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
    for (const task of added) removeTask(state, task.id, today);
    ctx.note('Taken off');
  });
}

// Finished tasks: one slim line at the bottom, with the stars they earned and small pictures.
function buildDoneLine(finished, log) {
  if (!finished.length) return null;
  const stars = finished.reduce((sum, task) => sum + (log[task.id]?.stars ?? 0), 0);
  const few = finished.slice(0, 6);
  // A tap opens the list of what he finished, with the stars for each.
  return h(
    'button',
    {
      type: 'button',
      class: 'doneline press',
      'aria-label': `Done today: ${finished.length} ${finished.length === 1 ? 'task' : 'tasks'}, ${stars} ${stars === 1 ? 'star' : 'stars'}. Show the list`,
      onclick: () => !busy && openDone(finished, log, stars),
    },
    h('span', { class: 'lead', text: 'Done today' }),
    h(
      'span',
      { class: 'pics' },
      ...few.map((task) => picOf(task)),
      finished.length > few.length ? h('span', { class: 'extra', text: `+${finished.length - few.length}` }) : null,
    ),
    h('span', { class: 'got', art: UI.star }, String(stars)),
    h('span', { class: 'opens', art: UI.chevron }), // it opens
  );
}

// "Done today", opened: every task he finished today, newest first, with its stars. Only to look at.
let doneSheet = null;
function closeDone() {
  if (!doneSheet) return;
  const { el, back } = doneSheet;
  doneSheet = null;
  el.classList.remove('open');
  back.classList.remove('open');
  setTimeout(() => el.remove(), 450);
  shield(back);
  showCheers(450); // a cheer that waited behind the list
}
// Called when the screen changes: an open list goes with it.
export function leave() {
  if (!doneSheet) return;
  doneSheet.el.remove();
  doneSheet.back.remove();
  doneSheet = null;
}
function openDone(finished, log, stars) {
  if (doneSheet || cheer) return;
  hideUndo(); // the list shows what is done as it stands: an Undo offer still open ends here, and would lie over it
  const back = h('div', { class: 'sheet-back' });
  const el = h(
    'div',
    { class: 'sheet donelist', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Done today' },
    h('h2', {}, 'Done today', h('span', { class: 'got', art: UI.star }, String(stars))),
    h(
      'ul',
      { class: 'rows' },
      ...finished.map((task) => h('li', {}, picOf(task), h('span', { class: 'name', text: task.name }), h('span', { class: 'got', art: UI.star }, String(log[task.id]?.stars ?? 0)))),
    ),
    h('button', { type: 'button', class: 'more press', onclick: closeDone }, 'Close'),
  );
  $('app').append(back, el);
  const settled = guardSheet(el, back);
  back.addEventListener('click', () => settled() && closeDone());
  el.getBoundingClientRect(); // so it slides up from below instead of just appearing
  back.classList.add('open');
  el.classList.add('open');
  doneSheet = { el, back };
}

export function buildHome() {
  const { state, today } = ctx;
  const all = tasksFor(state, state.active, today);
  const log = state.done[today] ?? {};
  const pending = pendingFor(state, state.active, today); // the task he picked comes first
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
  // Everything done and no ready-made task left to offer: the picture stands alone above the Done line, on
  // one line with "All done!". His own task is one tap away, on "Add a task" under "All done!".
  // A day off (set by a parent): nothing to do and nothing to add, only the picture.
  const until = offUntil(state, state.active, today); // undefined: not a day off
  const dayOff = until !== undefined;
  const doneLine = buildDoneLine(finished, log);
  if (dayOff) later.append(buildRest(true, Boolean(doneLine)));
  else if (all.length && !next && (!MAY_ADD[state.active] || !missingPresets().length)) later.append(buildRest());
  else later.append(...buildMore());
  if (doneLine) later.append(doneLine);

  // With nothing left to do, the card itself always carries the way to more tasks, whatever is offered
  // beside it. The big brother's opens Add a task; the little brother's asks for the parents' PIN first, and
  // then opens the form for him, or, from an empty list, the parents' Tasks page, where a whole routine can
  // be added too.
  const mayAdd = MAY_ADD[state.active];
  const addMore = (empty = false) =>
    h(
      'button',
      {
        type: 'button',
        class: 'go press',
        art: mayAdd ? UI.plus : UI.lock,
        'aria-label': mayAdd ? 'Add a task' : 'Add a task, with a parent',
        onclick: () => {
          if (busy) return;
          if (mayAdd) openAdd(null);
          else ctx.go('gate', () => (ctx.gateFor = empty ? null : state.active));
        },
      },
      'Add a task',
    );

  // Left side: the Next card keeps its place and size all day.
  let now;
  if (dayOff) {
    now = h(
      'section',
      { class: 'now solo' },
      h(
        'div',
        { class: 'swipe next alldone' },
        h(
          'div',
          { class: 'card' },
          h('p', { text: 'Day off!' }),
          h('p', { class: 'offnote', text: until === null ? 'No tasks today' : until === today ? 'Tasks are back tomorrow' : `Tasks are back on ${dayText(dayPlus(until, 1))}` }),
        ),
      ),
    );
  } else if (!all.length) {
    now = h(
      'section',
      { class: 'now solo' },
      h(
        'div',
        { class: 'swipe next alldone' },
        h('div', { class: 'card' }, h('p', { text: 'No tasks today' }), addMore(true)),
      ),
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
        : h('div', { class: 'swipe next alldone withadd' }, h('div', { class: 'card' }, h('span', { art: UI.star }), h('p', { text: 'All done!' }), addMore())),
    );
  }
  // No tasks and nothing to offer beside them: the one card stands in the middle of the screen.
  return h('main', { id: 'main', class: all.length || later.childElementCount ? 'home' : 'home solo' }, now, later);
}

// The list of small cards stays where the boy scrolled it: drawn afresh at the top, other cards would stand
// under his finger after every tick.
function renderMain() {
  const top = $('main').querySelector('.later')?.scrollTop ?? 0;
  $('main').replaceWith(buildHome());
  const later = $('main').querySelector('.later');
  // When what is left fits but for the list's own bottom padding, it stands at the top, its heading whole.
  if (later && top) {
    const room = later.scrollHeight - later.clientHeight;
    later.scrollTop = room <= parseFloat(getComputedStyle(later).paddingBottom) ? 0 : top;
  }
  placeRider(true);
}

/* ---------- swipe a card away ---------- */

// The big card swipes right to finish. A small card does too, and a tap on it or a drag to the left
// makes it the big card, so any task can be done next (and its timer started).
function makeSwipeable(wrap, card, task, isNext) {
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

  // A small card that is dragged leaves its list for the top layer. Inside the list it is cut off at the
  // list's edge, and then it seems to slide behind the big card instead of over it.
  let lifted = false;
  const drop = () => {
    if (!lifted) return;
    lifted = false;
    card.classList.remove('lifted');
    for (const key of ['left', 'top', 'width', 'height']) card.style[key] = '';
    wrap.style.height = '';
  };
  const lift = () => {
    if (isNext || lifted) return;
    gsap.killTweensOf(wrap);
    gsap.set(wrap, { clearProps: 'transform,opacity' });
    gsap.set(card, { x: 0, rotation: 0 });
    const box = card.getBoundingClientRect();
    wrap.style.height = `${wrap.offsetHeight}px`; // its place in the list stays open
    Object.assign(card.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    card.classList.add('lifted');
    lifted = true;
    // Should something above it be moving just now, it would be placed wrongly: then it stays in its list.
    const now = card.getBoundingClientRect();
    if (Math.abs(now.left - box.left) > 1 || Math.abs(now.top - box.top) > 1) drop();
  };

  card.addEventListener('pointerdown', (e) => {
    if (busy || e.target.closest('button')) return;
    // A touch that starts in a waiting place starts nothing, a swipe included: the card under the finger has
    // only just arrived there.
    if (tooSoon(e)) return;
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
    if (e.pointerId !== pointer || busy) return; // while a card is flying off, nothing is dragged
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
        lift();
      }
    }
    if (!dragging) return;
    // Follows the finger to the right. To the left the big card resists, so it cannot be lost by mistake;
    // a small card follows, because left is the way to the big card's place.
    dx = mx > 0 || !isNext ? mx : mx * 0.2;
    speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT);
    lastX = e.clientX;
    lastT = e.timeStamp;
    gsap.set(card, { x: dx, rotation: dx > 0 ? dx / 45 : 0 });
    gsap.set(under, { opacity: Math.min(1, Math.max(0, dx / 110)) });
  });

  const release = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (!dragging) {
      if (decided || e.type !== 'pointerup') return; // it was a scroll, or the touch was taken away
      const little = kid().readAloud;
      if (isNext) {
        // A tap on the big card: the picture answers, and the task is said for a boy who cannot read yet.
        const pic = card.querySelector('.pic');
        if (!little && !e.target.closest('.pic')) return;
        if (little) sayTask(task);
        if (!reduce.matches) gsap.fromTo(pic, { scale: 0.92 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
        return;
      }
      // A second tap on the spot of a card that has just gone would pick whichever card slid there.
      if (busy || tooSoon(e)) return;
      if (little) sayTask(task);
      // A pick sorts the list again: the card that was big goes back into it and others move up or down. So
      // the whole list waits; a tick there a moment later would be for a card he has not seen arrive.
      const place = (wrap.closest('.later') ?? wrap).getBoundingClientRect();
      pickCard(task);
      startWait(e, place);
      return;
    }
    dragging = false;
    const far = dx > card.offsetWidth * 0.35;
    const flick = speed > 0.6 && dx > 40;
    const left = !isNext && (dx < -Math.min(90, card.offsetWidth * 0.3) || (speed < -0.6 && dx < -30));
    if (e.type === 'pointerup' && (far || flick)) {
      completeTask(task, wrap, { speed, at: e });
    } else if (e.type === 'pointerup' && left) {
      if (kid().readAloud) sayTask(task);
      const place = (wrap.closest('.later') ?? wrap).getBoundingClientRect();
      pickCard(task, card.getBoundingClientRect()); // it flies on from where the finger let go
      startWait(e, place, true); // the finger may have lifted over the big card: its buttons work at once
    } else {
      gsap.to(card, { x: 0, rotation: 0, duration: 0.55, ease: 'back.out(1.7)', onComplete: drop });
      gsap.to(under, { opacity: 0, duration: 0.2 });
    }
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}

// A small card becomes the big one. The card that was big goes back into the list.
// `from`: where the card is on the screen when it was dragged there; without it, its place in the list.
function pickCard(task, from = null) {
  if (busy) return;
  const { state, today } = ctx;
  hideUndo();
  const before = cardRects();
  if (from && before.has(task.id)) Object.assign(before.get(task.id), { left: from.left, top: from.top, width: from.width });
  pickTask(state, state.active, task.id, today);
  ctx.save();
  sound.play('switch');
  renderMain();
  settle(before);
}

function cardRects() {
  const map = new Map();
  for (const el of $('main').querySelectorAll('.swipe[data-id]')) {
    const r = el.getBoundingClientRect();
    map.set(el.dataset.id, { left: r.left, top: r.top, width: r.width, next: el.classList.contains('next') });
  }
  return map;
}

// After the list changes, cards slide from where they were to where they are now.
function settle(before) {
  if (reduce.matches) return;
  for (const el of $('main').querySelectorAll('.swipe[data-id]')) {
    const was = before.get(el.dataset.id);
    const isNext = el.classList.contains('next');
    if (was && isNext && !was.next) {
      // A small card that was picked: it flies from its place to the big card's place, growing, on top of
      // everything, so the switch can be seen.
      const r = el.getBoundingClientRect();
      el.style.zIndex = '4';
      gsap.from(el, {
        x: was.left - r.left,
        y: was.top - r.top,
        scale: r.width ? was.width / r.width : 1,
        transformOrigin: '0 0',
        duration: 0.5,
        ease: 'power4.out',
        clearProps: 'transform,transformOrigin,zIndex',
      });
      continue;
    }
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

// `tapped`: from the check button. A run of taps on the same spot would finish one task after another as each
// new card arrives under the finger, so after a finish that spot waits for a short pause in the tapping.
// `at`: the tap or the end of the swipe, for where the finger is.
async function completeTask(task, wrap, { speed = 0, tapped = false, at = null } = {}) {
  const { state, today } = ctx;
  if (tapped && busy) return; // its spot waits all the same: every tap on a button starts the wait
  // A timer started in the same moment wins: the task is finished from the timer screen.
  if (busy || state.timers[state.active] || isDone(state, task, today)) return;
  // The wait counts from the tap, not from the end of the animation: by then the next card has arrived,
  // and a boy who ticks it on purpose a moment later is not held back. A swipe starts it where the finger lifted.
  if (!tapped) startWait(at);
  busy = true;
  hideUndo();
  const card = wrap.querySelector('.card');
  const from = centre(wrap.querySelector('.check'));
  const before = cardRects();
  before.delete(task.id);
  if (!reduce.matches) {
    gsap.to(wrap.querySelector('.under'), { opacity: 1, duration: 0.12 });
    // Whatever happens to the animation, the task is finished and the screen stays usable.
    await new Promise((resolve) => {
      gsap.to(card, {
        x: wrap.offsetWidth * 1.2,
        rotation: 9,
        opacity: 0,
        duration: speed > 1 ? 0.22 : 0.32,
        ease: 'power2.out',
        onComplete: resolve,
        onInterrupt: resolve,
      });
      setTimeout(resolve, 600);
    });
  }
  // Stars are given straight away and saved straight away.
  const out = finishTask(state, task, today, Date.now());
  if (!out) {
    busy = false;
    renderMain();
    return;
  }
  queueCheers(task, out, today);
  ctx.save();
  sound.play('done');
  renderMain();
  settle(before);
  burst(from, out.earned);
  confetti();
  showUndo(() => undoFinish(state, task, today, out), () => forgetCheers(task, today));
  showCheers(CHEER_WAIT);
  busy = false;
}

/* ---------- cheers: sticker, fun break, team bonus, new level ---------- */

const CHEER_WAIT = 1500; // the stars land first

// What followed from a finished task, kept for the boy it belongs to until he has seen it on his own screen.
// The caller saves.
export function queueCheers(task, out, day) {
  const list = waiting(task.kid);
  const from = task.id;
  if (out.treat) list.push({ kind: out.treat.kind, id: out.treat.id, day, from });
  if (out.team) list.push({ kind: 'team', stars: out.team, day, from });
  if (out.level) list.push({ kind: 'level', level: out.level, day, from });
}

// The task was undone: what it unlocked is not announced.
function forgetCheers(task, day) {
  const state = ctx.state;
  state.cheers[task.kid] = waiting(task.kid).filter((item) => !(item.from === task.id && item.day === day));
}

// "Did you finish?" opens over everything: an open cheer steps aside and comes back afterwards.
export function holdCheers(on) {
  held = on;
  if (on) dropCheer();
  else showCheers(600);
}

// Called just before a boy's home screen is drawn: news that reached him while he was away (his brother
// finished the team goal, or the bonus took him to a new level) joins what is waiting for him.
export function gather() {
  const { state, today } = ctx;
  const id = state.active;
  const list = waiting(id);
  const news = teamNews(state, id);
  for (const { day, stars } of news) {
    if (list.some((item) => item.kind === 'team' && item.day === day)) continue;
    list.push({ kind: 'team', stars, day });
    shown[id] -= stars; // the count rises when the cheer opens
  }
  const level = levelNews(state, id);
  if (level) list.push({ kind: 'level', level, day: today });
  if (news.length || level) ctx.save();
}

// Called when his home screen is showing: the cheers come, one at a time.
export function arrive() {
  showCheers(600);
}

// News for the boy whose screen is already showing (his brother just finished from a timer).
export function tell() {
  gather();
  sync(ctx.state.active);
  if ($('count-n')) setShown(ctx.state.active);
  showCheers(600);
}

let cheerTimer;
function showCheers(wait = 0) {
  clearTimeout(cheerTimer);
  cheerTimer = setTimeout(() => {
    const list = waiting(ctx.state.active);
    const onHome = document.body.dataset.screen === 'home';
    if (cheer || held || doneSheet || !onHome || !list.length) return; // behind the open "Done today" list a cheer waits
    openCheer(list[0]); // it leaves the list when he closes it
  }, wait);
}

function cheerBody(item) {
  const who = kid();
  if (item.kind === 'sticker') {
    return { sound: 'treat', title: 'New sticker!', say: 'A new sticker!', pic: h('div', { class: 'prize sticker', art: STICKERS[item.id] }), button: 'Yay!' };
  }
  if (item.kind === 'challenge') {
    const challenge = CHALLENGES.find((entry) => entry.id === item.id) ?? CHALLENGES[0];
    return {
      sound: 'treat',
      title: 'Fun break!',
      say: `Fun break! ${challenge.text}`,
      pic: h('div', { class: `prize buddy ${challenge.move}`, art: BUDDY }),
      text: challenge.text,
      button: 'Done!',
    };
  }
  if (item.kind === 'team') {
    return {
      sound: 'team',
      title: 'Team bonus!',
      say: 'Team bonus! You both finished!',
      pic: h(
        'div',
        { class: 'prize pair' },
        ...Object.values(ctx.state.kids).map((each) => h('span', { class: 'emblem', art: EMBLEMS[each.theme] })),
        h('span', { class: 'plus', art: UI.star }, `+${item.stars}`),
      ),
      text: 'You both finished!',
      button: 'Yay!',
    };
  }
  if (item.kind === 'bonus') {
    return {
      sound: 'treat',
      title: item.stars === 1 ? 'Bonus star!' : 'Bonus stars!',
      say: `${item.stars === 1 ? 'A bonus star' : `${item.stars} bonus stars`} for you, ${who.name}!`,
      pic: h('div', { class: 'prize medal bonus', art: UI.star }, h('span', { text: `+${item.stars}` })),
      button: 'Yay!',
    };
  }
  return {
    sound: 'level',
    title: `Level ${item.level}!`,
    say: `Level ${item.level}! Well done, ${who.name}!`,
    pic: h('div', { class: 'prize medal', art: UI.star }, h('span', { text: String(item.level) })),
    button: 'Yay!',
  };
}

function openCheer(item) {
  const body = cheerBody(item);
  const back = h('div', { class: 'sheet-back' });
  const el = h(
    'div',
    { class: 'sheet cheer', role: 'dialog', 'aria-modal': 'true', 'aria-label': body.title },
    h('h2', { text: body.title }),
    body.pic,
    body.text ? h('p', { class: 'cheer-text', text: body.text }) : null,
    h('button', { type: 'button', class: 'done-btn press', art: UI.check, onclick: closeCheer }, body.button),
  );
  $('app').append(back, el);
  guardSheet(el, back);
  el.getBoundingClientRect(); // so it slides up from below instead of just appearing
  back.classList.add('open');
  el.classList.add('open');
  liftUndo(el);
  cheer = { el, back, item };
  clearTimeout(undoTimer); // Undo stays while he looks at the cheer
  sound.play(body.sound);
  if (kid().readAloud) {
    speech.say(body.say, ctx.state.settings.voice);
    // A tap on the picture says it again, for a boy who cannot read the words.
    body.pic.addEventListener('click', () => speech.say(body.say, ctx.state.settings.voice));
  }
  if (comesLater(item)) {
    // The bonus stars join the count now, with the cheer that explains them.
    const id = ctx.state.active;
    shown[id] = Math.min(ctx.state.kids[id].stars, shown[id] + item.stars);
    if ($('count-n')) setShown(id);
  }
  if (!reduce.matches) {
    gsap.fromTo(body.pic, { scale: 0.6, rotation: -8 }, { scale: 1, rotation: 0, duration: 0.7, delay: 0.15, ease: 'back.out(2.2)' });
    if (item.kind !== 'challenge') confetti();
  }
}

function closeCheer() {
  if (!cheer) return;
  const { el, back, item } = cheer;
  cheer = null;
  const list = waiting(ctx.state.active);
  if (list.includes(item)) {
    list.splice(list.indexOf(item), 1);
    ctx.save();
  }
  speech.hush();
  el.classList.remove('open');
  back.classList.remove('open');
  setTimeout(() => el.remove(), 450);
  shield(back);
  if ($('undo').classList.contains('show')) undoTimer = setTimeout(hideUndo, 3000);
  showCheers(500); // the next one, if any
}

// Undo stays in reach while a cheer is open. On a short screen the sheet would come up under it,
// so there it moves to just above the sheet.
function liftUndo(el) {
  const pill = $('undo');
  if (!pill.classList.contains('show')) return;
  const limit = $('app').clientHeight - el.offsetHeight - pill.offsetHeight - 16;
  if (parseFloat(pill.style.top) > limit) pill.style.top = `${Math.max(12, limit)}px`;
}

// Takes any open cheer off the screen at once: the screen is changing, or the task was undone.
// It stays on the waiting list, so it comes back unless it is forgotten.
function dropCheer() {
  clearTimeout(cheerTimer);
  if (!cheer) return;
  cheer.el.remove();
  cheer.back.remove();
  cheer = null;
  speech.hush();
}

/* ---------- stars ---------- */

function setShown(id) {
  if (id !== ctx.state.active) return;
  const count = shown[id];
  const { level, part } = levelOf(count, ctx.state.settings);
  $('count-n').textContent = String(count);
  const score = $('top').querySelector('.score');
  score.setAttribute('aria-label', `${count} ${count === 1 ? 'star' : 'stars'}, level ${level}. My stars`);
  score.querySelector('.level span').textContent = `Level ${level}`;
  gsap.to(score.querySelector('.bar i'), { scaleX: Math.max(0.04, part), duration: 0.4, ease: 'power4.out' });
}

function burst(from, earned) {
  const id = ctx.state.active;
  const who = kid();
  const run = burstRun; // only leaving the screen or Undo calls the stars off; a second finish does not
  const land = () => {
    if (run !== burstRun) return;
    shown[id] = Math.min(who.stars, shown[id] + 1);
    setShown(id);
    if (!reduce.matches) gsap.fromTo($('count'), { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  };
  if (reduce.matches) {
    sync(id); // a team bonus still waits for its cheer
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

// `undo` puts the data back; this redraws the screen around it. `forget` drops what the undone thing announced.
function showUndo(undo, forget) {
  const pill = $('undo');
  pill.replaceChildren();
  pill.insertAdjacentHTML('beforeend', UI.undo);
  pill.append('Undo');
  pill.onclick = () => {
    const before = cardRects();
    dropCheer();
    forget?.(); // what the task unlocked goes back with it
    undo();
    ctx.save();
    reset();
    gather(); // taking tasks off again can finish the day for both boys
    renderTop();
    renderMain();
    settle(before);
    showCheers(600); // anything else still waiting
  };
  const box = $('app').getBoundingClientRect();
  const spot = ($('main').querySelector('.now .swipe') ?? $('main')).getBoundingClientRect();
  pill.style.top = `${spot.top - box.top + 16}px`;
  pill.style.right = `${box.right - spot.right + 16}px`;
  pill.classList.add('show');
  pill.inert = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, UNDO_MS);
}

function hideUndo() {
  clearTimeout(undoTimer);
  $('undo').classList.remove('show');
  $('undo').onclick = null;
  $('undo').inert = true; // off screen, so not offered to a screen reader or a keyboard either
}
