// Add a task: tap a ready-made picture, or make your own.
// The name box works with the microphone on the iPad keyboard, so a task can be spoken.
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import { ROUTINES, WEEKDAYS, TASK_NAME_MAX, addTask, removeTask, cleanText, isForDay, repeatText } from './model.js';
import { PRESETS, PICTURES } from './presets.js';

export function buildAdd(ctx) {
  const { state, today } = ctx;
  const kidId = state.active;
  const who = state.kids[kidId];
  const addedNow = new Map(); // preset -> task added during this visit, so a wrong tap can be taken back

  const added = (task) => (isForDay(task, today) ? 'Added' : `Added for ${repeatText(task)}`);

  /* ---------- ready-made ---------- */

  const tiles = h('div', { class: 'picks' });
  function paintTiles() {
    tiles.replaceChildren(
      ...PRESETS.map((preset) => {
        const mine = addedNow.get(preset.preset);
        const onList = !mine && state.tasks.some((task) => task.kid === kidId && task.preset === preset.preset);
        return h(
          'button',
          {
            type: 'button',
            class: 'pick press',
            disabled: onList,
            'aria-pressed': String(Boolean(mine) || onList),
            onclick: () => {
              if (mine) {
                removeTask(state, mine.id);
                addedNow.delete(preset.preset);
                ctx.note('Taken off');
              } else {
                const task = addTask(state, kidId, preset, today);
                addedNow.set(preset.preset, task);
                ctx.note(added(task));
              }
              ctx.save();
              paintTiles();
            },
          },
          h('span', { class: 'pic', art: ICONS[preset.icon] }),
          h('span', { class: 'name', text: preset.name }),
          mine || onList ? h('span', { class: 'tick', art: UI.check }) : null,
        );
      }),
    );
  }
  paintTiles();

  /* ---------- make your own ---------- */

  const form = { icon: 'other', routine: 'anytime', repeat: 'daily', days: new Set([1, 2, 3, 4, 5]) };
  const name = h('input', {
    type: 'text',
    maxlength: String(TASK_NAME_MAX),
    autocomplete: 'off',
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
    placeholder: 'Task name',
    'aria-label': 'Task name',
    oninput: () => refresh(),
    onkeydown: (e) => e.key === 'Enter' && name.blur(),
  });
  const save = h('button', { type: 'button', class: 'go press', art: UI.plus, onclick: submit }, 'Add');
  const pictures = h('div', { class: 'opts pictures', role: 'group', 'aria-label': 'Picture' });
  const routines = h('div', { class: 'opts when', role: 'group', 'aria-label': 'When' });
  const repeats = h('div', { class: 'opts', role: 'group', 'aria-label': 'How often' });
  const days = h('div', { class: 'opts days', role: 'group', 'aria-label': 'Days' });

  const option = (label, pressed, onclick, art) =>
    h('button', { type: 'button', class: 'opt press', 'aria-pressed': String(pressed), art, onclick }, label);

  function refresh() {
    pictures.replaceChildren(
      ...PICTURES.map((icon) => {
        const button = option('', form.icon === icon, () => {
          form.icon = icon;
          refresh();
        }, ICONS[icon]);
        button.setAttribute('aria-label', icon === 'other' ? 'Star picture' : `${PRESETS.find((p) => p.icon === icon).name} picture`);
        return button;
      }),
    );
    routines.replaceChildren(
      ...ROUTINES.map((routine) =>
        option(routine.label, form.routine === routine.id, () => {
          form.routine = routine.id;
          refresh();
        }, ROUTINE_ICONS[routine.id]),
      ),
    );
    repeats.replaceChildren(
      ...[
        ['daily', 'Every day'],
        ['days', 'Some days'],
        ['once', 'Just once'],
      ].map(([id, label]) =>
        option(label, form.repeat === id, () => {
          form.repeat = id;
          refresh();
        }),
      ),
    );
    days.hidden = form.repeat !== 'days';
    days.replaceChildren(
      ...WEEKDAYS.map((label, i) => [label, i])
        // Monday first, Sunday last.
        .sort((a, b) => ((a[1] + 6) % 7) - ((b[1] + 6) % 7))
        .map(([label, i]) =>
          option(label, form.days.has(i), () => {
            if (form.days.has(i)) form.days.delete(i);
            else form.days.add(i);
            refresh();
          }),
        ),
    );
    save.disabled = !cleanText(name.value, TASK_NAME_MAX) || (form.repeat === 'days' && form.days.size === 0);
  }

  function submit() {
    const text = cleanText(name.value, TASK_NAME_MAX);
    if (!text || (form.repeat === 'days' && !form.days.size)) return;
    const task = addTask(state, kidId, { name: text, icon: form.icon, routine: form.routine, repeat: form.repeat, days: form.days }, today);
    ctx.save();
    name.blur();
    ctx.note(added(task));
    ctx.go('home');
  }
  refresh();

  return h(
    'main',
    { id: 'main', class: 'add' },
    h(
      'header',
      { class: 'bar' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }),
      h('h1', { text: 'Add a task' }),
      h('span', { class: 'for' }, h('span', { class: 'emblem', art: EMBLEMS[who.theme] }), h('span', { class: 'label', text: who.name })),
    ),
    h(
      'div',
      { class: 'cols' },
      h('section', { class: 'box' }, h('h2', { text: 'Tap to add' }), tiles),
      h(
        'section',
        { class: 'box own' },
        h('h2', { text: 'Make your own' }),
        name,
        pictures,
        h('h3', { text: 'When' }),
        routines,
        h('h3', { text: 'How often' }),
        repeats,
        days,
        save,
      ),
    ),
  );
}
