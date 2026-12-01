Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "D:\Danvers\jarvis-os"
WshShell.Run "cmd /c node scripts\run-windows-worker.mjs >> data\jarvis\windows_worker_daemon.log 2>&1", 0, False
