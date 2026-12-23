# NvzTV'yi paketler, imzalar, TV'ye yükler ve açar:  pwsh dev/tv-yukle.ps1 [tv-ip]   (adres verilmezse dev/tv/.ip dosyasından okunur)
# Araçlar klasörü: içinde apps2samsung\cli\apps2samsung-cli.exe olmalı; sertifika da oraya, sertifika\ altına yazılır. Onu sakla: güncelleme aynı sertifikayı ister.
param([string]$Tv, [string]$Araclar = $env:NVZTV_ARACLAR)
if (-not $Tv) { $ip = Join-Path $PSScriptRoot 'tv\.ip'; if (Test-Path $ip) { $Tv = (Get-Content $ip -Raw).Trim() } else { 'TV adresini yaz: pwsh dev/tv-yukle.ps1 192.168.1.50'; exit 1 } }
$root = Split-Path $PSScriptRoot; $tool = if ($Araclar) { $Araclar } else { Join-Path (Split-Path $root) 'araclar' }; $signed = Join-Path $root 'dist\NvzTV-imzali.wgt'
node (Join-Path $root 'build.js'); if ($LASTEXITCODE) { exit 1 }
& (Join-Path $tool 'apps2samsung\cli\apps2samsung-cli.exe') sign (Join-Path $root 'dist\NvzTV.wgt') -o $signed --tv $Tv --tizen-cert public --plain --data-dir (Join-Path $tool 'sertifika') 2>&1 | Select-String 'Signed|error|failed'
if (-not (Test-Path $signed)) { exit 1 }
$out = node (Join-Path $PSScriptRoot 'tv-kur.js') $Tv $signed; Remove-Item $signed; $out | Select-Object -Last 2
if (-not ($out -match 'install completed')) { 'Kurulamadı.'; exit 1 }
Invoke-RestMethod -Method Post "http://${Tv}:8001/api/v2/applications/SprAppTV01.NvzTV" | Out-Null; 'Installed NvzTV'
