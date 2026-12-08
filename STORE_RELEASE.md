# Forma 2.2.1 · Datos para Microsoft Store

Revisado el **6 de diciembre de 2026** contra `main`, metadatos 2.2.1 y fuentes oficiales enlazadas al final. Los textos están preparados para copiar; no se ha editado Partner Center ni acreditado certificación.

## Estado y paquetes

**Actualización del propietario:** Forma 2.0.0 está en Microsoft Store. Este documento prepara la **actualización 2.2.1** sobre el mismo producto: subir un APPX nuevo como envío de actualización, no crear un producto nuevo. No se ha verificado Partner Center desde esta conversación ni se ha enviado la 2.2.1.

Forma 2.2.1 está en `main` e incluye lo de 2.0 (ocho herramientas, bandeja, notificaciones y banderas) más las herramientas de documentos y formatos y las mejoras de imagen del [registro de cambios](CHANGELOG.md). El tag `v2.0.0` ya existe: no recrearlo ni moverlo. El tag `v2.2.1` ejecuta el workflow de release y genera un **release borrador** sin R2 con los cuatro paquetes (EXE y APPX, ES y EN); revisarlos antes de utilizarlos. Pendientes reales: [V2_RELEASE.md](V2_RELEASE.md).

| Variante | EXE directo | APPX Store |
| --- | --- | --- |
| ES | `release/2.2.1/forma-setup-2.2.1.exe` | `release/2.2.1/forma-setup-2.2.1.appx` |
| EN | `release/2.2.1/en/forma-setup-en-2.2.1.exe` | `release/2.2.1/en/forma-setup-en-2.2.1.appx` |

| Dato | Configuración |
| --- | --- |
| Aplicación / manifiesto | `2.2.1` / `2.2.1.0` (debe ser mayor que la 2.0.0.0 publicada) |
| Arquitectura y dispositivo | x64 / Windows Desktop |
| Identity Name | `DeimisQuintanilla.FormaConversordeImgenes` |
| Publisher | `CN=5EE69F12-D1D5-44E6-810D-F3E75E2B3C3F` |
| Publisher Display Name | `Deimis Quintanilla` |
| Application ID | `FormaConversorDeImagenes` |
| Nombre ES | `Forma Conversor de Imágenes` |
| Nombre EN | `Forma Image Converter` |
| Idiomas | `es-ES`, `en-US` |

Contrastar estos datos con Product identity y los nombres reservados en Partner Center. No inventar Store ID ni cambiar la identidad existente. Los APPX son alternativas con la misma identidad, versión y arquitectura: subir **uno**, con ambas localizaciones. El nombre instalado procede del manifiesto elegido; el primer idioma de interfaz sigue Windows, no el orden del manifiesto.

Subir el APPX de distribución, no el EXE, Forma Preview ni el paquete firmado con el certificado de pruebas local. Si la ficha existente está registrada como EXE/MSI, confirmar en Partner Center la vía admitida para pasar a APPX; no asumir que basta con cambiar el archivo.

**Firma:** el APPX se envía sin firmar; Microsoft Store lo firma al publicarlo, así que no hace falta certificado de firma de código para la Store. Solo el EXE descargado desde GitHub queda sin firmar y puede mostrar el aviso de SmartScreen (decisión del propietario: se mantiene así por ahora).

**Antes de enviar la 2.2.1:** usa Electron 44.11.x (el paquete 2.0.0 se construyó con 44.5.x) y herramientas nuevas (PDF, HEIC, JPEG XL). Repetir la instalación limpia, la actualización real desde 2.0.0 y el Windows App Certification Kit con el APPX nuevo; las pruebas automatizadas no los sustituyen.

**Política de Store y apoyo voluntario (decisión resuelta):** se mantiene el botón externo **Apoyar Forma** (GitHub Sponsors). La política 10.8.2 (v7.20) deja las donaciones voluntarias mediante enlace externo en zona gris, así que se reduce el riesgo: la etiqueta accesible y el tooltip dicen "voluntario, abre GitHub Sponsors en el navegador" (EN: "optional, opens GitHub Sponsors in your browser"), no se muestra precio ni nada que parezca una compra y el botón no desbloquea nada (solo abre la URL mediante `shell.openExternal`).

Nota de certificación para pegar en Partner Center (en inglés): "The app contains an optional 'Support Forma' link that opens the developer's GitHub Sponsors page in the user's browser. It is a voluntary donation with nothing given in return: no features, content or ad removal are unlocked, and no payment information is collected in the app."

