# 🚀 Local Development with Alchemy

## ⚠️ IMPORTANT: Where to Run Commands

Alchemy commands **must be run from `packages/infra/`** where `alchemy.run.ts` is located.

You have 2 options:

### Option 1: Use Helper Scripts (Easiest)
Run from **project root**:
```bash
./alchemy.sh dev      # Start dev servers
./alchemy.sh deploy   # Deploy to production
./dev.sh              # Complete setup + start dev
```

### Option 2: Change Directory First
```bash
cd packages/infra     # ← MUST cd here first!
bun alchemy dev       # Then run alchemy commands
```

---

## 🎯 Quick Start

### From Project Root:
```bash
# 1. One-time setup (installs deps + pushes schema + starts dev)
./dev.sh
```

### OR Manual Steps:
```bash
# 1. Make sure DATABASE_URL is set in packages/infra/.env
#    (Can be your remote Dokploy Postgres or any Postgres)

# 2. Install dependencies (first time only)
bun install

# 3. Push database schema (first time only)
cd packages/db && bun run db:push && cd ../..

# 4. Start dev servers
cd packages/infra
bun alchemy dev
```

---

## 📍 Access Your App

Once running:
- **Frontend**: http://localhost:3001
- **API**: http://localhost:3000
- **Health Check**: http://localhost:3000/ (returns "OK")

---

## 🛠️ Common Commands

### Development (from project root using helper script)
```bash
./alchemy.sh dev              # Start both frontend + backend
./alchemy.sh dev --filter web # Start only frontend
./alchemy.sh dev --filter server # Start only backend
```

### Development (from packages/infra/)
```bash
cd packages/infra

bun alchemy dev              # Start both
bun alchemy dev --filter web # Frontend only
bun alchemy dev --filter server # Backend only
```

### Database (from project root)
```bash
cd packages/db

bun run db:push      # Push schema to database
bun run db:generate  # Generate migration files
bun run db:studio    # Open Drizzle Studio
```

### Deploy (from project root using helper script)
```bash
./alchemy.sh deploy              # Deploy everything
./alchemy.sh deploy --filter web # Deploy frontend only
./alchemy.sh deploy --filter server # Deploy backend only
```

---

## 📂 Project Structure

```
kairiq-monorepo/
├── alchemy.sh              # Helper script (runs from packages/infra/)
├── dev.sh                  # Complete setup + dev script
├── packages/
│   ├── infra/
│   │   ├── alchemy.run.ts  # ← Alchemy config (THIS is where you run alchemy commands)
│   │   └── .env            # Environment variables
│   ├── db/                 # Database schemas
│   ├── api/                # tRPC routers
│   └── ...
└── apps/
    ├── web/                # Next.js frontend
    └── server/             # Hono API worker
```

---

## 🧪 How Alchemy Works Locally

When you run `bun alchemy dev` (from `packages/infra/`):

1. Reads `packages/infra/.env` for environment variables
2. Simulates Cloudflare bindings locally:
   - **Hyperdrive** → Direct connection to `DATABASE_URL`
   - **KV Cache** → In-memory key-value store
   - **Queues** → Local queue simulation
3. Starts both apps:
   - **web** on port 3001
   - **server** on port 3000
4. Enables hot reload for both

**No wrangler.toml needed!** Everything is in `alchemy.run.ts`.

---

## 🎯 Recommended Database Setup

Use your **remote Dokploy Postgres** for local development:

```bash
# In packages/infra/.env
DATABASE_URL=postgresql://user:pass@your-dokploy-host:5432/kairiq
```

**Benefits:**
- No local database setup
- Data persists between sessions
- Same data as production/staging
- One less thing to manage

**Alternative:** Use local Postgres if you prefer isolation.

---

## 🔧 Troubleshooting

### Error: "No alchemy.run.ts file found"
**Problem:** You're in the wrong directory.

**Solution:** 
```bash
cd packages/infra   # Must be here!
bun alchemy dev
```

Or use the helper script from root:
```bash
./alchemy.sh dev    # Automatically cds to packages/infra
```

### Port already in use
```bash
lsof -ti:3000 | xargs kill -9  # Kill API
lsof -ti:3001 | xargs kill -9  # Kill Frontend
```

### Can't connect to database
```bash
# Test your DATABASE_URL manually
psql "postgresql://user:pass@host:5432/database" -c "SELECT 1;"
```

### Reset database
```bash
# Drop and recreate all tables
cd packages/db
bun run db:push --force
```

---

## 📋 Configuration Files

### `packages/infra/.env` (Main config)
```bash
# Database (can be remote or local)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mydb

# Auth (generate with: openssl rand -base64 32)
BETTER_AUTH_SECRET=your-secret-here
BETTER_AUTH_URL=http://localhost:3000

# CORS & URLs
CORS_ORIGIN=http://localhost:3001
NEXT_PUBLIC_SERVER_URL=http://localhost:3000

# Alchemy (optional - for cloud deployments)
ALCHEMY_PASSWORD=your-alchemy-password
```

### `packages/infra/alchemy.run.ts` (Infrastructure)
This file defines:
- Hyperdrive (Postgres pooling)
- KV Cache
- Queues (main + DLQ)
- Next.js app (web)
- Hono API (server)
- Bindings between them

**You don't need to edit this unless adding new infrastructure.**

---

## 🚀 Deployment

### Deploy to Cloudflare Production

```bash
# From project root
./alchemy.sh deploy

# Or from packages/infra/
cd packages/infra
bun alchemy deploy
```

Alchemy will:
1. Create/update Hyperdrive with production `DATABASE_URL`
2. Create/update KV namespace
3. Create/update Queues
4. Deploy Workers to Cloudflare
5. Output live URLs

### First-time Production Setup

Before deploying, you need to:

1. **Configure Alchemy profile:**
   ```bash
   cd packages/infra
   bun alchemy configure --profile kairiq-prod
   ```

2. **Login to Cloudflare:**
   ```bash
   bun alchemy login --profile kairiq-prod
   ```

3. **Set production DATABASE_URL in `.env`:**
   ```bash
   DATABASE_URL=postgresql://user:pass@your-prod-db:5432/kairiq
   ```

4. **Deploy:**
   ```bash
   bun alchemy deploy
   ```

---

## ✅ Quick Reference

| Command | Run From | What It Does |
|---------|----------|--------------|
| `./dev.sh` | Root | Complete setup + start dev |
| `./alchemy.sh dev` | Root | Start dev servers |
| `cd packages/infra && bun alchemy dev` | Anywhere | Start dev (manual way) |
| `./alchemy.sh deploy` | Root | Deploy to production |
| `cd packages/db && bun run db:push` | Anywhere | Push database schema |
| `bun typecheck` | Root | Type check monorepo |
| `bun run build` | Root | Build all apps |

---

## 🎉 You're Ready!

1. ✅ Set `DATABASE_URL` in `packages/infra/.env`
2. ✅ Run `./dev.sh` from project root
3. ✅ Open http://localhost:3001
4. 🚀 Start coding!

**Remember:** Alchemy commands run from `packages/infra/` or use `./alchemy.sh` helper from root.
