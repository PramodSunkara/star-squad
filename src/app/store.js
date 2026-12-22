// Saved data: one record in the iPad's own storage (IndexedDB). Nothing leaves the device.
// Photos and recorded voices sit beside it under their own keys, so saving the record stays quick.
import { createStore, get, set, del, entries, delMany } from 'idb-keyval';
import { freshState } from './model.js';
import { migrate } from './migrate.js';

const db = createStore('star-squad', 'kv');
const KEY = 'state';

export async function load() {
  const saved = await get(KEY, db);
  return saved ? migrate(saved) : freshState();
}

// Saves run one after another, each with the data as it was when asked.
// One save that fails is reported to its caller and does not stop the saves after it.
let queue = Promise.resolve();
export function save(state) {
  const copy = structuredClone(state);
  const mine = queue.then(() => set(KEY, copy, db));
  queue = mine.catch(() => {});
  return mine;
}

// Asks the iPad not to clear this app's data when it runs low on space.
export async function keepData() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/* ---------- photos and recorded voices ---------- */

// `kind` is 'photo' or 'voice'. Kept as plain bytes with their type, which every iPad version stores reliably.
const mediaKey = (kind, taskId) => `${kind}:${taskId}`;

export async function putMedia(kind, taskId, blob) {
  await set(mediaKey(kind, taskId), { type: blob.type, data: await blob.arrayBuffer() }, db);
}

export async function getMedia(kind, taskId) {
  const saved = await get(mediaKey(kind, taskId), db);
  return saved ? new Blob([saved.data], { type: saved.type }) : null;
}

export function dropMedia(kind, taskId) {
  return del(mediaKey(kind, taskId), db);
}

// Every photo and voice, as [kind, taskId, blob].
export async function allMedia() {
  return (await entries(db))
    .filter(([key]) => typeof key === 'string' && /^(photo|voice):/.test(key))
    .map(([key, saved]) => [...key.split(':'), new Blob([saved.data], { type: saved.type })]);
}

export async function clearMedia() {
  const keys = (await entries(db)).map(([key]) => key).filter((key) => typeof key === 'string' && /^(photo|voice):/.test(key));
  await delMany(keys, db);
}