Plan B: si la certificación lo rechaza, retirar el botón solo de la compilación APPX. Ya existe `storeManaged` (`process.windowsStore === true`, en `electron/updater.ts`), pero solo vive en el proceso principal y no se expone al renderer: habría que exponerlo por el preload y ocultar el botón con `v-if` en `src/App.vue`.

## Campos generales

| Campo | Dato / acción |
| --- | --- |
| Tipo | Aplicación de escritorio Windows empaquetada APPX |
| Precio | Gratis, sin prueba temporal, suscripciones, compras ni complementos de pago |
| Categoría sugerida | Foto y vídeo / Photo & video; confirmar la opción disponible |
| Inicio de sesión | No requiere cuenta ni credenciales de prueba |
| Sitio web | https://github.com/deimisq/forma-conversor-imagenes |
| Soporte | https://github.com/deimisq/forma-conversor-imagenes/issues |
| Privacidad ES | https://github.com/deimisq/forma-conversor-imagenes/blob/main/PRIVACY.md |
| Privacidad EN | https://github.com/deimisq/forma-conversor-imagenes/blob/main/PRIVACY.en.md |
| Licencia | GPL v3: https://github.com/deimisq/forma-conversor-imagenes/blob/main/LICENSE |
| Mercados y disponibilidad | Decisión del propietario en Partner Center |
| Edades | Completar IARC según la app; no se ha obtenido una clasificación en esta revisión |
| Contacto legal del editor | Usar datos reales de la cuenta; no inventar correo, teléfono o dirección |
| Requisitos | Windows 10/11 x64; el usuario no necesita Node.js, Electron ni Sharp por separado |

Confirmar mínimo exacto de Windows con TargetDeviceFamily del APPX final y soporte del runtime. No declarar ARM64/x86, Xbox, móvil, RAM o espacio mínimos sin validarlos. Verificar las URLs de privacidad sin iniciar sesión después de subir estos documentos.

## Ficha española · es-ES

Copiar solo el texto de cada bloque. Para características, introducir una línea por campo sin viñetas adicionales.

### Nombre

`Forma Conversor de Imágenes`: confirmar que esté reservado para este producto.

### Descripción corta

```text
Convierte, redimensiona y organiza imágenes en tu equipo. Crea PDF, iconos ICO y mucho más, añade marcas de agua, ajusta el peso y automatiza carpetas con una única app gratuita en español e inglés.
```

### Descripción

```text
Forma convierte y prepara imágenes por lotes en tu equipo, conservando los originales. Todas sus herramientas se incluyen en una única aplicación gratuita, sin cuentas, suscripciones ni funciones de pago.

Privacidad: todo el procesamiento ocurre en tu PC; no se sube nada.

Convierte a JPEG, PNG, WebP, AVIF, TIFF y GIF. Añade archivos o carpetas, elige formato, calidad y destino, y consulta cada resultado. Puedes cancelar trabajos pendientes y reintentar los fallidos.

Redimensiona por ancho, alto, porcentaje o dimensiones máximas. Guarda ajustes personalizados, conserva subcarpetas y renombra con prefijos, sufijos y numeración. Añade marcas de agua de texto o imagen y comprueba el resultado en una vista previa sin guardar archivos.

Define un peso objetivo para JPEG, WebP y AVIF, con reducción opcional de dimensiones. Si no se alcanza el límite, Forma informa del error en lugar de guardar un archivo mayor.

Herramientas de documentos y formatos: combina imágenes en un PDF o crea uno por imagen, exporta las páginas de un PDF (incluso protegido con contraseña) a PNG o JPEG, genera iconos ICO, exporta páginas TIFF, convierte GIF y WebP animados a WebP y exporta JPEG XL (beta). También une, divide y optimiza PDF. La cola de imágenes acepta HEIC/HEIF, JFIF, JPE, JPEG XL, SVG/SVGZ y BMP, y puedes abrir archivos con Forma desde el Explorador.

Compara el original con el resultado, recorta o rellena el lienzo, gira, voltea y pasa a escala de grises. Elige perfil sRGB sin EXIF, JPEG progresivo o WebP sin pérdida, y exporta o importa tus ajustes en JSON. Ajusta el codificador (AVIF, PNG, JPEG), usa patrones de nombre, genera formatos de salida adicionales, conserva todos los metadatos (incluye GPS) y exporta un informe CSV del lote.

Vigila hasta 10 carpetas, cada una con sus propios ajustes, para convertir imágenes nuevas o modificadas cuando terminan de escribirse. Puedes ocultar Forma en la bandeja del sistema y recibir notificaciones de las conversiones. Al cerrar eliges entre salir u ocultar, puedes recordar la elección y cambiarla después en Herramientas avanzadas.

Incluye español e inglés, con banderas en el selector. Usa el idioma de Windows al primer inicio y recuerda tu elección posterior. Las imágenes se procesan localmente; esta edición se actualiza mediante Microsoft Store.

Las carpetas vigiladas convierten de una en una. «Conservar todo» incluye el GPS (no hay «todo excepto GPS»). Optimizar PDF no recomprime imágenes. El zoom de la vista previa se limita a la miniatura (máx. 640 px). La vigilancia se inicia manualmente y funciona mientras Forma sigue ejecutándose, también oculta; no se inicia con Windows. Las marcas no admiten GIF animados. El peso objetivo está disponible para JPEG, WebP y AVIF. La compatibilidad de entrada depende de los codecs incluidos; los archivos no compatibles muestran un error.
```

