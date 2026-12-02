// Coalesces render requests into one frame (render only when something changed).

let renderFn = null;
let scheduled = false;

export function setRenderer(fn) {
  renderFn = fn;
}

export function requestRender() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    if (renderFn) renderFn();
  });
}
