"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const nativeAPI = {
    isNativeDesktop: true,
    platform: process.platform,
    appName: "TechyBoy AI Platform",
    appVersion: "1.0.0",
    getSystemInfo: () => electron_1.ipcRenderer.invoke("techyapi:get-system-info"),
    showNotification: (title, body) => electron_1.ipcRenderer.invoke("techyapi:show-notification", { title, body }),
    exportToFolder: (options) => electron_1.ipcRenderer.invoke("techyapi:export-folder", options),
    exportDataToFile: (options) => electron_1.ipcRenderer.invoke("techyapi:export-file", options),
    openInVsCode: (folderPath) => electron_1.ipcRenderer.invoke("techyapi:open-in-vscode", { folderPath }),
    openFolder: (folderPath) => electron_1.ipcRenderer.invoke("techyapi:open-folder", { folderPath }),
    navigateTo: (route) => electron_1.ipcRenderer.send("techyapi:navigate-to", route),
    localStore: {
        get: (key) => electron_1.ipcRenderer.invoke("techyapi:store-get", { key }),
        set: (key, value) => electron_1.ipcRenderer.invoke("techyapi:store-set", { key, value }),
        delete: (key) => electron_1.ipcRenderer.invoke("techyapi:store-delete", { key }),
        getCollection: (collectionName) => electron_1.ipcRenderer.invoke("techyapi:store-get-collection", { collectionName }),
        saveItem: (collectionName, item) => electron_1.ipcRenderer.invoke("techyapi:store-save-item", { collectionName, item }),
        deleteItem: (collectionName, id) => electron_1.ipcRenderer.invoke("techyapi:store-delete-item", { collectionName, id }),
        // Convenience methods
        getAllProjects: () => electron_1.ipcRenderer.invoke("cloneforge:store-get-all"),
        saveProject: (project) => electron_1.ipcRenderer.invoke("cloneforge:store-save-project", { project }),
        deleteProject: (id) => electron_1.ipcRenderer.invoke("cloneforge:store-delete-project", { id }),
        getWebsites: () => electron_1.ipcRenderer.invoke("techyapi:store-get-collection", { collectionName: "websites" }),
        saveWebsite: (website) => electron_1.ipcRenderer.invoke("techyapi:store-save-item", { collectionName: "websites", item: website }),
        deleteWebsite: (id) => electron_1.ipcRenderer.invoke("techyapi:store-delete-item", { collectionName: "websites", id }),
        getApiKeys: () => electron_1.ipcRenderer.invoke("techyapi:store-get-collection", { collectionName: "apis" }),
        saveApiKey: (apiKey) => electron_1.ipcRenderer.invoke("techyapi:store-save-item", { collectionName: "apis", item: apiKey }),
    },
    windowControls: {
        minimize: () => electron_1.ipcRenderer.send("techyapi:window-minimize"),
        maximize: () => electron_1.ipcRenderer.send("techyapi:window-maximize"),
        close: () => electron_1.ipcRenderer.send("techyapi:window-close"),
        isMaximized: () => electron_1.ipcRenderer.invoke("techyapi:window-is-maximized"),
    },
};
// Expose safe native API to window for TechyBoy Platform
electron_1.contextBridge.exposeInMainWorld("techyApiNative", nativeAPI);
// Backward compatibility alias for CloneForge Studio components
electron_1.contextBridge.exposeInMainWorld("cloneForgeNative", nativeAPI);