### Características

```text
Conversión local por lotes a JPEG, PNG, WebP, AVIF, TIFF y GIF
Redimensionado por ancho, alto, porcentaje y límites
Ajustes personalizados y preferencias persistentes
Subcarpetas y renombrado con numeración sin sobrescribir resultados
Marcas de agua de texto o imagen con vista previa
Peso objetivo para JPEG, WebP y AVIF
Hasta 10 carpetas vigiladas, cada una con sus ajustes, y notificaciones
Unir, dividir y optimizar PDF
Opciones avanzadas de codificador, patrones de nombre y formatos de salida adicionales
Informe CSV, atajos de teclado y mejor accesibilidad
Bandeja del sistema y elección recordada al cerrar
Español e inglés con selector de banderas
PDF combinado o individual y páginas de PDF a PNG/JPEG
ICO, páginas TIFF y WebP animado
Comparación original/resultado, recorte, giro y escala de grises
Una única aplicación gratuita, sin compras ni suscripciones
```

### Novedades en 2.2

Límite de Partner Center: 1500 caracteres (este texto tiene 965).

```text
Novedades en 2.2
- PDF y otros formatos tiene su propia pestaña, con lista ordenable y arrastrar y soltar.
- Documentos: combina imágenes en un PDF, une, divide y optimiza PDF y exporta sus páginas a PNG o JPEG, con contraseña si hace falta.
- Más formatos: ICO, HEIC (con la extensión HEVC de Microsoft Store), JPEG XL (beta), páginas TIFF y WebP animado; acepta HEIC/HEIF, JFIF, JPE, SVGZ y BMP.
- Vigila hasta 10 carpetas, cada una con sus propios ajustes.
- Opciones avanzadas de AVIF, PNG y JPEG, patrón de nombre, formatos de salida adicionales y conservar todos los metadatos.
- Compara original y resultado con zoom y deslizador, recorta, gira, pasa a escala de grises y exporta un informe CSV.
- Abrir con Forma, atajos de teclado, mejor contraste y accesibilidad.
- Más fiable: si un archivo falla se conservan los resultados correctos, y las imágenes grandes ya no bloquean la ventana.
Tu privacidad no cambia: todo se procesa en tu PC y no se sube nada.
```

Términos sugeridos si el portal ofrece ese campo: `convertir imágenes`, `imágenes a PDF`, `PDF a imagen`, `crear icono ICO`, `HEIC a PNG`, `redimensionar`, `marca de agua`, `comprimir imágenes`, `conversión por lotes`, `carpeta vigilada`, `WebP AVIF`.

## English listing · en-US

### Product name

`Forma Image Converter`: confirm the reserved name and consistency with the chosen package.

### Short description

```text
Convert, resize and organize images on your computer. Create PDFs and ICO icons, add watermarks, target file sizes and automate folders with one free app in English and Spanish.
```

### Description

