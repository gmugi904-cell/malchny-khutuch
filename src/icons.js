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
  herd: `<circle cx="8" cy="8" r="2.2"/><circle cx="16" cy="8" r="2.2"/><path d="M4 19c.8-3 2.6-4.5 4-4.5S11 16 12 16s2.4-1.5 4-1.5S19 16 20 19"/>`
};

export function icon(name) {
  const body = PATHS[name] || PATHS.home;
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}
