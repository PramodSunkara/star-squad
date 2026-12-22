// Sounds: real recorded clips (sources in docs/ASSETS.md), decoded once and played through one audio context.
// Nothing here makes a sound in code; it only plays the clips.
const base = import.meta.env.BASE_URL;

const CLIPS = {
  tap: 'tap.wav',
  switch: 'switch.wav',
  done: 'done.wav',
  level: 'level.wav',
  treat: 'treat.wav',
  team: 'team.wav',
  warn: 'chime-sample.wav',
  alarm: 'alarm-clock.mp3',
};

let audio = null;
let loading = null;
let quiet = false; // the parents' Sound switch is off: no clip plays and nothing is said

export function setQuiet(on) {
  quiet = on === true;
}

export const isQuiet = () => quiet;
const buffers = {};

async function loadAll() {
  await Promise.all(
    Object.entries(CLIPS).map(async ([name, file]) => {
      try {
        const res = await fetch(`${base}sounds/${file}`);
        buffers[name] = await audio.decodeAudioData(await res.arrayBuffer());
      } catch {
        /* the app works without this clip */
      }
    }),
  );
}

// The iPad only lets sound start from a tap, so this runs on every tap. It is cheap after the first time.
export function unlock() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    loading ??= loadAll();
  } catch {
    /* no sound on this device */
  }
  return loading;
}

// Coming back from the Home Screen can leave the audio paused.
export function wake() {
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}

export function play(name, { loop = false } = {}) {
  if (quiet || !audio || !buffers[name]) return null;
  wake();
  try {
    const source = audio.createBufferSource();
    source.buffer = buffers[name];
    source.loop = loop;
    source.connect(audio.destination);
    source.start();
    return source;
  } catch {
    return null;
  }
}

export function stop(source) {
  try {
    source?.stop();
  } catch {
    /* already stopped */
  }
}
