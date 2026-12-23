// Star Squad: starts the app, keeps the saved data, and moves between screens.
import './ui/ui.css';
import './app/app.css';
import { registerSW } from 'virtual:pwa-register';
import { SCENES } from './ui/art.js';
import { $, h, transition } from './ui/dom.js';
import { load, save } from './app/store.js';
import { dayKey, dropStaleTimers, syncDay, prune } from './app/model.js';
import * as sound from './app/sound.js';
import * as media from './app/media.js';
import * as speech from './app/speech.js';
import * as home from './app/home.js';
import * as timer from './app/timer.js';
import { buildSetup } from './app/setup.js';
import { buildAdd } from './app/add.js';
import { buildStars, leave as leaveStars } from './app/stars.js';
import { buildGate, buildParents, leave as leaveParents } from './app/parents.js';
import { buildNewPin } from './app/settings.js';

let screen = null;
let shownTheme = null;
let noteTimer;

// Two open copies of the app (two tabs, or a tab and the Home Screen app) would overwrite each other's stars.
// When one copy saves, any other copy loads afresh.
// A copy that is only starting up tidies and saves too; that must not reload the copy someone is using.
const copies = 'BroadcastChannel' in window ? new BroadcastChannel('star-squad') : null;
copies?.addEventListener('message', () => location.reload());
let starting = true;

const ctx = {
  state: null,
  today: '',
  version: __APP_VERSION__,
  // Every save also keeps today's streak record in step with what is done.
  save: () => {
    ctx.onSave?.(); // an Undo offered for an earlier change ends: it would take this change back too
    syncDay(ctx.state, ctx.today);
    const tell = !starting;
    // Answers whether it was saved.
    return save(ctx.state).then(
      () => {
        if (tell) copies?.postMessage('saved');
        return true;
      },
      () => {
        note('Could not save');
        return false;
      },
    );
  },
  go,
  note,
  startTimer: (task) => timer.start(task),
  finished,
  timerStopped,
};

const SCREENS = {
  setup: () => buildSetup(ctx),
  home: () => home.buildHome(),
  timer: () => timer.buildTimer(),
  add: () => buildAdd(ctx),
  stars: () => buildStars(ctx),
  gate: () => buildGate(ctx),
  parents: () => buildParents(ctx),
  pin: () => buildNewPin(ctx),
};

function render() {
  const { state } = ctx;
  const theme = state.setupDone ? state.kids[state.active].theme : 'space';
  document.body.dataset.theme = theme;
  document.body.dataset.kid = state.active;
  document.body.dataset.screen = screen;
  if (shownTheme !== theme) {
    shownTheme = theme;
    const scene = $('scene');
    scene.replaceChildren();
    scene.insertAdjacentHTML('beforeend', SCENES[theme]); // fixed artwork from art.js
  }
  if (screen === 'home' || screen === 'timer') home.renderTop();
  if (screen !== 'timer') timer.leaveScreen();
  $('main').replaceWith(SCREENS[screen]());
  if (screen === 'home') home.placeRider(false);
}

// A boy whose timer is running sees his timer instead of his list.
const homeFor = () => (ctx.state.timers[ctx.state.active] ? 'timer' : 'home');

// `prepare` runs after the old screen is cleared and before the new one is drawn.
async function go(next, prepare) {
  home.reset();
  leaveStars();
  leaveParents();
  home.leave();
  speech.hush();
  sound.setQuiet(ctx.state.settings.muted);
  media.stopVoice();
  prepare?.();
  screen = next === 'home' ? homeFor() : next;
  if (screen === 'home') home.gather();
  await transition(render);
  if (screen === 'home') home.arrive();
}

// A task was finished from the timer. On that boy's own screen it is celebrated; anywhere else a note says so.
async function finished(task, out, day) {
  const who = ctx.state.kids[task.kid];
  if (ctx.state.active === task.kid && (screen === 'timer' || screen === 'home')) {
    home.queueCheers(task, out, day);
    ctx.save();
    await go('home', () => home.holdBack(task.kid, out.earned));
    home.celebrate(task, out, day);
    return;
  }
  // His sticker, fun break or new level waits until he is back on his own screen.
  home.queueCheers(task, out, day);
  ctx.save();
  home.sync(task.kid);
  if (screen === 'home' || screen === 'timer') home.renderTop();
  // The boy who is looking may have news of his own: the team bonus his brother just completed.
  if (screen === 'home') home.tell();
  if (screen === 'stars') go('stars'); // My stars shows the new numbers
  if (screen === 'parents') ctx.repaintParents?.();
  note(out.earned ? `${who.name}: ${out.earned} ${out.earned === 1 ? 'star' : 'stars'}` : `${who.name}: done`);
}

// A boy's timer was stopped from "Did you finish?" with no star: his timer screen gives way to his list,
// and anywhere else the clock beside his name goes.
function timerStopped(kidId) {
  if (ctx.state.active === kidId && screen === 'timer') go('home');
  else if (screen === 'home' || screen === 'timer') home.renderTop();
}

