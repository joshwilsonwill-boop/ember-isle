// Screenshot scenes behind ?shot=title|gather|cover|night. Each one plays the
// real rules forward from a fresh world with a scripted player (walk to the
// nearest resource, gather, build), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

// A walker that steers at a target and sidesteps when a trunk or boulder
// blocks the straight line: if the player barely moves for a while, it
// blends in a perpendicular step until it is past the obstacle.
function createWalker(world) {
  let lastX = null;
  let lastY = null;
  let stuck = 0;
  let side = 1;
  let sideTimer = 0;
  return function stepToward(tx, ty) {
    const player = world.state.player;
    if (lastX !== null) {
      const moved = Math.hypot(player.x - lastX, player.y - lastY);
      if (moved < 0.5) stuck += 1;
      else stuck = 0;
    }
    lastX = player.x;
    lastY = player.y;
    if (stuck > 20) {
      sideTimer = 40;
      stuck = 0;
      side = -side;
    }
    let dx = tx - player.x;
    let dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return world.step(STEP, { dx: 0, dy: 0 });
    dx /= d;
    dy /= d;
    if (sideTimer > 0) {
      sideTimer -= 1;
      const nx = dx - dy * side;
      const ny = dy + dx * side;
      const length = Math.hypot(nx, ny);
      dx = nx / length;
      dy = ny / length;
    }
    return world.step(STEP, { dx, dy });
  };
}

// Walk to the nearest resource of this kind and harvest that exact one.
function gatherOnce(world, walk, kind) {
  let budget = 60 * 30;
  while (budget > 0) {
    budget -= 1;
    const found = world.nearestResource(world.state.player.x, world.state.player.y, kind);
    if (!found) return false;
    if (found.distance <= 80) {
      world.step(STEP, { dx: 0, dy: 0, gatherItem: found.item });
      return true;
    }
    if (walk(found.item.x, found.item.y) & EVENT_OVER) return false;
  }
  return false;
}

// Gather a small stockpile, then build a campfire, a shelter and a wall.
function buildCamp(world, walk) {
  while (world.state.inventory.wood < 8) {
    if (!gatherOnce(world, walk, 'tree')) return;
  }
  while (world.state.inventory.stone < 3) {
    if (!gatherOnce(world, walk, 'rock')) return;
  }
  while (world.state.inventory.berry < 2) {
    if (!gatherOnce(world, walk, 'bush')) return;
  }
  const player = world.state.player;
  player.faceX = 0;
  player.faceY = 1;
  world.step(STEP, { dx: 0, dy: 0, build: 'campfire' });
  player.faceX = 1;
  player.faceY = 0;
  world.step(STEP, { dx: 0, dy: 0, build: 'shelter' });
  player.faceX = 0;
  player.faceY = -1;
  world.step(STEP, { dx: 0, dy: 0, build: 'wall' });
}

// Step the clock forward with no input until the day fraction reaches target.
function advanceToTime(world, target) {
  let budget = 60 * 120;
  while (world.state.time < target && budget > 0) {
    budget -= 1;
    if (world.step(STEP, { dx: 0, dy: 0 }) & EVENT_OVER) break;
  }
}

// Walk the player to a spot.
function walkTo(world, walk, x, y) {
  let budget = 60 * 20;
  while (budget > 0) {
    budget -= 1;
    const player = world.state.player;
    if (Math.hypot(player.x - x, player.y - y) < 8) return;
    if (walk(x, y) & EVENT_OVER) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * cover: late afternoon, camp built, a wolf at the treeline.
 * night: full night, campfire lit, wolves circling the light.
 * gather: midday, stockpile started, player at a berry bush.
 * title: the title screen over a fresh morning island.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'night' && name !== 'gather') {
    world.state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  world.start();
  const walk = createWalker(world);
  if (name === 'gather') {
    gatherOnce(world, walk, 'tree');
    gatherOnce(world, walk, 'rock');
    gatherOnce(world, walk, 'bush');
    advanceToTime(world, 0.35);
    return { screen: SCREEN_PLAY };
  }
  buildCamp(world, walk);
  if (name === 'cover') {
    // Golden dusk: the world is still readable and a wolf is on screen.
    advanceToTime(world, 0.66);
    if (world.state.wolves.length === 0) world.spawnWolf();
    const fire = world.state.campfires[0];
    if (fire) walkTo(world, walk, fire.x + 90, fire.y + 60);
    return { screen: SCREEN_PLAY };
  }
  // Night: stand by the fire while the wolves close in.
  const fire = world.state.campfires[0];
  advanceToTime(world, 0.88);
  if (fire) walkTo(world, walk, fire.x + 70, fire.y + 50);
  let budget = 60 * 25;
  while (world.state.wolves.length < 2 && budget > 0) {
    budget -= 1;
    if (world.step(STEP, { dx: 0, dy: 0 }) & EVENT_OVER) break;
  }
  while (world.state.wolves.length < 2) world.spawnWolf();
  return { screen: SCREEN_PLAY };
}
