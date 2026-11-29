' by_yongbi admin server - start silently (no window)
' Windows runs this at login (shortcut in the Startup folder), so
' https://admin.yongbi.cloud works whenever this PC is on.
' Server messages are saved to admin\data\server.log (private, not uploaded).
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
sh.CurrentDirectory = root
' 0 = hidden window, False = do not wait
sh.Run "cmd /c node admin\server.js >> admin\data\server.log 2>&1", 0, False
