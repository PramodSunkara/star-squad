// Small DOM helpers.

export const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
export const $ = (id) => document.getElementById(id);

// Builds an element. Text always goes in as plain text, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    // `art` takes only the fixed SVG strings from art.js, never anything a person typed.
    else if (key === 'art') el.insertAdjacentHTML('beforeend', value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter(Boolean));
  return el;
}

// Changes the screen with a View Transition where the iPad supports it.
export function transition(update) {
  if (!document.startViewTransition || reduce.matches) {
    update();
    return Promise.resolve();
  }
  // A transition that cannot run (the screen is hidden, or another one starts) still shows the new screen.
  const change = document.startViewTransition(update);
  change.ready.catch(() => {});
  return change.finished.catch(() => {});
}

// A sheet that opens under a tapping finger: its buttons do nothing until the tapping has paused,
// so a run of taps meant for what was there before does not answer it unseen. Answers a function that
// says whether the tapping has paused, for a sheet that also closes by a tap on its dim layer.
export function guardSheet(el, back, first = 800, pause = 650) {
  let until = performance.now() + first;
  const down = () => {
    const now = performance.now();
    if (now < until) until = now + pause;
  };
  el.addEventListener('pointerdown', down, true);
  back.addEventListener('pointerdown', down, true);
  el.addEventListener(
    'click',
    (e) => {
      if (performance.now() >= until) return;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
  return () => performance.now() >= until;
}

// A closed sheet's dim layer stays a moment longer, unseen, and swallows taps until the tapping pauses:
// a second tap meant for the sheet's button must not land on whatever was behind it.
export function shield(back, pause = 650) {
  let timer;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => back.remove(), pause);
  };
  back.addEventListener('pointerdown', arm);
  arm();
}

export const centre = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
