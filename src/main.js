// Star Squad: starts the app, keeps the saved data, and moves between screens.
import './ui/ui.css';
import './app/app.css';
import { registerSW } from 'virtual:pwa-register';
import { SCENES } from './ui/art.js';
import { $, h, transition } from './ui/dom.js';
import { load, save } from './app/store.js';
import { dayKey } from './app/model.js';
import * as home from './app/home.js';
import { buildSetup } from './app/setup.js';
import { buildAdd } from './app/add.js';
import { buildGate, buildParents } from './app/parents.js';

let screen = null;
let shownTheme = null;
let noteTimer;

const ctx = {
  state: null,
  today: '',
  version: __APP_VERSION__,
  save: () => save(ctx.state),
  go,
  note,
};

const SCREENS = {
  setup: () => buildSetup(ctx),
  home: () => home.buildHome(),
  add: () => buildAdd(ctx),
  gate: () => buildGate(ctx),
  parents: () => buildParents(ctx),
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
  if (screen === 'home') home.renderTop();
  $('main').replaceWith(SCREENS[screen]());
  if (screen === 'home') home.placeRider(false);
}

function go(next) {
  home.reset();
  screen = next;
  return transition(render);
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
  if (screen === 'home') go('home');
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
  home.init(ctx);
  screen = ctx.state.setupDone ? 'home' : 'setup';
  render();
  document.addEventListener('visibilitychange', () => document.hidden || checkDay());
  setInterval(checkDay, 30_000);
}

// A new version waits until someone taps Update, so it never reloads in the middle of a task.
const updateSW = registerSW({
  onNeedRefresh() {
    const pill = $('update');
    pill.textContent = 'Update';
    pill.onclick = () => updateSW(true);
    pill.classList.add('show');
  },
});

start();
