import { contextBridge, ipcRenderer } from "electron";
import { TechyApiNativeAPI } from "../types";

const nativeAPI: TechyApiNativeAPI = {
  isNativeDesktop: true,
  platform: process.platform,
  appName: "TechyBoy AI Platform",
  appVersion: "1.0.0",

  getSystemInfo: () => ipcRenderer.invoke("techyapi:get-system-info"),

  showNotification: (title: string, body: string) =>
    ipcRenderer.invoke("techyapi:show-notification", { title, body }),

  exportToFolder: (options) =>
    ipcRenderer.invoke("techyapi:export-folder", options),

  exportDataToFile: (options) =>
    ipcRenderer.invoke("techyapi:export-file", options),

  openInVsCode: (folderPath: string) =>
    ipcRenderer.invoke("techyapi:open-in-vscode", { folderPath }),

  openFolder: (folderPath: string) =>
    ipcRenderer.invoke("techyapi:open-folder", { folderPath }),

  navigateTo: (route: string) =>
    ipcRenderer.send("techyapi:navigate-to", route),

  localStore: {
    get: (key: string) => ipcRenderer.invoke("techyapi:store-get", { key }),
    set: (key: string, value: any) =>
      ipcRenderer.invoke("techyapi:store-set", { key, value }),
    delete: (key: string) =>
      ipcRenderer.invoke("techyapi:store-delete", { key }),
    getCollection: (collectionName: string) =>
      ipcRenderer.invoke("techyapi:store-get-collection", { collectionName }),
    saveItem: (collectionName: string, item: any) =>
      ipcRenderer.invoke("techyapi:store-save-item", { collectionName, item }),
    deleteItem: (collectionName: string, id: string) =>
      ipcRenderer.invoke("techyapi:store-delete-item", { collectionName, id }),

    // Convenience methods
    getAllProjects: () => ipcRenderer.invoke("cloneforge:store-get-all"),
    saveProject: (project: any) =>
      ipcRenderer.invoke("cloneforge:store-save-project", { project }),
    deleteProject: (id: string) =>
      ipcRenderer.invoke("cloneforge:store-delete-project", { id }),

    getWebsites: () =>
      ipcRenderer.invoke("techyapi:store-get-collection", { collectionName: "websites" }),
    saveWebsite: (website: any) =>
      ipcRenderer.invoke("techyapi:store-save-item", { collectionName: "websites", item: website }),
    deleteWebsite: (id: string) =>
      ipcRenderer.invoke("techyapi:store-delete-item", { collectionName: "websites", id }),

    getApiKeys: () =>
      ipcRenderer.invoke("techyapi:store-get-collection", { collectionName: "apis" }),
    saveApiKey: (apiKey: any) =>
      ipcRenderer.invoke("techyapi:store-save-item", { collectionName: "apis", item: apiKey }),
  },

  windowControls: {
    minimize: () => ipcRenderer.send("techyapi:window-minimize"),
    maximize: () => ipcRenderer.send("techyapi:window-maximize"),
    close: () => ipcRenderer.send("techyapi:window-close"),
    isMaximized: () => ipcRenderer.invoke("techyapi:window-is-maximized"),
  },
};

// Expose safe native API to window for TechyBoy Platform
contextBridge.exposeInMainWorld("techyApiNative", nativeAPI);

// Backward compatibility alias for CloneForge Studio components
contextBridge.exposeInMainWorld("cloneForgeNative", nativeAPI);
