# Copies one operation (-Operation) or one variables file (-Variables) to the clipboard, ready for GraphiQL.
param([string]$Operation, [string]$Variables)
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
if ($Operation) {
  $text = Get-Content (Join-Path $root 'graphql\kit-deal.graphql') -Raw
  $m = [regex]::Match($text, "(?s)# ==== $Operation ====(.*?)(?=# ==== |\z)")
  if (-not $m.Success) { throw "No operation named $Operation" }
  $m.Groups[1].Value.Trim() | Set-Clipboard
  Write-Host "Copied operation $Operation."
}
if ($Variables) {
  $name = if ($Variables.EndsWith('.json')) { $Variables } else { "$Variables.json" }
  Get-Content (Join-Path $root "graphql\$name") -Raw | Set-Clipboard
  Write-Host "Copied variables from graphql\$name."
}