// Restore, shared by Settings and the very first screen: choose a backup file, say what is in it, put it in place.
import { h } from '../ui/dom.js';
import { dayKey, dayText } from './model.js';
import { readBackup, BACKUP_MAX_BYTES } from './backup.js';
import * as media from './media.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Opens the iPad's file chooser. `onFound` gets a checked backup: { state, media, savedAt }.
// The chooser sits on the page while it is open, like the photo chooser: the iPad then tells it what was picked.
export function chooseBackup(ctx, onFound) {
  const input = h('input', { type: 'file', accept: 'application/json,.json', hidden: '' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    try {
      if (file.size > BACKUP_MAX_BYTES) throw new Error('This file is too big to be a backup.');
      onFound(readBackup(await file.text()));
    } catch (error) {
      ctx.note(error?.message || 'This file is not a Star Squad backup.');
    }
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.append(input);
  input.click();
}

// When the file was made, on this iPad's clock, or null when the file does not say.
const madeAt = (savedAt) => {
  const at = new Date(savedAt);
  return Number.isNaN(at.getTime()) ? null : at;
};

// One line about a checked backup: when it was saved, each boy's stars, how many tasks.
// The day and time are given so two backups of one day can be told apart.
export function describeBackup({ state: next, savedAt }) {
  const at = madeAt(savedAt);
  const year = !at || at.getFullYear() === new Date().getFullYear() ? '' : ` ${at.getFullYear()}`; // only for another year
  const when = at ? `Saved ${dayText(dayKey(at, 0))}${year}, ${at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ` : '';
  const names = Object.values(next.kids)
    .map((who) => `${who.name}: ${plural(who.stars, 'star')}`.replaceAll(' ', '\u00a0')) // a name stays with its stars on one line
    .join(' · ');
  return `${when}${names} · ${plural(next.tasks.length, 'task').replace(' ', '\u00a0')}`;
}

// Replaces everything on this iPad with a checked backup, then starts the app again. `pin` is the PIN this
// iPad keeps: a backup file never holds one. Answers false when nothing was replaced.
export async function applyBackup(ctx, { state: next, media: files, savedAt }, pin) {
  const before = ctx.state;
  next.pin = pin;
  // The file itself is the last backup: its day, unless this iPad's clock says that day is still to come.
  const at = madeAt(savedAt);
  const day = at ? dayKey(at, next.settings.rolloverHour) : null;
  next.lastBackup = day && day <= ctx.today ? day : null;
  ctx.state = next;
  if (!(await ctx.save())) {
    ctx.state = before;
    return false;
  }
  // From here the tasks and stars are the backup's, so the app starts again whatever happens to the pictures.
  let failed;
  try {
    failed = await media.importAll(files);
  } catch {
    failed = Object.entries(files).flatMap(([taskId, mine]) => Object.keys(mine).map((kind) => ({ taskId, kind })));
  }
  if (failed.length) {
    // A task whose photo or voice could not be stored goes back to its picture and the iPad's voice.
    for (const { taskId, kind } of failed) {
      const task = next.tasks.find((item) => item.id === taskId);
      if (task) task[kind] = false;
    }
    ctx.note('Restored. Some photos or voices could not be saved.');
  }
  // Saved once more now that the photos and voices are in place: another open copy of the app loaded afresh
  // at the first save, before they were there, and loads again now.
  await ctx.save();
  if (failed.length) await new Promise((done) => setTimeout(done, 2600));
  location.reload();
  return true;
}
