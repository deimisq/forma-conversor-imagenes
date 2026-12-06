<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { defaultSettings, validateSettings, type ConversionSettings, type SavedPreset } from '../../shared/advanced-settings.ts'
import type { WatchView } from '../../electron/watch-entries.ts'
import { toolMessage } from '../../shared/tool-errors.ts'
import { plannedFilename } from '../../shared/naming.ts'
const props = defineProps<{ modelValue: ConversionSettings; format: ConversionSettings['format']; quality: number; outputDirectory: string; language: 'es' | 'en'; busy: boolean; firstFile?: string; heicAvailable?: boolean; previewFiles?: { path: string; name: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [ConversionSettings]; apply: [ConversionSettings]; watching: [boolean]; 'probe-heic': [] }>()
const l = (es: string, en: string) => props.language === 'en' ? en : es
const settings = ref<ConversionSettings>(defaultSettings())
const presets = ref<SavedPreset[]>([])
const desk = () => window.imageDesk
const watches = ref<WatchView[]>([])
const watchPreset = ref('')
const watchSource = ref('')
const includeExisting = ref(false)
const background = ref({ closeAction: 'ask' as 'ask' | 'hide' | 'quit', watchNotifications: true })
const savingBackground = ref(false)
async function saveBackground() {
  savingBackground.value = true
  try { background.value = await window.imageDesk.setBackgroundPreferences({ ...background.value }) }
  catch (cause) { report(cause) }
  finally { savingBackground.value = false }
}
const startingWatch = ref(false)
let removeWatchListener = () => {}
const watchActive = computed(() => watches.value.some(item => item.status.active || item.status.processing))
function updateWatch(list: WatchView[]) { watches.value = list; emit('watching', watchActive.value) }
async function chooseWatchSource() { try { watchSource.value = (await window.imageDesk.selectFolder())[0] || watchSource.value } catch (cause) { report(cause) } }
async function addWatch() {
  startingWatch.value = true
  try {
    const preset = presets.value.find(item => item.id === watchPreset.value)
    updateWatch(await window.imageDesk.addWatch({ source: watchSource.value, output: props.outputDirectory, presetName: preset?.name ?? '', settings: JSON.parse(JSON.stringify(preset?.settings ?? current.value)), includeExisting: includeExisting.value }))
    watchSource.value = ''; error.value = ''
  } catch (cause) { report(cause) }
  finally { startingWatch.value = false }
}
async function watchAction(action: () => Promise<WatchView[]>) {
  startingWatch.value = true
  try { updateWatch(await action()); error.value = '' }
  catch (cause) { report(cause) }
  finally { startingWatch.value = false }
}
function watchStatusText(item: WatchView) {
  const state = item.status.processing ? l('Convirtiendo…', 'Converting…') : item.status.active ? l('Vigilando', 'Watching') : item.status.message ? l('Error', 'Error') : l('Detenida', 'Stopped')
  return `${state} · ${item.status.completed} ${l('correctas', 'completed')} · ${item.status.failed} ${l('fallidas', 'failed')}`
}
const selectedPreset = ref('')
const presetName = ref('')
const importInput = ref<HTMLInputElement | null>(null)
const previewSelection = ref('')
const previewInput = computed(() => props.previewFiles?.some(file => file.path === previewSelection.value) ? previewSelection.value : props.firstFile)
const previewIndex = computed(() => Math.max(0, props.previewFiles?.findIndex(file => file.path === previewInput.value) ?? 0))
function builtInPreset(kind: 'web' | 'catalog') {
  const next = defaultSettings()
  next.resize = { ...next.resize, mode: kind === 'web' ? 'bounds' : 'contain', width: kind === 'web' ? 1920 : 1200, height: kind === 'web' ? 1080 : 1200 }
  settings.value = next; selectedPreset.value = ''; presetName.value = kind === 'web' ? 'Web 1920' : l('Catálogo 1200', 'Catalog 1200')
  emit('apply', JSON.parse(JSON.stringify(next)))
}
async function importPreset(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  saving.value = true
  try {
    if (file.size > 1024 * 1024) throw new Error(l('El ajuste admite hasta 1 MB.', 'Preset files support up to 1 MB.'))
    const data = JSON.parse(await file.text())
    if (data?.version !== 1 || typeof data.name !== 'string') throw new Error(l('El archivo de ajuste no es válido.', 'Invalid preset file.'))
    const saved = await window.imageDesk.savePreset({ name: data.name, settings: validateSettings(data.settings) })
    presets.value = saved.presets; selectedPreset.value = saved.presets.find(item => item.name === data.name.trim())?.id || ''; applyPreset(); error.value = ''
  } catch (cause) { report(cause) }
  finally { input.value = ''; saving.value = false }
}
function exportPreset() {
  const preset = presets.value.find(item => item.id === selectedPreset.value)
  if (!preset) return
  const portable = JSON.parse(JSON.stringify(preset.settings)) as ConversionSettings
  portable.watermark.imagePath = ''
  if (portable.watermark.mode === 'image') portable.watermark.mode = 'none'
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, name: preset.name, settings: portable }, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'forma-preset.json'; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const dialog = ref<HTMLDialogElement | null>(null)
const ready = ref(false)
const saving = ref(false)
const previewing = ref(false)
const error = ref('')
const preview = ref<Awaited<ReturnType<Window['imageDesk']['preview']>> | null>(null)
const current = computed(() => ({ ...settings.value, format: props.format, quality: props.quality, outputs: settings.value.outputs.filter(item => item !== props.format) }))
const allFormats: ConversionSettings['format'][] = ['jpeg', 'png', 'webp', 'avif', 'tiff', 'gif', 'heic']
const encoderFormats = computed(() => [props.format, ...current.value.outputs])
const compare = ref<'side' | 'slider'>('side')
const zoomed = ref(false)
const split = ref(50)
const plannedName = computed(() => { try { return props.firstFile ? plannedFilename(props.firstFile, current.value, 0) : '' } catch { return l('Revisa las opciones de nombre.', 'Review the naming options.') } })
let timer: ReturnType<typeof setTimeout> | undefined
let revision = 0
watch(previewInput, () => { revision++; preview.value = null })
function report(cause: unknown) {
  error.value = toolMessage(cause, props.language)
}
async function persist() {
  if (!ready.value || !window.imageDesk) return
  try { await window.imageDesk.saveTools({ ...JSON.parse(JSON.stringify(current.value)), outputDirectory: props.outputDirectory }); error.value = '' }
  catch (cause) { report(cause) }
}
watch([current, () => props.outputDirectory], () => {
  revision++
  preview.value = null
  emit('update:modelValue', JSON.parse(JSON.stringify(current.value)))
  if (ready.value) { clearTimeout(timer); timer = setTimeout(() => void persist(), 150) }
}, { deep: true })
onMounted(async () => {
  if (!window.imageDesk) return
  try {
    const saved = await window.imageDesk.loadTools()
    background.value = await window.imageDesk.getBackgroundPreferences()
    settings.value = saved.preferences
    presets.value = saved.presets
    await nextTick()
    emit('update:modelValue', JSON.parse(JSON.stringify(current.value)))
    ready.value = true
    removeWatchListener = window.imageDesk.onWatchState(updateWatch)
    updateWatch(await window.imageDesk.watchStatus())
  } catch (cause) { report(cause) }
})
onBeforeUnmount(() => { removeWatchListener(); clearTimeout(timer); if (ready.value) void persist() })
async function open() {
  emit('probe-heic')
  try { background.value = await window.imageDesk.getBackgroundPreferences() } catch (cause) { report(cause) }
  dialog.value?.showModal()
}
defineExpose({ open })
function trapFocus(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !dialog.value) return
  const controls = Array.from(dialog.value.querySelectorAll<HTMLElement>('button, input, select, [tabindex]')).filter(element => !element.matches(':disabled') && element.tabIndex >= 0 && element.getClientRects().length > 0)
  const first = controls[0], last = controls[controls.length - 1]
  if (!first) { event.preventDefault(); return }
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
}
function applyPreset() {
  const preset = presets.value.find(item => item.id === selectedPreset.value)
  if (!preset) return
  settings.value = JSON.parse(JSON.stringify(preset.settings))
  presetName.value = preset.name
  emit('apply', JSON.parse(JSON.stringify(preset.settings)))
}
async function savePreset(update: boolean) {
  saving.value = true
  try {
    const result = await window.imageDesk.savePreset({ ...(update ? { id: selectedPreset.value } : {}), name: presetName.value, settings: JSON.parse(JSON.stringify(current.value)) })
    presets.value = result.presets
    selectedPreset.value = result.presets.find(item => item.name === presetName.value.trim())?.id || ''
    error.value = ''
  } catch (cause) { report(cause) }
  finally { saving.value = false }
}
async function deletePreset() {
  saving.value = true
  try { const result = await window.imageDesk.deletePreset(selectedPreset.value); presets.value = result.presets; selectedPreset.value = ''; presetName.value = ''; error.value = '' }
  catch (cause) { report(cause) }
  finally { saving.value = false }
}
async function selectWatermark() {
  try { const file = await window.imageDesk.selectWatermark(); if (file) settings.value.watermark.imagePath = file }
  catch (cause) { report(cause) }
}
async function showPreview() {
  if (!props.firstFile) return
  previewing.value = true
  const version = revision
  try {
    const result = await window.imageDesk.preview({ ...JSON.parse(JSON.stringify(current.value)), files: [previewInput.value], sequence: [previewIndex.value], outputDir: props.outputDirectory })
    if (version === revision) preview.value = result
    error.value = ''
  } catch (cause) { report(cause) }
  finally { previewing.value = false }
}
</script>

