// The Settings page of the parent area: star values, level steps, each boy's name, theme and read aloud,
// the voice, the Sound switch, the PIN, Back up and Restore.
import { UI, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import {
  NAME_MAX,
  STARS_MAX,
  THEMES,
  THEME_LABELS,
  VOICE_RATES,
  LEVELS,
  celebratedAfter,
  cleanSettings,
  cleanText,
  sameName,
  dayText,
  daysBetween,
  levelOf,
  isAway,
  awayOf,
  setAway,
} from './model.js';
import { makeBackup } from './backup.js';
import { chooseBackup, describeBackup, applyBackup } from './restore.js';
import { makePin, checkPin } from './pin.js';
import { buildPinPad } from './pinpad.js';
import * as media from './media.js';
import * as sound from './sound.js';
import * as speech from './speech.js';

const RATE_LABELS = ['Slower', 'Slow', 'Normal', 'Fast', 'Faster'];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// `redraw()` paints the Settings page again; `leave(screen)` goes to a screen and keeps this page's place for
// the way back: to this screen itself after a theme change (the whole screen is drawn again), or to Change PIN.
export function buildSettings(ctx, redraw, leave) {
  const { state } = ctx;
  const { settings } = state;
  const saved = () => {
    ctx.save();
    ctx.note('Saved');
  };
  const section = (title, ...children) => h('section', { class: 'box prefs' }, h('h2', { text: title }), ...children);
  const row = (label, control) => h('div', { class: 'setrow' }, h('span', { class: 'setlabel', text: label }), control);

  // A number with − and + beside it.
  function stepper(label, key, min, max, unit) {
    const text = h('span', { class: 'amount' });
    const less = h('button', { type: 'button', class: 'opt press', 'aria-label': `${label}: fewer`, text: '−', onclick: () => move(-1) });
    const more = h('button', { type: 'button', class: 'opt press', 'aria-label': `${label}: more`, text: '+', onclick: () => move(1) });
    const paint = () => {
      text.textContent = settings[key] ? plural(settings[key], unit) : 'None';
      less.disabled = settings[key] <= min;
      more.disabled = settings[key] >= max;
    };
    function move(by) {
      settings[key] = Math.min(max, Math.max(min, settings[key] + by));
      paint();
      saved();
    }
    paint();
    return row(label, h('div', { class: 'step', role: 'group', 'aria-label': label }, less, text, more));
  }

  // "Away": on a trip or a sick day, a day without a finished routine does not end its days in a row.
  // Each boy has his own switch: one may be at home while his brother is away.
  function awayRow() {
    const ids = Object.keys(state.kids);
    const text = () => {
      const gone = ids.filter((id) => isAway(state, id));
      if (!gone.length) return 'On a trip or a sick day: days in a row are kept.';
      return `${gone.map((id) => `${state.kids[id].name} since ${dayText(awayOf(state, id).from)}`).join(' · ')}. Days in a row are kept.`;
    };
    const fine = h('p', { class: 'fine2', text: text() });
    const buttons = ids.map((id) => {
      const who = state.kids[id];
      const button = h(
        'button',
        {
          type: 'button',
          class: 'opt press',
          'aria-pressed': String(isAway(state, id)),
          'aria-label': `${who.name} is away`,
          art: EMBLEMS[who.theme],
          onclick: () => {
            setAway(state, id, !isAway(state, id), ctx.today);
            button.setAttribute('aria-pressed', String(isAway(state, id)));
            fine.textContent = text();
            saved();
            ctx.paintAway?.(); // the mark at the top of the parent pages
          },
        },
        who.name,
      );
      return button;
    });
    return h('div', { class: 'away' }, row('Who is away', h('div', { class: 'opts', role: 'group', 'aria-label': 'Who is away' }, ...buttons)), fine);
  }

  /* ---------- stars and levels ---------- */

  const levelInputs = [];
  const number = (label, value) => {
    const input = h('input', { type: 'number', inputmode: 'numeric', min: '5', max: '5000', step: '5', 'aria-label': label, onchange: takeLevels });
    input.value = String(value);
    return input;
  };
  const stepInput = number('Stars for each level after that', settings.levelStep);
  // Whatever is typed is put inside its limits, with each level above the one before.
  function takeLevels() {
    // An emptied field goes back to what it was, like an emptied name.
    const typed = (input, was) => (input.value.trim() === '' ? was : Number(input.value));
    const clean = cleanSettings({ ...settings, levels: levelInputs.map((input, i) => typed(input, settings.levels[i])), levelStep: typed(stepInput, settings.levelStep) });
    const changed = clean.levelStep !== settings.levelStep || clean.levels.some((value, i) => value !== settings.levels[i]);
    // A level a boy really reached and has not been shown yet (the team bonus came while he was away) still waits.
    const kids = Object.entries(state.kids);
    const was = kids.map(([, who]) => levelOf(who.stars, settings).level);
    settings.levels = clean.levels;
    settings.levelStep = clean.levelStep;
    // New numbers are not a level-up: the jump they cause is not celebrated, and the next level he really reaches is.
    kids.forEach(([id, who], i) => {
      const level = levelOf(who.stars, settings).level;
      who.topLevel = celebratedAfter(was[i], who.topLevel, level);
      // A level sheet still waiting for him that the new numbers put out of reach is dropped: he will get it
      // when he really reaches that level.
      const sheets = state.cheers?.[id];
      if (sheets) state.cheers[id] = sheets.filter((item) => item.kind !== 'level' || item.level <= level);
    });
    levelInputs.forEach((input, i) => (input.value = String(clean.levels[i])));
    stepInput.value = String(clean.levelStep);
    if (changed) saved();
  }
  const levels = h(
    'div',
    { class: 'levels' },
    ...Array.from({ length: LEVELS }, (_, i) => {
      const input = number(`Stars for level ${i + 2}`, settings.levels[i]);
      levelInputs.push(input);
      return h('label', { class: 'level' }, h('span', { text: `Level ${i + 2}` }), input);
    }),
    h('label', { class: 'level' }, h('span', { text: 'Then every' }), stepInput),
  );
  const starsBox = section(
    'Stars and levels',
    stepper('A task earns', 'starsPerTask', 1, STARS_MAX, 'star'),
    stepper('Beating the timer adds', 'onTimeBonus', 0, 3, 'star'),
    stepper('Team bonus, each', 'teamBonus', 0, 5, 'star'),
    awayRow(),
    h('h3', { text: 'Stars needed for each level' }),
    levels,
  );

  /* ---------- the boys ---------- */

  const boysBox = section(
    'The boys',
    ...Object.entries(state.kids).flatMap(([id, who]) => {
      const name = h('input', {
        type: 'text',
        maxlength: String(NAME_MAX),
        autocomplete: 'off',
        autocapitalize: 'words',
        autocorrect: 'off',
        spellcheck: 'false',
        enterkeyhint: 'done',
        'aria-label': id === 'big' ? 'Big brother’s name' : 'Little brother’s name',
        onkeydown: (e) => e.key === 'Enter' && name.blur(),
        onchange: () => {
          const next = cleanText(name.value, NAME_MAX);
          const brother = Object.entries(state.kids).find(([other]) => other !== id)[1];
          if (next && sameName(next, brother.name)) ctx.note('The two names must be different');
          else if (next && next !== who.name) {
            who.name = next;
            aloud.setAttribute('aria-label', `Read tasks aloud for ${who.name}`);
            themes.setAttribute('aria-label', `${who.name}: theme`);
            saved();
          }
          name.value = who.name; // an empty name is not taken
        },
      });
      name.value = who.name;
      const aloud = h(
            'button',
            {
              type: 'button',
              class: 'opt press',
              'aria-pressed': String(who.readAloud),
              'aria-label': `Read tasks aloud for ${who.name}`,
              art: UI.speaker,
              onclick: (e) => {
                who.readAloud = !who.readAloud;
                e.currentTarget.setAttribute('aria-pressed', String(who.readAloud));
                saved();
              },
            },
            'Read aloud',
          );
      const themes = h(
          'div',
          { class: 'opts themes4', role: 'group', 'aria-label': `${who.name}: theme` },
          ...THEMES.map((theme) =>
            h(
              'button',
              {
                type: 'button',
                class: 'opt press',
                'aria-pressed': String(who.theme === theme),
                art: EMBLEMS[theme],
                onclick: () => {
                  if (who.theme === theme) return;
                  who.theme = theme;
                  saved();
                  leave('parents');
                },
              },
              THEME_LABELS[theme],
            ),
          ),
        );
      return [h('div', { class: 'field' }, h('span', { class: 'emblem', art: EMBLEMS[who.theme] }), name, aloud), themes];
    }),
  );

  /* ---------- voice and sound ---------- */

  const voicePick = h('select', {
    class: 'pickv',
    'aria-label': 'Voice',
    onchange: () => {
      settings.voice.name = voicePick.value || null;
      saved();
      hear();
    },
  });
  function fillVoices() {
    const voices = speech.listVoices();
    // The first line names the voice that is used when the parent has not chosen one.
    voicePick.replaceChildren(
      h('option', { value: '', text: voices.length ? `Best on this iPad: ${voices[0].name}` : 'The iPad’s own voice' }),
      ...voices.map((voice) => h('option', { value: voice.name, text: voice.name })),
    );
    voicePick.value = voices.some((voice) => voice.name === settings.voice.name) ? settings.voice.name : '';
    return voices.length;
  }
  // Some iPads fill the voice list a moment after the page opens.
  if (!fillVoices()) globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => voicePick.isConnected && fillVoices(), { once: true });
  function hear() {
    if (settings.muted) ctx.note('Sound is off');
    else if (!speech.say('Time to brush your teeth!', settings.voice)) ctx.note('This iPad cannot read aloud');
  }
  const soundText = () => (settings.muted ? 'Sound off' : 'Sound on');
  const soundBox = section(
    'Voice and sound',
    h(
      'div',
      { class: 'opts' },
      // One switch for every sound and the voice, for quiet times. It stays off until a parent turns it on.
      h(
        'button',
        {
          type: 'button',
          class: 'opt sound press',
          'aria-pressed': String(!settings.muted),
          'aria-label': 'Sound',
          art: UI.speaker,
          onclick: (e) => {
            settings.muted = !settings.muted;
            sound.setQuiet(settings.muted);
            ctx.save();
            e.currentTarget.setAttribute('aria-pressed', String(!settings.muted));
            e.currentTarget.lastChild.textContent = soundText();
            if (!settings.muted) sound.play('tap');
            ctx.note(soundText());
          },
        },
        h('span', { text: soundText() }),
      ),
    ),
    h('h3', { text: 'Read-aloud voice' }),
    voicePick,
    h('h3', { text: 'How fast it speaks' }),
    h(
      'div',
      { class: 'opts', role: 'group', 'aria-label': 'How fast it speaks' },
      ...VOICE_RATES.map((rate, i) =>
        h(
          'button',
          {
            type: 'button',
            class: 'opt press',
            'aria-pressed': String(settings.voice.rate === rate),
            onclick: () => {
              settings.voice.rate = rate;
              ctx.save();
              redraw();
              hear();
            },
          },
          RATE_LABELS[i],
        ),
      ),
    ),
    h('div', { class: 'opts' }, h('button', { type: 'button', class: 'opt press', art: UI.speaker, onclick: hear }, 'Hear it')),
  );

  /* ---------- this iPad: PIN, backup, version ---------- */

  const tools = h('div', { class: 'tools' });
  function paintTools(found) {
    if (found) {
      // A checked backup waits here until the parent says yes.
      tools.replaceChildren(
        h('p', { class: 'ask2', text: 'Replace everything on this iPad with this backup?' }),
        h('p', { class: 'fine2', text: describeBackup(found) }),
        h(
          'div',
          { class: 'opts' },
          h('button', { type: 'button', class: 'opt danger press', art: UI.open, onclick: () => applyBackup(ctx, found, state.pin) }, 'Replace'),
          h('button', { type: 'button', class: 'opt press', onclick: () => paintTools() }, 'Cancel'),
        ),
      );
      tools.closest('.box').scrollIntoView({ block: 'nearest' }); // the question and both its buttons, whole
      return;
    }
    tools.replaceChildren(
      h(
        'div',
        { class: 'opts' },
        h('button', { type: 'button', class: 'opt press', art: UI.save, onclick: backUp }, 'Back up'),
        h('button', { type: 'button', class: 'opt press', art: UI.open, onclick: () => chooseBackup(ctx, paintTools) }, 'Restore'),
        h('button', { type: 'button', class: 'opt press', art: UI.lock, onclick: () => leave('pin') }, 'Change PIN'),
      ),
      h('p', { class: 'fine2', text: `${lastBackupText()}. A backup file holds the tasks, stars, photos and voices. It never holds the PIN.` }),
    );
  }
  // How long ago a backup file was last made on this iPad. A parent who forgot the PIN needs one.
  function lastBackupText() {
    if (!state.lastBackup) return 'No backup yet';
    const days = Math.max(0, daysBetween(state.lastBackup, ctx.today));
    return `Last backup: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`;
  }
  function madeBackup() {
    state.lastBackup = ctx.today;
    ctx.save();
    if (tools.isConnected) paintTools();
  }
  paintTools();

  async function backUp() {
    try {
      const body = makeBackup(state, await media.exportAll(), new Date().toISOString());
      const file = new File([JSON.stringify(body)], `star-squad-backup-${ctx.today}.json`, { type: 'application/json' });
      // On the iPad the share sheet offers "Save to Files". Elsewhere the file is downloaded.
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          madeBackup();
          return;
        } catch (error) {
          if (error?.name === 'AbortError') return; // the sheet was closed
        }
      }
      const url = URL.createObjectURL(file);
      const link = h('a', { href: url, download: file.name });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      madeBackup();
      ctx.note('Backup file made');
    } catch {
      ctx.note('The backup could not be made');
    }
  }

  const base = import.meta.env.BASE_URL;
  const ipadBox = section(
    'This iPad',
    tools,
    h(
      'div',
      { class: 'setrow' },
      h('span', { class: 'setlabel ver', text: `Version ${ctx.version}` }),
      h('button', {
        type: 'button',
        class: 'opt press',
        text: 'Check for update',
        onclick: async () => {
          ctx.note('Checking');
          const found = await ctx.checkUpdate();
          // A new version starts by itself: nothing more to find or tap. Otherwise the answer names the version.
          if (found === 'found') ctx.applyUpdate();
          ctx.note(found === 'found' ? 'New version found. Updating' : found === 'current' ? `Version ${ctx.version} is the newest` : 'Cannot check now. Is the iPad online?');
        },
      }),
    ),
    h('p', { class: 'fine2' }, 'The PIN keeps children out. It is not strong security. ', h('a', { href: `${base}test.html`, text: 'iPad test page' })),
  );

  // Two columns of about the same height.
  return [h('div', { class: 'stack' }, starsBox, ipadBox), h('div', { class: 'stack' }, boysBox, soundBox)];
}

// A parent chooses a new PIN, typed twice.
export function buildNewPin(ctx) {
  let known = false; // the current PIN comes first, so an open parent area is not enough to change it
  let first = null;
  const pad = buildPinPad({
    title: 'Current PIN',
    onEnter: async (pin) => {
      if (!known) {
        known = await checkPin(pin, ctx.state.pin);
        pad.ask(known ? { title: 'New PIN' } : { text: 'Wrong PIN', shake: true });
        return;
      }
      if (first == null) {
        first = pin;
        pad.ask({ title: 'Type it again' });
        return;
      }
      if (pin !== first) {
        first = null;
        pad.ask({ title: 'New PIN', text: 'Those did not match. Start again.', shake: true });
        return;
      }
      ctx.state.pin = await makePin(pin);
      await ctx.save();
      ctx.note('PIN changed');
      ctx.go('parents');
    },
  });
  return h(
    'main',
    { id: 'main', class: 'setup' },
    h('div', { class: 'panel' }, h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('parents') }), pad.el),
  );
}
