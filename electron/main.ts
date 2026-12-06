import { t, language, isLanguage, setLanguage, systemLanguage } from '../shared/locale'
import { startFolderWatcher, validateWatchFolders, type WatchStatus } from './folder-watcher.ts'
import { validateWatchEntries, type WatchEntry, type WatchView } from './watch-entries.ts'
import { toolMessage } from '../shared/tool-errors.ts'
import { collectImageEntries, supportedInputs } from './files.ts'
import { runDocumentWorker } from './document-runner.ts'
import { storeManaged, updateCheckInterval, checkForUpdates, openStoreUpdates, downloadUpdate, installUpdate } from './updater'
import { currentRelease } from '../shared/release'
import { consumeReleaseNotice } from './release-notice'
import { readLanguage, writeLanguage, readConversionPreferences, writeConversionPreferences } from './preferences'
import { readBackgroundPreferences, writeBackgroundPreferences, type BackgroundPreferences } from './preferences'
import { createOutputEncoder, createPreview, dedupeFiles, destinationDirectory, plannedOutputs, validateConversionOptions, writeNamedOutput } from './conversion.ts'
import type { ConversionOptions } from './conversion.ts'
import { createSettingsStore, createWatchStore } from './settings-store.ts'
import { launchPaths } from '../shared/launch.ts'
import { buildReportCsv, parseReportRows } from '../shared/report.ts'
import { existsSync } from 'node:fs'
import { app, BrowserWindow, dialog, ipcMain, Menu, Notification, shell, Tray } from 'electron'
import fs from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

let win: BrowserWindow | null
// Manual conversions/documents and the folder watcher cancel independently.
let cancelRequested = false
let conversionInProgress = false
let closeAfterConversion = false
let inspectionCancelled = false
let inspectionInProgress = false
let releaseNoticePending = false
let background: BackgroundPreferences = { closeAction: 'ask', watchNotifications: true }
let tray: Tray | undefined
// "Open with" paths wait here until the renderer asks for them; afterwards they are pushed.
let pendingLaunchPaths: string[] = []
let rendererReady = false
function receiveLaunchArgs(argv: string[]) {
  const paths = launchPaths(argv.slice(app.isPackaged ? 1 : 2), existsSync)
  if (!paths.length) return
  if (rendererReady && win && !win.isDestroyed()) win.webContents.send('app:open-paths', paths)
  else pendingLaunchPaths = [...pendingLaunchPaths, ...paths].slice(0, 200)
}
let exiting = false
let closePromptOpen = false
const local = (es: string, en: string) => language === 'en' ? en : es
function restoreWindow() { if (!win || win.isDestroyed()) return; win.setSkipTaskbar(false); if (win.isMinimized()) win.restore(); win.show(); win.focus() }
function requestExit() { exiting = true; win?.close() }
function ensureTray() {
  if (!tray) {
    tray = new Tray(path.join(process.env.VITE_PUBLIC!, 'forma-logo.png'))
    tray.on('click', restoreWindow)
    tray.on('double-click', restoreWindow)
    tray.on('right-click', () => { updateTray(); tray?.popUpContextMenu() })
  }
  updateTray()
}
function updateTray() {
  if (!tray) return
  tray.setToolTip(watchActive() ? local('Forma · Vigilando carpeta', 'Forma · Watching folder') : 'Forma')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: local('Abrir Forma', 'Open Forma'), click: restoreWindow },
    { label: local('Detener vigilancia', 'Stop watching'), enabled: watchActive(), click: () => void setWatching(undefined, false).catch(error => console.error('Stop watching:', error)) },
    { type: 'separator' },
    { label: local('Salir de Forma', 'Quit Forma'), click: requestExit },
  ]))
}
function notifyWatch(title: string, body: string) {
  if (!background.watchNotifications || !Notification.isSupported() || exiting) return
  try { const notice = new Notification({ title, body, silent: true }); notice.on('click', restoreWindow); notice.show() }
  catch (error) { console.error('Watch notification:', error) }
}
let watchNoticeTimer: ReturnType<typeof setTimeout> | undefined
let watchNoticeCompleted = 0
let watchNoticeFailed = 0
function flushWatchNotice() {
  clearTimeout(watchNoticeTimer); watchNoticeTimer = undefined
  if (watchNoticeCompleted || watchNoticeFailed) notifyWatch(local('Carpeta vigilada · Resultado', 'Watched folder · Result'), local(`${watchNoticeCompleted} imágenes convertidas; ${watchNoticeFailed} errores.`, `${watchNoticeCompleted} images converted; ${watchNoticeFailed} errors.`))
  watchNoticeCompleted = 0; watchNoticeFailed = 0
}
// Same order of magnitude as the 500-file document cap, but images are cheap to list.
const maxInspectedFiles = 5000
async function collectImages(paths: string[], errors: { path: string; message: string }[], roots: Record<string, string>, onLimit: () => void): Promise<string[]> {
  const entries = await collectImageEntries(paths, { limit: maxInspectedFiles, onLimit, cancelled: () => inspectionCancelled, onError: (file, error) => errors.push({ path: file, message: toolMessage(error, language) }) })
  for (const entry of entries) roots[entry.path] = entry.sourceRoot
  return entries.map(entry => entry.path)
}

