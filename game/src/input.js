// Sunset Runway — keyboard, mouse and touch input, read fresh each frame.
//
// Arrow keys or WASD steer and climb: left/right (A/D) bank the plane,
// up (W) climbs, down (S) descends. W and S are also the throttle in the
// original layout, so throttle lives on its own keys here: Q lowers it and
// E raises it. Shift boosts, Space is the airbrake, P pauses, Enter starts.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    steer: 0,
    climb: 0,
    throttle: 0,
    boost: false,
    brake: false,
    /** Set true once when the start/restart key or click is pressed. */
    startPressed: false,
    /** Set true once when P is pressed. */
    pausePressed: false,
    /** Latest pointer position, in logical field coordinates. */
    pointerX: 0,
    pointerY: 0,
    pointerDown: false,
  };

  const down = (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (event.key === 'Enter' || event.key === ' ') state.startPressed = true;
    if (event.key === 'p' || event.key === 'P') state.pausePressed = true;
  };
  const up = (event) => {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());

  const toField = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    const p = toField(event);
    state.pointerX = p.x;
    state.pointerY = p.y;
    state.pointerDown = true;
    state.startPressed = true;
  });
  canvas.addEventListener('pointerup', () => {
    state.pointerDown = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event);
    state.pointerX = p.x;
    state.pointerY = p.y;
  });

  /** Read the held keys into a control frame for this tick. */
  state.poll = () => {
    const left = keys.has('ArrowLeft') || keys.has('a');
    const right = keys.has('ArrowRight') || keys.has('d');
    const climbUp = keys.has('ArrowUp') || keys.has('w');
    const climbDown = keys.has('ArrowDown') || keys.has('s');
    state.steer = (right ? 1 : 0) - (left ? 1 : 0);
    state.climb = (climbUp ? 1 : 0) - (climbDown ? 1 : 0);
    state.throttle = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0);
    state.boost = keys.has('Shift');
    state.brake = keys.has(' ');
    return state;
  };

  /** Clear the one-shot flags after the game has read them. */
  state.consumePresses = () => {
    state.startPressed = false;
    state.pausePressed = false;
  };

  return state;
}
