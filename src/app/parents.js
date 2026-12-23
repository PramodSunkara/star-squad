// The parent area behind the PIN, in four pages:
// Tasks (each boy's tasks, with Edit; a new task, a whole routine or a bonus star), Today (what was marked
// done, with Send back; what is still to do, with Not today for a task or a whole routine; a bonus star),
// Week (what was skipped most) and Settings (in settings.js).
// On Tasks, a row swiped to either side is deleted; Undo brings it back.
import { UI, EMBLEMS, ROUTINE_ICONS } from '../ui/art.js';
import { $, h, guardSheet, shield } from '../ui/dom.js';
import { PRESETS } from './presets.js';
import {
  ROUTINES,
  STARS_MAX,
  STICKER_IDS,
  repeatText,
  starsFor,
  setStars,
  isDone,
  tasksFor,
  allTasksOf,
  pendingFor,
  offFor,
  skipToday,
  skipRoutine,
  putBack,
  removeTask,
  repeatsOf,
  giveBonus,
  wasAway,
  offTimes,
  offUntil,
  addOff,
  endOff,
  removeOff,
  dayPlus,
  dayText,
  weekdayOf,
  lastPlanDay,
  planDay,
  doneToday,
  sendBack,
  addTask,
  weekReport,
  levelOf,
  starsToNext,
} from './model.js';
import { picOf, startWait, missingSets } from './home.js';
import { checkPin } from './pin.js';
import * as media from './media.js';
import { buildPinPad } from './pinpad.js';
import { buildSettings } from './settings.js';

const PAGES = [
  ['tasks', 'Tasks'],
  ['today', 'Today'],
  ['week', 'Week'],
  ['settings', 'Settings'],
];
const HINTS = {
  tasks: 'Swipe a task to the side to delete it. Tap its star to change what it earns, its pencil to edit or move.',
  today: 'Days off: no tasks on the days you pick. Not today: one task or routine off for today. Send back: he does it again.',
  week: 'The seven days before today. Only tasks that repeat are counted.',
  settings: 'Changes are saved as you make them.',
};
const STICKER_COUNT = Object.values(STICKER_IDS).flat().length;

const UNDO_MS = 6000;
let sheet = null; // "Add a routine", open: { el, back }
let undoTimer = 0;
let afterUndo = null; // tidies up once a delete can no longer be undone
let unhook = null; // stops listening for other saves while Undo is offered

// The Undo pill goes; what was deleted stays deleted, and its photo and voice go too.
function hideUndo() {
  clearTimeout(undoTimer);
  const pill = $('undo');
  pill.classList.remove('show');
  pill.onclick = null;
  pill.inert = true;
  unhook?.();
  unhook = null;
  const tidy = afterUndo;
  afterUndo = null;
  tidy?.();
}

