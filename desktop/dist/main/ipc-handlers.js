"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerIpcHandlers = registerIpcHandlers;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const local_store_1 = require("./local-store");
function registerIpcHandlers(mainWindow) {
    // 1. System Info
    const handleGetSystemInfo = async () => {
        return {
            os: process.platform,
            arch: process.arch,
            isOffline: !navigator.onLine,
            appVersion: electron_1.app.getVersion(),
            userDataPath: electron_1.app.getPath("userData"),
        };
    };
    electron_1.ipcMain.handle("techyapi:get-system-info", handleGetSystemInfo);
    electron_1.ipcMain.handle("cloneforge:get-system-info", handleGetSystemInfo);
    // 2. Native OS Notifications
    const handleNotification = async (_, { title, body }) => {
        try {
            if (electron_1.Notification.isSupported()) {
                const notif = new electron_1.Notification({
                    title: title || "TechyBoy AI Platform",
                    body: body || "Task completed successfully.",
                    urgency: "normal",
                });
                notif.show();
            }
        }
        catch (e) {
            console.warn("[IPC Notification] Error showing notification:", e);
        }
    };
    electron_1.ipcMain.handle("techyapi:show-notification", handleNotification);
    electron_1.ipcMain.handle("cloneforge:show-notification", handleNotification);
    // 3. Native Folder Picker & Direct Filesystem Export (Folder)
    const handleExportFolder = async (_, { suggestedFolderName, files, domain }) => {
        try {
            const sanitizedName = (domain || suggestedFolderName || "techyboy-project").replace(/[^a-z0-9_-]/gi, "-");
            const defaultExportDir = local_store_1.LocalOfflineStore.get("settings")?.defaultExportDirectory || path_1.default.join(electron_1.app.getPath("documents"), "TechyBoy Projects");
            const result = await electron_1.dialog.showOpenDialog(mainWindow, {
                title: "Select Destination Folder for Export",
                defaultPath: defaultExportDir,
                properties: ["openDirectory", "createDirectory"],
                buttonLabel: "Export Project Here",
            });
            if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
                return { success: false, canceled: true };
            }
            const baseDir = result.filePaths[0];
            const targetDir = path_1.default.join(baseDir, `${sanitizedName}-nextjs`);
            if (!fs_1.default.existsSync(targetDir)) {
                fs_1.default.mkdirSync(targetDir, { recursive: true });
            }
            for (const [relativePath, content] of Object.entries(files || {})) {
                const cleanRelativePath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
                const fullPath = path_1.default.join(targetDir, cleanRelativePath);
                const dirName = path_1.default.dirname(fullPath);
                if (!fs_1.default.existsSync(dirName)) {
                    fs_1.default.mkdirSync(dirName, { recursive: true });
                }
                fs_1.default.writeFileSync(fullPath, content, "utf-8");
            }
            const currentSettings = local_store_1.LocalOfflineStore.get("settings") || {};
            local_store_1.LocalOfflineStore.set("settings", { ...currentSettings, defaultExportDirectory: baseDir });
            return {
                success: true,
                path: targetDir,
            };
        }
        catch (err) {
            console.error("[IPC Export Folder] Error:", err);
            return {
                success: false,
                error: err.message || "Failed to export project to filesystem.",
            };
        }
    };
    electron_1.ipcMain.handle("techyapi:export-folder", handleExportFolder);
    electron_1.ipcMain.handle("cloneforge:export-folder", handleExportFolder);
    // 4. Native Single-File Export (for API Specs, Crawled JSON, CSV, PDF, Markdown)
    electron_1.ipcMain.handle("techyapi:export-file", async (_, { defaultFileName, content, filters, }) => {
        try {
            const defaultExportDir = local_store_1.LocalOfflineStore.get("settings")?.defaultExportDirectory || path_1.default.join(electron_1.app.getPath("documents"), "TechyBoy Projects");
            const result = await electron_1.dialog.showSaveDialog(mainWindow, {
                title: "Save File",
                defaultPath: path_1.default.join(defaultExportDir, defaultFileName || "export.json"),
                filters: filters || [{ name: "JSON File", extensions: ["json"] }, { name: "All Files", extensions: ["*"] }],
            });
            if (result.canceled || !result.filePath) {
                return { success: false, canceled: true };
            }
            fs_1.default.writeFileSync(result.filePath, content, "utf-8");
            return { success: true, path: result.filePath };
        }
        catch (err) {
            console.error("[IPC Export File] Error:", err);
            return { success: false, error: err.message };
        }
    });
    // 5. Open in VS Code
    const handleOpenInVsCode = async (_, { folderPath }) => {
        try {
            if (!folderPath || !fs_1.default.existsSync(folderPath)) {
                return { success: false, error: "Target directory does not exist on filesystem." };
            }
            const command = process.platform === "win32" ? `code "${folderPath}"` : `code '${folderPath}'`;
            (0, child_process_1.exec)(command, (err) => {
                if (err) {
                    console.warn("[IPC VSCode] 'code' command not in PATH, opening directory in explorer instead:", err.message);
                    electron_1.shell.openPath(folderPath);
                }
            });
            return { success: true };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    };
    electron_1.ipcMain.handle("techyapi:open-in-vscode", handleOpenInVsCode);
    electron_1.ipcMain.handle("cloneforge:open-in-vscode", handleOpenInVsCode);
    // 6. Open Folder in Explorer
    const handleOpenFolder = async (_, { folderPath }) => {
        try {
            if (!folderPath || !fs_1.default.existsSync(folderPath)) {
                return { success: false, error: "Target directory does not exist on filesystem." };
            }
            await electron_1.shell.openPath(folderPath);
            return { success: true };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    };
    electron_1.ipcMain.handle("techyapi:open-folder", handleOpenFolder);
    electron_1.ipcMain.handle("cloneforge:open-folder", handleOpenFolder);
    // 7. Client-side In-App Navigation (from tray/menu)
    electron_1.ipcMain.on("techyapi:navigate-to", (_, route) => {
        if (mainWindow && route) {
            mainWindow.webContents.send("techyapi:route-change", route);
        }
    });
    // 8. Offline Local Store APIs
    electron_1.ipcMain.handle("techyapi:store-get", async (_, { key }) => local_store_1.LocalOfflineStore.get(key));
    electron_1.ipcMain.handle("techyapi:store-set", async (_, { key, value }) => local_store_1.LocalOfflineStore.set(key, value));
    electron_1.ipcMain.handle("techyapi:store-delete", async (_, { key }) => local_store_1.LocalOfflineStore.delete(key));
    electron_1.ipcMain.handle("techyapi:store-get-collection", async (_, { collectionName }) => local_store_1.LocalOfflineStore.getCollection(collectionName));
    electron_1.ipcMain.handle("techyapi:store-save-item", async (_, { collectionName, item }) => local_store_1.LocalOfflineStore.saveItem(collectionName, item));
    electron_1.ipcMain.handle("techyapi:store-delete-item", async (_, { collectionName, id }) => local_store_1.LocalOfflineStore.deleteItem(collectionName, id));
    // Backward compatibility store channels
    electron_1.ipcMain.handle("cloneforge:store-get", async (_, { key }) => local_store_1.LocalOfflineStore.get(key));
    electron_1.ipcMain.handle("cloneforge:store-set", async (_, { key, value }) => local_store_1.LocalOfflineStore.set(key, value));
    electron_1.ipcMain.handle("cloneforge:store-delete", async (_, { key }) => local_store_1.LocalOfflineStore.delete(key));
    electron_1.ipcMain.handle("cloneforge:store-get-all", async () => local_store_1.LocalOfflineStore.getAllProjects());
    electron_1.ipcMain.handle("cloneforge:store-save-project", async (_, { project }) => local_store_1.LocalOfflineStore.saveProject(project));
    electron_1.ipcMain.handle("cloneforge:store-delete-project", async (_, { id }) => local_store_1.LocalOfflineStore.deleteProject(id));
    // 9. Window Controls
    electron_1.ipcMain.on("techyapi:window-minimize", () => mainWindow?.minimize());
    electron_1.ipcMain.on("techyapi:window-maximize", () => {
        if (mainWindow) {
            if (mainWindow.isMaximized())
                mainWindow.unmaximize();
            else
                mainWindow.maximize();
        }
    });
    electron_1.ipcMain.on("techyapi:window-close", () => mainWindow?.close());
    electron_1.ipcMain.handle("techyapi:window-is-maximized", () => mainWindow?.isMaximized() || false);
    // Backward compatibility for window controls
    electron_1.ipcMain.on("cloneforge:window-minimize", () => mainWindow?.minimize());
    electron_1.ipcMain.on("cloneforge:window-maximize", () => {
        if (mainWindow) {
            if (mainWindow.isMaximized())
                mainWindow.unmaximize();
            else
                mainWindow.maximize();
        }
    });
    electron_1.ipcMain.on("cloneforge:window-close", () => mainWindow?.close());
    electron_1.ipcMain.handle("cloneforge:window-is-maximized", () => mainWindow?.isMaximized() || false);
}
