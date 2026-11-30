// Electron main process: owns the window, the menu and every file operation.
// The renderer (the UI) never touches files directly; it can only call the
// narrow API in preload.cjs, and every argument is checked again here.
import {app, BrowserWindow, ipcMain, dialog, session, Menu} from 'electron';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {readFile, writeFile} from 'node:fs/promises';
import {createFileStore} from './storage/file-store.js';
import {createProject, validateProject, LIMITS} from '../src/storage/schema.js';
import {ENGINE_VERSION} from '../src/core/version.js';

const here = dirname(fileURLToPath(import.meta.url));
let store;
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'Calculus Lab',
    backgroundColor: '#111315',
    webPreferences: {
      preload: join(here, 'preload.cjs'),
      contextIsolation: true, // UI code cannot reach Electron/Node internals
      sandbox: true, // renderer runs with OS-level sandboxing
      nodeIntegration: false, // no require() in the UI
      webSecurity: true,
      spellcheck: false,
    },
  });
  mainWindow.loadFile(join(here, '..', 'dist', 'index.html'));
}

// ---- Security: no navigation, no new windows, no permissions -------------
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({action: 'deny'}));
  contents.on('will-navigate', (event) => event.preventDefault());
  contents.on('will-attach-webview', (event) => event.preventDefault());
});

// ---- IPC: the only doors between UI and disk -------------------------------
const isId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{7,63}$/.test(v);
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    // Only our own window, loaded from our own files, may call in.
    if (event.senderFrame?.url && !event.senderFrame.url.startsWith('file://')) throw Error('Refused.');
    return fn(...args);
  });
}

function registerIpc() {
  handle('app:info', () => ({engineVersion: ENGINE_VERSION, appVersion: app.getVersion(), projectsDir: store.dir}));
  handle('projects:list', () => store.list());
  handle('projects:load', (id) => {
    if (!isId(id)) throw Error('Invalid project id.');
    return store.load(id);
  });
  handle('projects:create', async (name) => {
    const clean = typeof name === 'string' && name.trim() ? name.trim().slice(0, LIMITS.name) : 'Untitled project';
    const project = createProject({name: clean, engineVersion: ENGINE_VERSION});
    return store.save({...project, revision: 0}, {engineVersion: ENGINE_VERSION});
  });
  handle('projects:save', (project) => store.save(validateProject(project), {engineVersion: ENGINE_VERSION}));
  handle('projects:remove', async (id) => {
    if (!isId(id)) throw Error('Invalid project id.');
    // The confirmation lives here, so UI code cannot skip it.
    const {response} = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Move to trash', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: 'Move this project to the trash folder?',
      detail: 'It can be restored by hand from the trash folder inside the projects folder.',
    });
    if (response !== 0) return {cancelled: true};
    return store.remove(id);
  });
  handle('projects:export', async (id) => {
    if (!isId(id)) throw Error('Invalid project id.');
    const text = await store.exportText(id);
    const {canceled, filePath} = await dialog.showSaveDialog(mainWindow, {
      title: 'Export project',
      defaultPath: `${JSON.parse(text).name.replace(/[^\w\- ]+/g, '_')}.calclab.json`,
      filters: [{name: 'Calculus Lab project', extensions: ['json']}],
    });
    if (canceled || !filePath) return {cancelled: true};
    await writeFile(filePath, text, 'utf8');
    return {path: filePath};
  });
  handle('projects:import', async () => {
    const {canceled, filePaths} = await dialog.showOpenDialog(mainWindow, {
      title: 'Import project',
      properties: ['openFile'],
      filters: [{name: 'Calculus Lab project', extensions: ['json']}],
    });
    if (canceled || !filePaths[0]) return {cancelled: true};
    const text = await readFile(filePaths[0], 'utf8');
    return store.importText(text, {engineVersion: ENGINE_VERSION});
  });
}

app.whenReady().then(() => {
  // No camera, microphone, notifications, geolocation… for anyone.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  store = createFileStore(join(app.getPath('userData'), 'projects'));
  registerIpc();
  if (app.isPackaged) Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
