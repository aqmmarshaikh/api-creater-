export interface NativeSystemInfo {
  os: string;
  arch: string;
  isOffline: boolean;
  appVersion: string;
  userDataPath: string;
}

export interface NativeExportResult {
  success: boolean;
  canceled?: boolean;
  path?: string;
  error?: string;
}

export interface NativeStoreAPI {
  get: (key: string) => Promise<any>;
  set: (key: string, value: any) => Promise<boolean>;
  delete: (key: string) => Promise<boolean>;
  getCollection: (collectionName: string) => Promise<any[]>;
  saveItem: (collectionName: string, item: any) => Promise<boolean>;
  deleteItem: (collectionName: string, id: string) => Promise<boolean>;

  // Convenience methods for platform modules
  getAllProjects: () => Promise<any[]>;
  saveProject: (project: any) => Promise<boolean>;
  deleteProject: (id: string) => Promise<boolean>;

  getWebsites: () => Promise<any[]>;
  saveWebsite: (website: any) => Promise<boolean>;
  deleteWebsite: (id: string) => Promise<boolean>;

  getApiKeys: () => Promise<any[]>;
  saveApiKey: (apiKey: any) => Promise<boolean>;
}

export interface NativeWindowControls {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  isMaximized: () => Promise<boolean>;
}

export interface TechyApiNativeAPI {
  isNativeDesktop: boolean;
  platform: string;
  appName: string;
  appVersion: string;
  getSystemInfo: () => Promise<NativeSystemInfo>;
  showNotification: (title: string, body: string) => Promise<void>;
  exportToFolder: (options: {
    suggestedFolderName?: string;
    files: Record<string, string>;
    domain?: string;
  }) => Promise<NativeExportResult>;
  exportDataToFile: (options: {
    defaultFileName: string;
    content: string;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<NativeExportResult>;
  openInVsCode: (folderPath: string) => Promise<{ success: boolean; error?: string }>;
  openFolder: (folderPath: string) => Promise<{ success: boolean; error?: string }>;
  navigateTo: (route: string) => void;
  localStore: NativeStoreAPI;
  windowControls: NativeWindowControls;
}

// Backward-compatibility alias
export type CloneForgeNativeAPI = TechyApiNativeAPI;

declare global {
  interface Window {
    techyApiNative?: TechyApiNativeAPI;
    cloneForgeNative?: TechyApiNativeAPI;
  }
}
