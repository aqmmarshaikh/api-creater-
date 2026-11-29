"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const nativeAPI = {
    isNativeDesktop: true,
    platform: process.platform,
    getSystemInfo: () => electron_1.ipcRenderer.invoke("cloneforge:get-system-info"),
    showNotification: (title, body) => electron_1.ipcRenderer.invoke("cloneforge:show-notification", { title, body }),
    exportToFolder: (options) => electron_1.ipcRenderer.invoke("cloneforge:export-folder", options),
    openInVsCode: (folderPath) => electron_1.ipcRenderer.invoke("cloneforge:open-in-vscode", { folderPath }),
    openFolder: (folderPath) => electron_1.ipcRenderer.invoke("cloneforge:open-folder", { folderPath }),
    localStore: {
        get: (key) => electron_1.ipcRenderer.invoke("cloneforge:store-get", { key }),
        set: (key, value) => electron_1.ipcRenderer.invoke("cloneforge:store-set", { key, value }),
        delete: (key) => electron_1.ipcRenderer.invoke("cloneforge:store-delete", { key }),
        getAllProjects: () => electron_1.ipcRenderer.invoke("cloneforge:store-get-all"),
        saveProject: (project) => electron_1.ipcRenderer.invoke("cloneforge:store-save-project", { project }),
        deleteProject: (id) => electron_1.ipcRenderer.invoke("cloneforge:store-delete-project", { id }),
    },
    windowControls: {
        minimize: () => electron_1.ipcRenderer.send("cloneforge:window-minimize"),
        maximize: () => electron_1.ipcRenderer.send("cloneforge:window-maximize"),
        close: () => electron_1.ipcRenderer.send("cloneforge:window-close"),
        isMaximized: () => electron_1.ipcRenderer.invoke("cloneforge:window-is-maximized"),
    },
};
// Expose safe native API to window
electron_1.contextBridge.exposeInMainWorld("cloneForgeNative", nativeAPI);
