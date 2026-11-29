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
      this.storePath = path.join(userDataDir, "cloneforge-offline-store.json");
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
          settings: {
            theme: "dark",
            defaultExportDirectory: path.join(app.getPath("documents"), "CloneForge Projects"),
            stealthCrawlerEnabled: true,
            offlineModeEnabled: true,
          },
          lastActiveProjectId: null,
          cachedPreviews: {},
        };
        this.saveToDisk();
      }
      this.initialized = true;
    } catch (err) {
      console.error("[LocalOfflineStore] Initialization error:", err);
      this.data = { projects: [], settings: {} };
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

  public static getAllProjects(): any[] {
    this.initialize();
    return Array.isArray(this.data.projects) ? this.data.projects : [];
  }

  public static saveProject(project: any): boolean {
    this.initialize();
    if (!project || !project.id) return false;

    if (!Array.isArray(this.data.projects)) {
      this.data.projects = [];
    }

    const idx = this.data.projects.findIndex((p: any) => p.id === project.id);
    const stampedProject = {
      ...project,
      updatedAt: new Date().toISOString(),
      isSavedLocally: true,
    };

    if (idx !== -1) {
      this.data.projects[idx] = stampedProject;
    } else {
      this.data.projects.unshift(stampedProject);
    }

    // Keep up to 100 recent offline projects
    if (this.data.projects.length > 100) {
      this.data.projects = this.data.projects.slice(0, 100);
    }

    return this.saveToDisk();
  }

  public static deleteProject(id: string): boolean {
    this.initialize();
    if (!Array.isArray(this.data.projects)) return true;
    this.data.projects = this.data.projects.filter((p: any) => p.id !== id);
    return this.saveToDisk();
  }
}
