// First launch: the two names, then the parent PIN. The names stay on this iPad only.
import { UI, EMBLEMS } from '../ui/art.js';
import { h, transition } from '../ui/dom.js';
import { NAME_MAX, cleanText } from './model.js';
import { makePin } from './pin.js';
import { keepData } from './store.js';
import { buildPinPad } from './pinpad.js';

export function buildSetup(ctx) {
  const { state } = ctx;
  const main = h('main', { id: 'main', class: 'setup' });
  const names = { big: '', little: '' };

  function showNames() {
    const inputs = {};
    const next = h('button', { type: 'button', class: 'go press', text: 'Next', onclick: submit });
    const refresh = () => {
      next.disabled = !(cleanText(inputs.big.value, NAME_MAX) && cleanText(inputs.little.value, NAME_MAX));
    };
    function submit() {
      names.big = cleanText(inputs.big.value, NAME_MAX);
      names.little = cleanText(inputs.little.value, NAME_MAX);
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
        h('p', { class: 'fine', text: `Names stay on this iPad. v${ctx.version}` }),
      ),
    );
    refresh();
  }

  function showPin() {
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
        h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => transition(showNames) }),
        pad.el,
        h('p', { class: 'fine', text: 'The PIN keeps the task list safe from little fingers.' }),
      ),
    );
  }

  showNames();
  return main;
}
