// The ONLY bridge between the UI and the main process. Keep it small: every
// function here is something a malicious script in the UI could also call.
// (CommonJS because sandboxed preloads cannot be ES modules.)
const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('calculusLab', {
  info: () => ipcRenderer.invoke('app:info'),
  // Theme ('day' | 'night') and backdrop ('desktop' | 'app'); checked again in main.
  setLook: (look) => ipcRenderer.invoke('window:look', look),
  // Custom title-bar buttons: 'close' | 'minimize' | 'maximize'; checked again in main.
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    load: (id) => ipcRenderer.invoke('projects:load', id),
    create: (name) => ipcRenderer.invoke('projects:create', name),
    save: (project) => ipcRenderer.invoke('projects:save', project),
    remove: (id) => ipcRenderer.invoke('projects:remove', id),
    exportFile: (id) => ipcRenderer.invoke('projects:export', id),
    importFile: () => ipcRenderer.invoke('projects:import'),
  },
  // Close handshake: main asks, the UI saves, then confirms.
  onFlushRequest: (callback) => {
    ipcRenderer.removeAllListeners('app:flush');
    ipcRenderer.on('app:flush', () => callback()); // the event object is never passed to the UI
  },
  flushed: () => ipcRenderer.send('app:flushed'),
});
