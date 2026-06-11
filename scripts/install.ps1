# JARVIS AI Windows Assistant — Automated Installer
# Run as Administrator: powershell -ExecutionPolicy Bypass -File install.ps1

param(
    [switch]$NoStartup,
    [switch]$SkipPython,
    [switch]$SkipNode,
    [string]$InstallPath = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$Host.UI.RawUI.WindowTitle = "JARVIS AI Installer"

function Write-Header {
    Clear-Host
    Write-Host ""
    Write-Host "  =================================" -ForegroundColor Cyan
    Write-Host "    J.A.R.V.I.S  AI  INSTALLER    " -ForegroundColor Cyan
    Write-Host "    Stark Industries — v1.0.0      " -ForegroundColor Cyan
    Write-Host "  =================================" -ForegroundColor Cyan
    Write-Host ""
}

function Write-Step {
    param([string]$Message, [string]$Status = "INFO")
    $color = switch ($Status) {
        "OK"    { "Green" }
        "WARN"  { "Yellow" }
        "ERROR" { "Red" }
        default { "Cyan" }
    }
    Write-Host "  [$Status] $Message" -ForegroundColor $color
}

function Test-CommandExists {
    param([string]$Command)
    $null = Get-Command $Command -ErrorAction SilentlyContinue
    return $?
}

function Install-NodeJS {
    Write-Step "Checking Node.js..."
    if (Test-CommandExists "node") {
        $ver = (node --version 2>&1)
        Write-Step "Node.js already installed: $ver" "OK"
        return
    }

    Write-Step "Node.js not found. Installing via winget..."
    try {
        winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements -h
        $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("PATH", "User")
        Write-Step "Node.js installed successfully" "OK"
    }
    catch {
        Write-Step "winget failed. Please install Node.js manually from https://nodejs.org" "ERROR"
        Write-Step "Download LTS version and re-run this script" "WARN"
        Start-Process "https://nodejs.org/en/download/"
        Read-Host "Press Enter after installing Node.js to continue"
    }
}

function Install-Python {
    Write-Step "Checking Python..."
    if (Test-CommandExists "python") {
        $ver = (python --version 2>&1)
        Write-Step "Python already installed: $ver" "OK"
        return
    }

    Write-Step "Python not found. Installing via winget..."
    try {
        winget install Python.Python.3.11 --accept-package-agreements --accept-source-agreements -h
        $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("PATH", "User")
        Write-Step "Python installed successfully" "OK"
    }
    catch {
        Write-Step "winget failed. Please install Python manually from https://python.org" "ERROR"
        Start-Process "https://www.python.org/downloads/"
        Read-Host "Press Enter after installing Python to continue"
    }
}

function Install-PythonDeps {
    Write-Step "Installing Python dependencies..."
    $reqFile = Join-Path $InstallPath "scripts\requirements.txt"

    if (-not (Test-Path $reqFile)) {
        Write-Step "requirements.txt not found at $reqFile" "WARN"
        return
    }

    try {
        # Upgrade pip first
        python -m pip install --upgrade pip --quiet
        # Install requirements
        python -m pip install -r $reqFile --quiet
        Write-Step "Python dependencies installed" "OK"
    }
    catch {
        Write-Step "Some Python dependencies failed: $_" "WARN"
        Write-Step "You can install manually: python -m pip install -r scripts/requirements.txt" "INFO"
    }
}

function Install-NodeDeps {
    Write-Step "Installing Node.js dependencies (this may take a minute)..."
    Set-Location $InstallPath
    try {
        npm install --silent
        Write-Step "Node.js dependencies installed" "OK"
    }
    catch {
        Write-Step "npm install failed: $_" "ERROR"
        throw
    }
}

function Setup-EnvFile {
    $envFile = Join-Path $InstallPath ".env"
    $envExample = Join-Path $InstallPath ".env.example"

    if (Test-Path $envFile) {
        Write-Step ".env file already exists" "OK"
        return
    }

    if (Test-Path $envExample) {
        Copy-Item $envExample $envFile
        Write-Step ".env file created from .env.example" "OK"
        Write-Step "IMPORTANT: Edit .env and add your API keys:" "WARN"
        Write-Step "  - ANTHROPIC_API_KEY (required for AI)" "WARN"
        Write-Step "  - GEMINI_API_KEY (optional)" "WARN"
        Write-Step "  - WEATHER_API_KEY (optional)" "WARN"
        Write-Step "  - NEWS_API_KEY (optional)" "WARN"
        notepad.exe $envFile
    }
    else {
        # Create minimal .env
        @"
ANTHROPIC_API_KEY=your_anthropic_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
WEATHER_API_KEY=your_openweathermap_key_here
WEATHER_CITY=Barcelona
NEWS_API_KEY=your_newsapi_key_here
BACKEND_PORT=3001
"@ | Set-Content $envFile
        Write-Step "Created minimal .env file. Please edit it with your API keys." "WARN"
    }
}

function Register-StartupItem {
    if ($NoStartup) {
        Write-Step "Skipping startup registration (--NoStartup flag)" "INFO"
        return
    }

    Write-Step "Registering JARVIS in Windows startup..."
    $startupFolder = [System.Environment]::GetFolderPath("Startup")
    $shortcutPath = Join-Path $startupFolder "JARVIS AI.lnk"

    # Find electron executable
    $electronExe = Get-ChildItem -Path (Join-Path $InstallPath "node_modules\.bin") -Filter "electron.cmd" -ErrorAction SilentlyContinue | Select-Object -First 1

    if (-not $electronExe) {
        Write-Step "Electron not found in node_modules — skipping startup registration" "WARN"
        return
    }

    try {
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = $electronExe.FullName
        $shortcut.Arguments = "`"$InstallPath`""
        $shortcut.WorkingDirectory = $InstallPath
        $shortcut.WindowStyle = 1
        $shortcut.Description = "JARVIS AI Assistant"
        $shortcut.Save()
        Write-Step "JARVIS added to Windows startup" "OK"
    }
    catch {
        Write-Step "Could not create startup shortcut: $_" "WARN"
    }
}

function Create-DesktopShortcut {
    Write-Step "Creating desktop shortcut..."
    $desktop = [System.Environment]::GetFolderPath("Desktop")
    $shortcutPath = Join-Path $desktop "JARVIS AI.lnk"
    $npmScript = Join-Path $InstallPath "start-jarvis.bat"

    # Create a batch file to launch
    @"
@echo off
cd /d "%~dp0"
npm run dev
"@ | Set-Content $npmScript

    try {
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = $npmScript
        $shortcut.WorkingDirectory = $InstallPath
        $shortcut.WindowStyle = 1
        $shortcut.Description = "JARVIS AI Assistant"
        $shortcut.Save()
        Write-Step "Desktop shortcut created" "OK"
    }
    catch {
        Write-Step "Could not create desktop shortcut: $_" "WARN"
    }
}

function Test-Installation {
    Write-Step "Verifying installation..."
    $checks = @(
        @{ Name = "Node.js"; Test = { Test-CommandExists "node" } },
        @{ Name = "npm"; Test = { Test-CommandExists "npm" } },
        @{ Name = "Python"; Test = { Test-CommandExists "python" } },
        @{ Name = "node_modules"; Test = { Test-Path (Join-Path $InstallPath "node_modules") } },
        @{ Name = ".env file"; Test = { Test-Path (Join-Path $InstallPath ".env") } },
        @{ Name = "Backend"; Test = { Test-Path (Join-Path $InstallPath "backend\server.js") } },
        @{ Name = "Electron main"; Test = { Test-Path (Join-Path $InstallPath "electron\main.js") } }
    )

    $allOk = $true
    foreach ($check in $checks) {
        if (& $check.Test) {
            Write-Step "$($check.Name) ✓" "OK"
        }
        else {
            Write-Step "$($check.Name) ✗" "ERROR"
            $allOk = $false
        }
    }
    return $allOk
}

# ─── Main Installation Flow ────────────────────────────────────────────────────

Write-Header

Write-Step "Installation directory: $InstallPath" "INFO"
Write-Step ""

# Check admin rights
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Step "Warning: Not running as Administrator. Some features may fail." "WARN"
    Write-Step "Recommended: Right-click install.ps1 > 'Run as Administrator'" "WARN"
    Write-Host ""
    $continue = Read-Host "Continue anyway? (y/n)"
    if ($continue -ne "y") { exit 0 }
}

try {
    if (-not $SkipNode) { Install-NodeJS }
    if (-not $SkipPython) { Install-Python }

    Install-NodeDeps
    if (-not $SkipPython) { Install-PythonDeps }

    Setup-EnvFile
    Register-StartupItem
    Create-DesktopShortcut

    Write-Host ""
    Write-Host "  =================================" -ForegroundColor Green
    $ok = Test-Installation
    Write-Host "  =================================" -ForegroundColor Green
    Write-Host ""

    if ($ok) {
        Write-Step "Installation complete!" "OK"
        Write-Step ""
        Write-Step "To start JARVIS:" "INFO"
        Write-Step "  1. Edit .env with your API keys" "INFO"
        Write-Step "  2. Run: npm run dev" "INFO"
        Write-Step "  3. Or double-click the desktop shortcut" "INFO"
        Write-Step ""
        Write-Step "Keyboard shortcut: Alt+J to toggle JARVIS window" "INFO"
        Write-Step ""
    }
    else {
        Write-Step "Installation completed with warnings. Check errors above." "WARN"
    }
}
catch {
    Write-Step "Installation failed: $_" "ERROR"
    Write-Host ""
    Write-Host "Please check the error and try again, or install manually." -ForegroundColor Red
    exit 1
}

Read-Host "Press Enter to exit"