let watcherProcessing = false
function sendProgress(payload: Record<string, unknown>) {
  if (watcherProcessing) return
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send('conversion:progress', payload)
}

async function convertBatch(options: ConversionOptions, cancelled: () => boolean) {
  // Keep missing inputs in the batch so Sharp reports an error for each one.
  const { files, sequence } = dedupeFiles(options.files, options.sequence)
  const outputDir = options.outputDir || path.join(app.getPath('pictures'), t('Imagenes convertidas'))
  await fs.mkdir(outputDir, { recursive: true })
  let nextIndex = 0
  let completed = 0
  const totals = { total: files.length, completed: 0, failed: 0, cancelled: false, outputDir, inputBytes: 0, outputBytes: 0 }
  sendProgress({ type: 'start', ...totals })

  const worker = async () => {
    while (true) {
      if (cancelled()) return
      const index = nextIndex++
      if (index >= files.length) return
      const input = files[index]
      sendProgress({ type: 'file', input, status: 'converting' })
      const outputs: string[] = []
      try {
        const directory = destinationDirectory(outputDir, input, options.sourceRoots[input] || path.dirname(input), options.preserveFolders)
        await fs.mkdir(directory, { recursive: true })
        // One file per selected format; any failure rolls back this input's other outputs.
        const result = { size: 0 }
        for (const planned of await plannedOutputs(input, options, sequence?.[index] ?? index)) {
          outputs.push(await writeNamedOutput(await createOutputEncoder(input, planned.settings), directory, planned.filename))
          result.size += (await fs.stat(outputs[outputs.length - 1])).size
        }
        // The input may vanish after a successful write; that must not discard the output.
        const inputSize = (await fs.stat(input).catch(() => undefined))?.size ?? 0
        totals.inputBytes += inputSize
        totals.outputBytes += result.size
        completed++
        totals.completed = completed
        sendProgress({ type: 'file', input, output: outputs[0], outputs, outputSize: result.size, status: 'done' })
      } catch (error) {
        for (const output of outputs) await fs.unlink(output).catch(() => {})
        totals.failed++
        sendProgress({ type: 'file', input, status: 'error', message: toolMessage(error, language) })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker))
  totals.cancelled = cancelled()
  sendProgress({ type: 'finish', ...totals })
  return totals
}

function handle(channel: string, listener: (event: Electron.IpcMainInvokeEvent, ...args: any[]) => unknown) {
  ipcMain.handle(channel, async (event, ...args) => {
    const expected = VITE_DEV_SERVER_URL || pathToFileURL(path.join(RENDERER_DIST, 'index.html')).href
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== expected) throw new Error('Untrusted IPC sender')
    try { return await listener(event, ...args) }
    catch (error) { throw new Error(toolMessage(error, language)) }
  })
}
let settingsStore: ReturnType<typeof createSettingsStore> | undefined
function advancedStore() {
  return settingsStore ??= createSettingsStore(path.join(app.getPath('userData'), 'tools-settings.json'))
}
type WatchRun = { entry: WatchEntry; watcher?: Awaited<ReturnType<typeof startFolderWatcher>>; cancel: boolean; state: WatchStatus }
const watches = new Map<string, WatchRun>()
let watchesLoaded: Promise<void> | undefined
let startingWatcher = false
let watchStoreInstance: ReturnType<typeof createWatchStore> | undefined
const watchStore = () => watchStoreInstance ??= createWatchStore(path.join(app.getPath('userData'), 'watch-folders.json'))
const idleWatch = (entry: WatchEntry, message?: string): WatchStatus => ({ active: false, processing: false, completed: 0, failed: 0, source: entry.source, output: entry.output, message })
const watchActive = () => startingWatcher || [...watches.values()].some(run => run.state.active)
const watchViews = (): WatchView[] => [...watches.values()].map(run => ({ ...run.entry, status: run.state }))
function loadWatches() {
  return watchesLoaded ??= watchStore().load().then(entries => { for (const entry of entries) watches.set(entry.id, { entry, cancel: false, state: idleWatch(entry) }) })
    .catch(error => { watchesLoaded = undefined; throw error })
}
const persistWatches = () => watchStore().save([...watches.values()].map(run => run.entry))
function reportWatcher(id: string, state: WatchStatus) {
  const run = watches.get(id)
  if (!run) return
  const previous = run.state
  if (state.processing && !previous.processing && !watchNoticeTimer) {
    notifyWatch(local('Convirtiendo imágenes de la carpeta vigilada', 'Converting watched folder images'), path.basename(state.source))
  }
  watchNoticeCompleted += Math.max(0, state.completed - previous.completed)
  watchNoticeFailed += Math.max(0, state.failed - previous.failed)
  if (state.completed > previous.completed || state.failed > previous.failed) {
    clearTimeout(watchNoticeTimer)
    watchNoticeTimer = setTimeout(flushWatchNotice, 3000)
  }
  run.state = state
  updateTray()
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send('tools:watch-state', watchViews())
}
function stopWatcher(run: WatchRun) { run.cancel = true; run.watcher?.stop(); run.watcher = undefined }
async function startWatcher(run: WatchRun) {
  if (run.state.active) return
  const { entry } = run
  run.cancel = false
  let sequence = 0
  try {
    const validated = validateConversionOptions({ ...entry.settings, files: [entry.source], outputDir: entry.output })
    run.watcher = await startFolderWatcher({ source: entry.source, output: entry.output, includeExisting: entry.includeExisting, extensions: supportedInputs,
      available: () => !conversionInProgress && !previewInProgress && !closeAfterConversion,
      report: state => reportWatcher(entry.id, state),
      process: async (file, source, output) => {
        conversionInProgress = true; watcherProcessing = true
        try {
          const result = await convertBatch({ ...validated, files: [file], sequence: [sequence++], sourceRoots: { [file]: source }, outputDir: output }, () => run.cancel)
          if (result.failed || result.cancelled || !result.completed) throw new Error(t('No se pudo convertir.'))
        } finally { conversionInProgress = false; watcherProcessing = false; if (closeAfterConversion) win?.close() }
      },
    })
  } catch (error) { reportWatcher(entry.id, idleWatch(entry, toolMessage(error, 'es'))) }
}
async function setWatching(ids: string[] | undefined, enabled: boolean) {
  await loadWatches()
  const runs = [...watches.values()].filter(run => !ids || ids.includes(run.entry.id))
  for (const run of runs) run.entry = { ...run.entry, enabled }
  startingWatcher = true
  try {
    for (const run of runs) { if (enabled) await startWatcher(run); else stopWatcher(run) }
  } finally { startingWatcher = false }
  await persistWatches()
  return watchViews()
}
function watchIds(value: unknown) {
  if (value !== undefined && typeof value !== 'string') throw new Error('Opciones de vigilancia inválidas.')
  if (value !== undefined && !watches.has(value)) throw new Error('No se encontró la carpeta vigilada.')
  return value === undefined ? undefined : [value]
}
handle('tools:watch-status', async () => { await loadWatches(); return watchViews() })
handle('app:background-read', () => background)
handle('app:background-write', async (_event, value: unknown) => {
  background = await writeBackgroundPreferences(app.getPath('userData'), value)
  if (!background.watchNotifications) { clearTimeout(watchNoticeTimer); watchNoticeTimer = undefined; watchNoticeCompleted = 0; watchNoticeFailed = 0 }
  return background
})
handle('tools:watch-stop', async (_event, id: unknown) => { await loadWatches(); return setWatching(watchIds(id), false) })
handle('tools:watch-start', async (_event, id: unknown) => {
  if (startingWatcher || conversionInProgress || previewInProgress) throw new Error('Ya hay una conversión en curso.')
  await loadWatches()
  return setWatching(watchIds(id), true)
})
handle('tools:watch-add', async (_event, value: unknown) => {
  await loadWatches()
  const draft = { ...(value as object), id: randomUUID(), enabled: false } as WatchEntry
  const entries = validateWatchEntries([...[...watches.values()].map(run => run.entry), draft])
  const folders = await validateWatchFolders(draft.source, draft.output)
  const entry = { ...entries[entries.length - 1], ...folders }
  // Saving revalidates the whole list with the canonical (realpath) folders.
  await watchStore().save([...[...watches.values()].map(run => run.entry), entry])
  watches.set(entry.id, { entry, cancel: false, state: idleWatch(entry) })
  return watchViews()
})
handle('tools:watch-remove', async (_event, id: unknown) => {
  await loadWatches()
  const ids = watchIds(id)
  if (!ids) throw new Error('Opciones de vigilancia inválidas.')
  stopWatcher(watches.get(ids[0])!)
  watches.delete(ids[0])
  await persistWatches()
  updateTray()
  return watchViews()
})
handle('tools:load', async () => {
  const exists = existsSync(path.join(app.getPath('userData'), 'tools-settings.json'))
  const store = advancedStore()
  const data = await store.load()
  if (!exists) {
    const legacy = await readConversionPreferences(app.getPath('userData'))
    if (legacy) return store.savePreferences({ ...data.preferences, format: legacy.format, quality: legacy.quality, outputDirectory: legacy.outputDir })
  }
  return data
})
handle('tools:preferences', (_event, value: unknown) => advancedStore().savePreferences(value))
handle('tools:preset-save', (_event, value: unknown) => advancedStore().savePreset(value))
handle('tools:preset-delete', (_event, id: unknown) => advancedStore().deletePreset(id))
handle('tools:watermark', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: t('Imágenes'), extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
  return result.canceled ? null : result.filePaths[0]
})
let previewInProgress = false
handle('tools:preview', async (_event, value: unknown) => {
  if (conversionInProgress || previewInProgress || watchActive()) throw new Error('Ya hay una conversión en curso.')
  const options = validateConversionOptions(value)
  previewInProgress = true
  try { return await createPreview(options.files[0], options, options.sequence?.[0] ?? 0) }
  finally { previewInProgress = false; if (closeAfterConversion) win?.close() }
})
handle('preferences:read', () => readConversionPreferences(app.getPath('userData')))
handle('preferences:write', (_event, value: unknown) => writeConversionPreferences(app.getPath('userData'), value))

