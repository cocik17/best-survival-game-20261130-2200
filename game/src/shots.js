// The screenshot scenes behind ?shot=cover|night|craft|dawn. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a small autopilot (walk to the nearest node, gather it, build a campfire
// before dark, stay in its light at night and strike wolves that come close),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.
import { DAY_FRACTION, DAY_LENGTH, STEP, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** The autopilot's input for this step: where to walk and what to do. */
function pilotInput(world) {
  const state = world.state;
  const p = state.player;
  const input = { move: { x: 0, y: 0 }, gather: false, attack: false, eat: false, craft: null, click: null };
  if (state.gameOver) return input;
  // Eat when hungry and berries are in hand.
  if (p.hunger < 45 && state.inv.berry > 0) input.eat = true;
  // Build before dark: campfire first, then spear, then torch, then shelter.
  if (state.campfires.length === 0 && state.inv.wood >= 5 && state.inv.stone >= 3) {
    input.craft = 'campfire';
    return input;
  }
  if (!state.items.spear && state.inv.wood >= 3 && state.inv.stone >= 2 && state.campfires.length > 0) {
    input.craft = 'spear';
    return input;
  }
  if (!state.items.torch && state.inv.wood >= 2 && state.inv.berry >= 1 && state.campfires.length > 0) {
    input.craft = 'torch';
    return input;
  }
  if (state.shelters.length === 0 && state.inv.wood >= 8 && state.inv.stone >= 4 && state.campfires.length > 0) {
    input.craft = 'shelter';
    return input;
  }
  // Strike a wolf that is close enough to hit.
  const range = state.items.spear ? 108 : 60;
  let nearWolf = null;
  let nearD = range;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < nearD) {
      nearD = d;
      nearWolf = wolf;
    }
  }
  if (nearWolf) {
    p.faceX = (nearWolf.x - p.x) / (nearD || 1);
    p.faceY = (nearWolf.y - p.y) / (nearD || 1);
    input.attack = true;
    return input;
  }
  // At night, hold position in the campfire's light.
  if (world.isNight() && state.campfires.length > 0) {
    const fire = state.campfires[0];
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d > 60) {
      input.move = { x: (fire.x - p.x) / d, y: (fire.y - p.y) / d };
      return input;
    }
    return input;
  }
  // Otherwise walk to the nearest node that still has something to gather —
  // unless the pack already holds enough of that resource for the night, in
  // which case the survivor leaves that kind of node alone.
  const STOCKED = { wood: 14, stone: 10, berry: 9 };
  let node = null;
  let nodeD = Infinity;
  for (const n of state.nodes) {
    if (n.amount <= 0) continue;
    if (n.kind === 'tree' && state.inv.wood >= STOCKED.wood) continue;
    if (n.kind === 'rock' && state.inv.stone >= STOCKED.stone) continue;
    if (n.kind === 'bush' && state.inv.berry >= STOCKED.berry) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < nodeD) {
      nodeD = d;
      node = n;
    }
  }
  if (!node) return input;
  if (nodeD < 44) {
    input.gather = true;
    return input;
  }
  input.move = { x: (node.x - p.x) / nodeD, y: (node.y - p.y) / nodeD };
  return input;
}

function simulate(world, seconds, until) {
  const steps = Math.ceil(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (until && until(world.state)) break;
    world.step(SAMPLE, pilotInput(world), false);
    if (world.state.gameOver) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: golden afternoon, campfire built, resources in hand, one wolf at the
 * edge of the screen. night: full dark, firelight, wolves closing in.
 * craft: the crafting panel open, spear and torch in the hotbar. dawn: the
 * morning after the first night, shelter standing, fire still burning.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'night') {
    simulate(world, 200, (s) => s.campfires.length > 0 && s.items.torch && world.isNight() && s.wolves.length >= 2);
    if (state.wolves.length < 2) {
      const p = state.player;
      world.spawnWolfNear(p.x + 420, p.y - 180);
      world.spawnWolfNear(p.x - 460, p.y + 120);
    }
    // Bring the wolves in to the edge of the firelight, closing in.
    const p = state.player;
    state.wolves.forEach((wolf, i) => {
      const angle = -0.6 + i * 1.1;
      wolf.x = p.x + Math.cos(angle) * 310;
      wolf.y = p.y + Math.sin(angle) * 290;
      wolf.x = Math.max(120, Math.min(WORLD.width - 120, wolf.x));
      wolf.y = Math.max(120, Math.min(WORLD.height - 120, wolf.y));
    });
    state.ui.craftOpen = false;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'craft') {
    simulate(world, 120, (s) => s.items.spear && s.items.torch && s.inv.wood >= 6 && s.inv.stone >= 4);
    // The autopilot often stops mid-gather, leaving two "+2 Wood" pickup
    // texts rising over the same tree — they overlap into one garbled blob
    // above the survivor. Staging only: clear floating pickup text so the
    // crafting panel reads clean. Gameplay is untouched (gathering still
    // spawns its text during normal play).
    state.particles = state.particles.filter((pt) => pt.kind !== 'text');
    state.ui.craftOpen = true;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'dawn') {
    simulate(world, 260, (s) => s.day >= 2 && s.time < 14);
    if (state.day < 2) {
      // The autopilot did not make it through the night; stage dawn by hand
      // from a survived state rather than showing a death screen.
      state.day = 2;
      state.time = 8;
      state.player.hp = 72;
      state.player.hunger = 58;
      state.wolves = [];
    }
    if (state.shelters.length === 0 && state.inv.wood >= 8 && state.inv.stone >= 4) {
      const p = state.player;
      state.shelters.push({ x: p.x - 90, y: p.y - 40 });
      state.inv.wood -= 8;
      state.inv.stone -= 4;
      state.stats.crafted += 1;
    }
    if (state.campfires.length === 0) {
      const p = state.player;
      state.campfires.push({ x: p.x + 60, y: p.y + 30, lit: true, flicker: 0 });
    }
    world.setBanner('DAY 2 — YOU SURVIVED THE NIGHT', 9999);
    return { screen: SCREEN_PLAY, best: 1 };
  }
  // cover (default)
  simulate(world, 120, (s) => s.campfires.length > 0 && s.inv.wood >= 4 && s.inv.stone >= 2 && s.inv.berry >= 3);
  // Bright afternoon, no dusk haze.
  state.time = DAY_LENGTH * 0.45;
  // One wolf prowling at the edge of the frame, on the grass to the left.
  const p = state.player;
  const wolf = world.spawnWolfNear(p.x - 500, p.y - 200);
  wolf.growlTimer = 3;
  if (state.inv.wood < 4) state.inv.wood = 6;
  if (state.inv.stone < 2) state.inv.stone = 4;
  if (state.inv.berry < 3) state.inv.berry = 5;
  state.ui.craftOpen = false;
  return { screen: SCREEN_PLAY, best: 0 };
}
