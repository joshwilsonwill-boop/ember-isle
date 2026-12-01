// Ember Isle entry point: the game loop, screen flow and screenshot mode.
// In normal play the loop runs fixed 60 Hz steps and renders every frame.
// With ?shot=<name> in the URL it stages one scripted scene, paints it once
// and sets window.__shotReady, which the screenshot rig waits for.
import { FIELD, STEP } from './config.js';
import { createInput, ACTION_CONFIRM, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE } from './input.js';
import { createSound } from './audio.js';
import { createWorld, EVENT_BUILD, EVENT_DAWN, EVENT_DENIED, EVENT_EAT, EVENT_GATHER, EVENT_HOWL, EVENT_HURT, EVENT_OVER, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = createWorld(seed);
const input = createInput(canvas);
const sound = createSound();
// Debug handle for playtesting through the console or CDP.
window.__emberWorld = world;

function announce(text) {
  if (status) status.textContent = text;
}

function playSoundFor(events) {
  if (events & EVENT_GATHER) sound.gather();
  if (events & EVENT_BUILD) sound.build();
  if (events & EVENT_EAT) sound.eat();
  if (events & EVENT_HURT) sound.hurt();
  if (events & EVENT_HOWL) sound.howl();
  if (events & EVENT_DENIED) sound.denied();
  if (events & EVENT_DAWN) sound.dawn();
}

// One fixed step of live play: read the input, run the world, play sounds.
function stepOnce() {
  const steering = input.steering();
  const actions = input.takeActions();
  const build = input.takeBuild();
  const click = input.takeClick();
  const screen = world.state.screen;

  if (screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      world.start();
      announce('Day 1: gather wood, stone and berries before nightfall.');
    }
    return;
  }
  if (screen === SCREEN_PAUSE) {
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) world.toPlay();
    return;
  }
  if (screen === SCREEN_OVER) {
    if (actions & ACTION_CONFIRM) {
      world.reset();
      world.start();
      announce('A new day on Ember Isle.');
    }
    return;
  }
  if (actions & ACTION_PAUSE) {
    world.toPause();
    return;
  }
  const events = world.step(STEP, {
    dx: steering.x,
    dy: steering.y,
    gather: Boolean(actions & ACTION_GATHER),
    eat: Boolean(actions & ACTION_EAT),
    build,
    click,
  });
  playSoundFor(events);
  if (events & EVENT_OVER) announce(`The isle claims you on day ${world.state.day}. Press Enter to try again.`);
}

// Restart key, handled here so it works on the game over screen.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && world.state.screen === SCREEN_OVER && !event.repeat) {
    world.reset();
    world.start();
    announce('A new day on Ember Isle.');
  }
});

// Pausing when the tab hides keeps the hunger clock honest.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.state.screen === SCREEN_PLAY) world.toPause();
});

if (shotName) {
  // Screenshot mode: stage the scene, paint one frame, flag readiness.
  stageShot(shotName, world);
  requestAnimationFrame(() => {
    render(ctx, world);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepOnce();
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
