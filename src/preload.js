const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('plantUmlViewer', {
  openFile: () => ipcRenderer.invoke('file:open'),
  loadPath: (filePath) => ipcRenderer.invoke('file:load-path', filePath),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  render: (source) => ipcRenderer.invoke('diagram:render', source),
  onFileOpenedFromMenu: (callback) => {
    ipcRenderer.on('menu:file-opened', (_event, file) => callback(file));
  },
  onReloadFromMenu: (callback) => {
    ipcRenderer.on('menu:reload-current', () => callback());
  },
  onResetDiagramZoomFromMenu: (callback) => {
    ipcRenderer.on('menu:reset-diagram-zoom', () => callback());
  }
});
