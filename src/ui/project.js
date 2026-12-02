// Project actions behind the floating menu: open, rename, save, export,
// delete, new, import — plus choosing the project to open at start-up.
import {app, api, $, t, msg, status, apiError} from './context.js';
import {saveNow, flushSave, showEngineNotice} from './save.js';
import {fillAll} from './workspaces.js';

let projectItems = [];

export async function refreshProjectList() {
  projectItems = await api.projects.list();
  updateProjectLabels();
  return projectItems;
}

export function updateProjectLabels() {
  if (!app.state) return;
  const {id, name} = app.state.project;
  $('projectName').textContent = name;
  $('footer').textContent = `${t('footer.local')}   /   ${name}`;
  document.title = `${name} — Calculus Lab`;
  app.fileMenu?.update({items: projectItems, id, name});
}

/** Fill the form from the open project (used after any project switch). */
export function showProject() {
  fillAll();
  showEngineNotice();
  updateProjectLabels();
}

export async function openProject(id) {
  await flushSave();
  try {
    const {project, recovered} = await api.projects.load(id);
    app.state.load(project);
    showProject();
    status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
  } catch (e) {
    status(msg('status.openFailed', {error: apiError(e)}), true);
  }
}

export const menuActions = {
  onOpen: (id) => openProject(id),
  async onRename(name) {
    app.state.set('name', name.slice(0, 120));
    updateProjectLabels();
    await saveNow();
    await refreshProjectList();
  },
  onSave: () => saveNow(),
  async onExport() {
    await flushSave();
    const r = await api.projects.exportFile(app.state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.error) status(msg('status.exportFailed', {error: r.error}), true);
    else status(msg(r.cancelled ? 'status.exportCancelled' : 'status.exported'));
  },
  async onDelete() {
    await flushSave();
    const r = await api.projects.remove(app.state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.cancelled) return;
    if (r.error) return status(r.error, true);
    const items = await refreshProjectList();
    const next = items.find((p) => !p.error);
    if (next) await openProject(next.id);
    else { const p = await api.projects.create(t('project.first')); await refreshProjectList(); await openProject(p.id); }
    status(msg('status.trashed'));
  },
  async onNew() {
    await flushSave();
    const p = await api.projects.create(t('project.new', {date: new Date().toLocaleDateString(app.translator.language)}));
    await refreshProjectList();
    await openProject(p.id);
  },
  async onImport() {
    const r = await api.projects.importFile().catch((e) => ({error: apiError(e)}));
    if (r.error) return status(msg('status.importRefused', {error: r.error}), true);
    if (r.cancelled) return;
    await refreshProjectList();
    await openProject(r.project.id);
    status(msg('status.imported'));
  },
};

/**
 * Open the newest readable project. If none can be opened (all files damaged
 * and without a usable .bak), start a new project instead of stopping.
 * Damaged files are left untouched in the projects folder.
 */
export async function openFirstProject() {
  let items = await api.projects.list();
  if (!items.length) {
    await api.projects.create(t('project.first'));
    items = await api.projects.list();
  }
  for (const item of items) {
    try {
      return {...(await api.projects.load(item.id)), fresh: false};
    } catch {
      /* try the next one */
    }
  }
  const created = await api.projects.create(t('project.first'));
  return {project: created, recovered: false, fresh: true};
}
