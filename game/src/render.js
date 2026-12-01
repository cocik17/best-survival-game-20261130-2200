// Everything the eye sees: the island, the survivor, the wolves, the firelight
// at night, and a HUD that reads at a glance — big bars, big counts, and a
// crafting panel in the same warm dusk palette as the world.
import { CAMPFIRE, COLORS, DAY_LENGTH, RECIPES, SHELTER, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = (size, weight) => `${weight ?? 700} ${size}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const fw = Math.max(h, w * Math.max(0, Math.min(1, frac)));
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, fw, h, h / 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = FONT(15);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + h / 2 + 0.5);
  if (valueText) {
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 10, y + h / 2 + 0.5);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = VIEW.width;
  dark.height = VIEW.height;
  const dctx = dark.getContext('2d');
  let cam = { x: WORLD.islandX, y: WORLD.islandY };

  function resize() {
    const w = canvas.clientWidth || VIEW.width;
    const h = canvas.clientHeight || VIEW.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function cameraFor(state) {
    const w = canvas.width;
    const h = canvas.height;
    const p = state.player;
    cam.x = Math.max(w / 2 - 60, Math.min(WORLD.width - w / 2 + 60, p.x));
    cam.y = Math.max(h / 2 - 60, Math.min(WORLD.height - h / 2 + 60, p.y));
    return { x: cam.x - w / 2, y: cam.y - h / 2 };
  }

  function toScreen(camTop, x, y) {
    return { x: x - camTop.x, y: y - camTop.y };
  }

  function drawSeaAndIsland(camTop, t) {
    const w = canvas.width;
    const h = canvas.height;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, COLORS.seaDeep);
    g.addColorStop(1, COLORS.seaShallow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Gentle swell lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const y = ((i * 137 + t * 12) % (h + 120)) - 60;
      ctx.beginPath();
      for (let x = -20; x <= w + 20; x += 40) {
        ctx.lineTo(x, y + Math.sin((x + i * 90) / 90) * 7);
      }
      ctx.stroke();
    }
    const cx = WORLD.islandX - camTop.x;
    const cy = WORLD.islandY - camTop.y;
    // Wet sand ring, then dry sand, then grass.
    ctx.fillStyle = COLORS.sandWet;
    ctx.beginPath();
    ctx.ellipse(cx, cy, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    ctx.ellipse(cx, cy, WORLD.islandRX - 34, WORLD.islandRY - 30, 0, 0, Math.PI * 2);
    ctx.fill();
    const grass = ctx.createRadialGradient(cx, cy, 60, cx, cy, WORLD.islandRX - 80);
    grass.addColorStop(0, COLORS.grassLight);
    grass.addColorStop(0.6, COLORS.grass);
    grass.addColorStop(1, COLORS.grassDark);
    ctx.fillStyle = grass;
    ctx.beginPath();
    ctx.ellipse(cx, cy, WORLD.islandRX - WORLD.beach, WORLD.islandRY - WORLD.beach, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDecor(camTop, state) {
    for (const d of state.decor) {
      const s = toScreen(camTop, d.x, d.y);
      if (s.x < -20 || s.x > canvas.width + 20 || s.y < -20 || s.y > canvas.height + 20) continue;
      if (d.kind === 'tuft') {
        ctx.strokeStyle = 'rgba(38, 90, 32, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x - 4 * d.s, s.y);
        ctx.lineTo(s.x - 5 * d.s, s.y - 7 * d.s);
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - 8 * d.s);
        ctx.moveTo(s.x + 4 * d.s, s.y);
        ctx.lineTo(s.x + 5 * d.s, s.y - 7 * d.s);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 3, 2.6 * d.s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff8fb0';
        ctx.beginPath();
        ctx.arc(s.x + 4 * d.s, s.y, 2 * d.s, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = '#a9a9b2';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3 * d.s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f4e3c2';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 4 * d.s, 2.6 * d.s, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNode(camTop, node, t) {
    const s = toScreen(camTop, node.x, node.y);
    if (s.x < -60 || s.x > canvas.width + 60 || s.y < -80 || s.y > canvas.height + 60) return;
    const spent = node.amount <= 0;
    const sway = Math.sin(t * 1.4 + node.wobble) * (spent ? 0 : 2);
    if (node.kind === 'tree') {
      ctx.fillStyle = COLORS.treeTrunk;
      ctx.fillRect(s.x - 4, s.y - 26, 8, 28);
      const leaf = spent ? '#6d7a52' : COLORS.treeLeaf;
      const light = spent ? '#7d8a62' : COLORS.treeLeafLight;
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.arc(s.x + sway, s.y - 40, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(s.x + sway - 8, s.y - 48, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s.x + sway + 9, s.y - 46, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'rock') {
      ctx.fillStyle = COLORS.rockDark;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 2, 24, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spent ? '#7a7a84' : COLORS.rock;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 22, 15, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(s.x - 6, s.y - 6, 7, 4, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = COLORS.berryLeaf;
      ctx.beginPath();
      ctx.arc(s.x - 10, s.y - 6, 12, 0, Math.PI * 2);
      ctx.arc(s.x + 10, s.y - 6, 12, 0, Math.PI * 2);
      ctx.arc(s.x, s.y - 14, 13, 0, Math.PI * 2);
      ctx.fill();
      if (!spent) {
        ctx.fillStyle = COLORS.berry;
        for (const [bx, by] of [[-8, -12], [6, -16], [0, -6], [11, -8], [-2, -18]]) {
          ctx.beginPath();
          ctx.arc(s.x + bx, s.y + by, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (!spent) {
      // Pips show how many gathers are left.
      ctx.fillStyle = 'rgba(255,243,214,0.9)';
      for (let i = 0; i < node.amount; i += 1) {
        ctx.beginPath();
        ctx.arc(s.x - 8 + i * 8, s.y + 14, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(camTop, fire, t) {
    const s = toScreen(camTop, fire.x, fire.y);
    const fl = 1 + Math.sin(fire.flicker) * 0.16 + Math.sin(fire.flicker * 2.7) * 0.08;
    ctx.fillStyle = '#7a7a84';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 6, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.treeTrunk;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - 16, s.y + 2);
    ctx.lineTo(s.x + 16, s.y - 4);
    ctx.moveTo(s.x - 16, s.y - 4);
    ctx.lineTo(s.x + 16, s.y + 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.fireEdge;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 8 * fl, 11 * fl, 15 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.fireMid;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 6 * fl, 7.5 * fl, 10 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 4 * fl, 4 * fl, 6 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    // Embers rising.
    ctx.fillStyle = 'rgba(255, 180, 60, 0.8)';
    for (let i = 0; i < 3; i += 1) {
      const ph = (t * 0.7 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(i * 7 + t) * 6, s.y - 14 - ph * 34, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShelter(camTop, sh) {
    const s = toScreen(camTop, sh.x, sh.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 16, 40, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.moveTo(s.x - 36, s.y + 14);
    ctx.lineTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 36, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9713f';
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 14);
    ctx.lineTo(s.x, s.y - 20);
    ctx.lineTo(s.x + 26, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1e12';
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 14);
    ctx.lineTo(s.x, s.y - 6);
    ctx.lineTo(s.x + 10, s.y + 14);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(camTop, wolf, t) {
    const s = toScreen(camTop, wolf.x, wolf.y);
    if (s.x < -50 || s.x > canvas.width + 50 || s.y < -50 || s.y > canvas.height + 50) return;
    const bob = Math.sin(wolf.phase) * 2;
    const body = wolf.flash > 0 ? '#8a8f9a' : '#5a5f6e';
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, head, ears, tail.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + bob * 0.4, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s.x + 14, s.y - 4 + bob * 0.4);
    ctx.lineTo(s.x + 30, s.y - 12 + bob * 0.4);
    ctx.lineTo(s.x + 26, s.y + 2 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s.x - 18, s.y - 4 + bob * 0.4);
    ctx.lineTo(s.x - 30, s.y - 12 + bob * 0.4);
    ctx.lineTo(s.x - 24, s.y + 4 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s.x + 16, s.y - 10 + bob * 0.4);
    ctx.lineTo(s.x + 20, s.y - 22 + bob * 0.4);
    ctx.lineTo(s.x + 24, s.y - 10 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s.x + 22, s.y - 10 + bob * 0.4);
    ctx.lineTo(s.x + 26, s.y - 22 + bob * 0.4);
    ctx.lineTo(s.x + 30, s.y - 10 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes — the thing you spot first in the dark.
    ctx.fillStyle = '#ffdf3e';
    ctx.beginPath();
    ctx.arc(s.x + 22, s.y - 6 + bob * 0.4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Health pips above a hurt wolf.
    if (wolf.hp < wolf.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(s.x - 18, s.y - 32, 36, 5);
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(s.x - 18, s.y - 32, 36 * (wolf.hp / wolf.maxHp), 5);
    }
  }

  function drawPlayer(camTop, p, state, t) {
    const s = toScreen(camTop, p.x, p.y);
    const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(t * 2) * 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 16, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const step = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y + 6);
    ctx.lineTo(s.x - 4 + step, s.y + 16);
    ctx.moveTo(s.x + 4, s.y + 6);
    ctx.lineTo(s.x + 4 - step, s.y + 16);
    ctx.stroke();
    // Body: teal tunic.
    ctx.fillStyle = '#2e7d6b';
    roundRect(ctx, s.x - 11, s.y - 8 + bob * 0.3, 22, 16, 7);
    ctx.fill();
    ctx.fillStyle = '#f5c98a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 16 + bob * 0.3, 9, 0, Math.PI * 2);
    ctx.fill();
    // Hair.
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 18 + bob * 0.3, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(s.x - 9, s.y - 18 + bob * 0.3, 4, 8);
    ctx.fillRect(s.x + 5, s.y - 18 + bob * 0.3, 4, 8);
    // Spear in hand, torch glow.
    if (state.items.spear) {
      ctx.strokeStyle = '#8a6a3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x + 12, s.y + 12);
      ctx.lineTo(s.x + 20, s.y - 22);
      ctx.stroke();
      ctx.fillStyle = '#c9c9d2';
      ctx.beginPath();
      ctx.moveTo(s.x + 20, s.y - 22);
      ctx.lineTo(s.x + 24, s.y - 12);
      ctx.lineTo(s.x + 17, s.y - 14);
      ctx.closePath();
      ctx.fill();
    }
    if (state.items.torch) {
      ctx.fillStyle = 'rgba(255, 200, 80, 0.9)';
      ctx.beginPath();
      ctx.arc(s.x - 14, s.y - 2, 4 + Math.sin(t * 7) * 1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Attack swing arc.
    if (p.attackAnim > 0) {
      ctx.strokeStyle = 'rgba(255, 240, 180, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 44, -0.6 + p.faceX, 0.9 + p.faceX);
      ctx.stroke();
    }
    // Gather prompt ring on the nearest node is drawn by the HUD instead.
  }

  function drawParticles(camTop, state) {
    for (const pt of state.particles) {
      const s = toScreen(camTop, pt.x, pt.y);
      const a = Math.max(0, pt.life / pt.max);
      if (pt.kind === 'text') {
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.font = FONT(17);
        ctx.textAlign = 'center';
        ctx.fillText(pt.text, s.x, s.y - (1 - a) * 24);
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'leaf') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(pt.spin);
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = pt.color;
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'rain') {
        ctx.globalAlpha = a * 0.55;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - 3, s.y + 16);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawNight(camTop, state, darkness) {
    if (darkness <= 0.02) return;
    const w = canvas.width;
    const h = canvas.height;
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, w, h);
    dctx.fillStyle = `rgba(5, 10, 36, ${0.86 * darkness})`;
    dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.65, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    const p = state.player;
    const ps = toScreen(camTop, p.x, p.y);
    hole(ps.x, ps.y, state.items.torch ? 165 : 70);
    for (const fire of state.campfires) {
      const fs = toScreen(camTop, fire.x, fire.y);
      hole(fs.x, fs.y, CAMPFIRE.lightRadius * (1 + Math.sin(fire.flicker) * 0.05));
    }
    for (const sh of state.shelters) {
      const ss = toScreen(camTop, sh.x, sh.y);
      hole(ss.x, ss.y, SHELTER.lightRadius);
    }
    ctx.drawImage(dark, 0, 0);
    // Glowing eyes in the dark: a wolf outside the firelight still reads.
    for (const wolf of state.wolves) {
      const s = toScreen(camTop, wolf.x, wolf.y);
      if (s.x < 0 || s.x > canvas.width || s.y < 0 || s.y > canvas.height) continue;
      ctx.fillStyle = '#ffdf3e';
      ctx.beginPath();
      ctx.arc(s.x - 4, s.y - 6, 2.6, 0, Math.PI * 2);
      ctx.arc(s.x + 4, s.y - 6, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Moon glow, high up between the HUD panels, only once it is truly dark.
    if (darkness > 0.85) {
      ctx.fillStyle = 'rgba(230, 236, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(w - 380, 62, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(180, 190, 220, 0.6)';
      ctx.beginPath();
      ctx.arc(w - 387, 57, 5, 0, Math.PI * 2);
      ctx.arc(w - 372, 68, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWolfIndicators(camTop, state) {
    const w = canvas.width;
    const h = canvas.height;
    const p = state.player;
    for (const wolf of state.wolves) {
      const s = toScreen(camTop, wolf.x, wolf.y);
      if (s.x > 0 && s.x < w && s.y > 0 && s.y < h) continue;
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const angle = Math.atan2(dy, dx);
      const ex = Math.max(40, Math.min(w - 40, p.x + Math.cos(angle) * 300 - camTop.x));
      const ey = Math.max(90, Math.min(h - 90, p.y + Math.sin(angle) * 200 - camTop.y));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.fillStyle = COLORS.danger;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = COLORS.danger;
      ctx.font = FONT(15);
      ctx.textAlign = 'center';
      ctx.fillText('WOLF', ex, ey + 28);
    }
  }

  function drawHud(state, screen, best) {
    const w = canvas.width;
    const p = state.player;
    // Top-left: health and hunger.
    panel(ctx, 16, 14, 300, 86);
    bar(ctx, 28, 26, 276, 22, p.hp / 100, COLORS.health, 'HEALTH', `${Math.ceil(p.hp)}`);
    bar(ctx, 28, 58, 276, 22, p.hunger / 100, COLORS.hunger, 'HUNGER', `${Math.ceil(p.hunger)}`);
    // Top-centre: day and time of day.
    const phase = phaseNameOf(state);
    panel(ctx, w / 2 - 150, 14, 300, 56);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(21);
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${state.day} — ${phase}`, w / 2, 36);
    const frac = state.time / DAY_LENGTH;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, w / 2 - 130, 48, 260, 8, 4);
    ctx.fill();
    ctx.fillStyle = frac < 0.62 ? '#ffd23e' : '#8fa3ff';
    roundRect(ctx, w / 2 - 130, 48, 260 * frac, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(w / 2 - 130 + 260 * frac, 52, 6, 0, Math.PI * 2);
    ctx.fill();
    // Top-right: gathered resources.
    panel(ctx, w - 316, 14, 300, 56);
    ctx.font = FONT(20);
    ctx.textAlign = 'left';
    drawResource(ctx, w - 300, 46, 'wood', state.inv.wood);
    drawResource(ctx, w - 200, 46, 'stone', state.inv.stone);
    drawResource(ctx, w - 100, 46, 'berry', state.inv.berry);
    // Bottom-left: hotbar.
    const slots = [
      { label: 'BERRY', key: 'Q', count: state.inv.berry, icon: 'berry', owned: state.inv.berry > 0 },
      { label: 'TORCH', key: '3', count: null, icon: 'torch', owned: state.items.torch },
      { label: 'SPEAR', key: '2', count: null, icon: 'spear', owned: state.items.spear },
      { label: 'FIRE', key: '1', count: state.campfires.length, icon: 'fire', owned: state.campfires.length > 0 },
    ];
    const slotW = 92;
    panel(ctx, 16, canvas.height - 92, slots.length * slotW + 20, 76);
    slots.forEach((slot, i) => {
      const x = 26 + i * slotW;
      const y = canvas.height - 82;
      ctx.fillStyle = slot.owned ? 'rgba(255, 236, 180, 0.16)' : 'rgba(0,0,0,0.35)';
      roundRect(ctx, x, y, 82, 56, 8);
      ctx.fill();
      ctx.strokeStyle = slot.owned ? COLORS.hudBorder : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawIcon(ctx, slot.icon, x + 41, y + 22);
      ctx.fillStyle = slot.owned ? COLORS.hudText : COLORS.hudMuted;
      ctx.font = FONT(13);
      ctx.textAlign = 'center';
      ctx.fillText(`${slot.label}${slot.count !== null ? ` x${slot.count}` : ''}`, x + 41, y + 48);
      ctx.fillStyle = COLORS.hudMuted;
      ctx.font = FONT(11);
      ctx.fillText(`[${slot.key}]`, x + 41, y + 12);
    });
    // Crafting panel, bottom-right.
    drawCraftPanel(state);
    // Banner and toast.
    if (state.banner) {
      ctx.fillStyle = 'rgba(12, 20, 28, 0.8)';
      ctx.font = FONT(26);
      const tw = ctx.measureText(state.banner.text).width;
      roundRect(ctx, w / 2 - tw / 2 - 22, 96, tw + 44, 46, 10);
      ctx.fill();
      ctx.strokeStyle = COLORS.hudBorder;
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.text, w / 2, 126);
    }
    if (state.toast) {
      ctx.fillStyle = 'rgba(12, 20, 28, 0.72)';
      ctx.font = FONT(17);
      const tw = ctx.measureText(state.toast.text).width;
      roundRect(ctx, w / 2 - tw / 2 - 16, canvas.height - 152, tw + 32, 34, 8);
      ctx.fill();
      ctx.fillStyle = COLORS.hudText;
      ctx.textAlign = 'center';
      ctx.fillText(state.toast.text, w / 2, canvas.height - 129);
    }
    if (best > 1) {
      ctx.fillStyle = COLORS.hudMuted;
      ctx.font = FONT(14);
      ctx.textAlign = 'right';
      ctx.fillText(`Best: survived ${best} ${best === 1 ? 'day' : 'days'}`, w - 20, canvas.height - 108);
    }
  }

  function drawResource(ctx2, x, y, kind, count) {
    drawIcon(ctx2, kind, x, y - 8);
    ctx2.fillStyle = COLORS.hudText;
    ctx2.font = FONT(21);
    ctx2.textAlign = 'left';
    ctx2.fillText(String(count), x + 16, y + 6);
  }

  function drawIcon(ctx2, kind, x, y) {
    if (kind === 'wood') {
      ctx2.fillStyle = '#8a6a3f';
      ctx2.beginPath();
      ctx2.arc(x, y, 8, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = '#c9a06a';
      ctx2.beginPath();
      ctx2.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx2.fill();
    } else if (kind === 'stone') {
      ctx2.fillStyle = COLORS.rock;
      ctx2.beginPath();
      ctx2.ellipse(x, y, 9, 7, 0, 0, Math.PI * 2);
      ctx2.fill();
    } else if (kind === 'berry') {
      ctx2.fillStyle = COLORS.berry;
      ctx2.beginPath();
      ctx2.arc(x - 4, y, 4.5, 0, Math.PI * 2);
      ctx2.arc(x + 4, y - 2, 4.5, 0, Math.PI * 2);
      ctx2.arc(x, y + 4, 4.5, 0, Math.PI * 2);
      ctx2.fill();
    } else if (kind === 'torch') {
      ctx2.strokeStyle = '#8a6a3f';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(x, y + 8);
      ctx2.lineTo(x, y - 4);
      ctx2.stroke();
      ctx2.fillStyle = COLORS.fireMid;
      ctx2.beginPath();
      ctx2.arc(x, y - 7, 5, 0, Math.PI * 2);
      ctx2.fill();
    } else if (kind === 'spear') {
      ctx2.strokeStyle = '#8a6a3f';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(x - 6, y + 8);
      ctx2.lineTo(x + 6, y - 8);
      ctx2.stroke();
      ctx2.fillStyle = '#c9c9d2';
      ctx2.beginPath();
      ctx2.moveTo(x + 6, y - 8);
      ctx2.lineTo(x + 10, y - 1);
      ctx2.lineTo(x + 2, y - 3);
      ctx2.closePath();
      ctx2.fill();
    } else if (kind === 'fire') {
      ctx2.fillStyle = COLORS.fireMid;
      ctx2.beginPath();
      ctx2.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = COLORS.fireCore;
      ctx2.beginPath();
      ctx2.ellipse(x, y + 2, 3.5, 5, 0, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawCraftPanel(state) {
    const w = canvas.width;
    const open = state.ui.craftOpen;
    const rows = RECIPES.length;
    const rowH = open ? 44 : 34;
    const panelW = 320;
    const panelH = 34 + rows * rowH + 12;
    const x = w - panelW - 16;
    const y = canvas.height - panelH - 16;
    panel(ctx, x, y, panelW, panelH);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(17);
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT  [C]', x + 14, y + 22);
    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = FONT(12);
    ctx.textAlign = 'right';
    ctx.fillText(open ? 'click a recipe' : 'click to expand', x + panelW - 12, y + 22);
    RECIPES.forEach((recipe, i) => {
      const ry = y + 34 + i * rowH;
      const affordable = canAfford(state, recipe);
      const owned = (recipe.id === 'spear' && state.items.spear) || (recipe.id === 'torch' && state.items.torch);
      ctx.fillStyle = affordable ? 'rgba(255, 236, 180, 0.14)' : 'rgba(0,0,0,0.3)';
      roundRect(ctx, x + 10, ry, panelW - 20, rowH - 6, 6);
      ctx.fill();
      ctx.fillStyle = owned ? '#9fd68a' : affordable ? COLORS.hudText : COLORS.hudMuted;
      ctx.font = FONT(16);
      ctx.textAlign = 'left';
      ctx.fillText(`[${recipe.key}] ${recipe.name}${owned ? ' ✓' : ''}`, x + 20, ry + (open ? 18 : 17));
      if (open) {
        ctx.fillStyle = COLORS.hudMuted;
        ctx.font = FONT(12);
        ctx.fillText(recipe.desc, x + 20, ry + 34);
      }
      const cost = Object.entries(recipe.cost).map(([r, n]) => `${n} ${r}`).join(' + ');
      ctx.fillStyle = affordable ? '#ffe9a8' : '#9aa5a0';
      ctx.font = FONT(14);
      ctx.textAlign = 'right';
      ctx.fillText(cost, x + panelW - 20, ry + (open ? 18 : 17));
    });
    // Remember the clickable rects for main.js.
    state.ui.craftRects = RECIPES.map((recipe, i) => ({
      id: recipe.id, x: x + 10, y: y + 34 + i * rowH, w: panelW - 20, h: rowH - 6,
    }));
    state.ui.craftToggleRect = { x, y, w: panelW, h: 34 };
  }

  function canAfford(state, recipe) {
    if ((recipe.id === 'spear' && state.items.spear) || (recipe.id === 'torch' && state.items.torch)) return true;
    return Object.entries(recipe.cost).every(([r, n]) => (state.inv[r] ?? 0) >= n);
  }

  function phaseNameOf(state) {
    const t = state.time / DAY_LENGTH;
    if (t < 0.08) return 'DAWN';
    if (t < 0.3) return 'MORNING';
    if (t < 0.52) return 'AFTERNOON';
    if (t < 0.62) return 'DUSK';
    if (t < 0.82) return 'NIGHT';
    return 'LATE NIGHT';
  }

  function drawTitle(state, t) {
    ctx.fillStyle = 'rgba(5, 10, 26, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = FONT(68);
    ctx.fillText('PULAU SENJA', canvas.width / 2, 210);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(24);
    ctx.fillText('A tiny island survival — gather by day, survive the night', canvas.width / 2, 256);
    panel(ctx, canvas.width / 2 - 330, 300, 660, 210);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(19);
    const lines = [
      'WASD / Arrows — walk      E / Space — gather      Click — walk & gather',
      'Q — eat a berry      F — strike with spear      1-4 — craft',
      'Build a campfire before dark. Its light keeps the wolves away.',
      'Eat berries, keep your hunger up, and see the dawn of Day 2.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, 340 + i * 38));
    ctx.fillStyle = '#ffe9a8';
    ctx.font = FONT(26);
    ctx.fillText('Press SPACE or click to begin', canvas.width / 2, 570);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 10, 26, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(44);
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2 - 10);
    ctx.font = FONT(20);
    ctx.fillText('Press P to keep surviving', canvas.width / 2, canvas.height / 2 + 34);
  }

  function drawGameOver(state) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a8a';
    ctx.font = FONT(52);
    ctx.fillText('THE ISLAND KEEPS YOU', canvas.width / 2, 250);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = FONT(22);
    ctx.fillText(state.overReason || 'Your story ends here.', canvas.width / 2, 300);
    const s = state.stats;
    ctx.font = FONT(20);
    ctx.fillText(
      `Survived ${state.day - 1} ${state.day - 1 === 1 ? 'night' : 'nights'}  ·  Gathered ${s.gathered}  ·  Built ${s.crafted}  ·  Wolves driven off ${s.wolvesSlain}`,
      canvas.width / 2, 360,
    );
    ctx.fillStyle = '#ffe9a8';
    ctx.font = FONT(26);
    ctx.fillText('Press R to try again', canvas.width / 2, 440);
  }

  function draw(state, screen, best, darkness, t) {
    resize();
    const camTop = cameraFor(state);
    drawSeaAndIsland(camTop, t);
    drawDecor(camTop, state);
    for (const sh of state.shelters) drawShelter(camTop, sh);
    for (const node of state.nodes) drawNode(camTop, node, t);
    for (const fire of state.campfires) drawCampfire(camTop, fire, t);
    for (const wolf of state.wolves) drawWolf(camTop, wolf, t);
    drawPlayer(camTop, state.player, state, t);
    drawParticles(camTop, state);
    drawNight(camTop, state, darkness);
    if (screen !== SCREEN_TITLE) {
      drawWolfIndicators(camTop, state);
      drawHud(state, screen, best);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, t);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(state);
    // Rain dims the whole scene a touch.
    if (state.weather.rain > 0.05) {
      ctx.fillStyle = `rgba(20, 40, 70, ${state.weather.rain * 0.12})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    // Warm dusk tint.
    const dusk = Math.max(0, 1 - Math.abs(state.time / DAY_LENGTH - 0.58) / 0.08);
    if (dusk > 0 && darkness < 0.9) {
      ctx.fillStyle = `rgba(255, 140, 60, ${dusk * 0.1})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  return { draw, cameraTop: () => ({ x: cam.x - canvas.width / 2, y: cam.y - canvas.height / 2 }) };
}
