// The rules of the app as plain functions: no screen, no storage.
// Names typed on the iPad live only in the saved data on that iPad, never in this code.

export const SCHEMA = 3;

export const ROUTINES = [
  { id: 'morning', label: 'Morning' },
  { id: 'afterschool', label: 'After school' },
  { id: 'bedtime', label: 'Bedtime' },
  { id: 'anytime', label: 'Anytime' },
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
    timers: { big: null, little: null }, // one running timer per child, see startTimer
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

// A day typed or picked for a one-day task: a real day from today to the last plan day, or null.
export function planDay(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || keyOf(dateOf(value)) !== value) return null;
  return value >= today && value <= lastPlanDay(today) ? value : null;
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
    from: fields.repeat === 'once' && fields.from > day ? fields.from : null, // a one-day task planned for a later day
    minutes: fields.minutes ?? 0,
    stars: null, // set by a parent; null means the usual number from settings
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
  for (const [kidId, timer] of Object.entries(state.timers)) {
    if (timer?.taskId === taskId) state.timers[kidId] = null;
  }
}

// Is this task on the list for that day?
export function isForDay(task, day) {
  if (task.repeat === 'once') {
    if (task.from && day < task.from) return false; // planned for a later day
    return task.doneDay == null || task.doneDay === day; // unfinished ones carry over
  }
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

// How many stars this task earns: the parent's choice for it, or the usual number.
export function starsFor(state, task) {
  return task.stars ?? state.settings.starsPerTask;
}

export function setStars(state, task, stars) {
  task.stars = Math.min(STARS_MAX, Math.max(1, Math.round(stars)));
}

// `onTime` adds the bonus star for finishing before the timer ran out.
export function complete(state, task, day, at, onTime = false) {
  if (isDone(state, task, day)) return 0;
  const stars = starsFor(state, task) + (onTime ? state.settings.onTimeBonus : 0);
  (state.done[day] ??= {})[task.id] = { at, stars };
  if (task.repeat === 'once') task.doneDay = day;
  state.kids[task.kid].stars += stars;
  if (state.timers[task.kid]?.taskId === task.id) state.timers[task.kid] = null;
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
  if (task.repeat === 'once') return task.from ? dayText(task.from) : 'Just once';
  if (task.repeat === 'daily') return 'Every day';
  if (task.days.join() === '1,2,3,4,5') return 'Mon to Fri';
  return task.days.map((d) => WEEKDAYS[d]).join(', ');
}

/* ---------- timer ---------- */

// The end time is stored, not a running count, so a timer survives the app being closed.
export function startTimer(state, task, day, now) {
  const total = task.minutes * 60_000;
  state.timers[task.kid] = { taskId: task.id, day, total, endsAt: now + total, warned: false, ended: false, late: false };
}

export function stopTimer(state, kidId) {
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

export function isOnTime(timer, now) {
  return Boolean(timer) && !timer.late && !timer.ended && now < timer.endsAt;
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
