$AWS     = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"
$REGION  = "us-east-1"
$ACCOUNT = "209855137271"
$BUS     = "aerolink-events"

# Queue ARNs
$arns = @{
  checkin    = "arn:aws:sqs:us-east-1:${ACCOUNT}:aerolink-checkin-events"
  baggage    = "arn:aws:sqs:us-east-1:${ACCOUNT}:aerolink-baggage-events"
  booking    = "arn:aws:sqs:us-east-1:${ACCOUNT}:aerolink-booking-events"
  payment    = "arn:aws:sqs:us-east-1:${ACCOUNT}:aerolink-payment-events"
  "flight-ops" = "arn:aws:sqs:us-east-1:${ACCOUNT}:aerolink-flight-ops-events"
}

# EventBridge rule definitions: each rule has a pattern and a list of target queues
$rules = @(
  @{
    name    = "booking-created"
    pattern = '{"source":["aerolink.booking-service"],"detail-type":["booking.created"]}'
    targets = @("checkin","payment")
  },
  @{
    name    = "booking-cancelled"
    pattern = '{"source":["aerolink.booking-service"],"detail-type":["booking.cancelled"]}'
    targets = @("checkin","baggage","payment")
  },
  @{
    name    = "payment-succeeded"
    pattern = '{"source":["aerolink.payment-service"],"detail-type":["payment.succeeded"]}'
    targets = @("booking","baggage")
  },
  @{
    name    = "payment-failed"
    pattern = '{"source":["aerolink.payment-service"],"detail-type":["payment.failed"]}'
    targets = @("booking")
  },
  @{
    name    = "flight-delayed"
    pattern = '{"source":["aerolink.flight-ops-service"],"detail-type":["flight.delayed"]}'
    targets = @("checkin","booking")
  },
  @{
    name    = "flight-cancelled"
    pattern = '{"source":["aerolink.flight-ops-service"],"detail-type":["flight.cancelled"]}'
    targets = @("booking","checkin","baggage")
  },
  @{
    name    = "checkin-completed"
    pattern = '{"source":["aerolink.checkin-service"],"detail-type":["checkin.completed"]}'
    targets = @("baggage")
  }
)

foreach ($rule in $rules) {
  Write-Host "Creating rule: $($rule.name)"

  # Write pattern to file
  $rule.pattern | Out-File -FilePath "$env:TEMP\rule-$($rule.name).json" -Encoding ASCII

  & $AWS events put-rule `
    --name "aerolink-$($rule.name)" `
    --event-bus-name $BUS `
    --event-pattern "file://$env:TEMP\rule-$($rule.name).json" `
    --state ENABLED `
    --region $REGION `
    --query "RuleArn" --output text | Out-Null

  $targetId = 0
  foreach ($queue in $rule.targets) {
    $targetId++
    Write-Host "  -> $queue"
    & $AWS events put-targets `
      --rule "aerolink-$($rule.name)" `
      --event-bus-name $BUS `
      --targets "Id=target-$targetId,Arn=$($arns[$queue])" `
      --region $REGION | Out-Null
  }
}

# Grant EventBridge permission to send to each SQS queue
Write-Host ""
Write-Host "Granting EventBridge SQS send permissions..."
foreach ($qName in $arns.Keys) {
  $qUrl  = "https://sqs.$REGION.amazonaws.com/$ACCOUNT/aerolink-$qName-events"
  $qArn  = $arns[$qName]
  $busArn = "arn:aws:events:${REGION}:${ACCOUNT}:event-bus/$BUS"

  $policy = "{`"Version`":`"2012-10-17`",`"Statement`":[{`"Effect`":`"Allow`",`"Principal`":{`"Service`":`"events.amazonaws.com`"},`"Action`":`"sqs:SendMessage`",`"Resource`":`"$qArn`",`"Condition`":{`"ArnEquals`":{`"aws:SourceArn`":`"arn:aws:events:${REGION}:${ACCOUNT}:rule/$BUS/*`"}}}]}"
  $policy | Out-File -FilePath "$env:TEMP\sqs-policy-$qName.json" -Encoding ASCII

  & $AWS sqs set-queue-attributes `
    --queue-url $qUrl `
    --attributes "file://$env:TEMP\sqs-policy-$qName.json" `
    --region $REGION 2>&1 | Out-Null
  Write-Host "  $qName permission set"
}

Write-Host ""
Write-Host "All EventBridge rules and SQS permissions configured!"
