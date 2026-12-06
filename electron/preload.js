const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  dbLoad: () => ipcRenderer.invoke("db-load"),
  dbSave: (json) => ipcRenderer.invoke("db-save", json),
  dbPath: () => ipcRenderer.invoke("db-path"),
  logScan: (logPath, needles) => ipcRenderer.invoke("log-scan", logPath, needles),
  logDetect: () => ipcRenderer.invoke("log-detect"),
  logPick: () => ipcRenderer.invoke("log-pick"),
  logStat: (logPath) => ipcRenderer.invoke("log-stat", logPath),
});
