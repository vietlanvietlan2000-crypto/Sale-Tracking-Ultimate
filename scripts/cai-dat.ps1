# Cài đặt Sale Tracking Ultimate trên máy chủ. Chạy lại được nhiều lần (ví dụ sau khi tải bản mới).
# Lưu file này dạng UTF-8 có BOM để Windows PowerShell 5.1 đọc đúng tiếng Việt.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$Root = Split-Path -Parent $PSScriptRoot
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$RunName = 'SaleTrackingUltimate'

function Step($text) { Write-Host ''; Write-Host "=== $text ===" -ForegroundColor Cyan }
function Stop-Setup($text) { Write-Host ''; Write-Host "LỖI: $text" -ForegroundColor Red; exit 1 }

function Read-YesNo($question, $default) {
    $hint = if ($default) { 'C/k' } else { 'c/K' }
    while ($true) {
        $answer = "$(Read-Host "$question ($hint)")".Trim().ToLower()
        if ($answer -eq '') { return $default }
        if ($answer -in 'c', 'có', 'co', 'y', 'yes') { return $true }
        if ($answer -in 'k', 'không', 'khong', 'n', 'no') { return $false }
        Write-Host 'Gõ c (có) hoặc k (không).' -ForegroundColor Yellow
    }
}

function Read-Secret($question) {
    $secure = Read-Host $question -AsSecureString
    return (New-Object System.Net.NetworkCredential('', $secure)).Password
}

# Từ chuỗi kết nối pooler của Supabase và mật khẩu, tạo hai địa chỉ app cần dùng. Trả về $null nếu chuỗi không đúng.
function Get-DatabaseUrls($connection, $password) {
    $text = $connection.Trim() -replace '^\s*(DATABASE_URL|DIRECT_URL)\s*=\s*', ''
    $text = $text.Trim().Trim('"', "'")
    if ($text -notmatch '^postgres(?:ql)?://(postgres\.[a-z0-9]+)(?::.*)?@([a-z0-9.-]+\.pooler\.supabase\.com):\d+/(\w+)(?:\?.*)?$') { return $null }
    $login = $Matches[1] + ':' + [Uri]::EscapeDataString($password) + '@' + $Matches[2]
    $database = $Matches[3]
    return @{
        DATABASE_URL = "postgresql://${login}:6543/${database}?pgbouncer=true"
        DIRECT_URL   = "postgresql://${login}:5432/${database}"
    }
}

