// Crafting: what each recipe costs and what building it does to the world.
// A recipe is affordable when the inventory holds every cost; building spends
// the resources and places the thing (or hands the survivor the tool).
import { CAMPFIRE, RECIPES, SHELTER } from './config.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

export function canCraft(state, id) {
  const recipe = recipeById(id);
  if (!recipe) return false;
  if (id === 'spear' && state.items.spear) return false;
  if (id === 'torch' && state.items.torch) return false;
  return Object.entries(recipe.cost).every(([res, n]) => (state.inv[res] ?? 0) >= n);
}

function spend(state, recipe) {
  for (const [res, n] of Object.entries(recipe.cost)) state.inv[res] -= n;
}

/**
 * Build `id` for the survivor. Returns a short message for the HUD, or null
 * when the recipe cannot be built right now.
 */
export function applyCraft(state, id) {
  if (!canCraft(state, id)) return null;
  const recipe = recipeById(id);
  const p = state.player;
  spend(state, recipe);
  if (id === 'campfire') {
    state.campfires.push({ x: p.x + p.faceX * 34, y: p.y + p.faceY * 34 + 10, lit: true, flicker: 0 });
    state.stats.crafted += 1;
    return 'Campfire built — stay near its light';
  }
  if (id === 'shelter') {
    state.shelters.push({ x: p.x + p.faceX * 40, y: p.y + p.faceY * 40 });
    state.stats.crafted += 1;
    return 'Shelter built — rest heals you';
  }
  if (id === 'spear') {
    state.items.spear = true;
    state.stats.crafted += 1;
    return 'Spear crafted — press F to strike';
  }
  if (id === 'torch') {
    state.items.torch = true;
    state.stats.crafted += 1;
    return 'Torch lit — wolves keep their distance';
  }
  return null;
}
