// Mouse and keyboard for Lantern Ice. Pointer positions are scaled into
// the canvas's 1280x800 logical space, so aiming feels the same at any
// window size. The game logic decides what a press means in each phase:
// charge a delivery, sweep a sliding stone, or press a button.

import { VIEW } from './config.js';

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

export function bindInput(canvas, handlers) {
  const keys = new Set();
  let pointerDown = false;

  canvas.addEventListener('pointermove', (event) => {
    handlers.onPointerMove(canvasPoint(canvas, event), pointerDown);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    canvas.setPointerCapture(event.pointerId);
    handlers.onPointerDown(canvasPoint(canvas, event));
  });
  const release = (event) => {
    if (!pointerDown) return;
    pointerDown = false;
    handlers.onPointerUp(canvasPoint(canvas, event));
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) handlers.onKeyDown(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    handlers.onKeyUp(key);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    pointerDown = false;
    handlers.onBlur();
  });

  return {
    isKeyDown(key) {
      return keys.has(key);
    },
    isPointerDown() {
      return pointerDown;
    },
  };
}

export function buttonAt(buttons, point) {
  for (const button of buttons || []) {
    if (
      point.x >= button.x && point.x <= button.x + button.w &&
      point.y >= button.y && point.y <= button.y + button.h
    ) {
      return button.id;
    }
  }
  return null;
}
