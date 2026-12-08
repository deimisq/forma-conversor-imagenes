# Registro de cambios

## [2.2.1] - 2026-12-08

### Corregido

- Las herramientas de PDF y otros formatos fallaban desde la interfaz con «An object could not be cloned».

### Cambios

- PDF y otros formatos tiene su propia pestaña a pantalla completa, con arrastrar y soltar.

## [2.2.0] - 2026-12-06

### Nuevo

- Herramientas de documentos: PDF combinado o individual, páginas de PDF a PNG/JPEG (con contraseña) y combinar, dividir (por rangos o por página) y optimizar PDF.
- HEIC/HEIF aceptado en la cola principal y convertible a cualquier formato (se usa la imagen principal; se descodifica fuera del hilo principal, máximo 100 MB y 40 MP; sin HDR ni fotos Live).
- Convertir a HEIC con la extensión HEVC de Windows (se instala desde Microsoft Store); no incluye ningún codificador HEVC propio.
- Formatos: ICO, JPEG XL beta, páginas TIFF y WebP animado; acepta JFIF, JPE, JXL, SVGZ y BMP.
- Vigilancia de hasta 10 carpetas, cada una con su propio ajuste guardado o configuración; se rechazan carpetas anidadas.
- Modo de línea de comandos sin ventana (`--convert`, `--help`) con códigos de salida 0/1/2.
- «Abrir con Forma» y asociaciones de archivo; los PDF añadidos a la cola abren la herramienta correspondiente.
- Opciones del codificador (AVIF esfuerzo y croma, PNG paleta y compresión, JPEG mozjpeg y croma), patrón de nombre ({name}, {n}, {date}, {width}, {height}, {format}) y formatos de salida adicionales por imagen.
- Metadatos: opción «Conservar todo» (incluye GPS) junto al perfil sRGB sin EXIF.
- Comparación original/resultado con zoom y deslizador antes/después, selección de la imagen del lote y peso real del archivo codificado.
- Informe CSV del lote.
- Recorte central, relleno de lienzo, fondo JPEG, giro, espejos y escala de grises; JPEG progresivo y WebP sin pérdida.
- Ejemplos Web/Catálogo e importación/exportación de ajustes JSON sin rutas de marcas.
- Apoyo voluntario mediante GitHub Sponsors (abre el navegador), sin desbloqueo de funciones.

### Mejorado

- Rendimiento: el BMP ya no congela la interfaz, se aplica el límite de 100 MP de entrada, y el peso objetivo y la vista previa leen y decodifican la imagen una sola vez.
- Cancelación rápida en las herramientas de documentos (el trabajador se termina a los 3 s y se eliminan sus salidas); la vigilancia y las conversiones manuales se cancelan por separado.
- Al añadir carpetas se cargan como máximo 5000 archivos, con aviso; los errores de memoria agotada se explican.
- Seguridad: fuses de Electron y denegación de permisos por defecto; las marcas de imagen solo aceptan PNG, JPEG o WebP; no se instala una actualización con trabajo en curso.
- Accesibilidad: contraste mayor, texto mínimo de 11 px, modo de colores forzados, zona de arrastre y listas con teclado y lector de pantalla.
- Interfaz: chips de ajustes activos, aviso de privacidad de metadatos, lista de errores plegable con «Copiar errores», las herramientas de documentos recuerdan su carpeta de salida, atajos Ctrl+O, Ctrl+Mayús+O, Ctrl+Intro y Esc, y mensaje al soltar archivos durante una conversión.
- El botón de Sponsors indica que es voluntario y que abre el navegador.

### Corregido

- Las herramientas de documentos conservan los resultados correctos si falla un archivo o página; solo cancelar revierte (el PDF combinado sigue siendo todo o nada).
- Ya no se borra un resultado convertido si el original desaparece después de escribirlo.
- La numeración se mantiene alineada cuando hay archivos duplicados.
- Instancia única: un segundo inicio enfoca la ventana existente.
- La carpeta vigilada ya no cuenta como completadas las ejecuciones fallidas o canceladas.
- El progreso llega a N/N en TIFF aunque falle un archivo.

### Limitaciones conocidas

- «Conservar todo» incluye la ubicación GPS; no existe «todo excepto GPS».
- Optimizar PDF no recomprime las imágenes; si el resultado no es menor, no se escribe nada.
- El zoom de la vista previa se limita a la miniatura (máx. 640 px), no al 100 % del resultado.
- En la línea de comandos, `Forma.exe` puede no mostrar texto en una ventana `cmd`: redirige la salida a un archivo.
- Las carpetas vigiladas convierten de una en una.
- La salida HEIC requiere las «Extensiones de vídeo HEVC» de Microsoft Store, no conserva metadatos ni admite peso objetivo.

Actualiza la 2.1.0; requiere nueva validación antes de enviarla a Store. [Estado y límites](docs/NEXT_VERSION.md).

## [2.1.0] - 2026-11-22

- Añade PDF combinado o individual, páginas de PDF a PNG/JPEG (con contraseña), ICO, JPEG XL beta, HEIC a PNG beta, páginas TIFF y WebP animado; acepta JFIF, JPE, JXL, SVGZ y BMP.