<template>
  <button class="tools-open" :disabled="busy || !ready" @click="open">{{ watchActive ? l('Vigilando carpetas · herramientas', 'Watching folders · tools') : l('Herramientas avanzadas', 'Advanced tools') }}</button>
  <p v-if="error && !ready" class="tools-error" role="alert">{{ error }}</p>
  <dialog ref="dialog" class="tools-dialog" @keydown="trapFocus" @close="persist" :aria-label="l('Herramientas avanzadas', 'Advanced tools')">
    <header class="tools-heading"><div><h2>{{ l('Herramientas avanzadas', 'Advanced tools') }}</h2><p>{{ l('Todas incluidas en Forma gratuita.', 'All included in free Forma.') }}</p></div><button type="button" @click="dialog?.close()">{{ l('Cerrar', 'Close') }}</button></header>
    <p v-if="error" class="tools-error" role="alert">{{ error }}</p>
    <fieldset :disabled="busy || saving || previewing || watchActive || startingWatch" class="tools-content">
      <section class="tools-section"><h3>{{ l('Mis ajustes', 'My presets') }}</h3>
        <div class="tools-actions"><button @click="builtInPreset('web')">Web · 1920 × 1080</button><button @click="builtInPreset('catalog')">{{ l('Catálogo', 'Catalog') }} · 1200 × 1200</button><button @click="importInput?.click()">{{ l('Importar JSON', 'Import JSON') }}</button><button :disabled="!selectedPreset" @click="exportPreset">{{ l('Exportar JSON', 'Export JSON') }}</button></div>
        <input ref="importInput" type="file" accept=".json,application/json" hidden @change="importPreset" />
        <p class="tools-hint">{{ l('La exportación conserva el texto de marca, pero excluye su imagen y ruta. Vuelve a seleccionar la imagen en el otro equipo.', 'Export keeps watermark text but excludes its image and path. Select the image again on the other computer.') }}</p>
        <label>{{ l('Ajuste guardado', 'Saved preset') }}<select v-model="selectedPreset" @change="applyPreset"><option value="">{{ l('Seleccionar…', 'Select…') }}</option><option v-for="item in presets" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
        <label>{{ l('Nombre del ajuste', 'Preset name') }}<input v-model="presetName" maxlength="60" /></label>
        <div class="tools-actions"><button :disabled="!presetName.trim()" @click="savePreset(false)">{{ l('Guardar nuevo', 'Save new') }}</button><button :disabled="!selectedPreset || !presetName.trim()" @click="savePreset(true)">{{ l('Actualizar', 'Update') }}</button><button :disabled="!selectedPreset" @click="deletePreset">{{ l('Eliminar', 'Delete') }}</button></div>
      </section>
      <section class="tools-section"><h3>{{ l('Tamaño y carpetas', 'Size and folders') }}</h3>
        <label>{{ l('Redimensionado', 'Resize') }}<select v-model="settings.resize.mode"><option value="none">{{ l('Tamaño original', 'Original size') }}</option><option value="width">{{ l('Por ancho', 'By width') }}</option><option value="height">{{ l('Por alto', 'By height') }}</option><option value="percentage">{{ l('Por porcentaje', 'By percentage') }}</option><option value="cover">{{ l('Recortar para llenar', 'Crop to fill') }}</option><option value="contain">{{ l('Rellenar lienzo', 'Pad to size') }}</option><option value="bounds">{{ l('Dimensiones máximas', 'Maximum dimensions') }}</option></select></label>
        <div class="tools-grid"><label v-if="['width','bounds','cover','contain'].includes(settings.resize.mode)">{{ l('Ancho (px)', 'Width (px)') }}<input v-model.number="settings.resize.width" type="number" min="1" max="30000" /></label><label v-if="['height','bounds','cover','contain'].includes(settings.resize.mode)">{{ l('Alto (px)', 'Height (px)') }}<input v-model.number="settings.resize.height" type="number" min="1" max="30000" /></label><label v-if="settings.resize.mode === 'percentage'">{{ l('Porcentaje', 'Percentage') }}<input v-model.number="settings.resize.percentage" type="number" min="1" max="400" /></label></div>
        <label class="tools-check"><input v-model="settings.resize.allowEnlargement" type="checkbox" />{{ l('Permitir ampliar imágenes pequeñas', 'Allow enlarging small images') }}</label>
        <label class="tools-check"><input v-model="settings.preserveFolders" type="checkbox" />{{ l('Conservar subcarpetas de origen', 'Preserve source subfolders') }}</label>
        <p v-if="settings.resize.mode === 'cover'" class="tools-hint">{{ l('Recorta desde el centro. Sin ampliación, un original pequeño puede producir dimensiones menores.', 'Crops from the center. Without enlargement, small inputs may produce smaller dimensions.') }}</p>
        <label>{{ l('Fondo de lienzo y JPEG', 'Canvas and JPEG background') }}<input v-model="settings.adjustments.background" type="color" /></label>
        <label>{{ l('Giro adicional', 'Additional rotation') }}<select v-model.number="settings.adjustments.rotation"><option :value="0">0°</option><option :value="90">90°</option><option :value="180">180°</option><option :value="270">270°</option></select></label>
        <label class="tools-check"><input v-model="settings.adjustments.flop" type="checkbox" />{{ l('Espejo horizontal', 'Horizontal mirror') }}</label>
        <label class="tools-check"><input v-model="settings.adjustments.flip" type="checkbox" />{{ l('Voltear verticalmente', 'Vertical flip') }}</label>
        <label class="tools-check"><input v-model="settings.adjustments.grayscale" type="checkbox" />{{ l('Escala de grises', 'Grayscale') }}</label>
        <label>{{ l('Metadatos de salida', 'Output metadata') }}<select v-model="settings.adjustments.metadata"><option value="strip">{{ l('Eliminar metadatos', 'Remove metadata') }}</option><option value="color">{{ l('Incluir perfil sRGB, sin EXIF', 'Embed sRGB profile, no EXIF') }}</option><option value="keep">{{ l('Conservar todo (incluye GPS)', 'Keep all (includes GPS)') }}</option></select></label>
        <p class="tools-hint">{{ l('Por privacidad, EXIF y GPS se eliminan de forma predeterminada; el perfil sRGB no restaura esos datos. «Conservar todo» copia EXIF (incluida la ubicación GPS), XMP y perfil ICC del original; revisa antes de publicar. No se puede conservar todo excepto GPS y TIFF no admite EXIF.', 'For privacy, EXIF and GPS are removed by default; the sRGB profile does not restore that data. "Keep all" copies the original EXIF (including GPS location), XMP and ICC profile; review before publishing. Keeping everything except GPS is not available, and TIFF does not support EXIF.') }}</p>
        <label v-if="format === 'jpeg'" class="tools-check"><input v-model="settings.adjustments.jpegProgressive" type="checkbox" />{{ l('JPEG progresivo', 'Progressive JPEG') }}</label>
        <label v-if="format === 'webp'" class="tools-check"><input v-model="settings.adjustments.webpLossless" type="checkbox" />{{ l('WebP sin pérdida (incompatible con peso objetivo)', 'Lossless WebP (incompatible with target size)') }}</label>
      </section>
      <section class="tools-section"><h3>{{ l('Renombrado', 'Batch naming') }}</h3>
        <label class="tools-check"><input v-model="settings.naming.enabled" type="checkbox" />{{ l('Renombrar resultados', 'Rename results') }}</label>
        <template v-if="settings.naming.enabled"><div class="tools-grid"><label>{{ l('Prefijo', 'Prefix') }}<input v-model="settings.naming.prefix" maxlength="60" /></label><label>{{ l('Sufijo', 'Suffix') }}<input v-model="settings.naming.suffix" maxlength="60" /></label></div>
        <label>{{ l('Patrón (opcional)', 'Pattern (optional)') }}<input v-model="settings.naming.pattern" maxlength="120" placeholder="{name}-{width}x{height}-{n}" /></label>
        <p class="tools-hint">{{ l('Con patrón se ignoran prefijo, sufijo y opciones de nombre. Admite {name}, {n} (numeración), {date}, {width}, {height} y {format}. Ancho y alto son los del resultado antes de reducir por peso objetivo; aquí se muestran como w y h.', 'A pattern replaces prefix, suffix and name options. Supports {name}, {n} (numbering), {date}, {width}, {height} and {format}. Width and height are the output size before any target-size reduction; shown here as w and h.') }}</p>
        <label class="tools-check"><input v-model="settings.naming.keepOriginalName" type="checkbox" />{{ l('Conservar nombre original', 'Keep original name') }}</label><label class="tools-check"><input v-model="settings.naming.numbered" type="checkbox" />{{ l('Añadir numeración', 'Add numbering') }}</label>
        <div v-if="settings.naming.numbered" class="tools-grid"><label>{{ l('Inicio', 'Start') }}<input v-model.number="settings.naming.start" type="number" min="1" max="999999999" /></label><label>{{ l('Dígitos mínimos', 'Minimum digits') }}<input v-model.number="settings.naming.padding" type="number" min="1" max="9" /></label></div></template>
        <p v-if="plannedName" class="tools-hint">{{ l('Nombre previsto:', 'Planned name:') }} {{ plannedName }}</p>
      </section>
      <section class="tools-section"><h3>{{ l('Formatos adicionales', 'Additional formats') }}</h3>
        <p class="tools-hint">{{ l('Cada imagen genera un archivo por formato con los mismos ajustes. El peso objetivo solo se aplica a JPEG, WebP y AVIF.', 'Each image produces one file per format with the same settings. Target size only applies to JPEG, WebP and AVIF.') }}</p>
        <label v-for="item in allFormats.filter(option => option !== format)" :key="item" class="tools-check"><input v-model="settings.outputs" type="checkbox" :value="item" :disabled="item === 'heic' && heicAvailable !== true && !settings.outputs.includes('heic')" />{{ item.toUpperCase() }}</label>
        <p v-if="heicAvailable === false" class="tools-hint">{{ l('HEIC requiere la extensión HEVC de Microsoft Store.', 'HEIC requires the HEVC Video Extensions from the Microsoft Store.') }} <button type="button" class="tools-link" @click="desk().openHevcStore().catch(() => {})">{{ l('Abrir Microsoft Store', 'Open Microsoft Store') }}</button></p>
        <p v-if="current.format === 'heic' || settings.outputs.includes('heic')" class="tools-hint">{{ l('HEIC no conserva metadatos ni admite peso objetivo.', 'HEIC does not keep metadata or support target size.') }}</p>
      </section>
      <section class="tools-section"><h3>{{ l('Codificador avanzado', 'Advanced encoder') }}</h3>
        <template v-if="encoderFormats.includes('avif')"><div class="tools-grid"><label>{{ l('AVIF: esfuerzo (0-9)', 'AVIF: effort (0-9)') }}<input v-model.number="settings.encoder.avifEffort" type="number" min="0" max="9" /></label><label>{{ l('AVIF: submuestreo de croma', 'AVIF: chroma subsampling') }}<select v-model="settings.encoder.avifChroma"><option value="4:2:0">4:2:0</option><option value="4:4:4">4:4:4</option></select></label></div></template>
        <template v-if="encoderFormats.includes('png')"><label class="tools-check"><input v-model="settings.encoder.pngPalette" type="checkbox" />{{ l('PNG: paleta (cuantizar colores)', 'PNG: palette (quantize colours)') }}</label>
          <div class="tools-grid"><label v-if="settings.encoder.pngPalette">{{ l('PNG: colores (2-256)', 'PNG: colours (2-256)') }}<input v-model.number="settings.encoder.pngColours" type="number" min="2" max="256" /></label><label>{{ l('PNG: compresión (0-9)', 'PNG: compression (0-9)') }}<input v-model.number="settings.encoder.pngCompression" type="number" min="0" max="9" /></label></div></template>
        <template v-if="encoderFormats.includes('jpeg')"><label class="tools-check"><input v-model="settings.encoder.jpegMozjpeg" type="checkbox" />{{ l('JPEG: mozjpeg (más lento, archivos menores)', 'JPEG: mozjpeg (slower, smaller files)') }}</label>
          <label>{{ l('JPEG: submuestreo de croma', 'JPEG: chroma subsampling') }}<select v-model="settings.encoder.jpegChroma"><option value="4:2:0">4:2:0</option><option value="4:4:4">4:4:4</option></select></label></template>
        <p v-if="!encoderFormats.some(item => ['avif', 'png', 'jpeg'].includes(item))" class="tools-hint">{{ l('El formato elegido no tiene opciones de codificador.', 'The selected format has no encoder options.') }}</p>
      </section>
      <section class="tools-section"><h3>{{ l('Peso objetivo', 'Target file size') }}</h3>
        <label class="tools-check"><input v-model="settings.target.enabled" type="checkbox" />{{ l('Limitar el tamaño de cada resultado', 'Limit each output file size') }}</label>
        <template v-if="settings.target.enabled"><p class="tools-hint">{{ l('Disponible en JPEG, WebP y AVIF. Si no se alcanza el límite, se informa del error sin guardar un archivo mayor.', 'Available for JPEG, WebP and AVIF. If the limit cannot be reached, no oversized file is saved.') }}</p><div class="tools-grid"><label>{{ l('Máximo (KB)', 'Maximum (KB)') }}<input v-model.number="settings.target.maxKB" type="number" min="1" max="100000" /></label><label>{{ l('Calidad mínima', 'Minimum quality') }}<input v-model.number="settings.target.minQuality" type="number" min="1" :max="quality" /></label></div><label class="tools-check"><input v-model="settings.target.allowResize" type="checkbox" />{{ l('Permitir reducir dimensiones para alcanzar el peso', 'Allow reducing dimensions to reach the target') }}</label></template>
      </section>
      <section class="tools-section"><h3>{{ l('Marca de agua', 'Watermark') }}</h3>
        <label>{{ l('Tipo', 'Type') }}<select v-model="settings.watermark.mode"><option value="none">{{ l('Sin marca', 'No watermark') }}</option><option value="text">{{ l('Texto', 'Text') }}</option><option value="image">{{ l('Imagen', 'Image') }}</option></select></label>
        <template v-if="settings.watermark.mode !== 'none'">
          <label v-if="settings.watermark.mode === 'text'">{{ l('Texto', 'Text') }}<input v-model="settings.watermark.text" maxlength="120" /></label>
          <label v-if="settings.watermark.mode === 'text'">{{ l('Color', 'Color') }}<input v-model="settings.watermark.color" type="color" /></label>
          <button v-if="settings.watermark.mode === 'image'" @click="selectWatermark">{{ l('Seleccionar imagen', 'Select image') }}</button><p v-if="settings.watermark.mode === 'image'" class="tools-hint">{{ settings.watermark.imagePath }}</p>
          <label>{{ l('Posición', 'Position') }}<select v-model="settings.watermark.position"><option value="top-left">{{ l('Arriba izquierda', 'Top left') }}</option><option value="top-right">{{ l('Arriba derecha', 'Top right') }}</option><option value="bottom-left">{{ l('Abajo izquierda', 'Bottom left') }}</option><option value="bottom-right">{{ l('Abajo derecha', 'Bottom right') }}</option><option value="center">{{ l('Centro', 'Center') }}</option></select></label>
          <div class="tools-grid"><label>{{ l('Ancho (%)', 'Width (%)') }}<input v-model.number="settings.watermark.size" type="number" min="5" max="80" /></label><label>{{ l('Opacidad (%)', 'Opacity (%)') }}<input v-model.number="settings.watermark.opacity" type="number" min="0" max="100" /></label><label>{{ l('Margen (px)', 'Margin (px)') }}<input v-model.number="settings.watermark.margin" type="number" min="0" max="500" /></label></div>
        </template>
      </section>
    </fieldset>
    <section class="tools-background">
      <h3>{{ l('Bandeja y notificaciones', 'System tray and notifications') }}</h3>
      <label>{{ l('Al cerrar Forma', 'When closing Forma') }}
        <select v-model="background.closeAction" :disabled="savingBackground" @change="saveBackground">
          <option value="ask">{{ l('Preguntar siempre', 'Always ask') }}</option>
          <option value="hide">{{ l('Ocultar en la bandeja del sistema', 'Hide in the system tray') }}</option>
          <option value="quit">{{ l('Cerrar la aplicación', 'Quit the application') }}</option>
        </select>
      </label>
      <label class="tools-check"><input v-model="background.watchNotifications" type="checkbox" :disabled="savingBackground" @change="saveBackground" />{{ l('Notificar conversiones de la carpeta vigilada', 'Notify watched folder conversions') }}</label>
      <p class="tools-hint">{{ l('Ocultar mantiene la vigilancia activa. Para salir, usa el menú del icono junto al reloj. Puedes cambiar aquí una elección recordada.', 'Hiding keeps watching active. To quit, use the tray icon menu beside the clock. Change a remembered choice here.') }}</p>
    </section>
    <section class="tools-watch">
      <h3>{{ l('Carpetas vigiladas', 'Watched folders') }}</h3>
      <p class="tools-hint">{{ l('Convierte imágenes nuevas o modificadas cuando dejan de cambiar. Cada carpeta usa los ajustes del preset elegido (o los actuales) tal como estaban al añadirla. La vigilancia funciona mientras Forma está abierta. El destino debe estar fuera del origen. Máximo 10 carpetas.', 'Converts new or modified images after they stop changing. Each folder uses the chosen preset (or the current settings) as they were when it was added. Watching runs while Forma is open. Output must be outside the source folder. Up to 10 folders.') }}</p>
      <ul v-if="watches.length" class="tools-hint">
        <li v-for="item in watches" :key="item.id">
          <strong>{{ item.source }}</strong> → {{ item.output }} · {{ item.presetName || l('Ajustes actuales', 'Current settings') }}
          <span role="status">{{ watchStatusText(item) }}</span>
          <span v-if="item.status.message" role="alert" class="tools-error">{{ toolMessage(new Error(item.status.message), language) }}</span>
          <button v-if="!item.status.active" :disabled="busy || previewing || startingWatch" @click="watchAction(() => desk().startWatching(item.id))">{{ l('Iniciar', 'Start') }}</button>
          <button v-else :disabled="startingWatch" @click="watchAction(() => desk().stopWatching(item.id))">{{ l('Detener', 'Stop') }}</button>
          <button :disabled="startingWatch" @click="watchAction(() => desk().removeWatch(item.id))">{{ l('Quitar', 'Remove') }}</button>
        </li>
      </ul>
      <div v-if="watches.length" class="tools-actions">
        <button :disabled="busy || previewing || startingWatch" @click="watchAction(() => desk().startWatching())">{{ l('Iniciar todas', 'Start all') }}</button>
        <button :disabled="startingWatch || !watches.some(item => item.status.active)" @click="watchAction(() => desk().stopWatching())">{{ l('Detener todas', 'Stop all') }}</button>
      </div>
      <button :disabled="startingWatch || watches.length >= 10" @click="chooseWatchSource">{{ l('Seleccionar carpeta de origen', 'Select source folder') }}</button>
      <p class="tools-hint">{{ watchSource }}</p>
      <label class="tools-check">{{ l('Ajustes', 'Settings') }}<select v-model="watchPreset" :disabled="startingWatch"><option value="">{{ l('Ajustes actuales', 'Current settings') }}</option><option v-for="item in presets" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <label class="tools-check"><input v-model="includeExisting" type="checkbox" :disabled="startingWatch" />{{ l('Procesar también archivos existentes', 'Also process existing files') }}</label>
      <button :disabled="!watchSource || !outputDirectory || busy || previewing || startingWatch || watches.length >= 10" @click="addWatch">{{ startingWatch ? l('Guardando…', 'Saving…') : l('Añadir carpeta', 'Add folder') }}</button>
    </section>
    <footer class="tools-preview"><label v-if="previewFiles?.length">{{ l('Imagen para vista previa', 'Preview image') }}<select v-model="previewSelection" :disabled="previewing"><option value="">{{ l('Primera imagen', 'First image') }}</option><option v-for="file in previewFiles" :key="file.path" :value="file.path">{{ file.name }}</option></select></label><button :disabled="!firstFile || busy || previewing || watchActive" @click="showPreview">{{ previewing ? l('Generando vista previa…', 'Generating preview…') : l('Comparar original y resultado', 'Compare original and result') }}</button><p class="tools-hint">{{ l('No modifica el original ni guarda resultados. Las marcas no admiten GIF animados.', 'Does not modify the original or save output. Watermarks do not support animated GIFs.') }}</p>
      <figure v-if="preview"><div class="tools-actions"><button type="button" :aria-pressed="compare === 'side'" @click="compare = 'side'">{{ l('Lado a lado', 'Side by side') }}</button><button type="button" :aria-pressed="compare === 'slider'" @click="compare = 'slider'">{{ l('Deslizador', 'Slider') }}</button><button type="button" :aria-pressed="zoomed" @click="zoomed = !zoomed">{{ zoomed ? l('Ajustar a la ventana', 'Fit to window') : l('Zoom 100 %', 'Zoom 100%') }}</button></div>
        <div v-if="compare === 'side'" class="preview-comparison" :class="{ zoomed }"><div><span>{{ l('Original', 'Original') }}</span><img :src="preview.originalDataUrl" :alt="l('Original', 'Original')" @click="zoomed = !zoomed" /></div><div><span>{{ l('Resultado', 'Result') }}</span><img :src="preview.dataUrl" :alt="l('Vista previa de conversión', 'Conversion preview')" @click="zoomed = !zoomed" /></div></div>
        <div v-else class="preview-slider" :class="{ zoomed }"><div class="slider-stage"><img :src="preview.dataUrl" :alt="l('Vista previa de conversión', 'Conversion preview')" @click="zoomed = !zoomed" /><img class="slider-original" :src="preview.originalDataUrl" :alt="l('Original', 'Original')" :style="{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }" @click="zoomed = !zoomed" /></div><label>{{ l('Original (izquierda) · Resultado (derecha)', 'Original (left) · Result (right)') }}<input v-model.number="split" type="range" min="0" max="100" /></label></div><figcaption>{{ preview.filename }} · {{ preview.width }} × {{ preview.height }} px · {{ (preview.outputBytes / 1024).toFixed(1) }} KB</figcaption></figure>
    </footer>
  </dialog>
