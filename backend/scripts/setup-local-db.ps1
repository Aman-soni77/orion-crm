# Starts a portable PostgreSQL 19 instance for local development.
# Binaries are expected under .local/pgsql after the project setup extracts them.

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$bin = Join-Path $root ".local\pgsql\bin"
$data = Join-Path $root ".local\pgdata"
$log = Join-Path $root ".local\postgres.log"
$pwFile = Join-Path $root ".local\pgpass.txt"

if (-not (Test-Path (Join-Path $bin "initdb.exe"))) {
  throw "PostgreSQL 19 binaries were not found at $bin"
}

if (-not (Test-Path $data)) {
  Set-Content -Path $pwFile -Value "orion_dev_password" -NoNewline
  & (Join-Path $bin "initdb.exe") -D $data -U orion --pwfile=$pwFile --auth=scram-sha-256 --encoding=UTF8 --locale=C
  if ($LASTEXITCODE -ne 0) { throw "initdb failed" }
  Add-Content -Path (Join-Path $data "postgresql.conf") -Value "`nport = 5432`nlisten_addresses = '127.0.0.1'`n"
}

& (Join-Path $bin "pg_ctl.exe") -D $data -l $log status
if ($LASTEXITCODE -ne 0) {
  & (Join-Path $bin "pg_ctl.exe") -D $data -l $log start
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL failed to start. See $log" }
}

$env:PGPASSWORD = "orion_dev_password"
$exists = & (Join-Path $bin "psql.exe") -h 127.0.0.1 -U orion -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'orion'"
if ($exists -ne "1") {
  & (Join-Path $bin "createdb.exe") -h 127.0.0.1 -U orion orion
  if ($LASTEXITCODE -ne 0) { throw "createdb failed" }
}

Write-Host "PostgreSQL is ready on 127.0.0.1:5432, database orion."
