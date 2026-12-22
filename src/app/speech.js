// Read aloud with the iPad's own voice. Nothing is downloaded or sent anywhere.
// A parent picks the voice and the speed in the parent area; the pitch is raised a little to sound brighter.

import { isQuiet } from './sound.js';

const synth = () => window.speechSynthesis;
export const canSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

// The iPad's English voices, best first: the richer "Premium" and "Enhanced" ones, then the device's own language.
export function listVoices() {
  if (!canSpeak()) return [];
  const mine = (navigator.language || 'en').toLowerCase();
  const rank = (voice) =>
    (/premium/i.test(voice.name) ? 0 : /enhanced/i.test(voice.name) ? 1 : 2) * 2 + (voice.lang.toLowerCase().replace('_', '-') === mine ? 0 : 1);
  return synth()
    .getVoices()
    .filter((voice) => /^en([-_]|$)/i.test(voice.lang))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

// Some iPads fill the voice list a moment after the page opens.
if (canSpeak()) synth().getVoices();

// Says the text. `voice` is the parent's setting: { name, rate, pitch }.
export function say(text, voice = {}) {
  if (isQuiet() || !canSpeak() || !text) return false;
  try {
    const words = new SpeechSynthesisUtterance(String(text));
    const voices = listVoices();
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

export function hush() {
  try {
    if (canSpeak()) synth().cancel();
  } catch {
    /* nothing was being said */
  }
}
