# Hoja de ruta · Forma gratuita

Forma 2.1.0 está integrada en `main` y se prepara para Microsoft Store y GitHub Releases. La 2.0.0 conserva su tag `v2.0.0` (enviada a Store). Hay una única edición gratuita GPL v3; los instaladores ES/EN son variantes del mismo producto. [Estado y criterios de entrega](V2_RELEASE.md).

## Herramientas 2.0

| Herramienta | Implementación y comprobaciones |
| --- | --- |
| Redimensionado | Ancho, alto, porcentaje y límites; proporciones, EXIF y ampliación opcional probados |
| Ajustes | Crear, aplicar, actualizar, eliminar y persistir; migración de preferencias básicas probada |
| Subcarpetas | Raíces de origen y control del destino; probado con selecciones mixtas |
| Renombrado | Prefijos, sufijos y numeración estable en reintentos; evita sobrescrituras |
| Marcas de agua | Texto completo sin recortes o imagen, posiciones y opacidad; GIF animados se rechazan |
| Vista previa | Motor compartido con conversión, sin guardar resultados; probada con marcas |
| Peso objetivo | JPEG/WebP/AVIF; reducción opcional de dimensiones y error si no alcanza el límite |
| Carpeta vigilada | Archivos estables, subcarpetas, recuperación de errores y cierre seguro probados |

También implementados y probados en escritorio: bandeja del sistema, elección recordada de cerrar/ocultar, ajustes para cambiarla, notificaciones agrupadas de vigilancia, desactivación de avisos y selector ES/EN con banderas en la lista.

Las marcas y vistas previas mantienen un límite de 40 megapíxeles en original y resultado. Las marcas de imagen admiten PNG/JPEG/WebP sin animación, hasta 20 MB. La vigilancia debe iniciarse manualmente y continúa al ocultar la ventana; no crea servicios ni arranque con Windows.

## Estado de Store y mejoras propuestas

El propietario confirma que 2.0.0 está en Microsoft Store; 2.1.0 será su actualización. La investigación [Mejoras posteriores a 2.0](docs/PRODUCT_RESEARCH_2026-11.md) compara herramientas y propone prioridades sin comprometer versiones.

## Herramientas añadidas en 2.1

PDF combinado o individual, páginas de PDF a PNG/JPEG (con contraseña), ICO, HEIC a PNG (beta), páginas TIFF, WebP animado, JPEG XL (beta), entradas JFIF/JPE/SVGZ/BMP, comparación original/resultado, recorte/relleno, giro, espejos, escala de grises, perfil sRGB, JPEG progresivo, WebP sin pérdida y ajustes JSON. Límites en [FORMAT_IMPLEMENTATION.md](docs/FORMAT_IMPLEMENTATION.md).

Más herramientas implementadas en 2.1, tras la investigación de producto: combinar, dividir y optimizar PDF; vigilancia de hasta 10 carpetas con ajustes propios; modo de línea de comandos (`--convert`); «Abrir con Forma» y asociaciones de archivo; opciones avanzadas del codificador; patrones de nombre; formatos de salida adicionales por imagen; metadatos «Conservar todo»; zoom y deslizador antes/después; informe CSV; endurecimiento de seguridad (fuses de Electron, permisos denegados) y mejoras de accesibilidad.

Descartado por ahora: **eliminación de fondo** (los binarios nativos de onnxruntime y el modelo añadirían unos 100 MB o más, hay riesgo de certificación y queda fuera del alcance de un conversor).

Siguen pendientes: historial/recuperación persistente, menú contextual del Explorador, marcas con fuentes/contornos y zoom real de regiones.

Límites conocidos: «Conservar todo» incluye el GPS (no hay «todo excepto GPS»); optimizar PDF no recomprime imágenes; el zoom de la vista previa se limita a la miniatura (máx. 640 px); la salida de `--convert` puede no verse en `cmd` (redirígela a un archivo); las carpetas vigiladas convierten de una en una.

## Comprobaciones pendientes

- Completar instalación limpia y actualización real (desde 2.0.0 y 1.3.0) conservando idioma y preferencias.
- Validar el APPX instalado desde Store con/sin actualizaciones y sin conexión; ejecutar Windows App Certification Kit.
- Cerrar avisos, licencias y fuentes de componentes de terceros.
- Esperar la aprobación de Store; atender observaciones de certificación y confirmar qué versión queda disponible.
- Confirmar autorización antes de publicar el borrador o reemplazar descargas estables.

El tag existente no debe recrearse ni moverse. Las pruebas automatizadas no sustituyen estas validaciones reales. La guía [STORE_RELEASE.md](STORE_RELEASE.md) contiene textos para copiar y datos que debe confirmar el propietario.

## Modelo y distribución

No hay compras, suscripciones, complementos de pago, desbloqueo Pro ni permisos basados en licencias comerciales. Las mejoras futuras pertenecen a esta misma app gratuita. La unificación no elimina las obligaciones de componentes de terceros.

- EXE/NSIS desde GitHub, actualizado desde GitHub.
- APPX desde Microsoft Store, actualizado por Store.
- R2 opcional como copia de descargas directas; todo tag genera un borrador sin R2 salvo que `PUBLISH_RELEASES` sea `true`.

## English

Forma 2.1.0 is integrated into main and prepared for Microsoft Store and GitHub Releases; 2.0.0 keeps its v2.0.0 tag (submitted to Store). 2.1.0 adds PDF (including merge, split and optimize), a command-line mode, watching up to 10 folders, advanced encoder options, naming patterns, extra output formats, CSV reports, ICO, JPEG XL, HEIC, TIFF and animation tools, comparison, crop/pad, rotation and grayscale, sRGB/progressive/lossless output options and JSON presets. Background removal is discarded for now. Known limits: "Keep all" includes GPS, PDF optimize does not recompress images, preview zoom is limited to the thumbnail (max 640 px), CLI output may not show in a cmd window (redirect it to a file) and watched folders convert one at a time. Tags create draft releases without R2 unless PUBLISH_RELEASES is true. Real installation/upgrade, Store updates, certification, final screenshots and dependency licensing remain publication gates. There are no paid tiers or Pro unlocking.
