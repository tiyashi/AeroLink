$REGION  = "us-east-1"
$CLUSTER = "aerolink-cluster"
$SG      = "sg-04f22df218bcf4044"
$SUBNETS = "subnet-0cc730d481862abf9,subnet-0bbe24a02edc349ba"
$AWS     = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"

$services = @("auth-service","booking-service","checkin-service","baggage-service","flight-ops-service","payment-service","api-gateway")

foreach ($svc in $services) {
  Write-Host "Deploying aerolink-$svc ..."
  $result = & $AWS ecs create-service `
    --cluster $CLUSTER `
    --service-name "aerolink-$svc" `
    --task-definition "aerolink-$svc`:1" `
    --desired-count 1 `
    --launch-type FARGATE `
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SG],assignPublicIp=ENABLED}" `
    --region $REGION `
    --query "service.serviceArn" `
    --output text 2>&1
  Write-Host "  $result"
}
Write-Host "All services deployed to ECS!"
