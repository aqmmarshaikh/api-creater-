"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const ipc_handlers_1 = require("./ipc-handlers");
const local_store_1 = require("./local-store");
let mainWindow = null;
let tray = null;
const isDev = process.env.NODE_ENV === "development" || !electron_1.app.isPackaged;
const PORT = process.env.PORT || 3000;
// Enforce Single Instance Lock
const gotTheLock = electron_1.app.requestSingleInstanceLock();
if (!gotTheLock) {
    electron_1.app.quit();
}
else {
    electron_1.app.on("second-instance", () => {
        if (mainWindow) {
            if (mainWindow.isMinimized())
                mainWindow.restore();
            mainWindow.focus();
        }
    });
    electron_1.app.whenReady().then(async () => {
        // 1. Initialize Local Store
        local_store_1.LocalOfflineStore.initialize();
        // 2. Create Native Window
        createMainWindow();
        // 3. Create System Tray
        createSystemTray();
        // 4. Create Native App Menu
        createApplicationMenu();
        electron_1.app.on("activate", () => {
            if (electron_1.BrowserWindow.getAllWindows().length === 0) {
                createMainWindow();
            }
        });
    });
    electron_1.app.on("window-all-closed", () => {
        if (process.platform !== "darwin") {
            electron_1.app.quit();
        }
    });
}
function createMainWindow() {
    const savedSettings = local_store_1.LocalOfflineStore.get("settings") || {};
    const lastBounds = local_store_1.LocalOfflineStore.get("windowBounds") || {
        width: 1440,
        height: 900,
    };
    mainWindow = new electron_1.BrowserWindow({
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
            preload: path_1.default.join(__dirname, "../preload/index.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false, // Required for IPC and preload bridge
            webSecurity: true,
        },
        show: false, // Wait until ready-to-show to prevent white flash
    });
    // Register all native IPC channels
    (0, ipc_handlers_1.registerIpcHandlers)(mainWindow);
    // Remember window position and size on exit
    const saveBounds = () => {
        if (mainWindow && !mainWindow.isMaximized()) {
            local_store_1.LocalOfflineStore.set("windowBounds", mainWindow.getBounds());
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
            electron_1.shell.openExternal(url);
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
            mainWindow.loadFile(path_1.default.join(__dirname, "../../public/desktop-offline.html"));
        }
    });
}
function createSystemTray() {
    try {
        const icon = electron_1.nativeImage.createFromPath(path_1.default.join(__dirname, "../../public/favicon.ico"));
        tray = new electron_1.Tray(icon.resize({ width: 16, height: 16 }));
        tray.setToolTip("CloneForge AI Studio");
        const contextMenu = electron_1.Menu.buildFromTemplate([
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
                    electron_1.app.quit();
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
    }
    catch (err) {
        console.warn("[Tray] Could not initialize tray icon:", err);
    }
}
function createApplicationMenu() {
    const template = [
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
                    click: () => electron_1.shell.openExternal("https://techyapi.vercel.app/docs"),
                },
            ],
        },
    ];
    const menu = electron_1.Menu.buildFromTemplate(template);
    electron_1.Menu.setApplicationMenu(menu);
}