- Añade apoyo voluntario mediante GitHub Sponsors en la pantalla principal, sin desbloqueo de funciones.
- Compara original/resultado, selecciona la imagen del lote y muestra el peso real del archivo codificado.
- Añade recorte central, relleno de lienzo, fondo JPEG, giro, espejos y escala de grises.
- Permite incluir perfil sRGB sin EXIF, JPEG progresivo y WebP sin pérdida.
- Añade ejemplos Web/Catálogo e importación/exportación de ajustes JSON sin rutas de marcas.
- Mantiene compatibilidad de ajustes anteriores y documenta la investigación de próximas herramientas.
- Mejora la robustez interna: la vigilancia y las conversiones manuales se cancelan por separado, no se instala una actualización con trabajo en curso y las marcas de imagen solo aceptan PNG, JPEG o WebP.
- Acelera la vista previa y el peso objetivo evitando codificaciones y decodificaciones repetidas.

Sustituye al paquete 2.0.0 de Store; requiere nueva validación antes de enviarlo. [Estado y límites](docs/NEXT_VERSION.md).

## [2.0.0] - En preparación, sin publicar

- Muestra banderas también en las opciones del selector de idioma, con navegación por teclado.
- Ajusta el texto completo de las marcas de agua sin recortar su final; conserva proporciones y coincidencia con la vista previa.

- Pregunta si cerrar u ocultar en la bandeja del sistema, permite recordar y cambiar la elección y mantiene la vigilancia mientras está oculta.
- Notifica el inicio y el resultado agrupado de conversiones vigiladas; permite desactivar los avisos y abrir Forma desde una notificación.

- Incluye todas las herramientas en una única aplicación gratuita.
- Redimensiona por ancho, alto, porcentaje y límites conservando proporciones.
- Crea, aplica, actualiza y elimina ajustes personalizados persistentes.
- Conserva subcarpetas y renombra con prefijos, sufijos y numeración sin sobrescribir resultados.
- Añade marcas de texto o imagen y previsualiza sin modificar originales.
- Ajusta JPEG, WebP y AVIF a un peso objetivo; reduce dimensiones solo con permiso e informa si no alcanza el límite.
- Vigila carpetas durante la sesión, espera archivos estables y termina la conversión activa al cerrar.
- Detecta el idioma del equipo al primer inicio y conserva la selección posterior del usuario.
- Consulta actualizaciones de APPX mediante Store y conserva GitHub para EXE.
- Migra preferencias y amplía pruebas de herramientas, errores, teclado y cierre seguro.

Pendientes de publicación y validaciones: [criterios de entrega](V2_RELEASE.md).

## [1.3.0] - 2026-11-06

- Muestra las novedades de la versión una sola vez al abrir la app después de actualizar; funciona sin conexión y respeta el idioma guardado.

- Cierre seguro durante conversiones; búsqueda cancelable con errores visibles.
- Valida IPC y restringe navegación, ventanas, permisos y recursos del renderer.
- Optimiza las colas grandes, añade reintento de fallidos y recuerda las opciones.
- Muestra el tamaño final y ahorro; conserva el destino real del lote.
- Mejora el teclado, progreso accesible y movimiento reducido.
- Amplía pruebas de formatos, animación, entradas corruptas, cancelación y cierre.

## [1.2.0] - 2026-10-28

- Añade selector de idioma ES / EN con banderas SVG locales, accesibilidad por teclado y cambio inmediato sin reiniciar.
- Guarda la preferencia de idioma localmente y la restaura en próximos inicios; traduce también diálogos y notificaciones.
- Publica ambas variantes con canales de actualización y URLs de descarga separados; declara ambos idiomas en los manifiestos APPX.
- Sincroniza la versión 1.2.0 en los metadatos, el lockfile y la documentación; documenta los pasos para Microsoft Store en español e inglés.

- Añade una variante inglesa de interfaz, diálogos, notificaciones e instaladores, conservando la compilación española.
- Evita sobrescribir resultados cuando varios trabajadores convierten archivos con el mismo nombre.
- Elimina duplicados de la cola al importar carpetas y bloquea cambios del lote durante una conversión.
- Informa errores de archivos eliminados después de agregarlos y muestra los errores generales del lote.
- Ajusta la lista virtual a la altura de la ventana.
- Delega actualizaciones APPX en Microsoft Store y separa el canal de actualizaciones inglés de NSIS.
- Añade validación de opciones de conversión y pruebas de regresión con imágenes reales.

- Se agregaron los valores de Cloudflare R2 y la URL estable para Microsoft Store.
- Añade una política de privacidad pública para la distribución de Forma.

## [1.1.1] - 2026-10-05

- Mantiene el instalador NSIS estándar para actualizar instalaciones previas sin páginas de mantenimiento personalizadas.
- Conserva las comprobaciones de versión y descarga desde GitHub Releases dentro de la app.
- Nombra el instalador `forma-setup-X.Y.Z.exe`, el ejecutable `Forma.exe` y la carpeta de instalación nueva `Forma`.

## [1.1.0] - 2026-10-05

- Publica instaladores Windows en GitHub Releases desde tags SemVer.
- Comprueba actualizaciones al iniciar y cada seis horas; permite descargarlas e instalarlas desde la aplicación.
- Configura el instalador para actualizar una instalación previa con el mismo identificador de producto.

## [1.0.2] - 2026-10-05

- Inicia la ventana maximizada y oculta el menú de Electron.
- Ajusta el diseño al área de trabajo disponible.
- Usa la misma marca SVG para el encabezado, la ventana y los recursos del instalador.
- Muestra la versión del paquete en la aplicación.
- Maneja sin errores la vista previa abierta fuera de Electron.

- Admite entrada y vista previa JPEG XL beta, PDF con contraseña temporal y exportación de páginas PNG/JPEG con DPI.

- Añade herramientas locales PDF/ICO/JXL/HEIC/TIFF/WebP animado y entradas JFIF/JPE/SVGZ/BMP acotadas; [alcance y límites](docs/FORMAT_IMPLEMENTATION.md).
