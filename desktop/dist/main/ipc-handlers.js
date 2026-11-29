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
    electron_1.ipcMain.handle("cloneforge:get-system-info", async () => {
        return {
            os: process.platform,
            arch: process.arch,
            isOffline: !navigator.onLine,
            appVersion: electron_1.app.getVersion(),
            userDataPath: electron_1.app.getPath("userData"),
        };
    });
    // 2. Native OS Notifications
    electron_1.ipcMain.handle("cloneforge:show-notification", async (_, { title, body }) => {
        try {
            if (electron_1.Notification.isSupported()) {
                const notif = new electron_1.Notification({
                    title: title || "CloneForge AI Studio",
                    body: body || "Task completed successfully.",
                    urgency: "normal",
                });
                notif.show();
            }
        }
        catch (e) {
            console.warn("[IPC Notification] Error showing notification:", e);
        }
    });
    // 3. Native Folder Picker & Direct Filesystem Export (One-Click Project Extraction)
    electron_1.ipcMain.handle("cloneforge:export-folder", async (_, { suggestedFolderName, files, domain }) => {
        try {
            const sanitizedDomain = (domain || suggestedFolderName || "cloned-project").replace(/[^a-z0-9_-]/gi, "-");
            const defaultExportDir = local_store_1.LocalOfflineStore.get("settings")?.defaultExportDirectory || electron_1.app.getPath("documents");
            const result = await electron_1.dialog.showOpenDialog(mainWindow, {
                title: "Select Destination Folder for Recreated Next.js Project",
                defaultPath: defaultExportDir,
                properties: ["openDirectory", "createDirectory"],
                buttonLabel: "Export Codebase Here",
            });
            if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
                return { success: false, canceled: true };
            }
            const baseDir = result.filePaths[0];
            const targetDir = path_1.default.join(baseDir, `${sanitizedDomain}-nextjs`);
            if (!fs_1.default.existsSync(targetDir)) {
                fs_1.default.mkdirSync(targetDir, { recursive: true });
            }
            // Write all synthesized Next.js project files directly to disk
            for (const [relativePath, content] of Object.entries(files || {})) {
                const cleanRelativePath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
                const fullPath = path_1.default.join(targetDir, cleanRelativePath);
                const dirName = path_1.default.dirname(fullPath);
                if (!fs_1.default.existsSync(dirName)) {
                    fs_1.default.mkdirSync(dirName, { recursive: true });
                }
                fs_1.default.writeFileSync(fullPath, content, "utf-8");
            }
            // Update default export directory for future convenience
            const currentSettings = local_store_1.LocalOfflineStore.get("settings") || {};
            local_store_1.LocalOfflineStore.set("settings", { ...currentSettings, defaultExportDirectory: baseDir });
            return {
                success: true,
                path: targetDir,
            };
        }
        catch (err) {
            console.error("[IPC Export] Failed to export codebase to folder:", err);
            return {
                success: false,
                error: err.message || "Failed to export project to filesystem.",
            };
        }
    });
    // 4. One-Click "Open in VS Code"
    electron_1.ipcMain.handle("cloneforge:open-in-vscode", async (_, { folderPath }) => {
        try {
            if (!folderPath || !fs_1.default.existsSync(folderPath)) {
                return { success: false, error: "Target directory does not exist on filesystem." };
            }
            // Launch VS Code via child process command 'code <path>'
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
    });
    // 5. Open Folder in Native File Explorer (Windows Explorer / macOS Finder)
    electron_1.ipcMain.handle("cloneforge:open-folder", async (_, { folderPath }) => {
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
    });
    // 6. Offline Local Store APIs
    electron_1.ipcMain.handle("cloneforge:store-get-all", async () => {
        return local_store_1.LocalOfflineStore.getAllProjects();
    });
    electron_1.ipcMain.handle("cloneforge:store-save-project", async (_, { project }) => {
        return local_store_1.LocalOfflineStore.saveProject(project);
    });
    electron_1.ipcMain.handle("cloneforge:store-delete-project", async (_, { id }) => {
        return local_store_1.LocalOfflineStore.deleteProject(id);
    });
    electron_1.ipcMain.handle("cloneforge:store-get", async (_, { key }) => {
        return local_store_1.LocalOfflineStore.get(key);
    });
    electron_1.ipcMain.handle("cloneforge:store-set", async (_, { key, value }) => {
        return local_store_1.LocalOfflineStore.set(key, value);
    });
    // 7. Custom Window Controls (Frameless Windows 11 Titlebar)
    electron_1.ipcMain.on("cloneforge:window-minimize", () => {
        if (mainWindow)
            mainWindow.minimize();
    });
    electron_1.ipcMain.on("cloneforge:window-maximize", () => {
        if (mainWindow) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            }
            else {
                mainWindow.maximize();
            }
        }
    });
    electron_1.ipcMain.on("cloneforge:window-close", () => {
        if (mainWindow)
            mainWindow.close();
    });
    electron_1.ipcMain.handle("cloneforge:window-is-maximized", async () => {
        return mainWindow ? mainWindow.isMaximized() : false;
    });
}
