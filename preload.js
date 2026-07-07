const { contextBridge, ipcRenderer } = require('electron');

// Expose secure, scoped APIs to the renderer process
contextBridge.exposeInMainWorld('api', {
  // Database API
  dbQuery: (sql, params) => ipcRenderer.invoke('db:query', sql, params),
  dbExecute: (sql, params) => ipcRenderer.invoke('db:execute', sql, params),
  
  // System Tools API
  getDbPath: () => ipcRenderer.invoke('app:get-db-path'),
  exportDb: () => ipcRenderer.invoke('app:export-db'),
  importDb: () => ipcRenderer.invoke('app:import-db'),

  // Auth API
  login: (username, password) => ipcRenderer.invoke('auth:login', username, password),
  createUser: (username, password, role, name) => ipcRenderer.invoke('auth:create-user', username, password, role, name)
});
