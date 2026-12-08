// Electron main process: owns the window, the menu and every file operation.
// The renderer (the UI) never touches files directly; it can only call the
// narrow API in preload.cjs, and every argument is checked again here.
import {app, BrowserWindow, ipcMain, dialog, session, Menu, nativeTheme} from 'electron';
import {fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {readFile, writeFile, stat} from 'node:fs/promises';
import {release} from 'node:os';
import {createFileStore} from './storage/file-store.js';
import {acrylicSupported, windowLook, isWindowAction, customFrame} from './window-look.js';
import {createProject, validateProject, LIMITS} from '../src/storage/schema.js';
import {ENGINE_VERSION} from '../src/core/version.js';

const here = dirname(fileURLToPath(import.meta.url));
const pagePath = join(here, '..', 'dist', 'index.html');
/** True only for our own bundled page (file URL compared as a normalised path). */
function isOurPage(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'file:') return false;
    const a = resolve(fileURLToPath(parsed)), b = resolve(pagePath);
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
  } catch {
    return false;
  }
}
let store;
let mainWindow;
let allowClose = false;
let closeTimer = null;
// The blurred desktop behind the window needs Windows 11 22H2 or newer.
const ACRYLIC = acrylicSupported(process.platform, release());
// Windows: no native title bar; the UI draws its own buttons (see window:control).
const CUSTOM_FRAME = customFrame(process.platform);

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'Calculus Lab',
    icon: join(here, 'assets', 'icon.ico'),
    // Start with the default look (night, desktop backdrop); the UI sends the
    // viewer's own choice through window:look as soon as it has loaded.
    transparent: true,
    backgroundColor: '#00000000',
    ...(CUSTOM_FRAME ? {titleBarStyle: 'hidden'} : {}),
    autoHideMenuBar: true, // the menu (with DevTools) still opens with Alt
    webPreferences: {
      preload: join(here, 'preload.cjs'),
      contextIsolation: true, // UI code cannot reach Electron/Node internals
      sandbox: true, // renderer runs with OS-level sandboxing
      nodeIntegration: false, // no require() in the UI
      webSecurity: true,
      spellcheck: false,
    },
  });
  mainWindow.loadFile(pagePath);

  // Closing: ask the UI to finish saving first, so the last edits are never
  // lost. If the UI does not answer within 3 s, close anyway.
  mainWindow.on('close', (event) => {
    if (allowClose) return;
    event.preventDefault();
    if (closeTimer) return; // already waiting for the UI
    mainWindow.webContents.send('app:flush');
    closeTimer = setTimeout(() => {
      allowClose = true;
      mainWindow?.close();
    }, 3000);
  });
  mainWindow.on('closed', () => {
    clearTimeout(closeTimer);
    closeTimer = null;
    mainWindow = null;
    allowClose = false;
  });
}
ipcMain.on('app:flushed', (event) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return;
  allowClose = true;
  mainWindow.close();
});

// ---- Security: no navigation, no new windows, no permissions -------------
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({action: 'deny'}));
  contents.on('will-navigate', (event) => event.preventDefault());
  contents.on('will-redirect', (event) => event.preventDefault());
  contents.on('will-attach-webview', (event) => event.preventDefault());
});

// ---- IPC: the only doors between UI and disk -------------------------------
const isId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{7,63}$/.test(v);
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    // Only our own page, in our own window, may call in.
    if (!mainWindow || event.sender !== mainWindow.webContents || !isOurPage(event.senderFrame?.url)) throw Error('Refused.');
    return fn(...args);
  });
}

function registerIpc() {
  handle('app:info', () => ({engineVersion: ENGINE_VERSION, appVersion: app.getVersion(), projectsDir: store.dir, acrylic: ACRYLIC, customFrame: CUSTOM_FRAME}));
  // Custom title-bar buttons: only these three actions exist.
  handle('window:control', (action) => {
    if (!isWindowAction(action)) throw Error('Unknown window action.');
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
    else mainWindow.close(); // goes through the save-before-close handshake
    return {maximized: mainWindow.isMaximized()};
  });
  // Theme and backdrop: only known values pass (normaliseLook); nothing else
  // about the window can be changed from the UI.
  handle('window:look', (look) => {
    const result = windowLook(look, ACRYLIC);
    nativeTheme.themeSource = result.themeSource;
    // if (ACRYLIC) mainWindow.setBackgroundMaterial?.(result.material);
    mainWindow.setBackgroundColor(result.backgroundColor);
    return {acrylic: result.acrylic};
  });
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
    // Check the size before reading, so a huge file is never loaded into memory.
    if ((await stat(filePaths[0])).size > LIMITS.fileBytes) throw Error('Project file is larger than 2 MB.');
    const text = await readFile(filePaths[0], 'utf8');
    return store.importText(text, {engineVersion: ENGINE_VERSION});
  });
}

// One running copy only: two copies writing the same project files would
// fight over revisions. A second launch focuses the existing window instead.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.lostndesa.calculuslab');
  // No camera, microphone, notifications, geolocation… for anyone.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  store = createFileStore(join(app.getPath('userData'), 'projects'));
  registerIpc();
  if (app.isPackaged) Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
