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
            this.storePath = path_1.default.join(userDataDir, "techyapi-offline-store.json");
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
                    websites: [],
                    apis: [],
                    schedules: [],
                    settings: {
                        theme: "dark",
                        defaultExportDirectory: path_1.default.join(electron_1.app.getPath("documents"), "TechyBoy Projects"),
                        stealthCrawlerEnabled: true,
                        offlineModeEnabled: true,
                        autoSaveEnabled: true,
                    },
                    cachedPreviews: {},
                };
                this.saveToDisk();
            }
            this.initialized = true;
        }
        catch (err) {
            console.error("[LocalOfflineStore] Initialization error:", err);
            this.data = { projects: [], websites: [], apis: [], settings: {} };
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
    static getCollection(collectionName) {
        this.initialize();
        return Array.isArray(this.data[collectionName]) ? this.data[collectionName] : [];
    }
    static saveItem(collectionName, item) {
        this.initialize();
        if (!item || !item.id)
            return false;
        if (!Array.isArray(this.data[collectionName])) {
            this.data[collectionName] = [];
        }
        const idx = this.data[collectionName].findIndex((x) => x.id === item.id);
        const stampedItem = {
            ...item,
            updatedAt: new Date().toISOString(),
            isSavedLocally: true,
        };
        if (idx !== -1) {
            this.data[collectionName][idx] = stampedItem;
        }
        else {
            this.data[collectionName].unshift(stampedItem);
        }
        // Keep up to 200 items per collection
        if (this.data[collectionName].length > 200) {
            this.data[collectionName] = this.data[collectionName].slice(0, 200);
        }
        return this.saveToDisk();
    }
    static deleteItem(collectionName, id) {
        this.initialize();
        if (!Array.isArray(this.data[collectionName]))
            return false;
        this.data[collectionName] = this.data[collectionName].filter((x) => x.id !== id);
        return this.saveToDisk();
    }
    // Convenience methods
    static getAllProjects() {
        return this.getCollection("projects");
    }
    static saveProject(project) {
        return this.saveItem("projects", project);
    }
    static deleteProject(id) {
        return this.deleteItem("projects", id);
    }
    static getWebsites() {
        return this.getCollection("websites");
    }
    static saveWebsite(website) {
        return this.saveItem("websites", website);
    }
    static deleteWebsite(id) {
        return this.deleteItem("websites", id);
    }
    static getApiKeys() {
        return this.getCollection("apis");
    }
    static saveApiKey(apiKey) {
        return this.saveItem("apis", apiKey);
    }
}
exports.LocalOfflineStore = LocalOfflineStore;
