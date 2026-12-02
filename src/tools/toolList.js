// Toolbar tools with their keyboard shortcuts (PRD §6.4).

export const TOOLS = [
  { id: 'hand', keys: ['h'], label: 'tool.hand', shortcut: 'H' },
  { id: 'selection', keys: ['v', '1'], label: 'tool.selection', shortcut: 'V / 1' },
  { id: 'rectangle', keys: ['r', '2'], label: 'tool.rectangle', shortcut: 'R / 2' },
  { id: 'diamond', keys: ['d', '3'], label: 'tool.diamond', shortcut: 'D / 3' },
  { id: 'ellipse', keys: ['o', '4'], label: 'tool.ellipse', shortcut: 'O / 4' },
  { id: 'arrow', keys: ['a', '5'], label: 'tool.arrow', shortcut: 'A / 5' },
  { id: 'line', keys: ['l', '6'], label: 'tool.line', shortcut: 'L / 6' },
  { id: 'draw', keys: ['p', '7'], label: 'tool.draw', shortcut: 'P / 7' },
  { id: 'text', keys: ['t', '8'], label: 'tool.text', shortcut: 'T / 8' },
  { id: 'image', keys: ['9'], label: 'tool.image', shortcut: '9' },
  { id: 'eraser', keys: ['e', '0'], label: 'tool.eraser', shortcut: 'E / 0' },
];

export const TOOL_BY_KEY = new Map();
for (const tool of TOOLS) for (const k of tool.keys) TOOL_BY_KEY.set(k, tool.id);

/** Tools that show the properties panel while active. */
export const DRAWING_TOOLS = new Set(['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'draw', 'text']);
