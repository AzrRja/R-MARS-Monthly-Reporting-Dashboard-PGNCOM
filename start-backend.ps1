$env:PORT="3100"
$env:WEB_ORIGIN="http://localhost:3001"
$env:DATABASE_URL="postgresql://postgres:postgrespassword@localhost:5432/rmars_dev?schema=public&connection_limit=1"
$env:NODE_ENV="development"
cd C:\R-MARS
node dist/main.js
