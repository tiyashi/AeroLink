$region = "us-east-1"
Write-Host "Creating DynamoDB tables for AeroLink..." -ForegroundColor Cyan

# ── aerolink-users ──────────────────────────────────────────────────────────
Write-Host "`n[1/7] aerolink-users..."
$usersGsi = '[{"IndexName":"email-index","KeySchema":[{"AttributeName":"email","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}]'
$usersGsi | Out-File "$env:TEMP\users-gsi.json" -Encoding ASCII
aws dynamodb create-table `
  --table-name aerolink-users `
  --attribute-definitions AttributeName=id,AttributeType=S AttributeName=email,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --global-secondary-indexes file://$env:TEMP/users-gsi.json `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-flights ─────────────────────────────────────────────────────────
Write-Host "`n[2/7] aerolink-flights..."
aws dynamodb create-table `
  --table-name aerolink-flights `
  --attribute-definitions AttributeName=id,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-bookings ────────────────────────────────────────────────────────
Write-Host "`n[3/7] aerolink-bookings..."
$bookingsGsi = '[{"IndexName":"userId-index","KeySchema":[{"AttributeName":"userId","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}]'
$bookingsGsi | Out-File "$env:TEMP\bookings-gsi.json" -Encoding ASCII
aws dynamodb create-table `
  --table-name aerolink-bookings `
  --attribute-definitions AttributeName=id,AttributeType=S AttributeName=userId,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --global-secondary-indexes file://$env:TEMP/bookings-gsi.json `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-checkins ────────────────────────────────────────────────────────
Write-Host "`n[4/7] aerolink-checkins..."
$checkinsGsi = '[{"IndexName":"bookingId-index","KeySchema":[{"AttributeName":"bookingId","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}]'
$checkinsGsi | Out-File "$env:TEMP\checkins-gsi.json" -Encoding ASCII
aws dynamodb create-table `
  --table-name aerolink-checkins `
  --attribute-definitions AttributeName=id,AttributeType=S AttributeName=bookingId,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --global-secondary-indexes file://$env:TEMP/checkins-gsi.json `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-baggage ─────────────────────────────────────────────────────────
Write-Host "`n[5/7] aerolink-baggage..."
$baggageGsi = '[{"IndexName":"bookingId-index","KeySchema":[{"AttributeName":"bookingId","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}},{"IndexName":"tagNumber-index","KeySchema":[{"AttributeName":"tagNumber","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}]'
$baggageGsi | Out-File "$env:TEMP\baggage-gsi.json" -Encoding ASCII
aws dynamodb create-table `
  --table-name aerolink-baggage `
  --attribute-definitions AttributeName=id,AttributeType=S AttributeName=bookingId,AttributeType=S AttributeName=tagNumber,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --global-secondary-indexes file://$env:TEMP/baggage-gsi.json `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-payments ────────────────────────────────────────────────────────
Write-Host "`n[6/7] aerolink-payments..."
$paymentsGsi = '[{"IndexName":"bookingId-index","KeySchema":[{"AttributeName":"bookingId","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}]'
$paymentsGsi | Out-File "$env:TEMP\payments-gsi.json" -Encoding ASCII
aws dynamodb create-table `
  --table-name aerolink-payments `
  --attribute-definitions AttributeName=transactionId,AttributeType=S AttributeName=bookingId,AttributeType=S `
  --key-schema AttributeName=transactionId,KeyType=HASH `
  --global-secondary-indexes file://$env:TEMP/payments-gsi.json `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

# ── aerolink-flight-ops ──────────────────────────────────────────────────────
Write-Host "`n[7/7] aerolink-flight-ops..."
aws dynamodb create-table `
  --table-name aerolink-flight-ops `
  --attribute-definitions AttributeName=id,AttributeType=S `
  --key-schema AttributeName=id,KeyType=HASH `
  --billing-mode PAY_PER_REQUEST `
  --region $region 2>&1 | Select-String "TableName|already exists|error" -i

Write-Host "`nAll tables created! Waiting for them to become ACTIVE..." -ForegroundColor Green
Start-Sleep -Seconds 5

# Verify
$tables = @("aerolink-users","aerolink-flights","aerolink-bookings","aerolink-checkins","aerolink-baggage","aerolink-payments","aerolink-flight-ops")
foreach ($t in $tables) {
  $status = aws dynamodb describe-table --table-name $t --region $region --query "Table.TableStatus" --output text 2>&1
  Write-Host "  $t : $status"
}
