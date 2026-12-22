// First launch: the two names, then the parent PIN. The names stay on this iPad only.
// A family that has a backup file (a new iPad, or the app was removed) can start from it instead.
import { UI, EMBLEMS } from '../ui/art.js';
import { h, transition } from '../ui/dom.js';
import { NAME_MAX, cleanText, sameName } from './model.js';
import { makePin } from './pin.js';
import { keepData } from './store.js';
import { buildPinPad } from './pinpad.js';
import { chooseBackup, describeBackup, applyBackup } from './restore.js';

export function buildSetup(ctx) {
  const { state } = ctx;
  const main = h('main', { id: 'main', class: 'setup' });
  const names = { big: '', little: '' };

  function showNames() {
    const inputs = {};
    const next = h('button', { type: 'button', class: 'go press', text: 'Next', onclick: submit });
    const fine = h('p', { class: 'fine' });
    const typed = (id) => cleanText(inputs[id].value, NAME_MAX);
    // Two boys with one name could not be told apart on the screens that show both.
    const same = () => Boolean(typed('big')) && sameName(typed('big'), typed('little'));
    const refresh = () => {
      next.disabled = !(typed('big') && typed('little')) || same();
      fine.textContent = same() ? 'The two names must be different.' : `Names stay on this iPad. v${ctx.version}`;
    };
    function submit() {
      if (same()) return;
      names.big = typed('big');
      names.little = typed('little');
      if (!names.big || !names.little) return;
      document.activeElement?.blur();
      transition(showPin);
    }
    const field = (id, label, hint) => {
      const input = h('input', {
        type: 'text',
        maxlength: String(NAME_MAX),
        autocomplete: 'off',
        autocapitalize: 'words',
        autocorrect: 'off',
        spellcheck: 'false',
        enterkeyhint: hint,
        placeholder: label,
        'aria-label': label,
        oninput: refresh,
        onkeydown: (e) => {
          if (e.key !== 'Enter') return;
          if (id === 'big') inputs.little.focus();
          else submit();
        },
      });
      input.value = names[id];
      inputs[id] = input;
      return h('label', { class: 'field' }, h('span', { class: 'emblem', art: EMBLEMS[state.kids[id].theme] }), input);
    };
    main.replaceChildren(
      h(
        'div',
        { class: 'panel' },
        h('h1', { art: UI.star }, 'Star Squad'),
        h('p', { class: 'ask', text: 'Who is playing?' }),
        field('big', 'Big brother', 'next'),
        field('little', 'Little brother', 'done'),
        next,
        h('button', { type: 'button', class: 'opt press', art: UI.open, onclick: () => {
          // The names typed so far are still there after Back.
          names.big = typed('big');
          names.little = typed('little');
          chooseBackup(ctx, (found) => transition(() => showBackup(found)));
        } }, 'Restore a backup'),
        fine,
      ),
    );
    refresh();
  }

  // A checked backup file: what is in it, and the question.
  function showBackup(found) {
    main.replaceChildren(
      h(
        'div',
        { class: 'panel' },
        h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => transition(showNames) }),
        h('h1', { art: UI.star }, 'Star Squad'),
        h('p', { class: 'ask', text: 'Start with this backup?' }),
        h('p', { class: 'fine', text: describeBackup(found) }),
        h('button', { type: 'button', class: 'go press', text: 'Next', onclick: () => transition(() => showPin(found)) }),
        h('p', { class: 'fine', text: 'A backup holds no PIN. You choose one next.' }),
      ),
    );
  }

  // `found`: the backup to start from, when there is one.
  function showPin(found = null) {
    let first = null;
    const pad = buildPinPad({
      title: 'Parents: choose a PIN',
      onEnter: async (pin) => {
        if (first == null) {
          first = pin;
          pad.ask({ title: 'Type it again' });
          return;
        }
        if (pin !== first) {
          first = null;
          pad.ask({ title: 'Parents: choose a PIN', text: 'Those did not match. Start again.', shake: true });
          return;
        }
        if (found) {
          keepData();
          // Starts the app again. If the iPad could not save it, the PIN is asked once more.
          if (!(await applyBackup(ctx, found, await makePin(pin)))) {
            first = null;
            pad.ask({ title: 'Parents: choose a PIN', text: 'Could not save. Try again.', shake: true });
          }
          return;
        }
        state.pin = await makePin(pin);
        state.kids.big.name = names.big;
        state.kids.little.name = names.little;
        state.active = 'big';
        state.setupDone = true;
        await ctx.save();
        keepData();
        ctx.go('home');
      },
    });
    main.replaceChildren(
      h(
        'div',
        { class: 'panel' },
        h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => transition(() => (found ? showBackup(found) : showNames())) }),
        pad.el,
        h('p', { class: 'fine', text: 'The PIN keeps the task list safe from little fingers.' }),
      ),
    );
  }

  showNames();
  return main;
}
