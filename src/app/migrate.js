// Brings saved data from an older version of the app up to this one. No screen, no storage.
import { SCHEMA, levelOf, syncDay, dayPlus, dayKey } from './model.js';

// One step per schema change: MIGRATIONS[1] turns version 1 data into version 2, and so on.
const MIGRATIONS = {
  // Version 2 added one timer per child and a parent's own star count per task.
  1: (state) => {
    state.timers = Object.fromEntries(Object.keys(state.kids).map((id) => [id, null]));
    for (const task of state.tasks) task.stars = null;
  },
  // Version 3 added the day a one-day task is planned for.
  2: (state) => {
    for (const task of state.tasks) task.from = null;
  },
  // Version 4 added streaks, fun breaks, the team goal, read aloud, a photo and voice per task,
  // and the task a child picked to do next.
  3: (state) => {
    state.settings.teamBonus = 2;
    state.settings.voice = { name: null, rate: 1.1, pitch: 1.2 };
    for (const [id, kid] of Object.entries(state.kids)) {
      kid.topLevel = levelOf(kid.stars, state.settings).level; // levels already reached are not celebrated again
      kid.readAloud = id === 'little';
      kid.stickers = [];
      kid.treats = 0;
      kid.lastChallenge = null;
    }
    for (const task of state.tasks) {
      task.photo = false;
      task.voice = false;
    }
    state.streaks = Object.fromEntries(Object.keys(state.kids).map((id) => [id, {}]));
    state.treats = {};
    state.team = {};
    state.picked = Object.fromEntries(Object.keys(state.kids).map((id) => [id, null]));
    state.cheers = Object.fromEntries(Object.keys(state.kids).map((id) => [id, []]));
    state.settings.muted = false; // the parents' Sound switch
    // Days already in the done log count towards the streaks.
    for (const day of Object.keys(state.done).sort()) syncDay(state, day);
  },
  // Version 5 added "Not today" days and a place in its routine for each task, the times the family was away,
  // and the day of the last backup.
  4: (state) => {
    for (const task of state.tasks) {
      task.off = [];
      task.late = null;
      task.order = Number(task.id.slice(1));
    }
    state.away = [];
    state.lastBackup = null;
  },
  // Version 6 turned "away" into days off, on which a boy has no tasks. A time away used to end on the day it
  // was switched off, when he was back: one switched off today would now hide today's tasks, so it ends
  // yesterday. Older ones stay as they are: there the last day only excuses a routine, as it did before.
  5: (state, today) => {
    state.away = (Array.isArray(state.away) ? state.away : [])
      .map((time) => (time?.to === today ? { ...time, to: dayPlus(today, -1) } : time))
      .filter((time) => !time || time.to === null || !(time.to < time.from));
  },
};

// The app's day for data whose settings are not checked yet (a backup file).
function todayOf(state, now) {
  const hour = state.settings?.rolloverHour;
  return dayKey(now, Number.isInteger(hour) && hour >= 0 && hour <= 6 ? hour : 4);
}

export function migrate(state, now = new Date()) {
  if (!Number.isInteger(state?.schema) || state.schema < 1) throw new Error('Saved data is not readable.');
  if (state.schema > SCHEMA) throw new Error('Saved data is from a newer version of the app.');
  const today = todayOf(state, now);
  while (state.schema < SCHEMA) {
    MIGRATIONS[state.schema](state, today);
    state.schema += 1;
  }
  return state;
}
