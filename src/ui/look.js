// Theme (day / night) and backdrop (the desktop wallpaper or our own painted
// one), plus the glass switch in the toolbar. The window itself is changed by
// the main process (electron/window-look.js); this file asks and mirrors the
// answer on <html data-theme data-backdrop>, which styles.css reads.
import {api, $, t, prefs, el, svgEl, fill} from './context.js';

const root = document.documentElement;

export const look = {
  theme: prefs.get('theme', 'night') === 'day' ? 'day' : 'night',
  backdrop: prefs.get('backdrop', 'desktop') === 'app' ? 'app' : 'desktop',
  acrylic: false, // true while the desktop really shows through the window
  supported: false, // Windows 11 22H2 or newer (reported by the main process)
};

/** Sun or moon, drawn as SVG nodes (no innerHTML). Colour comes from CSS. */
function icon(theme) {
  const svg = svgEl('svg', {viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true', class: 'look-icon'});
  if (theme === 'day') {
    svg.append(
      svgEl('circle', {cx: 10, cy: 10, r: 3.6}),
      svgEl('path', {d: 'M10 1.8v2.2M10 16v2.2M1.8 10h2.2M16 10h2.2M4.2 4.2l1.55 1.55M14.25 14.25l1.55 1.55M4.2 15.8l1.55-1.55M14.25 5.75l1.55-1.55'}),
    );
  } else {
    svg.append(
      svgEl('path', {d: 'M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2z'}),
      svgEl('path', {class: 'star', d: 'M14.6 3.2l.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55z'}),
    );
  }
  return svg;
}

/** Labels of the toolbar switch (also called after a language change). */
export function relabelLook() {
  const toggle = $('themeToggle');
  const next = look.theme === 'night' ? 'day' : 'night';
  toggle.setAttribute('aria-label', t('bar.themeAria', {mode: t(`bar.theme.${next}`)}));
  toggle.setAttribute('aria-pressed', String(look.theme === 'night'));
  toggle.title = t(`bar.theme.${look.theme}`);
}

/** Ask the main process for the window backdrop; paint our own until it confirms. */
async function applyWindow() {
  root.dataset.backdrop = look.acrylic ? 'desktop' : 'app';
  if (!api?.setLook) return;
  try {
    look.acrylic = (await api.setLook({theme: look.theme, backdrop: look.backdrop})).acrylic === true;
  } catch {
    look.acrylic = false;
  }
  root.dataset.backdrop = look.acrylic ? 'desktop' : 'app';
}

/** Apply the current look everywhere. `redraw` repaints canvases that read colours. */
export function applyLook(redraw) {
  root.dataset.theme = look.theme;
  fill($('themeToggle'), el('span', {class: 'knob'}, icon(look.theme)));
  relabelLook();
  redraw?.();
  return applyWindow();
}

export function toggleTheme(redraw) {
  look.theme = look.theme === 'night' ? 'day' : 'night';
  prefs.set('theme', look.theme);
  return applyLook(redraw);
}

export function setBackdrop(backdrop) {
  if (backdrop !== 'desktop' && backdrop !== 'app') return Promise.resolve();
  look.backdrop = backdrop;
  prefs.set('backdrop', backdrop);
  return applyWindow();
}

/** Remember whether this Windows can show the desktop through the window. */
export function initLook(info) {
  look.supported = info?.acrylic === true;
}
