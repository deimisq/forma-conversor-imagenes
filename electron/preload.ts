import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('imageDesk', {
  selectDocuments: (kind: string) => ipcRenderer.invoke('documents:select', kind),
  convertDocuments: (value: unknown) => ipcRenderer.invoke('documents:convert', value),
  onDocumentProgress: (callback: (value: { done: number; total: number }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, value: { done: number; total: number }) => callback(value)
    ipcRenderer.on('documents:progress', listener)
    return () => ipcRenderer.removeListener('documents:progress', listener)
  },
  probeHeic: (force?: boolean) => ipcRenderer.invoke('tools:heic-probe', force),
  openHevcStore: () => ipcRenderer.invoke('app:hevc-store'),
  openSponsors: () => ipcRenderer.invoke('app:sponsor'),
  getBackgroundPreferences: () => ipcRenderer.invoke('app:background-read'),
  setBackgroundPreferences: (value: unknown) => ipcRenderer.invoke('app:background-write', value),
  watchStatus: () => ipcRenderer.invoke('tools:watch-status'),
  addWatch: (value: unknown) => ipcRenderer.invoke('tools:watch-add', value),
  removeWatch: (id: string) => ipcRenderer.invoke('tools:watch-remove', id),
  startWatching: (id?: string) => ipcRenderer.invoke('tools:watch-start', id),
  stopWatching: (id?: string) => ipcRenderer.invoke('tools:watch-stop', id),
  onWatchState: (callback: (value: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, value: unknown) => callback(value)
    ipcRenderer.on('tools:watch-state', listener)
    return () => ipcRenderer.removeListener('tools:watch-state', listener)
  },
  loadTools: () => ipcRenderer.invoke('tools:load'),
  saveTools: (value: unknown) => ipcRenderer.invoke('tools:preferences', value),
  savePreset: (value: unknown) => ipcRenderer.invoke('tools:preset-save', value),
  deletePreset: (id: string) => ipcRenderer.invoke('tools:preset-delete', id),
  selectWatermark: () => ipcRenderer.invoke('tools:watermark'),
  preview: (value: unknown) => ipcRenderer.invoke('tools:preview', value),
  getPreferences: () => ipcRenderer.invoke('preferences:read'),
  setPreferences: (value: unknown) => ipcRenderer.invoke('preferences:write', value),
  cancelInspection: () => ipcRenderer.invoke('files:cancel-inspection'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  getLanguage: () => ipcRenderer.invoke('app:language'),
  setLanguage: (language: 'es' | 'en') => ipcRenderer.invoke('app:set-language', language),
  checkForUpdates: () => ipcRenderer.invoke('updates:check'),
  openStoreUpdates: () => ipcRenderer.invoke('updates:open-store'),
  downloadUpdate: () => ipcRenderer.invoke('updates:download'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  selectFiles: () => ipcRenderer.invoke('files:select'),
  selectFolder: () => ipcRenderer.invoke('files:select-folder'),
  selectOutput: () => ipcRenderer.invoke('folder:select-output'),
  defaultOutput: () => ipcRenderer.invoke('folder:default-output'),
  inspectFiles: (paths: string[]) => ipcRenderer.invoke('files:inspect', paths),
  convert: (options: unknown) => ipcRenderer.invoke('conversion:start', options),
  cancel: () => ipcRenderer.invoke('conversion:cancel'),
  openFolder: (folder: string) => ipcRenderer.invoke('folder:open', folder),
  onProgress: (callback: (payload: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => callback(payload)
    ipcRenderer.on('conversion:progress', listener)
    return () => ipcRenderer.removeListener('conversion:progress', listener)
  },
  onUpdateState: (callback: (payload: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => callback(payload)
    ipcRenderer.on('updates:state', listener)
    return () => ipcRenderer.removeListener('updates:state', listener)
  },
  takeLaunchPaths: () => ipcRenderer.invoke('app:launch-paths'),
  exportReport: (rows: unknown) => ipcRenderer.invoke('report:export', rows),
  onOpenPaths: (callback: (paths: string[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, paths: string[]) => callback(paths)
    ipcRenderer.on('app:open-paths', listener)
    return () => ipcRenderer.removeListener('app:open-paths', listener)
  },
  onDroppedFiles: (callback: (paths: string[]) => void) => {
    const listener = (event: DragEvent) => {
      if (event.type !== 'drop' || !event.dataTransfer) return
      const paths = Array.from(event.dataTransfer.files).map((file) => webUtils.getPathForFile(file)).filter(Boolean)
      if (paths.length) {
        event.preventDefault()
        callback(paths)
      }
    }
    window.addEventListener('drop', listener)
    return () => window.removeEventListener('drop', listener)
  },
})
