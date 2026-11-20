$env:PORT="3100"
$env:WEB_ORIGIN="http://localhost:3001"
$env:NODE_ENV="development"

# DATABASE_URL must come from the local environment or the gitignored .env file.
# Never hardcode credentials in this tracked script. See .env.example.
if (-not $env:DATABASE_URL) {
    $envFile = Join-Path $PSScriptRoot '.env'
    if (-not (Test-Path -LiteralPath $envFile)) {
        Write-Error "DATABASE_URL is not set and no .env file was found at $envFile. Copy .env.example to .env and configure DATABASE_URL."
        exit 1
    }
    $dbLine = Get-Content -LiteralPath $envFile |
        Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
        Select-Object -First 1
    if (-not $dbLine) {
        Write-Error "DATABASE_URL was not found in $envFile. Configure it before starting the backend."
        exit 1
    }
    $env:DATABASE_URL = ($dbLine -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
}

Set-Location -LiteralPath $PSScriptRoot
node dist/main.js
