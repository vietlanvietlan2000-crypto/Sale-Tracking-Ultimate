# Khởi động app và hiện địa chỉ cho các máy con.
# Lưu file này dạng UTF-8 có BOM để Windows PowerShell 5.1 đọc đúng tiếng Việt.
param([switch]$TuDong)   # Dùng khi Windows tự chạy lúc đăng nhập: không mở trình duyệt
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$Root = Split-Path -Parent $PSScriptRoot
$Port = 3000
Set-Location -LiteralPath $Root

function Stop-App($text) {
    Write-Host ''
    Write-Host "LỖI: $text" -ForegroundColor Red
    if ($TuDong) { Read-Host 'Bấm Enter để đóng' | Out-Null }
    exit 1
}

function Get-LanAddresses {
    @(Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { $_.IPv4Address.IPAddress })
}

function Test-App {
    try { return (Invoke-WebRequest "http://localhost:$Port/login" -UseBasicParsing -TimeoutSec 5).Content -match 'Sale Tracking Ultimate' }
    catch { return $false }
}

function Show-Addresses {
    Write-Host ''
    Write-Host 'APP ĐANG CHẠY' -ForegroundColor Green
    Write-Host "  Trên máy này:  http://localhost:$Port"
    $addresses = Get-LanAddresses
    foreach ($ip in $addresses) { Write-Host "  Trên máy con:  http://${ip}:$Port" -ForegroundColor Yellow }
    if (-not $addresses) { Write-Host '  Máy chưa nối mạng nên máy con chưa vào được.' -ForegroundColor Yellow }
    Write-Host ''
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Stop-App 'Máy chưa có Node.js. Hãy chạy cai-dat.bat trước.' }
if (-not (Test-Path -LiteralPath '.env') -or -not (Test-Path -LiteralPath '.next\BUILD_ID')) { Stop-App 'App chưa được cài đặt. Hãy chạy cai-dat.bat trước.' }

if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    if (-not (Test-App)) { Stop-App "Cổng $Port đang bị một chương trình khác dùng. Hãy đóng chương trình đó rồi thử lại." }
    Show-Addresses
    Write-Host 'App đã được mở từ trước ở cửa sổ khác.'
    if (-not $TuDong) { Start-Process "http://localhost:$Port" }
    exit 0
}

# Lúc vừa đăng nhập Windows, mạng có thể chưa sẵn sàng
if ($TuDong) { for ($i = 0; $i -lt 30 -and -not (Get-LanAddresses); $i++) { Start-Sleep 1 } }

Write-Host 'Đang khởi động...'
$server = Start-Process node -ArgumentList 'node_modules/next/dist/bin/next', 'start', '-H', '0.0.0.0', '-p', $Port -WorkingDirectory $Root -NoNewWindow -PassThru
$null = $server.Handle   # giữ handle để đọc được ExitCode
try {
    $ready = $false
    for ($i = 0; $i -lt 60 -and -not $ready -and -not $server.HasExited; $i++) {
        $ready = Test-App
        if (-not $ready) { Start-Sleep 1 }
    }
    if ($ready) {
        Show-Addresses
        Write-Host 'GIỮ CỬA SỔ NÀY MỞ khi dùng app. Đóng cửa sổ là app dừng.'
        Write-Host 'Nếu Windows hỏi về tường lửa, bấm Allow / Cho phép để máy con vào được.'
        if (-not $TuDong) { Start-Process "http://localhost:$Port" }
    } elseif (-not $server.HasExited) {
        Write-Host 'App phản hồi chậm hơn bình thường, hãy xem thông báo phía trên.' -ForegroundColor Yellow
    }
    $server.WaitForExit()
} finally {
    if (-not $server.HasExited) { Stop-Process -Id $server.Id -Force }
}
Stop-App "App đã dừng (mã $($server.ExitCode)). Chạy lại khoi-dong.bat để mở lại."
