// My stars: a boy's own page. His level, his days in a row, the team goal, his sticker book and his theme.
import { UI, ROUTINE_ICONS, EMBLEMS, STICKERS } from '../ui/art.js';
import { $, h, guardSheet, shield } from '../ui/dom.js';
import * as sound from './sound.js';
import * as speech from './speech.js';
import { THEMES, THEME_LABELS, STICKER_IDS, levelOf, starsToNext, streaksFor, dayDone, tasksFor, wasAway } from './model.js';

let peek = null; // the sticker shown big: { el, back }

// Called when the screen changes: a sticker left open goes with it.
export function leave() {
  if (!peek) return;
  peek.el.remove();
  peek.back.remove();
  peek = null;
}

const NAMES = { racer: 'racing car', rex: 'T. rex', bronto: 'long-neck dinosaur' };
const stickerName = (sticker) => NAMES[sticker] ?? sticker;
const capital = (text) => text[0].toUpperCase() + text.slice(1);

// A sticker he owns, big, with its name. For a boy who cannot read yet, the name is said too.
function showSticker(ctx, who, sticker) {
  if (peek) return;
  const name = capital(stickerName(sticker));
  const say = () => who.readAloud && !sound.isQuiet() && speech.say(`${name}!`, ctx.state.settings.voice);
  const close = () => {
    if (!peek) return;
    const { el, back } = peek;
    peek = null;
    speech.hush();
    el.classList.remove('open');
    back.classList.remove('open');
    setTimeout(() => el.remove(), 450);
    shield(back);
  };
  const back = h('div', { class: 'sheet-back' });
  const el = h(
    'div',
    { class: 'sheet cheer', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${name} sticker` },
    h('h2', { text: name }),
    h('div', { class: 'prize sticker', art: STICKERS[sticker], onclick: say }),
    h('button', { type: 'button', class: 'done-btn press', art: UI.check, onclick: close }, 'OK'),
  );
  $('app').append(back, el);
  // A second quick tap on the sticker lands on the dim layer: it must not close what the first one opened.
  const settled = guardSheet(el, back);
  back.addEventListener('click', () => settled() && close());
  el.getBoundingClientRect(); // so it slides up from below instead of just appearing
  back.classList.add('open');
  el.classList.add('open');
  peek = { el, back };
  say();
}

export function buildStars(ctx) {
  const { state, today } = ctx;
  const id = state.active;
  const who = state.kids[id];
  const { level, part } = levelOf(who.stars, state.settings);
  const toNext = starsToNext(who.stars, state.settings);
  const fill = h('i');
  fill.style.transform = `scaleX(${Math.max(0.04, part)})`;

  // Only the routines he has tasks in.
  const mine = new Set(state.tasks.filter((task) => task.kid === id).map((task) => task.routine));
  const streaks = streaksFor(state, id, today).filter(({ routine }) => mine.has(routine.id));

  const owned = new Set(who.stickers.map((sticker) => sticker.id));
  const all = [...STICKER_IDS[who.theme], ...THEMES.filter((theme) => theme !== who.theme).flatMap((theme) => STICKER_IDS[theme])];

  // Once won, the row shows what was given, whatever the parents set afterwards.
  const bonus = state.team[today]?.stars ?? state.settings.teamBonus;
  const teamDone = Boolean(state.team[today]); // won today; it stays won if a task is added afterwards
  // The goal needs both boys to have something to do today.
  const teamOpen = Object.keys(state.kids).every((kidId) => !wasAway(state, today, kidId) && tasksFor(state, kidId, today).length > 0);

  return h(
    'main',
    { id: 'main', class: 'add mine' },
    h(
      'header',
      { class: 'bar' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }),
      h('h1', { text: 'My stars' }),
      h('span', { class: 'for' }, h('span', { class: 'emblem', art: EMBLEMS[who.theme] }), h('span', { class: 'label', text: who.name })),
    ),
    h(
      'div',
      { class: 'cols' },
      h(
        'section',
        { class: 'box' },
        h(
          'div',
          { class: 'lvl' },
          h('div', { class: 'prize medal', art: UI.star, role: 'img', 'aria-label': `Level ${level}` }, h('span', { text: String(level) })),
          h(
            'div',
            { class: 'lvl-words' },
            h('p', { class: 'total', art: UI.star }, h('span', { text: String(who.stars) })),
            h('span', { class: 'bar' }, fill),
            h('p', { class: 'to-go', text: `${toNext} more to Level ${level + 1}` }),
          ),
        ),
        streaks.length ? h('h3', { text: 'Days in a row' }) : null,
        streaks.length
          ? h(
              'div',
              { class: 'streaks' },
              ...streaks.map(({ routine, days }) =>
                h(
                  'span',
                  { class: `streak${days ? '' : ' cold'}`, role: 'img', 'aria-label': `${routine.label}: ${days} ${days === 1 ? 'day' : 'days'} in a row`, art: ROUTINE_ICONS[routine.id] },
                  h('span', { class: 'label', text: routine.label }),
                  h('span', { class: 'n', art: UI.flame }, String(days)),
                ),
              ),
            )
          : null,
        bonus > 0 ? h('h3', { text: 'Team goal' }) : null,
        bonus > 0
          ? h(
              'div',
              {
                class: 'teamrow',
                role: 'img',
                'aria-label': teamDone
                  ? `Team goal reached: ${bonus} stars each`
                  : teamOpen
                    ? `Team goal: both finish today for ${bonus} stars each`
                    : 'Team goal: not today, one of you has no tasks or a day off',
              },
              ...Object.entries(state.kids).map(([kidId, each]) => {
                const dayOff = wasAway(state, today, kidId);
                const done = teamDone || (!dayOff && dayDone(state, kidId, today)); // on a day off: "Day off", also when he had finished
                const any = !dayOff && tasksFor(state, kidId, today).length > 0;
                return h(
                  'span',
                  { class: `mate${done ? ' done' : ''}` },
                  h('span', { class: 'emblem', art: EMBLEMS[each.theme] }),
                  h('span', { class: 'label', text: each.name }),
                  done ? h('span', { class: 'tick', art: UI.check }) : any ? null : h('span', { class: 'sub', text: dayOff ? 'Day off' : 'No tasks' }),
                );
              }),
              // Won: a filled badge with a tick. Still to win: the stars on offer. Cannot be won today: nothing.
              teamDone
                ? h('span', { class: 'plus got', art: UI.check }, `+${bonus}`)
                : teamOpen
                  ? h('span', { class: 'plus', art: UI.star }, `+${bonus}`)
                  : null,
            )
          : null,
        h('h3', { text: 'My theme' }),
        h(
          'div',
          { class: 'themes' },
          ...THEMES.map((theme) =>
            h(
              'button',
              {
                type: 'button',
                class: 'theme press',
                dataset: { sound: 'none' },
                'aria-pressed': String(who.theme === theme),
                'aria-label': `${THEME_LABELS[theme]} theme`,
                onclick: () => {
                  if (who.theme === theme) return;
                  sound.play('switch');
                  who.theme = theme;
                  ctx.save();
                  ctx.go('stars');
                },
              },
              h('span', { class: 'emblem', art: EMBLEMS[theme] }),
              h('span', { text: THEME_LABELS[theme] }),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'box' },
        h('h2', {}, h('span', { text: 'Stickers' }), h('span', { class: 'stars', text: `${owned.size} of ${all.length}` })),
        h(
          'div',
          { class: 'book' },
          ...all.map((sticker) =>
            owned.has(sticker)
              ? h('button', { type: 'button', class: 'slot press', 'aria-label': `${stickerName(sticker)} sticker`, art: STICKERS[sticker], onclick: () => showSticker(ctx, who, sticker) })
              : h('span', { class: 'slot empty', role: 'img', 'aria-label': 'A sticker to find', text: '?' }),
          ),
        ),
        owned.size ? null : h('p', { class: 'none', text: 'Finish a routine to find one' }),
      ),
    ),
  );
}