handle('files:select', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'], filters: [{ name: t('Imágenes'), extensions: [...supportedInputs].map((extension) => extension.slice(1)) }] })
  return result.canceled ? [] : result.filePaths
})

handle('files:select-folder', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
  return result.canceled ? [] : result.filePaths
})

handle('folder:select-output', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
  return result.canceled ? null : result.filePaths[0]
})
handle('folder:default-output', () => path.join(app.getPath('pictures'), t('Imagenes convertidas')))

handle('conversion:start', async (_event, options: ConversionOptions) => {
  if (conversionInProgress || previewInProgress || watchActive()) throw new Error('Ya hay una conversión en curso.')
  options = validateConversionOptions(options)
  conversionInProgress = true
  cancelRequested = false
  try {
    return await convertBatch(options, () => cancelRequested)
  } finally {
    conversionInProgress = false
    if (closeAfterConversion) win?.close()
  }
})
handle('conversion:cancel', () => { cancelRequested = true })
handle('documents:select', async (_event, kind: string) => {
  const pdf = ['pages', 'merge', 'split', 'optimize'].includes(kind)
  const result = await dialog.showOpenDialog({ properties: kind === 'pages' || kind === 'split' ? ['openFile'] : ['openFile', 'multiSelections'], filters: [{ name: pdf ? 'PDF' : t('Imágenes'), extensions: pdf ? ['pdf'] : kind === 'heic' ? ['heic', 'heif'] : kind === 'tiff' ? ['tif', 'tiff'] : [...supportedInputs].map(extension => extension.slice(1)) }] })
  return result.canceled ? [] : result.filePaths
})
handle('documents:convert', async (_event, request: unknown) => {
  if (conversionInProgress || previewInProgress || watchActive()) throw new Error('Ya hay una conversión en curso.')
  conversionInProgress = true; cancelRequested = false
  try {
    const { outputs, failures } = await runDocumentWorker(request, () => cancelRequested, (done, total) => win?.webContents.send('documents:progress', { done, total }))
    return { outputs, failures: failures.map(failure => ({ file: failure.file, message: toolMessage(new Error(failure.message), language) })) }
  } finally { conversionInProgress = false; if (closeAfterConversion) win?.close() }
})
handle('folder:open', async (_event, folder: unknown) => {
  if (typeof folder !== 'string' || !path.isAbsolute(folder) || !(await fs.stat(folder)).isDirectory()) throw new Error(t('Carpeta inválida.'))
  const error = await shell.openPath(folder)
  if (error) throw new Error(error)
})
handle('app:launch-paths', () => { rendererReady = true; const paths = pendingLaunchPaths; pendingLaunchPaths = []; return paths })
handle('report:export', async (_event, value: unknown) => {
  const rows = parseReportRows(value)
  const result = await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath('documents'), 'forma-report.csv'), filters: [{ name: 'CSV', extensions: ['csv'] }] })
  if (result.canceled || !result.filePath) return null
  await fs.writeFile(result.filePath, buildReportCsv(rows), 'utf8')
  return result.filePath
})
handle('app:version', () => app.getVersion())
handle('app:sponsor', () => shell.openExternal('https://github.com/sponsors/deimisq'))
handle('app:language', () => language)
let savingLanguage = false
handle('app:set-language', async (_event, value: unknown) => {
  if (!isLanguage(value) || savingLanguage) throw new Error(t('No se pudo guardar el idioma.'))
  savingLanguage = true
  try {
    await writeLanguage(app.getPath('userData'), value)
    setLanguage(value)
    updateTray()
    for (const window of BrowserWindow.getAllWindows()) window.setTitle(t('Forma | Conversor de Imágenes'))
    return value
  } finally {
    savingLanguage = false
  }
})
handle('updates:check', () => checkForUpdates())
handle('updates:open-store', () => openStoreUpdates())
handle('updates:download', () => downloadUpdate())
handle('updates:install', () => installUpdate(() => conversionInProgress || previewInProgress || watchActive()))

