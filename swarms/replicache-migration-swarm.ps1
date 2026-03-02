# 1. Configuration
$FindingsDir = "findings"
$MasterPlan = "replicache_migration_plan.md"
$ExecuteYolo = $false # Set to $true to skip the pause and go straight to refactor

# 2. Setup Environment
if (!(Test-Path $FindingsDir)) { New-Item -ItemType Directory -Path $FindingsDir | Out-Null }
Write-Host "📂 Prepared $FindingsDir/ for Replicache scouting..." -ForegroundColor Cyan

# 3. Targeted Collection
$Targets = @()
if (Test-Path "src/lib/features") { $Targets += Get-ChildItem "src/lib/features" -Directory }
$SpecificPaths = @("src/lib/server", "src/lib/utils", "src/lib/domain.ts", "src/routes")
foreach ($P in $SpecificPaths) { if (Test-Path $P) { $Targets += Get-Item $P } }

Write-Host "🚀 Scouting $($Targets.Count) units for Sync Engine patterns..." -ForegroundColor Cyan

# 4. Map Phase: The "Scout" Agents
$Targets | ForEach-Object -Parallel {
    $Path = $_.FullName
    $RelativePath = Resolve-Path $Path -Relative
    $SafeName = ($RelativePath -replace '[\\/.]', '-').Trim('-') + ".md"
    $OutputFile = Join-Path $using:FindingsDir $SafeName

    # Skip if already analyzed
    if ((Test-Path $OutputFile) -and (Get-Item $OutputFile).Length -gt 0) {
        Write-Host "  ⏭️ Already scouted: $RelativePath" -ForegroundColor DarkGray
        return 
    }

    Write-Host "  🔍 Mapping Sync Logic: $RelativePath" -ForegroundColor Yellow

    $Prompt = @"
Scan '$RelativePath' for custom sync engine patterns (hooks, api.post, db.update, manual versioning).
1. List all data models currently being synced.
2. Identify every 'Mutation' or 'Action' (e.g., createTask, updateProfile).
3. Note how the UI subscribes to these changes.
4. Provide a concise 'Replicache Migration Target' list for this specific folder.
"@
    
    codex exec --full-auto $Prompt | Out-File -FilePath $OutputFile -Encoding utf8
} -ThrottleLimit 6

# 5. Reduce Phase: Consolidation
Write-Host "📝 Synthesizing scout reports into $MasterPlan..." -ForegroundColor Yellow
$AllFiles = Get-ChildItem $FindingsDir -Filter "*.md" | Where-Object { $_.Length -gt 0 }
$ConsolidatedContent = "# Replicache Migration Strategy - $(Get-Date)`n`n"
foreach ($File in $AllFiles) {
    $ConsolidatedContent += "## Scouting Report: $($File.Name)`n$(Get-Content $File.FullName -Raw)`n`n---`n`n"
}
$ConsolidatedContent | Out-File -FilePath $MasterPlan -Encoding utf8

# 6. Execute Phase: The "Architect" Agent
Write-Host "🤖 Master Agent is designing the Replicache implementation..." -ForegroundColor Magenta

$FinalPrompt = @"
Read the scout reports in '$MasterPlan'. I am migrating to Replicache.
1. Create a centralized 'mutators.ts' in 'src/lib/' containing deterministic WriteTransactions for all actions found.
2. Replace old sync hooks/API calls with 'replicache.mutate.actionName()'.
3. Implement Replicache 'push' and 'pull' handlers in 'src/routes/'.
4. Ensure 'src/lib/domain.ts' types are used for Replicache KV validation.
Execute the migration now, ensuring optimistic UI updates are handled via Replicache mutators.
"@

if ($ExecuteYolo) {
    codex exec --dangerously-bypass-approvals-and-sandbox $FinalPrompt
    Write-Host "✅ Migration executed. Check git diff." -ForegroundColor Green
} else {
    Write-Host "⚠️ Plan generated in $MasterPlan." -ForegroundColor White
    $Confirm = Read-Host "Proceed with --yolo execution? (y/n)"
    if ($Confirm -eq 'y') {
        codex exec --dangerously-bypass-approvals-and-sandbox $FinalPrompt
        Write-Host "🚀 Execution complete." -ForegroundColor Green
    }
}
