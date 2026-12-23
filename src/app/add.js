// Add a task: pick a ready-made picture or type your own, then choose when, how often and the timer.
// The name box works with the microphone on the iPad keyboard, so a task can be spoken.
// From the parent area the same screen also edits a task: must-do, stars, a photo, a recorded voice, delete.
import { ICONS, UI, ROUTINE_ICONS, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import {
  ROUTINES,
  WEEKDAYS,
  TASK_NAME_MAX,
  TIMER_CHOICES,
  STARS_MAX,
  addTask,
  editTask,
  removeTask,
  moveTask,
  placeIn,
  starsFor,
  cleanText,
  isForDay,
  hasPreset,
  presetTask,
  wasAway,
  repeatText,
  timerText,
  dayPlus,
  lastPlanDay,
  planDay,
} from './model.js';
import { PRESETS, PICTURES } from './presets.js';
import * as media from './media.js';
import { picOf, sayTask } from './home.js';

const SCHOOL_DAYS = [1, 2, 3, 4, 5];
const blank = () => ({ preset: null, icon: 'other', routine: 'anytime', repeat: 'daily', days: new Set(SCHOOL_DAYS), minutes: 0, from: null, must: true, stars: null });
const fromPreset = (preset) => ({
  ...blank(),
  preset: preset.preset,
  icon: preset.icon,
  routine: preset.routine,
  repeat: preset.repeat,
  days: new Set(preset.days ?? SCHOOL_DAYS),
  minutes: preset.minutes ?? 0,
});
const fromTask = (task) => ({
  preset: task.preset,
  icon: task.icon,
  routine: task.routine,
  repeat: task.repeat,
  days: new Set(task.repeat === 'days' ? task.days : SCHOOL_DAYS),
  minutes: task.minutes,
  from: task.from,
  must: task.must,
  stars: task.stars,
});

export function buildAdd(ctx) {
  const { state, today } = ctx;
  // A parent arrives with `ctx.edit` (a task to change) or `ctx.addFor` (the boy to add for).
  const editing = state.tasks.find((task) => task.id === ctx.edit) ?? null;
  const parent = Boolean(editing || ctx.addFor);
  ctx.parentAdd = parent; // this screen is part of the parent area, which closes by itself when left alone
  const kidId = editing?.kid ?? ctx.addFor ?? state.active;
  ctx.edit = null;
  ctx.addFor = null;
  const who = state.kids[kidId];
  // Opened from the little brother's own screen, with the PIN: it goes back there.
  const toHome = Boolean(ctx.addHome);
  ctx.addHome = null;
  const leave = () => ctx.go(parent && !toHome ? 'parents' : 'home');
  // A ready-made task tapped on the home screen arrives already picked.
  const first = editing ? null : PRESETS.find((preset) => preset.preset === ctx.pick && !hasPreset(state, kidId, preset.preset));
  ctx.pick = null;
  let form = editing ? fromTask(editing) : first ? fromPreset(first) : blank();
  const tomorrow = dayPlus(today, 1);

  /* ---------- ready-made ---------- */

  // Why a ticked tile cannot be picked, with the days the task is on his list: it may not be on today's.
  const hasAlready = (preset, except = null) => `${who.name} has ${preset.name} already (${repeatText(presetTask(state, kidId, preset.preset, except))})`;

  // A tile fills in the details on the right. Nothing is added until Add is tapped. A ready-made task that is
  // on the boy's list cannot be picked again: each can be there once.
  const tiles = h('div', { class: 'picks' });
  function paintTiles() {
    if (editing) return;
    tiles.replaceChildren(
      ...PRESETS.map((preset) => {
        const picked = form.preset === preset.preset;
        const onList = hasPreset(state, kidId, preset.preset);
        return h(
          'button',
          {
            type: 'button',
            class: 'pick press',
            'aria-pressed': String(picked),
            'aria-disabled': onList ? 'true' : null,
            onclick: () => {
              if (onList) {
                ctx.note(hasAlready(preset));
                return;
              }
              const keep = { must: form.must, stars: form.stars };
              if (picked) {
                form = { ...blank(), ...keep };
                name.value = '';
              } else {
                form = { ...fromPreset(preset), ...keep };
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

  /* ---------- photo, voice, delete (editing only) ---------- */

  const extras = h('div', { class: 'extras' });
  let recording = null; // the recording in progress
  let starting = false; // Record was tapped and the microphone is not running yet
  let sure = false; // Delete was tapped once

  function paintExtras() {
    if (!editing) return;
    const task = editing;
    const hasPhoto = task.photo && media.urlOf('photo', task.id);
    const hasVoice = task.voice && media.urlOf('voice', task.id);
    const button = (label, art, onclick, extra = '') => h('button', { type: 'button', class: `opt press${extra}`, art, onclick }, label);
    extras.replaceChildren(
      h('h3', { text: 'Photo on the card' }),
      h(
        'div',
        { class: 'media' },
        picOf(task),
        h(
          'div',
          { class: 'opts' },
          button(hasPhoto ? 'Change photo' : 'Choose photo', UI.camera, async () => {
            const blob = await media.choosePhoto();
            if (blob === false) ctx.note('That photo could not be used');
            if (!blob) return;
            try {
              await media.setMedia('photo', task.id, blob);
              task.photo = true;
              ctx.save();
            } catch {
              ctx.note('The photo could not be saved');
            }
            paintExtras();
          }),
          hasPhoto
            ? button('Remove', UI.trash, async () => {
                task.photo = false;
                ctx.save();
                await media.removeMedia('photo', task.id);
                paintExtras();
              })
            : null,
        ),
      ),
      h('h3', { text: 'Your voice saying the task (up to 8 seconds)' }),
      media.canRecord()
        ? h(
            'div',
            { class: 'opts' },
            recording
              ? button('Stop', UI.stop, () => recording?.stop(), ' live')
              : button(starting ? 'Starting' : hasVoice ? 'Record again' : 'Record', UI.mic, startRecording),
            hasVoice && !recording && !starting ? button('Play', UI.speaker, () => (ctx.state.settings.muted ? ctx.note('Sound is off') : media.playVoice(task.id))) : null,
            hasVoice && !recording && !starting
              ? button('Remove', UI.trash, async () => {
                  media.stopVoice();
                  task.voice = false;
                  ctx.save();
                  await media.removeMedia('voice', task.id);
                  paintExtras();
                })
              : null,
          )
        : h('p', { class: 'none', text: 'This iPad cannot record here' }),
      h('h3', { text: 'Hear it' }),
      h('div', { class: 'opts' }, button('Say the task', UI.speaker, () =>
          ctx.state.settings.muted ? ctx.note('Sound is off') : sayTask({ ...task, name: cleanText(name.value, TASK_NAME_MAX) || task.name }),
        )),
      ...mover(task),
      h(
        'div',
        { class: 'last' },
        sure
          ? h('button', {
              type: 'button',
              class: 'bin sure press',
              text: 'Delete this task',
              onclick: async () => {
                recording?.cancel();
                removeTask(state, task.id, today);
                ctx.save();
                await Promise.all([media.removeMedia('photo', task.id), media.removeMedia('voice', task.id)]).catch(() => {});
                ctx.note('Deleted');
                leave();
              },
            })
          : h(
              'button',
              {
                type: 'button',
                class: 'opt press',
                art: UI.trash,
                onclick: () => {
                  sure = true;
                  paintExtras();
                },
              },
              'Delete',
            ),
      ),
    );
  }

  // Its place among the tasks of its routine, as the boy sees them. Moved at once, like a photo.
  function mover(task) {
    const { at, of } = placeIn(state, task);
    if (of < 2) return [];
    const routine = ROUTINES.find((r) => r.id === task.routine).label;
    const arrow = (by, label, art) => {
      const button = h('button', {
        type: 'button',
        class: 'opt press',
        'aria-label': label,
        art,
        onclick: () => {
          if (!moveTask(state, task, by)) return;
          ctx.save();
          paintExtras();
        },
      });
      button.disabled = at + by < 0 || at + by >= of;
      return button;
    };
    return [
      h('h3', { text: `Place in ${routine}` }),
      h('div', { class: 'step', role: 'group', 'aria-label': `Place in ${routine}` }, arrow(-1, 'Move up', UI.up), h('span', { class: 'mins', role: 'status', text: `${at + 1} of ${of}` }), arrow(1, 'Move down', UI.down)),
    ];
  }

  // One recording at a time. Stop keeps it; leaving the screen, Save and Delete throw an unfinished one away,
  // so a good recording is never replaced by a cut-off one.
  async function startRecording() {
    if (starting || recording) return;
    const task = editing;
    media.stopVoice();
    starting = true;
    paintExtras();
    let mine;
    try {
      mine = await media.record();
    } catch {
      starting = false;
      ctx.note('The microphone is not allowed');
      if (extras.isConnected) paintExtras();
      return;
    }
    starting = false;
    if (!extras.isConnected) {
      mine.cancel(); // the screen was left while the iPad was asking for the microphone
      return;
    }
    recording = mine;
    paintExtras();
    const blob = await mine.done;
    recording = null;
    if (blob && state.tasks.includes(task)) {
      try {
        await media.setMedia('voice', task.id, blob);
        task.voice = true;
        ctx.save();
      } catch {
        ctx.note('The recording could not be saved');
      }
    }
    if (extras.isConnected) paintExtras();
  }

  /* ---------- details ---------- */

  const name = h('input', {
    type: 'text',
    maxlength: String(TASK_NAME_MAX),
    autocomplete: 'off',
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
    placeholder: editing ? 'Task name' : 'Or type a task',
    'aria-label': 'Task name',
    oninput: () => refresh(),
    onkeydown: (e) => e.key === 'Enter' && name.blur(),
  });
  const save = h('button', { type: 'button', class: 'go press', art: editing ? UI.check : UI.plus, onclick: submit }, editing ? 'Save' : 'Add');
  // The iPad's calendar also offers days that cannot be planned, and the field shows one until it is left.
  // A press on Add makes the field lose focus first, which puts the earlier day back: so the press itself
  // notes what the field showed, and Add then refuses instead of saving a day that was not on screen.
  const unplannable = () => form.repeat === 'once' && Boolean(dayInput.value) && !planDay(dayInput.value, today);
  let refusedDay = false;
  save.addEventListener('pointerdown', () => (refusedDay = unplannable()));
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
    // A date typed on a keyboard passes through half-typed dates, so only a day that can be planned is taken here.
    onchange: () => {
      const day = planDay(dayInput.value, today);
      if (day) {
        form.from = day;
        refresh();
      } else if (!dayInput.value) {
        // Cleared with the picker's own button: the day chosen before stays, and the field shows it again.
        setTimeout(() => document.activeElement === dayInput || refresh(), 0);
      }
    },
    // Leaving the field with a day that cannot be planned: say so, and show the day chosen before.
    onblur: () => {
      if (dayInput.value && !planDay(dayInput.value, today)) ctx.note('Pick a day in the next 3 months');
      refresh();
    },
  });
  const dayRow = h('div', { class: 'whichday' }, dayChips, dayInput);
  const less = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Shorter timer', text: '−', onclick: () => stepTimer(-1) });
  const more = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Longer timer', text: '+', onclick: () => stepTimer(1) });
  const minutesText = h('span');
  const minutes = h('span', { class: 'mins', role: 'status', art: UI.clock }, minutesText);

  // Parents only: is it a must-do, and how many stars it earns.
  const must = h('button', { type: 'button', class: 'opt press', onclick: () => ((form.must = !form.must), refresh()) }, 'Must do');
  // A new task can go on both boys' lists at once.
  let forBoth = false;
  const everyone = Object.values(state.kids)
    .map((each) => each.name)
    .join(' and ');
  const whose = h('span', { class: 'label', text: who.name });
  const brother = h('span', { class: 'emblem', art: EMBLEMS[Object.entries(state.kids).find(([id]) => id !== kidId)[1].theme] });
  const both = h('button', { type: 'button', class: 'opt press', onclick: () => ((forBoth = !forBoth), refresh()) }, 'For both');
  const fewer = h('button', { type: 'button', class: 'opt press', 'aria-label': 'Fewer stars', text: '−', onclick: () => stepStars(-1) });
  const extra = h('button', { type: 'button', class: 'opt press', 'aria-label': 'More stars', text: '+', onclick: () => stepStars(1) });
  const worthText = h('span');
  const worth = h('span', { class: 'mins worth-n', role: 'status', art: UI.star }, worthText);
  const usual = state.settings.starsPerTask;
  const stars = () => form.stars ?? usual;

  const option = (label, pressed, onclick, art) =>
    h('button', { type: 'button', class: 'opt press', 'aria-pressed': String(pressed), art, onclick }, label);

  function stepTimer(by) {
    const at = TIMER_CHOICES.indexOf(form.minutes);
    form.minutes = TIMER_CHOICES[Math.min(TIMER_CHOICES.length - 1, Math.max(0, at + by))];
    refresh();
  }

  function stepStars(by) {
    form.stars = Math.min(STARS_MAX, Math.max(1, stars() + by));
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
          // The form grows by a row of days or a date: Save stays in view.
          save.scrollIntoView({ block: 'nearest' });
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
    const chosen = form.from && form.from > today ? form.from : today;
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
    must.setAttribute('aria-pressed', String(form.must));
    both.setAttribute('aria-pressed', String(forBoth));
    whose.textContent = forBoth ? everyone : who.name;
    brother.hidden = !forBoth;
    worthText.textContent = `${stars()} ${stars() === 1 ? 'star' : 'stars'}`;
    fewer.disabled = stars() <= 1;
    extra.disabled = stars() >= STARS_MAX;
    save.disabled = !cleanText(name.value, TASK_NAME_MAX) || (form.repeat === 'days' && form.days.size === 0);
  }

  // Adds the task and stays here with an empty form, so several can be added in a row. Saving a change goes back.
  function submit() {
    const text = cleanText(name.value, TASK_NAME_MAX);
    if (!text || (form.repeat === 'days' && !form.days.size)) return;
    // Nothing is saved for a day other than the one that was on screen: say so, and show the day chosen before.
    if (refusedDay || unplannable()) {
      refusedDay = false;
      ctx.note('Pick a day in the next 3 months');
      refresh();
      return;
    }
    name.blur();
    // A ready-made task given another name is the family's own task. One typed under a ready-made name is
    // that ready-made task.
    if (form.preset && PRESETS.find((preset) => preset.preset === form.preset)?.name !== text) form.preset = null;
    if (!form.preset) form.preset = PRESETS.find((preset) => preset.name.toLowerCase() === text.toLowerCase())?.preset ?? null;
    if (editing) {
      // A task renamed to a ready-made task he has would be that task a second time.
      const renamed = text.toLowerCase() !== editing.name.toLowerCase();
      if (renamed && presetTask(state, editing.kid, form.preset, editing.id)) {
        ctx.note(hasAlready(PRESETS.find((preset) => preset.preset === form.preset), editing.id));
        return;
      }
      recording?.cancel();
      editTask(state, editing, { ...form, name: text }, today);
      ctx.save();
      ctx.note('Saved');
      leave();
      return;
    }
    // Each ready-made task can be on a boy's list once. "For both" leaves out a brother who has it already.
    const hasIt = (id) => hasPreset(state, id, form.preset);
    if (hasIt(kidId)) {
      ctx.note(hasAlready(PRESETS.find((preset) => preset.preset === form.preset)));
      return;
    }
    const others = forBoth ? Object.keys(state.kids).filter((id) => id !== kidId) : [];
    const skipped = others.filter(hasIt);
    const [task] = [kidId, ...others.filter((id) => !skipped.includes(id))].map((id) => {
      const added = addTask(state, id, { ...form, name: text }, today);
      if (form.stars != null && form.stars !== usual) added.stars = form.stars;
      return added;
    });
    const forWhom = !forBoth ? '' : skipped.length ? ` for ${who.name}` : ' for both';
    const already = skipped.length ? `. ${state.kids[skipped[0]].name} has it already` : '';
    ctx.save();
    name.value = '';
    form = blank();
    forBoth = false;
    paintTiles();
    refresh();
    // On his day off it does not show today: say so.
    const later = wasAway(state, today, kidId) && isForDay(task, today) ? ', for after the day off' : '';
    ctx.note(`${isForDay(task, today) ? `Added${forWhom}${later}` : `Added${forWhom}, for ${repeatText(task)}`}${already}`);
  }

  if (editing) name.value = editing.name;
  else if (first) name.value = first.name;
  paintTiles();
  paintExtras();
  refresh();

  // Leaving Edit without Save: the details go back as they were, and a note says so. (A photo or a recording
  // is kept as soon as it is made.)
  const picture = () =>
    JSON.stringify([
      cleanText(name.value, TASK_NAME_MAX),
      form.icon,
      form.routine,
      form.repeat,
      form.repeat === 'days' ? [...form.days].sort() : 0,
      form.repeat === 'once' && form.from > today ? form.from : 0,
      form.minutes,
      form.must,
      stars(),
    ]);
  const asOpened = picture();
  function back() {
    recording?.cancel();
    if (editing && picture() !== asOpened) ctx.note('Changes not saved');
    leave();
  }

  return h(
    'main',
    { id: 'main', class: editing ? 'add editing' : 'add' },
    h(
      'header',
      { class: 'bar' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: back }),
      h('h1', { text: editing ? 'Edit task' : 'Add a task' }),
      // Both emblems stand in the order of the two names.
      h('span', { class: 'for' }, ...(kidId === 'big' ? [h('span', { class: 'emblem', art: EMBLEMS[who.theme] }), brother] : [brother, h('span', { class: 'emblem', art: EMBLEMS[who.theme] })]), whose),
    ),
    h(
      'div',
      { class: 'cols' },
      editing ? h('section', { class: 'box' }, h('h2', { text: 'Photo, voice and place' }), extras) : h('section', { class: 'box' }, h('h2', { text: 'Pick a task' }), tiles),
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
        parent ? h('h3', { text: 'For parents' }) : null,
        parent ? h('div', { class: 'last grown' }, h('div', { class: 'opts' }, must, editing ? null : both), h('div', { class: 'step', role: 'group', 'aria-label': 'Stars' }, fewer, worth, extra)) : null,
        h('div', { class: 'last' }, h('div', { class: 'step', role: 'group', 'aria-label': 'Timer' }, less, minutes, more), save),
      ),
    ),
  );
}