handle('files:cancel-inspection', () => { inspectionCancelled = true })
handle('files:inspect', async (_event, filePaths: string[]) => {
  if (!Array.isArray(filePaths) || !filePaths.every((file) => typeof file === 'string' && path.isAbsolute(file))) throw new Error(t('Rutas inválidas.'))
  if (inspectionInProgress) throw new Error(t('Ya hay una búsqueda en curso.'))
  inspectionInProgress = true
  inspectionCancelled = false
  const errors: { path: string; message: string }[] = []
  let truncated = false
  try {
    const roots: Record<string, string> = Object.create(null)
    const files = await collectImages(filePaths, errors, roots, () => { truncated = true })
    const inspected: { path: string; name: string; size: number; sourceRoot: string }[] = []
    for (let start = 0; start < files.length; start += 200) {
      if (inspectionCancelled) break
      const batch = files.slice(start, start + 200)
      const metadata = await Promise.all(batch.map(async (file) => {
        try {
          const stats = await fs.stat(file)
          return { path: file, name: path.basename(file), size: stats.size, sourceRoot: roots[file] }
        } catch (error) {
          errors.push({ path: file, message: error instanceof Error ? error.message : t('No se pudo leer el archivo.') })
          return null
        }
      }))
      for (const file of metadata) if (file) inspected.push(file)
    }
    return { files: inspected, errors, cancelled: inspectionCancelled, truncated }
  } finally { inspectionInProgress = false }
})