function note(text) {
  const el = $('note');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// A new day starts at the rollover hour: daily tasks come back, unfinished one-off tasks stay.
function checkDay() {
  const now = dayKey(new Date(), ctx.state.settings.rolloverHour);
  if (now === ctx.today) return;
  ctx.today = now;
  dropStaleTimers(ctx.state, now);
  prune(ctx.state, now);
  ctx.save();
  media.sweep(ctx.state.tasks.map((task) => task.id));
  // A parent screen left open overnight could show a task that has just been tidied away, so it closes.
  if (screen !== 'setup') go(screen === 'stars' ? 'stars' : 'home');
}

async function start() {
  try {
    ctx.state = await load();
  } catch (error) {
    document.body.dataset.theme = 'space';
    $('main').replaceChildren(
      h(
        'div',
        { class: 'panel' },
        h('p', { class: 'ask', text: 'The saved data could not be opened.' }),
        h('p', { class: 'fine', text: String(error?.message ?? error) }),
        h('button', { type: 'button', class: 'go press', text: 'Try again', onclick: () => location.reload() }),
      ),
    );
    $('main').className = 'setup';
    return;
  }
  ctx.today = dayKey(new Date(), ctx.state.settings.rolloverHour);
  const stale = dropStaleTimers(ctx.state, ctx.today);
  if (prune(ctx.state, ctx.today) || stale) ctx.save();
  await media.loadAll();
  media.sweep(ctx.state.tasks.map((task) => task.id));
  home.init(ctx);
  timer.init(ctx);
  sound.setQuiet(ctx.state.settings.muted); // the parents' Sound switch is remembered
  screen = ctx.state.setupDone ? homeFor() : 'setup';
  if (screen === 'home') home.gather();
  render();
  if (screen === 'home') home.arrive();
  starting = false;
  const check = () => {
    checkDay();
    checkIdle();
  };
  document.addEventListener('visibilitychange', () => document.hidden || check());
  setInterval(check, 30_000);
}

// The parent area closes by itself when nobody has touched it for five minutes, also while the iPad slept,
// so it is not left open for the boys. The PIN is asked again.
const PARENT_IDLE_MS = 5 * 60_000;
const CHOOSER_MS = 15 * 60_000;
let lastTouch = Date.now();
// The iPad's photo or file chooser lies over the app, and touches in it never reach the page. The time a parent
// spends in one is not "nobody is here"; it counts again from the moment the chooser closes. An iPad that does
// not say when a chooser closes must not keep the parent area open for good, so a chooser counts for 15 minutes.
let chooserAt = 0;
const isChooser = (e) => e.target instanceof HTMLInputElement && e.target.type === 'file';
const touched = () => {
  lastTouch = Date.now();
  chooserAt = 0;
};
// A wheel or trackpad scroll and dictated text come with no press, so they count as a touch too.
for (const kind of ['pointerdown', 'keydown', 'wheel', 'input']) document.addEventListener(kind, touched, { capture: true, passive: true });
document.addEventListener('click', (e) => isChooser(e) && (chooserAt = Date.now()), true);
for (const kind of ['change', 'cancel']) document.addEventListener(kind, (e) => isChooser(e) && touched(), true);
window.addEventListener('focus', () => chooserAt && touched());
function checkIdle() {
  const now = Date.now();
  if (chooserAt && now - chooserAt < CHOOSER_MS) return;
  const inParentArea = screen === 'parents' || screen === 'pin' || (screen === 'add' && ctx.parentAdd);
  if (inParentArea && now - lastTouch > PARENT_IDLE_MS) go('home');
}

// Every tap on a button makes a soft sound. Buttons with their own sound (switch, done) say so with data-sound.
document.addEventListener(
  'pointerdown',
  (e) => {
    sound.unlock();
    const el = e.target.closest?.('button, a');
    if (!el || el.disabled) return;
    const name = el.dataset.sound ?? 'tap';
    if (name !== 'none') sound.play(name);
  },
  true,
);
// The iPad counts the end of a touch, not its start, as the tap that allows sound.
document.addEventListener('click', () => sound.unlock(), true);
document.addEventListener('click', () => speech.prime()); // after the tap's own handlers, which may speak themselves

// A new version waits until someone taps Update, so it never reloads in the middle of a task.
// A parent who taps "Check for update" has asked for it: then it starts by itself as soon as it is downloaded.
let worker = null;
let ready = false; // a new version is downloaded and waits
let wanted = false; // a parent asked for it
function applyUpdate() {
  updateSW(true);
  // A copy still on its very first load is not told when the new version takes over, so it loads again itself.
  setTimeout(() => location.reload(), 2000);
}
const updateSW = registerSW({
  onNeedRefresh() {
    ready = true;
    if (wanted) {
      applyUpdate();
      return;
    }
    const pill = $('update');
    pill.textContent = 'Update';
    pill.onclick = applyUpdate;
    pill.classList.add('show');
    document.body.classList.add('update-ready');
  },
  onRegisteredSW(url, registration) {
    worker = registration ?? null;
  },
});

// The iPad keeps a Home Screen app open for days without loading it again, so it looks for a new
// version each time the app comes back to the front, once an hour, and when a parent asks.
// Answers 'found' (the Update button shows once it is downloaded), 'current' or 'offline'.
async function checkUpdate() {
  if (!worker) return 'offline';
  try {
    await worker.update();
  } catch {
    return 'offline';
  }
  return worker.installing || worker.waiting ? 'found' : 'current';
}
ctx.checkUpdate = checkUpdate;
// Asked for by a parent: the new version starts now, or the moment its download ends.
ctx.applyUpdate = () => {
  wanted = true;
  if (ready) {
    applyUpdate();
    return;
  }
  const coming = worker?.installing;
  coming?.addEventListener('statechange', () => {
    if (coming.state !== 'redundant') return;
    wanted = false; // the download failed
    ctx.note('Cannot update now');
  });
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkUpdate();
});
setInterval(checkUpdate, 3_600_000);

start();
