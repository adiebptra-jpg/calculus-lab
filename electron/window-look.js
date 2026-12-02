// How the window looks behind the page: the Windows acrylic material (the
// user's desktop wallpaper, blurred by the system) or our own painted backdrop.
// Pure functions, so they are tested without Electron (tests/app/window-look.test.mjs).

export const THEMES = ['day', 'night'];
export const BACKDROPS = ['desktop', 'app'];

/** Colour behind the page when we paint the backdrop ourselves. */
const PAINTED = {day: '#d9cfc4', night: '#0b1016'};

/**
 * Windows 11 22H2 (build 22621) is the first version with the acrylic
 * system backdrop. os.release() on Windows looks like "10.0.22631".
 */
export function acrylicSupported(platform, release) {
  if (platform !== 'win32') return false;
  const build = Number(String(release ?? '').split('.')[2]);
  return Number.isInteger(build) && build >= 22621;
}

/** Accept only known values; anything else falls back to the defaults. */
export function normaliseLook(look) {
  const theme = THEMES.includes(look?.theme) ? look.theme : 'night';
  const backdrop = BACKDROPS.includes(look?.backdrop) ? look.backdrop : 'desktop';
  return {theme, backdrop};
}

/**
 * What the main process should apply to the window.
 * - material:        'acrylic' shows the blurred desktop, 'none' turns it off
 * - backgroundColor: transparent under acrylic, otherwise our painted colour
 * - themeSource:     tints the acrylic light or dark to match the theme
 * - acrylic:         true when the desktop really shows through
 */
export function windowLook(look, supported) {
  const {theme, backdrop} = normaliseLook(look);
  const acrylic = Boolean(supported) && backdrop === 'desktop';
  return {
    material: acrylic ? 'acrylic' : 'none',
    backgroundColor: acrylic ? '#00000000' : PAINTED[theme],
    themeSource: theme === 'day' ? 'light' : 'dark',
    acrylic,
  };
}

/** The only window actions the UI may ask for (custom title-bar buttons). */
export const WINDOW_ACTIONS = ['close', 'minimize', 'maximize'];
export const isWindowAction = (action) => WINDOW_ACTIONS.includes(action);

/**
 * On Windows the native title bar is hidden and the UI draws its own
 * close / minimise / maximise buttons in the glass toolbar.
 */
export const customFrame = (platform) => platform === 'win32';
