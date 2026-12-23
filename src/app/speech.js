// Read aloud with the iPad's own voice. Nothing is downloaded or sent anywhere.
// A parent picks the voice and the speed in the parent area; the pitch is raised a little to sound brighter.
// The app never takes a voice just because it is first in the iPad's list: that list also holds Apple's joke
// voices (a whisper, a hoarse old man, bells, a robot), and one of those read the tasks to the boys once.

import { isQuiet } from './sound.js';

const synth = () => window.speechSynthesis;
export const canSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

// Apple's joke voices and its old robot voices. They are never offered and never used.
const NOT_FOR_KIDS =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|bruce|agnes|vicki|victoria|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
export const forKids = (voice) => !NOT_FOR_KIDS.test(String(voice?.name ?? '').trim());

// Clear, friendly voices the iPad may have, the warmest first. A voice not named here comes after them.
const FRIENDLY = ['samantha', 'ava', 'allison', 'zoe', 'susan', 'nicky', 'karen', 'serena', 'kate', 'martha', 'moira', 'tessa', 'catherine', 'daniel', 'aaron', 'arthur', 'oliver', 'tom', 'evan', 'nathan', 'rishi'];

// The iPad's English voices that suit a child, best first: the richer "Premium" and "Enhanced" ones, then the
// device's own language, then the voice the iPad itself uses, then the friendly ones by name.
export function listVoices() {
  if (!canSpeak()) return [];
  const mine = (navigator.language || 'en').toLowerCase();
  const friendly = (voice) => {
    const at = FRIENDLY.findIndex((name) => voice.name.toLowerCase().startsWith(name));
    return at < 0 ? FRIENDLY.length : at;
  };
  const rank = (voice) => [
    /premium/i.test(voice.name) ? 0 : /enhanced/i.test(voice.name) ? 1 : 2,
    voice.lang.toLowerCase().replace('_', '-') === mine ? 0 : 1,
    voice.default ? 0 : 1,
    friendly(voice),
  ];
  const order = (a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    for (let i = 0; i < ra.length; i += 1) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.name.localeCompare(b.name);
  };
  return synth()
    .getVoices()
    .filter((voice) => /^en([-_]|$)/i.test(voice.lang) && forKids(voice))
    .sort(order);
}

// Some iPads fill the voice list a moment after the page opens.
if (canSpeak()) synth().getVoices();

// Says the text. `voice` is the parent's setting: { name, rate, pitch }.
export function say(text, voice = {}) {
  if (isQuiet() || !canSpeak() || !text) return false;
  try {
    const words = new SpeechSynthesisUtterance(String(text));
    const voices = listVoices();
    // A voice the parent chose; without one, the best of the list. With no list at all the iPad uses its own.
    const chosen = voices.find((item) => item.name === voice.name) ?? voices[0];
    if (chosen) {
      words.voice = chosen;
      words.lang = chosen.lang;
    } else {
      words.lang = 'en-US';
    }
    words.rate = voice.rate ?? 1.1;
    words.pitch = voice.pitch ?? 1.2;
    synth().cancel(); // a new tap replaces what was being said
    synth().speak(words);
    return true;
  } catch {
    return false;
  }
}

// The iPad lets a page speak only once a tap has started some speech. The cheers and "Time is up" come a
// moment after a tap, not inside one. So the first tap that says nothing itself says a silent nothing.
// UNVERIFIED on the real iPad: a precaution, not a proven need.
let primed = false;
export function prime() {
  if (primed || isQuiet() || !canSpeak()) return;
  try {
    primed = true;
    if (synth().speaking || synth().pending) return; // this tap, or an earlier line, already spoke
    const nothing = new SpeechSynthesisUtterance(' ');
    nothing.volume = 0;
    synth().speak(nothing);
  } catch {
    /* no voice on this device */
  }
}

export function hush() {
  try {
    if (canSpeak()) synth().cancel();
  } catch {
    /* nothing was being said */
  }
}
