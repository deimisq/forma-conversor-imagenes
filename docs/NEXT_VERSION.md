# Forma 2.1.0 · Cambios sobre 2.0

Estos cambios forman parte de **Forma 2.1.0**, actualización de la 2.0.0 ya enviada a Store (el tag `v2.0.0` y sus binarios no se modifican). La 2.1.0 requiere su propia validación antes de publicarse: ver [V2_RELEASE.md](../V2_RELEASE.md).

## Implementado

- Continuación: entrada y vista previa JPEG XL beta mediante worker independiente; PDF con contraseña temporal y exportación de páginas PNG/JPEG con calidad y DPI. 54 pruebas automatizadas aprobadas.

- [Nuevas herramientas de formatos](FORMAT_IMPLEMENTATION.md): PDF combinado/individual y páginas a PNG; ICO; exportación JXL beta; HEIC a PNG beta; páginas TIFF; WebP animado; entradas JFIF/JPE/SVGZ y BMP RGB sin compresión. Los límites y las validaciones pendientes se detallan en esa página.

- Botón visible de GitHub Sponsors en la barra superior, con icono de corazón, ES/EN, foco de teclado y etiqueta accesible cuando se reduce a icono. Abre únicamente `https://github.com/sponsors/deimisq` mediante un IPC específico. No hay pagos integrados ni desbloqueo de herramientas. También se declara GitHub Sponsors en la configuración del repositorio.
- Comparación de miniaturas original/resultado; permite elegir una imagen del lote e informa bytes realmente codificados. La numeración usa la posición del archivo elegido. Incluye deslizador antes/después y zoom con desplazamiento sobre la miniatura de la vista previa (máx. 640 px); todavía no hay zoom real al 100 % del resultado.
- Recorte central para llenar y relleno de lienzo; selector de fondo para lienzo/JPEG. Sin ampliación autorizada, un original pequeño puede dar un recorte menor: el comportamiento se explica en la interfaz.
- Giro 0/90/180/270, espejos horizontal/vertical y escala de grises. Orientación EXIF normalizada antes del giro adicional.
- Metadatos: eliminar todo (predeterminado), adjuntar perfil sRGB sin EXIF o conservar todo (EXIF incluido GPS, XMP, ICC). «Conservar todo excepto GPS» no se ofrece: Sharp no permite borrar la IFD de GPS sin reescribir todo el EXIF. TIFF no admite EXIF.
- Opciones de codificador (AVIF esfuerzo/croma, PNG paleta/compresión, JPEG mozjpeg/croma), formatos de salida adicionales por imagen y patrón de nombre con {name}, {n}, {date}, {width}, {height} y {format}. Los valores predeterminados equivalen al comportamiento anterior.
- JPEG progresivo y WebP sin pérdida. WebP sin pérdida y peso objetivo se rechazan juntos explícitamente; no se finge optimizarlo variando calidad con pérdida.
- Presets de ejemplo Web 1920 × 1080 (límites) y Catálogo 1200 × 1200 (lienzo), más importación/exportación JSON versionada. El archivo importado se valida y limita a 1 MB. Exportar elimina imagen/ruta de marca y desactiva esa marca de imagen; el texto se conserva y se explica al usuario.
- Modo de línea de comandos sin ventana (`Forma.exe --convert ... --out ...`, `--help`): formato, calidad, ajuste guardado o JSON, `--recursive`, códigos de salida 0/1/2 y alias `forma` en APPX. Ver README.
- Documentos: combinar PDF, dividir por rangos o por página y optimizar con flujos de objetos (sin recomprimir imágenes; no escribe nada si no reduce el tamaño). «Abrir con Forma» y asociaciones de archivo; los PDF/HEIC de la cola abren su herramienta; informe CSV del lote.
- Vigilancia de hasta 10 carpetas, cada una con su ajuste, persistida en `watch-folders.json`; se rechazan carpetas anidadas.
- Fiabilidad, rendimiento y seguridad: las herramientas de documentos conservan los resultados correctos si un archivo falla, instancia única, numeración alineada con duplicados, BMP sin bloquear la interfaz, límite de 100 MP, límite de 5000 archivos al añadir carpetas, cancelación rápida, fuses de Electron y permisos denegados por defecto.
- Interfaz: chips de ajustes activos, accesibilidad (contraste, texto mínimo 11 px, colores forzados, teclado y lector de pantalla), lista de errores plegable con copia y atajos Ctrl+O, Ctrl+Mayús+O, Ctrl+Intro y Esc.
- Migración de ajustes previos con valores neutros para mantener la salida anterior.

## Validación

Las pruebas nuevas cubren píxeles, dimensiones, EXIF, JPEG progresivo, WebP sin pérdida, ICC sin EXIF, bytes del preview y validación. Escritorio español e inglés pasaron con botón de Sponsors, importación/exportación JSON sin rutas privadas, comparación, idiomas, bandeja y cierre seguro. Se revisó el botón en la pantalla principal y las herramientas expandidas en ventana reducida. El ensayo del acceso a Sponsors sustituye la apertura real del navegador y confirma la URL fija. No sustituye validar un paquete instalado.

## Investigación pendiente y alcance

La [investigación específica de formatos](FORMAT_RESEARCH_2026-11.md) amplía PDF, JPEG XL, ICO, BMP, HEIC y otras opciones. Se probó que el motor local reconoce JFIF/SVGZ y carece de JXL/JP2/HEVC de salida; falló un BMP básico. Esa investigación documenta el punto de partida; el estado actual y sus límites están en [la implementación](FORMAT_IMPLEMENTATION.md).

El [análisis de producto](PRODUCT_RESEARCH_2026-11.md) conserva las propuestas. Ya están implementadas las salidas adicionales por imagen, la vigilancia de varias carpetas y el modo de línea de comandos. Siguen sin implementarse el historial/recuperación persistente, la integración con el menú contextual del Explorador, marcas con fuentes/contornos y el zoom real de regiones. JPEG XL/PDF se añaden mediante motores independientes del Sharp instalado. No se añaden modelos IA ni servicios remotos silenciosamente.

## Límites conocidos

- «Conservar todo» incluye el GPS; no hay «todo excepto GPS».
- Optimizar PDF no recomprime imágenes.
- El zoom de la vista previa se limita a la miniatura (máx. 640 px).
- La salida de `--convert` puede no verse en una ventana `cmd`; redirígela a un archivo.
- Las carpetas vigiladas convierten de una en una.

## English

Included in Forma 2.1.0, the update to the 2.0.0 Store package: voluntary GitHub Sponsors button, image selection and original/result thumbnail comparison with encoded byte size, crop/pad and background, rotation/mirrors/grayscale, explicit metadata stripping or sRGB embedding, progressive JPEG/lossless WebP, portable JSON presets and the PDF/ICO/JPEG XL/HEIC/TIFF/animation tools. No original ICC/EXIF preservation or full-resolution zoom is claimed. Also included: merge, split and optimize PDFs (no image recompression), watching up to 10 folders with their own settings, a command-line mode (`--convert`), Open with Forma, advanced encoder options, naming patterns, additional output formats, keep-all metadata (includes GPS), a CSV report, accessibility and reliability fixes. Known limits: no "all except GPS", PDF optimize does not recompress images, preview zoom is limited to the thumbnail (max 640 px), CLI output may not show in a cmd window (redirect it to a file), and watched folders convert one at a time. Shell context-menu integration and persistent history remain research proposals. Real installation and Store validation are required before distribution.
