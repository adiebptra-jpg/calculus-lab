// Saving pipeline: autosave after a pause, one save at a time, never losing
// edits typed while a save is running.
import {app, api, msg, status, t, $, apiError} from './context.js';
import {isFromOtherEngine} from '../storage/schema.js';

let saveTimer = null;
let saving = Promise.resolve();

export function scheduleSave() {
  status(msg('status.unsaved'));
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 1000);
}

/** Save now. Saves run one after another; each takes the latest state when it starts. */
export function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  saving = saving.then(async () => {
    const {state} = app;
    if (!state?.dirty) return;
    const snapshot = state.project;
    try {
      const saved = await api.projects.save(snapshot);
      // Keep edits typed while saving: only take the new revision and stamps.
      state.load({...state.project, revision: saved.revision, savedAt: saved.savedAt, engineVersion: saved.engineVersion}, {clean: state.project === snapshot});
      showEngineNotice();
      status(msg(state.dirty ? 'status.unsaved' : 'status.saved'));
    } catch (e) {
      status(msg('status.notSaved', {error: apiError(e)}), true);
    }
  });
  return saving;
}

/** Finish any pending or running save (before switching projects or closing). */
export const flushSave = () => (saveTimer ? saveNow() : saving);

export function showEngineNotice() {
  const p = app.state.project;
  const notice = $('engineNotice');
  notice.hidden = !isFromOtherEngine(p, app.info.engineVersion);
  notice.textContent = t('engine.notice', {saved: p.engineVersion, current: app.info.engineVersion});
}
