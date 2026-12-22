// The parent area behind the PIN, in four pages:
// Tasks (each boy's tasks, with Add and Edit), Today (what was marked done, with Send back),
// Week (what was skipped most) and Settings (in settings.js).
import { UI, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import {
  ROUTINES,
  STARS_MAX,
  STICKER_IDS,
  repeatText,
  starsFor,
  setStars,
  isDone,
  tasksFor,
  doneToday,
  sendBack,
  weekReport,
  levelOf,
  starsToNext,
} from './model.js';
import { picOf, startWait } from './home.js';
import { checkPin } from './pin.js';
import { buildPinPad } from './pinpad.js';
import { buildSettings } from './settings.js';

const PAGES = [
  ['tasks', 'Tasks'],
  ['today', 'Today'],
  ['week', 'Week'],
  ['settings', 'Settings'],
];
const HINTS = {
  tasks: 'Tap a star to change how many stars a task earns. Tap the pencil to edit, add a photo or delete.',
  today: 'Send back puts a task on his list again. He keeps its stars.',
  week: 'The seven days before today. Only tasks that repeat are counted.',
  settings: 'Changes are saved as you make them.',
};
const STICKER_COUNT = Object.values(STICKER_IDS).flat().length;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const timeText = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function buildGate(ctx) {
  const pad = buildPinPad({
    title: 'Parents only',
    onEnter: async (pin) => {
      if (await checkPin(pin, ctx.state.pin)) {
        ctx.parentPage = 'tasks';
        ctx.parentPlace = null;
        ctx.go('parents');
      }
      else pad.ask({ text: 'Wrong PIN', shake: true });
    },
  });
  return h(
    'main',
    { id: 'main', class: 'setup' },
    h(
      'div',
      { class: 'panel' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }),
      pad.el,
    ),
  );
}

