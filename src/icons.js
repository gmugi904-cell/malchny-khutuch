const PATHS = {
  health: `<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>`,
  climate: `<path d="M7 16h10a4 4 0 0 0 .4-8 5 5 0 0 0-9.6 1.5A3.5 3.5 0 0 0 7 16z"/><path d="M8 19v1.5M12 19v1.5M16 19v1.5"/>`,
  pasture: `<path d="M3 18h18"/><path d="M4 18c2-6 4-6 6 0 2-7 4-7 6 0 1.4-4 3-4 5 0"/>`,
  market: `<path d="M4 8h16l-1.2 11H5.2L4 8z"/><path d="M8 8a4 4 0 0 1 8 0"/>`,
  law: `<path d="M12 3l8 3.5v5.5c0 4.8-3.4 7.4-8 8.5-4.6-1.1-8-3.7-8-8.5V6.5L12 3z"/>`,
  breeding: `<path d="M12 20s-6.5-4-6.5-9a3.6 3.6 0 0 1 6.5-2 3.6 3.6 0 0 1 6.5 2c0 5-6.5 9-6.5 9z"/>`,
  finance: `<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>`,
  home: `<path d="M4 11.5 12 4l8 7.5"/><path d="M7 10.5V20h10v-9.5"/>`,
  search: `<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>`,
  key: `<circle cx="8" cy="15" r="4"/><path d="M11.5 15H20l1.5-1.5L20 12"/>`,
  doc: `<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>`,
  bulb: `<path d="M9 18h6M10 21h4"/><path d="M8 14a5 5 0 1 1 8 0c-.8.8-1.5 1.6-1.5 3h-5c0-1.4-.7-2.2-1.5-3z"/>`,
  leaf: `<path d="M5 19c8 0 14-8 14-14-6 0-14 6-14 14z"/><path d="M5 19c4-4 8-6 12-6"/>`,
  wind: `<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>`,
  drop: `<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>`,
  snow: `<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>`,
  alert: `<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18v.5"/>`,
  menu: `<path d="M4 7h16M4 12h16M4 17h16"/>`,
  close: `<path d="M6 6l12 12M18 6 6 18"/>`,
  refresh: `<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>`,
  pin: `<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>`,
  clip: `<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3h6v2M9 11h6M9 15h4"/>`,
  arrow: `<path d="M12 21V4M5 11l7-7 7 7"/>`,
  fiber: `<path d="M4 8c3-3 5 3 8 0s5-3 8 0M4 13c3-3 5 3 8 0s5-3 8 0M4 18c3-3 5 3 8 0s5-3 8 0"/>`,
  sheep: `<path d="M6.5 16a3 3 0 0 1-.4-5.9A3.8 3.8 0 0 1 13 8a3.6 3.6 0 0 1 5 2.6A3 3 0 0 1 17.5 16z"/><path d="M8.5 16v4M15 16v4"/><circle cx="20" cy="9" r="1.3"/>`,
  goat: `<path d="M8 3.5c-.4 2.6.6 4 1.4 5.5M16 3.5c.4 2.6-.6 4-1.4 5.5"/><path d="M8.7 9h6.6l-1 6.5c-.3 2-1 3-2.3 3.5-1.3-.5-2-1.5-2.3-3.5z"/><path d="M10 21h4"/>`,
  cow: `<path d="M2.5 6c.2 3 2 4.2 4.5 4.2M21.5 6c-.2 3-2 4.2-4.5 4.2"/><path d="M7 8.5h10l1.2 6c0 3.2-2.7 5.5-6.2 5.5s-6.2-2.3-6.2-5.5z"/><path d="M9.5 16.5h5"/>`,
  meat: `<path d="M5 12c0-5 5-8 9-7s7 5 5 9-6 6-10 5-4-4-4-7z"/><circle cx="14" cy="11" r="2.2"/>`,
  herd: `<circle cx="8" cy="8" r="2.2"/><circle cx="16" cy="8" r="2.2"/><path d="M4 19c.8-3 2.6-4.5 4-4.5S11 16 12 16s2.4-1.5 4-1.5S19 16 20 19"/>`
};

export function icon(name) {
  const body = PATHS[name] || PATHS.home;
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}
