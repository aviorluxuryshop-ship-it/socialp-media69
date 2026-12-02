# Keeps Windows awake while Claude Code (or the Claude desktop app) is running.
# Run once in PowerShell:  powershell -ExecutionPolicy Bypass -File keep_awake.ps1
# Stop with Ctrl+C or by closing the window. The screen may still turn off; the PC will not sleep.
# Names to watch can be changed below.
$names = @('claude', 'Claude')
Add-Type -Namespace Win -Name Power -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("kernel32.dll")]
public static extern uint SetThreadExecutionState(uint esFlags);
'@
$ES_CONTINUOUS = [uint32]2147483648
$ES_SYSTEM_REQUIRED = [uint32]1
Write-Host 'Uyanik tutma acik. Claude calisirken bilgisayar uyumaz. Durdurmak icin Ctrl+C.'
try {
  while ($true) {
    $running = Get-Process -ErrorAction SilentlyContinue | Where-Object { $names -contains $_.ProcessName }
    if ($running) { [void][Win.Power]::SetThreadExecutionState($ES_CONTINUOUS -bor $ES_SYSTEM_REQUIRED) }
    else { [void][Win.Power]::SetThreadExecutionState($ES_CONTINUOUS) }
    Start-Sleep -Seconds 30
  }
} finally {
  [void][Win.Power]::SetThreadExecutionState($ES_CONTINUOUS)
}