```text
Forma converts and prepares image batches on your computer while preserving originals. Every tool is included in one free application, with no accounts, subscriptions or paid features.

Privacy: all processing happens on your PC; nothing is uploaded.

Convert to JPEG, PNG, WebP, AVIF, TIFF and GIF. Add files or folders, choose format, quality and output location, and review each result. Cancel pending work and retry failed files.

Resize by width, height, percentage or maximum bounds. Save custom presets, preserve subfolders and rename with prefixes, suffixes and numbering. Add text or image watermarks and preview the result without saving files.

Set a target file size for JPEG, WebP and AVIF, optionally reducing dimensions. When the limit cannot be reached, Forma reports an error instead of saving an oversized result.

Document and format tools: combine images into one PDF or create one per image, export PDF pages (including password-protected files) to PNG or JPEG, create ICO icons, export TIFF pages, convert animated GIF and WebP to WebP and export JPEG XL (beta). You can also merge, split and optimize PDFs. The image queue accepts HEIC/HEIF, JFIF, JPE, JPEG XL, SVG/SVGZ and BMP, and you can open files with Forma from Explorer.

Compare the original with the result, crop or pad the canvas, rotate, flip and convert to grayscale. Choose an sRGB profile without EXIF, progressive JPEG or lossless WebP, and import or export your presets as JSON. Tune the encoder (AVIF, PNG, JPEG), use naming patterns, create additional output formats, keep all metadata (includes GPS) and export a CSV batch report.

Watch up to 10 folders, each with its own settings, to convert new or modified images after they stop changing. Hide Forma in the system tray and receive conversion notifications. When closing, choose to quit or hide, remember your choice and change it later in Advanced tools.

Includes English and Spanish with flags in the language selector. The first launch follows Windows languages; subsequent launches remember your choice. Images are processed locally. This edition is updated through Microsoft Store.

Watched folders convert one at a time. "Keep all" includes GPS (there is no "all except GPS"). PDF optimize does not recompress images. Preview zoom is limited to the thumbnail (max 640 px). Folder watching starts manually and runs while Forma remains running, including when hidden; it does not start with Windows. Watermarks do not support animated GIFs. Target file size is available for JPEG, WebP and AVIF. Input support depends on included codecs; unsupported files show an error.
```

### Product features

```text
Local batch conversion to JPEG, PNG, WebP, AVIF, TIFF and GIF
Resize by width, height, percentage and bounds
Custom presets and persistent preferences
Subfolders and numbered batch naming without overwriting results
Text or image watermarks with a preview
Target file size for JPEG, WebP and AVIF
Up to 10 watched folders, each with its own settings, and notifications
Merge, split and optimize PDFs
Advanced encoder options, naming patterns and additional output formats
CSV report, keyboard shortcuts and better accessibility
System tray and remembered closing choice
English and Spanish with flag selection
Combined or per-image PDF and PDF pages to PNG/JPEG
ICO, TIFF pages and animated WebP
Original/result comparison, crop, rotation and grayscale
One free app, with no purchases or subscriptions
```

### What's new in 2.2

Partner Center limit: 1500 characters (this text has 944).

```text
What's new in 2.2
- PDF and more formats has its own tab, with a sortable list and drag and drop.
- Documents: combine images into one PDF, merge, split and optimize PDFs, and export PDF pages to PNG or JPEG, with a password when needed.
- More formats: ICO, HEIC (using the HEVC extension from the Microsoft Store), JPEG XL (beta), TIFF pages and animated WebP; accepts HEIC/HEIF, JFIF, JPE, SVGZ and BMP.
- Watch up to 10 folders, each with its own settings.
- Advanced AVIF, PNG and JPEG options, naming patterns, additional output formats and keep-all-metadata.
- Compare original and result with zoom and a slider, crop, rotate, convert to grayscale and export a CSV report.
- Open with Forma, keyboard shortcuts, better contrast and accessibility.
- More reliable: good results are kept when a file fails, and large images no longer freeze the window.
Your privacy is unchanged: everything is processed on your PC and nothing is uploaded.
```

Suggested search terms if offered: `image converter`, `images to PDF`, `PDF to image`, `ICO maker`, `HEIC to PNG`, `resize images`, `watermark`, `image compression`, `batch conversion`, `watched folder`, `WebP AVIF`.

## Notas para certificación / Notes for certification

Nota privada para revisores; no pegarla como descripción pública. Confirmar `runFullTrust` en el manifiesto final antes de copiar la justificación.

