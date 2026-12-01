// Keyboard and mouse input. Each frame main.js takes one frame-input object:
// a move vector, edge-triggered actions (gather, attack, eat, craft, confirm,
// pause, restart), and the latest mouse click in canvas pixels.
export const ACTION_NONE = 0;
export const ACTION_GATHER = 1 << 0;
export const ACTION_ATTACK = 1 << 1;
export const ACTION_EAT = 1 << 2;
export const ACTION_CONFIRM = 1 << 3;
export const ACTION_PAUSE = 1 << 4;
export const ACTION_RESTART = 1 << 5;
export const ACTION_CRAFT_PANEL = 1 << 6;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let pressed = new Set();
  let click = null; // { x, y } in canvas CSS pixels, consumed once
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    click = { x: mouse.x, y: mouse.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function moveVector() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  /** Read this frame's input and clear the edge-triggered bits. */
  function takeFrame() {
    const move = moveVector();
    let actions = ACTION_NONE;
    if (pressed.has('KeyE') || pressed.has('Space')) actions |= ACTION_GATHER;
    if (pressed.has('KeyF')) actions |= ACTION_ATTACK;
    if (pressed.has('KeyQ')) actions |= ACTION_EAT;
    if (pressed.has('Enter') || pressed.has('Space')) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('KeyR')) actions |= ACTION_RESTART;
    if (pressed.has('KeyC')) actions |= ACTION_CRAFT_PANEL;
    let craft = null;
    if (pressed.has('Digit1')) craft = 'campfire';
    else if (pressed.has('Digit2')) craft = 'spear';
    else if (pressed.has('Digit3')) craft = 'torch';
    else if (pressed.has('Digit4')) craft = 'shelter';
    const frameClick = click;
    click = null;
    pressed = new Set();
    return { move, actions, craft, click: frameClick, mouse };
  }

  return { takeFrame };
}
