<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { ArrowDown, ArrowDownToLine, ArrowUp, FolderOpen, Plus, Settings2, X } from '@lucide/vue'
import type { DocumentRequest } from '../../electron/documents.ts'
import { documentErrors } from '../../shared/document-errors.ts'
const props = defineProps<{ language: 'es' | 'en'; disabled: boolean; outputDirectory?: string }>()
const emit = defineEmits<{ busy: [value: boolean] }>()
const mode = ref<DocumentRequest['mode']>('pdf')
const files = ref<string[]>([])
const paper = ref<DocumentRequest['paper']>('A4')
const margin = ref(20), dpi = ref(150), first = ref(1), last = ref(1000)
const lossless = ref(true), quality = ref(85)
const ranges = ref('')
const password = ref(''), pageFormat = ref<'png' | 'jpeg'>('png')
watch([mode, files], () => { password.value = '' })
const separate = ref(false), orientation = ref<'portrait' | 'landscape' | 'auto'>('portrait')
// Called by the main queue when PDF files are dropped there.
function preselect(paths: string[]) {
  mode.value = 'pages'
  files.value = paths.slice(0, 1)
  message.value = ''; output.value = ''
}
const busy = ref(false), message = ref(''), output = ref('')
const l = (es: string, en: string) => props.language === 'en' ? en : es
const locked = computed(() => props.disabled || busy.value)
const pdfInput = computed(() => ['pages', 'merge', 'split', 'optimize'].includes(mode.value))
// Drag and drop: keep only what the current tool accepts. The main process validates again before converting.
function addFiles(paths: string[]) {
  if (locked.value) return
  const accepted = pdfInput.value ? /\.pdf$/i : mode.value === 'tiff' ? /\.tiff?$/i : /\.(jpe?g|jfif|jpe|jxl|heic|heif|png|webp|avif|tiff?|gif|bmp|svgz?)$/i
  const matches = paths.filter(file => accepted.test(file))
  message.value = matches.length < paths.length ? l('Se omitieron archivos que esta herramienta no admite.', 'Files this tool does not accept were skipped.') : ''
  if (!matches.length) return
  output.value = ''
  files.value = mode.value === 'pages' || mode.value === 'split' ? matches.slice(0, 1) : [...new Set([...files.value, ...matches])]
}
const translate = (message: string) => Object.prototype.hasOwnProperty.call(documentErrors, message) ? documentErrors[message][props.language] : message
const errorText = (error: unknown) => translate(error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : String(error))
// Remembered per renderer; falls back to the main output folder until the user picks one.
const storageKey = 'forma.documentOutput'
const savedOutput = ref(''); try { savedOutput.value = localStorage.getItem(storageKey) || '' } catch { /* storage may be unavailable */ }
const destination = computed(() => savedOutput.value || props.outputDirectory || '')
async function changeDestination() {
  try {
    const selected = await window.imageDesk.selectOutput()
    if (!selected) return
    savedOutput.value = selected
    try { localStorage.setItem(storageKey, selected) } catch { /* ignore */ }
  } catch (e) { message.value = errorText(e) }
}
const cancel = () => window.imageDesk.cancel()
const openOutput = () => window.imageDesk.openFolder(output.value)
const unsubscribe = window.imageDesk?.onDocumentProgress(({ done, total }) => { message.value = `${done} / ${total}` })
onBeforeUnmount(() => unsubscribe?.())
async function select() { try { files.value = await window.imageDesk.selectDocuments(mode.value); message.value = '' } catch (e) { message.value = errorText(e) } }
function move(index: number, direction: number) { const next = index + direction; if (next < 0 || next >= files.value.length) return; [files.value[index], files.value[next]] = [files.value[next], files.value[index]] }
async function start() {
  if (locked.value || !files.value.length) return
  try {
    const directory = destination.value || await window.imageDesk.selectOutput()
    if (!directory) return
    busy.value = true; emit('busy', true); message.value = l('Procesando…', 'Processing…'); output.value = ''
    const result = await window.imageDesk.convertDocuments({ mode: mode.value, files: [...files.value], outputDir: directory, paper: paper.value, margin: margin.value, dpi: dpi.value, first: first.value, last: last.value, lossless: lossless.value, quality: quality.value, separate: separate.value, orientation: orientation.value, password: mode.value === 'pages' ? password.value : undefined, pageFormat: pageFormat.value, ranges: mode.value === 'split' ? ranges.value : undefined })
    output.value = directory; message.value = l(`${result.outputs.length} archivos creados`, `${result.outputs.length} files created`)
    if (result.failures.length) message.value += l(`; ${result.failures.length} con error: `, `; ${result.failures.length} failed: `) + result.failures.map(failure => `${failure.file.split(/[\/]/).pop()} (${translate(failure.message)})`).join(', ')
  } catch (e) { message.value = errorText(e) }
  finally { password.value = ''; busy.value = false; emit('busy', false) }
}
defineExpose({ preselect, addFiles, select, start })
</script>
<template>
  <div class="work-grid document-tools">
    <section class="files-panel" :aria-label="l('Archivos para convertir', 'Files to convert')">
      <div class="panel-heading">
        <div class="heading-title"><h2>{{ l('Archivos', 'Files') }}</h2><span class="count-badge">{{ files.length }}</span></div>
        <button v-if="files.length" class="text-button" :disabled="locked" @click="files = []; message = ''">{{ l('Vaciar lista', 'Clear list') }}</button>
      </div>
      <div v-if="!files.length" class="drop-zone">
        <span class="drop-icon"><ArrowDownToLine :size="21" /></span>
        <strong>{{ l('Suelta tus archivos aquí', 'Drop your files here') }}</strong>
        <span>{{ pdfInput ? l('Archivos PDF', 'PDF files') : mode === 'tiff' ? l('Archivos TIFF', 'TIFF files') : l('Imágenes', 'Images') }}</span>
        <div class="drop-actions"><button class="secondary-button select-documents" :disabled="locked" @click="select"><Plus :size="15" /> {{ l('Seleccionar archivos', 'Select files') }}</button></div>
      </div>
      <div v-else class="file-list">
        <ol class="document-list">
          <li v-for="(file, index) in files" :key="file" class="file-row">
            <span class="file-icon">{{ index + 1 }}</span>
            <span class="file-info"><strong :title="file">{{ file.split(/[\\/]/).pop() }}</strong><small :title="file">{{ file.split(/[\\/]/).slice(-3, -1).join(' / ') }}</small></span>
            <button class="remove-button" :disabled="locked || index === 0" :aria-label="l('Subir', 'Move up')" @click="move(index, -1)"><ArrowUp :size="15" /></button>
            <button class="remove-button" :disabled="locked || index === files.length - 1" :aria-label="l('Bajar', 'Move down')" @click="move(index, 1)"><ArrowDown :size="15" /></button>
            <button class="remove-button" :disabled="locked" :aria-label="l('Quitar', 'Remove')" @click="files.splice(index, 1)"><X :size="15" /></button>
          </li>
        </ol>
        <button class="add-more select-documents" :disabled="locked" @click="select"><Plus :size="15" /> {{ l('Seleccionar archivos', 'Select files') }}</button>
      </div>
    </section>
    <aside class="settings-panel" :aria-label="l('PDF y otros formatos', 'PDF and more formats')">
      <div class="settings-heading"><span class="settings-icon"><Settings2 :size="17" /></span><h2>{{ l('PDF y otros formatos', 'PDF and more formats') }}</h2></div>
      <div class="document-options">
      <fieldset :disabled="locked">
        <label>{{ l('Herramienta', 'Tool') }}<select v-model="mode" @change="files = []; message = ''; output = ''"><option value="pdf">{{ l('Imágenes → PDF combinado', 'Images → combined PDF') }}</option><option value="pages">PDF → PNG / JPEG</option><option value="ico">{{ l('Imágenes → ICO multirresolución', 'Images → multi-size ICO') }}</option><option value="jxl">JPEG XL (beta)</option><option value="tiff">TIFF → PNG</option><option value="animation">GIF/WebP → WebP</option><option value="merge">{{ l('Unir PDFs', 'Merge PDFs') }}</option><option value="split">{{ l('Dividir PDF', 'Split PDF') }}</option><option value="optimize">{{ l('Optimizar PDF (sin recomprimir imágenes)', 'Optimize PDF (no image recompression)') }}</option></select></label>
        <p>{{ l('Procesamiento local. Los originales se conservan.', 'Local processing. Originals are preserved.') }}</p>
        <p v-if="mode === 'pdf'">{{ l('PDF usa la primera página de cada imagen; no conserva animaciones ni metadatos.', 'PDF uses the first page of each image; animation and metadata are not preserved.') }}</p>
      <template v-if="mode === 'pdf'"><label>{{ l('Papel', 'Paper') }} <select v-model="paper"><option>A4</option><option value="LETTER">Letter</option><option value="image">{{ l('Tamaño de imagen', 'Image size') }}</option></select></label><label>{{ l('Margen (puntos)', 'Margin (points)') }} <input v-model.number="margin" type="number" min="0" max="100" /></label></template>
      <label v-if="mode === 'pages' || (mode === 'pdf' && paper === 'image')">DPI <input v-model.number="dpi" type="number" min="72" max="600" /></label>
      <template v-if="mode === 'pages'"><label>{{ l('Formato de las páginas', 'Page format') }}<select v-model="pageFormat"><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label><label v-if="pageFormat === 'jpeg'">{{ l('Calidad JPEG', 'JPEG quality') }}<input v-model.number="quality" type="number" min="1" max="100" /></label><label>{{ l('Contraseña del PDF (opcional)', 'PDF password (optional)') }}<input v-model="password" type="password" maxlength="1024" autocomplete="off" /></label><p>{{ l('La contraseña no se guarda y se borra al terminar o cambiar de archivo.', 'The password is not saved and is cleared when the job finishes or the file changes.') }}</p></template>
      <template v-if="mode === 'pdf'"><label><input v-model="separate" type="checkbox" />{{ l('Un PDF por imagen', 'One PDF per image') }}</label><label v-if="paper !== 'image'">{{ l('Orientación', 'Orientation') }} <select v-model="orientation"><option value="portrait">{{ l('Vertical', 'Portrait') }}</option><option value="landscape">{{ l('Horizontal', 'Landscape') }}</option><option value="auto">{{ l('Automática', 'Automatic') }}</option></select></label></template>
      <p v-if="mode === 'merge'">{{ l('Une los PDF en el orden de la lista (usa ↑ ↓) en Forma-merged.pdf. No admite PDF cifrados.', 'Merges the PDFs in list order (use ↑ ↓) into Forma-merged.pdf. Encrypted PDFs are not supported.') }}</p>
      <template v-if="mode === 'split'"><label>{{ l('Rangos de páginas', 'Page ranges') }} <input v-model="ranges" type="text" maxlength="1000" placeholder="1-3,5,8-10" /></label><p>{{ l('Un PDF por rango. Vacío = una página por PDF. No admite PDF cifrados.', 'One PDF per range. Empty = one page per PDF. Encrypted PDFs are not supported.') }}</p></template>
      <p v-if="mode === 'optimize'">{{ l('Reescribe el PDF con estructura compacta (flujos de objetos). No recomprime imágenes: los PDF con fotos casi no se reducen. Si no hay reducción, no se crea archivo.', 'Rewrites the PDF with a compact structure (object streams). It does not recompress images, so photo-heavy PDFs barely shrink. If there is no reduction, no file is written.') }}</p>
      <p v-if="mode === 'animation'">{{ l('GIF o WebP animado → WebP sin pérdida. Máximo 500 fotogramas y 40 MP en total; conserva duración y repetición.', 'Animated GIF or WebP → lossless WebP. Maximum 500 frames and 40 MP total; preserves timing and loop.') }}</p>
      <template v-if="mode === 'pages' || mode === 'tiff'"><label>{{ l('Desde la página', 'From page') }} <input v-model.number="first" type="number" min="1" max="1000" /></label><label>{{ l('Hasta la página', 'To page') }} <input v-model.number="last" type="number" min="1" max="1000" /></label><p>{{ l('Máximo 100 MB por PDF y 40 megapíxeles por página.', 'Maximum 100 MB per PDF and 40 megapixels per page.') }}</p></template>
      <template v-if="mode === 'jxl'"><label><input v-model="lossless" type="checkbox" />{{ l('Sin pérdida de píxeles', 'Lossless pixels') }}</label><label v-if="!lossless">{{ l('Calidad', 'Quality') }} <input v-model.number="quality" type="number" min="1" max="100" /></label><p>{{ l('Beta: imagen estática SDR de 8 bits, máximo 16 MP. No conserva metadatos ni permite reconstruir el JPEG original.', 'Beta: static 8-bit SDR image, maximum 16 MP. Metadata and original JPEG reconstruction are not preserved.') }}</p></template>
      </fieldset>
      </div>
      <p v-if="destination" class="document-destination"><span :title="destination">{{ l('Destino:', 'Destination:') }} {{ destination.split(/[\\/]/).slice(-2).join(' / ') }}</span><button class="quiet-button change-destination" :disabled="locked" @click="changeDestination">{{ l('Cambiar', 'Change') }}</button></p>
      <button v-if="busy" class="convert-button cancel-button" @click="cancel"><X :size="17" /> {{ l('Cancelar', 'Cancel') }}</button>
      <button v-else class="convert-button" :disabled="locked || !files.length" @click="start"><ArrowDownToLine :size="17" /> {{ destination ? l('Convertir', 'Convert') : l('Elegir destino y convertir', 'Choose destination and convert') }}</button>
      <p class="conversion-summary" role="status" aria-live="polite">{{ message }}</p>
      <button v-if="output" class="open-folder-button" @click="openOutput"><FolderOpen :size="15" /> {{ l('Abrir carpeta', 'Open folder') }}</button>
    </aside>
  </div>
</template>
<style scoped>
.settings-heading { flex-shrink: 0; }
/* Only the options scroll, so destination and Convert stay visible. */
.document-options { flex: 1 1 0; min-height: 90px; overflow-y: auto; margin-bottom: 8px; }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
@media (max-width: 760px) { .document-options { flex: none; overflow: visible; } }
label { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; color: var(--muted); font-size: 11px; font-weight: 600; }
label:has(input[type='checkbox']) { flex-direction: row; align-items: center; }
select, input:not([type='checkbox']) { width: 100%; padding: 8px 10px; border: 1px solid #e5e9e3; border-radius: 5px; background: #fff; color: var(--ink); font-size: 12px; }
p { font-size: 11px; line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
.document-list { margin: 0; padding: 0; list-style: none; }
.document-destination { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.convert-button, .open-folder-button, .document-destination { flex-shrink: 0; }
.document-destination button { flex-shrink: 0; white-space: nowrap; }
.conversion-summary { max-height: 80px; overflow: auto; flex-shrink: 0; }
.conversion-summary:empty { margin: 0; }
button:disabled { opacity: .5; cursor: not-allowed; }
.drop-zone { cursor: default; }
</style>
