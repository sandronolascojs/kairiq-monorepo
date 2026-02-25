#!/usr/bin/env bash
# Helper script to run Alchemy commands from project root
# Alchemy needs to run from packages/infra/ where alchemy.run.ts is located

set -e

# Change to infra directory
cd "$(dirname "$0")/packages/infra"

# Forward all arguments to alchemy
echo "🧪 Running: bun alchemy $@"
echo "   (from packages/infra/)"
echo ""

bun alchemy "$@"
