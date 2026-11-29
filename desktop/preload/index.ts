import { contextBridge, ipcRenderer } from "electron";
import { CloneForgeNativeAPI } from "../types";

const nativeAPI: CloneForgeNativeAPI = {
  isNativeDesktop: true,
  platform: process.platform,

  getSystemInfo: () => ipcRenderer.invoke("cloneforge:get-system-info"),

  showNotification: (title: string, body: string) =>
    ipcRenderer.invoke("cloneforge:show-notification", { title, body }),

  exportToFolder: (options) =>
    ipcRenderer.invoke("cloneforge:export-folder", options),

  openInVsCode: (folderPath: string) =>
    ipcRenderer.invoke("cloneforge:open-in-vscode", { folderPath }),

  openFolder: (folderPath: string) =>
    ipcRenderer.invoke("cloneforge:open-folder", { folderPath }),

  localStore: {
    get: (key: string) => ipcRenderer.invoke("cloneforge:store-get", { key }),
    set: (key: string, value: any) =>
      ipcRenderer.invoke("cloneforge:store-set", { key, value }),
    delete: (key: string) =>
      ipcRenderer.invoke("cloneforge:store-delete", { key }),
    getAllProjects: () => ipcRenderer.invoke("cloneforge:store-get-all"),
    saveProject: (project: any) =>
      ipcRenderer.invoke("cloneforge:store-save-project", { project }),
    deleteProject: (id: string) =>
      ipcRenderer.invoke("cloneforge:store-delete-project", { id }),
  },

  windowControls: {
    minimize: () => ipcRenderer.send("cloneforge:window-minimize"),
    maximize: () => ipcRenderer.send("cloneforge:window-maximize"),
    close: () => ipcRenderer.send("cloneforge:window-close"),
    isMaximized: () => ipcRenderer.invoke("cloneforge:window-is-maximized"),
  },
};

// Expose safe native API to window
contextBridge.exposeInMainWorld("cloneForgeNative", nativeAPI);
