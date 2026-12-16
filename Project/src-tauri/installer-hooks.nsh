; Tauri registers both extensions before POSTINSTALL. Keep the original
; handler across in-place reinstalls, including the old shared ProgID.
Var MdBackup
Var MarkdownBackup
Var MdHandler
Var MarkdownHandler

!macro RememberHandler EXT HANDLER OUT
  ReadRegStr ${HANDLER} SHCTX "Software\Classes\.${EXT}" ""
  ${If} ${HANDLER} == "MDReader.Markdown"
    ReadRegStr ${OUT} SHCTX "Software\Classes\.${EXT}" "MDReader.Markdown_backup"
  ${ElseIf} ${HANDLER} == "MDReader.md"
    ReadRegStr ${OUT} SHCTX "Software\Classes\.${EXT}" "MDReader.md_backup"
  ${Else}
    StrCpy ${OUT} ${HANDLER}
  ${EndIf}
!macroend

; Detect running MDReader.exe instances before installation and let the user
; either close them automatically or close manually and retry.
!macro EnsureAppClosed
  ${Do}
    nsExec::ExecToStack 'cmd.exe /c tasklist /FI "IMAGENAME eq MDReader.exe" /NH | find /I "MDReader.exe"'
    Pop $0
    Pop $1
    ${If} $0 != 0
      ${ExitDo}
    ${EndIf}

    IfSilent 0 +5
      nsExec::ExecToLog 'taskkill /IM MDReader.exe'
      Sleep 1500
      nsExec::ExecToLog 'taskkill /F /IM MDReader.exe /T'
      Sleep 400
      ${ExitDo}

    MessageBox MB_YESNOCANCEL|MB_ICONEXCLAMATION "检测到 MDReader 正在运行。请先保存未保存的文档后再继续安装。$\r$\n$\r$\n• 点击【是】：由安装程序自动关闭 MDReader 并继续安装$\r$\n• 点击【否】：我已手动关闭 MDReader，重新检测$\r$\n• 点击【取消】：退出安装" IDYES _mdr_auto_close IDNO _mdr_retry_check
      Abort

    _mdr_auto_close:
      nsExec::ExecToLog 'taskkill /IM MDReader.exe'
      Sleep 1800
      nsExec::ExecToStack 'cmd.exe /c tasklist /FI "IMAGENAME eq MDReader.exe" /NH | find /I "MDReader.exe"'
      Pop $0
      Pop $1
      ${If} $0 == 0
        nsExec::ExecToLog 'taskkill /F /IM MDReader.exe /T'
        Sleep 500
      ${EndIf}
      ${Continue}

    _mdr_retry_check:
      Sleep 300
  ${Loop}
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro EnsureAppClosed
  !insertmacro RememberHandler md $MdHandler $MdBackup
  !insertmacro RememberHandler markdown $MarkdownHandler $MarkdownBackup
!macroend

; Register our file types without replacing another application's handler.
!macro RestoreOtherHandler EXT HANDLER
  ${If} ${HANDLER} != ""
  ${AndIf} ${HANDLER} != "MDReader.md"
  ${AndIf} ${HANDLER} != "MDReader.Markdown"
    WriteRegStr SHCTX "Software\Classes\.${EXT}" "" "${HANDLER}"
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro RestoreOtherHandler md $MdHandler
  !insertmacro RestoreOtherHandler markdown $MarkdownHandler
  WriteRegStr SHCTX "Software\Classes\.md" "MDReader.md_backup" "$MdBackup"
  WriteRegStr SHCTX "Software\Classes\.markdown" "MDReader.Markdown_backup" "$MarkdownBackup"
  WriteRegStr SHCTX "Software\Classes\MDReader.md\DefaultIcon" "" '"$INSTDIR\icons\document-md.ico",0'
  WriteRegStr SHCTX "Software\Classes\MDReader.Markdown\DefaultIcon" "" '"$INSTDIR\icons\document-markdown.ico",0'
  !insertmacro UPDATEFILEASSOC
!macroend

; The stock uninstaller restores the backup even if another app took over.
!macro KeepNewHandler EXT ID
  ReadRegStr $R0 SHCTX "Software\Classes\.${EXT}" ""
  ${If} $R0 != "${ID}"
    WriteRegStr SHCTX "Software\Classes\.${EXT}" "${ID}_backup" "$R0"
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro EnsureAppClosed
  !insertmacro KeepNewHandler md MDReader.md
  !insertmacro KeepNewHandler markdown MDReader.Markdown
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue SHCTX "Software\Classes\.md" "MDReader.md_backup"
  DeleteRegValue SHCTX "Software\Classes\.md" "MDReader.Markdown_backup"
  DeleteRegValue SHCTX "Software\Classes\.markdown" "MDReader.Markdown_backup"
  !insertmacro UPDATEFILEASSOC
!macroend
