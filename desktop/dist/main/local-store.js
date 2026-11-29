"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalOfflineStore = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
class LocalOfflineStore {
    static storePath = null;
    static data = {};
    static initialized = false;
    static getStoreFilePath() {
        if (!this.storePath) {
            const userDataDir = electron_1.app.getPath("userData");
            if (!fs_1.default.existsSync(userDataDir)) {
                fs_1.default.mkdirSync(userDataDir, { recursive: true });
            }
            this.storePath = path_1.default.join(userDataDir, "cloneforge-offline-store.json");
        }
        return this.storePath;
    }
    static initialize() {
        if (this.initialized)
            return;
        try {
            const filePath = this.getStoreFilePath();
            if (fs_1.default.existsSync(filePath)) {
                const raw = fs_1.default.readFileSync(filePath, "utf-8");
                this.data = JSON.parse(raw);
            }
            else {
                this.data = {
                    projects: [],
                    settings: {
                        theme: "dark",
                        defaultExportDirectory: path_1.default.join(electron_1.app.getPath("documents"), "CloneForge Projects"),
                        stealthCrawlerEnabled: true,
                        offlineModeEnabled: true,
                    },
                    lastActiveProjectId: null,
                    cachedPreviews: {},
                };
                this.saveToDisk();
            }
            this.initialized = true;
        }
        catch (err) {
            console.error("[LocalOfflineStore] Initialization error:", err);
            this.data = { projects: [], settings: {} };
        }
    }
    static saveToDisk() {
        try {
            const filePath = this.getStoreFilePath();
            const tmpPath = `${filePath}.tmp`;
            fs_1.default.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), "utf-8");
            fs_1.default.renameSync(tmpPath, filePath);
            return true;
        }
        catch (err) {
            console.error("[LocalOfflineStore] Save error:", err);
            return false;
        }
    }
    static get(key) {
        this.initialize();
        return this.data[key];
    }
    static set(key, value) {
        this.initialize();
        this.data[key] = value;
        return this.saveToDisk();
    }
    static delete(key) {
        this.initialize();
        delete this.data[key];
        return this.saveToDisk();
    }
    static getAllProjects() {
        this.initialize();
        return Array.isArray(this.data.projects) ? this.data.projects : [];
    }
    static saveProject(project) {
        this.initialize();
        if (!project || !project.id)
            return false;
        if (!Array.isArray(this.data.projects)) {
            this.data.projects = [];
        }
        const idx = this.data.projects.findIndex((p) => p.id === project.id);
        const stampedProject = {
            ...project,
            updatedAt: new Date().toISOString(),
            isSavedLocally: true,
        };
        if (idx !== -1) {
            this.data.projects[idx] = stampedProject;
        }
        else {
            this.data.projects.unshift(stampedProject);
        }
        // Keep up to 100 recent offline projects
        if (this.data.projects.length > 100) {
            this.data.projects = this.data.projects.slice(0, 100);
        }
        return this.saveToDisk();
    }
    static deleteProject(id) {
        this.initialize();
        if (!Array.isArray(this.data.projects))
            return true;
        this.data.projects = this.data.projects.filter((p) => p.id !== id);
        return this.saveToDisk();
    }
}
exports.LocalOfflineStore = LocalOfflineStore;
