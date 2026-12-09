param(
  [switch]$ZhCN,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [Console]::OutputEncoding

function Find-NodeExe {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) {
    return $cmd.Source
  }
  $candidates = @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
  )
  foreach ($p in $candidates) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  return $null
}

function Refresh-SessionPath {
  $machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = @($machinePath, $userPath) -join ';'
}

function Install-NodeLts {
  Write-Host '[Setup] 未检测到 Node.js，正在尝试自动安装 Node.js LTS...' -ForegroundColor Yellow
  if ($DryRun) {
    Write-Host '[DryRun] 将执行 winget install OpenJS.NodeJS.LTS 或官方 MSI 安装。'
    return $true
  }

  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host '[Setup] 使用 winget 安装 OpenJS.NodeJS.LTS...'
    & winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements --silent
    if ($LASTEXITCODE -eq 0) {
      Refresh-SessionPath
      return $true
    }
    Write-Warning "[Setup] winget 安装返回退出码 $LASTEXITCODE，尝试官方 MSI 安装包兜底..."
  }

  try {
    $indexUrl = 'https://nodejs.org/dist/index.json'
    $releases = Invoke-RestMethod -Uri $indexUrl -TimeoutSec 20
    $lts = $releases | Where-Object { $_.lts } | Select-Object -First 1
    if (-not $lts -or -not $lts.version) {
      throw '未能解析 Node.js LTS 最新版本号'
    }
    $arch = if ([Environment]::Is64BitOperatingSystem) { 'x64' } else { 'x86' }
    $ver = $lts.version
    $msiName = "node-$ver-$arch.msi"
    $msiUrl = "https://nodejs.org/dist/$ver/$msiName"
    $msiPath = Join-Path $env:TEMP $msiName
    Write-Host "[Setup] 正在下载官方安装包: $msiUrl"
    Invoke-WebRequest -Uri $msiUrl -OutFile $msiPath -UseBasicParsing -TimeoutSec 120
    Write-Host '[Setup] 正在静默安装 Node.js MSI...'
    $proc = Start-Process -FilePath 'msiexec.exe' -ArgumentList @('/i', "`"$msiPath`"", '/qn', '/norestart') -Wait -PassThru
    Remove-Item -LiteralPath $msiPath -Force -ErrorAction SilentlyContinue
    if ($proc.ExitCode -ne 0) {
      throw "msiexec 安装失败，退出码 $($proc.ExitCode)"
    }
    Refresh-SessionPath
    return $true
  } catch {
    Write-Error "[Setup] 自动安装 Node.js 失败：$($_.Exception.Message)。请前往 https://nodejs.org 手动下载安装 LTS 版本后重试。"
    return $false
  }
}

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

$nodeExe = Find-NodeExe
if (-not $nodeExe) {
  $ok = Install-NodeLts
  if (-not $ok) { exit 1 }
  $nodeExe = Find-NodeExe
}

if (-not $nodeExe) {
  Write-Error '[Setup] 已执行安装但仍未找到 node.exe，请重新打开终端后再运行本脚本。'
  exit 1
}

$nodeVer = & $nodeExe -v
Write-Host "[Setup] Node.js 就绪: $nodeVer ($nodeExe)" -ForegroundColor Green

if ($DryRun) {
  Write-Host "[DryRun] 跳过实际安装。正式运行将执行: `"$nodeExe`" cli.js check 与 cli.js install"
  if ($ZhCN) { Write-Host "[DryRun] 以及: `"$nodeExe`" cli.js enhance --lang zh-CN" }
  exit 0
}

Write-Host '[Setup] 正在执行环境检查 (node cli.js check)...'
& $nodeExe cli.js check
if ($LASTEXITCODE -ne 0) {
  Write-Warning "[Setup] cli.js check 返回非零状态 ($LASTEXITCODE)，继续尝试安装..."
}

Write-Host '[Setup] 正在安装 Antigravity Context Viewer (node cli.js install)...'
& $nodeExe cli.js install
if ($LASTEXITCODE -ne 0) {
  Write-Error "[Setup] node cli.js install 失败 (退出码 $LASTEXITCODE)"
  exit $LASTEXITCODE
}

if ($ZhCN) {
  Write-Host '[Setup] 正在开启桌面端界面中文汉化 (不改动提示词档位与上下文上限)...'
  & $nodeExe cli.js enhance --lang zh-CN
}

Write-Host '[Setup] 安装完成！请右键系统托盘中的 Antigravity 图标 -> 退出，然后重新打开客户端即可生效。' -ForegroundColor Cyan
