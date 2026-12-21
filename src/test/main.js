import './style.css';
import { createStore, get, set, del } from 'idb-keyval';

// Own database name: other sites on the same github.io address must not collide with it.
const store = createStore('star-squad-test', 'kv');
const ALARM_URL = `${import.meta.env.BASE_URL}sounds/alarm-clock.mp3`;
const ALARM_SECONDS = 15;
const MAX_BACKUP_BYTES = 1_000_000;

const $ = (id) => document.getElementById(id);
const say = (id, text) => {
  $(id).textContent = text;
};
const errText = (e) => (e && e.name ? `${e.name}: ${e.message}` : String(e));

/* ---------- device line ---------- */

function showDevice() {
  const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const line = `v${__APP_VERSION__} | ${standalone ? 'Home Screen app' : 'Safari tab (open from the Home Screen icon instead)'} | ${
    navigator.onLine ? 'online' : 'offline'
  }`;
  say('device', line);
}
showDevice();
window.addEventListener('online', showDevice);
window.addEventListener('offline', showDevice);

/* ---------- results ---------- */

const verdicts = [...document.querySelectorAll('.verdict')];
let results = {};

function renderResults() {
  for (const box of verdicts) {
    const value = results[box.dataset.test];
    for (const b of box.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.v === value));
    }
  }
  const list = $('summary');
  list.replaceChildren();
  for (const box of verdicts) {
    const value = results[box.dataset.test];
    const li = document.createElement('li');
    const word = value === 'pass' ? 'WORKED' : value === 'fail' ? 'DID NOT WORK' : 'not tested';
    li.textContent = `${box.dataset.label}: ${word}`;
    list.append(li);
  }
}

for (const box of verdicts) {
  const label = document.createElement('span');
  label.textContent = box.dataset.label;
  box.append(label);
  for (const [v, text] of [
    ['pass', 'Worked'],
    ['fail', 'Did not work'],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.v = v;
    b.textContent = text;
    b.addEventListener('click', async () => {
      results[box.dataset.test] = v;
      renderResults();
      await set('results', results, store);
    });
    box.append(b);
  }
}

$('reset').addEventListener('click', async () => {
  results = {};
  renderResults();
  await set('results', results, store);
});

/* ---------- 1. read aloud ---------- */

$('speak').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) {
    say('speak-status', 'Not supported on this device');
    return;
  }
  const voices = speechSynthesis.getVoices();
  const local = voices.filter((v) => v.localService).length;
  const u = new SpeechSynthesisUtterance('Time to brush your teeth');
  u.lang = 'en-US';
  const head = `${navigator.onLine ? 'online' : 'offline'}, ${voices.length} voices (${local} on device)`;
  u.onstart = () => say('speak-status', `${head}: speaking`);
  u.onend = () => say('speak-status', `${head}: finished`);
  u.onerror = (e) => say('speak-status', `${head}: error ${e.error}`);
  say('speak-status', `${head}: asked to speak`);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
});

/* ---------- 2. keyboard microphone (plain text box) ---------- */

const note = $('note');
let noteTimer;
note.addEventListener('input', () => {
  clearTimeout(noteTimer);
  noteTimer = setTimeout(async () => {
    await set('note', note.value, store);
    say('note-status', `Saved: ${note.value.length} characters`);
  }, 300);
});

/* ---------- warning chime candidates ---------- */

for (const [id, file] of [
  ['chime-1', 'chime-sample.wav'],
  ['chime-2', 'chime-airplane.wav'],
]) {
  const clip = new Audio(`${import.meta.env.BASE_URL}sounds/${file}`);
  clip.preload = 'auto';
  $(id).addEventListener('click', async () => {
    try {
      clip.currentTime = 0;
      await clip.play();
      say('chime-status', `Playing ${id.replace('-', ' ')}`);
    } catch (e) {
      say('chime-status', `Could not play. ${errText(e)}`);
    }
  });
}

/* ---------- 3. alarm ---------- */

const audioEl = new Audio(ALARM_URL);
audioEl.preload = 'auto';
audioEl.loop = true;

let ctx = null;
let buffer = null;
let source = null;
let alarm = null; // { method, endsAt, ringing }
let hiddenDuringTimer = false;

function stopAlarm() {
  audioEl.pause();
  audioEl.currentTime = 0;
  if (source) {
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source = null;
  }
  alarm = null;
}

async function unlockA() {
  audioEl.muted = true;
  await audioEl.play();
  audioEl.pause();
  audioEl.currentTime = 0;
  audioEl.muted = false;
}

async function unlockB() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  if (!buffer) {
    const res = await fetch(ALARM_URL);
    if (!res.ok) throw new Error(`clip not found (${res.status})`);
    buffer = await ctx.decodeAudioData(await res.arrayBuffer());
  }
}

async function ring() {
  alarm.ringing = true;
  const where = hiddenDuringTimer ? ' (app was in the background)' : '';
  try {
    if (alarm.method === 'A') {
      await audioEl.play();
      say('alarm-status', `A: ringing${where}`);
    } else {
      if (ctx.state !== 'running') await ctx.resume();
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(ctx.destination);
      source.start();
      say('alarm-status', `B: ringing${where}, audio state ${ctx.state}`);
    }
  } catch (e) {
    say('alarm-status', `${alarm.method}: could not ring${where}. ${errText(e)}`);
  }
}

function tick() {
  if (!alarm || alarm.ringing) return;
  const left = alarm.endsAt - Date.now();
  if (left <= 0) {
    ring();
  } else {
    say('alarm-status', `${alarm.method}: ${Math.ceil(left / 1000)} seconds left`);
  }
}
setInterval(tick, 250);

