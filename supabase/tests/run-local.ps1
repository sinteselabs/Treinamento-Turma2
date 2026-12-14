# D-010 / T-028 / T-029: verify migrations and isolation in disposable PostgreSQL.
# Requires PostgreSQL 18 CLI tools (initdb, pg_ctl, psql) on PATH.
$ErrorActionPreference = 'Stop'
$workRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$testDir = Join-Path $workRoot '.pg-test-rls'
$target = [System.IO.Path]::GetFullPath($testDir)
if (-not $target.StartsWith($workRoot + [System.IO.Path]::DirectorySeparatorChar,
    [System.StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe test path' }
if (Test-Path -LiteralPath $testDir) { throw 'Test directory already exists' }
$port = 55437
if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $port is in use"
}
$started = $false
try {
    & initdb -D $testDir -A trust -U postgres --no-instructions | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'initdb failed' }
    & pg_ctl -D $testDir -o "-h 127.0.0.1 -p $port" -l (Join-Path $testDir 'postgres.log') start
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL start failed' }
    $started = $true
    $env:PGCONNECT_TIMEOUT = '5'
    @'
create schema auth;
create table auth.users (id uuid primary key);
create role authenticated;
create role anon;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;
'@ | Set-Content -LiteralPath (Join-Path $testDir 'bootstrap.sql') -Encoding utf8
    $sqlFiles = @(
        (Join-Path $testDir 'bootstrap.sql'),
        (Join-Path $workRoot 'supabase/migrations/20261214183000_initial_schema.sql'),
        (Join-Path $workRoot 'supabase/migrations/20261214183100_read_policies.sql'),
        (Join-Path $PSScriptRoot 'rls.sql')
    )
    foreach ($sqlFile in $sqlFiles) {
        & psql -X -w -v ON_ERROR_STOP=1 -h 127.0.0.1 -p $port -U postgres -d postgres -f $sqlFile
        if ($LASTEXITCODE -ne 0) { throw "SQL verification failed: $sqlFile" }
    }
    Write-Output 'PostgreSQL migrations and RLS tests passed'
} finally {
    if ($started) { & pg_ctl -D $testDir stop -m immediate | Out-Null }
    if (Test-Path -LiteralPath $testDir) { Remove-Item -LiteralPath $testDir -Recurse -Force }
}
