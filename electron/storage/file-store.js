// Local project files for the desktop app. Runs only in the Electron main
// process (Node). One JSON file per project inside `dir`:
//   <id>.json      current version
//   <id>.json.bak  previous valid version (recovery copy)
//   trash/<id>.json  deleted projects, recoverable by hand
// Writes are atomic: write to a temporary file, then rename over the old one.
import {mkdir, readFile, readdir, rename, writeFile, copyFile, stat, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseProject, serializeProject, validateProject, LIMITS} from '../../src/storage/schema.js';

const SAFE_ID = /^[a-z0-9][a-z0-9-]{7,63}$/;

function checkId(id) {
  // The id becomes a file name: never let "../" or similar through.
  if (typeof id !== 'string' || !SAFE_ID.test(id)) throw Error('Invalid project id.');
  return id;
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

export function createFileStore(dir, {now = () => new Date(), newId = () => randomUUID()} = {}) {
  const file = (id) => join(dir, `${checkId(id)}.json`);
  const ready = mkdir(join(dir, 'trash'), {recursive: true});

  async function readValid(path) {
    const raw = await readFile(path, 'utf8');
    return parseProject(raw);
  }

  const store = {
    dir,

    /** Summaries of all readable projects, newest first. Broken files are listed with an error. */
    async list() {
      await ready;
      const names = (await readdir(dir)).filter((n) => n.endsWith('.json'));
      const items = [];
      for (const name of names) {
        const id = name.slice(0, -5);
        if (!SAFE_ID.test(id)) continue;
        try {
          const p = await readValid(join(dir, name));
          items.push({id: p.id, name: p.name, savedAt: p.savedAt, engineVersion: p.engineVersion});
        } catch (e) {
          items.push({id, name: id, error: e.message});
        }
      }
      return items.sort((a, b) => String(b.savedAt ?? '').localeCompare(String(a.savedAt ?? '')));
    },

    /** Load a project; falls back to the .bak copy when the main file is damaged. */
    async load(id) {
      await ready;
      try {
        return {project: await readValid(file(id)), recovered: false};
      } catch (first) {
        if (await exists(file(id) + '.bak')) {
          return {project: await readValid(file(id) + '.bak'), recovered: true, error: first.message};
        }
        throw first;
      }
    },

    /**
     * Save. `project.revision` must equal the revision on disk (the version
     * the editor started from); otherwise another window saved in between and
     * the save is refused instead of silently overwriting.
     * Returns the saved project with revision + 1 and a new savedAt.
     */
    async save(project, {engineVersion}) {
      await ready;
      validateProject(project);
      const path = file(project.id);
      if (await exists(path)) {
        let onDisk = null;
        try {
          onDisk = await readValid(path);
        } catch {
          /* damaged file: allow overwriting, but keep it as .bak below */
        }
        if (onDisk && onDisk.revision !== project.revision) {
          throw Error('This project was changed elsewhere. Export your version before reloading.');
        }
        await copyFile(path, path + '.bak');
      }
      const next = {...project, revision: project.revision + 1, savedAt: now().toISOString(), engineVersion};
      const tmp = `${path}.${process.pid}.tmp`;
      await writeFile(tmp, serializeProject(next), 'utf8');
      await rename(tmp, path);
      return next;
    },

    /** Move a project to trash/ (not permanently deleted). */
    async remove(id) {
      await ready;
      const target = join(dir, 'trash', `${checkId(id)}-${now().getTime()}.json`);
      await rename(file(id), target);
      if (await exists(file(id) + '.bak')) await rm(file(id) + '.bak');
      return {trashed: target};
    },

    /** Text for an export file. */
    async exportText(id) {
      const {project} = await store.load(id);
      return serializeProject(project);
    },

    /**
     * Import a project file as a NEW project: it never replaces an existing
     * one. The imported copy gets a fresh id and revision 0.
     */
    async importText(json, {engineVersion}) {
      await ready;
      if (typeof json !== 'string' || json.length > LIMITS.fileBytes) throw Error('Project file is larger than 2 MB.');
      const incoming = parseProject(json);
      const stamp = now().toISOString();
      const suffix = ' (imported)';
      const copy = {
        ...incoming,
        id: newId(),
        name: (incoming.name.slice(0, LIMITS.name - suffix.length) + suffix),
        createdAt: stamp,
        revision: 0,
      };
      validateProject(copy);
      await writeFile(file(copy.id), serializeProject({...copy, savedAt: stamp, engineVersion: copy.engineVersion}), {flag: 'wx'});
      return {project: copy, importedFromEngine: incoming.engineVersion, currentEngine: engineVersion};
    },
  };
  return store;
}