function New-RandomSecret {
    $bytes = New-Object byte[] 36
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    return [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_')
}

function Test-AdminPassword($password) {
    if ($password.Length -lt 8) { return 'Mật khẩu tối thiểu 8 ký tự.' }
    # Các ký tự này có ý nghĩa riêng trong file .env
    if ($password -match '[\s"''\\$`]') { return 'Không dùng khoảng trắng và các ký tự " '' \ $ ` trong mật khẩu này.' }
    return $null
}

function New-EnvFile($path) {
    Write-Host 'Mở trang dự án trên supabase.com, bấm nút Connect, chọn ORM > Prisma,'
    Write-Host 'rồi sao chép dòng DATABASE_URL (có chữ pooler.supabase.com).'
    while ($true) {
        $connection = "$(Read-Host 'Dán dòng đó vào đây')"
        if (Get-DatabaseUrls $connection 'x') { break }
        Write-Host 'Chuỗi chưa đúng. Cần dạng postgresql://postgres.xxxx:...@....pooler.supabase.com:6543/postgres' -ForegroundColor Yellow
    }
    do { $dbPassword = Read-Secret 'Mật khẩu database Supabase (không hiện khi gõ, không kèm dấu [ ])' } while (-not $dbPassword)
    $urls = Get-DatabaseUrls $connection $dbPassword

    Write-Host ''
    Write-Host 'Tài khoản quản trị của app. Chỉ dùng khi database chưa có tài khoản nào;'
    Write-Host 'nếu database đã có dữ liệu thì vẫn đăng nhập bằng tài khoản cũ.'
    while ($true) {
        $adminUser = "$(Read-Host 'Tên đăng nhập quản trị (Enter = admin)')".Trim().ToLower()
        if (-not $adminUser) { $adminUser = 'admin' }
        if ($adminUser -match '^[a-z0-9._-]{3,}$') { break }
        Write-Host 'Tối thiểu 3 ký tự, không dấu, không khoảng trắng.' -ForegroundColor Yellow
    }
    while ($true) {
        $adminPassword = Read-Secret 'Mật khẩu quản trị (tối thiểu 8 ký tự)'
        $problem = Test-AdminPassword $adminPassword
        if (-not $problem -and $adminPassword -cne (Read-Secret 'Nhập lại mật khẩu quản trị')) { $problem = 'Hai lần nhập không giống nhau.' }
        if (-not $problem) { break }
        Write-Host $problem -ForegroundColor Yellow
    }

    $lines = @(
        '# File này chứa mật khẩu, không gửi cho người khác.'
        "DATABASE_URL=`"$($urls.DATABASE_URL)`""
        "DIRECT_URL=`"$($urls.DIRECT_URL)`""
        "AUTH_SECRET=`"$(New-RandomSecret)`""
        "ADMIN_USERNAME=`"$adminUser`""
        "ADMIN_PASSWORD=`"$adminPassword`""
        '# Đặt "true" khi chạy qua https'
        'COOKIE_SECURE="false"'
    )
    if (Test-Path -LiteralPath $path) {
        $backup = "$path.cu-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Copy-Item -LiteralPath $path -Destination $backup
        Write-Host "Đã giữ lại cấu hình cũ ở $backup"
    }
    [IO.File]::WriteAllLines($path, [string[]]$lines, (New-Object Text.UTF8Encoding $false))
}

Set-Location -LiteralPath $Root
Write-Host 'CÀI ĐẶT SALE TRACKING ULTIMATE' -ForegroundColor Green
Write-Host "Thư mục: $Root"

Step '1/5 Kiểm tra máy'
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    Stop-Setup 'Máy chưa có Node.js. Cài bản LTS ở https://nodejs.org rồi chạy lại file này.'
}
$nodeVersion = "$(node --version)"
if ([int]($nodeVersion.TrimStart('v').Split('.')[0]) -lt 20) { Stop-Setup "Node.js $nodeVersion quá cũ. Cài bản LTS ở https://nodejs.org rồi chạy lại." }
Write-Host "Node.js $nodeVersion"
if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
    Stop-Setup 'Cổng 3000 đang được dùng. Nếu app đang chạy, hãy đóng cửa sổ của app rồi chạy lại file này.'
}

Step '2/5 Cấu hình kết nối (.env)'
$envFile = Join-Path $Root '.env'
if ((Test-Path -LiteralPath $envFile) -and (Read-YesNo 'Đã có file .env. Giữ nguyên cấu hình này?' $true)) {
    Write-Host 'Giữ nguyên .env.'
} else {
    New-EnvFile $envFile
    Write-Host 'Đã tạo .env.'
}

Step '3/5 Cài thư viện (có thể mất vài phút)'
& npm.cmd ci --include=dev --no-audit --no-fund
if ($LASTEXITCODE) { Stop-Setup 'Không cài được thư viện. Kiểm tra mạng Internet rồi chạy lại.' }

Step '4/5 Tạo / cập nhật bảng trong database'
& npx.cmd prisma migrate deploy
if ($LASTEXITCODE) { Stop-Setup 'Không cập nhật được database. Nếu báo P1000 là sai mật khẩu: chạy lại file này và chọn k ở câu hỏi giữ nguyên .env.' }

Step '5/5 Đóng gói app'
& npm.cmd run build
if ($LASTEXITCODE) { Stop-Setup 'Không đóng gói được app. Gửi phần chữ phía trên cho người hỗ trợ.' }

Write-Host ''
$starter = Join-Path $PSScriptRoot 'khoi-dong.ps1'
$existing = (Get-ItemProperty -Path $RunKey -Name $RunName -ErrorAction SilentlyContinue).$RunName
if (Read-YesNo 'Tự chạy app mỗi khi đăng nhập Windows trên máy này?' ([bool]$existing)) {
    $command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File `"$starter`" -TuDong"
    if ($command.Length -gt 260) {
        Write-Host 'Đường dẫn thư mục quá dài nên không bật được tự chạy. Hãy chuyển app sang thư mục ngắn hơn.' -ForegroundColor Yellow
    } else {
        if (-not (Test-Path $RunKey)) { New-Item -Path $RunKey -Force | Out-Null }
        Set-ItemProperty -Path $RunKey -Name $RunName -Value $command
        Write-Host 'Đã bật tự chạy. Muốn tắt: chạy lại cai-dat.bat và chọn k.'
    }
} elseif ($existing) {
    Remove-ItemProperty -Path $RunKey -Name $RunName
    Write-Host 'Đã tắt tự chạy.'
}

Write-Host ''
Write-Host 'CÀI ĐẶT XONG. Bấm đúp khoi-dong.bat để mở app.' -ForegroundColor Green
