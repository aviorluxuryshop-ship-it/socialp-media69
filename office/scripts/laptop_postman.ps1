# Laptop postman: takes jobs the cloud postman marked "BILGISAYAR" and runs them here.
# Run in PowerShell inside the project folder (Claude Code must be installed):
#   powershell -ExecutionPolicy Bypass -File office/scripts/laptop_postman.ps1
# Stop with Ctrl+C. Keep the laptop plugged in; use keep_awake.ps1 so it does not sleep.
$site = 'https://socialp-office.vercel.app'
$every = 120
Write-Host "Laptop postacisi acik. Her $every sn'de ofise bakar. Durdurmak icin Ctrl+C."
while ($true) {
  try {
    $r = Invoke-RestMethod "$site/api/inbox?pc=1" -TimeoutSec 20
    foreach ($t in $r.tasks) {
      Write-Host "Is: $($t.id) ($($t.agent))"
      $body = @{ op = 'inbox.update'; data = @{ id = $t.id; status = 'yapiliyor' } } | ConvertTo-Json -Depth 5
      Invoke-RestMethod "$site/api/write" -Method Post -ContentType 'application/json' -Body $body | Out-Null
      $prompt = "Ofis isi (bilgisayarda yapilacak). Su isi yap: id=$($t.id), ajan=$($t.agent), metin: $($t.text). Neden bilgisayar gerekli: $($t.blocked). Ekler ve duzenlemeler: $($t.attachments | ConvertTo-Json -Compress) $($t.revisions | ConvertTo-Json -Compress). CLAUDE.md kurallarina uy: bitince POST $site/api/write inbox.update {id,status:'tamam',result:<en cok 400 karakter>,reply}; dosya varsa office_upload.py ile yukle; yapamazsan blocked yaz ('BILGISAYAR' ile baslamayan bir sebep). Model: $($t.run.model), efor: $($t.run.effort)."
      & claude -p $prompt --model $t.run.model --permission-mode acceptEdits
    }
  } catch { Write-Host "Hata: $($_.Exception.Message)" }
  Start-Sleep -Seconds $every
}
