$env:PORT='3100'; $env:WEB_ORIGIN='http://localhost:3001'; Set-Location 'C:\R-MARS'; node dist/main.js *> api.log
