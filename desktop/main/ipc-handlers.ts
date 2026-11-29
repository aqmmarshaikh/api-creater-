import { ipcMain, dialog, shell, BrowserWindow, Notification, app } from "electron";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { LocalOfflineStore } from "./local-store";

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  // 1. System Info
  const handleGetSystemInfo = async () => {
    return {
      os: process.platform,
      arch: process.arch,
      isOffline: !navigator.onLine,
      appVersion: app.getVersion(),
      userDataPath: app.getPath("userData"),
    };
  };
  ipcMain.handle("techyapi:get-system-info", handleGetSystemInfo);
  ipcMain.handle("cloneforge:get-system-info", handleGetSystemInfo);

  // 2. Native OS Notifications
  const handleNotification = async (_: any, { title, body }: { title: string; body: string }) => {
    try {
      if (Notification.isSupported()) {
        const notif = new Notification({
          title: title || "TechyBoy AI Platform",
          body: body || "Task completed successfully.",
          urgency: "normal",
        });
        notif.show();
      }
    } catch (e) {
      console.warn("[IPC Notification] Error showing notification:", e);
    }
  };
  ipcMain.handle("techyapi:show-notification", handleNotification);
  ipcMain.handle("cloneforge:show-notification", handleNotification);

  // 3. Native Folder Picker & Direct Filesystem Export (Folder)
  const handleExportFolder = async (
    _: any,
    { suggestedFolderName, files, domain }: { suggestedFolderName?: string; files: Record<string, string>; domain?: string }
  ) => {
    try {
      const sanitizedName = (domain || suggestedFolderName || "techyboy-project").replace(/[^a-z0-9_-]/gi, "-");
      const defaultExportDir =
        LocalOfflineStore.get("settings")?.defaultExportDirectory || path.join(app.getPath("documents"), "TechyBoy Projects");

      const result = await dialog.showOpenDialog(mainWindow, {
        title: "Select Destination Folder for Export",
        defaultPath: defaultExportDir,
        properties: ["openDirectory", "createDirectory"],
        buttonLabel: "Export Project Here",
      });

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return { success: false, canceled: true };
      }

      const baseDir = result.filePaths[0];
      const targetDir = path.join(baseDir, `${sanitizedName}-nextjs`);

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      for (const [relativePath, content] of Object.entries(files || {})) {
        const cleanRelativePath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
        const fullPath = path.join(targetDir, cleanRelativePath);
        const dirName = path.dirname(fullPath);

        if (!fs.existsSync(dirName)) {
          fs.mkdirSync(dirName, { recursive: true });
        }

        fs.writeFileSync(fullPath, content, "utf-8");
      }

      const currentSettings = LocalOfflineStore.get("settings") || {};
      LocalOfflineStore.set("settings", { ...currentSettings, defaultExportDirectory: baseDir });

      return {
        success: true,
        path: targetDir,
      };
    } catch (err: any) {
      console.error("[IPC Export Folder] Error:", err);
      return {
        success: false,
        error: err.message || "Failed to export project to filesystem.",
      };
    }
  };
  ipcMain.handle("techyapi:export-folder", handleExportFolder);
  ipcMain.handle("cloneforge:export-folder", handleExportFolder);

  // 4. Native Single-File Export (for API Specs, Crawled JSON, CSV, PDF, Markdown)
  ipcMain.handle(
    "techyapi:export-file",
    async (
      _,
      {
        defaultFileName,
        content,
        filters,
      }: { defaultFileName: string; content: string; filters?: { name: string; extensions: string[] }[] }
    ) => {
      try {
        const defaultExportDir =
          LocalOfflineStore.get("settings")?.defaultExportDirectory || path.join(app.getPath("documents"), "TechyBoy Projects");

        const result = await dialog.showSaveDialog(mainWindow, {
          title: "Save File",
          defaultPath: path.join(defaultExportDir, defaultFileName || "export.json"),
          filters: filters || [{ name: "JSON File", extensions: ["json"] }, { name: "All Files", extensions: ["*"] }],
        });

        if (result.canceled || !result.filePath) {
          return { success: false, canceled: true };
        }

        fs.writeFileSync(result.filePath, content, "utf-8");
        return { success: true, path: result.filePath };
      } catch (err: any) {
        console.error("[IPC Export File] Error:", err);
        return { success: false, error: err.message };
      }
    }
  );

  // 5. Open in VS Code
  const handleOpenInVsCode = async (_: any, { folderPath }: { folderPath: string }) => {
    try {
      if (!folderPath || !fs.existsSync(folderPath)) {
        return { success: false, error: "Target directory does not exist on filesystem." };
      }

      const command = process.platform === "win32" ? `code "${folderPath}"` : `code '${folderPath}'`;
      exec(command, (err) => {
        if (err) {
          console.warn("[IPC VSCode] 'code' command not in PATH, opening directory in explorer instead:", err.message);
          shell.openPath(folderPath);
        }
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  };
  ipcMain.handle("techyapi:open-in-vscode", handleOpenInVsCode);
  ipcMain.handle("cloneforge:open-in-vscode", handleOpenInVsCode);

  // 6. Open Folder in Explorer
  const handleOpenFolder = async (_: any, { folderPath }: { folderPath: string }) => {
    try {
      if (!folderPath || !fs.existsSync(folderPath)) {
        return { success: false, error: "Target directory does not exist on filesystem." };
      }
      await shell.openPath(folderPath);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  };
  ipcMain.handle("techyapi:open-folder", handleOpenFolder);
  ipcMain.handle("cloneforge:open-folder", handleOpenFolder);

  // 7. Client-side In-App Navigation (from tray/menu)
  ipcMain.on("techyapi:navigate-to", (_, route: string) => {
    if (mainWindow && route) {
      mainWindow.webContents.send("techyapi:route-change", route);
    }
  });

  // 8. Offline Local Store APIs
  ipcMain.handle("techyapi:store-get", async (_, { key }) => LocalOfflineStore.get(key));
  ipcMain.handle("techyapi:store-set", async (_, { key, value }) => LocalOfflineStore.set(key, value));
  ipcMain.handle("techyapi:store-delete", async (_, { key }) => LocalOfflineStore.delete(key));
  ipcMain.handle("techyapi:store-get-collection", async (_, { collectionName }) =>
    LocalOfflineStore.getCollection(collectionName)
  );
  ipcMain.handle("techyapi:store-save-item", async (_, { collectionName, item }) =>
    LocalOfflineStore.saveItem(collectionName, item)
  );
  ipcMain.handle("techyapi:store-delete-item", async (_, { collectionName, id }) =>
    LocalOfflineStore.deleteItem(collectionName, id)
  );

  // Backward compatibility store channels
  ipcMain.handle("cloneforge:store-get", async (_, { key }) => LocalOfflineStore.get(key));
  ipcMain.handle("cloneforge:store-set", async (_, { key, value }) => LocalOfflineStore.set(key, value));
  ipcMain.handle("cloneforge:store-delete", async (_, { key }) => LocalOfflineStore.delete(key));
  ipcMain.handle("cloneforge:store-get-all", async () => LocalOfflineStore.getAllProjects());
  ipcMain.handle("cloneforge:store-save-project", async (_, { project }) => LocalOfflineStore.saveProject(project));
  ipcMain.handle("cloneforge:store-delete-project", async (_, { id }) => LocalOfflineStore.deleteProject(id));

  // 9. Window Controls
  ipcMain.on("techyapi:window-minimize", () => mainWindow?.minimize());
  ipcMain.on("techyapi:window-maximize", () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
  });
  ipcMain.on("techyapi:window-close", () => mainWindow?.close());
  ipcMain.handle("techyapi:window-is-maximized", () => mainWindow?.isMaximized() || false);

  // Backward compatibility for window controls
  ipcMain.on("cloneforge:window-minimize", () => mainWindow?.minimize());
  ipcMain.on("cloneforge:window-maximize", () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
  });
  ipcMain.on("cloneforge:window-close", () => mainWindow?.close());
  ipcMain.handle("cloneforge:window-is-maximized", () => mainWindow?.isMaximized() || false);
}
