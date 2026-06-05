$AWS    = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"
$REGION = "us-east-1"
$ACCOUNT = "209855137271"

$queues = @("checkin","baggage","booking","payment","flight-ops")
$queueUrls = @{}
$queueArns = @{}

foreach ($q in $queues) {
  Write-Host "Creating queues for: $q"

  # DLQ
  $dlqUrl = & $AWS sqs create-queue --queue-name "aerolink-$q-dlq" --region $REGION --query "QueueUrl" --output text
  $dlqArn = & $AWS sqs get-queue-attributes --queue-url $dlqUrl --attribute-names QueueArn --region $REGION --query "Attributes.QueueArn" --output text

  # Write redrive policy to temp file
  $redriveJson = "{`"deadLetterTargetArn`":`"$dlqArn`",`"maxReceiveCount`":`"4`"}"
  $attrJson = "{`"VisibilityTimeout`":`"60`",`"RedrivePolicy`":$([System.Web.HttpUtility]::JavaScriptStringEncode($redriveJson))}"

  # Simpler: just write attributes JSON directly to file
  $attrObj = @{
    VisibilityTimeout = "60"
    RedrivePolicy = $redriveJson
  }
  $attrObj | ConvertTo-Json | Out-File -FilePath "$env:TEMP\sqs-attr-$q.json" -Encoding ASCII

  $qUrl = & $AWS sqs create-queue --queue-name "aerolink-$q-events" --attributes "file://$env:TEMP\sqs-attr-$q.json" --region $REGION --query "QueueUrl" --output text
  $qArn = & $AWS sqs get-queue-attributes --queue-url $qUrl --attribute-names QueueArn --region $REGION --query "Attributes.QueueArn" --output text

  $queueUrls[$q] = $qUrl
  $queueArns[$q] = $qArn
  Write-Host "  URL: $qUrl"
  Write-Host "  ARN: $qArn"
}

# Save results
$result = @{ urls = $queueUrls; arns = $queueArns }
$result | ConvertTo-Json -Depth 5 | Out-File "$env:TEMP\queue-info.json" -Encoding ASCII
Write-Host "Saved queue info to $env:TEMP\queue-info.json"
$result | ConvertTo-Json -Depth 5
