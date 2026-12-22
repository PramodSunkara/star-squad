// A task's own photo and a parent's recorded voice. Both stay on this iPad (and in the backup file).
// They are loaded once at the start, so cards can show a photo straight away.
import { putMedia, dropMedia, allMedia, clearMedia } from './store.js';

const PHOTO_SIDE = 720; // photos are shrunk to this many pixels on their longer side
export const VOICE_MAX_MS = 8000; // a recording stops by itself after this long

const urls = new Map(); // "photo:t3" -> a link to the picture or sound held in memory
const blobs = new Map();
const key = (kind, taskId) => `${kind}:${taskId}`;

function keep(kind, taskId, blob) {
  forget(kind, taskId);
  blobs.set(key(kind, taskId), blob);
  urls.set(key(kind, taskId), URL.createObjectURL(blob));
}

function forget(kind, taskId) {
  const url = urls.get(key(kind, taskId));
  if (url) URL.revokeObjectURL(url);
  urls.delete(key(kind, taskId));
  blobs.delete(key(kind, taskId));
}

export async function loadAll() {
  try {
    for (const [kind, taskId, blob] of await allMedia()) keep(kind, taskId, blob);
  } catch {
    /* the app works without the photos */
  }
}

export const urlOf = (kind, taskId) => urls.get(key(kind, taskId)) ?? null;

export async function setMedia(kind, taskId, blob) {
  await putMedia(kind, taskId, blob);
  keep(kind, taskId, blob);
}

export async function removeMedia(kind, taskId) {
  forget(kind, taskId);
  await dropMedia(kind, taskId);
}

// Drops photos and voices whose task is gone (a finished one-day task tidied away at the start of a new day).
export async function sweep(taskIds) {
  const live = new Set(taskIds);
  for (const name of [...urls.keys()]) {
    const [kind, taskId] = name.split(':');
    if (!live.has(taskId)) await removeMedia(kind, taskId).catch(() => {});
  }
}

export async function removeAll() {
  for (const name of [...urls.keys()]) forget(...name.split(':'));
  await clearMedia();
}

/* ---------- photo ---------- */

// Opens the iPad's own photo chooser (camera or library). Answers a small JPEG, null if nothing was chosen,
// or false if the chosen file could not be read as a picture.
export function choosePhoto() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return finish(null);
      try {
        finish(await shrink(file));
      } catch {
        finish(false); // chosen, but it could not be read
      }
    });
    input.addEventListener('cancel', () => finish(null));
    document.body.append(input);
    input.click();
  });
}

// Redraws the picture small and as a JPEG, which also drops anything else the file carried (place, camera details).
async function shrink(file) {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('The photo could not be read.');
  return blob;
}

/* ---------- recorded voice ---------- */

export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Starts recording from the microphone. Answers { done, stop, cancel }: `done` settles with the recording
// (or null), `stop()` ends it early and keeps it, `cancel()` ends it and throws it away.
// The iPad asks for permission the first time.
export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/mp4', 'audio/webm'].find((item) => MediaRecorder.isTypeSupported?.(item));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const parts = [];
  let keep = true;
  recorder.addEventListener('dataavailable', (e) => e.data.size && parts.push(e.data));
  const done = new Promise((resolve) => {
    recorder.addEventListener('stop', () => {
      for (const track of stream.getTracks()) track.stop();
      resolve(keep && parts.length ? new Blob(parts, { type: (recorder.mimeType || type || 'audio/mp4').split(';')[0] }) : null);
    });
    recorder.addEventListener('error', () => {
      for (const track of stream.getTracks()) track.stop();
      resolve(null);
    });
  });
  recorder.start();
  const timer = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), VOICE_MAX_MS);
  return {
    done,
    stop() {
      clearTimeout(timer);
      if (recorder.state !== 'inactive') recorder.stop();
    },
    cancel() {
      keep = false;
      this.stop();
    },
  };
}

let playing = null;

// Plays a task's recorded voice. Answers false when there is none or it cannot play.
export function playVoice(taskId) {
  const url = urlOf('voice', taskId);
  if (!url) return false;
  try {
    playing?.pause();
    playing = new Audio(url);
    playing.play().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function stopVoice() {
  playing?.pause();
  playing = null;
}

/* ---------- for the backup file ---------- */

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

function fromDataUrl(text) {
  const comma = text.indexOf(',');
  const type = text.slice(5, comma).split(';')[0];
  const bytes = Uint8Array.from(atob(text.slice(comma + 1)), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}

// Task id -> { photo, voice } as text, for the tasks that have them.
export async function exportAll() {
  const out = {};
  for (const [name, blob] of blobs) {
    const [kind, taskId] = name.split(':');
    (out[taskId] ??= {})[kind] = await toDataUrl(blob);
  }
  return out;
}

// Replaces every photo and voice with the ones from a checked backup. Everything is decoded before anything
// is removed. Answers the ones that could not be stored (the iPad is full), as [{ taskId, kind }].
export async function importAll(media) {
  const ready = [];
  for (const [taskId, mine] of Object.entries(media)) {
    for (const kind of ['photo', 'voice']) {
      if (mine[kind]) ready.push({ taskId, kind, blob: fromDataUrl(mine[kind]) });
    }
  }
  await removeAll();
  const failed = [];
  for (const { taskId, kind, blob } of ready) {
    try {
      await setMedia(kind, taskId, blob);
    } catch {
      failed.push({ taskId, kind });
    }
  }
  return failed;
}
