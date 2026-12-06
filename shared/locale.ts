declare const __APP_LANGUAGE__: string

export type Language = 'es' | 'en'
export const defaultLanguage: Language = __APP_LANGUAGE__ === 'en' ? 'en' : 'es'
export let language: Language = defaultLanguage

export function systemLanguage(locales: readonly string[]): Language {
  for (const locale of locales) {
    const base = locale.toLowerCase().split(/[-_]/)[0]
    if (base === 'es' || base === 'en') return base
  }
  return 'en'
}

export function isLanguage(value: unknown): value is Language {
  return value === 'es' || value === 'en'
}

export function setLanguage(value: Language): void {
  if (!isLanguage(value)) throw new Error('Unsupported language')
  language = value
}

const english: Record<string, string> = {
  'Esta versión de prueba no recibe actualizaciones.': 'This preview build does not receive updates.',
  'Abrir Microsoft Store': 'Open Microsoft Store',
  'Hay actualizaciones en Microsoft Store.': 'Updates are available in Microsoft Store.',
  'No hay actualizaciones disponibles en Microsoft Store.': 'No updates are available in Microsoft Store.',
  'No se pudo consultar Microsoft Store.': 'Could not check Microsoft Store.',
  'Novedades de Forma': "What's new in Forma",
  'Forma se actualizó a la versión': 'Forma has been updated to version',
  'Entendido': 'Got it',
  "No se pudo leer el archivo.": "Could not read the file.",
  "Carpeta inválida.": "Invalid folder.",
  "Rutas inválidas.": "Invalid paths.",
  "Ya hay una búsqueda en curso.": "A search is already running.",
  "No se pudo guardar la configuración.": "Could not save settings.",
  "No se pudo completar la operación.": "Could not complete the operation.",
  "Búsqueda detenida.": "Search stopped.",
  "Solo se cargaron las primeras 5000 imágenes.": "Only the first 5000 images were loaded.",
  "Buscando imágenes…": "Searching for images…",
  "Cancelar": "Cancel",
  "Rutas omitidas": "Skipped paths",
  "Tamaño final": "Output size",
  "Ahorro": "Saved",
  "Aumento": "Increase",
  "Reintentar fallidos": "Retry failed files",
  'Idioma': 'Language',
  'No se pudo guardar el idioma.': 'Could not save your language preference.',
  'Ligero y moderno': 'Lightweight and modern',
  'Ideal para fotografía': 'Ideal for photos',
  'Con transparencia': 'Supports transparency',
  'Máxima compresión': 'Maximum compression',
  'Alta calidad': 'High quality',
  'Animaciones compatibles': 'Supports animation',
  'Alta eficiencia (HEVC)': 'High efficiency (HEVC)',
  'Requiere la extensión HEVC de Microsoft Store': 'Requires the HEVC Video Extensions from the Microsoft Store',
  'HEIC: sin metadatos': 'HEIC: no metadata',
  'Buscando actualizaciones': 'Checking for updates',
  'Descargar': 'Download',
  'Descargando': 'Downloading',
  'Instalar y reiniciar': 'Install and restart',
  'Buscar actualizaciones': 'Check for updates',
  'No se pudo iniciar la conversión.': 'Could not start conversion.',
  'Abre Forma en Windows para acceder a tus archivos.': 'Open Forma on Windows to access your files.',
  'No se pudo conectar con la aplicación de escritorio.': 'Could not connect to the desktop app.',
  'Procesamiento local': 'Local processing',
  'CONVERSIÓN POR LOTES': 'BATCH IMAGE CONVERSION',
  'Tus imágenes,': 'Your images,',
  'en otro formato.': 'in a new format.',
  'Convierte cientos de archivos': 'Convert hundreds of files',
  'sin subirlos a ningún servidor.': 'without uploading them to a server.',
  'Archivos para convertir': 'Files to convert',
  'Archivos': 'Files',
  'Vaciar lista': 'Clear list',
  'Procesando': 'Processing',
  'Suelta tus imágenes aquí': 'Drop your images here',
  'o haz clic para explorar tus archivos': 'or click to browse your files',
  'Elegir archivos': 'Choose files',
  'Añadir carpeta': 'Add folder',
  'Quitar': 'Remove',
  'Convirtiendo': 'Converting',
  'Listo': 'Done',
  'Error': 'Error',
  'Cancelada': 'Cancelled',
  'En cola': 'Queued',
  'Añadir más imágenes': 'Add more images',
  'de': 'of',
  'convertidas': 'converted',
  'en total': 'total',
  'Opciones de conversión': 'Conversion options',
  'Configuración': 'Settings',
  'Formato de salida': 'Output format',
  'Calidad': 'Quality',
  'Menor tamaño': 'Smaller file',
  'Mayor calidad': 'Higher quality',
  'Guardar en': 'Save to',
  'Deteniendo…': 'Stopping…',
  'Convirtiendo imágenes': 'Converting images',
  'Conversión detenida': 'Conversion stopped',
  'Conversión finalizada': 'Conversion finished',
  'Todo listo': 'All done',
  'Cancelar conversión': 'Cancel conversion',
  'Convertir': 'Convert',
  'imagen': 'image',
  'imágenes': 'images',
  'Abrir carpeta de destino': 'Open output folder',
  'Tus archivos nunca salen de este equipo': 'Your files never leave this computer',
  'Salida automática:': 'Output folder:',
  'Suelta para añadir imágenes': 'Drop to add images',
  'No se pudo consultar GitHub Releases.': 'Could not check GitHub Releases.',
  'Actualización disponible': 'Update available',
  'No se pudo convertir.': 'Could not convert image.',
  'Imágenes': 'Images',
  'Imagenes convertidas': 'Converted images',
  'Forma | Conversor de Imágenes': 'Forma | Image Converter',
  'Ya hay una conversión en curso.': 'A conversion is already running.',
  'Opciones de conversión inválidas.': 'Invalid conversion options.',
  'Las actualizaciones se gestionan desde Microsoft Store.': 'Updates are managed by Microsoft Store.',
  'Espera a que termine la conversión.': 'Wait until the conversion finishes.',
  'Espera a que termine la búsqueda de imágenes.': 'Wait until the image search finishes.',
  'Ajustes avanzados activos': 'Active advanced settings',
  'Abrir herramientas avanzadas': 'Open advanced tools',
  'Redimensionar': 'Resize',
  'Girar o voltear': 'Rotate or flip',
  'Escala de grises': 'Grayscale',
  'Metadatos: perfil sRGB': 'Metadata: sRGB profile',
  'Renombrado': 'Renaming',
  'Peso objetivo': 'Target size',
  'Marca de agua': 'Watermark',
  'Errores': 'Errors',
  'Copiar errores': 'Copy errors',
  'Copiado': 'Copied',
  'No se pudo copiar al portapapeles.': 'Could not copy to the clipboard.',
  'Metadatos: conservar todo': 'Metadata: keep all',
  'Formatos adicionales': 'Additional formats',
  'Codificador avanzado': 'Advanced encoder',
  'Los PDF se convierten en «PDF y otros formatos»; ya los preparé allí.': 'PDFs are converted in "PDF and more formats"; I prepared them there.',
  'Exportar informe': 'Export report',
}

export function t(text: string, locale: Language = language): string {
  return locale === 'en' ? english[text] ?? text : text
}
