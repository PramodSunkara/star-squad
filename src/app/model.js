import { PRESETS } from './presets.js';
// The rules of the app as plain functions: no screen, no storage.
// Names typed on the iPad live only in the saved data on that iPad, never in this code.

export const SCHEMA = 6;

export const ROUTINES = [
  { id: 'morning', label: 'Morning' },
  { id: 'afterschool', label: 'After school' },
  { id: 'bedtime', label: 'Bedtime' },
  { id: 'anytime', label: 'Any time' },
];

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const NAME_MAX = 12;
export const TASK_NAME_MAX = 30;
export const TIMER_CHOICES = [0, 2, 5, 10, 15, 20, 30, 45, 60]; // minutes; 0 is no timer
export const EXTEND_CHOICES = [5, 10]; // quick buttons for more time when the time is up
export const EXTEND_STEPS = [1, 2, 3, 4, 5, 10, 15, 20, 30, 45, 60]; // any other number of minutes
export const MONTHS_AHEAD = 3; // how far ahead a one-day task can be planned
export const STARS_MAX = 5; // the most stars a parent can give one task
export const WARN_MS = 60_000; // the warning chime plays this long before the end
export const BONUS_MIN_MS = 60_000; // the on-time bonus needs the timer to have run this long
export const AWAY_MAX = 50; // the most days-off times kept
// Who may add tasks and routines from his own screen. The little brother asks a parent.
export const MAY_ADD = { big: true, little: false };
export const THEMES = ['space', 'cars', 'dinos', 'animals'];
export const THEME_LABELS = { space: 'Space', cars: 'Cars', dinos: 'Dinosaurs', animals: 'Animals' };
export const KEEP_DAYS = 60; // the done log keeps this many days
export const STREAK_DAYS = 400; // the most days kept for one routine's streak
export const LEVELS = 5; // how many level steps a parent can set
export const VOICE_RATES = [0.9, 1, 1.1, 1.2, 1.3]; // read-aloud speeds a parent can pick

// Surprise stickers, by theme. The pictures are in art.js under the same names.
export const STICKER_IDS = {
  space: ['rocket', 'planet', 'astronaut', 'moon', 'comet', 'alien'],
  cars: ['racer', 'truck', 'bus', 'cone', 'flag', 'wheel'],
  dinos: ['rex', 'egg', 'bronto', 'footprint', 'volcano', 'fern'],
  animals: ['lion', 'elephant', 'penguin', 'frog', 'owl', 'fox'],
};

// Silly things to do away from the screen. `move` picks how the star buddy moves on the card.
export const CHALLENGES = [
  { id: 'frog', text: '10 frog jumps!', move: 'jump' },
  { id: 'star', text: '5 star jumps!', move: 'jump' },
  { id: 'kangaroo', text: 'Hop like a kangaroo!', move: 'jump' },
  { id: 'spin', text: 'Spin around 3 times!', move: 'spin' },
  { id: 'helicopter', text: 'Be a helicopter!', move: 'spin' },
  { id: 'sky', text: 'Reach for the sky!', move: 'stretch' },
  { id: 'toes', text: 'Touch your toes 5 times!', move: 'stretch' },
  { id: 'giraffe', text: 'Stretch tall like a giraffe!', move: 'stretch' },
  { id: 'flamingo', text: 'Stand like a flamingo!', move: 'tilt' },
  { id: 'statue', text: 'Freeze like a statue!', move: 'tilt' },
  { id: 'tiptoe', text: 'Tiptoe like a mouse!', move: 'tilt' },
  { id: 'march', text: 'March like a robot!', move: 'march' },
  { id: 'dance', text: 'Do a silly dance!', move: 'march' },
  { id: 'penguin', text: 'Waddle like a penguin!', move: 'march' },
  { id: 'roar', text: 'Roar like a dinosaur!', move: 'march' },
  { id: 'hug', text: 'Give someone a big hug!', move: 'stretch' },
];

export function freshState() {
  return {
    schema: SCHEMA,
    setupDone: false,
    pin: null, // { salt, hash, iterations } once chosen
    settings: {
      starsPerTask: 1,
      onTimeBonus: 1,
      levels: [10, 25, 50, 100, 200],
      levelStep: 150,
      rolloverHour: 4,
      teamBonus: 2, // stars each boy gets when both finish their day
      voice: { name: null, rate: 1.1, pitch: 1.2 }, // read aloud; null is the iPad's own choice of voice
      muted: false, // the parents' Sound switch: true means no sounds and no voice
    },
    active: 'big',
    kids: {
      big: freshKid('space', false),
      little: freshKid('cars', true),
    },
    tasks: [],
    done: {}, // day -> task id -> { at, stars }
    timers: { big: null, little: null }, // one running timer per child, see startTimer
    streaks: { big: {}, little: {} }, // child -> routine -> the days that routine was finished, oldest first
    treats: {}, // day -> child -> routine -> { kind, id }: the fun break that routine unlocked
    team: {}, // day -> { stars, seen }: the bonus for both finishing, and who has been shown it
    picked: { big: null, little: null }, // the task a child chose to do next: { taskId, day }
    cheers: { big: [], little: [] }, // child -> news not shown to him yet: { kind, id | stars | level, day, from }
    away: [], // days off: { from, to, kid } days, `to` null until a parent ends it, `kid` null for both boys (older data); oldest first
    lastBackup: null, // the day a backup file was last made on this iPad
    nextId: 1,
  };
}