```text
Forma is a free Electron/Win32 desktop image utility. No login, payment, trial or test credentials are required. All image processing runs locally using Sharp/libvips. It reads user-selected files/folders and writes to the selected output location. runFullTrust supports the desktop process, filesystem conversion and optional in-process folder watching. No Windows service or automatic startup is installed.

Use non-sensitive sample images. Select input/output folders and convert. In Advanced tools, test resizing, presets, subfolders, numbering, watermarks, preview and target size (JPEG/WebP/AVIF). Animated GIF watermarking is explicitly rejected. In the "PDF and more formats" tab (top right), combine images into a PDF, export pages of a sample PDF to PNG/JPEG (an optional password is used only in memory), create an ICO file and convert TIFF/HEIC samples; these tools run locally in a worker thread. The optional "Support Forma" button only opens the GitHub Sponsors page in the default browser and unlocks nothing.

For watching, select disjoint source/output folders, start watching and add an image. Wait for stabilization. Closing offers Quit, Hide in tray or Cancel, with Remember choice. Hidden watching continues. The tray opens Forma, stops watching or quits. Change closing behavior and notifications in Advanced tools > System tray and notifications. Notices show start and grouped results; Windows notification settings may affect delivery.

English and Spanish are supported. First launch follows Windows language preferences, with English fallback; saved choices override them. APPX checks Store using StoreContext through hidden Windows PowerShell/WinRT and opens Microsoft Store for installation. It never downloads a GitHub EXE over the Store package. Image processing works offline; unavailable update services display an error instead of reporting no updates.
```

## Capturas y recursos

Preparar capturas reales de 2.2 en **ambos idiomas**, sin datos privados ni avisos simulados por las pruebas.

| Vista | Pie ES | English caption |
| --- | --- | --- |
| Lote con resultados | Convierte imágenes por lotes y revisa cada resultado. | Convert image batches and review each result. |
| Ajustes y tamaño | Guarda ajustes y redimensiona conservando proporciones. | Save presets and resize while preserving proportions. |
| Marca y vista previa | Añade marcas de agua y comprueba el resultado. | Add watermarks and preview the result. |
| Peso objetivo | Ajusta el peso de JPEG, WebP y AVIF. | Target JPEG, WebP and AVIF file sizes. |
| Vigilancia y bandeja | Automatiza carpetas y continúa desde la bandeja. | Automate folders and keep running in the tray. |
| PDF y otros formatos | Crea PDF e iconos ICO y exporta páginas de PDF a imagen. | Create PDFs and ICO icons and export PDF pages to images. |
| Comparación | Compara el original con el resultado antes de convertir. | Compare the original with the result before converting. |

Microsoft requiere descripción y al menos una captura; recomienda cuatro o más por dispositivo. Para Desktop: PNG de al menos 1366 × 768, hasta 50 MB; pies de hasta 200 caracteres. Las capturas de prueba de 760 × 600 o 1100 × 760 no sirven como capturas finales. Los iconos generados por `scripts/create-icons.mjs` no sustituyen capturas. [Requisitos oficiales de imágenes](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images).

## Validación y envío

1. Verificar 2.2.1 en paquete, lockfile, novedades, changelogs y documentación; privacidad ES/EN actualizada (npm test lo comprueba).
2. Con Node 24: `npm ci`, `npm run typecheck`, `npm test`. Compilar/probar ES y después EN, secuencialmente; incluir `node scripts/run-desktop-tests.mjs es --watch-close` y equivalente EN.
3. Generar ambos pares EXE/APPX. Ejecutar `scripts/verify-windows-package.ps1` con directorio e idioma correctos inmediatamente después de cada compilación, antes de cambiar los intermedios al otro idioma.
4. Probar instalación limpia y actualización desde 2.0.0 (y 1.3.0 en el EXE), preferencias e idioma, aviso de novedades una sola vez, herramientas, bandeja y cierre con trabajo activo. Ejecutar Windows App Certification Kit.
5. Verificar Store con/sin actualización y sin conexión desde una instalación Store. Cerrar revisión de licencias y fuentes de componentes distribuidos.
6. En el producto existente de Partner Center, cargar un APPX y confirmar identidad, versión, capacidades, requisitos y nombres. Completar precio, mercados, edades, contacto, privacidad, fichas ES/EN, capturas y notas.
7. Esta es una actualización de una ficha existente: pegar el texto de Novedades 2.2 y actualizar descripción, características y capturas. Resolver los errores del portal y enviar a certificación solo con autorización. GitHub no realiza ese envío.

No publicar el borrador ni reemplazar alias de R2 antes de cerrar validaciones y obtener autorización. Cambiar documentación en main después del tag no cambia los binarios ya compilados. Tras la aprobación en Store, publicar el borrador de GitHub para que el EXE llegue a quienes lo descargaron de allí.

## Referencias oficiales

- [Ficha MSIX/APPX](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/add-and-edit-store-listing-info): descripción hasta 10 000 caracteres; novedades hasta 1500; hasta 20 características de 200 caracteres; descripción corta recomendada menor de 270.
- [Requisitos de paquetes](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/app-package-requirements?pivots=store-installer-msix).
- [Capacidades y runFullTrust](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/app-capability-declarations): justificar capacidades restringidas durante el envío.