async function startAlarm(method) {
  stopAlarm();
  hiddenDuringTimer = false;
  say('alarm-status', `${method}: getting ready`);
  try {
    await (method === 'A' ? unlockA() : unlockB());
  } catch (e) {
    say('alarm-status', `${method}: could not get ready. ${errText(e)}`);
    return;
  }
  // The end time is stored, not a running count, so it survives the app being in the background.
  alarm = { method, endsAt: Date.now() + ALARM_SECONDS * 1000, ringing: false };
  tick();
}

$('alarm-a').addEventListener('click', () => startAlarm('A'));
$('alarm-b').addEventListener('click', () => startAlarm('B'));
$('alarm-stop').addEventListener('click', () => {
  stopAlarm();
  say('alarm-status', 'Stopped');
});

/* ---------- 4. keep awake ---------- */

let wakeLock = null;
let wakeWanted = false;
let wakeSince = 0;
let wakeError = '';

async function wakeOn() {
  if (!('wakeLock' in navigator)) {
    say('wake-status', 'Not supported on this device');
    return;
  }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeError = '';
    wakeLock.addEventListener('release', () => {
      wakeLock = null;
    });
  } catch (e) {
    wakeError = errText(e);
  }
}

$('wake-on').addEventListener('click', async () => {
  wakeWanted = true;
  wakeSince = Date.now();
  await wakeOn();
});
$('wake-off').addEventListener('click', async () => {
  wakeWanted = false;
  if (wakeLock) await wakeLock.release();
  say('wake-status', 'Off');
});
setInterval(() => {
  if (!wakeWanted) return;
  const secs = Math.floor((Date.now() - wakeSince) / 1000);
  const clock = `${Math.floor(secs / 60)} min ${secs % 60} s`;
  say('wake-status', wakeLock ? `On for ${clock}` : `Asked ${clock} ago but it is off. ${wakeError}`);
}, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (alarm && !alarm.ringing) hiddenDuringTimer = true;
    return;
  }
  tick();
  // The iPad drops the keep-awake when the app is hidden, so ask again on return.
  if (wakeWanted && !wakeLock) wakeOn();
});

/* ---------- 5. saved data ---------- */

async function showPersist() {
  if (!navigator.storage || !navigator.storage.persisted) {
    say('persist-status', 'Not supported on this device');
    return;
  }
  const kept = await navigator.storage.persisted();
  let used = '';
  if (navigator.storage.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    used = `, using ${Math.round(usage / 1024)} KB of ${Math.round(quota / 1048576)} MB`;
  }
  say('persist-status', `${kept ? 'iPad says it will keep the data' : 'iPad has not promised to keep the data'}${used}`);
}

$('persist').addEventListener('click', async () => {
  try {
    await navigator.storage.persist();
  } catch (e) {
    say('persist-status', `Could not ask. ${errText(e)}`);
    return;
  }
  showPersist();
});

/* ---------- 6. back up and restore ---------- */

async function buildBackup() {
  const body = {
    app: 'star-squad',
    kind: 'test-backup',
    schema: 1,
    savedAt: new Date().toISOString(),
    data: { note: (await get('note', store)) ?? '' },
  };
  const name = `star-squad-test-${body.savedAt.slice(0, 10)}.json`;
  return new File([JSON.stringify(body, null, 2)], name, { type: 'application/json' });
}

$('backup-share').addEventListener('click', async () => {
  try {
    const file = await buildBackup();
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) {
      say('backup-status', 'Share: this device cannot share a file');
      return;
    }
    await navigator.share({ files: [file] });
    say('backup-status', `Share: sheet closed for ${file.name}`);
  } catch (e) {
    say('backup-status', `Share: ${errText(e)}`);
  }
});

$('backup-download').addEventListener('click', async () => {
  try {
    const file = await buildBackup();
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    say('backup-status', `Download: asked to save ${file.name}`);
  } catch (e) {
    say('backup-status', `Download: ${errText(e)}`);
  }
});

$('note-clear').addEventListener('click', async () => {
  note.value = '';
  await del('note', store);
  say('note-status', 'Box cleared');
});

// Accept only the exact shape this page writes. Anything else is rejected.
function readBackup(text) {
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error('not a backup file');
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isObject(body) || body.app !== 'star-squad' || body.kind !== 'test-backup') throw new Error('not a Star Squad test backup');
  if (body.schema !== 1) throw new Error('made by a different version');
  if (!isObject(body.data) || typeof body.data.note !== 'string' || body.data.note.length > 80) {
    throw new Error('backup contents are not valid');
  }
  if (Object.keys(body).some((k) => !['app', 'kind', 'schema', 'savedAt', 'data'].includes(k)) || Object.keys(body.data).some((k) => k !== 'note')) {
    throw new Error('backup has unexpected contents');
  }
  return body;
}

$('restore').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('file is too big');
    const body = readBackup(await file.text());
    await set('note', body.data.note, store);
    note.value = body.data.note;
    say('note-status', `Restored: ${note.value.length} characters`);
    say('backup-status', `Restore: done from ${file.name}`);
  } catch (e) {
    say('backup-status', `Restore: rejected, ${e.message}`);
  }
});

/* ---------- start ---------- */

async function start() {
  try {
    results = (await get('results', store)) ?? {};
    note.value = (await get('note', store)) ?? '';
    if (note.value) say('note-status', `Saved: ${note.value.length} characters`);
    const opens = ((await get('opens', store)) ?? 0) + 1;
    const first = (await get('first', store)) ?? new Date().toISOString();
    await set('opens', opens, store);
    await set('first', first, store);
    say('store-status', `Opened ${opens} time${opens === 1 ? '' : 's'}. First opened ${new Date(first).toLocaleString()}`);
  } catch (e) {
    say('store-status', `Storage failed. ${errText(e)}`);
  }
  renderResults();
  showPersist();
}
start();
