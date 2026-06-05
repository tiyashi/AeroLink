$AWS     = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"
$REGION  = "us-east-1"
$ACCOUNT = "209855137271"
$BUS_ARN = "arn:aws:events:${REGION}:${ACCOUNT}:event-bus/aerolink-events"

$queues = @("checkin","baggage","booking","payment","flight-ops")

foreach ($q in $queues) {
  $qUrl = "https://sqs.$REGION.amazonaws.com/$ACCOUNT/aerolink-$q-events"
  $qArn = "arn:aws:sqs:${REGION}:${ACCOUNT}:aerolink-$q-events"

  # Build the policy JSON
  $policyObj = @{
    Version = "2012-10-17"
    Statement = @(
      @{
        Sid       = "AllowEventBridgeToSendMessage"
        Effect    = "Allow"
        Principal = @{ Service = "events.amazonaws.com" }
        Action    = "sqs:SendMessage"
        Resource  = $qArn
        Condition = @{
          ArnEquals = @{
            "aws:SourceArn" = "arn:aws:events:${REGION}:${ACCOUNT}:rule/aerolink-events/*"
          }
        }
      }
    )
  }

  # Serialize to JSON string (single-line, no extra spaces)
  $policyJson = $policyObj | ConvertTo-Json -Depth 10 -Compress

  # SQS attributes take Policy as a key-value pair where value is the JSON string
  $attrsFile = "$env:TEMP\sqs-policy-fix-$q.json"
  @{ Policy = $policyJson } | ConvertTo-Json -Compress | Out-File $attrsFile -Encoding ASCII

  Write-Host "Setting policy on aerolink-$q-events..."
  & $AWS sqs set-queue-attributes --queue-url $qUrl --attributes "file://$attrsFile" --region $REGION 2>&1 | Write-Host
  Write-Host "  done"
}

Write-Host ""
Write-Host "All SQS queue policies updated!"
