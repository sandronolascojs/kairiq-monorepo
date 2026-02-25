#!/usr/bin/env bash
set -e

echo "🧪 Starting Kairiq with Alchemy..."
echo ""

# Check if DATABASE_URL is set
if ! grep -q "DATABASE_URL=postgresql://" packages/infra/.env; then
  echo "❌ DATABASE_URL not configured in packages/infra/.env"
  echo ""
  echo "Please set your Postgres connection string:"
  echo "  DATABASE_URL=postgresql://user:pass@host:5432/database"
  echo ""
  exit 1
fi

# Install dependencies
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies..."
  bun install
  echo "✅ Dependencies installed"
  echo ""
fi

# Push database schema
echo "🗄️  Pushing database schema..."
cd packages/db
bun run db:push
cd ../..
echo "✅ Database schema pushed"
echo ""

# Start dev servers with Alchemy
echo "🎉 Starting development servers with Alchemy..."
echo ""
echo "Frontend: http://localhost:3001"
echo "API:      http://localhost:3000"
echo ""
echo "Alchemy simulates Cloudflare bindings locally:"
echo "  ✓ Hyperdrive (connects to DATABASE_URL)"
echo "  ✓ KV Cache (in-memory)"
echo "  ✓ Queues (local simulation)"
echo ""
echo "Running from: packages/infra/"
echo ""
cd packages/infra
bun alchemy dev
