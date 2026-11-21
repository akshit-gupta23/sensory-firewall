import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("sf", { source: (): Promise<string | null> => ipcRenderer.invoke("source") });
