$adminPassword = $env:ADMIN_SEED_PASSWORD
if (-not $adminPassword) {
    Write-Error "ADMIN_SEED_PASSWORD is not set. Configure it in .env (see .env.example) before running this script."
    exit 1
}

$loginBody = @{ username = 'admin'; password = $adminPassword } | ConvertTo-Json -Compress
$loginResp = Invoke-WebRequest -Uri "http://localhost:3100/auth/login" -Method POST -ContentType "application/json" -Body $loginBody -UseBasicParsing
$cookieRaw = $loginResp.Headers['Set-Cookie']
$token = ($cookieRaw -split ';')[0] -replace 'rmars_token=', ''
Write-Output "Token extracted"

$headers = @{ Authorization = "Bearer $token" }
$areasResp = Invoke-WebRequest -Uri "http://localhost:3100/areas" -Headers $headers -UseBasicParsing
Write-Output $areasResp.Content
