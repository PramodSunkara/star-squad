// A four-digit number pad, used to choose the parent PIN and to open the parent area.
import { gsap } from 'gsap';
import { UI } from '../ui/art.js';
import { h, reduce } from '../ui/dom.js';

const LENGTH = 4;

// `onEnter(pin, pad)` is called once four digits are in. It answers by calling pad.ask() to go again.
export function buildPinPad({ title, onEnter }) {
  let value = '';
  let waiting = false;
  const heading = h('h2', { text: title });
  const dots = h('div', { class: 'dots' }, ...Array.from({ length: LENGTH }, () => h('i')));
  const message = h('p', { class: 'pin-msg', role: 'status' });

  const paint = () => {
    dots.setAttribute('aria-label', `${value.length} of ${LENGTH} digits entered`);
    [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i < value.length));
  };

  const pad = {
    // Clears the dots for another go, with an optional new title and message.
    ask({ title: nextTitle, text = '', shake = false } = {}) {
      value = '';
      waiting = false;
      if (nextTitle) heading.textContent = nextTitle;
      message.textContent = text;
      paint();
      if (shake && !reduce.matches) gsap.fromTo(dots, { x: -14 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' });
    },
  };

  const press = (digit) => {
    if (waiting || value.length >= LENGTH) return;
    value += digit;
    message.textContent = '';
    paint();
    if (value.length === LENGTH) {
      waiting = true;
      onEnter(value, pad);
    }
  };

  const erase = () => {
    if (waiting) return;
    value = value.slice(0, -1);
    paint();
  };

  const key = (digit) => h('button', { type: 'button', class: 'key press', text: digit, onclick: () => press(digit) });
  paint();
  pad.el = h(
    'div',
    { class: 'pinpad' },
    heading,
    dots,
    message,
    h(
      'div',
      { class: 'keys' },
      ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key),
      h('span'),
      key('0'),
      h('button', { type: 'button', class: 'key press', 'aria-label': 'Delete', art: UI.erase, onclick: erase }),
    ),
  );
  return pad;
}
