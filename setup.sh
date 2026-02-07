#!/bin/bash
set -e

# Check bun
command -v bun &> /dev/null || { echo "❌ Bun not installed"; exit 1; }

# Create .env if missing
[ ! -f .env ] && cat > .env << 'EOF'
MOCK_AI=true
API_KEY=mock-key-for-build
EOF

echo "Setting up Ulam..."
bun install && \
bun x svelte-kit sync && \
bun run db:local:apply && \
echo "✓ Ready! Run: bun run dev"
