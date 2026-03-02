#!/bin/bash

# 1. Configuration
FINDINGS_DIR="findings"
MASTER_PLAN="master_migration_plan.md"

# 2. Setup Environment
mkdir -p "$FINDINGS_DIR"
echo "📂 Checking $FINDINGS_DIR/ for existing progress..."

# 3. Targeted Collection
TARGETS=()

# Features (Individual folders)
if [ -d "src/lib/features" ]; then
    for dir in src/lib/features/*/; do
        [ -d "$dir" ] && TARGETS+=("${dir%/}")
    done
fi

# Specific Core Libs and Routes
PATHS=("src/lib/server" "src/lib/utils" "src/lib/domain.ts" "src/routes")
for p in "${PATHS[@]}"; do
    [ -e "$p" ] && TARGETS+=("$p")
done

if [ ${#TARGETS[@]} -eq 0 ]; then
    echo "❌ No target paths found."
    exit 1
fi

echo "🚀 Processing ${#TARGETS[@]} logical units..."

# 4. Map Phase: Parallel Analysis with Skip Logic
for TARGET in "${TARGETS[@]}"; do
    (
        # Create unique filename (e.g. src-lib-domain-ts.md)
        SAFE_NAME=$(echo "$TARGET" | sed 's/[/.]/-/g').md
        OUTPUT_FILE="$FINDINGS_DIR/$SAFE_NAME"

        # SKIP LOGIC: -s checks if file exists and has size > 0
        if [ -s "$OUTPUT_FILE" ]; then
            echo "  ⏭️ Skipping (Done): $TARGET"
        else
            echo "  🔍 Analyzing: $TARGET"
            PROMPT="Analyze logic in '$TARGET'. Find redundant patterns, simplify code, or find logic that should be moved. Output a concise list of refactoring steps for this specific area. Only if needed consult svelte-code-writer skill"
            
            # Execute and capture output
            codex exec --yolo "$PROMPT" > "$OUTPUT_FILE"
        fi
    ) & 
done

# Wait for all background parallel agents
wait

# 5. Reduce Phase: Consolidation (Only non-zero files)
echo "📝 Merging findings into $MASTER_PLAN..."
echo "# Global Migration Plan - $(date)" > "$MASTER_PLAN"
echo -e "\n" >> "$MASTER_PLAN"

# Find files with size > 0 and merge them
find "$FINDINGS_DIR" -name "*.md" -size +0c | while read -r FILE; do
    FILENAME=$(basename "$FILE")
    echo "## Findings from $FILENAME" >> "$MASTER_PLAN"
    cat "$FILE" >> "$MASTER_PLAN"
    echo -e "\n---\n" >> "$MASTER_PLAN"
done

# 6. Execute Phase: Synthesis & YOLO
echo "🤖 Master Agent synthesizing and executing --yolo..."

FINAL_PROMPT="Read all findings in '$MASTER_PLAN'. Create a single cohesive migration plan and execute the refactoring across the codebase now."

# The final 'Execute' command
codex exec --yolo "$FINAL_PROMPT"

echo "✅ Distributed refactor complete. Plan saved to $MASTER_PLAN."
