// Keyboard and mouse input. Held keys give a steering vector; one-shot
// presses (gather, eat, build, pause, confirm) are queued as flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. A mouse click sets a move target in logical field
// coordinates, or a gather target when it lands on a resource.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_EAT = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['KeyQ']);
const BUILD_FIRE = new Set(['Digit1']);
const BUILD_SHELTER = new Set(['Digit2']);
const BUILD_WALL = new Set(['Digit3']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let buildRequest = null;
  let clickPoint = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (GATHER.has(event.code)) actions |= ACTION_GATHER;
    else if (EAT.has(event.code)) actions |= ACTION_EAT;
    else if (BUILD_FIRE.has(event.code)) buildRequest = 'campfire';
    else if (BUILD_SHELTER.has(event.code)) buildRequest = 'shelter';
    else if (BUILD_WALL.has(event.code)) buildRequest = 'wall';
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup.
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    clickPoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    // Normalised steering vector from the held movement keys.
    steering() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    // The one-shot presses since the last call, as ACTION_* flags.
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    // A build key pressed since the last call, or null.
    takeBuild() {
      const taken = buildRequest;
      buildRequest = null;
      return taken;
    },
    // A mouse click since the last call, in logical coordinates, or null.
    takeClick() {
      const taken = clickPoint;
      clickPoint = null;
      return taken;
    },
  };
}
