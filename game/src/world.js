// The island itself: terrain, resource nodes, the day-night cycle, weather,
// campfire light and the wolves that come out after dark.
//
// step(dt, input, demo) advances the world one fixed step and returns a bitmask
// of events (see EVENT_*). `input` is the frame input from input.js, or a
// synthetic one from the screenshot autopilot in shots.js. In demo mode the
// title screen ambles on: time drifts, leaves fall, nothing hunts.
import {
  BERRY_FOOD, CAMPFIRE, COLORS, DAY_FRACTION, DAY_LENGTH, DUSK_FRACTION,
  FIST, HUNGER_DRAIN, NODE_HITS, NODE_REGROW, PLAYER, SHELTER, SPEAR,
  STARVE_DAMAGE, TORCH, WORLD, WOLF, YIELD,
} from './config.js';
import { applyCraft } from './craft.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1 << 0;
export const EVENT_HIT = 1 << 1;
export const EVENT_CRAFT = 1 << 2;
export const EVENT_OVER = 1 << 3;
export const EVENT_DAWN = 1 << 4;
export const EVENT_EAT = 1 << 5;
export const EVENT_WOLF = 1 << 6;
export const EVENT_NIGHT = 1 << 7;
export const EVENT_SLAIN = 1 << 8;

const TREE_COUNT = 26;
const ROCK_COUNT = 18;
const BUSH_COUNT = 16;

function onIsland(x, y) {
  const dx = (x - WORLD.islandX) / WORLD.islandRX;
  const dy = (y - WORLD.islandY) / WORLD.islandRY;
  return dx * dx + dy * dy < 0.92;
}

function onGrass(x, y) {
  const dx = (x - WORLD.islandX) / WORLD.islandRX;
  const dy = (y - WORLD.islandY) / WORLD.islandRY;
  return dx * dx + dy * dy < 0.72;
}