// `topLevel` is the highest level already celebrated. `treats` counts fun breaks, so stickers and challenges take turns.
export function freshKid(theme, readAloud) {
  return { name: '', theme, stars: 0, topLevel: 1, readAloud, stickers: [], treats: 0, lastChallenge: null };
}

/* ---------- days ---------- */

// The app's day starts at the rollover hour (4 am), so a late bedtime still counts for that day.
export function dayKey(date, rolloverHour) {
  const d = new Date(date.getTime() - rolloverHour * 3_600_000);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const dateOf = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const keyOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function weekdayOf(day) {
  return dateOf(day).getDay();
}

export function dayPlus(day, days) {
  const date = dateOf(day);
  date.setDate(date.getDate() + days);
  return keyOf(date);
}

// The last day a task can be planned for.
export function lastPlanDay(day) {
  const date = dateOf(day);
  date.setMonth(date.getMonth() + MONTHS_AHEAD);
  return keyOf(date);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Fri 25 Dec"
export function dayText(day) {
  const date = dateOf(day);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

// Is this text a real day, written like 2026-12-25?
export function isDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && keyOf(dateOf(value)) === value;
}

// Whole days from one day to a later one.
export function daysBetween(from, to) {
  return Math.round((dateOf(to) - dateOf(from)) / 86_400_000);
}

// A day typed or picked for a one-day task: a real day from today to the last plan day, or null.
export function planDay(value, today) {
  if (!isDay(value)) return null;
  return value >= today && value <= lastPlanDay(today) ? value : null;
}

/* ---------- tasks ---------- */

export function cleanText(text, max) {
  return String(text).replace(/\s+/g, ' ').trim().slice(0, max);
}

// Are these two names the same to the eye? Capital letters do not make a different name.
export const sameName = (a, b) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

export function addTask(state, kidId, fields, day) {
  const task = {
    id: `t${state.nextId}`,
    kid: kidId,
    name: cleanText(fields.name, TASK_NAME_MAX),
    icon: fields.icon,
    routine: fields.routine,
    repeat: fields.repeat, // 'once' | 'daily' | 'days'
    days: fields.repeat === 'days' ? [...fields.days].sort() : [],
    from: fields.repeat === 'once' && fields.from > day ? fields.from : null, // a one-day task planned for a later day
    minutes: fields.minutes ?? 0,
    stars: null, // set by a parent; null means the usual number from settings
    must: fields.must ?? true,
    preset: fields.preset ?? null,
    photo: false, // a photo and a recorded voice are kept beside the saved data, see media.js
    voice: false,
    created: day,
    doneDay: null, // for a one-off task: the day it was finished
    off: [], // days a parent took it off the list ("Not today")
    late: null, // the day its timer ran out before it was finished: no on-time bonus that day
    order: state.nextId, // its place among the tasks of its routine; a parent can move it
  };
  state.nextId += 1;
  state.tasks.push(task);
  return task;
}

// `day` is today: taking away a boy's last unfinished task can finish the day for both.
export function removeTask(state, taskId, day) {
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
  for (const [kidId, timer] of Object.entries(state.timers)) {
    if (timer?.taskId === taskId) state.timers[kidId] = null;
  }
  if (day) {
    syncDay(state, day);
    giveTeam(state, day, []);
  }
}

// Is this task on the list for that day?
export function isForDay(task, day) {
  if (task.off?.includes(day)) return false; // a parent said "Not today"
  if (task.repeat === 'once') {
    if (task.from && day < task.from) return false; // planned for a later day
    return task.doneDay == null || task.doneDay === day; // unfinished ones carry over
  }
  if (task.repeat === 'days') return task.days.includes(weekdayOf(day));
  return true;
}

// A one-day task that has been done: it is over, and leaves the list at the start of the next day.
export const isOver = (task) => task.repeat === 'once' && task.doneDay != null;

// Does this boy have this ready-made task on his list? Each can be there once; a finished one-day task does
// not count. A second "Brush teeth" is made as the family's own task, under another name.
// Which ready-made task a task is: by its mark, or, for a task typed by hand, by carrying the same name.
export const presetOf = (task) => task.preset ?? PRESETS.find((preset) => preset.name.toLowerCase() === String(task.name).trim().toLowerCase())?.preset ?? null;
export const presetTask = (state, kidId, preset, except = null) =>
  preset == null ? null : (state.tasks.find((task) => task.kid === kidId && task.id !== except && presetOf(task) === preset && !isOver(task)) ?? null);
export const hasPreset = (state, kidId, preset) => presetTask(state, kidId, preset) != null;

// Ready-made tasks a boy has more than once, from the time they could be added again and again: every one
// after the first of its kind.
export function repeatsOf(state, kidId) {
  const seen = new Set();
  return state.tasks.filter((task) => {
    const preset = presetOf(task);
    if (task.kid !== kidId || preset == null || isOver(task)) return false;
    if (seen.has(preset)) return true;
    seen.add(preset);
    return false;
  });
}

export function isDone(state, task, day) {
  if (task.repeat === 'once') return task.doneDay != null;
  const entry = state.done[day]?.[task.id];
  return Boolean(entry && !entry.redo); // `redo`: a parent sent it back
}

const rank = (task) => ROUTINES.findIndex((routine) => routine.id === task.routine);
const placeOf = (task) => task.order ?? Number(task.id.slice(1));
// The order of the day: by routine, then as a parent placed them (at first, the order they were added).
export const inOrder = (a, b) => rank(a) - rank(b) || placeOf(a) - placeOf(b) || Number(a.id.slice(1)) - Number(b.id.slice(1));

// Everything that would be on one child's list that day, in the order of the day, day off or not.
function dueFor(state, kidId, day) {
  return state.tasks.filter((task) => task.kid === kidId && isForDay(task, day)).sort(inOrder);
}

// That day's tasks for one child, in the order of the day. On a day off there is nothing to do: only what
// he had already done that day stays.
export function tasksFor(state, kidId, day) {
  const all = dueFor(state, kidId, day);
  return wasAway(state, day, kidId) ? all.filter((task) => isDone(state, task, day)) : all;
}

// All of one child's tasks, whatever their day, in the order of the day.
export function allTasksOf(state, kidId) {
  return state.tasks.filter((task) => task.kid === kidId).sort(inOrder);
}

// A task's place among the tasks of its routine: { at, of }, counted from 0.
export function placeIn(state, task) {
  const group = allTasksOf(state, task.kid).filter((item) => item.routine === task.routine);
  return { at: group.indexOf(task), of: group.length };
}

// A parent moves a task one place up (-1) or down (1) inside its routine. Answers whether it moved.
export function moveTask(state, task, by) {
  const group = allTasksOf(state, task.kid).filter((item) => item.routine === task.routine);
  const at = group.indexOf(task);
  const to = at + by;
  if (at < 0 || to < 0 || to >= group.length) return false;
  group.splice(to, 0, ...group.splice(at, 1));
  group.forEach((item, i) => (item.order = i + 1));
  return true;
}

// "Not today": a parent takes an unfinished task off today's list. That day then counts neither for nor
// against its routine's days in a row. Taking away a boy's last unfinished task can finish the day for both.
export function skipToday(state, task, day, rand = Math.random, now = Date.now()) {
  if (!isForDay(task, day) || isDone(state, task, day)) return false;
  task.off = [...(task.off ?? []), day].sort().slice(-STREAK_DAYS);
  // Its timer stops like any other: one that had already run out leaves its mark, should the task be put back.
  if (state.timers[task.kid]?.taskId === task.id) stopTimer(state, task.kid, now);
  if (state.picked[task.kid]?.taskId === task.id) state.picked[task.kid] = null;
  syncDay(state, day);
  // The rest of its routine is done already: its fun break waits for him, as if his last tick had finished it.
  if (routineDone(state, task.kid, task.routine, day) && !state.treats[day]?.[task.kid]?.[task.routine]) {
    const treat = giveTreat(state, task.kid, task.routine, day, rand);
    ((state.cheers ??= {})[task.kid] ??= []).push({ kind: treat.kind, id: treat.id, day });
  }
  giveTeam(state, day, []);
  return true;
}

// A parent takes every task of one routine that is still to do off that day's list, in one go. Answers how many.
export function skipRoutine(state, kidId, routine, day, rand = Math.random, now = Date.now()) {
  let count = 0;
  for (const task of pendingFor(state, kidId, day).filter((item) => item.routine === routine)) {
    if (skipToday(state, task, day, rand, now)) count += 1;
  }
  return count;
}

// The parent puts it back on that day's list.
export function putBack(state, task, day) {
  if (!task.off?.includes(day)) return false;
  task.off = task.off.filter((off) => off !== day);
  syncDay(state, day);
  return true;
}

// The tasks a parent took off that day's list, in the order of the day.
export function offFor(state, kidId, day) {
  return allTasksOf(state, kidId).filter((task) => task.off?.includes(day));
}

// The tasks still to do that day, in the order they are done: the one the child picked first, then the rest.
export function pendingFor(state, kidId, day) {
  const pending = tasksFor(state, kidId, day).filter((task) => !isDone(state, task, day));
  const picked = state.picked[kidId];
  const at = picked?.day === day ? pending.findIndex((task) => task.id === picked.taskId) : -1;
  if (at > 0) pending.unshift(...pending.splice(at, 1));
  return pending;
}

// A child chooses which task to do next. It becomes the big card until it is done or the day ends.
export function pickTask(state, kidId, taskId, day) {
  state.picked[kidId] = taskId ? { taskId, day } : null;
}

// How many stars this task earns: the parent's choice for it, or the usual number.
export function starsFor(state, task) {
  return task.stars ?? state.settings.starsPerTask;
}

export function setStars(state, task, stars) {
  task.stars = Math.min(STARS_MAX, Math.max(1, Math.round(stars)));
}

// `onTime` adds the bonus star for finishing before the timer ran out.
// Answers the stars earned, or null when the task was already done.
// A task a parent sent back earns nothing new: its stars were given the first time.
export function complete(state, task, day, at, onTime = false) {
  if (isDone(state, task, day)) return null;
  const sentBack = state.done[day]?.[task.id];
  if (task.repeat === 'once') task.doneDay = day;
  // Its timer stops like any other: one that had run out leaves its mark, so "Yes", Undo and a new Start
  // win no bonus that day.
  if (state.timers[task.kid]?.taskId === task.id) stopTimer(state, task.kid, at);
  if (sentBack) {
    state.done[day][task.id] = { at, stars: sentBack.stars, again: true };
    return 0;
  }
  const stars = starsFor(state, task) + (onTime ? state.settings.onTimeBonus : 0);
  (state.done[day] ??= {})[task.id] = { at, stars };
  state.kids[task.kid].stars += stars;
  return stars;
}

export function undoComplete(state, task, day) {
  const entry = state.done[day]?.[task.id];
  if (!entry || entry.redo) return;
  if (task.repeat === 'once') task.doneDay = null;
  if (entry.again) {
    state.done[day][task.id] = { at: entry.at, stars: entry.stars, redo: true };
    return;
  }
  delete state.done[day][task.id];
  state.kids[task.kid].stars -= entry.stars;
}

// A parent sends a finished task back to be done again. No stars are taken away.
export function sendBack(state, task, day) {
  const entry = state.done[day]?.[task.id];
  if (!entry || entry.redo) return false;
  state.done[day][task.id] = { at: entry.at, stars: entry.stars, redo: true };
  if (task.repeat === 'once') task.doneDay = null;
  syncDay(state, day);
  return true;
}

// A parent changes a task. The name, picture, routine, days, timer, must-do and stars can all change.
export function editTask(state, task, fields, day) {
  const wasDone = isDone(state, task, day);
  const minutesBefore = task.minutes;
  task.name = cleanText(fields.name, TASK_NAME_MAX) || task.name;
  task.icon = fields.icon;
  if (fields.routine !== task.routine) {
    task.routine = fields.routine;
    // In another routine it goes last.
    task.order = Math.max(0, ...state.tasks.filter((item) => item !== task && item.kid === task.kid && item.routine === task.routine).map(placeOf)) + 1;
  }
  task.repeat = fields.repeat;
  task.days = fields.repeat === 'days' ? [...fields.days].sort() : [];
  task.from = fields.repeat === 'once' && fields.from > day ? fields.from : null;
  task.minutes = fields.minutes ?? 0;
  task.must = Boolean(fields.must);
  task.stars = fields.stars == null ? null : Math.min(STARS_MAX, Math.max(1, Math.round(fields.stars)));
  if (fields.preset !== undefined) task.preset = fields.preset;
  // A one-day task that is finished stays finished only when it is still for today.
  // Planned for a later day, it starts afresh on that day.
  task.doneDay = task.repeat === 'once' && wasDone && !task.from ? day : null;
  // Its running timer goes on unless the timer length changed or the task is no longer for today.
  for (const [kidId, timer] of Object.entries(state.timers)) {
    if (timer?.taskId === task.id && (task.minutes !== minutesBefore || !isForDay(task, day))) state.timers[kidId] = null;
  }
  syncDay(state, day);
  giveTeam(state, day, []);
}

export function repeatText(task) {
  if (task.repeat === 'once') return task.from ? dayText(task.from) : 'Just once';
  if (task.repeat === 'daily') return 'Every day';
  if (task.days.join() === '1,2,3,4,5') return 'Mon to Fri';
  return [...task.days]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // Monday first
    .map((d) => WEEKDAYS[d])
    .join(', ');
}

/* ---------- timer ---------- */

// The end time is stored, not a running count, so a timer survives the app being closed.
export function startTimer(state, task, day, now) {
  const total = task.minutes * 60_000;
  // A timer that already ran out today is late from the start: stopping it and starting again wins no bonus.
  state.timers[task.kid] = { taskId: task.id, day, total, endsAt: now + total, warned: false, ended: false, late: task.late === day };
}

// "Not yet" and the back arrow. A timer stopped after its time was up leaves its mark on the task for that day.
export function stopTimer(state, kidId, now = Date.now()) {
  const timer = state.timers[kidId];
  if (timer && (timer.late || timer.ended || now >= timer.endsAt)) {
    const task = state.tasks.find((item) => item.id === timer.taskId);
    if (task) task.late = timer.day;
  }
  state.timers[kidId] = null;
}

// More time after the alarm. The on-time bonus is gone once time has been added.
export function extendTimer(state, kidId, minutes, now) {
  const timer = state.timers[kidId];
  if (!timer) return;
  timer.total = minutes * 60_000;
  timer.endsAt = now + timer.total;
  timer.warned = false;
  timer.ended = false;
  timer.late = true;
}

// Called often. Says once when the warning is due ('warn') and once when the time is up ('end').
export function timerDue(timer, now) {
  if (!timer.ended && now >= timer.endsAt) {
    timer.ended = true;
    timer.warned = true;
    return 'end';
  }
  if (!timer.warned && !timer.ended && timer.total > WARN_MS && timer.endsAt - now <= WARN_MS) {
    timer.warned = true;
    return 'warn';
  }
  return null;
}

// Share of the time used so far, from 0 to 1.
export function timerPart(timer, now) {
  return Math.min(1, Math.max(0, 1 - (timer.endsAt - now) / timer.total));
}

// Done before the time is up, and not at once: the timer has to have run for a minute, so Start then Done
// earns no bonus.
export function isOnTime(timer, now) {
  return Boolean(timer) && !timer.late && !timer.ended && now < timer.endsAt && now - (timer.endsAt - timer.total) >= BONUS_MIN_MS;
}

// Drops timers that no longer make sense: from an earlier day, or for a task that is gone or finished.
export function dropStaleTimers(state, day) {
  let dropped = false;
  for (const [kidId, timer] of Object.entries(state.timers)) {
    if (!timer) continue;
    const task = state.tasks.find((item) => item.id === timer.taskId);
    if (timer.day !== day || !task || !isForDay(task, day) || isDone(state, task, day)) {
      state.timers[kidId] = null;
      dropped = true;
    }
  }
  return dropped;
}

export function timerText(minutes) {
  return minutes ? `${minutes} min` : 'No timer';
}

/* ---------- stars ---------- */

// Levels at the listed totals, then one more for every `levelStep` stars after the last.
export function levelOf(stars, { levels, levelStep }) {
  const last = levels[levels.length - 1];
  if (stars >= last) {
    const extra = Math.floor((stars - last) / levelStep);
    const from = last + extra * levelStep;
    return { level: levels.length + 1 + extra, part: (stars - from) / levelStep };
  }
  const passed = levels.filter((n) => stars >= n).length;
  const from = passed ? levels[passed - 1] : 0;
  return { level: passed + 1, part: (stars - from) / (levels[passed] - from) };
}

/* ---------- routines, streaks ---------- */

// The tasks that decide whether a set is finished: the must-do ones, or all of them when none is marked.
function needed(tasks) {
  const must = tasks.filter((task) => task.must);
  return must.length ? must : tasks;
}

// Judged by the whole list, also on a day off: a routine half done before the day off began is not finished.
export function routineDone(state, kidId, routine, day) {
  const need = needed(dueFor(state, kidId, day).filter((task) => task.routine === routine));
  return need.length > 0 && need.every((task) => isDone(state, task, day));
}

// Has this child finished his whole day?
export function dayDone(state, kidId, day) {
  const need = needed(dueFor(state, kidId, day));
  return need.length > 0 && need.every((task) => isDone(state, task, day));
}

// Keeps the streak record for one day in step with what is done. Safe to call as often as wanted.
export function syncDay(state, day) {
  for (const kidId of Object.keys(state.kids)) {
    const mine = (state.streaks[kidId] ??= {});
    for (const { id } of ROUTINES) {
      const days = (mine[id] ??= []);
      const at = days.indexOf(day);
      const done = routineDone(state, kidId, id, day);
      if (done && at < 0) {
        days.push(day);
        days.sort();
        if (days.length > STREAK_DAYS) days.splice(0, days.length - STREAK_DAYS);
      } else if (!done && at >= 0) {
        days.splice(at, 1);
      }
    }
  }
}

// Was this repeating task due that day? Not on a day a parent took it off the list.
const wasDue = (task, day) => task.created <= day && (task.repeat === 'daily' || task.days.includes(weekdayOf(day))) && !task.off?.includes(day);

// Was this routine on the list that day? Judged by the repeating tasks as they are now.
function wasPlanned(state, kidId, routine, day) {
  return state.tasks.some((task) => task.kid === kidId && task.routine === routine && task.repeat !== 'once' && wasDue(task, day));
}

/* ---------- days off ---------- */

// Days off are kept as times: { from, to, kid } days, first and last day included. `to` is null for one that
// lasts until a parent ends it; `kid` is null for both boys (how it was saved before each boy had his own).
// On a day off a boy has no tasks to do, and the day does not break his days in a row.
const awayFor = (time, kidId) => !time.kid || time.kid === kidId;
const covers = (time, day) => day >= time.from && (time.to === null || day <= time.to);

// Is (or was) that day a day off for this boy?
export function wasAway(state, day, kidId) {
  return (state.away ?? []).some((time) => awayFor(time, kidId) && covers(time, day));
}

// This boy's days off that are running or still to come, soonest first.
export function offTimes(state, kidId, day) {
  return (state.away ?? []).filter((time) => awayFor(time, kidId) && (time.to === null || time.to >= day)).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

// The last day of the days off he is in on `day`: a day, null for "until a parent ends it", or undefined
// when that day is not a day off. Times that follow on without a gap count as one.
export function offUntil(state, kidId, day) {
  if (!wasAway(state, day, kidId)) return undefined;
  let last = day;
  for (let i = 0; i < 400; i += 1) {
    if ((state.away ?? []).some((time) => awayFor(time, kidId) && covers(time, last) && time.to === null)) return null;
    const next = dayPlus(last, 1);
    if (!wasAway(state, next, kidId)) return last;
    last = next;
  }
  return last;
}

// A parent gives days off, from `from` to `to` (null: until ended), to the boys named. `today` is today: a
// timer of his that is running stops (one that had run out leaves its mark). Days off of his that these
// overlap or follow on from become one with them, so one stretch is one entry with one "End". Days "until
// ended" only reach as far as today for this: dated days still to come stay their own.
// Answers false when the days make no sense.
export function addOff(state, kidIds, from, to, today, now = Date.now()) {
  if (!isDay(from) || (to !== null && (!isDay(to) || to < from)) || (to !== null && to < today)) return false;
  const list = (state.away ??= []);
  for (const kidId of kidIds) {
    if (!state.kids[kidId]) continue;
    const reach = (time) => (time.to !== null ? time.to : time.from > today ? time.from : today);
    const whole = { from, to, kid: kidId };
    for (let merged = true; merged; ) {
      merged = false;
      for (const time of [...list]) {
        if (time.kid !== kidId || time.from > dayPlus(reach(whole), 1) || whole.from > dayPlus(reach(time), 1)) continue;
        if (time.from < whole.from) whole.from = time.from;
        whole.to = whole.to === null || time.to === null ? null : time.to > whole.to ? time.to : whole.to;
        list.splice(list.indexOf(time), 1);
        merged = true;
      }
    }
    list.push(whole);
    if (from <= today && state.timers[kidId]) stopTimer(state, kidId, now); // a timer that had run out leaves its mark
    if (state.picked?.[kidId]?.day === today && from <= today) delete state.picked[kidId];
  }
  list.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  // The oldest finished times go first; one that still runs or is still to come is never dropped.
  while (list.length > AWAY_MAX) {
    const old = list.findIndex((time) => time.to !== null && time.to < today);
    if (old < 0) break;
    list.splice(old, 1);
  }
  syncDay(state, today);
  return true;
}

// A parent ends this boy's days off: today is a normal day again, and his tasks are back. Days off still to
// come are left alone.
export function endOff(state, kidId, today) {
  const list = (state.away ??= []);
  const before = dayPlus(today, -1);
  for (const time of [...list]) {
    if (!awayFor(time, kidId) || !covers(time, today)) continue;
    if (time.kid !== kidId) {
      // Days off for both, from older data: they go on for his brother and end for him.
      const other = Object.keys(state.kids).find((id) => id !== kidId) ?? null;
      if (time.from <= before) list.splice(list.indexOf(time), 0, { from: time.from, to: before, kid: kidId });
      time.kid = other;
    } else if (time.from <= before) time.to = before;
    else list.splice(list.indexOf(time), 1);
  }
  syncDay(state, today);
  giveTeam(state, today, []); // both had finished already: the team bonus comes now, and each is told on his screen
}

// Days off that have not begun are taken back whole.
export function removeOff(state, time) {
  const at = (state.away ?? []).indexOf(time);
  if (at >= 0) state.away.splice(at, 1);
}

const weekOf = (day) => dayPlus(day, -((weekdayOf(day) + 6) % 7)); // the Monday of that week

// Days in a row this routine was finished. Days it was not on the list and days the family was away do not
// count either way, today is not a miss until it is over, and one missed day in each week (Monday to Sunday)
// is forgiven.
export function streakOf(state, kidId, routine, today) {
  const days = state.streaks[kidId]?.[routine] ?? [];
  if (!days.length) return 0;
  const have = new Set(days);
  const forgiven = new Set();
  let count = 0;
  for (let day = today; day >= days[0]; day = dayPlus(day, -1)) {
    if (have.has(day)) {
      count += 1;
      continue;
    }
    if (day === today || wasAway(state, day, kidId) || !wasPlanned(state, kidId, routine, day)) continue;
    const week = weekOf(day);
    if (forgiven.has(week)) break;
    forgiven.add(week);
  }
  return count;
}

// Each routine with the child's days in a row for it.
export function streaksFor(state, kidId, today) {
  return ROUTINES.map((routine) => ({ routine, days: streakOf(state, kidId, routine.id, today) }));
}

/* ---------- fun breaks, team goal, levels ---------- */

const pick = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];

// A routine's must-do tasks are done: a surprise sticker or a silly challenge, once per routine per day.
// Stickers and challenges take turns. Stickers come from the child's own theme first.
function giveTreat(state, kidId, routine, day, rand) {
  const kid = state.kids[kidId];
  const owned = new Set(kid.stickers.map((sticker) => sticker.id));
  const left = (ids) => ids.filter((id) => !owned.has(id));
  const own = left(STICKER_IDS[kid.theme] ?? []);
  const pool = own.length ? own : left(Object.values(STICKER_IDS).flat());
  let treat;
  if (kid.treats % 2 === 0 && pool.length) {
    treat = { kind: 'sticker', id: pick(pool, rand) };
    kid.stickers.push({ id: treat.id, day });
  } else {
    const others = CHALLENGES.filter((challenge) => challenge.id !== kid.lastChallenge);
    treat = { kind: 'challenge', id: pick(others, rand).id, before: kid.lastChallenge };
    kid.lastChallenge = treat.id;
  }
  kid.treats += 1;
  ((state.treats[day] ??= {})[kidId] ??= {})[routine] = treat;
  return treat;
}

// The team bonus, once a day, when both boys have finished their day. Answers the stars given to each, or 0.
// `seen` lists the boys who are told straight away; the others are told when they next open their screen.
function giveTeam(state, day, seen) {
  const bonus = state.settings.teamBonus;
  // Not on a boy's day off, even if he had finished everything before it began: My stars says "not today".
  if (!(bonus > 0) || state.team[day] || !Object.keys(state.kids).every((id) => !wasAway(state, day, id) && dayDone(state, id, day))) return 0;
  state.team[day] = { stars: bonus, seen: [...seen] };
  for (const who of Object.values(state.kids)) who.stars += bonus;
  return bonus;
}

// Finishing a task, with everything that follows from it. Answers null when it was already done, else
// { earned, treat, team, level }: the stars, a fun break if the routine is now finished, the team bonus if
// both boys are now finished, and a new level if one was reached. Hand the answer to undoFinish to take it back.
export function finishTask(state, task, day, at, onTime = false, rand = Math.random) {
  const earned = complete(state, task, day, at, onTime);
  if (earned == null) return null;
  const kid = state.kids[task.kid];
  const out = { earned, treat: null, team: 0, level: null, topLevel: kid.topLevel };
  syncDay(state, day);
  if (routineDone(state, task.kid, task.routine, day) && !state.treats[day]?.[task.kid]?.[task.routine]) {
    out.treat = giveTreat(state, task.kid, task.routine, day, rand);
  }
  out.team = giveTeam(state, day, [task.kid]);
  const { level } = levelOf(kid.stars, state.settings);
  if (level > kid.topLevel) {
    kid.topLevel = level;
    out.level = level;
  }
  return out;
}

export function undoFinish(state, task, day, out) {
  const kid = state.kids[task.kid];
  if (out.team) {
    for (const who of Object.values(state.kids)) who.stars -= out.team;
    delete state.team[day];
  }
  if (out.treat) {
    delete state.treats[day]?.[task.kid]?.[task.routine];
    kid.treats -= 1;
    if (out.treat.kind === 'sticker') kid.stickers = kid.stickers.filter((sticker) => sticker.id !== out.treat.id);
    else kid.lastChallenge = out.treat.before ?? null;
  }
  kid.topLevel = out.topLevel;
  undoComplete(state, task, day);
  syncDay(state, day);
}

// A parent gives one bonus star. He is told on his own screen: the cheers waiting for him hold one bonus
// sheet for the day, which counts up.
export function giveBonus(state, kidId, day) {
  state.kids[kidId].stars += 1;
  const list = ((state.cheers ??= {})[kidId] ??= []);
  const waiting = list.find((item) => item.kind === 'bonus' && item.day === day);
  if (waiting) waiting.stars += 1;
  else list.push({ kind: 'bonus', stars: 1, day });
}

// The team bonuses this child has not been told about yet (his brother finished last), oldest first:
// [{ day, stars }]. Usually none or one; it can be yesterday's when he next opens his screen in the morning.
// Marks them as told.
export function teamNews(state, kidId) {
  const news = [];
  for (const day of Object.keys(state.team).sort()) {
    const team = state.team[day];
    if (team.seen.includes(kidId)) continue;
    team.seen.push(kidId);
    news.push({ day, stars: team.stars });
  }
  return news;
}

// The parents changed the level numbers: the level counted as celebrated afterwards. `was` and `now` are his
// level by the old and the new numbers, `top` the level celebrated so far. New numbers are not a level-up, so
// the jump they cause is silent; a level he really reached and has not been shown yet is still celebrated if
// it is still his; and a level already celebrated is never celebrated again.
export function celebratedAfter(was, top, now) {
  if (now < was) return Math.max(1, Math.min(top, now));
  return Math.max(1, now - Math.max(0, was - top));
}

// A level this child reached while away from his screen (the team bonus), or null. Marks it as celebrated.
export function levelNews(state, kidId) {
  const kid = state.kids[kidId];
  const { level } = levelOf(kid.stars, state.settings);
  if (level <= kid.topLevel) return null;
  kid.topLevel = level;
  return level;
}

// Stars still needed for the next level.
export function starsToNext(stars, { levels, levelStep }) {
  const last = levels[levels.length - 1];
  if (stars >= last) return levelStep - ((stars - last) % levelStep);
  return levels.find((n) => stars < n) - stars;
}

/* ---------- parent views ---------- */

// Today's finished tasks for one child, newest first, for the parent's check.
export function doneToday(state, kidId, day) {
  const log = state.done[day] ?? {};
  return tasksFor(state, kidId, day)
    .filter((task) => isDone(state, task, day))
    .map((task) => ({ task, at: log[task.id]?.at ?? 0, stars: log[task.id]?.stars ?? 0 }))
    .sort((a, b) => b.at - a.at);
}

// The seven days before today: for each repeating task, how often it was due and how often it was skipped.
// Most skipped first. Tasks that were never due are left out.
export function weekReport(state, kidId, today) {
  const days = Array.from({ length: 7 }, (_, i) => dayPlus(today, -(i + 1)));
  return state.tasks
    .filter((task) => task.kid === kidId && task.repeat !== 'once')
    .map((task) => {
      const due = days.filter((day) => wasDue(task, day) && !wasAway(state, day, kidId));
      const missed = due.filter((day) => {
        const entry = state.done[day]?.[task.id];
        return !entry || entry.redo;
      });
      return { task, due: due.length, missed: missed.length };
    })
    .filter((row) => row.due > 0)
    .sort((a, b) => b.missed - a.missed || a.task.name.localeCompare(b.task.name));
}

// Drops records too old to be shown anywhere. Stars and streaks are not touched.
export function prune(state, today) {
  const oldest = dayPlus(today, -KEEP_DAYS);
  let dropped = false;
  // A one-day task finished on an earlier day is over: it leaves the list. Its stars stay.
  const kept = state.tasks.filter((task) => !(task.repeat === 'once' && task.doneDay != null && task.doneDay < today));
  if (kept.length !== state.tasks.length) {
    state.tasks = kept;
    dropped = true;
  }
  // Cheers still waiting from an earlier day are still news, except a fun break: its moment has passed.
  for (const [kidId, list] of Object.entries(state.cheers ?? {})) {
    const fresh = list.filter((item) => item.day === today || item.kind !== 'challenge');
    if (fresh.length !== list.length) {
      state.cheers[kidId] = fresh;
      dropped = true;
    }
  }
  for (const record of [state.done, state.treats, state.team]) {
    for (const day of Object.keys(record)) {
      if (day < oldest) {
        delete record[day];
        dropped = true;
      }
    }
  }
  return dropped;
}

/* ---------- settings ---------- */

const whole = (value, min, max, fallback) => (Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback);

// Settings as a parent may set them: every number inside its limits, level steps rising.
export function cleanSettings(raw = {}) {
  const base = freshState().settings;
  const levels = [];
  const given = Array.isArray(raw.levels) ? raw.levels : base.levels;
  for (let i = 0; i < LEVELS; i += 1) {
    const least = i ? levels[i - 1] + 5 : 5;
    // Each level leaves room for the ones after it, so they still rise at the top limit.
    levels.push(whole(given[i], least, 5000 - (LEVELS - 1 - i) * 5, Math.max(least, base.levels[i])));
  }
  const voice = raw.voice ?? {};
  return {
    starsPerTask: whole(raw.starsPerTask, 1, STARS_MAX, base.starsPerTask),
    onTimeBonus: whole(raw.onTimeBonus, 0, 3, base.onTimeBonus),
    levels,
    levelStep: whole(raw.levelStep, 25, 1000, base.levelStep),
    rolloverHour: whole(raw.rolloverHour, 0, 6, base.rolloverHour),
    teamBonus: whole(raw.teamBonus, 0, 5, base.teamBonus),
    voice: {
      name: typeof voice.name === 'string' ? voice.name.slice(0, 80) : null,
      rate: VOICE_RATES.includes(voice.rate) ? voice.rate : base.voice.rate,
      pitch: [1, 1.2].includes(voice.pitch) ? voice.pitch : base.voice.pitch,
    },
    muted: raw.muted === true,
  };
}
