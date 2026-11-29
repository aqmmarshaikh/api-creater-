import fs from "fs";
import path from "path";
import { app } from "electron";

export class LocalOfflineStore {
  private static storePath: string | null = null;
  private static data: Record<string, any> = {};
  private static initialized = false;

  private static getStoreFilePath(): string {
    if (!this.storePath) {
      const userDataDir = app.getPath("userData");
      if (!fs.existsSync(userDataDir)) {
        fs.mkdirSync(userDataDir, { recursive: true });
      }
      this.storePath = path.join(userDataDir, "techyapi-offline-store.json");
    }
    return this.storePath;
  }

  public static initialize(): void {
    if (this.initialized) return;
    try {
      const filePath = this.getStoreFilePath();
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        this.data = JSON.parse(raw);
      } else {
        this.data = {
          projects: [],
          websites: [],
          apis: [],
          schedules: [],
          settings: {
            theme: "dark",
            defaultExportDirectory: path.join(app.getPath("documents"), "TechyBoy Projects"),
            stealthCrawlerEnabled: true,
            offlineModeEnabled: true,
            autoSaveEnabled: true,
          },
          cachedPreviews: {},
        };
        this.saveToDisk();
      }
      this.initialized = true;
    } catch (err) {
      console.error("[LocalOfflineStore] Initialization error:", err);
      this.data = { projects: [], websites: [], apis: [], settings: {} };
    }
  }

  private static saveToDisk(): boolean {
    try {
      const filePath = this.getStoreFilePath();
      const tmpPath = `${filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), "utf-8");
      fs.renameSync(tmpPath, filePath);
      return true;
    } catch (err) {
      console.error("[LocalOfflineStore] Save error:", err);
      return false;
    }
  }

  public static get(key: string): any {
    this.initialize();
    return this.data[key];
  }

  public static set(key: string, value: any): boolean {
    this.initialize();
    this.data[key] = value;
    return this.saveToDisk();
  }

  public static delete(key: string): boolean {
    this.initialize();
    delete this.data[key];
    return this.saveToDisk();
  }

  public static getCollection(collectionName: string): any[] {
    this.initialize();
    return Array.isArray(this.data[collectionName]) ? this.data[collectionName] : [];
  }

  public static saveItem(collectionName: string, item: any): boolean {
    this.initialize();
    if (!item || !item.id) return false;

    if (!Array.isArray(this.data[collectionName])) {
      this.data[collectionName] = [];
    }

    const idx = this.data[collectionName].findIndex((x: any) => x.id === item.id);
    const stampedItem = {
      ...item,
      updatedAt: new Date().toISOString(),
      isSavedLocally: true,
    };

    if (idx !== -1) {
      this.data[collectionName][idx] = stampedItem;
    } else {
      this.data[collectionName].unshift(stampedItem);
    }

    // Keep up to 200 items per collection
    if (this.data[collectionName].length > 200) {
      this.data[collectionName] = this.data[collectionName].slice(0, 200);
    }

    return this.saveToDisk();
  }

  public static deleteItem(collectionName: string, id: string): boolean {
    this.initialize();
    if (!Array.isArray(this.data[collectionName])) return false;
    this.data[collectionName] = this.data[collectionName].filter((x: any) => x.id !== id);
    return this.saveToDisk();
  }

  // Convenience methods
  public static getAllProjects(): any[] {
    return this.getCollection("projects");
  }

  public static saveProject(project: any): boolean {
    return this.saveItem("projects", project);
  }

  public static deleteProject(id: string): boolean {
    return this.deleteItem("projects", id);
  }

  public static getWebsites(): any[] {
    return this.getCollection("websites");
  }

  public static saveWebsite(website: any): boolean {
    return this.saveItem("websites", website);
  }

  public static deleteWebsite(id: string): boolean {
    return this.deleteItem("websites", id);
  }

  public static getApiKeys(): any[] {
    return this.getCollection("apis");
  }

  public static saveApiKey(apiKey: any): boolean {
    return this.saveItem("apis", apiKey);
  }
}