function createWindow() {
  win = new BrowserWindow({
    show: false,
    width: 1100,
    height: 760,
    minWidth: 760,
    minHeight: 600,
    title: t('Forma | Conversor de Imágenes'),
    backgroundColor: '#f5f6f2',
    autoHideMenuBar: true,
    icon: path.join(process.env.VITE_PUBLIC, 'forma-logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })
  win.setMenuBarVisibility(false)
  win.on('query-session-end', () => { exiting = true })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  win.webContents.session.setPermissionCheckHandler(() => false)
  win.on('close', (event) => {
    if (!exiting) {
      event.preventDefault()
      if (closePromptOpen) return
      void (async () => {
        closePromptOpen = true
        try {
          let action = background.closeAction
          if (action === 'ask') {
            const answer = await dialog.showMessageBox(win!, {
              type: 'question', title: 'Forma', message: local('¿Quieres cerrar Forma o mantenerla en la bandeja del sistema?', 'Quit Forma or keep it in the system tray?'),
              detail: local('Al ocultarla, la vigilancia y las conversiones continúan. Puedes abrirla o salir desde su icono junto al reloj.', 'When hidden, watching and conversions continue. Open or quit it using its icon beside the clock.'),
              buttons: [local('Cerrar Forma', 'Quit Forma'), local('Ocultar en la bandeja', 'Hide in tray'), local('Cancelar', 'Cancel')], defaultId: 1, cancelId: 2,
              checkboxLabel: local('Recordar mi elección', 'Remember my choice'), checkboxChecked: false, noLink: true,
            })
            if (answer.response === 2) return
            action = answer.response === 1 ? 'hide' : 'quit'
            if (answer.checkboxChecked) background = await writeBackgroundPreferences(app.getPath('userData'), { ...background, closeAction: action })
          }
          if (action === 'hide') { ensureTray(); win?.hide(); win?.setSkipTaskbar(true) }
          else requestExit()
        } catch (error) { console.error('Close action:', error); restoreWindow() }
        finally { closePromptOpen = false }
      })()
      return
    }
    for (const run of watches.values()) run.watcher?.stop()
    if (!conversionInProgress && !previewInProgress) return
    event.preventDefault()
    // Stop queued work, finish active encoders, then close without partial files.
    closeAfterConversion = true
    cancelRequested = true
    for (const run of watches.values()) run.cancel = true
  })
  win.once('ready-to-show', () => {
    win?.maximize()
    win?.show()
    if (releaseNoticePending && win) {
      releaseNoticePending = false
      const date = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-UY', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${currentRelease.date}T00:00:00Z`))
      void dialog.showMessageBox(win, {
        type: 'info',
        title: `${t('Novedades de Forma')} ${app.getVersion()}`,
        message: `${t('Forma se actualizó a la versión')} ${app.getVersion()}`,
        detail: `${date}\n\n${currentRelease.notes[language].map((note) => `• ${note}`).join('\n\n')}`,
        buttons: [t('Entendido')],
        defaultId: 0,
        noLink: true,
      }).catch((error) => console.error('Release notice:', error))
    }
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('before-quit', () => { exiting = true; for (const run of watches.values()) run.watcher?.stop(); clearTimeout(watchNoticeTimer) })
app.on('will-quit', () => { tray?.destroy(); tray = undefined })

const singleInstance = app.requestSingleInstanceLock()
if (!singleInstance) app.quit()
else app.on('second-instance', (_event, argv) => { restoreWindow(); receiveLaunchArgs(argv) })

app.whenReady().then(async () => {
  if (!singleInstance) return
  if (process.platform === 'win32' && !storeManaged) app.setAppUserModelId('com.forma.imageconverter')
  background = await readBackgroundPreferences(app.getPath('userData'))
  setLanguage(await readLanguage(app.getPath('userData'), systemLanguage(app.getPreferredSystemLanguages())))
  try {
    releaseNoticePending = await consumeReleaseNotice(app.getPath('userData'), app.getVersion())
  } catch (error) {
    // A read-only profile must never prevent the app from opening.
    console.error('Release notice state:', error)
  }
  Menu.setApplicationMenu(null)
  createWindow()
  receiveLaunchArgs(process.argv)
  // Entries left running when the app last closed resume; failures show as that entry's status.
  void loadWatches().then(() => setWatching([...watches.values()].filter(run => run.entry.enabled).map(run => run.entry.id), true)).catch(error => console.error('Resume watching:', error))
  if (app.isPackaged && !storeManaged) {
    setTimeout(() => void checkForUpdates(), 10_000)
    setInterval(() => void checkForUpdates(), updateCheckInterval)
  }
})
