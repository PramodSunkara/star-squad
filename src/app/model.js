// The rules of the app as plain functions: no screen, no storage.
// Names typed on the iPad live only in the saved data on that iPad, never in this code.

export const SCHEMA = 1;

export const ROUTINES = [
  { id: 'morning', label: 'Morning' },
  { id: 'afterschool', label: 'After school' },
  { id: 'bedtime', label: 'Bedtime' },
  { id: 'anytime', label: 'Anytime' },
];

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const NAME_MAX = 12;
export const TASK_NAME_MAX = 30;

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
    },
    active: 'big',
    kids: {
      big: { name: '', theme: 'space', stars: 0 },
      little: { name: '', theme: 'cars', stars: 0 },
    },
    tasks: [],
    done: {}, // day -> task id -> { at, stars }
    nextId: 1,
  };
}

/* ---------- days ---------- */

// The app's day starts at the rollover hour (4 am), so a late bedtime still counts for that day.
export function dayKey(date, rolloverHour) {
  const d = new Date(date.getTime() - rolloverHour * 3_600_000);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function weekdayOf(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/* ---------- tasks ---------- */

export function cleanText(text, max) {
  return String(text).replace(/\s+/g, ' ').trim().slice(0, max);
}

export function addTask(state, kidId, fields, day) {
  const task = {
    id: `t${state.nextId}`,
    kid: kidId,
    name: cleanText(fields.name, TASK_NAME_MAX),
    icon: fields.icon,
    routine: fields.routine,
    repeat: fields.repeat, // 'once' | 'daily' | 'days'
    days: fields.repeat === 'days' ? [...fields.days].sort() : [],
    minutes: fields.minutes ?? 0,
    must: fields.must ?? true,
    preset: fields.preset ?? null,
    created: day,
    doneDay: null, // for a one-off task: the day it was finished
  };
  state.nextId += 1;
  state.tasks.push(task);
  return task;
}

export function removeTask(state, taskId) {
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
}

// Is this task on the list for that day?
export function isForDay(task, day) {
  if (task.repeat === 'once') return task.doneDay == null || task.doneDay === day; // unfinished ones carry over
  if (task.repeat === 'days') return task.days.includes(weekdayOf(day));
  return true;
}

export function isDone(state, task, day) {
  if (task.repeat === 'once') return task.doneDay != null;
  return Boolean(state.done[day]?.[task.id]);
}

// That day's tasks for one child, in routine order, then in the order they were added.
export function tasksFor(state, kidId, day) {
  const rank = (task) => ROUTINES.findIndex((routine) => routine.id === task.routine);
  return state.tasks
    .filter((task) => task.kid === kidId && isForDay(task, day))
    .sort((a, b) => rank(a) - rank(b) || Number(a.id.slice(1)) - Number(b.id.slice(1)));
}

export function complete(state, task, day, at) {
  if (isDone(state, task, day)) return 0;
  const stars = state.settings.starsPerTask;
  (state.done[day] ??= {})[task.id] = { at, stars };
  if (task.repeat === 'once') task.doneDay = day;
  state.kids[task.kid].stars += stars;
  return stars;
}

export function undoComplete(state, task, day) {
  const entry = state.done[day]?.[task.id];
  if (!entry) return;
  delete state.done[day][task.id];
  if (task.repeat === 'once') task.doneDay = null;
  state.kids[task.kid].stars -= entry.stars;
}

export function repeatText(task) {
  if (task.repeat === 'once') return 'Just once';
  if (task.repeat === 'daily') return 'Every day';
  if (task.days.join() === '1,2,3,4,5') return 'Mon to Fri';
  return task.days.map((d) => WEEKDAYS[d]).join(', ');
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
