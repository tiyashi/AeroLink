$ACCOUNT   = "209855137271"
$REGION    = "us-east-1"
$ECR       = "$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"
$EXEC_ROLE = "arn:aws:iam::${ACCOUNT}:role/aerolink-ecs-execution-role"
$JWT_SECRET = $env:JWT_SECRET
if (-not $JWT_SECRET) {
  throw "JWT_SECRET environment variable is required before updating ECS task definitions."
}
$EVENT_BUS = "aerolink-events"
$AWS       = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"

# Queue URLs
$SQS_BASE = "https://sqs.$REGION.amazonaws.com/$ACCOUNT"

$services = @(
  @{
    name  = "booking-service"; image = "aerolink-booking-service"; port = 3002
    env   = @(
      "PORT=3002", "JWT_SECRET=$JWT_SECRET", "NODE_ENV=production",
      "AWS_REGION=$REGION", "EVENT_BUS_NAME=$EVENT_BUS",
      "BOOKING_QUEUE_URL=$SQS_BASE/aerolink-booking-events"
    )
  },
  @{
    name  = "payment-service"; image = "aerolink-payment-service"; port = 3006
    env   = @(
      "PORT=3006", "JWT_SECRET=$JWT_SECRET", "NODE_ENV=production",
      "AWS_REGION=$REGION", "EVENT_BUS_NAME=$EVENT_BUS",
      "PAYMENT_QUEUE_URL=$SQS_BASE/aerolink-payment-events"
    )
  },
  @{
    name  = "flight-ops-service"; image = "aerolink-flight-ops-service"; port = 3005
    env   = @(
      "PORT=3005", "JWT_SECRET=$JWT_SECRET", "NODE_ENV=production",
      "AWS_REGION=$REGION", "EVENT_BUS_NAME=$EVENT_BUS",
      "FLIGHT_OPS_QUEUE_URL=$SQS_BASE/aerolink-flight-ops-events"
    )
  },
  @{
    name  = "checkin-service"; image = "aerolink-checkin-service"; port = 3003
    env   = @(
      "PORT=3003", "JWT_SECRET=$JWT_SECRET", "NODE_ENV=production",
      "AWS_REGION=$REGION", "EVENT_BUS_NAME=$EVENT_BUS",
      "CHECKIN_QUEUE_URL=$SQS_BASE/aerolink-checkin-events"
    )
  },
  @{
    name  = "baggage-service"; image = "aerolink-baggage-service"; port = 3004
    env   = @(
      "PORT=3004", "JWT_SECRET=$JWT_SECRET", "NODE_ENV=production",
      "AWS_REGION=$REGION", "EVENT_BUS_NAME=$EVENT_BUS",
      "BAGGAGE_QUEUE_URL=$SQS_BASE/aerolink-baggage-events"
    )
  }
)

foreach ($svc in $services) {
  $envVars = ($svc.env | ForEach-Object {
    $parts = $_ -split "=", 2
    "{`"name`":`"$($parts[0])`",`"value`":`"$($parts[1])`"}"
  }) -join ","

  # Get current revision to increment
  $currentRev = (& $AWS ecs describe-task-definition --task-definition "aerolink-$($svc.name)" --region $REGION --query "taskDefinition.revision" --output text 2>&1)
  $newRev = [int]$currentRev + 1

  $taskDef = @"
{
  "family": "aerolink-$($svc.name)",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "$EXEC_ROLE",
  "taskRoleArn": "arn:aws:iam::${ACCOUNT}:role/aerolink-ecs-task-role",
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

  $taskDef | Out-File -FilePath "$env:TEMP\task-ev-$($svc.name).json" -Encoding ASCII
  $arn = & $AWS ecs register-task-definition --cli-input-json "file://$env:TEMP\task-ev-$($svc.name).json" --region $REGION --query "taskDefinition.taskDefinitionArn" --output text 2>&1
  Write-Host "Registered: $arn"

  # Force new deployment
  & $AWS ecs update-service --cluster aerolink-cluster --service "aerolink-$($svc.name)" --task-definition "aerolink-$($svc.name):$newRev" --force-new-deployment --region $REGION --query "service.status" --output text 2>&1 | Write-Host
}

Write-Host "All services updated with event-driven configuration!"