export function buildParents(ctx) {
  const { state, today } = ctx;
  const cols = h('div', { class: 'cols' });
  // Coming back from Add or Edit, the lists are where they were left.
  const places = () => [cols.scrollTop, ...[...cols.querySelectorAll('.rows')].map((list) => list.scrollTop)];
  const leaveFor = (prepare) => {
    ctx.parentPlace = places();
    ctx.go('add', prepare);
  };

  const kidHead = (id, who, ...more) =>
    h('h2', {}, h('span', { class: 'emblem', art: EMBLEMS[who.theme] }), h('span', { class: 'label', text: who.name }), h('span', { class: 'stars', art: UI.star }, String(who.stars)), ...more);

  // Today: what each boy marked done, newest first, with his totals.
  function paintToday() {
    cols.replaceChildren(
      ...Object.entries(state.kids).map(([id, who]) => {
        const done = doneToday(state, id, today);
        const all = tasksFor(state, id, today).length;
        const { level } = levelOf(who.stars, state.settings);
        return h(
          'section',
          { class: 'box' },
          kidHead(id, who),
          h('p', {
            class: 'totals',
            text: `Level ${level} · ${plural(starsToNext(who.stars, state.settings), 'star')} to Level ${level + 1} · ${who.stickers.length} of ${STICKER_COUNT} stickers`,
          }),
          h('h3', { text: all ? `${done.length} of ${all} done today` : 'No tasks today' }),
          done.length
            ? h(
                'ul',
                { class: 'rows' },
                ...done.map(({ task, at, stars }) =>
                  h(
                    'li',
                    {},
                    picOf(task),
                    h('span', { class: 'words' }, h('span', { class: 'name', text: task.name }), h('span', { class: 'sub', text: `${at ? `${timeText(at)} · ` : ''}${plural(stars, 'star')}` })),
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'sendback press',
                        art: UI.redo,
                        'aria-label': `Send back ${task.name}`,
                        onclick: (e) => {
                          if (!sendBack(state, task, today)) return;
                          startWait(e); // the next row slides under the finger: a second tap there does nothing
                          ctx.save();
                          ctx.note(`Sent back to ${who.name}`);
                          paintToday();
                        },
                      },
                      'Send back',
                    ),
                  ),
                ),
              )
            : all
              ? h('p', { class: 'none', text: 'Nothing marked done yet' })
              : null,
        );
      }),
    );
  }

  // Week: for each repeating task, how many of the last seven days it was skipped. Most skipped first.
  function paintWeek() {
    cols.replaceChildren(
      ...Object.entries(state.kids).map(([id, who]) => {
        const rows = weekReport(state, id, today);
        return h(
          'section',
          { class: 'box' },
          kidHead(id, who),
          rows.length
            ? h(
                'ul',
                { class: 'rows' },
                ...rows.map(({ task, due, missed }) =>
                  h(
                    'li',
                    {},
                    picOf(task),
                    h(
                      'span',
                      { class: 'words' },
                      h('span', { class: 'name', text: task.name }),
                      h('span', { class: 'sub', text: missed ? `Skipped ${missed} of ${plural(due, 'day')}` : `Done on ${due === 1 ? 'its day' : `all ${due} days`}` }),
                    ),
                    missed ? h('span', { class: 'missed', 'aria-hidden': 'true', text: String(missed) }) : h('span', { class: 'missed none-missed', 'aria-hidden': 'true', art: UI.check }),
                  ),
                ),
              )
            : h('p', { class: 'none', text: 'Nothing to show yet. Tasks that repeat appear here after their first day.' }),
        );
      }),
    );
  }

  function paint() {
    cols.replaceChildren(
      ...Object.entries(state.kids).map(([id, who]) => {
        // In the order of the day, as on the boy's own screen; inside a routine, in the order they were added.
        const rank = (task) => ROUTINES.findIndex((routine) => routine.id === task.routine);
        const tasks = state.tasks.filter((task) => task.kid === id).sort((a, b) => rank(a) - rank(b));
        return h(
          'section',
          { class: 'box' },
          h(
            'h2',
            {},
            h('span', { class: 'emblem', art: EMBLEMS[who.theme] }),
            h('span', { class: 'label', text: who.name }),
            h('span', { class: 'stars', art: UI.star }, String(who.stars)),
            h(
              'button',
              { type: 'button', class: 'check press', art: UI.plus, 'aria-label': `Add a task for ${who.name}`, onclick: () => leaveFor(() => (ctx.addFor = id)) },
              'Add',
            ),
          ),
          tasks.length
            ? h(
                'ul',
                { class: 'rows' },
                ...tasks.map((task) => {
                  const worth = starsFor(state, task);
                  const worthLabel = (n) => `${task.name} earns ${n} ${n === 1 ? 'star' : 'stars'}. Tap to change.`;
                  return h(
                    'li',
                    {},
                    picOf(task),
                    h(
                      'span',
                      { class: 'words' },
                      h('span', { class: 'name', text: task.name }),
                      h('span', {
                        class: 'sub',
                        text: `${ROUTINES.find((r) => r.id === task.routine).label} · ${repeatText(task)}${task.minutes ? ` · ${task.minutes} min` : ''}${task.must ? '' : ' · Optional'}${task.repeat === 'once' && isDone(state, task, today) ? ' · Done' : ''}`,
                      }),
                    ),
                    // How many stars this task earns. Each tap adds one; after the most it starts again at 1.
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'worth press',
                        'aria-label': worthLabel(worth),
                        art: UI.star,
                        // Only this button changes, so a scrolled list stays where it is.
                        onclick: (e) => {
                          const now = starsFor(state, task);
                          const next = now >= STARS_MAX ? 1 : now + 1;
                          setStars(state, task, next);
                          ctx.save();
                          e.currentTarget.lastChild.textContent = String(next);
                          e.currentTarget.setAttribute('aria-label', worthLabel(next));
                        },
                      },
                      String(worth),
                    ),
                    h('button', {
                      type: 'button',
                      class: 'bin press',
                      'aria-label': `Edit ${task.name}`,
                      art: UI.pencil,
                      onclick: () => leaveFor(() => (ctx.edit = task.id)),
                    }),
                  );
                }),
              )
            : h('p', { class: 'none', text: 'No tasks yet' }),
        );
      }),
    );
  }
  const hint = h('p');
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Parent pages' });
  const main = h('main', { id: 'main', class: 'add parents' });
  function show(page) {
    ctx.parentPage = page;
    main.dataset.page = page;
    tabs.replaceChildren(
      ...PAGES.map(([id, label]) => h('button', { type: 'button', class: 'tab press', 'aria-pressed': String(id === page), text: label, onclick: () => id !== ctx.parentPage && show(id) })),
    );
    hint.textContent = HINTS[page];
    if (page === 'today') paintToday();
    else if (page === 'week') paintWeek();
    else if (page === 'settings') {
      const again = () => {
        const top = cols.scrollTop;
        show('settings');
        cols.scrollTop = top;
      };
      // A new theme changes the whole screen's colours and scene; Change PIN is a screen of its own.
      const leave = (to) => {
        ctx.parentPlace = [cols.scrollTop];
        ctx.go(to);
      };
      cols.replaceChildren(...buildSettings(ctx, again, leave));
    } else paint();
    cols.scrollTop = 0;
  }
  show(PAGES.some(([id]) => id === ctx.parentPage) ? ctx.parentPage : 'tasks');
  // A boy's timer can be answered ("Did you finish?") on top of these pages: the numbers then change under them.
  // Settings shows none of them, and a field being typed in there is left alone.
  ctx.repaintParents = () => {
    if (!main.isConnected || ctx.parentPage === 'settings') return;
    const at = places();
    show(ctx.parentPage);
    cols.scrollTop = at[0];
    cols.querySelectorAll('.rows').forEach((list, i) => (list.scrollTop = at[i + 1] ?? 0));
  };
  const place = ctx.parentPlace;
  ctx.parentPlace = null;
  if (place) {
    // Once the screen is in the page.
    queueMicrotask(() => {
      cols.scrollTop = place[0];
      cols.querySelectorAll('.rows').forEach((list, i) => (list.scrollTop = place[i + 1] ?? 0));
    });
  }

  main.append(
    h('header', { class: 'bar' }, h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }), h('h1', { text: 'Parents' }), tabs),
    cols,
    h('footer', { class: 'foot' }, hint),
  );
  return main;
}
