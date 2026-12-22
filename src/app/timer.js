// The timer: one per child. A coloured disc shrinks, a chime warns one minute before the end,
// then the alarm rings and the app asks "Did you finish?". The screen stays awake while a timer runs.
import { gsap } from 'gsap';
import { UI, EMBLEMS } from '../ui/art.js';
import { $, h, guardSheet, shield } from '../ui/dom.js';
import * as sound from './sound.js';
import { EXTEND_CHOICES, EXTEND_STEPS, startTimer, stopTimer, extendTimer, timerDue, timerPart, isOnTime, finishTask } from './model.js';
import * as speech from './speech.js';
import { picOf, sayTask, holdCheers } from './home.js';

const RING_MS = 60_000; // the alarm goes quiet after a minute; the question stays

let ctx;
let dial = null; // the disc on screen, when the timer screen is showing
let sheet = null; // the open "Did you finish?" question: { kidId, el, back, quietAt }
let alarm = null;
let lock = null;
let locking = false;
let finishing = false;
let lastWake = 0;

export function init(context) {
  ctx = context;
  gsap.ticker.add(tick);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    sound.wake();
    tick();
  });
}

const timers = () => Object.entries(ctx.state.timers).filter(([, timer]) => timer);
const taskOf = (timer) => ctx.state.tasks.find((task) => task.id === timer.taskId);

/* ---------- start, stop ---------- */

export function start(task) {
  sound.unlock(); // inside the tap, so the chime and alarm may play later
  startTimer(ctx.state, task, ctx.today, Date.now());
  ctx.save();
  ctx.go('home');
}

function cancel() {
  stopTimer(ctx.state, ctx.state.active);
  ctx.save();
  ctx.go('home');
}

/* ---------- the timer screen ---------- */

export function buildTimer() {
  const { state } = ctx;
  const timer = state.timers[state.active];
  const task = taskOf(timer);
  const right = h('i');
  const left = h('i');
  const label = state.active === 'little' ? null : h('p', { class: 'left' });
  dial = {
    right: gsap.quickSetter(right, 'rotation', 'deg'),
    left: gsap.quickSetter(left, 'rotation', 'deg'),
    rightEl: right,
    leftEl: left,
    stage: null,
    label,
    shown: null,
  };
  // For a boy who cannot read yet, a tap on the picture or the name says the task.
  const aloud = state.kids[state.active].readAloud;
  const hub = picOf(task, ' hub vt-pic');
  const title = h('p', { class: 'name', text: task.name });
  if (aloud) {
    hub.addEventListener('click', () => sayTask(task));
    title.addEventListener('click', () => sayTask(task));
  }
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
        hub,
      ),
    ),
    h(
      'div',
      { class: 't-side' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Stop the timer', art: UI.back, onclick: cancel }),
      title,
      label,
      h(
        'button',
        { type: 'button', class: 'done-btn press', dataset: { sound: 'none' }, art: UI.check, onclick: () => finish(state.active, true) },
        'Done',
      ),
    ),
  );
}

export function leaveScreen() {
  dial = null;
}

function draw(now) {
  const timer = ctx.state.timers[ctx.state.active];
  if (!dial || !timer || !dial.rightEl.isConnected) return;
  const part = timerPart(timer, now);
  dial.right(-180 + 360 * Math.min(part, 0.5));
  dial.left(-180 + 360 * Math.max(part - 0.5, 0));
  const stage = part <= 0 ? 0 : part <= 0.5 ? 1 : 2;
  if (stage !== dial.stage) {
    dial.stage = stage;
    dial.rightEl.style.opacity = stage >= 1 ? '1' : '0';
    dial.leftEl.style.opacity = stage >= 2 ? '1' : '0';
  }
  if (dial.label) {
    const text = part >= 1 ? 'Time is up' : `${Math.max(1, Math.ceil((timer.endsAt - now) / 60_000))} min left`;
    if (text !== dial.shown) {
      dial.shown = text;
      dial.label.textContent = text;
    }
  }
}

/* ---------- every frame ---------- */

function tick() {
  const state = ctx?.state;
  if (!state?.setupDone) return;
  const now = Date.now();
  let changed = false;
  for (const [, timer] of timers()) {
    const due = timerDue(timer, now);
    if (due === 'warn') sound.play('warn');
    if (due) changed = true;
  }
  if (changed) ctx.save();

  if (sheet && !state.timers[sheet.kidId]?.ended) closeSheet();
  if (!sheet) {
    const ended = timers().find(([, timer]) => timer.ended);
    if (ended) openSheet(ended[0]);
  }
  if (sheet && alarm && now > sheet.quietAt) quiet();

  draw(now);
  if (now - lastWake > 1000) {
    lastWake = now;
    keepAwake();
  }
}

/* ---------- "Did you finish?" ---------- */

