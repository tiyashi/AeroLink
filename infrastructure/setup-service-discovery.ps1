$AWS      = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"
$REGION   = "us-east-1"
$NS_ID    = "ns-2xafcjet3w2rjbeo"
$CLUSTER  = "aerolink-cluster"
$SG       = "sg-04f22df218bcf4044"
$SUBNETS  = "subnet-0cc730d481862abf9,subnet-0bbe24a02edc349ba"

# Map service name -> port
$services = @(
  @{ name="auth-service";       port=3001 },
  @{ name="booking-service";    port=3002 },
  @{ name="checkin-service";    port=3003 },
  @{ name="baggage-service";    port=3004 },
  @{ name="flight-ops-service"; port=3005 },
  @{ name="payment-service";    port=3006 }
)

$sdArns = @{}

foreach ($svc in $services) {
  Write-Host "Creating SD service for $($svc.name)..."
  $sdArn = & $AWS servicediscovery create-service `
    --name $svc.name `
    --dns-config "NamespaceId=$NS_ID,RoutingPolicy=MULTIVALUE,DnsRecords=[{Type=A,TTL=10}]" `
    --health-check-custom-config FailureThreshold=1 `
    --region $REGION `
    --query "Service.Arn" --output text 2>&1
  $sdArns[$svc.name] = $sdArn
  Write-Host "  SD ARN: $sdArn"
}

# Now update ECS services to use service discovery
foreach ($svc in $services) {
  Write-Host "Updating ECS service aerolink-$($svc.name) with SD..."
  & $AWS ecs update-service `
    --cluster $CLUSTER `
    --service "aerolink-$($svc.name)" `
    --service-registries "registryArn=$($sdArns[$svc.name])" `
    --force-new-deployment `
    --region $REGION `
    --query "service.status" --output text 2>&1 | Write-Host
}

Write-Host ""
Write-Host "Service Discovery DNS names:"
foreach ($svc in $services) {
  Write-Host "  $($svc.name).aerolink.local -> port $($svc.port)"
}
