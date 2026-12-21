// Saved data: one record in the iPad's own storage (IndexedDB). Nothing leaves the device.
import { createStore, get, set } from 'idb-keyval';
import { SCHEMA, freshState } from './model.js';

const db = createStore('star-squad', 'kv');
const KEY = 'state';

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
};

function migrate(state) {
  if (!Number.isInteger(state?.schema) || state.schema < 1) throw new Error('Saved data is not readable.');
  if (state.schema > SCHEMA) throw new Error('Saved data is from a newer version of the app.');
  while (state.schema < SCHEMA) {
    MIGRATIONS[state.schema](state);
    state.schema += 1;
  }
  return state;
}

export async function load() {
  const saved = await get(KEY, db);
  return saved ? migrate(saved) : freshState();
}

// Saves run one after another, each with the data as it was when asked.
let queue = Promise.resolve();
export function save(state) {
  const copy = structuredClone(state);
  queue = queue.then(() => set(KEY, copy, db));
  return queue;
}

// Asks the iPad not to clear this app's data when it runs low on space.
export async function keepData() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
