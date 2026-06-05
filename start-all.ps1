Write-Host 'Starting AeroLink services...'

$services = @(
    @{ name = 'Auth Service';       path = 'services\auth-service';       port = 3001 },
    @{ name = 'Booking Service';    path = 'services\booking-service';    port = 3002 },
    @{ name = 'Check-in Service';   path = 'services\checkin-service';    port = 3003 },
    @{ name = 'Baggage Service';    path = 'services\baggage-service';    port = 3004 },
    @{ name = 'Flight Ops Service'; path = 'services\flight-ops-service'; port = 3005 },
    @{ name = 'Payment Service';    path = 'services\payment-service';    port = 3006 },
    @{ name = 'API Gateway';        path = 'api-gateway';                 port = 3000 }
)

$root = $PSScriptRoot

foreach ($svc in $services) {
    $fullPath = Join-Path $root $svc.path
    Start-Process powershell -ArgumentList '-NoExit', '-Command', "cd '$fullPath'; node src/index.js" -WindowStyle Minimized
    Write-Host "  Started $($svc.name) on port $($svc.port)"
    Start-Sleep 1
}

Write-Host ''
Write-Host 'All services started. Waiting 6 seconds...'
Start-Sleep 6

Write-Host ''
Write-Host 'Running health check...'
try {
    $health = Invoke-RestMethod http://localhost:3000/health -TimeoutSec 5
    foreach ($svc in $health.services) {
        Write-Host "  $($svc.service): $($svc.status)"
    }
} catch {
    Write-Host '  Gateway not responding yet. Try http://localhost:3000/health in your browser'
}

Write-Host ''
Write-Host 'Gateway:  http://localhost:3000'
Write-Host 'API Docs: http://localhost:3000/api-docs'
Write-Host 'Health:   http://localhost:3000/health'
