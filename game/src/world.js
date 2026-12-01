// Ember Isle world: the whole simulation. One fixed-step update moves the
// player, gathers, builds, drains hunger, turns the day, and runs the wolves.
// The renderer only reads this state; it never changes it.
import {
  COSTS,
  DAY_LENGTH,
  FIELD,
  FIRE_LIGHT_RADIUS,
  GATHER_RANGE,
  CLICK_GATHER_RANGE,
  HUNGER_PER_BERRY,
  HUNGER_SECONDS,
  LIMITS,
  NIGHT_START,
  PLAYER,
  REST_HEAL_PER_SECOND,
  STARVE_DAMAGE_PER_SECOND,
  WOLF,
  WOLF_KEEPOUT,
} from './config.js';
import { createRandom, randomInt } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_HURT = 8;
export const EVENT_HOWL = 16;
export const EVENT_DENIED = 32;
export const EVENT_DAWN = 64;
export const EVENT_EAT = 128;

const BOUNDS = { minX: 66, maxX: 1214, minY: 96, maxY: 664 };
const POND = { x: 215, y: 235, rx: 125, ry: 72 };
const SPAWN = { x: 640, y: 430 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1.15;
}

function scatter(random, count, avoid) {
  const placed = [];
  let guard = 0;
  while (placed.length < count && guard < 400) {
    guard += 1;
    const x = randomInt(random, BOUNDS.minX + 30, BOUNDS.maxX - 30);
    const y = randomInt(random, BOUNDS.minY + 30, BOUNDS.maxY - 30);
    if (inPond(x, y)) continue;
    if (distance(x, y, SPAWN.x, SPAWN.y) < 90) continue;
    let ok = true;
    for (const other of avoid) {
      if (distance(x, y, other.x, other.y) < 74) {
        ok = false;
        break;
      }
    }
    if (ok) placed.push({ x, y });
  }
  return placed;
}

