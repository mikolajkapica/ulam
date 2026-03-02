## 1. Configuration & Path Setup
#$FindingsDir = "findings"
#$MasterPlan = "master_migration_plan.md"
#
## 2. Setup Environment (Clean start)
#if (Test-Path $FindingsDir) { Remove-Item $FindingsDir -Recurse -Force }
#New-Item -ItemType Directory -Path $FindingsDir | Out-Null
#Write-Host "📂 Prepared clean $FindingsDir/ directory..." -ForegroundColor Cyan
#
## 3. Targeted Collection
#$Targets = @()
#
## Tier 1: Logic Cores
#if (Test-Path "src/routes") { 
#    $Targets += Get-Item "src/routes" 
#}
#if (Test-Path "src/lib/features") { 
#    $Targets += Get-ChildItem "src/lib/features" -Directory 
#}
#
## Tier 2: Server Layer (New Requirements)
#if (Test-Path "src/lib/server") { 
#    $Targets += Get-Item "src/lib/server" 
#}
#if (Test-Path "src/lib/utils") { 
#    $Targets += Get-Item "src/lib/utils" 
#}
#if (Test-Path "src/lib/server/domain.ts") { 
#    $Targets += Get-Item "src/lib/server/domain.ts" 
#}
#
#if ($Targets.Count -eq 0) {
#    Write-Error "No target paths found. Check your directory structure."
#    exit
#}
#
## print out targets for confirmation
#$Targets | ForEach-Object { Write-Host "  📌 Target: $($_.FullName)" -ForegroundColor Gray }
#
#Write-Host "🚀 Spawning parallel agents for $($Targets.Count) logical units..." -ForegroundColor Cyan
#
## 4. Map Phase: Parallel Analysis
#$Targets | ForEach-Object -Parallel {
#    $Path = $_.FullName
#    $RelativePath = Resolve-Path $Path -Relative
#    
#    # Create a unique filename for the finding (e.g. server-domain-ts.md)
#    $SafeName = ($RelativePath -replace '[\\/.]', '-').Trim('-') + ".md"
#    $OutputFile = Join-Path $using:FindingsDir $SafeName
#
#    Write-Host "  🔍 Analyzing: $RelativePath" -ForegroundColor Gray
#
#    # Tailored prompt for the directory/file
#    $Prompt = "Analyze the logic in '$RelativePath'. Find redundant code, simplify patterns, and find logic that doesn't fit or can be moved. Output a concise list of actionable refactoring steps for ONLY this area."
#    
#    # Run non-interactively and pipe to individual file
#    codex exec --full-auto $Prompt | Out-File -FilePath $OutputFile -Encoding utf8
#} -ThrottleLimit 6
#
## 5. Reduce Phase: Consolidation
#Write-Host "📝 Merging all findings into $MasterPlan..." -ForegroundColor Yellow
#$AllFiles = Get-ChildItem $FindingsDir -Filter "*.md"
#$ConsolidatedContent = "# Global Migration Plan - $(Get-Date)`n`n"
#
#foreach ($File in $AllFiles) {
#    $Content = Get-Content $File.FullName -Raw
#    $ConsolidatedContent += "## Findings from $($File.Name)`n$Content`n`n---`n`n"
#}
#
#$ConsolidatedContent | Out-File -FilePath $MasterPlan -Encoding utf8

# 6. Execute Phase: Synthesis & YOLO
Write-Host "🤖 Master Agent is synthesizing the plan and executing --yolo..." -ForegroundColor Magenta

# The 'Big Brain' prompt that reads the master plan and executes
$FinalPrompt = "Read all collected findings in '$MasterPlan'. Based on these, create a single, cohesive, codebase-wide migration plan. Once the plan is finalized, execute the refactoring steps across the entire codebase immediately."

# Using the ultimate execution flag
codex exec --dangerously-bypass-approvals-and-sandbox $FinalPrompt

Write-Host "✅ Distributed refactor complete. Check $MasterPlan for the history." -ForegroundColor Green
