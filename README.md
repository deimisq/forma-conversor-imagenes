<div align="center">

<img src="assets/forma-logo-1080x1080.png" alt="Forma" width="112" />

# Forma · Conversor de imágenes

Conversión de imágenes por lotes para Windows. Gratis, de código abierto y en tu equipo.

[![License: GPL v3](https://img.shields.io/badge/license-GPL_v3-blue.svg)](LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/deimisq/forma-conversor-imagenes)](https://github.com/deimisq/forma-conversor-imagenes/releases/latest)
[![Windows release](https://github.com/deimisq/forma-conversor-imagenes/actions/workflows/release.yml/badge.svg)](https://github.com/deimisq/forma-conversor-imagenes/actions/workflows/release.yml)

![Windows x64](https://img.shields.io/badge/Windows-x64-0078D4)
![Electron · Vue · TypeScript](https://img.shields.io/badge/Electron-Vue_3_%C2%B7_TypeScript-42b883)
![Idiomas ES / EN](https://img.shields.io/badge/idiomas-ES_%2F_EN-64748b)
![Gratis](https://img.shields.io/badge/gratis-100%25-16a34a)

[Descargar](https://github.com/deimisq/forma-conversor-imagenes/releases/latest) · [Cómo usar](#uso) · [Contribuir](CONTRIBUTING.md) · [Hoja de ruta](ROADMAP.md) · [Soporte](SUPPORT.md) · [English](README.en.md)

</div>

## Una única app gratuita

**Novedades de 2.2.1:** herramientas de documentos y formatos (PDF combinado o individual, páginas de PDF a PNG/JPEG con contraseña, ICO, páginas TIFF, WebP animado y JPEG XL beta), comparación original/resultado, recorte/relleno, giro/espejos, escala de grises, perfil sRGB sin EXIF, JPEG progresivo, WebP sin pérdida y ajustes JSON compartibles. También: combinar, dividir y optimizar PDF, vigilancia de hasta 10 carpetas con ajustes propios, modo de línea de comandos (`--convert`), «Abrir con Forma», opciones avanzadas del codificador, patrones de nombre, formatos de salida adicionales, conservar todos los metadatos, zoom con deslizador antes/después, informe CSV y mejoras de accesibilidad y fiabilidad. Consulta el [registro de cambios](CHANGELOG.md) y el [estado de implementación](docs/NEXT_VERSION.md).

Investigación técnica: [PDF, JPEG XL y otros formatos](docs/FORMAT_RESEARCH_2026-11.md). Las pruebas del motor original y las propuestas se complementan con el [estado de implementación y sus límites](docs/FORMAT_IMPLEMENTATION.md).

Puedes apoyar voluntariamente el desarrollo con el botón **Apoyar Forma** de la barra superior o desde [GitHub Sponsors](https://github.com/sponsors/deimisq). Abre el navegador; las donaciones no desbloquean funciones y Forma sigue siendo gratuita.

La carpeta vigilada muestra notificaciones de Windows al convertir imágenes y un resumen del resultado. Al cerrar Forma puedes salir u ocultarla en la bandeja junto al reloj y recordar tu elección. La vigilancia continúa mientras está oculta. Puedes restaurarla o salir desde el icono, y cambiar la elección o desactivar los avisos en **Herramientas avanzadas → Bandeja y notificaciones**.

Forma tiene una sola edición gratuita. Las funciones futuras se incorporarán a esta misma aplicación, sin una edición Pro separada ni niveles de pago. Los paquetes en español e inglés son variantes de la misma app.

**Forma 2.0** reunió ocho herramientas en la única app gratuita: redimensionado, ajustes, subcarpetas, renombrado, marcas, vista previa, peso objetivo y vigilancia. **2.2.1** añade las novedades anteriores. Consulta [los criterios de entrega](V2_RELEASE.md) y la [hoja de ruta](ROADMAP.md).

> **Estado:** la versión en `main` es la **2.2.1** (en preparación); 2.1.0 y 2.2.0 ya están publicadas en GitHub, pero sus herramientas de PDF y formatos fallan desde la interfaz (corregido en 2.2.1). La última publicada es la indicada en [Releases](https://github.com/deimisq/forma-conversor-imagenes/releases); consulta las notas de la versión que descargues.

La **2.0.0** tiene tag `v2.0.0` y fue enviada a Microsoft Store. La **2.2.1** está integrada en `main`; su tag `v2.2.1` genera un release borrador sin R2 que debe revisarse antes de publicarlo. Los paquetes siguen sujetos a los [criterios de entrega](V2_RELEASE.md). Ningún borrador equivale a publicación estable ni a certificación de Store.

## APPX local de prueba

Para generar un paquete independiente de desarrollo:

```powershell
npm run build:preview:appx
```

La salida está en `release/preview/`. Se instala como **Forma Preview**, con identidad y datos separados de la app estable, incluye ES/EN y no recibe actualizaciones automáticas. El comando no publica ni instala la app; el APPX necesita una firma y un certificado de prueba confiable para instalarse localmente. No usar esta configuración para enviar paquetes a Store.

## Descargar

Descarga el instalador EXE para Windows x64 desde [GitHub Releases](https://github.com/deimisq/forma-conversor-imagenes/releases/latest). Ambas variantes incluyen español e inglés: Forma utiliza el idioma de Windows al abrirse por primera vez y recuerda los cambios que hagas después.

Se recomienda la versión de Microsoft Store. El EXE independiente no está firmado (por decisión del propietario, por ahora): Windows SmartScreen puede mostrar una advertencia; elige "Más información → Ejecutar de todas formas".

| Distribución | Instalación | Actualizaciones |
| --- | --- | --- |
| GitHub Releases | EXE / NSIS para Windows x64 | GitHub Releases, desde la app |
| Microsoft Store | APPX | Microsoft Store |

La preparación de Store y las comprobaciones pendientes están en la [guía de publicación](STORE_RELEASE.md). R2 es una copia opcional para descargas directas.

## Qué puedes hacer

- Convertir a **JPEG, PNG, WebP, AVIF, TIFF, GIF y HEIC** (HEIC requiere las extensiones HEVC de Microsoft Store) sin subir imágenes a servidores.
- Añadir archivos, arrastrarlos a la ventana o buscar en carpetas y subcarpetas.
- Procesar hasta tres imágenes en paralelo conservando los originales.
- Cancelar la cola, reintentar fallidos y consultar el tamaño final y el ahorro.
- Conservar formato, calidad, carpeta de destino e idioma entre sesiones.
- Redimensionar, guardar ajustes, conservar subcarpetas y renombrar con numeración.
- Añadir marcas de texto o imagen con vista previa y limitar el peso de JPEG/WebP/AVIF.
- Vigilar carpetas, recibir avisos y seguir convirtiendo desde la bandeja del sistema.
- Combinar imágenes en PDF, exportar páginas de PDF a PNG/JPEG, crear ICO y convertir TIFF y animaciones (algunas en beta; ver [límites](docs/FORMAT_IMPLEMENTATION.md)).
- Comparar original y resultado, recortar o rellenar el lienzo, girar, voltear y pasar a escala de grises.
- Combinar, dividir y optimizar PDF (la optimización no recomprime imágenes).
- Vigilar hasta 10 carpetas, cada una con sus ajustes; se convierten de una en una.
- Ajustar el codificador (AVIF, PNG, JPEG), nombrar con patrones, generar formatos adicionales y exportar un informe CSV.
- Metadatos: eliminar, perfil sRGB o conservar todo (incluye GPS; no hay «todo excepto GPS»).
- Zoom y deslizador antes/después en la vista previa (limitado a la miniatura, máx. 640 px).
- Abrir con Forma, línea de comandos (`--convert`) y atajos Ctrl+O, Ctrl+Mayús+O, Ctrl+Intro y Esc.

[Novedades](CHANGELOG.md) · [Privacidad](PRIVACY.md) · [Soporte](SUPPORT.md) · [Licencia GPL v3](LICENSE)

## Uso

Añade archivos individuales mediante el selector, suelta archivos sobre la ventana o selecciona una carpeta para buscar imágenes en sus subcarpetas. Elige formato, calidad y carpeta de destino; luego inicia la conversión. Los originales se conservan. Los archivos resultantes llevan el sufijo `-converted`; si el nombre ya existe, se agrega un número para evitar sobrescribirlo. Por defecto, los resultados se guardan en `Imágenes/Imagenes convertidas`.

La cola convierte hasta tres imágenes en paralelo, actualiza cada estado por separado y permite cancelar el resto del lote. Todo el procesamiento ocurre en el equipo.

## Línea de comandos

Forma convierte sin abrir ventana cuando recibe `--convert`:

```text
Forma.exe --convert <archivo|carpeta>... --out <carpeta> [--format webp|jpeg|png|avif|tiff|gif] [--quality 1-100] [--preset "<nombre>" | --preset-file <ajustes.json>] [--recursive]
Forma.exe --help
```

Los ajustes parten de los valores predeterminados, luego el ajuste guardado (por nombre) o un JSON exportado desde Forma, y por último las opciones explícitas. Sin `--recursive` solo se convierten las imágenes directas de cada carpeta; el máximo es 5000 imágenes. Nunca se sobrescribe: si el nombre existe se añade un número. El progreso sale por stdout y los errores por stderr. Códigos de salida: `0` todo correcto, `1` algún archivo falló, `2` error de uso o validación.

`Forma.exe` es una aplicación gráfica de Windows y puede no mostrar texto en la consola de `cmd`. Redirige o canaliza la salida (`Forma.exe ... > registro.txt` o `... | more`). Para leer el código de salida usa `start /wait Forma.exe ...` y `%ERRORLEVEL%`, o en PowerShell `(Start-Process Forma.exe -ArgumentList ... -Wait -PassThru).ExitCode`. El paquete de Microsoft Store declara además el alias `forma` (sin verificar en un paquete instalado).

## Formatos

La cola de imágenes admite JPEG/JFIF/JPE, JXL (beta), HEIC/HEIF (solo la imagen principal), PNG, WebP, AVIF, TIFF, GIF, SVG/SVGZ y BMP RGB sin compresión de 24/32 bits. Los errores de variantes no compatibles se informan por archivo. PDF, ICO y JPEG XL tienen sus propios controles. Consulta [los límites de cada herramienta](docs/FORMAT_IMPLEMENTATION.md).

Los formatos de salida disponibles son JPEG, PNG, WebP, AVIF, TIFF, GIF y HEIC. HEIC usa el codificador de Windows y requiere las «Extensiones de vídeo HEVC» de Microsoft Store (si faltan, la opción aparece desactivada con un enlace); no conserva metadatos ni admite peso objetivo. La calidad ajustable aplica a los formatos con pérdida; PNG y TIFF usan sus opciones predeterminadas. Convertir una animación a un formato estático conserva el primer fotograma.

## Mejoras conservadas de 1.3

Desde 2.0, al cerrar eliges entre salir (cierre seguro) u ocultar en la bandeja (continúa el trabajo).

La configuración de formato, calidad y destino se conserva entre sesiones. La búsqueda de carpetas se puede cancelar e informa las rutas inaccesibles. Al finalizar se muestra el tamaño de salida y el ahorro (o aumento) del último lote; puedes reintentar solo los archivos fallidos. Abrir destino utiliza la carpeta del último lote aunque cambies la selección. Si cierras Forma durante una conversión, se detiene la cola y se espera a los archivos activos antes de salir.

Después de actualizar, Forma muestra una sola vez un diálogo con la versión, fecha y novedades en el idioma guardado. No requiere conexión; las instalaciones nuevas no muestran este aviso.

## Requisitos

- Windows 10 o posterior, 64 bits
- Node.js 24 (versión usada en CI) y npm para desarrollo/compilación

## Desarrollo

### Variante en inglés

Ambas variantes incluyen español e inglés. El selector de la barra superior muestra
una bandera y las siglas **ES / EN**, admite teclado y cambia la interfaz al instante.
La elección se guarda localmente en `preferences.json`, dentro del directorio de datos
de la aplicación, y se restaura al abrirla. También cambia los textos de los diálogos
de Forma y las notificaciones; los botones del sistema conservan el idioma de Windows.
Cambiar el idioma conserva la cola, las opciones y la carpeta de destino actuales.
Sin preferencia guardada, usa los idiomas preferidos de Windows (español o inglés); si ninguno está soportado, usa inglés.

```powershell
npm run dev:en
npm run build:app:en
npm run build:en
```

El último comando genera NSIS y APPX en `release/2.2.1/en/`, con el nombre
**Forma Image Converter**. `npm run build` conserva los paquetes en español.
Ambas compilaciones comparten los directorios intermedios; compílalas secuencialmente.

La variante conserva la identidad y el editor de Microsoft Store: se trata de una
variante del producto actual y reemplaza la instalación existente. Para publicarla
como aplicación independiente hace falta reservar otra identidad en Partner Center.
El flujo automático publica ambas variantes y sus metadatos en GitHub Releases.
Los manifiestos APPX declaran ambos idiomas, con el idioma inicial de cada variante primero.
El EXE/NSIS de descarga directa consulta GitHub Releases. El APPX de Microsoft Store consulta las actualizaciones en la tienda. Son las dos vías de distribución admitidas.
NSIS en inglés consulta el canal `en` (`en.yml`), separado de `latest.yml` para evitar
que una actualización reinstale el español. Ese canal requiere publicar también los
artefactos ingleses y sus metadatos; el workflow ya publica ambos. El canal se mantiene
ligado al instalador aunque el usuario cambie el idioma de la interfaz.

Para validar conversiones, idiomas, persistencia, versiones y configuración, ejecuta `npm test`.
Después de `npm run build:app`, `npm run test:desktop` verifica Electron real con
ventana oculta y datos temporales: preload, IPC, cambio de idioma, restauración,
título nativo y conversiones. Tras `npm run build:app:en`, usa `npm run test:desktop:en`.
Para empaquetar las dos variantes secuencialmente, usa `npm run build:all`.

```powershell
npm ci
npm run dev
```

La ventana de Electron se abre junto al servidor local de Vite. Para comprobar tipos y generar la aplicación sin instalador:

```powershell
npm run typecheck
npm run build:app
```

## Instalador de Windows

Para probar una versión antes del lanzamiento, abre [Validar y compilar Forma](https://github.com/deimisq/forma-conversor-imagenes/actions/workflows/test-build.yml), selecciona la ejecución más reciente y descarga el artefacto `forma-2.2.1-windows-x64-es` (o `-en`). Extrae el ZIP y ejecuta el EXE. [Instrucciones de instalación](docs/INSTALL-TEST.md). Estas compilaciones no publican un release estable; el workflow también se ejecuta en cada PR y push a `main`.

```powershell
npm run build
```

El instalador NSIS x64 y el APPX se generan en `release/2.2.1/`.

El instalador de desarrollo no está firmado con un certificado de publicación, por lo que Windows puede mostrar una advertencia de SmartScreen.

### Parámetros y códigos de salida

- Instalación silenciosa: `/S` (S mayúscula). No se requiere la opción de instalación silenciosa sin modificadores.
- Directorio alternativo: `/D=<ruta>`; debe ser el último parámetro de la línea de comandos.
- Código `0`: instalación o actualización completada correctamente.
- Código `2`: electron-builder no pudo desinstalar correctamente la versión anterior durante una actualización. Debe tratarse como error de instalación, no como “la aplicación ya existe”.

El instalador estándar gestiona la actualización de una instalación existente usando el identificador estable de Forma. No se definen códigos personalizados separados para cancelación, falta de espacio, reinicio o errores de red; no los mapees a códigos inventados en el catálogo de Store.

## Descargas y actualizaciones

**Releases como borrador:** todo tag genera un release borrador y omite R2 salvo que la variable del repositorio `PUBLISH_RELEASES` valga `true`. El tag existente `v2.0.0` no debe recrearse ni moverse. El borrador requiere acceso y no sustituye la descarga estable. [STORE_RELEASE.md](STORE_RELEASE.md) incluye los datos ES/EN preparados para Partner Center.

Cada tag `vX.Y.Z` ejecuta en GitHub Actions las pruebas y, por separado para ES y EN, la compilación, la prueba de escritorio y la publicación. Publica ambos instaladores x64, ambos APPX y los metadatos `latest.yml` y `en.yml` en [Releases](https://github.com/deimisq/forma-conversor-imagenes/releases). Descarga `forma-setup-X.Y.Z.exe` para la variante estándar o `forma-setup-en-X.Y.Z.exe` para la variante inglesa; el idioma inicial de la interfaz sigue las preferencias de Windows.

Si está configurado Cloudflare R2, el workflow también sube una copia versionada (`forma-setup-X.Y.Z.exe`) y reemplaza `forma-setup-latest.exe`. R2 sirve como copia opcional de descarga directa; Microsoft Store recibe únicamente el APPX. Los alias `latest` son para descargas generales.

La variante inglesa usa `forma-setup-en-X.Y.Z.exe` y `forma-setup-en-latest.exe`.
También se copian los APPX con la misma nomenclatura. Se comprueba que existan los
cuatro paquetes antes de cambiar los enlaces públicos, y las URLs de ambos idiomas
permanecen separadas. La configuración y los secretos existentes sirven para ambos.

Para habilitar la copia, crea un bucket R2 y asígnale un dominio público HTTPS que sirva los objetos directamente, sin redirecciones. En **Settings → Secrets and variables → Actions** del repositorio, añade:

- Variable `R2_BUCKET_NAME`: nombre del bucket.
- Variable `R2_PUBLIC_BASE_URL`: base HTTPS del dominio público, sin barra final (por ejemplo `https://descargas.ejemplo.com`).
- Secretos `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY`: token de API de R2 con permisos de lectura/escritura de objetos solo en ese bucket.

Si `R2_PUBLIC_BASE_URL` no está definida, el workflow publica normalmente GitHub Releases y omite el paso de R2. Cuando sí está configurada, verifica después de subir que `forma-setup-latest.exe` responde directamente con HTTP 200 y falla si la URL redirige.

Para cargar en R2 la versión que ya está publicada, configura primero las variables y secretos y ejecuta manualmente **Publicar instalador Windows** desde GitHub Actions. La ejecución manual compila el paquete actual y solo lo copia a R2; no vuelve a crear ni modificar el GitHub Release. Las versiones futuras se copiarán automáticamente al subir sus tags.

La aplicación instalada mediante NSIS consulta Releases al abrirse y cada seis horas. Si hay una versión nueva, muestra un aviso; el usuario puede descargarla y elegir cuándo instalarla y reiniciar. La consulta usa los metadatos y checksums de electron-updater; no se envían imágenes; GitHub recibe los datos técnicos habituales de la conexión, según [Privacidad](PRIVACY.md). Los paquetes APPX delegan sus actualizaciones en Microsoft Store.

### Microsoft Store

En Partner Center se publica únicamente el APPX, conservando la identidad del producto. El EXE de GitHub es para instalación directa en equipos Windows compatibles. Consulta [STORE_RELEASE.md](STORE_RELEASE.md) para preparar la publicación y validar las actualizaciones.

Al ejecutar el instalador con Forma ya instalada, NSIS usa el mismo identificador de producto para reconocerla y actualizar sus archivos en la ubicación seleccionada. Los datos de usuario y las imágenes convertidas se conservan.

## Versiones y entregas

El proyecto sigue SemVer: incrementa MAJOR para cambios incompatibles, MINOR para funciones nuevas y PATCH para correcciones. Mantén `version` en `package.json` y `package-lock.json` sincronizados, añade una entrada a `CHANGELOG.md` y etiqueta cada entrega como `vX.Y.Z`. electron-builder usa esa versión para el nombre y carpeta del instalador.

El remoto público está registrado en Git y en los metadatos de `package.json`. Para publicar una versión, sincroniza `package.json` y `package-lock.json`, actualiza `CHANGELOG.md` y sube el tag correspondiente; GitHub Actions compila y publica los artefactos usando su `GITHUB_TOKEN` de alcance limitado.

Las herramientas de PDF, ICO, JPEG XL, TIFF y animaciones, incluidas en 2.2.1, se describen con sus límites en [Formatos implementados](docs/FORMAT_IMPLEMENTATION.md).