export function createWorld(seed) {
  const world = {
    seed,
    state: null,
    reset() {
      const random = createRandom(seed);
      const all = [];
      const trees = scatter(random, 9, all).map((p) => ({ ...p, kind: 'tree', amount: 3, maxAmount: 3, regrow: 0 }));
      all.push(...trees);
      const rocks = scatter(random, 7, all).map((p) => ({ ...p, kind: 'rock', amount: 3, maxAmount: 3, regrow: 0 }));
      all.push(...rocks);
      const bushes = scatter(random, 7, all).map((p) => ({ ...p, kind: 'bush', amount: 3, maxAmount: 3, regrow: 0 }));
      all.push(...bushes);
      const decor = [];
      for (let i = 0; i < 90; i += 1) {
        decor.push({
          x: randomInt(random, 40, FIELD.width - 40),
          y: randomInt(random, 80, FIELD.height - 20),
          r: 2 + random() * 5,
          shade: random(),
        });
      }
      const flowers = [];
      for (let i = 0; i < 26; i += 1) {
        const x = randomInt(random, 50, FIELD.width - 50);
        const y = randomInt(random, 100, FIELD.height - 30);
        if (!inPond(x, y)) flowers.push({ x, y, colour: ['#e8e06a', '#e89ac0', '#ffffff'][i % 3] });
      }
      world.state = {
        screen: SCREEN_TITLE,
        random,
        day: 1,
        time: 0.1,
        elapsed: 0,
        player: {
          x: SPAWN.x,
          y: SPAWN.y,
          health: PLAYER.maxHealth,
          hunger: PLAYER.maxHunger,
          faceX: 0,
          faceY: 1,
          moving: false,
          bob: 0,
        },
        inventory: { wood: 0, stone: 0, berry: 0 },
        trees,
        rocks,
        bushes,
        decor,
        flowers,
        campfires: [],
        shelters: [],
        walls: [],
        wolves: [],
        messages: [],
        stats: { gathered: 0, built: 0, wolvesSeen: 0 },
        best: 0,
        spawnTimer: 4,
        hurtFlash: 0,
        moveTarget: null,
        gatherTarget: null,
      };
      try {
        const saved = Number(window.localStorage.getItem('ember-isle.best-days'));
        if (Number.isFinite(saved)) world.state.best = saved;
      } catch {
        world.state.best = 0;
      }
    },

    // 0 in daylight, 1 in full night, ramping through dusk.
    darkness() {
      const t = world.state.time;
      if (t < 0.6) return 0;
      if (t < 0.75) return (t - 0.6) / 0.15;
      return 1;
    },

    isNight() {
      return world.state.time >= NIGHT_START;
    },

    start() {
      world.state.screen = SCREEN_PLAY;
    },

    toPause() {
      if (world.state.screen === SCREEN_PLAY) world.state.screen = SCREEN_PAUSE;
    },

    toPlay() {
      if (world.state.screen === SCREEN_PAUSE) world.state.screen = SCREEN_PLAY;
    },

    say(text) {
      const messages = world.state.messages;
      messages.push({ text, age: 0 });
      if (messages.length > 4) messages.shift();
    },

    nearestResource(x, y, kind) {
      const list = kind === 'tree' ? world.state.trees : kind === 'rock' ? world.state.rocks : world.state.bushes;
      let best = null;
      let bestDistance = Infinity;
      for (const item of list) {
        if (item.amount <= 0) continue;
        const d = distance(x, y, item.x, item.y);
        if (d < bestDistance) {
          bestDistance = d;
          best = item;
        }
      }
      return best === null ? null : { item: best, distance: bestDistance };
    },

    resourceAt(x, y, radius) {
      for (const list of [world.state.trees, world.state.rocks, world.state.bushes]) {
        for (const item of list) {
          if (item.amount > 0 && distance(x, y, item.x, item.y) <= radius) return item;
        }
      }
      return null;
    },

    harvest(item) {
      const state = world.state;
      if (item.amount <= 0) return EVENT_DENIED;
      item.amount -= 1;
      if (item.amount === 0) item.regrow = item.kind === 'bush' ? 20 : 26;
      let gained = '';
      if (item.kind === 'tree') {
        state.inventory.wood += 2;
        gained = '+2 wood';
      } else if (item.kind === 'rock') {
        state.inventory.stone += 2;
        gained = '+2 stone';
      } else {
        state.inventory.berry += 2;
        gained = '+2 berries';
      }
      state.stats.gathered += 2;
      world.say(gained);
      return EVENT_GATHER;
    },

    tryBuild(kind) {
      const state = world.state;
      const cost = COSTS[kind];
      const list = kind === 'campfire' ? state.campfires : kind === 'shelter' ? state.shelters : state.walls;
      if (list.length >= LIMITS[kind]) {
        world.say('No room for another one here');
        return EVENT_DENIED;
      }
      if (state.inventory.wood < cost.wood || state.inventory.stone < cost.stone) {
        world.say(`Need ${cost.wood} wood and ${cost.stone} stone`);
        return EVENT_DENIED;
      }
      const player = state.player;
      const bx = Math.min(BOUNDS.maxX - 20, Math.max(BOUNDS.minX + 20, player.x + player.faceX * 58));
      const by = Math.min(BOUNDS.maxY - 20, Math.max(BOUNDS.minY + 20, player.y + player.faceY * 58));
      if (inPond(bx, by)) {
        world.say('Too wet to build there');
        return EVENT_DENIED;
      }
      state.inventory.wood -= cost.wood;
      state.inventory.stone -= cost.stone;
      list.push({ x: bx, y: by, lit: true, age: 0 });
      state.stats.built += 1;
      world.say(kind === 'campfire' ? 'Campfire built: the light keeps wolves back' : kind === 'shelter' ? 'Shelter built: rest here to heal' : 'Wall built');
      return EVENT_BUILD;
    },

    spawnWolf() {
      const state = world.state;
      const random = state.random;
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries += 1) {
        const edge = randomInt(random, 0, 3);
        if (edge === 0) {
          x = randomInt(random, 90, 1190);
          y = 110;
        } else if (edge === 1) {
          x = randomInt(random, 90, 1190);
          y = 650;
        } else if (edge === 2) {
          x = 90;
          y = randomInt(random, 120, 640);
        } else {
          x = 1190;
          y = randomInt(random, 120, 640);
        }
        if (distance(x, y, state.player.x, state.player.y) > 320) break;
      }
      state.wolves.push({ x, y, cooldown: 0, phase: random() * Math.PI * 2, orbit: random() * Math.PI * 2 });
      state.stats.wolvesSeen += 1;
      world.say('Something stirs in the dark...');
      return EVENT_HOWL;
    },

    step(dt, input) {
      const state = world.state;
      if (state.screen !== SCREEN_PLAY) return EVENT_NONE;
      let events = EVENT_NONE;
      const player = state.player;
      state.elapsed += dt;

      // Mouse click: gather a resource, or walk to the spot.
      if (input.click) {
        const hit = world.resourceAt(input.click.x, input.click.y, 58);
        if (hit) {
          if (distance(player.x, player.y, hit.x, hit.y) <= CLICK_GATHER_RANGE) {
            events |= world.harvest(hit);
          } else {
            state.gatherTarget = hit;
            state.moveTarget = { x: hit.x, y: hit.y };
          }
        } else {
          state.gatherTarget = null;
          state.moveTarget = { x: input.click.x, y: input.click.y };
        }
      }

      // Steering: keys win over a click target.
      let dx = input.dx || 0;
      let dy = input.dy || 0;
      if (dx === 0 && dy === 0 && state.moveTarget) {
        const tx = state.moveTarget.x - player.x;
        const ty = state.moveTarget.y - player.y;
        const d = Math.hypot(tx, ty);
        if (d < 10) {
          state.moveTarget = null;
        } else {
          dx = tx / d;
          dy = ty / d;
        }
      }
      player.moving = dx !== 0 || dy !== 0;
      if (player.moving) {
        player.faceX = dx;
        player.faceY = dy;
        player.bob += dt * 10;
        player.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, player.x + dx * PLAYER.speed * dt));
        player.y = Math.min(BOUNDS.maxY, Math.max(BOUNDS.minY, player.y + dy * PLAYER.speed * dt));
        // Trunks and boulders are solid.
        for (const item of [...state.trees, ...state.rocks]) {
          const radius = item.kind === 'tree' ? 15 : 18;
          const d = distance(player.x, player.y, item.x, item.y);
          if (d < radius + PLAYER.radius && d > 0.01) {
            const push = (radius + PLAYER.radius - d) / d;
            player.x += (player.x - item.x) * push;
            player.y += (player.y - item.y) * push;
          }
        }
      }

      // Walked up to a clicked resource: gather it.
      if (state.gatherTarget) {
        const target = state.gatherTarget;
        if (target.amount <= 0) {
          state.gatherTarget = null;
          state.moveTarget = null;
        } else if (distance(player.x, player.y, target.x, target.y) <= GATHER_RANGE) {
          events |= world.harvest(target);
          state.gatherTarget = null;
          state.moveTarget = null;
        }
      }

      // Gather key: nearest resource in reach, or an exact one if named.
      if (input.gatherItem) {
        const item = input.gatherItem;
        if (item.amount > 0 && distance(player.x, player.y, item.x, item.y) <= GATHER_RANGE) {
          events |= world.harvest(item);
        }
      } else if (input.gather) {
        let best = null;
        let bestDistance = Infinity;
        for (const item of [...state.trees, ...state.rocks, ...state.bushes]) {
          if (item.amount <= 0) continue;
          const d = distance(player.x, player.y, item.x, item.y);
          if (d < bestDistance) {
            bestDistance = d;
            best = item;
          }
        }
        if (best && bestDistance <= GATHER_RANGE) events |= world.harvest(best);
        else world.say('Nothing to gather in reach');
      }

      // Eat a berry.
      if (input.eat) {
        if (state.inventory.berry > 0) {
          state.inventory.berry -= 1;
          player.hunger = Math.min(PLAYER.maxHunger, player.hunger + HUNGER_PER_BERRY);
          world.say('Ate a berry: +30 hunger');
          events |= EVENT_EAT;
        } else {
          world.say('No berries: gather from a bush');
          events |= EVENT_DENIED;
        }
      }

      // Build keys.
      if (input.build) events |= world.tryBuild(input.build);

      // Hunger, health, rest.
      player.hunger = Math.max(0, player.hunger - (PLAYER.maxHunger / HUNGER_SECONDS) * dt);
      const nearFire = state.campfires.some((f) => distance(player.x, player.y, f.x, f.y) < 130);
      const nearShelter = state.shelters.some((s) => distance(player.x, player.y, s.x, s.y) < 110);
      if (player.hunger <= 0) {
        player.health -= STARVE_DAMAGE_PER_SECOND * dt;
      } else if ((nearFire || nearShelter) && player.health < PLAYER.maxHealth) {
        player.health = Math.min(PLAYER.maxHealth, player.health + REST_HEAL_PER_SECOND * dt);
      }
      if (state.hurtFlash > 0) state.hurtFlash -= dt;

      // Regrowing resources.
      for (const item of [...state.trees, ...state.rocks, ...state.bushes]) {
        if (item.amount === 0) {
          item.regrow -= dt;
          if (item.regrow <= 0) item.amount = item.maxAmount;
        }
      }

      // The clock. A new day regrows everything and the wolves flee.
      state.time += dt / DAY_LENGTH;
      if (state.time >= 1) {
        state.time -= 1;
        state.day += 1;
        for (const item of [...state.trees, ...state.rocks, ...state.bushes]) item.amount = item.maxAmount;
        state.wolves = [];
        world.say(`Day ${state.day} dawns: the island is quiet again`);
        events |= EVENT_DAWN;
      }

      // Wolves arrive after dusk.
      if (world.isNight()) {
        state.spawnTimer -= dt;
        const cap = Math.min(1 + state.day, 4);
        if (state.spawnTimer <= 0 && state.wolves.length < cap) {
          events |= world.spawnWolf();
          state.spawnTimer = WOLF.spawnInterval;
        }
      }

      // Wolves hunt the player, but firelight holds them back.
      for (const wolf of state.wolves) {
        if (wolf.cooldown > 0) wolf.cooldown -= dt;
        wolf.phase += dt;
        let fire = null;
        let fireDistance = Infinity;
        for (const campfire of state.campfires) {
          const d = distance(wolf.x, wolf.y, campfire.x, campfire.y);
          if (d < fireDistance) {
            fireDistance = d;
            fire = campfire;
          }
        }
        let mx = 0;
        let my = 0;
        if (fire && fireDistance < WOLF_KEEPOUT) {
          // Circle the fire at a safe distance, each wolf at its own slot
          // around the ring, instead of all piling onto one spot.
          wolf.orbit += dt * 0.25;
          const slotX = fire.x + Math.cos(wolf.orbit) * WOLF_KEEPOUT;
          const slotY = fire.y + Math.sin(wolf.orbit) * WOLF_KEEPOUT;
          const sd = distance(wolf.x, wolf.y, slotX, slotY);
          if (sd > 0.01) {
            mx = (slotX - wolf.x) / sd;
            my = (slotY - wolf.y) / sd;
          }
        } else {
          const d = distance(wolf.x, wolf.y, player.x, player.y);
          if (d > 0.01) {
            mx = (player.x - wolf.x) / d;
            my = (player.y - wolf.y) / d;
          }
        }
        const length = Math.hypot(mx, my) || 1;
        wolf.x += (mx / length) * WOLF.speed * dt;
        wolf.y += (my / length) * WOLF.speed * dt;
        wolf.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, wolf.x));
        wolf.y = Math.min(BOUNDS.maxY, Math.max(BOUNDS.minY, wolf.y));
        // Walls block wolves.
        for (const wall of state.walls) {
          const d = distance(wolf.x, wolf.y, wall.x, wall.y);
          if (d < 26 + WOLF.radius && d > 0.01) {
            const push = (26 + WOLF.radius - d) / d;
            wolf.x += (wolf.x - wall.x) * push;
            wolf.y += (wolf.y - wall.y) * push;
          }
        }
        if (distance(wolf.x, wolf.y, player.x, player.y) < 30 && wolf.cooldown <= 0) {
          player.health -= WOLF.damage;
          wolf.cooldown = WOLF.attackCooldown;
          state.hurtFlash = 0.35;
          player.x += (player.x - wolf.x) * 0.4;
          player.y += (player.y - wolf.y) * 0.4;
          world.say('A wolf bites you: stay near the fire');
          events |= EVENT_HURT;
        }
      }

      // Message ages.
      for (const message of state.messages) message.age += dt;
      while (state.messages.length > 0 && state.messages[0].age > 4) state.messages.shift();

      // Game over.
      if (player.health <= 0) {
        player.health = 0;
        state.screen = SCREEN_OVER;
        if (state.day > state.best) {
          state.best = state.day;
          try {
            window.localStorage.setItem('ember-isle.best-days', String(state.best));
          } catch {
            // Best score is nice to have, never a blocker.
          }
        }
        events |= EVENT_OVER;
      }
      return events;
    },
  };
  world.reset();
  return world;
}
