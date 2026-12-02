// Simple, consistent line icons (24x24, stroke = currentColor).

const Svg = ({ children, size = 20, ...rest }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

export const Icons = {
  lock: (p) => <Svg {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>,
  unlock: (p) => <Svg {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.7-1.5" /></Svg>,
  hand: (p) => (
    <Svg {...p}>
      <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M11 11.5v-7a1.5 1.5 0 0 1 3 0V12" />
      <path d="M14 6.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L4.3 15a1.6 1.6 0 0 1 2.4-2.1L8 14.5" />
    </Svg>
  ),
  selection: (p) => <Svg {...p}><path d="M6 3l12 9.5-5.5 1 3.2 6.2-2.3 1.2-3.2-6.3L6 19z" /></Svg>,
  rectangle: (p) => <Svg {...p}><rect x="4" y="5" width="16" height="14" rx="2.5" /></Svg>,
  diamond: (p) => <Svg {...p}><path d="M12 3.5l8.5 8.5-8.5 8.5L3.5 12z" /></Svg>,
  ellipse: (p) => <Svg {...p}><circle cx="12" cy="12" r="8.5" /></Svg>,
  arrow: (p) => <Svg {...p}><path d="M5 19L19 5" /><path d="M10 5h9v9" /></Svg>,
  line: (p) => <Svg {...p}><path d="M5 19L19 5" /></Svg>,
  draw: (p) => <Svg {...p}><path d="M4 20l1.2-4.4L16 4.8a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.4 18.8z" /><path d="M14 7l3 3" /></Svg>,
  text: (p) => <Svg {...p}><path d="M5 6V4.5h14V6" /><path d="M12 4.5v15" /><path d="M9 19.5h6" /></Svg>,
  image: (p) => <Svg {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M20.5 16l-5-5-9 8.5" /></Svg>,
  eraser: (p) => <Svg {...p}><path d="M8.5 20H20" /><path d="M5.3 15.8l9.5-9.5a2 2 0 0 1 2.8 0l2.1 2.1a2 2 0 0 1 0 2.8L12 18.9a3.6 3.6 0 0 1-5 0l-1.7-1.7a1 1 0 0 1 0-1.4z" /><path d="M9.5 11.5l5 5" /></Svg>,
  menu: (p) => <Svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>,
  undo: (p) => <Svg {...p}><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>,
  redo: (p) => <Svg {...p}><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></Svg>,
  plus: (p) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>,
  minus: (p) => <Svg {...p}><path d="M5 12h14" /></Svg>,
  help: (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.5" /><path d="M12 17.2v.1" /></Svg>,
  fit: (p) => <Svg {...p}><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></Svg>,
  folder: (p) => <Svg {...p}><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></Svg>,
  drawings: (p) => <Svg {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></Svg>,
  save: (p) => <Svg {...p}><path d="M12 4v11" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M4.5 17v1.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V17" /></Svg>,
  export: (p) => <Svg {...p}><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M7 15l3.5-3.5 2.5 2.5 2-2 2 2" /><circle cx="15.5" cy="9" r="1.2" /></Svg>,
  copy: (p) => <Svg {...p}><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></Svg>,
  trash: (p) => <Svg {...p}><path d="M4.5 7h15" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /><path d="M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" /><path d="M10 11v6M14 11v6" /></Svg>,
  filePlus: (p) => <Svg {...p}><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10z" /><path d="M14 3.5v5h5" /><path d="M12 11.5v6M9 14.5h6" /></Svg>,
  moon: (p) => <Svg {...p}><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" /></Svg>,
  sun: (p) => <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></Svg>,
  globe: (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" /></Svg>,
  grid: (p) => <Svg {...p}><circle cx="6" cy="6" r=".9" fill="currentColor" /><circle cx="12" cy="6" r=".9" fill="currentColor" /><circle cx="18" cy="6" r=".9" fill="currentColor" /><circle cx="6" cy="12" r=".9" fill="currentColor" /><circle cx="12" cy="12" r=".9" fill="currentColor" /><circle cx="18" cy="12" r=".9" fill="currentColor" /><circle cx="6" cy="18" r=".9" fill="currentColor" /><circle cx="12" cy="18" r=".9" fill="currentColor" /><circle cx="18" cy="18" r=".9" fill="currentColor" /></Svg>,
  close: (p) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>,
  search: (p) => <Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4" /></Svg>,
  more: (p) => <Svg {...p}><circle cx="5.5" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18.5" cy="12" r="1" fill="currentColor" /></Svg>,
  edit: (p) => <Svg {...p}><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z" /></Svg>,
  palette: (p) => <Svg {...p}><path d="M12 3.5a8.5 8.5 0 0 0 0 17c1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2a1.6 1.6 0 0 1 1.2-2.7h2a4.2 4.2 0 0 0 4.2-4.2C20.5 6.9 16.7 3.5 12 3.5z" /><circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10.5" cy="7.5" r="1" fill="currentColor" /><circle cx="15" cy="7.5" r="1" fill="currentColor" /></Svg>,
  trashClear: (p) => <Svg {...p}><path d="M4.5 7h15" /><path d="M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /></Svg>,
  group: (p) => <Svg {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="3 2.5" /><rect x="7" y="7" width="5" height="5" rx="1" /><rect x="12" y="12" width="5" height="5" rx="1" /></Svg>,
  ungroup: (p) => <Svg {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /><path d="M15 6h3v3M9 18H6v-3" strokeDasharray="2 2" /></Svg>,
  toBack: (p) => <Svg {...p}><path d="M12 4v12" /><path d="M7.5 11.5L12 16l4.5-4.5" /><path d="M5 20h14" /></Svg>,
  backward: (p) => <Svg {...p}><path d="M12 5v12" /><path d="M7.5 12.5L12 17l4.5-4.5" /></Svg>,
  forward: (p) => <Svg {...p}><path d="M12 19V7" /><path d="M7.5 11.5L12 7l4.5 4.5" /></Svg>,
  toFront: (p) => <Svg {...p}><path d="M12 20V8" /><path d="M7.5 12.5L12 8l4.5 4.5" /><path d="M5 4h14" /></Svg>,
  alignLeft: (p) => <Svg {...p}><path d="M4 6h16M4 10h10M4 14h16M4 18h10" /></Svg>,
  alignCenter: (p) => <Svg {...p}><path d="M4 6h16M7 10h10M4 14h16M7 18h10" /></Svg>,
  alignRight: (p) => <Svg {...p}><path d="M4 6h16M10 10h10M4 14h16M10 18h10" /></Svg>,
  check: (p) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>,
  chevronDown: (p) => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>,
  sliders: (p) => <Svg {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Svg>,
};

export function Icon({ name, ...rest }) {
  const C = Icons[name];
  return C ? <C {...rest} /> : null;
}
