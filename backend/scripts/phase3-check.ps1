$ErrorActionPreference = "Stop"
$base = "http://localhost:4000"

function Login($email) {
  $body = @{ email = $email; password = "Orion@12345" } | ConvertTo-Json
  return Invoke-RestMethod -Method Post -Uri "$base/api/auth/login" -ContentType "application/json" -Body $body
}

function Call($method, $path, $token, $payload) {
  $headers = @{ Authorization = "Bearer $token" }
  try {
    if ($null -eq $payload) {
      $result = Invoke-RestMethod -Method $method -Uri "$base$path" -Headers $headers
    } else {
      $json = $payload | ConvertTo-Json -Depth 8
      $result = Invoke-RestMethod -Method $method -Uri "$base$path" -Headers $headers -ContentType "application/json" -Body $json
    }
    return @{ ok = $true; status = 200; data = $result }
  } catch {
    $status = 0
    $message = $_.Exception.Message
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
      $message = $reader.ReadToEnd()
    }
    return @{ ok = $false; status = $status; data = $message }
  }
}

function Assert($name, $condition, $detail) {
  if ($condition) { Write-Output "PASS $name" }
  else { Write-Output "FAIL $name :: $detail"; $script:failed = $true }
}

$script:failed = $false
$sales = Login "sales.west@orion.local"
$head = Login "saleshead@orion.local"
$director = Login "director@orion.local"
$dealer = Login "dealer@orion.local"
$north = Login "sales.north@orion.local"

$products = Call GET "/api/quotations/price-suggestions" $sales.accessToken $null
Assert "price suggestions" ($products.ok -and $products.data.Count -ge 2) $products.data
$p1 = $products.data[0]
$p2 = $products.data[1]

$validUntil = (Get-Date).AddDays(14).ToString("yyyy-MM-dd")

$draft = Call POST "/api/quotations" $sales.accessToken @{
  customerId = "seed-customer-dealer"
  validUntil = $validUntil
  paymentTerms = "Net 15"
  deliveryTerms = "Ex-works"
  notes = "Phase 3 check"
  discountPercent = 2
  lineItems = @(
    @{ productId = $p1.id; quantity = 100; unitPrice = 120; discountPercent = 5 },
    @{ productId = $p2.id; quantity = 50; unitPrice = 200; discountPercent = 4 }
  )
}
Assert "create draft" ($draft.ok -and $draft.data.status -eq "DRAFT") ($draft.data | ConvertTo-Json -Depth 4)
Assert "initial revisions" ($draft.data.revisions.Count -ge 7) $draft.data.revisions.Count
Assert "no internal price field" (-not (($draft.data | ConvertTo-Json -Depth 8) -match "internalListPrice")) "leaked internalListPrice"

$dealerDraft = Call GET "/api/quotations/$($draft.data.id)" $dealer.accessToken $null
Assert "dealer cannot see draft" (-not $dealerDraft.ok -and $dealerDraft.status -eq 404) $dealerDraft.status

$sent = Call POST "/api/quotations/$($draft.data.id)/send" $sales.accessToken @{}
Assert "send within threshold" ($sent.ok -and $sent.data.status -eq "SENT") ($sent.data | ConvertTo-Json -Depth 3)

$dealerSeen = Call GET "/api/quotations/$($draft.data.id)" $dealer.accessToken $null
Assert "dealer sees sent quotation" ($dealerSeen.ok -and $dealerSeen.data.status -eq "SENT") $dealerSeen.data

$before = $sent.data.revisions.Count
$lineId = $sent.data.lineItems[0].id
$counter = Call POST "/api/quotations/$($draft.data.id)/counter-offers" $dealer.accessToken @{
  note = "Please reduce the first line"
  lines = @(@{ lineItemId = $lineId; proposedUnitPrice = 110 })
}
Assert "dealer counter offer" ($counter.ok -and $counter.data.status -eq "NEGOTIATING") ($counter.data | ConvertTo-Json -Depth 3)
Assert "counter writes revision" ($counter.data.revisions.Count -gt $before) $counter.data.revisions.Count
Assert "old price retained" (@($counter.data.revisions | Where-Object { $_.fieldName -eq "unitPrice" -and [string]$_.oldValue -eq "120" }).Count -ge 1) "missing old unit price"

$marked = Call POST "/api/quotations/$($draft.data.id)/mark-approved" $sales.accessToken @{}
Assert "mark negotiated approved" ($marked.ok -and $marked.data.status -eq "APPROVED") ($marked.data | ConvertTo-Json -Depth 3)

$accepted = Call POST "/api/quotations/$($draft.data.id)/accept" $dealer.accessToken @{}
Assert "dealer accept" ($accepted.ok -and $accepted.data.status -eq "ACCEPTED") ($accepted.data | ConvertTo-Json -Depth 3)

