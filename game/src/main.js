// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the island's layout. ?shot=cover|night|craft|dawn (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAWN, EVENT_EAT, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_SLAIN, EVENT_WOLF } from './world.js';
import { ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_PANEL, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// A read-only handle for play-testing: the page's own state, nothing more.
window.__game = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.darkness(), world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day - 1 > best) best = world.state.day - 1;
    announce(`The island keeps you. You survived ${world.state.day - 1} nights. Press R to try again.`);
  }

  /** Turn a frame of raw input into the world step's input, handling clicks. */
  function toWorldInput(frame) {
    const state = world.state;
    const wi = {
      move: frame.move,
      gather: Boolean(frame.actions & ACTION_GATHER),
      attack: Boolean(frame.actions & ACTION_ATTACK),
      eat: Boolean(frame.actions & ACTION_EAT),
      craft: frame.craft,
      click: null,
      clickWorld: null,
    };
    if (frame.click) {
      const scaleX = canvas.width / canvas.clientWidth;
      const scaleY = canvas.height / canvas.clientHeight;
      const sx = frame.click.x * scaleX;
      const sy = frame.click.y * scaleY;
      // Crafting panel clicks first.
      const rects = state.ui.craftRects ?? [];
      const toggle = state.ui.craftToggleRect;
      let handled = false;
      if (toggle && sx >= toggle.x && sx <= toggle.x + toggle.w && sy >= toggle.y && sy <= toggle.y + toggle.h) {
        state.ui.craftOpen = !state.ui.craftOpen;
        handled = true;
      }
      if (!handled) {
        for (const r of rects) {
          if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) {
            wi.craft = r.id;
            handled = true;
            break;
          }
        }
      }
      // Hotbar berry slot: click to eat.
      if (!handled && sy >= canvas.height - 92 && sy <= canvas.height - 16 && sx >= 26 && sx <= 108) {
        wi.eat = true;
        handled = true;
      }
      if (!handled) {
        const top = renderer.cameraTop();
        wi.click = { x: sx, y: sy };
        wi.clickWorld = { x: sx + top.x, y: sy + top.y };
      }
    }
    return wi;
  }

  function handleActions(frame) {
    const actions = frame.actions;
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CRAFT_PANEL && screen === SCREEN_PLAY) {
      world.state.ui.craftOpen = !world.state.ui.craftOpen;
    }
    if (frame.click && screen === SCREEN_TITLE) startGame();
  }

  function playSounds(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_SLAIN) audio.dawn();
    if (events & EVENT_WOLF) audio.growl();
    if (events & EVENT_NIGHT) audio.nightfall();
    if (events & EVENT_DAWN) audio.dawn();
    if ((events & EVENT_HIT) && world.state.player.hp > 0) audio.hurt();
  }

  function step(frameInput) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { move: { x: 0, y: 0 } }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, toWorldInput(frameInput), false);
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`A wolf bit you. Health ${Math.ceil(world.state.player.hp)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Read input once per animation frame; the first world step of the frame
    // consumes the edge-triggered actions, later catch-up steps only move.
    const frameInput = input.takeFrame();
    handleActions(frameInput);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? frameInput : { move: frameInput.move, actions: 0, craft: null, click: null, mouse: frameInput.mouse });
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.darkness(), world.state.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Pulau Senja. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
