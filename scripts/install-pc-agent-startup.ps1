$startupDir = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startupDir "DanversJarvisPCAgent.lnk"
$vbsPath = "D:\Danvers\jarvis-os\scripts\start-pc-agent-hidden.vbs"

$wshShell = New-Object -ComObject WScript.Shell
$shortcut = $wshShell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "$env:WINDIR\System32\wscript.exe"
$shortcut.Arguments = "`"$vbsPath`""
$shortcut.WorkingDirectory = "D:\Danvers\jarvis-os"
$shortcut.Description = "DANVERS JARVIS Windows PC & Antigravity Agent"
$shortcut.Save()

Write-Output "Installed Windows Startup shortcut: $shortcutPath"
