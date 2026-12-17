# D-010 / T-028 / T-029: verify migrations and isolation in disposable PostgreSQL.
# Requires PostgreSQL 17+ CLI tools (initdb, pg_ctl, psql) on PATH.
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
    $migrationFiles = Get-ChildItem -Path (Join-Path $workRoot 'supabase/migrations/*.sql') |
        Sort-Object Name |
        ForEach-Object { $_.FullName }
    $sqlFiles = @((Join-Path $PSScriptRoot 'bootstrap.sql')) + $migrationFiles + @(
        (Join-Path $PSScriptRoot 'rls.sql'),
        (Join-Path $PSScriptRoot 'onboarding.sql'),
        (Join-Path $PSScriptRoot 'team_permissions.sql'),
        (Join-Path $PSScriptRoot 'channel_connections.sql'),
        (Join-Path $PSScriptRoot 'automation_config.sql'),
        (Join-Path $PSScriptRoot 'response_actions.sql'),
        (Join-Path $PSScriptRoot 'retention_expiry.sql'),
        (Join-Path $PSScriptRoot 'automation_queue.sql'),
        (Join-Path $PSScriptRoot 'automation_reconcile.sql')
    )
    foreach ($sqlFile in $sqlFiles) {
        & psql -X -w -v ON_ERROR_STOP=1 -h 127.0.0.1 -p $port -U postgres -d postgres -f $sqlFile
        if ($LASTEXITCODE -ne 0) { throw "SQL verification failed: $sqlFile" }
    }
    Write-Output 'PostgreSQL migrations, RLS, onboarding, team and channel tests passed'
} finally {
    if ($started) { & pg_ctl -D $testDir stop -m immediate | Out-Null }
    if (Test-Path -LiteralPath $testDir) { Remove-Item -LiteralPath $testDir -Recurse -Force }
}
