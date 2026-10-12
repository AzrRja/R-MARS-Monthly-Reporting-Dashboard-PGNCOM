$env:PORT="3001"
$env:NEXT_PUBLIC_API_URL="http://localhost:3100"
Set-Location 'C:\R-MARS\web'
& .\node_modules\.bin\next.cmd dev --webpack --port 3001 *> C:\R-MARS\web\frontend.log
