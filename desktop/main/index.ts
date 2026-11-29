import { app, BrowserWindow, Menu, Tray, nativeImage, shell } from "electron";
import path from "path";
import { registerIpcHandlers } from "./ipc-handlers";
import { LocalOfflineStore } from "./local-store";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
const PORT = process.env.PORT || 3000;

// Enforce Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // 1. Initialize Local Store
    LocalOfflineStore.initialize();

    // 2. Create Native Window
    createMainWindow();

    // 3. Create System Tray
    createSystemTray();

    // 4. Create Native App Menu
    createApplicationMenu();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

function getBaseAppUrl(): string {
  return isDev
    ? `http://localhost:${PORT}`
    : process.env.DESKTOP_REMOTE_URL || "https://techyapi.vercel.app";
}

function createMainWindow(): void {
  const lastBounds = LocalOfflineStore.get("windowBounds") || {
    width: 1440,
    height: 900,
  };

  mainWindow = new BrowserWindow({
    width: lastBounds.width || 1440,
    height: lastBounds.height || 900,
    x: lastBounds.x,
    y: lastBounds.y,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#090d16",
    title: "TechyBoy AI Platform — Desktop Studio",
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#0f172a",
      symbolColor: "#94a3b8",
      height: 38,
    },
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
    show: false,
  });

  // Register all native IPC channels
  registerIpcHandlers(mainWindow);

  // Remember window position and size on exit
  const saveBounds = () => {
    if (mainWindow && !mainWindow.isMaximized()) {
      LocalOfflineStore.set("windowBounds", mainWindow.getBounds());
    }
  };
  mainWindow.on("resize", saveBounds);
  mainWindow.on("move", saveBounds);

  // Smooth appearance once visual DOM is ready
  mainWindow.once("ready-to-show", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // External URLs (e.g., target website links, docs) open in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      // If it's internal to the app, let it load
      const base = getBaseAppUrl();
      if (!url.startsWith(base)) {
        shell.openExternal(url);
        return { action: "deny" };
      }
    }
    return { action: "allow" };
  });

  // Start with main platform dashboard: /dashboard
  const startUrl = `${getBaseAppUrl()}/dashboard`;

  mainWindow.loadURL(startUrl).catch((err) => {
    console.warn("[Electron Main] Failed to load remote dashboard, falling back to offline shell:", err.message);
    if (mainWindow) {
      mainWindow.loadFile(path.join(__dirname, "../../public/desktop-offline.html"));
    }
  });
}

function navigateMainWindow(route: string): void {
  if (!mainWindow) return;
  const targetUrl = `${getBaseAppUrl()}${route.startsWith("/") ? route : `/${route}`}`;
  mainWindow.loadURL(targetUrl).catch(() => {
    if (mainWindow) {
      mainWindow.loadFile(path.join(__dirname, "../../public/desktop-offline.html"));
    }
  });
}

function createSystemTray(): void {
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, "../../public/favicon.ico"));
    tray = new Tray(icon.resize({ width: 16, height: 16 }));
    tray.setToolTip("TechyBoy AI Platform");

    const contextMenu = Menu.buildFromTemplate([
      {
        label: "Open Dashboard",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            navigateMainWindow("/dashboard");
          }
        },
      },
      {
        label: "Websites & Crawler",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            navigateMainWindow("/dashboard/websites");
          }
        },
      },
      {
        label: "CloneForge AI Studio",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            navigateMainWindow("/dashboard/clone-forge");
          }
        },
      },
      {
        label: "API Keys",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            navigateMainWindow("/dashboard/apis");
          }
        },
      },
      { type: "separator" },
      {
        label: "Offline Workspace",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            mainWindow.loadFile(path.join(__dirname, "../../public/desktop-offline.html"));
          }
        },
      },
      { type: "separator" },
      {
        label: "Quit TechyBoy Platform",
        click: () => {
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
    tray.on("double-click", () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.warn("[Tray] Could not initialize tray icon:", err);
  }
}

function createApplicationMenu(): void {
  const template: any[] = [
    {
      label: "Platform",
      submenu: [
        {
          label: "Dashboard Overview",
          accelerator: "CmdOrCtrl+1",
          click: () => navigateMainWindow("/dashboard"),
        },
        {
          label: "Websites & Crawler",
          accelerator: "CmdOrCtrl+2",
          click: () => navigateMainWindow("/dashboard/websites"),
        },
        {
          label: "CloneForge AI Studio",
          accelerator: "CmdOrCtrl+3",
          click: () => navigateMainWindow("/dashboard/clone-forge"),
        },
        {
          label: "API Keys",
          accelerator: "CmdOrCtrl+4",
          click: () => navigateMainWindow("/dashboard/apis"),
        },
        {
          label: "Auto-Crawl Schedules",
          click: () => navigateMainWindow("/dashboard/schedules"),
        },
        {
          label: "Ultimate Tester",
          click: () => navigateMainWindow("/dashboard/tester"),
        },
        { type: "separator" },
        {
          label: "Offline Workspace",
          accelerator: "CmdOrCtrl+O",
          click: () => {
            if (mainWindow) {
              mainWindow.loadFile(path.join(__dirname, "../../public/desktop-offline.html"));
            }
          },
        },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        ...(isDev ? [{ role: "toggleDevTools" }] : []),
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Tools",
      submenu: [
        {
          label: "Open Export Folder",
          click: () => {
            const defaultExportDir =
              LocalOfflineStore.get("settings")?.defaultExportDirectory ||
              path.join(app.getPath("documents"), "TechyBoy Projects");
            shell.openPath(defaultExportDir);
          },
        },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "TechyBoy Documentation",
          click: () => shell.openExternal("https://techyapi.vercel.app/docs"),
        },
        {
          label: "Developer Profile (aqmmarshaikh)",
          click: () => shell.openExternal("https://github.com/aqmmarshaikh"),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
