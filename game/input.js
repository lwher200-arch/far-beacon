// Keyboard and mouse state, in one place. Keys are tracked by code so the
// game works with WASD or the arrow keys; the mouse reports canvas pixels and
// click positions for scan targeting.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: null },
    pressed: new Set(),
    isDown(code) {
      return this.keys.has(code);
    },
    wasPressed(code) {
      return this.pressed.has(code);
    },
    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = null;
    },
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clicked = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  return input;
}

// The four flight controls, read from the key set.
export function readFlightControls(input) {
  return {
    left: input.isDown('KeyA') || input.isDown('ArrowLeft'),
    right: input.isDown('KeyD') || input.isDown('ArrowRight'),
    thrust: input.isDown('KeyW') || input.isDown('ArrowUp'),
    brake: input.isDown('KeyS') || input.isDown('ArrowDown'),
  };
}