function clampToIsland(state, x, y, radius) {
  const dx = x - WORLD.islandX;
  const dy = y - WORLD.islandY;
  const nx = dx / WORLD.islandRX;
  const ny = dy / WORLD.islandRY;
  const d = Math.hypot(nx, ny);
  const max = 0.97 - radius / 900;
  if (d > max) {
    const s = max / d;
    return { x: WORLD.islandX + dx * s, y: WORLD.islandY + dy * s };
  }
  return { x, y };
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 6, // seconds into the day cycle; 0 is dawn
      day: 1,
      player: {
        x: WORLD.islandX, y: WORLD.islandY + 60,
        hp: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
        faceX: 0, faceY: 1, moving: false, walkPhase: 0,
      },
      inv: { wood: 0, stone: 0, berry: 0 },
      items: { spear: false, torch: false },
      campfires: [],
      shelters: [],
      nodes: [],
      wolves: [],
      particles: [],
      decor: [],
      weather: { rain: 0, rainTimer: 26, raining: false },
      moveTarget: null,
      gatherCooldown: 0,
      attackCooldown: 0,
      wolfSpawnTimer: 6,
      banner: null,
      toast: null,
      gameOver: false,
      overReason: '',
      stats: { gathered: 0, crafted: 0, wolvesSlain: 0, nightsSurvived: 0 },
      ui: { craftOpen: false },
      elapsed: 0,
    };
  }

  function scatterNodes() {
    const kinds = [];
    for (let i = 0; i < TREE_COUNT; i += 1) kinds.push('tree');
    for (let i = 0; i < ROCK_COUNT; i += 1) kinds.push('rock');
    for (let i = 0; i < BUSH_COUNT; i += 1) kinds.push('bush');
    state.nodes = kinds.map((kind) => {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 40; tries += 1) {
        x = random.range(WORLD.islandX - 900, WORLD.islandX + 900);
        y = random.range(WORLD.islandY - 620, WORLD.islandY + 620);
        if (onGrass(x, y)) break;
      }
      return { kind, x, y, amount: NODE_HITS, max: NODE_HITS, regrow: 0, wobble: random.range(0, Math.PI * 2) };
    });
    state.decor = [];
    for (let i = 0; i < 220; i += 1) {
      const x = random.range(WORLD.islandX - 980, WORLD.islandX + 980);
      const y = random.range(WORLD.islandY - 690, WORLD.islandY + 690);
      if (!onIsland(x, y)) continue;
      state.decor.push({
        x, y,
        kind: random.pick(['tuft', 'tuft', 'tuft', 'flower', 'pebble', 'shell']),
        s: random.range(0.7, 1.4),
      });
    }
  }

  function reset() {
    const keep = state;
    Object.assign(state, freshState());
    state.decor = keep.decor;
    scatterNodes();
  }

  /** 0 in full daylight, 1 in full dark; ramps across dusk and dawn. */
  function darkness() {
    const t = state.time / DAY_LENGTH;
    const nightStart = DAY_FRACTION;
    const nightEnd = 1 - DUSK_FRACTION / 2;
    if (t < nightStart - DUSK_FRACTION) return 0;
    if (t < nightStart) return (t - (nightStart - DUSK_FRACTION)) / DUSK_FRACTION;
    if (t < nightEnd) return 1;
    return 1 - (t - nightEnd) / (1 - nightEnd);
  }

  function isNight() {
    return state.time / DAY_LENGTH >= DAY_FRACTION;
  }

  function phaseName() {
    const t = state.time / DAY_LENGTH;
    if (t < 0.08) return 'DAWN';
    if (t < 0.3) return 'MORNING';
    if (t < 0.52) return 'AFTERNOON';
    if (t < DAY_FRACTION) return 'DUSK';
    if (t < 0.82) return 'NIGHT';
    return 'LATE NIGHT';
  }

  function setBanner(text, seconds) {
    state.banner = { text, until: state.elapsed + seconds };
  }

  function setToast(text, seconds) {
    state.toast = { text, until: state.elapsed + seconds };
  }

  function addFloatText(x, y, text, color) {
    state.particles.push({ kind: 'text', x, y, text, color: color ?? '#fff3d6', life: 1.1, max: 1.1 });
  }

  function nearestNode(x, y, range) {
    let best = null;
    let bestD = range;
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(x, y, range) {
    let best = null;
    let bestD = range;
    for (const wolf of state.wolves) {
      const d = Math.hypot(wolf.x - x, wolf.y - y);
      if (d < bestD) {
        bestD = d;
        best = wolf;
      }
    }
    return best;
  }

  function nearestCampfire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const fire of state.campfires) {
      const d = Math.hypot(fire.x - x, fire.y - y);
      if (d < bestD) {
        bestD = d;
        best = fire;
      }
    }
    return best;
  }

  function spawnWolf() {
    // Appear at the island's edge, on the far side from the survivor when possible.
    const angle = random.range(0, Math.PI * 2);
    const x = WORLD.islandX + Math.cos(angle) * WORLD.islandRX * 0.9;
    const y = WORLD.islandY + Math.sin(angle) * WORLD.islandRY * 0.9;
    state.wolves.push({
      x, y, hp: WOLF.hp, maxHp: WOLF.hp,
      attackCooldown: 0, growlTimer: random.range(2, 6),
      phase: random.range(0, Math.PI * 2), flash: 0,
    });
    return state.wolves[state.wolves.length - 1];
  }

  function spawnWolfNear(x, y) {
    const w = spawnWolf();
    const p = clampToIsland(state, x, y, 30);
    w.x = p.x;
    w.y = p.y;
    return w;
  }

  function gather(input) {
    const p = state.player;
    if (!input.gather || state.gatherCooldown > 0) return EVENT_NONE;
    const node = nearestNode(p.x, p.y, PLAYER.gatherRange);
    if (!node) return EVENT_NONE;
    state.gatherCooldown = PLAYER.gatherCooldown;
    node.amount -= 1;
    const gain = YIELD[node.kind];
    let label = '';
    for (const [res, n] of Object.entries(gain)) {
      state.inv[res] += n;
      state.stats.gathered += n;
      label = `+${n} ${res === 'wood' ? 'Wood' : res === 'stone' ? 'Stone' : 'Berry'}`;
    }
    addFloatText(node.x, node.y - 26, label, '#ffe9a8');
    for (let i = 0; i < 6; i += 1) {
      state.particles.push({
        kind: 'chip', x: node.x, y: node.y - 10,
        vx: random.range(-50, 50), vy: random.range(-90, -20),
        life: 0.5, max: 0.5, color: node.kind === 'tree' ? '#8a6a3f' : node.kind === 'rock' ? '#9a9aa5' : '#d63a4e',
      });
    }
    if (node.amount <= 0) node.regrow = NODE_REGROW;
    return EVENT_PICKUP;
  }

  function attack(input) {
    const p = state.player;
    if (!input.attack || state.attackCooldown > 0) return EVENT_NONE;
    const weapon = state.items.spear ? SPEAR : FIST;
    state.attackCooldown = weapon.cooldown;
    p.attackAnim = 0.18;
    const wolf = nearestWolf(p.x + p.faceX * 20, p.y + p.faceY * 20, weapon.range);
    if (!wolf) return EVENT_NONE;
    wolf.hp -= weapon.damage;
    wolf.flash = 0.15;
    state.particles.push({
      kind: 'spark', x: wolf.x, y: wolf.y, vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#ffd23e',
    });
    if (wolf.hp <= 0) {
      state.wolves = state.wolves.filter((w) => w !== wolf);
      state.stats.wolvesSlain += 1;
      addFloatText(wolf.x, wolf.y - 24, 'Wolf driven off!', '#ffb3b3');
      return EVENT_SLAIN;
    }
    return EVENT_HIT;
  }

  function updateWolves(dt) {
    const p = state.player;
    let events = EVENT_NONE;
    for (const wolf of state.wolves) {
      wolf.flash = Math.max(0, wolf.flash - dt);
      wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
      wolf.growlTimer -= dt;
      if (wolf.growlTimer <= 0) {
        wolf.growlTimer = random.range(5, 11);
        events |= EVENT_WOLF;
      }
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      // A torch keeps wolves at bay; a campfire's glow does the same.
      let flee = false;
      if (state.items.torch && dist < TORCH.scareRadius) flee = true;
      for (const fire of state.campfires) {
        if (Math.hypot(wolf.x - fire.x, wolf.y - fire.y) < CAMPFIRE.safeRadius) flee = true;
      }
      for (const s of state.shelters) {
        if (Math.hypot(wolf.x - s.x, wolf.y - s.y) < SHELTER.safeRadius) flee = true;
      }
      let mx = 0;
      let my = 0;
      if (flee) {
        mx = -dx / dist;
        my = -dy / dist;
      } else if (dist > WOLF.attackRange - 6) {
        mx = dx / dist;
        my = dy / dist;
      }
      const speed = flee ? WOLF.speed * 0.9 : WOLF.speed;
      wolf.x += mx * speed * dt;
      wolf.y += my * speed * dt;
      const held = clampToIsland(state, wolf.x, wolf.y, 24);
      wolf.x = held.x;
      wolf.y = held.y;
      wolf.phase += dt * 6;
      if (dist < WOLF.attackRange && wolf.attackCooldown <= 0) {
        wolf.attackCooldown = WOLF.attackCooldown;
        p.hp -= WOLF.damage;
        p.x += (dx / dist) * -14;
        p.y += (dy / dist) * -14;
        addFloatText(p.x, p.y - 30, `-${WOLF.damage}`, '#ff6b6b');
        events |= EVENT_HIT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.gameOver = true;
          state.overReason = 'Taken by the wolves in the dark.';
          events |= EVENT_OVER;
        }
      }
    }
    return events;
  }

  function updateWeather(dt) {
    const w = state.weather;
    w.rainTimer -= dt;
    if (w.rainTimer <= 0) {
      w.raining = !w.raining;
      w.rainTimer = w.raining ? random.range(8, 15) : random.range(35, 70);
    }
    const target = w.raining ? 0.7 : 0;
    w.rain += (target - w.rain) * Math.min(1, dt * 0.8);
    // Drifting leaves, always, a few at a time.
    if (random.next() < dt * 2.2) {
      const p = state.player;
      state.particles.push({
        kind: 'leaf',
        x: p.x + random.range(-600, 600), y: p.y + random.range(-400, 400),
        vx: random.range(-24, -8), vy: random.range(12, 30),
        life: random.range(4, 7), max: 7, color: random.pick(['#7fb069', '#a3b86b', '#d9a441']),
        spin: random.range(0, Math.PI * 2),
      });
    }
    if (w.rain > 0.05) {
      for (let i = 0; i < 3; i += 1) {
        const p = state.player;
        state.particles.push({
          kind: 'rain',
          x: p.x + random.range(-640, 640), y: p.y + random.range(-400, 100),
          vx: -30, vy: 620, life: 0.7, max: 0.7, color: '#bcd8e8',
        });
      }
    }
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      if (pt.vx !== undefined) pt.x += pt.vx * dt;
      if (pt.vy !== undefined) pt.y += pt.vy * dt;
      if (pt.kind === 'leaf') pt.spin += dt * 2;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function step(dt, input, demo) {
    let events = EVENT_NONE;
    state.elapsed += dt;
    if (state.banner && state.elapsed > state.banner.until) state.banner = null;
    if (state.toast && state.elapsed > state.toast.until) state.toast = null;
    const p = state.player;
    p.attackAnim = Math.max(0, (p.attackAnim ?? 0) - dt);
    state.gatherCooldown = Math.max(0, state.gatherCooldown - dt);
    state.attackCooldown = Math.max(0, state.attackCooldown - dt);
    for (const fire of state.campfires) fire.flicker = (fire.flicker + dt * 9) % (Math.PI * 2);

    // The clock always runs; in demo mode it runs gently and nothing hunts.
    const wasNight = isNight();
    state.time += dt * (demo ? 0.25 : 1);
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.wolves = []; // the wolves melt away with the sunrise
      if (!demo) {
        state.stats.nightsSurvived += 1;
        setBanner(`DAY ${state.day} — YOU SURVIVED THE NIGHT`, 4);
        events |= EVENT_DAWN;
      }
    }
    const nowNight = isNight();
    if (!demo && !wasNight && nowNight) {
      setBanner('NIGHT FALLS — STAY NEAR THE FIRE', 4);
      events |= EVENT_NIGHT;
    }

    updateWeather(dt);
    updateParticles(dt);

    if (demo) {
      p.walkPhase += dt * 2;
      return events;
    }
    if (state.gameOver) return events;

    // --- Movement: keys first, otherwise a mouse click's target. ---
    let mx = input.move?.x ?? 0;
    let my = input.move?.y ?? 0;
    if (input.click) {
      // A click on a node gathers it; a click on empty ground walks there.
      const worldClick = input.clickWorld;
      if (worldClick) {
        const node = nearestNode(worldClick.x, worldClick.y, 46);
        if (node) {
          state.moveTarget = { x: node.x, y: node.y, gather: true };
        } else {
          const wolf = nearestWolf(worldClick.x, worldClick.y, 40);
          if (wolf) {
            state.moveTarget = { x: wolf.x, y: wolf.y, attack: true };
          } else if (onIsland(worldClick.x, worldClick.y)) {
            state.moveTarget = { x: worldClick.x, y: worldClick.y };
          }
        }
      }
    }
    if (mx === 0 && my === 0 && state.moveTarget) {
      const dx = state.moveTarget.x - p.x;
      const dy = state.moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 14) {
        if (state.moveTarget.gather) input = { ...input, gather: true };
        if (state.moveTarget.attack) input = { ...input, attack: true };
        state.moveTarget = null;
      } else {
        mx = dx / d;
        my = dy / d;
      }
    } else if (mx !== 0 || my !== 0) {
      state.moveTarget = null;
    }
    if (mx !== 0 || my !== 0) {
      p.faceX = mx;
      p.faceY = my;
      p.moving = true;
      p.walkPhase += dt * 9;
    } else {
      p.moving = false;
    }
    const held = clampToIsland(state, p.x + mx * PLAYER.speed * dt, p.y + my * PLAYER.speed * dt, PLAYER.radius);
    p.x = held.x;
    p.y = held.y;

    // --- Gather, craft, eat, attack. ---
    events |= gather(input);
    if (input.craft) {
      const msg = applyCraft(state, input.craft);
      if (msg) {
        setToast(msg, 3);
        events |= EVENT_CRAFT;
      }
    }
    if (input.eat && state.inv.berry > 0 && p.hunger < PLAYER.maxHunger) {
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + BERRY_FOOD);
      addFloatText(p.x, p.y - 30, `+${BERRY_FOOD} Hunger`, '#ffb84d');
      events |= EVENT_EAT;
    }
    events |= attack(input);

    // --- Hunger, starvation, warmth and rest. ---
    p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
    if (p.hunger <= 0) {
      p.hp -= STARVE_DAMAGE * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        state.gameOver = true;
        state.overReason = 'Hunger took you before the wolves could.';
        events |= EVENT_OVER;
      }
    }
    if (nowNight) {
      const fire = nearestCampfire(p.x, p.y);
      if (fire && Math.hypot(p.x - fire.x, p.y - fire.y) < CAMPFIRE.warmRadius) {
        p.hp = Math.min(PLAYER.maxHealth, p.hp + CAMPFIRE.warmRate * dt);
      }
      for (const s of state.shelters) {
        if (Math.hypot(p.x - s.x, p.y - s.y) < SHELTER.safeRadius) {
          p.hp = Math.min(PLAYER.maxHealth, p.hp + SHELTER.healRate * dt);
        }
      }
    }

    // --- Nodes regrow; wolves arrive after dark. ---
    for (const node of state.nodes) {
      if (node.amount <= 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) node.amount = NODE_HITS;
      }
    }
    if (nowNight && state.wolves.length < WOLF.maxAlive) {
      state.wolfSpawnTimer -= dt;
      if (state.wolfSpawnTimer <= 0) {
        state.wolfSpawnTimer = WOLF.spawnInterval;
        spawnWolf();
      }
    }
    events |= updateWolves(dt);
    return events;
  }

  reset();
  return {
    state, reset, step, darkness, isNight, phaseName,
    spawnWolf, spawnWolfNear, setBanner, setToast, nearestCampfire,
  };
}
