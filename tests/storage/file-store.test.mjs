import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFileStore} from '../../electron/storage/file-store.js';
import {createProject, parseProject, serializeProject, isFromOtherEngine, LIMITS} from '../../src/storage/schema.js';

const dir = await mkdtemp(join(tmpdir(), 'calc-lab-'));
let clock = 0, ids = 0;
const store = createFileStore(dir, {now: () => new Date(Date.UTC(2026, 10, 30, 0, 0, clock++)), newId: () => `imported-${String(++ids).padStart(4, '0')}`});

// Create and save.
const p = createProject({name: 'Limits practice', engineVersion: '1.0.0', id: 'project-0001', now: new Date('2026-11-30T00:00:00Z')});
const saved = await store.save(p, {engineVersion: '1.0.0'});
assert.equal(saved.revision, 1);
assert.equal((await store.load('project-0001')).project.name, 'Limits practice');
assert.deepEqual((await store.list()).map((x) => x.id), ['project-0001']);

// Stale revision is refused (another window saved first).
const second = await store.save({...saved, notes: 'v2'}, {engineVersion: '1.0.0'});
await assert.rejects(store.save({...saved, notes: 'stale'}, {engineVersion: '1.0.0'}), /changed elsewhere/);
assert.equal((await store.load('project-0001')).project.notes, 'v2');

// Engine version is stamped on save (DATA-03).
const upgraded = await store.save(second, {engineVersion: '1.1.0'});
assert.equal(upgraded.engineVersion, '1.1.0');
assert.equal(isFromOtherEngine(second, '1.1.0'), true);

// Damaged main file falls back to the .bak copy.
await writeFile(join(dir, 'project-0001.json'), '{ broken', 'utf8');
const rec = await store.load('project-0001');
assert.equal(rec.recovered, true);
assert.equal(rec.project.revision, 2);

// Path traversal through ids is impossible.
await assert.rejects(store.load('../../etc/passwd'), /Invalid project id/);
await assert.rejects(store.remove('..'), /Invalid project id/);

// Import always creates a new project and never overwrites.
const text = serializeProject(upgraded);
const imp = await store.importText(text, {engineVersion: '1.1.0'});
assert.equal(imp.project.id, 'imported-0001');
assert.equal(imp.project.revision, 0);
assert.match(imp.project.name, /\(imported\)$/);
await assert.rejects(store.importText('{"format":"something-else"}', {engineVersion: '1.1.0'}), /Invalid project/);
await assert.rejects(store.importText('x'.repeat(LIMITS.fileBytes + 1), {engineVersion: '1.1.0'}), /2 MB/);
const evil = JSON.parse(text); evil.workspaces.functions.curves[0].expression = 'x'.repeat(LIMITS.expression + 1);
await assert.rejects(store.importText(JSON.stringify(evil), {engineVersion: '1.1.0'}), /longer than/);
await assert.rejects(store.importText(text.replace('"notes"', '"__proto__": {}, "notes"'), {engineVersion: '1.1.0'}), /Invalid project/);

// Delete moves to trash.
await store.remove('imported-0001');
assert.equal((await readdir(join(dir, 'trash'))).length, 1);
assert.ok(!(await store.list()).some((x) => x.id === 'imported-0001'));

// Schema round trip.
assert.deepEqual(parseProject(serializeProject(p)), p);
assert.throws(() => createProject({name: ' ', engineVersion: '1.0.0', id: 'project-0002'}), /must not be empty/);

await rm(dir, {recursive: true, force: true});
console.log('PASS: project files — save/revision guard, engine stamp, .bak recovery, safe ids, import as copy with limits, trash, schema round trip.');