</template>

<style scoped>
.tools-open { min-height: 34px; }
.tools-dialog { width: min(740px, calc(100vw - 32px)); max-height: calc(100vh - 48px); border: 1px solid #dce8df; border-radius: 14px; padding: 0; color: var(--ink); background: #fafcf9; box-shadow: 0 24px 80px #102d2738; }
.tools-dialog::backdrop { background: #10231c88; }
.tools-heading { position: sticky; top: 0; z-index: 1; background: #fafcf9; display: flex; justify-content: space-between; align-items: center; gap: 20px; padding: 22px 26px; border-bottom: 1px solid var(--line); }
h2 { font-size: 20px; margin: 0; } h3 { margin: 0 0 14px; font-size: 14px; } .tools-heading p { color: var(--muted); font-size: 12px; margin: 7px 0 0; }
.tools-content { margin: 0; border: 0; padding: 0 26px; min-width: 0; }
.tools-section { border-bottom: 1px solid var(--line); padding: 22px 0; }
label { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; font-size: 12px; }
input, select { border: 1px solid #d5dfd7; border-radius: 6px; padding: 9px 10px; background: white; color: var(--ink); min-width: 0; }
.tools-check { flex-direction: row; align-items: center; gap: 9px; }.tools-check input { margin: 0; accent-color: var(--green); }
.tools-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 14px; }
button { border: 1px solid #c8d8cc; background: #edf5f0; border-radius: 6px; padding: 9px 13px; cursor: pointer; font-size: 12px; } button:disabled { opacity: .5; cursor: default; }
.tools-actions { display: flex; flex-wrap: wrap; gap: 8px; }.tools-hint { font-size: 11px; color: #5a6b60; overflow-wrap: anywhere; line-height: 1.6; }
.tools-error { color: #983d20; background: #fff0e8; padding: 12px 26px; font-size: 12px; }
.tools-watch, .tools-background { padding: 22px 26px; border-bottom: 1px solid var(--line); }
.preview-comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.preview-comparison > div { min-width: 0; display: flex; flex-direction: column; gap: 8px; align-items: center; padding: 8px; border: 1px solid var(--line); background: repeating-conic-gradient(#edf0ed 0% 25%, #fff 0% 50%) 0 / 16px 16px; }
.preview-slider { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; } .slider-stage { display: grid; place-items: center; border: 1px solid var(--line); background: repeating-conic-gradient(#edf0ed 0% 25%, #fff 0% 50%) 0 / 16px 16px; }
.slider-stage img { grid-area: 1 / 1; }
figure img { cursor: zoom-in; } .zoomed img { max-width: none; max-height: none; cursor: zoom-out; }
.zoomed.preview-comparison > div, .preview-slider.zoomed .slider-stage { overflow: auto; max-height: 440px; place-items: start; align-items: flex-start; }
.preview-comparison span { background: white; padding: 3px 8px; font-size: 12px; }
.tools-preview { padding: 22px 26px; } figure { margin: 18px 0 0; text-align: center; } figure img { max-width: 100%; max-height: 360px; object-fit: contain; } figcaption { font-size: 12px; margin-top: 8px; overflow-wrap: anywhere; }
</style>
