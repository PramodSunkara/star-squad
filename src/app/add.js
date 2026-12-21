// Add a task: pick a ready-made picture or type your own, then choose when, how often and the timer.
// The name box works with the microphone on the iPad keyboard, so a task can be spoken.
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import { ROUTINES, WEEKDAYS, TASK_NAME_MAX, TIMER_CHOICES, addTask, cleanText, isForDay, repeatText, timerText, dayPlus, lastPlanDay, planDay } from './model.js';
import { PRESETS, PICTURES } from './presets.js';

const SCHOOL_DAYS = [1, 2, 3, 4, 5];
const blank = () => ({ preset: null, icon: 'other', routine: 'anytime', repeat: 'daily', days: new Set(SCHOOL_DAYS), minutes: 0, from: null });
const fromPreset = (preset) => ({
  preset: preset.preset,
  icon: preset.icon,
  routine: preset.routine,
  repeat: preset.repeat,
  days: new Set(preset.days ?? SCHOOL_DAYS),
  minutes: preset.minutes ?? 0,
  from: null,
});

export function buildAdd(ctx) {
  const { state, today } = ctx;
  const kidId = state.active;
  const who = state.kids[kidId];
  // A ready-made task tapped on the home screen arrives already picked.
  const first = PRESETS.find((preset) => preset.preset === ctx.pick);
  ctx.pick = null;
  let form = first ? fromPreset(first) : blank();
  const tomorrow = dayPlus(today, 1);

  /* ---------- ready-made ---------- */

  // A tile fills in the details on the right. Nothing is added until Add is tapped, and a task may be added again.
  const tiles = h('div', { class: 'picks' });
  function paintTiles() {
    tiles.replaceChildren(
      ...PRESETS.map((preset) => {
        const picked = form.preset === preset.preset;
        const onList = state.tasks.some((task) => task.kid === kidId && task.preset === preset.preset);
        return h(
          'button',
          {
            type: 'button',
            class: 'pick press',
            'aria-pressed': String(picked),
            onclick: () => {
              if (picked) {
                form = blank();
                name.value = '';
              } else {
                form = fromPreset(preset);
                name.value = preset.name;
              }
              paintTiles();
              refresh();
            },
          },
          h('span', { class: 'pic', art: ICONS[preset.icon] }),
          h('span', { class: 'name', text: preset.name }),
          onList ? h('span', { class: 'tick', role: 'img', 'aria-label': 'On the list', art: UI.check }) : null,
        );
      }),
    );
  }

  /* ---------- details ---------- */

  const name = h('input', {
    type: 'text',
    maxlength: String(TASK_NAME_MAX),
    autocomplete: 'off',
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
    placeholder: 'Or type a task',
    'aria-label': 'Task name',
    oninput: () => refresh(),
    onkeydown: (e) => e.key === 'Enter' && name.blur(),
  });
  const save = h('button', { type: 'button', class: 'go press', art: UI.plus, onclick: submit }, 'Add');
  const pictures = h('div', { class: 'opts pictures', role: 'group', 'aria-label': 'Picture' });
  const routines = h('div', { class: 'opts when', role: 'group', 'aria-label': 'When' });
  const repeats = h('div', { class: 'opts', role: 'group', 'aria-label': 'How often' });
  const days = h('div', { class: 'opts days', role: 'group', 'aria-label': 'Days' });
  // A one-day task can be planned ahead: today, tomorrow, or a day from the iPad's own calendar.
  const dayChips = h('div', { class: 'opts', role: 'group', 'aria-label': 'Which day' });
  const dayInput = h('input', {
    type: 'date',
    min: today,
    max: lastPlanDay(today),
    'aria-label': 'Pick a day',
    onchange: () => {
      form.from = planDay(dayInput.value, today) ?? today;
      refresh();
    },
  });
  const dayRow = h('div', { class: 'whichday' }, dayChips, dayInput);
  const less = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Shorter timer', text: '−', onclick: () => stepTimer(-1) });
  const more = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Longer timer', text: '+', onclick: () => stepTimer(1) });
  const minutesText = h('span');
  const minutes = h('span', { class: 'mins', role: 'status', art: UI.clock }, minutesText);

  const option = (label, pressed, onclick, art) =>
    h('button', { type: 'button', class: 'opt press', 'aria-pressed': String(pressed), art, onclick }, label);

  function stepTimer(by) {
    const at = TIMER_CHOICES.indexOf(form.minutes);
    form.minutes = TIMER_CHOICES[Math.min(TIMER_CHOICES.length - 1, Math.max(0, at + by))];
    refresh();
  }

  function refresh() {
    pictures.replaceChildren(
      ...PICTURES.map((icon) => {
        const button = option('', form.icon === icon, () => {
          // A different picture makes it the child's own task, not the ready-made one.
          if (form.preset && icon !== form.icon) {
            form.preset = null;
            paintTiles();
          }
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
    dayRow.hidden = form.repeat !== 'once';
    const chosen = form.from ?? today;
    dayChips.replaceChildren(
      option('Today', chosen === today, () => {
        form.from = today;
        refresh();
      }),
      option('Tomorrow', chosen === tomorrow, () => {
        form.from = tomorrow;
        refresh();
      }),
    );
    if (dayInput.value !== chosen) dayInput.value = chosen;
    minutesText.textContent = timerText(form.minutes);
    less.disabled = form.minutes === TIMER_CHOICES[0];
    more.disabled = form.minutes === TIMER_CHOICES[TIMER_CHOICES.length - 1];
    save.disabled = !cleanText(name.value, TASK_NAME_MAX) || (form.repeat === 'days' && form.days.size === 0);
  }

  // Adds the task and stays here with an empty form, so several can be added in a row.
  function submit() {
    const text = cleanText(name.value, TASK_NAME_MAX);
    if (!text || (form.repeat === 'days' && !form.days.size)) return;
    const task = addTask(state, kidId, { ...form, name: text }, today);
    ctx.save();
    name.blur();
    name.value = '';
    form = blank();
    paintTiles();
    refresh();
    ctx.note(isForDay(task, today) ? 'Added' : `Added for ${repeatText(task)}`);
  }

  if (first) name.value = first.name;
  paintTiles();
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
      h('section', { class: 'box' }, h('h2', { text: 'Pick a task' }), tiles),
      h(
        'section',
        { class: 'box own' },
        h('h2', { text: 'Details' }),
        name,
        pictures,
        h('h3', { text: 'When' }),
        routines,
        h('h3', { text: 'How often' }),
        repeats,
        days,
        dayRow,
        h('div', { class: 'last' }, h('div', { class: 'step', role: 'group', 'aria-label': 'Timer' }, less, minutes, more), save),
      ),
    ),
  );
}
