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
  getAllProjects: () => Promise<any[]>;
  saveProject: (project: any) => Promise<boolean>;
  deleteProject: (id: string) => Promise<boolean>;
}

export interface NativeWindowControls {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  isMaximized: () => Promise<boolean>;
}

export interface CloneForgeNativeAPI {
  isNativeDesktop: boolean;
  platform: string;
  getSystemInfo: () => Promise<NativeSystemInfo>;
  showNotification: (title: string, body: string) => Promise<void>;
  exportToFolder: (options: {
    suggestedFolderName?: string;
    files: Record<string, string>;
    domain?: string;
  }) => Promise<NativeExportResult>;
  openInVsCode: (folderPath: string) => Promise<{ success: boolean; error?: string }>;
  openFolder: (folderPath: string) => Promise<{ success: boolean; error?: string }>;
  localHarvest?: (url: string) => Promise<any>;
  localStore: NativeStoreAPI;
  windowControls: NativeWindowControls;
}

declare global {
  interface Window {
    cloneForgeNative?: CloneForgeNativeAPI;
  }
}
