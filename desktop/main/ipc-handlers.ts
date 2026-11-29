import { ipcMain, dialog, shell, BrowserWindow, Notification, app } from "electron";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { LocalOfflineStore } from "./local-store";

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  // 1. System Info
  ipcMain.handle("cloneforge:get-system-info", async () => {
    return {
      os: process.platform,
      arch: process.arch,
      isOffline: !navigator.onLine,
      appVersion: app.getVersion(),
      userDataPath: app.getPath("userData"),
    };
  });

  // 2. Native OS Notifications
  ipcMain.handle("cloneforge:show-notification", async (_, { title, body }) => {
    try {
      if (Notification.isSupported()) {
        const notif = new Notification({
          title: title || "CloneForge AI Studio",
          body: body || "Task completed successfully.",
          urgency: "normal",
        });
        notif.show();
      }
    } catch (e) {
      console.warn("[IPC Notification] Error showing notification:", e);
    }
  });

  // 3. Native Folder Picker & Direct Filesystem Export (One-Click Project Extraction)
  ipcMain.handle(
    "cloneforge:export-folder",
    async (_, { suggestedFolderName, files, domain }: { suggestedFolderName?: string; files: Record<string, string>; domain?: string }) => {
      try {
        const sanitizedDomain = (domain || suggestedFolderName || "cloned-project").replace(/[^a-z0-9_-]/gi, "-");
        const defaultExportDir = LocalOfflineStore.get("settings")?.defaultExportDirectory || app.getPath("documents");

        const result = await dialog.showOpenDialog(mainWindow, {
          title: "Select Destination Folder for Recreated Next.js Project",
          defaultPath: defaultExportDir,
          properties: ["openDirectory", "createDirectory"],
          buttonLabel: "Export Codebase Here",
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return { success: false, canceled: true };
        }

        const baseDir = result.filePaths[0];
        const targetDir = path.join(baseDir, `${sanitizedDomain}-nextjs`);

        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }

        // Write all synthesized Next.js project files directly to disk
        for (const [relativePath, content] of Object.entries(files || {})) {
          const cleanRelativePath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
          const fullPath = path.join(targetDir, cleanRelativePath);
          const dirName = path.dirname(fullPath);

          if (!fs.existsSync(dirName)) {
            fs.mkdirSync(dirName, { recursive: true });
          }

          fs.writeFileSync(fullPath, content, "utf-8");
        }

        // Update default export directory for future convenience
        const currentSettings = LocalOfflineStore.get("settings") || {};
        LocalOfflineStore.set("settings", { ...currentSettings, defaultExportDirectory: baseDir });

        return {
          success: true,
          path: targetDir,
        };
      } catch (err: any) {
        console.error("[IPC Export] Failed to export codebase to folder:", err);
        return {
          success: false,
          error: err.message || "Failed to export project to filesystem.",
        };
      }
    }
  );

  // 4. One-Click "Open in VS Code"
  ipcMain.handle("cloneforge:open-in-vscode", async (_, { folderPath }: { folderPath: string }) => {
    try {
      if (!folderPath || !fs.existsSync(folderPath)) {
        return { success: false, error: "Target directory does not exist on filesystem." };
      }

      // Launch VS Code via child process command 'code <path>'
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
  });

  // 5. Open Folder in Native File Explorer (Windows Explorer / macOS Finder)
  ipcMain.handle("cloneforge:open-folder", async (_, { folderPath }: { folderPath: string }) => {
    try {
      if (!folderPath || !fs.existsSync(folderPath)) {
        return { success: false, error: "Target directory does not exist on filesystem." };
      }
      await shell.openPath(folderPath);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // 6. Offline Local Store APIs
  ipcMain.handle("cloneforge:store-get-all", async () => {
    return LocalOfflineStore.getAllProjects();
  });

  ipcMain.handle("cloneforge:store-save-project", async (_, { project }) => {
    return LocalOfflineStore.saveProject(project);
  });

  ipcMain.handle("cloneforge:store-delete-project", async (_, { id }) => {
    return LocalOfflineStore.deleteProject(id);
  });

  ipcMain.handle("cloneforge:store-get", async (_, { key }) => {
    return LocalOfflineStore.get(key);
  });

  ipcMain.handle("cloneforge:store-set", async (_, { key, value }) => {
    return LocalOfflineStore.set(key, value);
  });

  // 7. Custom Window Controls (Frameless Windows 11 Titlebar)
  ipcMain.on("cloneforge:window-minimize", () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on("cloneforge:window-maximize", () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on("cloneforge:window-close", () => {
    if (mainWindow) mainWindow.close();
  });

  ipcMain.handle("cloneforge:window-is-maximized", async () => {
    return mainWindow ? mainWindow.isMaximized() : false;
  });
}
