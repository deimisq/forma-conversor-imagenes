# Changelog

## [2.2.1] - 2026-12-08

### Fixed

- PDF and format tools failed from the interface with "An object could not be cloned".

### Changed

- PDF and more formats now has its own full-size tab, with drag and drop.

## [2.2.0] - 2026-12-06

### New

- Document tools: combined or per-image PDF, PDF pages to PNG/JPEG (with password), and merge, split (by ranges or per page) and optimize PDFs.
- HEIC/HEIF accepted in the main queue and convertible to any output format (primary image only; decoded off the main thread, up to 100 MB and 40 MP; no HDR or Live Photos).
- Convert to HEIC using Windows' HEVC extension (installed from the Microsoft Store); Forma ships no HEVC encoder of its own.
- Formats: ICO, JPEG XL beta, TIFF pages and animated WebP; accept JFIF, JPE, JXL, SVGZ and BMP inputs.
- Watch up to 10 folders, each with its own saved preset or settings; nested folders are rejected.
- Headless command-line mode (`--convert`, `--help`) with exit codes 0/1/2.
- "Open with Forma" and file associations; PDF files added to the queue open the matching tool.
- Encoder options (AVIF effort and chroma, PNG palette and compression, JPEG mozjpeg and chroma), naming pattern ({name}, {n}, {date}, {width}, {height}, {format}) and additional output formats per image.
- Metadata: "Keep all" option (includes GPS) next to sRGB without EXIF.
- Original/result comparison with zoom and a before/after slider, batch image selection and actual encoded file size.
- CSV batch report.
- Centered cropping, canvas padding, JPEG background, rotation, mirrors and grayscale; progressive JPEG and lossless WebP.
- Web/Catalog examples and JSON preset import/export without watermark paths.
- Voluntary GitHub Sponsors support (opens the browser) without unlocking features.

### Improved

- Performance: BMP no longer freezes the interface, the 100 MP input limit is applied, and target-size search and preview read and decode the image once.
- Prompt cancel in the document tools (the worker is terminated after 3 s and its outputs removed); watching and manual conversions cancel separately.
- Adding folders loads at most 5000 files, with a notice; out-of-memory errors are explained.
- Security: Electron fuses and deny-by-default permissions; image watermarks accept only PNG, JPEG or WebP; updates are not installed while work is running.
- Accessibility: higher contrast, 11 px minimum text, forced-colors support, keyboard and screen-reader support for the drop zone and lists.
- Interface: active-settings chips, a metadata privacy hint, a collapsible error list with "Copy errors", document tools remember their output folder, Ctrl+O, Ctrl+Shift+O, Ctrl+Enter and Esc shortcuts, and a message when files are dropped during a conversion.
- The Sponsors button states that it is voluntary and opens the browser.

### Fixed

- Document tools keep good outputs when a file or page fails; only cancelling rolls back (the combined PDF remains all-or-nothing).
- A converted output is no longer deleted if the input vanishes after it was written.
- Numbering stays aligned when duplicate files are queued.
- Single instance: a second launch focuses the existing window.
- The watched folder no longer counts failed or cancelled runs as completed.
- Progress reaches N/N in TIFF mode even when a file fails.

### Known limitations

- "Keep all" includes GPS location; there is no "all except GPS".
- PDF optimize does not recompress images; nothing is written if the result is not smaller.
- Preview zoom is limited to the preview thumbnail (max 640 px), not 100% of the result.
- In command-line mode, `Forma.exe` may print nothing in a `cmd` window: redirect the output to a file.
- Watched folders convert one at a time.
- HEIC output requires the HEVC Video Extensions from the Microsoft Store, does not keep metadata and does not support target size.

This updates 2.1.0 and needs fresh validation before Store submission. [Status and limitations](docs/NEXT_VERSION.md).

## [2.1.0] - 2026-11-22

- Add combined or per-image PDF, PDF pages to PNG/JPEG (with password), ICO, JPEG XL beta, HEIC to PNG beta, TIFF pages and animated WebP; accept JFIF, JPE, JXL, SVGZ and BMP inputs.

- Add voluntary GitHub Sponsors support on the main screen without unlocking features.
- Compare original/result thumbnails, select a batch image and show actual encoded file size.
- Add centered cropping, canvas padding, JPEG background, rotation, mirrors and grayscale.
- Offer sRGB embedding without EXIF, progressive JPEG and lossless WebP.
- Add Web/Catalog examples and portable JSON presets without watermark paths.
- Preserve older settings and document research into further improvements.

This supersedes the 2.0.0 Store package and needs fresh validation before submission. [Status and limitations](docs/NEXT_VERSION.md).

## [2.0.0] - In preparation, unpublished

- Show flags inside the language dropdown options with keyboard navigation.
- Fit complete watermark text without clipping its end, preserving proportions and matching the preview.

- Ask whether to quit or hide in the system tray, remember and change the choice, and keep watching while hidden.
- Notify watched conversion starts and grouped results; allow disabling notifications and opening Forma from a notification.

- Include all tools in one free application.
- Resize by width, height, percentage and bounds while preserving proportions.
- Create, apply, update and delete persistent custom presets.
- Preserve subfolders and rename using prefixes, suffixes and numbering without overwriting results.
- Add text or image watermarks and preview without modifying originals.
- Target JPEG, WebP and AVIF file sizes; reduce dimensions only with permission and report unreachable limits.
- Watch folders during the session, wait for stable files and finish active conversions before closing.
- Detect the system language on first launch and remember the user's subsequent choice.
- Query Store for APPX updates and retain GitHub updates for EXE installations.
- Migrate preferences and extend tools, error, keyboard and safe closing tests.

Publication gates and remaining validation: [release criteria](V2_RELEASE.md).

## [1.3.0] - 2026-11-06

- Show offline release notes once on first launch after an update, in the saved language.

- Safely close active conversions; cancel folder scans and report skipped paths.
- Validate IPC and restrict navigation, windows, permissions and renderer resources.
- Optimize large queues, retry failed files and persist conversion options.
- Show output size and savings; retain the actual batch destination.
- Improve keyboard navigation, accessible progress and reduced motion.
- Test formats, animation, corrupt inputs, cancellation and safe close.

## [1.2.0] - 2026-10-28

- Add instant Spanish/English switching with local SVG flags, ES/EN codes and keyboard support.
- Save and restore language preferences locally; translate Forma's dialogs and notifications.
- Provide both default-language installers with separate update channels and download URLs.
- Declare both supported languages in APPX manifests.
- Prevent concurrent conversions from overwriting outputs with the same basename.
- Deduplicate folder imports and prevent batch changes during conversion.
- Report deleted input files and display batch errors.
- Size virtual file lists to the actual window height.
- Delegate APPX updates to Microsoft Store and validate conversion options.
- Add regression tests for real conversions, language switching, preferences, versions and release configuration.

For earlier releases, see the [Spanish changelog](CHANGELOG.md).

- Adds beta JPEG XL input/preview, temporary PDF passwords and PNG/JPEG page export with DPI.

- Adds local PDF/ICO/JXL/HEIC/TIFF/animated WebP tools and bounded JFIF/JPE/SVGZ/BMP inputs; [scope and limits](docs/FORMAT_IMPLEMENTATION.md).
