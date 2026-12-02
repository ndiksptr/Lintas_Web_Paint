// Short-lived interaction state that only the canvas overlay needs
// (selection rectangle, binding highlight, eraser preview, snap guides...).
// Kept out of the store so pointer moves don't re-render React.

export const transient = {
  selectionBox: null, // [x1, y1, x2, y2] in scene coords
  bindTarget: null, // element id highlighted for arrow binding
  eraseIds: new Set(),
  eraserTrail: [], // recent scene points
  snapLines: [], // [{ x1, y1, x2, y2 }]
  activePointIndex: null, // linear editor: point being dragged
  hoverPointIndex: null,
  pointer: null, // last pointer position in scene coords
};

export function resetTransient() {
  transient.selectionBox = null;
  transient.bindTarget = null;
  transient.eraseIds = new Set();
  transient.eraserTrail = [];
  transient.snapLines = [];
  transient.activePointIndex = null;
  transient.hoverPointIndex = null;
}
