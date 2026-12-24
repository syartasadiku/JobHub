
param(
    [string]$Source = $PSScriptRoot,
    [string]$ZipPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "JobHub-SHARE.zip")
)

$ErrorActionPreference = "Stop"

$ExcludedDirectoryNames = @(
    "node_modules",
    ".git",
    ".cache",
    "coverage",
    ".next",
    ".turbo",
    ".vite",
    "__pycache__",
    ".pytest_cache"
)

$ExcludedFiles = @(
    ".env",
    ".env.local",
    ".env.development",
    ".env.production",
    "*.log",
    "npm-debug.log*",
    "yarn-debug.log*",
    "pnpm-debug.log*",
    ".DS_Store",
    "Thumbs.db"
)

$Source = (Resolve-Path -LiteralPath $Source).Path
$ZipPath = [System.IO.Path]::GetFullPath($ZipPath)

if (-not (Test-Path -LiteralPath $Source -PathType Container)) {
    throw "Source directory does not exist."
}

if ($ZipPath.StartsWith(
    $Source.TrimEnd('\') + '\',
    [System.StringComparison]::OrdinalIgnoreCase
)) {
    throw "The ZIP must be outside the source project."
}

if (Test-Path -LiteralPath $ZipPath) {
    throw "ZIP already exists: $ZipPath`nRename or delete it before running again."
}

$ExcludedDirectories = [System.Collections.Generic.List[string]]::new()
$Pending = [System.Collections.Generic.Stack[string]]::new()
$Pending.Push($Source)

Write-Host "Scanning project directories..." -ForegroundColor Cyan

while ($Pending.Count -gt 0) {
    $Current = $Pending.Pop()

    foreach ($Directory in Get-ChildItem -LiteralPath $Current -Directory -Force) {
        if ($Directory.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            continue
        }

        if ($ExcludedDirectoryNames -contains $Directory.Name) {
            $ExcludedDirectories.Add($Directory.FullName)
            continue
        }

        $Pending.Push($Directory.FullName)
    }
}

$TempDirectory = Join-Path $env:TEMP ("JobHub-Share-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $TempDirectory | Out-Null

try {
    Write-Host "Copying project files..." -ForegroundColor Cyan

    $RoboArgs = @(
        $Source,
        $TempDirectory,
        "/E",
        "/R:2",
        "/W:2",
        "/COPY:DAT",
        "/DCOPY:DAT",
        "/XJ"
    )

    if ($ExcludedDirectories.Count -gt 0) {
        $RoboArgs += "/XD"
        $RoboArgs += $ExcludedDirectories.ToArray()
    }

    $RoboArgs += "/XF"
    $RoboArgs += $ExcludedFiles
    $RoboArgs += @("/NP", "/NFL", "/NDL")

    & robocopy @RoboArgs

    if ($LASTEXITCODE -ge 8) {
        throw "Robocopy failed with exit code $LASTEXITCODE."
    }

    Write-Host "Creating ZIP archive..." -ForegroundColor Cyan

    Compress-Archive `
        -Path (Join-Path $TempDirectory "*") `
        -DestinationPath $ZipPath `
        -CompressionLevel Optimal

    $ZipSize = [math]::Round(
        (Get-Item -LiteralPath $ZipPath).Length / 1MB,
        2
    )

    Write-Host ""
    Write-Host "ZIP created successfully!" -ForegroundColor Green
    Write-Host "Location: $ZipPath"
    Write-Host "Size: $ZipSize MB"
}
finally {
    Remove-Item -LiteralPath $TempDirectory -Recurse -Force
}
