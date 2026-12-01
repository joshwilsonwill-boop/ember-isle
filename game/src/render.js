// Ember Isle renderer: draws the island, the player, the wolves and the HUD
// from the world state, all with canvas shapes. No images, no fonts beyond
// the system stack. One frame is a pure function of the state plus the clock.
import { FIELD, FIRE_LIGHT_RADIUS, PALETTE, FONT, NIGHT_START } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, colour, label, valueText) {
  ctx.fillStyle = PALETTE.barBack;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * fraction), h - 4, 6);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
}

function drawTree(ctx, tree, time) {
  const sway = Math.sin(time * 1.2 + tree.x * 0.05) * 2;
  if (tree.amount <= 0) {
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(tree.x - 8, tree.y - 6, 16, 12);
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(tree.x, tree.y - 8, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(tree.x, tree.y + 8, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(tree.x - 5, tree.y - 6, 10, 18);
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(tree.x + sway, tree.y - 22, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tree.x - 14 + sway, tree.y - 10, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tree.x + 14 + sway, tree.y - 10, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeLeafLight;
  ctx.beginPath();
  ctx.arc(tree.x - 6 + sway, tree.y - 26, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, rock) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(rock.x, rock.y + 8, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rock.amount <= 0 ? PALETTE.rockDark : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(rock.x - 18, rock.y + 6);
  ctx.lineTo(rock.x - 14, rock.y - 12);
  ctx.lineTo(rock.x + 2, rock.y - 18);
  ctx.lineTo(rock.x + 18, rock.y - 8);
  ctx.lineTo(rock.x + 16, rock.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(rock.x - 12, rock.y - 10);
  ctx.lineTo(rock.x + 2, rock.y - 16);
  ctx.lineTo(rock.x + 8, rock.y - 8);
  ctx.lineTo(rock.x - 6, rock.y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, bush) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(bush.x, bush.y + 8, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.bushLeaf;
  ctx.beginPath();
  ctx.arc(bush.x - 10, bush.y - 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bush.x + 10, bush.y - 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bush.x, bush.y - 10, 13, 0, Math.PI * 2);
  ctx.fill();
  if (bush.amount > 0) {
    ctx.fillStyle = PALETTE.berry;
    const spots = [[-8, -8], [6, -12], [10, 0], [-2, -2], [0, -14]];
    for (let i = 0; i < bush.amount * 2 && i < spots.length; i += 1) {
      ctx.beginPath();
      ctx.arc(bush.x + spots[i][0], bush.y + spots[i][1], 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, fire, elapsed) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 12, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  const stones = [[-20, 6], [-8, 12], [8, 12], [20, 6], [-18, -4], [18, -4]];
  for (const [sx, sy] of stones) {
    ctx.beginPath();
    ctx.arc(fire.x + sx, fire.y + sy, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.treeTrunk;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y + 6);
  ctx.lineTo(fire.x + 12, fire.y - 2);
  ctx.moveTo(fire.x + 12, fire.y + 6);
  ctx.lineTo(fire.x - 12, fire.y - 2);
  ctx.stroke();
  const flicker = Math.sin(elapsed * 9 + fire.x) * 3 + Math.sin(elapsed * 23) * 2;
  const height = 26 + flicker;
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.moveTo(fire.x - 11, fire.y + 2);
  ctx.quadraticCurveTo(fire.x - 6, fire.y - height, fire.x, fire.y - height - 6);
  ctx.quadraticCurveTo(fire.x + 6, fire.y - height, fire.x + 11, fire.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(fire.x - 7, fire.y + 2);
  ctx.quadraticCurveTo(fire.x - 4, fire.y - height * 0.7, fire.x, fire.y - height * 0.75);
  ctx.quadraticCurveTo(fire.x + 4, fire.y - height * 0.7, fire.x + 7, fire.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(fire.x, fire.y - 4, 5 + flicker * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawShelter(ctx, shelter) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(shelter.x, shelter.y + 12, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.shelterPole;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 26, shelter.y + 10);
  ctx.lineTo(shelter.x, shelter.y - 34);
  ctx.moveTo(shelter.x + 26, shelter.y + 10);
  ctx.lineTo(shelter.x, shelter.y - 34);
  ctx.stroke();
  ctx.fillStyle = PALETTE.shelterCloth;
  ctx.beginPath();
  ctx.moveTo(shelter.x - 30, shelter.y + 10);
  ctx.lineTo(shelter.x, shelter.y - 34);
  ctx.lineTo(shelter.x + 30, shelter.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 12, shelter.y + 10);
  ctx.lineTo(shelter.x, shelter.y - 14);
  ctx.lineTo(shelter.x + 12, shelter.y + 10);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, wall) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(wall.x, wall.y + 10, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wallWood;
  roundRect(ctx, wall.x - 24, wall.y - 12, 48, 22, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wall.x - 8, wall.y - 12);
  ctx.lineTo(wall.x - 8, wall.y + 10);
  ctx.moveTo(wall.x + 8, wall.y - 12);
  ctx.lineTo(wall.x + 8, wall.y + 10);
  ctx.stroke();
}

function drawPlayer(ctx, player, elapsed) {
  const bob = player.moving ? Math.sin(player.bob) * 2 : 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = PALETTE.playerPants;
  const step = player.moving ? Math.sin(player.bob) * 4 : 0;
  ctx.fillRect(player.x - 9, player.y + 8 + Math.max(0, step), 7, 10);
  ctx.fillRect(player.x + 2, player.y + 8 + Math.max(0, -step), 7, 10);
  // Body.
  ctx.fillStyle = PALETTE.playerShirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 2 + bob * 0.3, 14, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 16 + bob * 0.3, 11, 0, Math.PI * 2);
  ctx.fill();
  // Explorer hat.
  ctx.fillStyle = '#7a5a2e';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y - 20 + bob * 0.3, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(player.x, player.y - 21 + bob * 0.3, 8, Math.PI, 0);
  ctx.fill();
  // Eyes look where the player faces.
  ctx.fillStyle = '#222222';
  const ex = player.faceX * 2;
  const ey = player.faceY * 1.5;
  ctx.beginPath();
  ctx.arc(player.x - 4 + ex, player.y - 16 + ey + bob * 0.3, 1.8, 0, Math.PI * 2);
  ctx.arc(player.x + 4 + ex, player.y - 16 + ey + bob * 0.3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  void elapsed;
}

function drawWolf(ctx, wolf, elapsed) {
  const run = Math.sin(elapsed * 10 + wolf.phase) * 3;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + 10, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wolf.x + 18, wolf.y - 2);
  ctx.quadraticCurveTo(wolf.x + 28, wolf.y - 8 + run, wolf.x + 26, wolf.y - 14);
  ctx.stroke();
  // Head toward the player side is drawn on the left; wolves always face left here.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.arc(wolf.x - 18, wolf.y - 6, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(wolf.x - 24, wolf.y - 12);
  ctx.lineTo(wolf.x - 22, wolf.y - 20);
  ctx.lineTo(wolf.x - 17, wolf.y - 13);
  ctx.moveTo(wolf.x - 14, wolf.y - 13);
  ctx.lineTo(wolf.x - 12, wolf.y - 21);
  ctx.lineTo(wolf.x - 8, wolf.y - 13);
  ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(wolf.x - 20, wolf.y - 7, 2.2, 0, Math.PI * 2);
  ctx.arc(wolf.x - 14, wolf.y - 7, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(wolf.x - 10, wolf.y + 6);
  ctx.lineTo(wolf.x - 10, wolf.y + 12 + run * 0.4);
  ctx.moveTo(wolf.x + 10, wolf.y + 6);
  ctx.lineTo(wolf.x + 10, wolf.y + 12 - run * 0.4);
  ctx.stroke();
}

function drawHud(ctx, state, darkness) {
  const player = state.player;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 10, 300, 62, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  bar(ctx, 24, 18, 276, 20, player.health / 100, PALETTE.health, 'HEALTH', `${Math.ceil(player.health)}`);
  bar(ctx, 24, 44, 276, 20, player.hunger / 100, PALETTE.hunger, 'HUNGER', `${Math.ceil(player.hunger)}`);

  // Day and time dial, top centre.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 540, 10, 200, 62, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${state.day}`, 640, 26);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const label = state.time < 0.25 ? 'Morning' : state.time < 0.5 ? 'Afternoon' : state.time < NIGHT_START ? 'Dusk' : 'Night';
  ctx.fillText(label, 640, 54);
  // Sun or moon dot travelling along a track at the bottom of the dial.
  const arcX = 556 + state.time * 168;
  const arcY = 66;
  ctx.fillStyle = state.time < NIGHT_START ? '#ffd23d' : '#e8e8f2';
  ctx.beginPath();
  ctx.arc(arcX, arcY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Inventory, top right.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 940, 10, 328, 62, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  const items = [
    { name: 'WOOD', count: state.inventory.wood, colour: '#b98a4a' },
    { name: 'STONE', count: state.inventory.stone, colour: '#9a9aa2' },
    { name: 'BERRY', count: state.inventory.berry, colour: '#d43d4f' },
  ];
  items.forEach((item, i) => {
    const x = 956 + i * 108;
    ctx.fillStyle = item.colour;
    ctx.beginPath();
    ctx.arc(x + 10, 41, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${item.name} ${item.count}`, x + 24, 42);
  });

  // Build hints, bottom left.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 648, 470, 60, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('BUILD:  1 Campfire  2 wood 1 stone      2 Shelter  4 wood 2 stone      3 Wall  2 wood', 24, 668);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD or arrows to move, E to gather, Q to eat a berry, click to walk', 24, 692);

  // Context hint above the build bar.
  let hint = 'Find a tree, a rock or a berry bush, then press E to gather';
  let nearest = null;
  let nearestDistance = Infinity;
  for (const item of [...state.trees, ...state.rocks, ...state.bushes]) {
    if (item.amount <= 0) continue;
    const d = Math.hypot(item.x - player.x, item.y - player.y);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = item;
    }
  }
  if (nearest && nearestDistance <= 84) {
    hint = nearest.kind === 'tree' ? 'Press E to chop wood' : nearest.kind === 'rock' ? 'Press E to break stone' : 'Press E to pick berries';
  } else if (state.wolves.length > 0) {
    hint = 'Wolves! Get inside the campfire light';
  } else if (darkness > 0.5) {
    hint = 'Night is here: stay near your campfire';
  }
  ctx.fillStyle = PALETTE.panel;
  const hintWidth = ctx.measureText(hint).width + 28;
  roundRect(ctx, 12, 612, Math.min(560, hintWidth), 28, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(hint, 26, 627);

  // Messages, bottom right.
  ctx.textAlign = 'right';
  state.messages.forEach((message, i) => {
    const alpha = message.age > 3 ? Math.max(0, 4 - message.age) : 1;
    ctx.fillStyle = `rgba(242, 240, 228, ${alpha})`;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(message.text, 1256, 640 - i * 22);
  });
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('A TINY SURVIVAL GAME', 640, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('EMBER ISLE', 640, 252);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('Gather by day. Keep the fire lit. Survive the night.', 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  const lines = [
    'WASD or arrow keys to move, mouse click to walk somewhere',
    'E gathers wood, stone and berries. Q eats a berry when hungry.',
    '1 builds a campfire, 2 builds a shelter, 3 builds a wall.',
    'Wolves come at night. Firelight holds them back, shelter heals you.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 352 + i * 30));
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press Enter or click to start', 640, 512);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`Best run: survived to day ${state.best}`, 640, 548);
  }
  ctx.textAlign = 'left';
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or Escape to keep playing', 640, 380);
  ctx.textAlign = 'left';
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(20, 4, 4, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a5a';
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText('THE ISLE CLAIMS YOU', 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(`You survived to day ${state.day} and gathered ${state.stats.gathered} things.`, 640, 352);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(`Best run: day ${state.best}. Press R or click to try again.`, 640, 392);
  ctx.textAlign = 'left';
}

export function render(ctx, world) {
  const state = world.state;
  const elapsed = state.elapsed;
  const darkness = world.darkness();

  // Grass.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const dot of state.decor) {
    ctx.fillStyle = dot.shade > 0.5 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy rim.
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = 26;
  ctx.strokeRect(4, 78, FIELD.width - 8, FIELD.height - 86);

  // Pond.
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(215, 235, 125, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(215, 235, 108, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(200, 225, 70, 34, -0.3, 0.2, 1.4);
  ctx.stroke();

  // Flowers.
  for (const flower of state.flowers) {
    ctx.fillStyle = flower.colour;
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dirt clearing at the spawn camp.
  ctx.fillStyle = 'rgba(138, 107, 72, 0.35)';
  ctx.beginPath();
  ctx.ellipse(640, 430, 95, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const wall of state.walls) drawWall(ctx, wall);
  for (const shelter of state.shelters) drawShelter(ctx, shelter);
  for (const tree of state.trees) drawTree(ctx, tree, elapsed);
  for (const rock of state.rocks) drawRock(ctx, rock);
  for (const bush of state.bushes) drawBush(ctx, bush);

  drawPlayer(ctx, state.player, elapsed);
  for (const wolf of state.wolves) drawWolf(ctx, wolf, elapsed);

  // Campfires burn above the player layer so the flame is never hidden.
  for (const fire of state.campfires) drawCampfire(ctx, fire, elapsed);

  // Night falls: darken the world, then let firelight glow through.
  if (darkness > 0) {
    ctx.fillStyle = `rgba(8, 12, 40, ${darkness * 0.55})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = `rgba(255, 255, 255, ${darkness * 0.9})`;
    for (let i = 0; i < 40; i += 1) {
      const sx = (i * 173 + 41) % FIELD.width;
      const sy = 80 + ((i * 97 + 13) % 560);
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 0.8 + i));
      ctx.globalAlpha = darkness * twinkle;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.campfires) {
      const glow = ctx.createRadialGradient(fire.x, fire.y, 10, fire.x, fire.y, FIRE_LIGHT_RADIUS);
      glow.addColorStop(0, 'rgba(255, 180, 60, 0.5)');
      glow.addColorStop(0.5, 'rgba(255, 120, 30, 0.18)');
      glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fire.x, fire.y, FIRE_LIGHT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Hurt flash.
  if (state.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${Math.min(0.35, state.hurtFlash)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  drawHud(ctx, state, darkness);

  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.screen === SCREEN_PAUSE) drawPause(ctx);
  else if (state.screen === SCREEN_OVER) drawOver(ctx, state);
}
