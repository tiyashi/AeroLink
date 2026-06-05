$ACCOUNT = "209855137271"
$REGION  = "us-east-1"
$ECR     = "$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"
$EXEC_ROLE = "arn:aws:iam::${ACCOUNT}:role/aerolink-ecs-execution-role"
$JWT_SECRET = $env:JWT_SECRET
if (-not $JWT_SECRET) {
  throw "JWT_SECRET environment variable is required before registering ECS tasks."
}
$AWS = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"

$services = @(
  @{ name="auth-service";       image="aerolink-auth-service";       port=3001; env=@("PORT=3001","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="booking-service";    image="aerolink-booking-service";    port=3002; env=@("PORT=3002","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="checkin-service";    image="aerolink-checkin-service";    port=3003; env=@("PORT=3003","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="baggage-service";    image="aerolink-baggage-service";    port=3004; env=@("PORT=3004","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="flight-ops-service"; image="aerolink-flight-ops-service"; port=3005; env=@("PORT=3005","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="payment-service";    image="aerolink-payment-service";    port=3006; env=@("PORT=3006","JWT_SECRET=$JWT_SECRET","NODE_ENV=production") },
  @{ name="api-gateway";        image="aerolink-api-gateway";        port=3000; env=@("PORT=3000","JWT_SECRET=$JWT_SECRET","NODE_ENV=production","AUTH_SERVICE_URL=http://localhost:3001","BOOKING_SERVICE_URL=http://localhost:3002","CHECKIN_SERVICE_URL=http://localhost:3003","BAGGAGE_SERVICE_URL=http://localhost:3004","FLIGHT_OPS_SERVICE_URL=http://localhost:3005","PAYMENT_SERVICE_URL=http://localhost:3006") }
)

foreach ($svc in $services) {
  $envVars = ($svc.env | ForEach-Object {
    $parts = $_ -split "=", 2
    "{`"name`":`"$($parts[0])`",`"value`":`"$($parts[1])`"}"
  }) -join ","

  $taskDef = @"
{
  "family": "aerolink-$($svc.name)",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "$EXEC_ROLE",
  "containerDefinitions": [{
    "name": "$($svc.name)",
    "image": "$ECR/$($svc.image):latest",
    "portMappings": [{"containerPort": $($svc.port), "protocol": "tcp"}],
    "environment": [$envVars],
    "logConfiguration": {
      "logDriver": "awslogs",
      "options": {
        "awslogs-group": "/ecs/aerolink",
        "awslogs-region": "$REGION",
        "awslogs-stream-prefix": "$($svc.name)"
      }
    },
    "essential": true
  }]
}
"@

  $taskDef | Out-File -FilePath "$env:TEMP\task-$($svc.name).json" -Encoding ASCII
  $result = & $AWS ecs register-task-definition --cli-input-json "file://$env:TEMP\task-$($svc.name).json" --region $REGION --query "taskDefinition.taskDefinitionArn" --output text 2>&1
  Write-Host "Registered: $result"
}
