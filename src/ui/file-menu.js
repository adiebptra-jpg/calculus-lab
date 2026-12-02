// Floating project menu, like iPhone AssistiveTouch: one round button that
// can be dragged anywhere and glides to the nearest side. Tapping it opens:
//   [Project name ▸]  → list of projects to switch to + rename
//   Save · Export · Delete
//   [File ▸]          → New project · Import project
//   Background: Desktop / Calculus Lab (the window backdrop)
// Positioning maths lives in src/app/floating.js (tested without a window).
// No innerHTML: every text is set with textContent.
import {isDrag, snapToEdge, clampPosition, toFraction, fromFraction, menuPlacement} from '../app/floating.js';

const SIZE = {width: 56, height: 56};

export function createFileMenu(host, actions) {
  const {t, prefs} = actions;
  let projects = [];
  let currentId = null;
  let currentName = '';
  let open = false;
  let openSub = null; // 'projects' | 'file' | null
  let position = null;

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'fab';
  fab.textContent = '☰';
  fab.setAttribute('aria-haspopup', 'menu');
  fab.setAttribute('aria-expanded', 'false');
  const menu = document.createElement('div');
  menu.className = 'fab-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  host.append(fab, menu);

  // ---------------------------------------------------------- position
  const viewport = () => ({width: window.innerWidth, height: window.innerHeight});
  function place(pos) {
    position = pos;
    fab.style.left = `${pos.x}px`;
    fab.style.top = `${pos.y}px`;
    if (open) placeMenu();
  }
  function loadPosition() {
    let saved = null;
    try { saved = JSON.parse(prefs.get('fab', 'null')); } catch { /* ignore */ }
    place(fromFraction(saved, SIZE, viewport()));
  }
  window.addEventListener('resize', () => place(snapToEdge(position, SIZE, viewport())));

  // ---------------------------------------------------------- drag vs tap
  let press = null;
  let suppressClick = false;
  fab.addEventListener('pointerdown', (e) => {
    press = {start: {x: e.clientX, y: e.clientY}, origin: {...position}, dragging: false};
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', (e) => {
    if (!press) return;
    const now = {x: e.clientX, y: e.clientY};
    if (!press.dragging && isDrag(press.start, now)) {
      press.dragging = true;
      fab.classList.add('dragging');
      close();
    }
    if (press.dragging) {
      place(clampPosition({x: press.origin.x + now.x - press.start.x, y: press.origin.y + now.y - press.start.y}, SIZE, viewport()));
    }
  });
  fab.addEventListener('pointerup', () => {
    if (press?.dragging) {
      fab.classList.remove('dragging');
      place(snapToEdge(position, SIZE, viewport()));
      prefs.set('fab', JSON.stringify(toFraction(position, viewport())));
      suppressClick = true; // the click that follows a drag must not open the menu
    }
    press = null;
  });
  fab.addEventListener('pointercancel', () => {
    fab.classList.remove('dragging');
    press = null;
  });
  fab.addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return; }
    open ? close() : show();
  });

  // ---------------------------------------------------------- open / close
  function placeMenu() {
    const box = {width: menu.offsetWidth || 260, height: menu.offsetHeight || 300};
    const at = menuPlacement({...position, ...SIZE}, box, viewport());
    menu.style.left = `${at.x}px`;
    menu.style.top = `${at.y}px`;
  }
  function show() {
    open = true;
    render();
    menu.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    fab.setAttribute('aria-label', t('menu.close'));
    placeMenu();
    menu.querySelector('button')?.focus();
  }
  function close({focus = false} = {}) {
    if (!open) return;
    open = false;
    openSub = null;
    menu.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', t('menu.open'));
    if (focus) fab.focus();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close({focus: true}); });
  document.addEventListener('pointerdown', (e) => {
    if (open && !menu.contains(e.target) && !fab.contains(e.target)) close();
  });

  // ---------------------------------------------------------- content
  function item(label, onClick, className = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.className = className;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }
  const separator = () => Object.assign(document.createElement('div'), {className: 'menu-sep'});
  const run = (fn) => () => { close({focus: true}); fn(); };

  function render() {
    const parts = [];
    // Project name → switch projects / rename
    const name = item('', () => { openSub = openSub === 'projects' ? null : 'projects'; render(); placeMenu(); }, 'menu-name');
    name.append(Object.assign(document.createElement('span'), {textContent: currentName}), Object.assign(document.createElement('span'), {textContent: openSub === 'projects' ? '▾' : '▸'}));
    name.setAttribute('aria-expanded', String(openSub === 'projects'));
    parts.push(name);
    if (openSub === 'projects') {
      const sub = document.createElement('div');
      sub.className = 'menu-sub';
      for (const p of projects) {
        const label = p.id === currentId ? `${p.name} ${t('menu.current')}` : p.error ? t('project.damaged', {name: p.name}) : p.name;
        const b = item(label, run(() => actions.onOpen(p.id)));
        b.disabled = p.id === currentId;
        sub.append(b);
      }
      const form = document.createElement('form');
      form.className = 'rename';
      const input = Object.assign(document.createElement('input'), {value: currentName, maxLength: 120});
      input.setAttribute('aria-label', t('menu.renameLabel'));
      const ok = Object.assign(document.createElement('button'), {type: 'submit', textContent: t('menu.rename')});
      form.append(input, ok);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const next = input.value.trim();
        if (next) run(() => actions.onRename(next))();
      });
      sub.append(form);
      parts.push(sub);
    }
    parts.push(separator());
    parts.push(item(t('menu.save'), run(actions.onSave)));
    parts.push(item(t('menu.export'), run(actions.onExport)));
    parts.push(item(t('menu.delete'), run(actions.onDelete), 'danger'));
    parts.push(separator());
    // File → New / Import
    const file = item(`${t('menu.file')} ${openSub === 'file' ? '▾' : '▸'}`, () => { openSub = openSub === 'file' ? null : 'file'; render(); placeMenu(); });
    file.setAttribute('aria-expanded', String(openSub === 'file'));
    parts.push(file);
    if (openSub === 'file') {
      const sub = document.createElement('div');
      sub.className = 'menu-sub';
      sub.append(item(t('menu.new'), run(actions.onNew)), item(t('menu.import'), run(actions.onImport)));
      parts.push(sub);
    }
    // Window backdrop: the blurred desktop (Windows 11 22H2+) or our own.
    parts.push(separator());
    const {current, supported} = actions.backdrop();
    const shown = supported ? current : 'app';
    const next = shown === 'desktop' ? 'app' : 'desktop';
    const backdrop = item(`${t('menu.backdrop')}: ${t(`menu.backdrop.${shown}`)}`, () => { actions.onBackdrop(next); render(); });
    backdrop.disabled = !supported;
    parts.push(backdrop);
    if (!supported) parts.push(Object.assign(document.createElement('p'), {className: 'menu-note', textContent: t('menu.backdrop.unsupported')}));
    const focused = document.activeElement && menu.contains(document.activeElement) ? [...menu.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    menu.replaceChildren(...parts);
    if (focused >= 0) menu.querySelectorAll('button')[focused]?.focus();
  }

  loadPosition();
  return {
    /** Update the project list, the open project and the language. */
    update({items, id, name} = {}) {
      if (items) projects = items;
      if (id !== undefined) currentId = id;
      if (name !== undefined) currentName = name;
      fab.setAttribute('aria-label', t(open ? 'menu.close' : 'menu.open'));
      fab.title = t('menu.hint');
      if (open) { render(); placeMenu(); }
    },
    close,
  };
}
