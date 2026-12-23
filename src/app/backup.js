// The backup file: what goes into it, and the checks a file must pass before it is restored.
// A restored file is never trusted: every value is checked and copied into a fresh, clean record.
import {
  SCHEMA,
  ROUTINES,
  THEMES,
  NAME_MAX,
  TASK_NAME_MAX,
  TIMER_CHOICES,
  STARS_MAX,
  STREAK_DAYS,
  AWAY_MAX,
  STICKER_IDS,
  CHALLENGES,
  freshState,
  cleanText,
  cleanSettings,
  isDay,
} from './model.js';
import { migrate } from './migrate.js';
import { PRESETS, PICTURES } from './presets.js';

export const BACKUP_MAX_BYTES = 30_000_000;
const TASKS_MAX = 500;
const PHOTO_MAX_CHARS = 800_000;
const VOICE_MAX_CHARS = 2_000_000;
const PHOTO_HEAD = /^data:image\/jpeg;base64,/;
const VOICE_HEAD = /^data:audio\/[a-z0-9.+-]+(;codecs=[a-z0-9.,]+)?;base64,/;
// Only text that really decodes: whole groups of four letters, the last one padded with at most two "=".
const decodes = (text) => text.length > 0 && text.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(text);
function holds(text, head, most) {
  if (typeof text !== 'string' || text.length > most) return false;
  const start = head.exec(text);
  return Boolean(start) && decodes(text.slice(start[0].length));
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const whole = (value, min, max, fallback) => (Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback);
const bad = () => new Error('This file is not a Star Squad backup.');
const ROUTINE_IDS = ROUTINES.map((routine) => routine.id);
const ALL_STICKERS = Object.values(STICKER_IDS).flat();
const CHALLENGE_IDS = CHALLENGES.map((challenge) => challenge.id);
const PRESET_IDS = PRESETS.map((preset) => preset.preset);

// `media` is task id -> { photo, voice } as data URLs.
export function makeBackup(state, media, savedAt) {
  const copy = structuredClone(state);
  copy.pin = null; // the PIN stays on the iPad it was set on
  return { app: 'star-squad', kind: 'backup', schema: SCHEMA, savedAt, state: copy, media };
}

function cleanKid(raw, base) {
  if (!isObject(raw)) throw bad();
  const name = cleanText(typeof raw.name === 'string' ? raw.name : '', NAME_MAX);
  if (!name) throw bad();
  const seen = new Set();
  const stickers = (Array.isArray(raw.stickers) ? raw.stickers : [])
    .filter((sticker) => isObject(sticker) && ALL_STICKERS.includes(sticker.id) && isDay(sticker.day) && !seen.has(sticker.id) && seen.add(sticker.id))
    .map((sticker) => ({ id: sticker.id, day: sticker.day }));
  return {
    name,
    theme: THEMES.includes(raw.theme) ? raw.theme : base.theme,
    stars: whole(raw.stars, 0, 10_000_000, 0),
    topLevel: whole(raw.topLevel, 1, 100_000, 1),
    readAloud: typeof raw.readAloud === 'boolean' ? raw.readAloud : base.readAloud,
    stickers,
    treats: whole(raw.treats, 0, 1_000_000, stickers.length),
    lastChallenge: CHALLENGE_IDS.includes(raw.lastChallenge) ? raw.lastChallenge : null,
  };
}

function cleanTask(raw, kidIds, ids) {
  if (!isObject(raw) || typeof raw.id !== 'string' || !/^t[1-9]\d{0,8}$/.test(raw.id) || ids.has(raw.id)) throw bad();
  if (!kidIds.includes(raw.kid)) throw bad();
  const name = cleanText(typeof raw.name === 'string' ? raw.name : '', TASK_NAME_MAX);
  if (!name) throw bad();
  ids.add(raw.id);
  const repeat = ['once', 'daily', 'days'].includes(raw.repeat) ? raw.repeat : 'daily';
  const days = repeat === 'days' && Array.isArray(raw.days) ? [...new Set(raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  return {
    id: raw.id,
    kid: raw.kid,
    name,
    icon: PICTURES.includes(raw.icon) ? raw.icon : 'other',
    routine: ROUTINE_IDS.includes(raw.routine) ? raw.routine : 'anytime',
    repeat: repeat === 'days' && !days.length ? 'daily' : repeat,
    days,
    from: repeat === 'once' && isDay(raw.from) ? raw.from : null,
    minutes: TIMER_CHOICES.includes(raw.minutes) ? raw.minutes : 0,
    stars: raw.stars == null ? null : whole(raw.stars, 1, STARS_MAX, null),
    must: raw.must !== false,
    preset: PRESET_IDS.includes(raw.preset) ? raw.preset : null,
    photo: false, // set below, only when the file really holds the picture
    voice: false,
    created: isDay(raw.created) ? raw.created : '2000-01-01',
    doneDay: repeat === 'once' && isDay(raw.doneDay) ? raw.doneDay : null,
    late: isDay(raw.late) ? raw.late : null,
    off: Array.isArray(raw.off) ? [...new Set(raw.off.filter(isDay))].sort().slice(-STREAK_DAYS) : [],
    order: whole(raw.order, 1, 2_000_000_000, Number(raw.id.slice(1))),
  };
}

// Day -> something, keeping only real days and what `each` accepts.
function cleanDays(raw, each) {
  const out = {};
  if (!isObject(raw)) return out;
  for (const day of Object.keys(raw).filter(isDay).sort().slice(-STREAK_DAYS)) {
    const value = each(raw[day]);
    if (value) out[day] = value;
  }
  return out;
}

function cleanState(raw) {
  if (!isObject(raw) || raw.setupDone !== true || !isObject(raw.kids) || !Array.isArray(raw.tasks) || raw.tasks.length > TASKS_MAX) throw bad();
  const state = freshState();
  const kidIds = Object.keys(state.kids);
  state.setupDone = true;
  state.settings = cleanSettings(isObject(raw.settings) ? raw.settings : {});
  state.active = kidIds.includes(raw.active) ? raw.active : kidIds[0];
  for (const id of kidIds) state.kids[id] = cleanKid(raw.kids[id], state.kids[id]);

  const ids = new Set();
  state.tasks = raw.tasks.map((task) => cleanTask(task, kidIds, ids));
  state.nextId = Math.max(whole(raw.nextId, 1, 2_000_000_000, 1), ...state.tasks.map((task) => Number(task.id.slice(1)) + 1));

  state.done = cleanDays(raw.done, (log) => {
    if (!isObject(log)) return null;
    const out = {};
    for (const [id, entry] of Object.entries(log)) {
      if (!ids.has(id) || !isObject(entry)) continue;
      out[id] = { at: whole(entry.at, 0, 8.64e15, 0), stars: whole(entry.stars, 0, 20, 0) };
      if (entry.redo === true) out[id].redo = true;
      else if (entry.again === true) out[id].again = true;
    }
    return out;
  });
  for (const id of kidIds) {
    const mine = isObject(raw.streaks) && isObject(raw.streaks[id]) ? raw.streaks[id] : {};
    for (const routine of ROUTINE_IDS) {
      const days = Array.isArray(mine[routine]) ? [...new Set(mine[routine].filter(isDay))].sort().slice(-STREAK_DAYS) : [];
      state.streaks[id][routine] = days;
    }
  }
  state.treats = cleanDays(raw.treats, (byKid) => {
    if (!isObject(byKid)) return null;
    const out = {};
    for (const id of kidIds) {
      if (!isObject(byKid[id])) continue;
      for (const routine of ROUTINE_IDS) {
        const treat = byKid[id][routine];
        if (!isObject(treat)) continue;
        if (treat.kind === 'sticker' && ALL_STICKERS.includes(treat.id)) (out[id] ??= {})[routine] = { kind: 'sticker', id: treat.id };
        if (treat.kind === 'challenge' && CHALLENGE_IDS.includes(treat.id)) (out[id] ??= {})[routine] = { kind: 'challenge', id: treat.id };
      }
    }
    return out;
  });
  // The days off, oldest first, each for one boy or (older data) for both. For each of these, only the
  // last open one ("until I end it") is kept; dated days may follow it.
  const times = (Array.isArray(raw.away) ? raw.away : [])
    .filter((time) => isObject(time) && isDay(time.from) && (time.to === null || (isDay(time.to) && time.to >= time.from)))
    .map((time) => ({ from: time.from, to: time.to, kid: kidIds.includes(time.kid) ? time.kid : null }))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
    .slice(-AWAY_MAX);
  const lastOpen = new Map(times.map((time, i) => [time.kid, i]).filter(([, i]) => times[i].to === null));
  state.away = times.filter((time, i) => time.to !== null || lastOpen.get(time.kid) === i);
  state.team = cleanDays(raw.team, (team) =>
    isObject(team) ? { stars: whole(team.stars, 0, 5, 0), seen: Array.isArray(team.seen) ? kidIds.filter((id) => team.seen.includes(id)) : [] } : null,
  );
  return state;
}

// Reads a backup file's text. Answers { state, media, savedAt } or throws with a short reason.
// The PIN is never taken from a file: the caller keeps the one already on the iPad.
export function readBackup(text, now = new Date()) {
  if (typeof text !== 'string' || text.length > BACKUP_MAX_BYTES) throw new Error('This file is too big to be a backup.');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw bad();
  }
  if (!isObject(body) || body.app !== 'star-squad' || body.kind !== 'backup' || !isObject(body.state)) throw bad();
  let migrated;
  try {
    migrated = migrate(body.state, now);
  } catch (error) {
    throw /newer version/.test(error?.message) ? new Error('This backup is from a newer version of the app. Update first.') : bad();
  }
  const state = cleanState(migrated);
  const media = {};
  const given = isObject(body.media) ? body.media : {};
  for (const task of state.tasks) {
    const mine = given[task.id];
    if (!isObject(mine)) continue;
    const kept = {};
    if (holds(mine.photo, PHOTO_HEAD, PHOTO_MAX_CHARS)) kept.photo = mine.photo;
    if (holds(mine.voice, VOICE_HEAD, VOICE_MAX_CHARS)) kept.voice = mine.voice;
    task.photo = Boolean(kept.photo);
    task.voice = Boolean(kept.voice);
    if (kept.photo || kept.voice) media[task.id] = kept;
  }
  return { state, media, savedAt: typeof body.savedAt === 'string' ? body.savedAt.slice(0, 30) : '' };
}
