# Kendi inceleme bağlantımı kapatır, uygulamayı TV'ye yükler, yeniden bağlanır.  bash dev/tv/dongu.sh
powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { \$_.CommandLine -match 'tv-inspect\.js' } | ForEach-Object { Stop-Process -Id \$_.ProcessId }"
sleep 2; pwsh dev/tv-yukle.ps1 | grep -iE "error|completed|failed|Installed"
rm -f dev/tv/insp.txt; (node dev/tv-inspect.js "${TV:-$(cat dev/tv/.ip)}" > dev/tv/insp.txt 2>&1 &)
for i in $(seq 1 25); do sleep 1; grep -qE "hazır|alınamadı|hatası|kapattı" dev/tv/insp.txt && break; done; tail -1 dev/tv/insp.txt; sleep 4