// Called when the screen changes or the page is drawn afresh: an open sheet and an offered Undo go with it.
export function leave() {
  if (afterUndo) hideUndo();
  if (!sheet) return;
  sheet.el.remove();
  sheet.back.remove();
  sheet = null;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const timeText = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function buildGate(ctx) {
  const pad = buildPinPad({
    title: 'Parents only',
    onEnter: async (pin) => {
      if (await checkPin(pin, ctx.state.pin)) {
        ctx.parentPage = 'tasks';
        ctx.parentPlace = null;
        // "Add a task" on the little brother's own screen leads here: with the PIN, straight on to the form for him.
        const kidId = ctx.gateFor;
        ctx.gateFor = null;
        // Back from that form goes to his own screen again, not into the open parent area.
        if (kidId && ctx.state.kids[kidId]) ctx.go('add', () => ((ctx.addFor = kidId), (ctx.addHome = true)));
        else ctx.go('parents');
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
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home', () => (ctx.gateFor = null)) }),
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
        const left = pendingFor(state, id, today);
        const off = offFor(state, id, today);
        const until = offUntil(state, id, today); // undefined: not a day off
        const coming = until === undefined ? offTimes(state, id, today)[0] : null; // planned for later
        const { level } = levelOf(who.stars, state.settings);
        // A row of what is still to do, or of what a parent took off today's list.
        const todo = (task, isOff) =>
          h(
            'li',
            {},
            picOf(task),
            h(
              'span',
              { class: 'words' },
              h('span', { class: 'name', text: task.name }),
              h('span', { class: 'sub', text: isOff ? `${ROUTINES.find((r) => r.id === task.routine).label} · Not today` : task.must ? 'To do' : 'Optional' }),
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'sendback press',
                art: isOff ? UI.redo : UI.off,
                'aria-label': isOff ? `Put ${task.name} back on today's list` : `Not today: ${task.name}`,
                onclick: (e) => {
                  if (!(isOff ? putBack(state, task, today) : skipToday(state, task, today))) return;
                  startWait(e); // the next row slides under the finger: a second tap there does nothing
                  ctx.save();
                  ctx.note(isOff ? `Back on ${who.name}’s list` : `Off ${who.name}’s list for today`);
                  repaint();
                },
              },
              isOff ? 'Put back' : 'Not today',
            ),
          );
        return h(
          'section',
          { class: 'box' },
          kidHead(
            id,
            who,
            // A star for kindness or help, on top of his tasks. He is told on his own screen.
            h(
              'button',
              {
                type: 'button',
                class: 'check press',
                art: UI.plus,
                'aria-label': `Give ${who.name} a bonus star`,
                onclick: (e) => {
                  giveBonus(state, id, today);
                  startWait(e);
                  ctx.save();
                  ctx.note(`Bonus star for ${who.name}`);
                  repaint();
                },
              },
              '1 star',
            ),
          ),
          h('p', {
            class: 'totals',
            text: `Level ${level} · ${plural(starsToNext(who.stars, state.settings), 'star')} to Level ${level + 1} · ${who.stickers.length} of ${STICKER_COUNT} stickers`,
          }),
          h(
            'div',
            { class: 'acts' },
            h(
              'button',
              {
                type: 'button',
                class: 'act press',
                art: UI.off,
                'aria-pressed': String(until !== undefined),
                'aria-label': until !== undefined ? `${who.name}: day off ${untilText(until)}. Change` : coming ? `${who.name}: days off from ${dayText(coming.from)}. Change` : `Days off for ${who.name}`,
                onclick: () => showDaysOff(id),
              },
              until !== undefined ? `Day off ${untilText(until)}` : coming ? `Days off from ${dayText(coming.from)}` : 'Days off',
            ),
          ),
          h('h3', { text: until !== undefined ? (done.length ? `Day off · ${done.length} done before` : 'Day off') : all ? `${done.length} of ${all} done today` : 'No tasks today' }),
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
                          repaint();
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
          left.length || off.length ? h('h3', { text: 'Still to do' }) : null,
          left.length || off.length
            ? h(
                'ul',
                { class: 'rows' },
                // Under a heading for each routine. A routine with more than one task left can go off
                // today's list whole, in one tap, for a day that runs differently.
                ...ROUTINES.flatMap((routine) => {
                  const mine = left.filter((task) => task.routine === routine.id);
                  if (!mine.length) return [];
                  const whole =
                    mine.length > 1
                      ? h(
                          'button',
                          {
                            type: 'button',
                            class: 'sendback press',
                            art: UI.off,
                            'aria-label': `Not today: all of ${who.name}’s ${routine.label} tasks`,
                            onclick: (e) => {
                              if (!skipRoutine(state, id, routine.id, today)) return;
                              startWait(e); // the rows below move up under the finger
                              ctx.save();
                              ctx.note(`${routine.label} is off ${who.name}’s list for today`);
                              repaint();
                            },
                          },
                          'All not today',
                        )
                      : null;
                  return [h('li', { class: 'grp', art: ROUTINE_ICONS[routine.id] }, h('span', { class: 'words', text: routine.label }), whole), ...mine.map((task) => todo(task, false))];
                }),
                ...off.map((task) => todo(task, true)),
              )
            : null,
        );
      }),
    );
  }
  // The page again, where it was scrolled to.
  function repaint() {
    const top = cols.scrollTop;
    paintToday();
    cols.scrollTop = top;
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
        // In the order of the day, as on the boy's own screen, under a heading for each routine.
        const tasks = allTasksOf(state, id);
        const extras = repeatsOf(state, id);
        return h(
          'section',
          { class: 'box' },
          kidHead(id, who),
          // What a parent adds, always in the same place: one task, a whole ready-made routine, a bonus star.
          h(
            'div',
            { class: 'acts', role: 'group', 'aria-label': `Add for ${who.name}` },
            h('button', { type: 'button', class: 'act main press', art: UI.plus, 'aria-label': `Add a task for ${who.name}`, onclick: () => leaveFor(() => (ctx.addFor = id)) }, 'Task'),
            h('button', { type: 'button', class: 'act press', art: UI.plus, 'aria-label': `Add a routine for ${who.name}`, onclick: () => showRoutines(id) }, 'Routine'),
            // A star for kindness or help, on top of his tasks. He is told on his own screen.
            h(
              'button',
              {
                type: 'button',
                class: 'act press',
                art: UI.star,
                'aria-label': `Give ${who.name} a bonus star`,
                onclick: (e) => {
                  giveBonus(state, id, today);
                  startWait(e);
                  ctx.save();
                  ctx.note(`Bonus star for ${who.name}`);
                  repaintTasks();
                },
              },
              '+1 star',
            ),
            // Ready-made tasks that are on his list more than once, from the time they could be added again
            // and again: one tap takes the extra ones off. Shown only while there are any.
            extras.length
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'act wide press',
                    art: UI.trash,
                    onclick: (e) => {
                      startWait(e);
                      deleteTasks(extras, `Removed ${plural(extras.length, 'repeated task')}`);
                    },
                  },
                  `Remove ${plural(extras.length, 'repeated task')}`,
                )
              : null,
          ),
          tasks.length
            ? h(
                'ul',
                { class: 'rows' },
                ...tasks.flatMap((task, i) => {
                  const worth = starsFor(state, task);
                  const worthLabel = (n) => `${task.name} earns ${n} ${n === 1 ? 'star' : 'stars'}. Tap to change.`;
                  const routine = ROUTINES.find((r) => r.id === task.routine);
                  const head = i === 0 || tasks[i - 1].routine !== task.routine ? h('li', { class: 'grp', art: ROUTINE_ICONS[routine.id] }, routine.label) : null;
                  const row = h(
                    'li',
                    { class: 'task' },
                    picOf(task),
                    h(
                      'span',
                      { class: 'words' },
                      h('span', { class: 'name', text: task.name }),
                      h('span', {
                        class: 'sub',
                        text: `${repeatText(task)}${task.minutes ? ` · ${task.minutes} min` : ''}${task.must ? '' : ' · Optional'}${task.repeat === 'once' && isDone(state, task, today) ? ' · Done' : ''}`,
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
                  swipeToDelete(row, [task], `Deleted ${task.name}`);
                  return head ? [head, row] : [row];
                }),
              )
            : h('p', { class: 'none', text: 'No tasks yet' }),
        );
      }),
    );
  }
  // The Tasks page again, each list where it was scrolled to.
  function repaintTasks() {
    const at = places();
    paint();
    cols.scrollTop = at[0];
    cols.querySelectorAll('.rows').forEach((list, i) => (list.scrollTop = at[i + 1] ?? 0));
  }

  // Deletes tasks at once and offers Undo for a few seconds. Undo puts everything back as it was, stars and
  // days in a row included; their photos and voices are only dropped once Undo is gone.
  function deleteTasks(tasks, text) {
    if (afterUndo) hideUndo();
    const before = structuredClone(state);
    for (const task of tasks) removeTask(state, task.id, today);
    ctx.save();
    // Undo puts the whole saved data back, so it is only offered until something else is saved: a star given,
    // a routine added or a boy's timer answered after the delete stays.
    ctx.onSave = hideUndo;
    unhook = () => (ctx.onSave = null);
    repaintTasks();
    ctx.note(text);
    const pill = $('undo');
    pill.replaceChildren();
    pill.insertAdjacentHTML('beforeend', UI.undo);
    pill.append('Undo');
    pill.onclick = () => {
      afterUndo = null;
      hideUndo(); // also stops listening for saves, before the save below
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, before);
      ctx.save();
      repaintTasks();
      ctx.note('Put back');
    };
    // Bottom right, above the hint, clear of the note in the middle.
    const box = $('app').getBoundingClientRect();
    const foot = main.querySelector('.foot').getBoundingClientRect();
    pill.style.top = `${foot.top - box.top - 72}px`;
    pill.style.right = '20px';
    pill.classList.add('show');
    pill.inert = false;
    afterUndo = () => media.sweep(state.tasks.map((task) => task.id));
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, UNDO_MS);
  }

  // A task row follows a finger to either side; let go far enough, or with a flick, and it is deleted.
  // Up and down still scrolls the list. The pencil's Delete stays for anyone who prefers it.
  function swipeToDelete(row, tasks, text) {
    let pointer = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let speed = 0;
    let dx = 0;
    let decided = false;
    let dragging = false;
    let gone = false; // it has been swiped off: it is deleted once, and no longer answers
    let zone = null;
    const place = (x, moving) => {
      row.style.transition = moving ? 'none' : 'transform 220ms var(--ease-out), opacity 220ms var(--ease-out)';
      row.style.transform = x ? `translateX(${x}px)` : '';
    };
    const end = () => {
      zone?.remove();
      zone = null;
      row.style.transition = '';
      row.classList.remove('swiping');
    };
    row.addEventListener('pointerdown', (e) => {
      if (gone || pointer !== null || e.target.closest('button')) return;
      pointer = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      lastT = e.timeStamp;
      dx = 0;
      speed = 0;
      decided = false;
      dragging = false;
    });
    row.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;
      if (!decided) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        decided = true;
        dragging = Math.abs(mx) > Math.abs(my);
        if (dragging) {
          try {
            row.setPointerCapture(pointer);
          } catch {
            /* the finger has already lifted */
          }
          // What shows where the row was: red, with a bin at each end.
          zone = h('li', { class: 'delzone', 'aria-hidden': 'true' }, h('span', { art: UI.trash }), h('span', { art: UI.trash }));
          zone.style.top = `${row.offsetTop}px`;
          zone.style.height = `${row.offsetHeight}px`;
          row.parentElement.append(zone);
          row.classList.add('swiping');
        }
      }
      if (!dragging) return;
      dx = mx;
      speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT);
      lastX = e.clientX;
      lastT = e.timeStamp;
      place(dx, true);
    });
    const release = (e) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      if (!dragging) return;
      dragging = false;
      const far = Math.abs(dx) > row.offsetWidth * 0.35;
      const flick = Math.abs(speed) > 0.6 && Math.abs(dx) > 40 && Math.sign(speed) === Math.sign(dx);
      if (e.type === 'pointerup' && (far || flick)) {
        // It leaves on the side it was pushed to; the list closes up when it is drawn again.
        gone = true;
        place(Math.sign(dx) * row.offsetWidth * 1.1, false);
        row.style.opacity = '0';
        startWait(e, row.parentElement.getBoundingClientRect(), true); // the rows below move up: a tap there waits
        setTimeout(() => deleteTasks(tasks, text), 200);
        return;
      }
      place(0, false);
      setTimeout(() => !dragging && end(), 230);
    };
    row.addEventListener('pointerup', release);
    row.addEventListener('pointercancel', release);
  }

  // "Add a routine": the ready-made routines, each added whole in one tap. One a boy already has in full
  // says so, so the button is always there and always answers.
  function showRoutines(id) {
    if (sheet) return;
    const who = state.kids[id];
    const close = () => {
      if (!sheet) return;
      const { el, back } = sheet;
      sheet = null;
      el.classList.remove('open');
      back.classList.remove('open');
      setTimeout(() => el.remove(), 450);
      shield(back);
    };
    const missing = new Map(missingSets(id).map(({ routine, presets }) => [routine.id, presets]));
    const back = h('div', { class: 'sheet-back' });
    const el = h(
      'div',
      { class: 'sheet routines', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Add a routine for ${who.name}` },
      h('h2', { text: `Add a routine for ${who.name}` }),
      h(
        'div',
        { class: 'row' },
        ...ROUTINES.filter((routine) => PRESETS.some((preset) => preset.routine === routine.id)).map((routine) => {
          const presets = missing.get(routine.id) ?? [];
          return h(
            'button',
            {
              type: 'button',
              class: 'set press',
              disabled: !presets.length,
              'aria-label': presets.length ? `Add the ${routine.label} routine for ${who.name}: ${plural(presets.length, 'task')}` : `${routine.label}: ${who.name} has all of it`,
              art: ROUTINE_ICONS[routine.id],
              onclick: () => {
                if (!sheet || !presets.length) return;
                for (const preset of presets) addTask(state, id, preset, today);
                ctx.save();
                close();
                repaintTasks();
                ctx.note(`Added ${presets.length} for ${who.name}`);
              },
            },
            h('span', { text: routine.label }),
            h('span', { class: 'n', text: presets.length ? `+${presets.length}` : 'Added' }),
          );
        }),
      ),
      h('button', { type: 'button', class: 'more press', onclick: close }, 'Close'),
    );
    $('app').append(back, el);
    // A second quick tap on "Routine" lands on the sheet or its dim layer: it must not add or close anything.
    const settled = guardSheet(el, back);
    back.addEventListener('click', () => settled() && close());
    el.getBoundingClientRect(); // so it slides up from below instead of just appearing
    back.classList.add('open');
    el.classList.add('open');
    sheet = { el, back };
  }

  // "Days off" for one boy: today, this week, until a parent ends it, or dates from the iPad's calendar.
  // On a day off he has no tasks to do; they come back by themselves, and his days in a row are kept.
  const untilText = (until) => (until === null ? 'until you end it' : until === today ? 'today' : `until ${dayText(until)}`);
  function showDaysOff(id) {
    if (sheet) return;
    const who = state.kids[id];
    const brotherId = Object.keys(state.kids).find((other) => other !== id);
    let both = false;
    const close = () => {
      if (!sheet) return;
      const { el, back } = sheet;
      sheet = null;
      el.classList.remove('open');
      back.classList.remove('open');
      setTimeout(() => el.remove(), 450);
      shield(back);
    };
    const after = (text) => {
      ctx.save();
      close();
      repaint();
      ctx.paintAway();
      ctx.note(text);
    };
    const give = (from, to) => {
      if (!sheet) return;
      const ids = both && brotherId ? [id, brotherId] : [id];
      if (!addOff(state, ids, from, to, today)) {
        ctx.note('Pick a first and a last day');
        return;
      }
      const whose = ids.length > 1 ? 'Both' : who.name;
      // The note names the last day as it now stands: a boy may already have had longer days off than these.
      const mine = offUntil(state, id, today);
      const same = ids.every((kidId) => offUntil(state, kidId, today) === mine);
      after(from > today ? `${whose}: days off from ${dayText(from)}` : same ? `${whose}: day off ${untilText(mine)}` : 'Both have a day off');
    };
    const sunday = dayPlus(today, (7 - weekdayOf(today)) % 7);
    // What runs today is one row with one "End", however many entries (older data) it is made of.
    const running = offUntil(state, id, today);
    const all = offTimes(state, id, today);
    const first = all.find((time) => time.from <= today);
    const times = all.filter((time) => time.from > today || time === first);
    const fromInput = h('input', { type: 'date', min: today, max: lastPlanDay(today), 'aria-label': 'First day off' });
    const toInput = h('input', { type: 'date', min: today, max: lastPlanDay(today), 'aria-label': 'Last day off' });
    fromInput.value = today;
    const also = brotherId
      ? h(
          'button',
          {
            type: 'button',
            class: 'opt press',
            'aria-pressed': 'false',
            onclick: () => {
              both = !both;
              also.setAttribute('aria-pressed', String(both));
            },
          },
          `Also for ${state.kids[brotherId].name}`,
        )
      : null;
    const back = h('div', { class: 'sheet-back' });
    const el = h(
      'div',
      { class: 'sheet routines daysoff', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Days off for ${who.name}` },
      h('h2', { text: `Days off for ${who.name}` }),
      h('p', { class: 'fine2', text: 'No tasks on a day off. They come back by themselves, and days in a row are kept.' }),
      times.length
        ? h(
            'ul',
            { class: 'rows' },
            ...times.map((time) => {
              const now = time.from <= today;
              const text = now ? `Day off ${untilText(running)}` : time.to === time.from ? dayText(time.from) : `${dayText(time.from)} to ${dayText(time.to)}`;
              return h(
                'li',
                {},
                h('span', { class: 'words' }, h('span', { class: 'name', text }), !time.kid ? h('span', { class: 'sub', text: 'Both boys' }) : null),
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'sendback press',
                    art: UI.redo,
                    'aria-label': now ? `End ${who.name}’s days off` : `Remove ${who.name}’s days off from ${dayText(time.from)}`,
                    onclick: () => {
                      if (!sheet) return;
                      if (now) endOff(state, id, today);
                      else removeOff(state, time);
                      after(now ? `${who.name}’s tasks are back` : 'Removed');
                    },
                  },
                  now ? 'End' : 'Remove',
                ),
              );
            }),
          )
        : null,
      // Asked before the days are picked: a tap on "Today" sets them and closes the sheet.
      also,
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', class: 'set press', onclick: () => give(today, today) }, 'Today'),
        sunday > today ? h('button', { type: 'button', class: 'set press', onclick: () => give(today, sunday) }, 'This week') : null,
        h('button', { type: 'button', class: 'set press', onclick: () => give(today, null) }, 'Until I end it'),
      ),
      h(
        'div',
        { class: 'dates' },
        h('label', {}, h('span', { text: 'From' }), fromInput),
        h('label', {}, h('span', { text: 'To' }), toInput),
        h(
          'button',
          {
            type: 'button',
            class: 'set press',
            onclick: () => {
              const from = planDay(fromInput.value, today);
              const to = planDay(toInput.value, today);
              if (!from || !to || to < from) ctx.note('Pick a first and a last day');
              else give(from, to);
            },
          },
          'Set these days',
        ),
      ),
      h('button', { type: 'button', class: 'more press', onclick: close }, 'Close'),
    );
    $('app').append(back, el);
    const settled = guardSheet(el, back);
    back.addEventListener('click', () => settled() && close());
    el.getBoundingClientRect(); // so it slides up from below instead of just appearing
    back.classList.add('open');
    el.classList.add('open');
    sheet = { el, back };
  }

  // A mark beside "Parents" on every page on a boy's day off, so that it is not forgotten.
  const awayTag = h('span', { class: 'awaytag' });
  ctx.paintAway = () => {
    const gone = Object.keys(state.kids).filter((id) => wasAway(state, today, id));
    awayTag.textContent = gone.length > 1 ? 'Both: day off' : gone.length ? `${state.kids[gone[0]].name}: day off` : '';
    awayTag.hidden = !gone.length;
  };
  ctx.paintAway();

  const hint = h('p');
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Parent pages' });
  const main = h('main', { id: 'main', class: 'add parents' });
  function show(page) {
    leave();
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
    // The numbers changed under these pages: an Undo offered before that would undo the change too.
    if (afterUndo) hideUndo();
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
    h('header', { class: 'bar' }, h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }), h('h1', { text: 'Parents' }), awayTag, tabs),
    cols,
    h('footer', { class: 'foot' }, hint),
  );
  return main;
}