$pdf = Call POST "/api/quotations/$($draft.data.id)/pdf" $sales.accessToken @{}
Assert "pdf generated" ($pdf.ok -and $pdf.data.pdfUrl) ($pdf.data | ConvertTo-Json -Depth 2)
if ($pdf.ok) {
  $pdfPath = Join-Path $env:TEMP "orion-quotation.pdf"
  Invoke-WebRequest -Uri $pdf.data.pdfUrl -OutFile $pdfPath
  $bytes = [System.IO.File]::ReadAllBytes($pdfPath)
  $text = [System.Text.Encoding]::ASCII.GetString($bytes)
  Assert "pdf header" ($text.StartsWith("%PDF")) $text.Substring(0, [Math]::Min(8, $text.Length))
  Assert "pdf omits internal cost" (-not ($text -match "internalListPrice" -or $text -match "cost basis")) "pdf leaked cost"
}

$high = Call POST "/api/quotations" $sales.accessToken @{
  customerId = "seed-customer-oem"
  leadId = $null
  validUntil = $validUntil
  paymentTerms = "Net 30"
  deliveryTerms = "Door delivery"
  discountPercent = 0
  lineItems = @(
    @{ productId = $p1.id; quantity = 80; unitPrice = 120; discountPercent = 15 }
  )
}
Assert "high discount requires approval" ($high.ok -and $high.data.requiresApproval -eq $true) ($high.data | ConvertTo-Json -Depth 2)

$blocked = Call POST "/api/quotations/$($high.data.id)/send" $sales.accessToken @{}
Assert "send blocked until approval" (-not $blocked.ok -and $blocked.status -eq 409) "$($blocked.status) $($blocked.data)"

$submitted = Call POST "/api/quotations/$($high.data.id)/submit-approval" $sales.accessToken @{}
Assert "submit approval" ($submitted.ok -and $submitted.data.status -eq "PENDING_APPROVAL") ($submitted.data | ConvertTo-Json -Depth 2)

$self = Call POST "/api/quotations/$($high.data.id)/approve" $sales.accessToken @{ comment = "self" }
Assert "executive cannot approve" (-not $self.ok -and $self.status -eq 403) "$($self.status) $($self.data)"

$pending = Call GET "/api/quotations/pending-approvals" $head.accessToken $null
Assert "pending list" ($pending.ok -and (@($pending.data) | Where-Object { $_.id -eq $high.data.id })) "not listed"

$approved = Call POST "/api/quotations/$($high.data.id)/approve" $head.accessToken @{ comment = "Approved for the OEM trial" }
Assert "sales head approves" ($approved.ok -and $approved.data.status -eq "DRAFT" -and $approved.data.approvedAt) ($approved.data | ConvertTo-Json -Depth 3)
Assert "approval log" ($approved.data.approvals.Count -ge 1 -and $approved.data.approvals[0].decision -eq "APPROVED") ($approved.data.approvals | ConvertTo-Json -Depth 3)

$sentHigh = Call POST "/api/quotations/$($high.data.id)/send" $sales.accessToken @{}
Assert "send after approval" ($sentHigh.ok -and $sentHigh.data.status -eq "SENT") ($sentHigh.data | ConvertTo-Json -Depth 2)

$northRead = Call GET "/api/quotations/$($high.data.id)" $north.accessToken $null
Assert "north salesperson cannot read west quotation" (-not $northRead.ok -and $northRead.status -eq 404) "$($northRead.status) $($northRead.data)"

$revised = Call POST "/api/quotations" $sales.accessToken @{
  customerId = "seed-customer-oem"
  validUntil = $validUntil
  discountPercent = 0
  lineItems = @(@{ productId = $p1.id; quantity = 10; unitPrice = 100; discountPercent = 0 })
}
$updated = Call PATCH "/api/quotations/$($revised.data.id)" $sales.accessToken @{
  lineItems = @(@{ productId = $p1.id; quantity = 10; unitPrice = 95; discountPercent = 0 })
}
Assert "draft price revision" ($updated.ok -and $updated.data.lineItems[0].unitPrice -eq 95) ("$($updated.status) $($updated.data | ConvertTo-Json -Depth 3)")
Assert "revision keeps previous price" (@($updated.data.revisions | Where-Object { $_.fieldName -eq "unitPrice" -and [string]$_.oldValue -eq "100" -and [string]$_.newValue -eq "95" }).Count -ge 1) "missing revision"

$rejectHigh = Call POST "/api/quotations" $sales.accessToken @{
  customerId = "seed-customer-oem"
  validUntil = $validUntil
  lineItems = @(@{ productId = $p2.id; quantity = 20; unitPrice = 200; discountPercent = 18 })
}
Call POST "/api/quotations/$($rejectHigh.data.id)/submit-approval" $sales.accessToken @{} | Out-Null
$rejected = Call POST "/api/quotations/$($rejectHigh.data.id)/reject-approval" $director.accessToken @{ comment = "Discount is too deep" }
Assert "director rejects discount" ($rejected.ok -and $rejected.data.status -eq "DRAFT" -and -not $rejected.data.approvedAt) ($rejected.data | ConvertTo-Json -Depth 2)

if ($script:failed) { exit 1 } else { Write-Output "ALL PASSED" }