function openSheet(kidId) {
  const { state } = ctx;
  const task = taskOf(state.timers[kidId]);
  if (!task) {
    stopTimer(state, kidId);
    ctx.save();
    return;
  }
  const who = state.kids[kidId];
  // Any other number of minutes: minus and plus step through the list, then "Add time".
  let at = 1;
  const amount = h('span', { class: 'mins', role: 'status' });
  const less = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Fewer minutes', text: '−', onclick: () => step(-1) });
  const more = h('button', { type: 'button', class: 'opt press', 'aria-label': 'More minutes', text: '+', onclick: () => step(1) });
  function step(by) {
    at = Math.min(EXTEND_STEPS.length - 1, Math.max(0, at + by));
    amount.textContent = `${EXTEND_STEPS[at]} min`;
    less.disabled = at === 0;
    more.disabled = at === EXTEND_STEPS.length - 1;
  }
  step(0);
  const back = h('div', { class: 'sheet-back' });
  const el = h(
    'div',
    { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Did you finish? ${who.name}, ${task.name}` },
    h(
      'p',
      { class: 'whose' },
      h('span', { class: 'emblem', art: EMBLEMS[who.theme] }),
      h('span', { class: 'label', text: who.name }),
      picOf(task),
      h('span', { class: 'label', text: task.name }),
    ),
    h('h2', { text: 'Did you finish?' }),
    h(
      'div',
      { class: 'row' },
      h('button', { type: 'button', class: 'done-btn press', dataset: { sound: 'none' }, art: UI.check, onclick: () => finish(kidId, false) }, 'Yes'),
      ...EXTEND_CHOICES.map((minutes) =>
        // A clock on each, so a boy who cannot read yet sees that these mean more time.
        h('button', { type: 'button', class: 'more press', art: UI.clock, onclick: () => extend(kidId, minutes) }, `+${minutes} min`),
      ),
    ),
    h(
      'div',
      { class: 'row other' },
      h('div', { class: 'step', role: 'group', 'aria-label': 'Other number of minutes' }, less, amount, more),
      h('button', { type: 'button', class: 'more press', art: UI.clock, onclick: () => extend(kidId, EXTEND_STEPS[at]) }, 'Add time'),
      h('button', { type: 'button', class: 'more press', art: UI.back, onclick: () => notYet(kidId) }, 'Not yet'),
    ),
  );
  $('app').append(back, el);
  guardSheet(el, back);
  el.getBoundingClientRect(); // so it slides up from below instead of just appearing
  back.classList.add('open');
  el.classList.add('open');
  sheet = { kidId, el, back, quietAt: Date.now() + RING_MS };
  holdCheers(true); // an open cheer steps aside and comes back afterwards
  alarm = sound.play('alarm', { loop: true });
  if (who.readAloud) speech.say('Time is up! Did you finish?', state.settings.voice);
}

function quiet() {
  sound.stop(alarm);
  alarm = null;
}

function closeSheet() {
  if (!sheet) return;
  quiet();
  const { el, back } = sheet;
  sheet = null;
  speech.hush();
  holdCheers(false);
  el.classList.remove('open');
  back.classList.remove('open');
  setTimeout(() => el.remove(), 450);
  shield(back);
}

function extend(kidId, minutes) {
  extendTimer(ctx.state, kidId, minutes, Date.now());
  ctx.save();
  closeSheet();
}

// "Not yet": the timer stops, no star, and the task stays on his list.
function notYet(kidId) {
  stopTimer(ctx.state, kidId);
  ctx.save();
  closeSheet();
  ctx.timerStopped(kidId);
}

// `early` is the Done button on the timer screen; the answer "Yes" after the alarm is not early.
async function finish(kidId, early) {
  const { state } = ctx;
  const timer = state.timers[kidId];
  const task = timer && taskOf(timer);
  if (finishing || !task) return;
  finishing = true;
  const now = Date.now();
  const out = finishTask(state, task, timer.day, now, early && isOnTime(timer, now)); // also clears the timer
  if (!out) {
    stopTimer(state, kidId);
    ctx.save();
    closeSheet();
    finishing = false;
    return;
  }
  ctx.save();
  closeSheet();
  sound.play('done');
  await ctx.finished(task, out, timer.day);
  finishing = false;
}

/* ---------- keep the screen awake ---------- */

async function keepAwake() {
  const want = !document.hidden && timers().some(([, timer]) => !timer.ended || alarm);
  if (want && !lock && !locking && navigator.wakeLock) {
    locking = true;
    try {
      const fresh = await navigator.wakeLock.request('screen');
      fresh.addEventListener('release', () => {
        if (lock === fresh) lock = null;
      });
      lock = fresh;
    } catch {
      /* the iPad said no; the timer still runs */
    }
    locking = false;
  } else if (!want && lock) {
    lock.release().catch(() => {});
    lock = null;
  }
}
