// Sunset Runway — the game loop. A fixed-step simulation at 60 Hz, a
// requestAnimationFrame renderer, and the screens: title, play, pause, crash
// and landed. With ?shot=start|play|end in the URL the game stages that
// screenshot scene instead of starting interactively, then sets
// window.__shotReady so a screenshot tool knows the frame is ready.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { World } from './world.js';
import { Renderer, SCREEN_LANDED, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = new Renderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const world = new World();

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
} catch (err) {
  best = 0;
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function saveBest() {
  const score = world.state.score;
  if (score > best) {
    best = score;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (err) {
      // Private mode or no storage: the score still shows this visit.
    }
  }
}

function startGame() {
  world.reset();
  screen = SCREEN_PLAY;
  audio.unlock();
  setStatus('Flying. Steer with the arrow keys, climb with up and down, fly the rings and land on runway 27.');
}

function backToTitle() {
  world.reset();
  screen = SCREEN_TITLE;
  setStatus('Sunset Runway. Press Enter or click Take Off to fly.');
}

/** Where the on-screen buttons are, in logical field coordinates. */
const BUTTONS = {
  start: { x: 540, y: 420, w: 200, h: 62 },
  again: { x: 540, y: 452, w: 200, h: 62 },
  landed: { x: 540, y: 432, w: 200, h: 62 },
};

function insideButton(x, y, b) {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

function handlePresses() {
  if (input.pausePressed) {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSE;
      setStatus('Paused. Press P to keep flying.');
    } else if (screen === SCREEN_PAUSE) {
      screen = SCREEN_PLAY;
      setStatus('Flying.');
    }
  }
  if (input.startPressed) {
    audio.unlock();
    if (screen === SCREEN_TITLE && insideButton(input.pointerX, input.pointerY, BUTTONS.start)) {
      startGame();
    } else if (screen === SCREEN_OVER && insideButton(input.pointerX, input.pointerY, BUTTONS.again)) {
      startGame();
    } else if (screen === SCREEN_LANDED && insideButton(input.pointerX, input.pointerY, BUTTONS.landed)) {
      startGame();
    } else if (screen === SCREEN_PAUSE) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_TITLE) {
      // Enter, or a click anywhere on the title screen, also takes off.
      startGame();
    }
  }
  // Always clear the one-shot flags, so one press never acts twice.
  input.consumePresses();
}

let lastNow = 0;
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_LANDED) {
    handlePresses();
    // Keep the backdrop alive behind the menus: a gentle drift.
    world.state.time = now / 1000;
    renderer.render(world.state, screen, best, now / 1000);
    return;
  }
  if (screen === SCREEN_PAUSE) {
    handlePresses();
    renderer.render(world.state, screen, best, now / 1000);
    return;
  }
  // Playing: fixed-step simulation (60 Hz, whatever the display rate), then render.
  input.poll();
  handlePresses();
  if (lastNow === 0) lastNow = now;
  accumulator += Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  let events = 0;
  while (accumulator >= STEP) {
    events |= world.step(STEP, {
      steer: input.steer,
      climb: input.climb,
      throttle: input.throttle,
      boost: input.boost,
      brake: input.brake,
    });
    accumulator -= STEP;
    if (world.state.over || world.state.landed) break;
  }
  const s = world.state;
  audio.engine(s.speed / 160, input.boost, true);
  if (events & 1 || events & 2) audio.chime(Boolean(events & 2));
  if (s.over) {
    audio.thud();
    saveBest();
    screen = SCREEN_OVER;
    setStatus(`Crashed. ${s.reason} Score ${s.score} points. Press Enter to fly again.`);
  } else if (s.landed) {
    audio.fanfare();
    saveBest();
    screen = SCREEN_LANDED;
    setStatus(`Landed on runway 27 with ${s.score} points. Press Enter to fly again.`);
  }
  renderer.render(s, SCREEN_PLAY, best, now / 1000);
}

function resize() {
  renderer.resize();
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  renderer.render(world.state, screen, best, 0);
  window.__shotReady = true;
  setStatus('Sunset Runway screenshot scene ready.');
} else {
  backToTitle();
  renderer.render(world.state, screen, best, 0);
  requestAnimationFrame(frame);
}
