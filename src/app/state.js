// Single source of truth for the open project in the renderer. Every change
// goes through `update`, which marks the project dirty and notifies the UI.
export function createState(project) {
  let current = project;
  let dirty = false;
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn(current, dirty));
  return {
    get project() { return current; },
    get dirty() { return dirty; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Replace the whole project (open, create, after save). */
    load(next, {clean = true} = {}) { current = next; dirty = !clean; notify(); },
    /** Change one workspace with a function that returns its new state. */
    update(workspace, change) {
      current = {...current, workspaces: {...current.workspaces, [workspace]: change(structuredClone(current.workspaces[workspace]))}};
      dirty = true;
      notify();
    },
    set(field, value) { current = {...current, [field]: value}; dirty = true; notify(); },
  };
}
