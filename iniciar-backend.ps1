$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot/backend"
if (-not $env:DB_PASSWORD) {
    $databaseUser = if ($env:DB_USER) { $env:DB_USER } else { "essalud_app" }
    $env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host "Contraseña PostgreSQL de $databaseUser" -AsSecureString)).Password
}
# Mantiene una clave local estable para JWT y para cifrar las credenciales pendientes de entrega.
# El archivo es local y está excluido de Git.
if (-not $env:JWT_SECRET) {
    $secretFile = Join-Path $PSScriptRoot "backend\.local-jwt-secret"
    if (Test-Path $secretFile) {
        $env:JWT_SECRET = (Get-Content $secretFile -Raw).Trim()
    } else {
        $bytes = New-Object byte[] 48
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $env:JWT_SECRET = [Convert]::ToBase64String($bytes)
        $rng.Dispose()
        Set-Content -Path $secretFile -Value $env:JWT_SECRET -NoNewline
    }
}
if (-not $env:CREDENTIALS_ENCRYPTION_SECRET) { $env:CREDENTIALS_ENCRYPTION_SECRET = $env:JWT_SECRET }
$env:APP_DEMO = 'true'
if (-not $env:DEMO_PASSWORD) { $env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña para cuentas demo (mínimo 8 caracteres; solo primer arranque)' -AsSecureString)).Password }
if (Test-Path 'citas.jar') { java -jar citas.jar } else { mvn spring-boot:run }
