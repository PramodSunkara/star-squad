// The parent area behind the PIN: each boy's tasks, with Add and Edit (photo, voice and Delete are in Edit).
// Today's check, the weekly view, settings and backup come in the next stage.
import { UI, EMBLEMS } from '../ui/art.js';
import { h } from '../ui/dom.js';
import { ROUTINES, STARS_MAX, repeatText, starsFor, setStars, isDone } from './model.js';
import { picOf } from './home.js';
import * as sound from './sound.js';
import { checkPin } from './pin.js';
import { buildPinPad } from './pinpad.js';

export function buildGate(ctx) {
  const pad = buildPinPad({
    title: 'Parents only',
    onEnter: async (pin) => {
      if (await checkPin(pin, ctx.state.pin)) ctx.go('parents');
      else pad.ask({ text: 'Wrong PIN', shake: true });
    },
  });
  return h(
    'main',
    { id: 'main', class: 'setup' },
    h(
      'div',
      { class: 'panel' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }),
      pad.el,
    ),
  );
}

// One switch for every sound and the voice, for quiet times. It is saved, so it stays off until a parent turns it on.
function soundSwitch(ctx) {
  const { settings } = ctx.state;
  const label = () => (settings.muted ? 'Sound off' : 'Sound on');
  const text = h('span', { text: label() });
  const button = h(
    'button',
    {
      type: 'button',
      class: `check sound press${settings.muted ? ' off' : ''}`,
      'aria-pressed': String(!settings.muted),
      'aria-label': 'Sound',
      art: UI.speaker,
      onclick: () => {
        settings.muted = !settings.muted;
        sound.setQuiet(settings.muted);
        ctx.save();
        text.textContent = label();
        button.classList.toggle('off', settings.muted);
        button.setAttribute('aria-pressed', String(!settings.muted));
        if (!settings.muted) sound.play('tap');
        ctx.note(label());
      },
    },
    text,
  );
  return button;
}

export function buildParents(ctx) {
  const { state, today } = ctx;
  const cols = h('div', { class: 'cols' });
  // Coming back from Add or Edit, the lists are where they were left.
  const places = () => [cols.scrollTop, ...[...cols.querySelectorAll('.rows')].map((list) => list.scrollTop)];
  const leaveFor = (prepare) => {
    ctx.parentPlace = places();
    ctx.go('add', prepare);
  };

  function paint() {
    cols.replaceChildren(
      ...Object.entries(state.kids).map(([id, who]) => {
        const tasks = state.tasks.filter((task) => task.kid === id);
        return h(
          'section',
          { class: 'box' },
          h(
            'h2',
            {},
            h('span', { class: 'emblem', art: EMBLEMS[who.theme] }),
            h('span', { class: 'label', text: who.name }),
            h('span', { class: 'stars', art: UI.star }, String(who.stars)),
            h(
              'button',
              { type: 'button', class: 'check press', art: UI.plus, 'aria-label': `Add a task for ${who.name}`, onclick: () => leaveFor(() => (ctx.addFor = id)) },
              'Add',
            ),
          ),
          tasks.length
            ? h(
                'ul',
                { class: 'rows' },
                ...tasks.map((task) => {
                  const worth = starsFor(state, task);
                  return h(
                    'li',
                    {},
                    picOf(task),
                    h(
                      'span',
                      { class: 'words' },
                      h('span', { class: 'name', text: task.name }),
                      h('span', {
                        class: 'sub',
                        text: `${ROUTINES.find((r) => r.id === task.routine).label} · ${repeatText(task)}${task.minutes ? ` · ${task.minutes} min` : ''}${task.must ? '' : ' · Optional'}${task.repeat === 'once' && isDone(state, task, today) ? ' · Done' : ''}`,
                      }),
                    ),
                    // How many stars this task earns. Each tap adds one; after the most it starts again at 1.
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'worth press',
                        'aria-label': `${task.name} earns ${worth} ${worth === 1 ? 'star' : 'stars'}. Tap to change.`,
                        art: UI.star,
                        onclick: () => {
                          setStars(state, task, worth >= STARS_MAX ? 1 : worth + 1);
                          ctx.save();
                          paint();
                        },
                      },
                      String(worth),
                    ),
                    h('button', {
                      type: 'button',
                      class: 'bin press',
                      'aria-label': `Edit ${task.name}`,
                      art: UI.pencil,
                      onclick: () => leaveFor(() => (ctx.edit = task.id)),
                    }),
                  );
                }),
              )
            : h('p', { class: 'none', text: 'No tasks yet' }),
        );
      }),
    );
  }
  paint();
  const place = ctx.parentPlace;
  ctx.parentPlace = null;
  if (place) {
    // Once the screen is in the page.
    queueMicrotask(() => {
      cols.scrollTop = place[0];
      cols.querySelectorAll('.rows').forEach((list, i) => (list.scrollTop = place[i + 1] ?? 0));
    });
  }

  const base = import.meta.env.BASE_URL;
  return h(
    'main',
    { id: 'main', class: 'add parents' },
    h(
      'header',
      { class: 'bar' },
      h('button', { type: 'button', class: 'back press', 'aria-label': 'Back', art: UI.back, onclick: () => ctx.go('home') }),
      h('h1', { text: 'Parents' }),
      h('span', { class: 'ver', text: `Version ${ctx.version}` }),
      soundSwitch(ctx),
      h('button', {
        type: 'button',
        class: 'check press',
        text: 'Check for update',
        onclick: async () => {
          ctx.note('Checking');
          const found = await ctx.checkUpdate();
          ctx.note(found === 'found' ? 'Update found' : found === 'current' ? 'Up to date' : 'Cannot check now');
        },
      }),
    ),
    cols,
    h(
      'footer',
      { class: 'foot' },
      h('p', { text: 'Tap a star to change how many stars a task earns. Tap the pencil to edit, add a photo or delete. The PIN keeps children out. It is not strong security.' }),
      h('a', { href: `${base}preview.html`, text: 'Design preview' }),
      h('a', { href: `${base}test.html`, text: 'iPad test page' }),
    ),
  );
}
