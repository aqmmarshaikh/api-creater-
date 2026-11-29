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

function createMainWindow(): void {
  const savedSettings = LocalOfflineStore.get("settings") || {};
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
    title: "CloneForge AI Studio — Native Desktop",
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
      sandbox: false, // Required for IPC and preload bridge
      webSecurity: true,
    },
    show: false, // Wait until ready-to-show to prevent white flash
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

  // External URLs (e.g., target website links, docs) should open in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Target App URL:
  // In dev: http://localhost:3000/dashboard/clone-forge
  // In production: Hosted remote fallback or local Next.js standalone export
  const startUrl = isDev
    ? `http://localhost:${PORT}/dashboard/clone-forge`
    : process.env.DESKTOP_REMOTE_URL || "https://techyapi.vercel.app/dashboard/clone-forge";

  mainWindow.loadURL(startUrl).catch((err) => {
    console.warn("[Electron Main] Failed to load URL, falling back to offline shell:", err.message);
    if (mainWindow) {
      mainWindow.loadFile(path.join(__dirname, "../../public/desktop-offline.html"));
    }
  });
}

function createSystemTray(): void {
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, "../../public/favicon.ico"));
    tray = new Tray(icon.resize({ width: 16, height: 16 }));
    tray.setToolTip("CloneForge AI Studio");

    const contextMenu = Menu.buildFromTemplate([
      {
        label: "Open CloneForge AI Studio",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: "separator" },
      {
        label: "Quit CloneForge",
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
      label: "File",
      submenu: [
        {
          label: "New Clone Task",
          accelerator: "CmdOrCtrl+N",
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send("cloneforge:action-new");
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
      label: "Help",
      submenu: [
        {
          label: "CloneForge Documentation",
          click: () => shell.openExternal("https://techyapi.vercel.app/docs"),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
