// Entry point of the UI (bundled into dist/renderer.js).
// It only starts things and wires the parts that belong to no workspace:
// tabs, notes, language, theme, keyboard shortcuts and closing.
//
//   context.js     DOM helpers, preferences, translation, shared app state
//   save.js        autosave pipeline
//   project.js     project actions (floating menu) and start-up project
//   workspaces.js  the four views behind one interface
//   views/*.js     one file per workspace
//   file-menu.js   the floating AssistiveTouch-style menu
//   look.js        theme, backdrop and the toolbar switch
//
// All maths lives in src/core, all file access in electron/, all texts in src/app/i18n.
import {app, api, $, t, msg, prefs, status, apiError, el} from './context.js';
import {createState} from '../app/state.js';
import {createTranslator, LANGUAGES} from '../app/i18n/index.js';
import {scheduleSave, saveNow, flushSave} from './save.js';
import {views, showWorkspace, relabelAll, wireAll} from './workspaces.js';
import {menuActions, openFirstProject, refreshProjectList, showProject, updateProjectLabels} from './project.js';
import {createFileMenu} from './file-menu.js';
import {refreshSegments, toggleKeypad} from './parts.js';
import {look, applyLook, toggleTheme, setBackdrop, initLook, relabelLook} from './look.js';

/** Canvases read colours from CSS, so they repaint after a theme change. */
const redraw = () => app.state && views.functions.draw();

/** Write every visible text in the current language. */
function applyLanguage() {
  document.documentElement.lang = app.translator.language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  for (const node of document.querySelectorAll('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
  relabelLook();
  // Versions and the projects folder stay one hover away, as in the Figma footer.
  if (app.info) $('footer').title = t('footer', {app: app.info.appVersion, engine: app.info.engineVersion, dir: app.info.projectsDir});
  if (app.lastStatus) status(app.lastStatus.message, app.lastStatus.isError);
  relabelAll();
  refreshSegments();
  updateProjectLabels();
}

function wire() {
  wireAll();
  for (const tab of document.querySelectorAll('[data-workspace]')) {
    tab.addEventListener('click', () => {
      app.state.set('activeWorkspace', tab.dataset.workspace);
      scheduleSave();
      showWorkspace(tab.dataset.workspace);
    });
  }
  for (const b of document.querySelectorAll('.keypad-toggle')) b.addEventListener('click', () => toggleKeypad(b));
  $('notes').addEventListener('input', (e) => { app.state.set('notes', e.target.value); scheduleSave(); });
  // Project notes live behind a footer button, so the three panels keep the whole screen.
  $('notesToggle').addEventListener('click', () => {
    const open = $('notesBox').hidden;
    $('notesBox').hidden = !open;
    $('notesToggle').setAttribute('aria-expanded', String(open));
    if (open) $('notes').focus();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); }
  });
  // Closing: the main process asks first, so the last edits are saved (no data loss).
  api.onFlushRequest?.(async () => {
    await flushSave();
    api.flushed();
  });
  $('languageToggle').addEventListener('click', () => {
    const next = LANGUAGES.find((l) => l !== app.translator.language);
    app.translator = createTranslator(next);
    prefs.set('language', next);
    applyLanguage();
  });
  $('themeToggle').addEventListener('click', () => toggleTheme(redraw));
}

async function start() {
  applyLook(redraw);
  applyLanguage();
  if (!api) {
    document.body.textContent = t('start.needElectron');
    return;
  }
  app.info = await api.info();
  initLook(app.info);
  if (app.info.customFrame) {
    // Our own close / minimise / maximise; the toolbar becomes the drag handle
    // (Windows itself maximises on a double-click there and keeps Aero Snap).
    document.documentElement.classList.add('custom-frame');
    $('windowControls').hidden = false;
    for (const b of $('windowControls').querySelectorAll('[data-action]')) b.addEventListener('click', () => api.windowControl(b.dataset.action).catch(() => {}));
  }
  const {project, recovered, fresh} = await openFirstProject();
  app.state = createState(project);
  app.fileMenu = createFileMenu($('fileMenu'), {
    t, prefs, ...menuActions,
    backdrop: () => ({current: look.backdrop, supported: look.supported}),
    onBackdrop: (next) => setBackdrop(next),
  });
  wire();
  await refreshProjectList();
  applyLanguage();
  showProject();
  if (fresh) status(msg('status.freshStart'), true);
  else status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
}

start().catch((e) => {
  document.body.prepend(el('p', {class: 'notice', textContent: t('start.failed', {error: apiError(e)})}));
});
