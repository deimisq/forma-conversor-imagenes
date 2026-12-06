; "Open with" entries only: list Forma under each extension's OpenWithProgids without
; changing the user's default app (electron-builder's fileAssociations would overwrite it).
!macro FormaOpenWith EXT
  WriteRegNone SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "Forma.Image"
!macroend
!macro FormaOpenWithRemove EXT
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "Forma.Image"
!macroend

!macro customInstall
  WriteRegStr SHELL_CONTEXT "Software\Classes\Forma.Image" "" "Forma"
  WriteRegStr SHELL_CONTEXT "Software\Classes\Forma.Image\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\Forma.Image\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
  !insertmacro FormaOpenWith "jpg"
  !insertmacro FormaOpenWith "jpeg"
  !insertmacro FormaOpenWith "jfif"
  !insertmacro FormaOpenWith "jpe"
  !insertmacro FormaOpenWith "jxl"
  !insertmacro FormaOpenWith "heic"
  !insertmacro FormaOpenWith "heif"
  !insertmacro FormaOpenWith "png"
  !insertmacro FormaOpenWith "webp"
  !insertmacro FormaOpenWith "avif"
  !insertmacro FormaOpenWith "tif"
  !insertmacro FormaOpenWith "tiff"
  !insertmacro FormaOpenWith "gif"
  !insertmacro FormaOpenWith "bmp"
  !insertmacro FormaOpenWith "svg"
  !insertmacro FormaOpenWith "svgz"
!macroend

!macro customUnInstall
  !insertmacro FormaOpenWithRemove "jpg"
  !insertmacro FormaOpenWithRemove "jpeg"
  !insertmacro FormaOpenWithRemove "jfif"
  !insertmacro FormaOpenWithRemove "jpe"
  !insertmacro FormaOpenWithRemove "jxl"
  !insertmacro FormaOpenWithRemove "heic"
  !insertmacro FormaOpenWithRemove "heif"
  !insertmacro FormaOpenWithRemove "png"
  !insertmacro FormaOpenWithRemove "webp"
  !insertmacro FormaOpenWithRemove "avif"
  !insertmacro FormaOpenWithRemove "tif"
  !insertmacro FormaOpenWithRemove "tiff"
  !insertmacro FormaOpenWithRemove "gif"
  !insertmacro FormaOpenWithRemove "bmp"
  !insertmacro FormaOpenWithRemove "svg"
  !insertmacro FormaOpenWithRemove "svgz"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Forma.Image"
!macroend
