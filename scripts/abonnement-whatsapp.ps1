# Relie le compte WhatsApp a l'app Meta "Akked" (sinon Meta ne transmet pas les vrais messages).
# Le jeton est saisi masque, envoye uniquement a graph.facebook.com, et n'est enregistre nulle part.
param(
  [string]$Compte = '4200245046934791',
  [string]$App = '1809770216745251'
)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$url = "https://graph.facebook.com/v23.0/$Compte/subscribed_apps"

$saisie = Read-Host 'Collez le jeton Meta (clic droit), puis Entree' -AsSecureString
$jeton = (New-Object Net.NetworkCredential('', $saisie)).Password.Trim()
if (-not $jeton) { Write-Host 'Aucun jeton saisi.'; exit 1 }
$entetes = @{ Authorization = "Bearer $jeton" }

function Test-Abonnement {
  $apps = @((Invoke-RestMethod -Uri $url -Headers $entetes).data)
  return [bool]($apps | Where-Object { $_.whatsapp_business_api_data.id -eq $App })
}

try {
  if (Test-Abonnement) { Write-Host 'DEJA ABONNE : la cause est ailleurs.'; exit 0 }
  Write-Host 'Akked n''etait pas abonne. Abonnement en cours...'
  Invoke-RestMethod -Method Post -Uri $url -Headers $entetes | Out-Null
  if (Test-Abonnement) { Write-Host 'OK : Akked recoit maintenant les vrais messages WhatsApp.'; exit 0 }
  Write-Host 'ECHEC : Akked n''apparait toujours pas dans la liste.'; exit 1
} catch {
  $detail = $_.ErrorDetails.Message
  try { $detail = ($detail | ConvertFrom-Json).error.message } catch {}
  if (-not $detail) { $detail = $_.Exception.Message }
  Write-Host "ERREUR Meta : $detail"; exit 1
}
